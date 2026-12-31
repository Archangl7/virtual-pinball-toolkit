#!/usr/bin/env node
'use strict';
// After a change to lib/ or modules/: does every table's script still come out whole? node TableMaker/tools/check-scripts.cjs
// Changes no table and starts no VPX: compiles each script with cscript (it quits before its first line), looks for unfilled {{fields}}, "undefined", subs defined twice and
// TM... subs or functions called but never defined (a hook every table must have, even if empty).
const { spawnSync } = require('node:child_process'), os = require('node:os');
const fs = require('node:fs'), path = require('node:path'), T = path.join(__dirname, '..', 'tables');
const B = require('../lib/build.cjs'), { tableScript } = require('../lib/script.cjs'), P = require('../lib/polish.cjs');
let bad = 0;
const tmp = path.join(os.tmpdir(), `tm-check-${process.pid}.vbs`);
function compile(s) {   // a grammar slip (e.g. an If with Else on the same line as its Sub) only shows here
  fs.writeFileSync(tmp, 'WScript.Quit 0\r\n' + s.replace(/^\s*Option Explicit.*$/gim, ''), 'latin1');
  const r = spawnSync('cscript', ['//nologo', '//T:20', tmp]), out = `${r.stdout || ''}${r.stderr || ''}${r.error || ''}`.trim();
  fs.unlinkSync(tmp);
  const m = out.match(/\((\d+), \d+\)[^:]*: (.*)/);
  return m ? [`line ${m[1] - 1} ${m[2].trim()}: ${s.split(/\r?\n/)[m[1] - 2]?.trim().slice(0, 90)}`] : r.status ? [`cscript: ${out.slice(0, 160)}`] : [];
}
for (const t of fs.readdirSync(T)) for (const f of [path.join(T, t, 'layout.json'), path.join(T, t, '.work', 'newlayout', 'layout.json')]) {
  if (!fs.existsSync(f)) continue;
  try {
    const L = B.expandLayout(JSON.parse(fs.readFileSync(f, 'utf8'))), s = tableScript(L, P.polishItems(L, B.template).lamps), code = s.split(/\r?\n/).map((x) => x.replace(/"[^"]*"/g, '""').split("'")[0]).join('\n');
    const defs = [...code.matchAll(/^\s*(?:Sub|Function)\s+(\w+)/gim)].map((m) => m[1].toLowerCase()), set = new Set(defs), dims = new Set([...code.matchAll(/\b(tm\w+)/gi)].map((m) => m[1].toLowerCase()));
    const twice = [...new Set(defs.filter((d, i) => defs.indexOf(d) !== i))], calls = [...new Set([...code.matchAll(/\b(TM[A-Z]\w+)/g)].map((m) => m[1]))].filter((c) => !set.has(c.toLowerCase()) && !new RegExp(`\\b(?:Dim|Const|Class)\\b[^\\n]*\\b${c}\\b`, 'i').test(code) && !new RegExp(`\\b${c}\\.(Enabled|Interval)`, 'i').test(code));
    const p = [...(/\{\{/.test(s) ? ['unfilled field'] : []), ...(/\bundefined\b/.test(code) ? ['undefined'] : []), ...twice.map((x) => `${x} twice`), ...calls.map((x) => `${x} missing`), ...compile(s)];
    if (p.length) bad++; console.log(`${p.length ? 'BAD' : 'ok '} ${path.relative(T, f)}${p.length ? ': ' + p.join(', ') : ''}`);
  } catch (e) { bad++; console.log(`BAD ${path.relative(T, f)}: ${e.message.slice(0, 160)}`); }
}
process.exit(bad ? 1 : 0);
