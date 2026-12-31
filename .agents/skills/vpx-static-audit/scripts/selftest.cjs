#!/usr/bin/env node
// Self-test for vpx-static-audit. Copies an extracted table (a folder holding
// gameitems/ and script.vbs, such as <report>/_extract from an earlier audit)
// into a temporary folder, injects one fault per check, runs the audit on the
// copy and asserts that every check fires. The source folder is never changed.
//
// Usage: node selftest.cjs <extracted-dir>
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const src = process.argv[2];
if (!src || !fs.existsSync(path.join(src, 'script.vbs'))) {
  console.error('usage: node selftest.cjs <extracted-dir containing script.vbs and gameitems/>');
  process.exit(2);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vpx-audit-selftest-'));
const work = path.join(tmp, 'table');
fs.cpSync(src, work, { recursive: true });

const gi = path.join(work, 'gameitems');
const files = fs.readdirSync(gi);
const pick = (type) => files.find((f) => f.startsWith(type + '.'));
const edit = (file, fn) => {
  const p = path.join(gi, file); const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  const k = Object.keys(j)[0]; fn(j[k]); fs.writeFileSync(p, JSON.stringify(j, null, 2));
  return j[k].name;
};

// Geometry and material faults
const wallFile = pick('Wall');
const wallName = edit(wallFile, (o) => { o.drag_points.reverse(); o.is_top_bottom_visible = true; o.top_material = ''; });
const longName = 'X'.repeat(32);
fs.writeFileSync(path.join(gi, `Wall.${longName}.json`),
  fs.readFileSync(path.join(gi, wallFile), 'utf8').replace(`"name": "${wallName}"`, `"name": "${longName}"`));

// Script faults
const firstElement = JSON.parse(fs.readFileSync(path.join(gi, wallFile), 'utf8'));
const clashName = Object.values(firstElement)[0].name;
fs.appendFileSync(path.join(work, 'script.vbs'), [
  '',
  "' --- selftest faults ---",
  'Sub SelftestDup() : End Sub',
  'Sub SelftestDup() : End Sub',
  `Dim ${clashName}`,
  'Dim SelftestHex : SelftestHex = &H00FF00',
  'Table1.Option "Room", 1, 1, 1, 1, 0',
  'Sub NoSuchElement_Hit() : End Sub',
  'Dim dofKnocker', // the guide's example: clashes with DOFKnocker in controller.vbs
  '',
].join('\r\n'));

const audit = path.join(__dirname, 'vpx-static-audit.cjs');
const out = path.join(tmp, 'report');
const r = spawnSync(process.execPath, [audit, work, '--out', out], { encoding: 'utf8' });
const report = JSON.parse(fs.readFileSync(path.join(out, 'audit-report.json'), 'utf8'));
const has = (check, sev, text) => report.findings.some((f) => f.check === check && f.severity === sev && (!text || f.message.includes(text)));

const expectations = [
  ['clockwise-outline', 'WARN', wallName],
  ['missing-material', 'WARN', wallName],
  ['name-length', 'WARN', longName],
  ['duplicate-procedure', 'ERROR', 'SelftestDup'],
  ['script-element-clash', 'ERROR', clashName],
  ['hex-literal', 'WARN', '&H00FF00'],
  ['table-option-range', 'ERROR', null],
  ['orphan-handler', 'WARN', 'NoSuchElement'],
];
// controller.vbs clash only when the table loads it and the library is installed
const loadsController = /GetTextFile\(\s*"controller\.vbs"/i.test(fs.readFileSync(path.join(work, 'script.vbs'), 'latin1'));
if (loadsController && typeof report.inventory.loadedLibraries['controller.vbs'] === 'number') {
  expectations.push(['library-name-clash', 'ERROR', 'dofKnocker']);
} else {
  console.log('SKIP library-name-clash (table does not load controller.vbs, or it is not installed)');
}

let failed = 0;
for (const [check, sev, text] of expectations) {
  const ok = has(check, sev, text);
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${check} ${sev}${text ? ` (${text})` : ''}`);
}
const exitOk = r.status === 1;
if (!exitOk) failed++;
console.log(`${exitOk ? 'PASS' : 'FAIL'} audit exits 1 when ERROR findings exist (got ${r.status})`);
console.log(failed ? `${failed} selftest checks failed` : 'All selftest checks passed');
console.log('Temporary copy: ' + tmp);
process.exit(failed ? 1 : 0);
