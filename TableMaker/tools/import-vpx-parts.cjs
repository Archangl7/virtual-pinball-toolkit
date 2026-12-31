#!/usr/bin/env node
'use strict';
// Makes the builder's basic parts (flipper, bumper, light, ... templates and the empty table's settings) from your own Visual Pinball X.
//   node TableMaker/tools/import-vpx-parts.cjs [--check]
// They belong to the Visual Pinball team, so the toolkit doesn't ship them. base/vpx/recipe.json says which item of
// <Visual Pinball>/assets/exampleTable.vpx or blankTable.vpx to start from, and holds only our own settings on top.
// Your Visual Pinball is only read. --check writes nothing and says whether the files here match the recipe.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const CFG = require('../lib/config.cjs');
const TM = path.resolve(__dirname, '..');
const TABLES = ['exampleTable', 'blankTable'];
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// the same for the same values, whatever order they are written in
const sorted = (o) => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o);
const sum = (o) => crypto.createHash('sha256').update(JSON.stringify(sorted(o))).digest('hex').slice(0, 16);

function extract() {
  const X = path.join(TM, 'tables', '.extract', 'vpx-parts');
  fs.rmSync(X, { recursive: true, force: true });
  for (const t of TABLES) {
    const src = path.join(CFG.vpxDir, 'assets', `${t}.vpx`);
    if (!fs.existsSync(src)) throw new Error(`not found: ${src}\nIt comes with Visual Pinball X 10.8. If yours is in another folder, put that folder in pinball-config.json (see SETUP.md).`);
    if (!fs.existsSync(CFG.vpxtool)) throw new Error(`vpxtool is missing: ${CFG.vpxtool} (see SETUP.md)`);
    const out = path.join(X, t); fs.mkdirSync(out, { recursive: true });
    execFileSync(CFG.vpxtool, ['extract', '-f', '-o', out, src], { stdio: 'pipe' });
  }
  return X;
}
function one(X, r) {
  const src = J(path.join(X, r.from));
  const o = r.pick ? src.find((m) => m.name === r.pick) : src;
  if (!o) throw new Error(`${r.from} has no "${r.pick}"`);
  for (const [at, ...v] of r.change) {
    let d = o; for (const k of at.slice(0, -1)) d = d[k];
    if (v.length) d[at.at(-1)] = v[0]; else delete d[at.at(-1)];
  }
  return o;
}
const make = (X, r) => (r.list ? r.list.map((m) => one(X, m)) : one(X, r));

module.exports = { TABLES, extract, make, sum };
if (require.main === module) {
  try {
    const R = J(path.join(TM, 'base', 'vpx', 'recipe.json')).files;
    if (process.argv.includes('--check')) {
      const bad = Object.keys(R).filter((f) => !fs.existsSync(path.join(TM, f)) || sum(J(path.join(TM, f))) !== R[f].check);
      console.log(bad.length ? `Not as in the recipe: ${bad.join(', ')}` : `All ${Object.keys(R).length} parts are as in the recipe.`);
      process.exit(bad.length ? 1 : 0);
    }
    const X = extract();
    const done = Object.entries(R).map(([f, r]) => [f, make(X, r), r.check]); // all of them first: a problem leaves nothing half written
    for (const [f, o] of done) { fs.mkdirSync(path.dirname(path.join(TM, f)), { recursive: true }); fs.writeFileSync(path.join(TM, f), JSON.stringify(o, null, 2) + '\n'); }
    fs.rmSync(X, { recursive: true, force: true });
    const other = done.filter(([, o, want]) => sum(o) !== want).map(([f]) => path.basename(f, '.json'));
    console.log(`Visual Pinball parts ready: ${done.length} files.`);
    if (other.length) console.log(`Note: your Visual Pinball differs from the one we tested with (10.8.0) in: ${other.join(', ')}. That is usually fine; run the example's test to be sure.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
