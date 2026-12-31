#!/usr/bin/env node
// vpx-release-gate: checks the automated release gates for one VPX build and
// drafts its release note. Read-only: it never opens, launches or edits a table.
//
// Usage:
//   node vpx-release-gate.cjs --table <build.vpx> --audit <audit-report.json>
//        --trace <trace.txt> [--trace <trace2.txt> ...] --screenshot <shot.png>
//        [--test-copy <instrumented.vpx>] [--baseline-audit <audit-report.json>]
//        [--approved-dof-change <reference>] [--build <label>] [--summary <text>]
//        [--out <dir>] [--skip-process-check]
//
// Writes release-gate.md (a release note in the guide's template) and
// release-gate.json to --out, default <table dir>/.work/release-gate/<name>-<stamp>.
// Exit codes: 0 every automated gate passed, 1 a gate failed, 2 usage error.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const VERSION = '1.0.0';
function fail(msg) { console.error('vpx-release-gate: ' + msg); process.exit(2); }
function sha256(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase(); }
function stamp() {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function parseArgs(argv) {
  const a = { traces: [], skipProcess: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { if (i + 1 >= argv.length) fail('missing value for ' + k); return argv[++i]; };
    switch (k) {
      case '--table': a.table = path.resolve(v()); break;
      case '--audit': a.audit = path.resolve(v()); break;
      case '--trace': a.traces.push(path.resolve(v())); break;
      case '--screenshot': a.screenshot = path.resolve(v()); break;
      case '--test-copy': a.testCopy = path.resolve(v()); break;
      case '--baseline-audit': a.baseline = path.resolve(v()); break;
      case '--approved-dof-change': a.approvedDof = v(); break;
      case '--build': a.build = v(); break;
      case '--summary': a.summary = v(); break;
      case '--out': a.out = path.resolve(v()); break;
      case '--skip-process-check': a.skipProcess = true; break;
      case '-h': case '--help': console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 15).join('\n')); process.exit(0);
      default: fail('unknown argument ' + k);
    }
  }
  for (const req of ['table', 'audit', 'screenshot']) if (!a[req]) fail(`--${req} is required`);
  if (!a.traces.length) fail('at least one --trace is required');
  if (!fs.existsSync(a.table)) fail('table not found: ' + a.table);
  return a;
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  const name = path.basename(a.table, path.extname(a.table));
  const out = a.out || path.join(path.dirname(a.table), '.work', 'release-gate', `${name}-${stamp()}`);
  fs.mkdirSync(out, { recursive: true });
  const gates = [];
  const gate = (id, title, status, detail) => gates.push({ id, title, status, detail });
  const tableHash = sha256(a.table);

  // G1 static audit matches this exact build and has no errors
  let audit = null;
  if (!fs.existsSync(a.audit)) gate('G1', 'Static audit passed for this build', 'FAIL', 'audit report not found: ' + a.audit);
  else {
    audit = JSON.parse(fs.readFileSync(a.audit, 'utf8'));
    const problems = [];
    if (audit.tool !== 'vpx-static-audit') problems.push('not a vpx-static-audit report');
    if (audit.inputType !== 'vpx') problems.push('audit was run on an extracted folder, not the .vpx');
    const sameFile = audit.input && path.resolve(audit.input).toLowerCase() === a.table.toLowerCase();
    if (!sameFile) problems.push(`audit is for a different file (${audit.input})`);
    else if (audit.hashBefore && audit.hashBefore !== tableHash) problems.push('the table changed after the audit (hash differs); re-run the audit');
    if (audit.inputUnchanged === false) problems.push('the audit reported that the input changed during the audit');
    if (audit.summary && audit.summary.errors > 0) problems.push(`${audit.summary.errors} ERROR findings`);
    gate('G1', 'Static audit passed for this build', problems.length ? 'FAIL' : 'PASS',
      problems.length ? problems.join('; ') : `${audit.summary.errors} errors, ${audit.summary.warnings} warnings, ${audit.summary.info} info; hash matches`);
  }

  // G2 regression traces completed with no failures
  const traceResults = a.traces.map((t) => {
    if (!fs.existsSync(t)) return { trace: t, exists: false, pass: 0, fail: 0, finished: false };
    const lines = fs.readFileSync(t, 'utf8').split(/\r?\n/);
    return {
      trace: t, exists: true,
      pass: lines.filter((l) => /^PASS\b/.test(l)).length,
      fail: lines.filter((l) => /^FAIL\b/.test(l)).length,
      finished: lines.some((l) => /^Finished\b/.test(l.trim())),
      failLines: lines.filter((l) => /^FAIL\b/.test(l)).slice(0, 10),
    };
  });
  const bad = traceResults.filter((r) => !r.exists || !r.finished || r.fail > 0 || r.pass === 0);
  gate('G2', 'Regression traces finished with 0 FAIL', bad.length ? 'FAIL' : 'PASS',
    traceResults.map((r) => `${path.basename(path.dirname(r.trace))}/${path.basename(r.trace)}: ${r.exists ? `${r.pass} PASS, ${r.fail} FAIL, ${r.finished ? 'finished' : 'NOT finished'}` : 'missing'}`).join('; '));

  // G3 one clean verification screenshot exists
  let shotDetail = 'missing', shotOk = false;
  if (fs.existsSync(a.screenshot)) {
    const buf = fs.readFileSync(a.screenshot);
    const png = buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    shotOk = png && buf.length > 10 * 1024;
    shotDetail = `${path.basename(a.screenshot)}, ${(buf.length / 1024).toFixed(0)} KB, ${png ? 'PNG' : 'not a PNG'}`;
    if (png && buf.length >= 24) shotDetail += `, ${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
  }
  gate('G3', 'Verification screenshot present', shotOk ? 'PASS' : 'FAIL', shotDetail);

  // G4 no VPX instance left running
  if (a.skipProcess) gate('G4', 'No VPX instance running', 'SKIP', 'skipped by --skip-process-check');
  else {
    const tl = spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8' });
    if (tl.error) gate('G4', 'No VPX instance running', 'FAIL', 'tasklist failed: ' + tl.error.message);
    else {
      const procs = tl.stdout.split(/\r?\n/).filter((l) => /^"VPinball/i.test(l)).map((l) => l.split('","')[0].replace(/"/g, ''));
      gate('G4', 'No VPX instance running', procs.length ? 'FAIL' : 'PASS', procs.length ? 'running: ' + procs.join(', ') : 'none found');
    }
  }

  // G5 DOF numbering and B2S settings preserved
  if (!a.baseline) gate('G5', 'DOF numbering and B2S settings unchanged', 'SKIP', 'no --baseline-audit given');
  else if (!audit || !fs.existsSync(a.baseline)) gate('G5', 'DOF numbering and B2S settings unchanged', 'FAIL', 'baseline or current audit missing');
  else {
    const base = JSON.parse(fs.readFileSync(a.baseline, 'utf8')).inventory.dofB2s;
    const cur = audit.inventory.dofB2s;
    const pick = (d) => ({ cGameName: d.cGameName, eventConsts: [...d.eventConsts].sort(), dofCallLiterals: d.dofCallLiterals,
      soundFxDofLiterals: d.soundFxDofLiterals, b2sOff: d.b2sOffLines.map((b) => b.text.replace(/\s+/g, ' ')) });
    const diffs = [];
    const pb = pick(base), pc = pick(cur);
    for (const k of Object.keys(pb)) if (JSON.stringify(pb[k]) !== JSON.stringify(pc[k])) diffs.push(`${k}: ${JSON.stringify(pb[k])} -> ${JSON.stringify(pc[k])}`);
    if (!diffs.length) gate('G5', 'DOF numbering and B2S settings unchanged', 'PASS', 'matches ' + path.basename(path.dirname(a.baseline)));
    else gate('G5', 'DOF numbering and B2S settings unchanged', a.approvedDof ? 'PASS' : 'FAIL',
      (a.approvedDof ? `changed with approval (${a.approvedDof}): ` : 'changed WITHOUT recorded approval: ') + diffs.join('; '));
  }

  // Informational: which script and which file the traces exercised
  const notes = [];
  if (audit && audit.inventory && audit.inventory.sidecar) {
    notes.push(`Sidecar ${path.basename(audit.inventory.sidecar.path)} ${audit.inventory.sidecar.identicalToEmbedded ? 'matches' : 'differs from'} the embedded script; VPX runs the sidecar.`);
  }
  if (a.testCopy) {
    if (!fs.existsSync(a.testCopy)) notes.push('Test copy not found: ' + a.testCopy);
    else notes.push(`Test copy ${path.basename(a.testCopy)} is ${sha256(a.testCopy) === tableHash ? 'byte-identical to' : 'DIFFERENT from'} the build.`);
  }

  const failed = gates.filter((g) => g.status === 'FAIL').length;
  const result = { tool: 'vpx-release-gate', version: VERSION, generated: new Date().toISOString(), table: a.table, tableHash,
    build: a.build || name, summary: a.summary || null, verdict: failed ? 'BLOCKED' : 'AUTOMATED GATES PASSED', gates, traces: traceResults, notes,
    audit: a.audit, screenshot: a.screenshot };
  fs.writeFileSync(path.join(out, 'release-gate.json'), JSON.stringify(result, null, 2));
  fs.writeFileSync(path.join(out, 'release-gate.md'), render(result, audit));
  for (const g of gates) console.log(`${g.status.padEnd(4)} ${g.id} ${g.title} — ${g.detail}`);
  console.log(`${result.verdict}. Release note draft: ${path.join(out, 'release-gate.md')}`);
  process.exit(failed ? 1 : 0);
}

function render(r, audit) {
  const g = (id) => r.gates.find((x) => x.id === id);
  const mark = (s) => (s === 'PASS' ? 'pass' : s === 'SKIP' ? 'skipped' : 'FAIL');
  const total = r.traces.reduce((n, t) => n + t.pass, 0);
  const clockwise = audit && audit.inventory ? audit.inventory.outlines.clockwise : '?';
  const L = [];
  L.push(`# Build ${r.build} – ${r.summary || '<one-line summary>'}`, '');
  L.push(`- Table: \`${r.table}\``, `- SHA-256: \`${r.tableHash}\``, `- Generated by vpx-release-gate ${r.version}, ${r.generated}`, `- Automated verdict: **${r.verdict}**`, '');
  L.push('Changed: <fill in: what this build changed, with the baseline it was built from>', '');
  L.push(`Checks: audit ${mark(g('G1').status)} | clockwise outlines ${clockwise} | regression ${mark(g('G2').status)} (${total} PASS) | screenshot ${mark(g('G3').status)} | VPX closed ${mark(g('G4').status)} | DOF/B2S preserved ${mark(g('G5').status)}`, '');
  L.push('## Automated gates', '', '| Gate | Status | Detail |', '| --- | --- | --- |');
  for (const x of r.gates) L.push(`| ${x.id} ${x.title} | ${x.status} | ${String(x.detail).replace(/\|/g, '\\|')} |`);
  for (const t of r.traces) if (t.failLines && t.failLines.length) { L.push('', `Failing lines in \`${t.trace}\`:`, ''); t.failLines.forEach((l) => L.push('    ' + l)); }
  if (r.notes.length) { L.push('', '## Notes', ''); r.notes.forEach((n) => L.push('- ' + n)); }
  L.push('', '## Manual gates (tick only what was actually observed)', '');
  L.push('Views:', '', '- [ ] Desktop, no backglass', '- [ ] Cabinet view (cabinet output off unless the task enables it)', '- [ ] Desktop with B2S (only if the build ships a backglass)', '- [ ] VR (only if the build has VR parts; `VRPreview` must be False)', '');
  L.push('Playtest (player-reproduced, Z / slash / Enter):', '', '- [ ] Served, plunged, and reached the playfield', '- [ ] Every new or changed switch hit at least once', '- [ ] Drain, re-serve, and the end-of-round state', '- [ ] No script error dialog', '');
  L.push('Visual walk-round (GI on and off, close-ups):', '', '- [ ] Ball never seen resting after a drain or before a game',
    '- [ ] No gaps along rails or between parts', '- [ ] No holes showing through; nothing see-through from any angle',
    '- [ ] Every part physically supported; nothing visible that a real machine would hide', '- [ ] Metals and pale parts read correctly under this table\'s lighting', '');
  L.push('Not checked: <list every gate above left unticked, and anything the traces do not cover>', '');
  L.push('Please look at: <what the reviewer should try first>', '');
  return L.join('\n');
}

main();
