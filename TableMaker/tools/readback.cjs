#!/usr/bin/env node
'use strict';
// Reads the user's wall edits back from a .vpx they changed in the VPX editor, so a rebuild keeps them
// (user 2026-12-23: rearrange the walls in the editor, "and then you could redraw the table off of that").
//
// Usage (repo root):
//   node TableMaker/tools/readback.cjs <edited.vpx> [--base <as-built.vpx>] [--out <editor-walls.json>]
//   edited: usually the live table, build/<name>.vpx, changed in the VPX editor;
//   base: what it was before (default build/.as-built/<name>.vpx, the copy generate.cjs keeps of every build);
//   out:  default editor-walls.json in the table folder (the one holding build/); make.cjs loads it, the build applies it.
// generate.cjs refuses to overwrite a table changed in the editor until this has read it (edited_sha below).
//
// It extracts both with vpxtool and compares every Wall item:
//   changed (points, heights, materials, anything) or added in the editor -> the editor's own item JSON is kept whole;
//   deleted in the editor -> its name is listed.
// The build applies the file last (layout field editor_walls, lib/build.cjs applyEditorWalls), so the editor's walls win over
// the generator's, whatever made them (walls, flipper assembly, lanes). Other items that moved are only reported
// (not applied): the report says what they are, so nothing is lost without a word.
// Run it again after every editor session; it rewrites the whole file from base vs edited (merge first if the base changed).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const VPXTOOL = path.resolve(__dirname, '..', '..', 'tools', 'vpxtool', 'vpxtool.exe');
// unpacked tables go under TableMaker/tables/.extract, not the system temp folder: Defender's ML scan flags our generated
// table scripts (Trojan:Script/Wacatac.H!ml, 2026-12-23), and the user excludes the project's table folders, not Windows' temp
const EXTRACT = path.resolve(__dirname, '..', 'tables', '.extract'); fs.mkdirSync(EXTRACT, { recursive: true });

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const edited = args.find((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
if (!edited) { console.error('usage: node TableMaker/tools/readback.cjs <edited.vpx> [--base <as-built.vpx>] [--out <file>]'); process.exit(2); }
const base = path.resolve(opt('--base') || path.join(path.dirname(path.resolve(edited)), '.as-built', path.basename(edited)));   // generate.cjs keeps it
if (path.resolve(base) === path.resolve(edited)) { console.error('base and edited are the same file: copy the build before editing, or give --base'); process.exit(2); }
const out = path.resolve(opt('--out') || path.join(path.dirname(path.dirname(path.resolve(edited))), 'editor-walls.json'));   // beside build/

const extract = (f) => { const d = fs.mkdtempSync(path.join(EXTRACT, 'tm-rb-')); execFileSync(VPXTOOL, ['extract', '-f', '-o', d, path.resolve(f)], { stdio: 'pipe' }); return d; };
const items = (d) => {
  const g = path.join(d, 'gameitems'), m = new Map();
  for (const f of fs.readdirSync(g).filter((x) => x.endsWith('.json'))) { const o = JSON.parse(fs.readFileSync(path.join(g, f), 'utf8')); const [t] = f.split('.'); m.set(o[t].name, { type: t, item: o[t] }); }
  return m;
};
// Fields a VPX editor save rewrites on its own (seen 2026-12-23, VPX 10.8): editor layer bookkeeping on every drag point,
// the walls' lighting fields, primitives' mesh file names. Ignored so only real edits show.
const NOISE = new Set(['editor_layer', 'editor_layer_name', 'editor_layer_visibility', 'disable_lighting_top', 'disable_lighting_top_old', 'mesh_file_name', 'is_locked']);
// numbers equal within 0.01 (the editor rounds nothing, but a re-save can wobble the last digit)
function same(x, y) {
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= 0.01;
  if (Array.isArray(x) && Array.isArray(y)) return x.length === y.length && x.every((v, i) => same(v, y[i]));
  if (x && y && typeof x === 'object' && typeof y === 'object') return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => NOISE.has(k) || same(x[k], y[k]));
  return x === y;
}
const where = (it) => it.center ? `(${Math.round(it.center.x)},${Math.round(it.center.y)})` : it.drag_points?.length ? `(${Math.round(it.drag_points[0].x)},${Math.round(it.drag_points[0].y)})...` : it.vposition ? `(${Math.round(it.vposition.x)},${Math.round(it.vposition.y)})` : '';

const A = items(extract(base)), B = items(extract(edited));
const res = { read: new Date().toISOString().slice(0, 10), edited_sha: require('node:crypto').createHash('sha256').update(fs.readFileSync(path.resolve(edited))).digest('hex'), base: path.relative(process.cwd(), base), edited: path.relative(process.cwd(), path.resolve(edited)), walls: {}, removed: [], not_applied: [] };
for (const [name, b] of B) {
  const a = A.get(name);
  if (b.type === 'Wall') { if (!a || !same(a.item, b.item)) res.walls[name] = { ...b.item, ...(a ? {} : { __added: true }) }; continue; }
  if (!a) res.not_applied.push(`added ${b.type} ${name} at ${where(b.item)}`);
  else if (!same(a.item, b.item)) res.not_applied.push(`changed ${b.type} ${name}: ${where(a.item)} -> ${where(b.item)}`);
}
for (const [name, a] of A) if (!B.has(name)) (a.type === 'Wall' ? res.removed : res.not_applied).push(a.type === 'Wall' ? name : `deleted ${a.type} ${name}`);

// Sessions add up: the base already holds earlier sessions' edits (they were built in), so merge this session into the file.
// --fresh starts the file again from this session alone.
const newNames = Object.keys(res.walls), newRemoved = [...res.removed];
if (fs.existsSync(out) && !args.includes('--fresh')) {
  const old = JSON.parse(fs.readFileSync(out, 'utf8'));
  const walls = { ...(old.walls || {}) };
  for (const n of res.removed) { if (walls[n]?.__added) { delete walls[n]; res.removed = res.removed.filter((x) => x !== n); } else delete walls[n]; }
  for (const [n, w] of Object.entries(res.walls)) walls[n] = walls[n]?.__added ? { ...w, __added: true } : w;
  res.walls = walls; res.removed = [...new Set([...(old.removed || []), ...res.removed])].filter((n) => !walls[n]);
  res.sessions = [...(old.sessions || [{ read: old.read, edited: old.edited }]), { read: res.read, edited: res.edited }];
}
const names = newNames;
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`this session: walls changed ${names.filter((n) => !res.walls[n].__added).length}, added ${names.filter((n) => res.walls[n].__added).length}, deleted ${newRemoved.length}; file now holds ${Object.keys(res.walls).length} walls, ${res.removed.length} deleted -> ${path.relative(process.cwd(), out)}`);
for (const n of names) console.log(`  ${res.walls[n].__added ? 'added  ' : 'changed'} ${n}`);
for (const n of newRemoved) console.log(`  deleted ${n}`);
if (res.not_applied.length) { console.log(`not walls, reported only (${res.not_applied.length}):`); for (const s of res.not_applied) console.log('  ' + s); }
