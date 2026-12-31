#!/usr/bin/env node
'use strict';
// Rebuilds the parts of TableMaker that belong to the VPW team, from your own copy of their example table.
//   node TableMaker/tools/import-vpw.cjs "<path>/Example Table VPW 1.7.vpx"
// The scripts (nFozzy/Rothbauerw physics, Fleep sound code), the Fleep sounds, the ball and environment pictures and the
// ball shadow are not shipped with the toolkit. base/vpw/recipe.json only says which lines and files to take, and every
// result is checked against a SHA-256. Your copy of the table is only read. Credit VPW and Fleep in any table you release.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const CFG = require('../lib/config.cjs');
const TM = path.resolve(__dirname, '..');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.error('usage: node TableMaker/tools/import-vpw.cjs "<path>/Example Table VPW 1.7.vpx"'); process.exit(2); }
if (!fs.existsSync(CFG.vpxtool)) { console.error(`vpxtool is missing: ${CFG.vpxtool} (see SETUP.md)`); process.exit(2); }
const R = JSON.parse(fs.readFileSync(path.join(TM, 'base', 'vpw', 'recipe.json'), 'utf8'));
const X = path.join(TM, 'tables', '.extract', 'vpw');
fs.rmSync(X, { recursive: true, force: true });
fs.mkdirSync(X, { recursive: true });
const only = ['script.vbs', 'sounds/*', 'images/*', 'gameitems/Primitive.BallShadow0*'].flatMap((g) => ['--only', g]);
execFileSync(CFG.vpxtool, ['extract', '-f', '-o', X, ...only, path.resolve(src)], { stdio: 'pipe' });

const lines = fs.readFileSync(path.join(X, 'script.vbs'), 'latin1').split(/\r?\n/);
if (sha(lines.join('\n')) !== R.script_sha256) {
  console.error('This is a different version of the VPW example table. The toolkit needs "Example Table VPW 1.7.vpx" (from the 1.7.1 download).');
  process.exit(1);
}
const out = [];
for (const [file, m] of Object.entries(R.modules)) {
  const t = [];
  for (const op of m.ops) {
    if (typeof op === 'string') t.push(op); // our own line
    else if (op.length === 2) t.push(...lines.slice(op[0], op[0] + op[1])); // [line, count]: copied
    else { const l = lines[op[0]]; t.push(l.slice(0, op[1]) + op[2] + l.slice(l.length - op[3])); } // [line, keep front, new middle, keep end]
  }
  out.push([path.join(TM, file), Buffer.from(t.join('\n'), 'latin1'), m.sha256]);
}
for (const f of R.files) out.push([path.join(TM, f.to), fs.readFileSync(path.join(X, f.from)), f.sha256]);
const bad = out.filter(([, b, want]) => sha(b) !== want);
if (bad.length) { console.error(`${bad.length} parts did not match, nothing written: ${bad.slice(0, 5).map((b) => path.basename(b[0])).join(', ')}`); process.exit(1); }
for (const [f, b] of out) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); }
fs.rmSync(X, { recursive: true, force: true });
console.log(`VPW parts ready: ${Object.keys(R.modules).length} script modules and ${R.files.length} files, all checked.`);
