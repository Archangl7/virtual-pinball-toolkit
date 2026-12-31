#!/usr/bin/env node
'use strict';
// TableMaker importer: an existing .vpx (built from the supported components) -> layout JSON.
//
// Usage (from the repository root):
//   node TableMaker/import-vpx.cjs <table.vpx> <out/layout.json> [--name <ScriptName>] [--title <text>]
//
// Each game item becomes a component with its main fields (points, position, size). Anything else that differs
// from what the generator would write goes into that component's "vpx" overrides, so generating the imported layout
// gives back the same items. Items of unsupported types are listed and left out.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const B = require('./lib/build.cjs');
const { stringify } = require('./lib/json.cjs');

const ROOT = path.resolve(__dirname, '..');
const VPXTOOL = path.join(ROOT, 'tools', 'vpxtool', 'vpxtool.exe');
const [vpx, outFile] = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] || '').startsWith('--'));
const opt = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
if (!vpx || !outFile) { console.error('usage: import-vpx.cjs <table.vpx> <out/layout.json>'); process.exit(2); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-import-'));
execFileSync(VPXTOOL, ['extract', '-f', '-o', tmp, path.resolve(vpx)], { stdio: 'pipe' });
const rd = (f) => JSON.parse(fs.readFileSync(path.join(tmp, f), 'utf8'));
const gamedata = rd('gamedata.json'), info = rd('info.json'), materials = rd('materials.json');
const index = rd('gameitems.json');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Top-level fields of `actual` that the generator would not produce from `comp` alone.
function overrides(kind, comp, actualItems) {
  const predicted = B.componentItems(kind, comp).map(([, it]) => it);
  const vpxo = {};
  predicted.forEach((p, i) => { const a = actualItems[i]; for (const k of new Set([...Object.keys(a), ...Object.keys(p)])) if (!same(a[k], p[k])) vpxo[k] = a[k]; });
  return vpxo;
}
const finish = (kind, comp, actual) => { const o = overrides(kind, comp, actual); if (Object.keys(o).length) comp.vpx = o; return comp; };

const layout = {
  format: 'tablemaker-layout/1',
  table: { name: opt('--name') || gamedata.name, title: opt('--title') || info.table_name, description: info.table_description || '', source: `imported from ${path.basename(vpx)}`, width: gamedata.right, height: gamedata.bottom, playfield_material: gamedata.playfield_material },
  materials: [], walls: [], slingshots: [], flippers: [], drain: null, shooter: {}, bumpers: [], targets: [], rollovers: [],
};
const skipped = [];
let release, plunger;
for (const e of index) {
  const [type] = e.file_name.split('.');
  const item = rd(path.join('gameitems', e.file_name))[type];
  const pts = (item.drag_points || []).map((p) => [p.x, p.y]);
  if (type === 'Wall') {
    const kick = item.drag_points.findIndex((p) => p.is_slingshot);
    if (kick >= 0) layout.slingshots.push(finish('slingshots', { name: item.name, points: pts, kick_edge: kick, height: item.height_top, material: item.top_material }, [item]));
    else layout.walls.push(finish('walls', { name: item.name, points: pts, height: item.height_top, material: item.top_material, visible: item.is_top_bottom_visible }, [item]));
  } else if (type === 'Flipper') {
    const tpl = B.template(item.start_angle < 0 ? 'Flipper.RightFlipper.json' : 'Flipper.LeftFlipper.json');
    const c = { name: item.name, side: item.start_angle < 0 ? 'right' : 'left', x: item.center.x, y: item.center.y, length: item.flipper_radius_max, height: item.height, elasticity: item.elasticity };
    if (item.start_angle !== tpl.start_angle) c.start_angle = item.start_angle;
    if (item.end_angle !== tpl.end_angle) c.end_angle = item.end_angle;
    layout.flippers.push(finish('flippers', c, [item]));
  } else if (type === 'Kicker' && item.name === 'Drain') {
    layout.drain = finish('drain', { x: item.center.x, y: item.center.y, radius: item.radius, material: item.material, delay_ms: item.timer_interval }, [item]);
  } else if (type === 'Kicker' && item.name === 'BallRelease') release = item;
  else if (type === 'Plunger') plunger = item;
  else if (type === 'Bumper') layout.bumpers.push(finish('bumpers', { name: item.name, x: item.center.x, y: item.center.y, radius: item.radius }, [item]));
  else if (type === 'HitTarget') layout.targets.push(finish('targets', { name: item.name, x: item.position.x, y: item.position.y, rotation: item.rot_z, width: item.size.x, depth: item.size.y, height: item.size.z, material: item.material }, [item]));
  else if (type === 'Trigger') layout.rollovers.push(finish('rollovers', { name: item.name, x: item.center.x, y: item.center.y, radius: item.radius }, [item]));
  else if (!(type === 'Timer' && item.name === 'TMTimer')) skipped.push(e.file_name);
}
if (release && plunger) {
  const s = { release: { x: release.center.x, y: release.center.y }, plunger: { x: plunger.center.x, y: plunger.center.y, stroke: plunger.stroke, park_position: plunger.park_position, speed_pull: plunger.speed_pull, speed_fire: plunger.speed_fire, material: plunger.material } };
  const pred = B.componentItems('shooter', s).map(([, it]) => it);
  [[release, s.release], [plunger, s.plunger]].forEach(([a, part], n) => { const o = Object.fromEntries(Object.keys(a).filter((k) => !same(a[k], pred[n][k])).map((k) => [k, a[k]])); if (Object.keys(o).length) part.vpx = o; });
  layout.shooter = s;
}
for (const k of ['walls', 'slingshots', 'flippers', 'bumpers', 'targets', 'rollovers']) if (!layout[k].length) delete layout[k];

// Materials: stock ones by name, generated ones as {name, base, color}, anything else with overrides.
const stock = B.readJson(path.join(__dirname, 'base', 'materials.json'));
for (const m of materials) {
  const s = stock.find((x) => x.name === m.name);
  if (s && same(s, m)) { layout.materials.push({ stock: m.name }); continue; }
  let done = false;
  for (const base of stock.map((x) => x.name)) {
    const c = { name: m.name, base, color: m.base_color };
    if (same(B.buildMaterials({ materials: [c] })[0], m)) { layout.materials.push(c); done = true; break; }
  }
  if (!done) {
    const c = { name: m.name, base: 'Playfield', color: m.base_color };
    const p = B.buildMaterials({ materials: [c] })[0];
    c.vpx = Object.fromEntries(Object.keys(m).filter((k) => !same(m[k], p[k])).map((k) => [k, m[k]]));
    layout.materials.push(c);
  }
}
// Table settings that differ from the generator's defaults.
const gd = B.buildGamedata(layout.table);
const gdo = Object.fromEntries(Object.keys(gamedata).filter((k) => !same(gamedata[k], gd[k])).map((k) => [k, gamedata[k]]));
if (Object.keys(gdo).length) layout.table.gamedata = gdo;
const inf = B.buildInfo(layout.table);
const info0 = Object.fromEntries(Object.keys(info).filter((k) => !same(info[k], inf[k])).map((k) => [k, info[k]]));
if (Object.keys(info0).length) layout.table.info = info0;

fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
fs.writeFileSync(outFile, stringify(layout) + '\n');
fs.rmSync(tmp, { recursive: true, force: true });
const n = (k) => (layout[k] || []).length;
console.log(`Imported ${path.basename(vpx)}: ${n('walls')} walls, ${n('slingshots')} slingshots, ${n('flippers')} flippers, drain ${layout.drain ? 'yes' : 'no'}, shooter ${release && plunger ? 'yes' : 'no'}, ${n('bumpers')} bumpers, ${n('targets')} targets, ${n('rollovers')} rollovers, ${layout.materials.length} materials`);
const withO = ['walls', 'slingshots', 'flippers', 'bumpers', 'targets', 'rollovers'].flatMap((k) => (layout[k] || []).filter((c) => c.vpx).map((c) => `${c.name} (${Object.keys(c.vpx).join(', ')})`));
console.log(`Components with vpx overrides: ${withO.length ? withO.join('; ') : 'none'}`);
if (layout.table.gamedata) console.log(`Table setting overrides: ${Object.keys(layout.table.gamedata).join(', ')}`);
if (skipped.length) console.log(`Not imported (unsupported): ${skipped.join(', ')}`);
