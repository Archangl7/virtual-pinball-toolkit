#!/usr/bin/env node
'use strict';
// Compares two .vpx files item by item (geometry and every property), plus table settings, materials and info.
// Independent of the generator: it only runs `vpxtool extract` on both files and compares the JSON.
//
// Usage (repo root): node TableMaker/tools/compare-vpx.cjs <a.vpx> <b.vpx> [--ignore-items TMTimer,...]
// Exit 0 when the only differences are the ignored items; 1 otherwise.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const VPXTOOL = path.resolve(__dirname, '..', '..', 'tools', 'vpxtool', 'vpxtool.exe');
// unpacked tables go under TableMaker/tables/.extract, not the system temp folder: Defender's ML scan flags our generated
// table scripts (Trojan:Script/Wacatac.H!ml, 2026-12-23), and the user excludes the project's table folders, not Windows' temp
const EXTRACT = path.resolve(__dirname, '..', 'tables', '.extract'); fs.mkdirSync(EXTRACT, { recursive: true });
const args = process.argv.slice(2);
const [a, b] = args.filter((x) => !x.startsWith('--') && !(args[args.indexOf(x) - 1] || '').startsWith('--ignore'));
const iIdx = args.indexOf('--ignore-items');
const ignore = new Set(iIdx >= 0 ? args[iIdx + 1].split(',') : []);

const ex = (f) => { const d = fs.mkdtempSync(path.join(EXTRACT, 'tm-cmp-')); execFileSync(VPXTOOL, ['extract', '-f', '-o', d, path.resolve(f)], { stdio: 'pipe' }); return d; };
const A = ex(a), B = ex(b);
const rd = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
const diffs = [];
function cmp(label, x, y, p = '') {
  if (typeof x === 'number' && typeof y === 'number') { if (Math.abs(x - y) > 1e-4 * Math.max(1, Math.abs(x))) diffs.push(`${label}${p}: ${x} vs ${y}`); return; }
  if (Array.isArray(x) && Array.isArray(y)) { if (x.length !== y.length) diffs.push(`${label}${p}: ${x.length} vs ${y.length} entries`); else x.forEach((v, i) => cmp(label, v, y[i], `${p}[${i}]`)); return; }
  if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) cmp(label, x[k], y[k], `${p}.${k}`); return; }
  if (x !== y) diffs.push(`${label}${p}: ${JSON.stringify(x)} vs ${JSON.stringify(y)}`);
}
const items = (d) => Object.fromEntries(fs.readdirSync(path.join(d, 'gameitems')).filter((f) => f.endsWith('.json')).map((f) => { const o = rd(path.join(d, 'gameitems'), f); const [t] = f.split('.'); return [o[t].name, [t, o[t]]]; }));
const ia = items(A), ib = items(B);
const ignored = [];
for (const n of new Set([...Object.keys(ia), ...Object.keys(ib)])) {
  if (ignore.has(n)) { ignored.push(`${n} (${ia[n] ? 'a' : ''}${ib[n] ? 'b' : ''})`); continue; }
  if (!ia[n] || !ib[n]) { diffs.push(`item ${n}: only in ${ia[n] ? 'a' : 'b'}`); continue; }
  if (ia[n][0] !== ib[n][0]) diffs.push(`item ${n}: type ${ia[n][0]} vs ${ib[n][0]}`);
  cmp(`item ${n}`, ia[n][1], ib[n][1]);
}
for (const f of ['gamedata.json', 'materials.json', 'info.json']) cmp(f, rd(A, f), rd(B, f));
const nItems = Object.keys(ia).filter((n) => !ignore.has(n)).length;
console.log(`Compared ${path.basename(a)} with ${path.basename(b)}: ${nItems} items, table settings, materials, info`);
if (ignored.length) console.log(`Ignored: ${ignored.join(', ')}`);
console.log(diffs.length ? `DIFFERENCES (${diffs.length}):\n  ` + diffs.slice(0, 60).join('\n  ') : 'IDENTICAL: every compared item, setting and material matches');
for (const d of [A, B]) fs.rmSync(d, { recursive: true, force: true });
process.exit(diffs.length ? 1 : 0);
