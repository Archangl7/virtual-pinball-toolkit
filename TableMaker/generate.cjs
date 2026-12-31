#!/usr/bin/env node
'use strict';
// TableMaker generator: layout JSON -> playable .vpx (plus a test copy for the regression driver).
//
// Usage (from the repository root):
//   node TableMaker/generate.cjs <tables/<name>/layout.json> [--force]
//
// Writes, next to the layout:
//   build/<output>.vpx          the table (table.output, default <table.name>.vpx); refuses to overwrite without --force
//   .work/stage/                the extracted folder that vpxtool assembled
//   .work/reextract/            the built table extracted again; every game item must round-trip unchanged
//   .work/verify/ramp-test.vpx  byte-identical copy of the build, and ramp-test.vbs, its test script (sidecar):
//                               the table script with the test hook on, the shared harness and the generated plan.
// Then run:  run-regression-watchdog.ps1 -Dir <tables/<name>/.work/verify>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const B = require('./lib/build.cjs');
const { tableScript } = require('./lib/script.cjs');
const { testScript } = require('./lib/testplan.cjs');
const { validate } = require('./lib/validate.cjs');

const ROOT = path.resolve(__dirname, '..');
const CFG = require('./lib/config.cjs'); // this PC's paths
const VPXTOOL = CFG.vpxtool;
for (const [need, how] of [[VPXTOOL, 'download vpxtool (SETUP.md)'], [path.join(__dirname, 'modules', 'physics.vbs'), 'run TableMaker/tools/import-vpw.cjs once (SETUP.md)'], [path.join(__dirname, 'base', 'templates', 'Light.json'), 'run TableMaker/tools/import-vpx-parts.cjs once (SETUP.md)']]) {
  if (!fs.existsSync(need)) { console.error(`Missing: ${need}\nTo fix it, ${how}.`); process.exit(2); }
}
const args = process.argv.slice(2);
const layoutFile = args.find((a) => !a.startsWith('--'));
if (!layoutFile) { console.error('usage: generate.cjs <layout.json> [--force] [--allow-geometry]'); process.exit(2); }
const layout = JSON.parse(fs.readFileSync(layoutFile, 'utf8'));
const baked = require('./lib/bake.cjs')(layout, __dirname); if (baked.length) console.log('Baked light: ' + baked.join(', '));
const errors = validate(layout);
if (errors.length) { console.error('Layout errors:\n  ' + errors.join('\n  ')); process.exit(1); }

const dir = path.dirname(path.resolve(layoutFile));
// supplied art: image paths in the layout are relative to its folder
for (const o of [layout.art && layout.art.playfield_image, layout.displays && layout.displays.backglass]) if (o && typeof o === 'object' && (o.path || o.image)) { const k = o.path ? 'path' : 'image'; o[k] = path.resolve(dir, o[k]); }
const out = path.join(dir, 'build', layout.table.output || `${layout.table.name}.vpx`);
if (fs.existsSync(out) && !args.includes('--force')) { console.error(`${out} exists; pass --force to replace it`); process.exit(1); }
const work = path.join(dir, '.work');
const stage = path.join(work, 'stage');

const L0 = B.expandLayout(layout);
// Geometry check first (lib/geocheck.cjs): ball pinch points and ramp problems stop the build before VPX ever runs.
const geo = require('./lib/geocheck.cjs').geocheck(B.allItems(L0), ((L) => ({ width: L.table.width ?? 952, height: L.table.height, drain: { x: L.drain.x, y: L.drain.y, radius: L.drain.radius ?? 54 }, plunger: { x: L.shooter.plunger.x, y: L.shooter.plunger.y }, flipperY: Math.max(...L.flippers.map((c) => c.y)) }))(L0));
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(work, 'geocheck.json'), JSON.stringify(geo, null, 2) + '\n');
for (const w of geo.warnings) console.log('geometry warning: ' + w);
if (geo.errors.length) {
  console.error('GEOMETRY ERRORS (' + geo.errors.length + '):\n  ' + geo.errors.join('\n  '));
  if (!args.includes('--allow-geometry')) { console.error('Not built. Fix the layout, or pass --allow-geometry to build anyway.'); process.exit(1); }
}
const script = tableScript(L0, require("./lib/polish.cjs").polishItems(L0, B.template).lamps);
// VPX refuses a table with a very long script line ("Line too long"); it opened 1230 and refused 5947 characters (2026-12-23)
{ const k = script.split("\n").findIndex((x) => x.length > 1800); if (k >= 0) { console.error(`refuses: script line ${k + 1} is ${script.split("\n")[k].length} characters, too long for VPX`); process.exit(1); } }
const { items, layout: L } = B.writeStage(layout, stage, script);
// a light the script names but the table doesn't have stops the game when that line runs, maybe only hours in (three lanterns, 2026-12-27)
{ const have = new Set(items.map((q) => (Array.isArray(q) ? q[1] : q).name)), gone = [...new Set(script.split(/\r?\n/).flatMap((x) => x.replace(/"[^"]*"/g, '').split("'")[0].match(/\bL_\w+(?=\.)/g) || []))].filter((n) => !have.has(n)); if (have.size && gone.length) { console.error(`refuses: the script uses lights the table doesn't have: ${gone.join(', ')}`); process.exit(1); } }
fs.mkdirSync(path.dirname(out), { recursive: true });
// Editor edits are never overwritten (user 2026-12-23: walls are edited live in the VPX editor). Each build keeps an as-built copy
// in build/.as-built/; if the table differs from it, the user changed it in VPX. Then the build stops until tools/readback.cjs has
// read the edits (it records the edited file's hash in editor-walls.json), or --overwrite-edits is given.
const asBuilt = path.join(path.dirname(out), '.as-built', path.basename(out));
const fileSha = (f) => require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
if (fs.existsSync(out) && fs.existsSync(asBuilt) && !args.includes('--overwrite-edits')) {
  const now = fileSha(out), ew = path.join(path.dirname(path.dirname(out)), 'editor-walls.json');
  const read = fs.existsSync(ew) && JSON.parse(fs.readFileSync(ew, 'utf8')).edited_sha === now;
  if (now !== fileSha(asBuilt) && !read) {
    console.error(`${path.relative(process.cwd(), out)} was changed in the VPX editor since it was built. Read the edits back first:\n  node TableMaker/tools/readback.cjs ${path.relative(process.cwd(), out)}\nor pass --overwrite-edits to throw them away.`);
    process.exit(1);
  }
}
execFileSync(VPXTOOL, ['assemble', '-f', stage, out], { stdio: 'pipe' });
fs.mkdirSync(path.dirname(asBuilt), { recursive: true }); fs.copyFileSync(out, asBuilt);

// Round-trip control: extract the build again and compare every file we wrote.
const re = path.join(work, 'reextract');
fs.rmSync(re, { recursive: true, force: true });
execFileSync(VPXTOOL, ['extract', '-f', '-o', re, out], { stdio: 'pipe' });
const near = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(a));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => near(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every((x) => near(a[x], b[x])); }
  return a === b;
};
const bad = [];
const counts3d = (t) => [(t.match(/^v /gm) || []).length, (t.match(/^f /gm) || []).length].join('/');
for (const f of fs.readdirSync(path.join(stage, 'gameitems'))) {
  if (f.endsWith('.obj')) { // meshes: same vertex and face counts after the round trip
    const p = path.join(re, 'gameitems', f);
    if (!fs.existsSync(p) || counts3d(fs.readFileSync(path.join(stage, 'gameitems', f), 'utf8')) !== counts3d(fs.readFileSync(p, 'utf8'))) bad.push(f);
    continue;
  }
  const a = JSON.parse(fs.readFileSync(path.join(stage, 'gameitems', f))), p = path.join(re, 'gameitems', f);
  if (!fs.existsSync(p) || !near(a, JSON.parse(fs.readFileSync(p)))) bad.push(f);
}
const rs = fs.readFileSync(path.join(re, 'script.vbs'), 'utf8').replace(/\r\n/g, '\n');
if (rs.trim() !== script.replace(/\r\n/g, '\n').trim()) bad.push('script.vbs');
if (bad.length) { console.error('ROUND TRIP FAILED: ' + bad.join(', ')); process.exit(1); }

// Test copy for the regression driver (the build itself carries no test code).
const verify = path.join(work, 'verify');
fs.mkdirSync(verify, { recursive: true });
fs.copyFileSync(out, path.join(verify, 'ramp-test.vpx'));
const trace = path.join(verify, 'ramp-test.txt');
const testVbs = testScript(L, items, script, trace);
// VPX: "The current maximum script line length is 2048", and the table doesn't start (2026-12-28)
for (const [what, s] of [['script', script], ['test script', testVbs]]) s.split(/\r?\n/).forEach((l, i) => { if (l.length > 2040) throw new Error(`${what} line ${i + 1} is ${l.length} characters, VPX allows 2048: ${l.slice(0, 90)}`); });
fs.writeFileSync(path.join(verify, 'ramp-test.vbs'), testVbs.replace(/\r?\n/g, '\r\n'));

// Script compile check (2026-12-18): the Windows VBScript parser (cscript) reads the test script before VPX does.
// A compilation error stops here with its line; the runtime error that follows (VPX objects don't exist outside VPX)
// is expected and ignored. Top-level code only creates a dictionary before it reaches a table object, so nothing runs.
{
  const chk = path.join(work, 'vbscheck');
  fs.mkdirSync(chk, { recursive: true });
  const vbs = path.join(chk, 'check.vbs');
  // controller.vbs is put inline (VPX loads it with ExecuteGlobal), so a name clash with it is a compile error here
  const ctl = path.join(CFG.scriptsDir, 'controller.vbs');
  let tv = fs.readFileSync(path.join(verify, 'ramp-test.vbs'), 'utf8');
  if (fs.existsSync(ctl)) tv = tv.replace('ExecuteGlobal GetTextFile("controller.vbs")', () => fs.readFileSync(ctl, 'utf8').replace(/^\s*Option Explicit.*$/gim, ''));
  fs.writeFileSync(vbs, tv);
  const lost = require('./lib/names.cjs').undefinedNames(script, [...items.map((x) => x[1].name), ...(L.collections || []).map((c) => c.name)]);
  if (lost.length) { console.error(`SCRIPT USES NAMES NOTHING DEFINES:\n${lost.map((x) => `  ${x.name} (script line ${x.line}): ${x.text.slice(0, 120)}`).join('\n')}`); process.exit(1); }
  let msg = '';
  try { msg = execFileSync('cscript', ['//nologo', '//T:10', vbs], { stdio: 'pipe' }).toString(); } catch (e) { msg = String(e.stdout || '') + String(e.stderr || ''); }
  const m = msg.match(/\((\d+), (\d+)\) Microsoft VBScript compilation error: ([^\r\n]*)/);
  if (m) {
    const line = fs.readFileSync(vbs, 'utf8').split(/\r?\n/)[+m[1] - 1];
    console.error(`SCRIPT COMPILE ERROR at test-script line ${m[1]}: ${m[3]}\n  ${line}`);
    process.exit(1);
  }
}

// Cabinet events and default DOF rows (lib/cabinet.cjs), next to the build
const cabJ = require('./lib/cabinet.cjs').writeCabinetFiles(L0, path.dirname(out));
// Displays (lib/displays.cjs): backglass + FullDMD panel (.directb2s) and B2STableSettings.xml (DOF plugin on) next to
// the build, and copies for the test copy (B2S finds <table>.directb2s). Placement comes from the global ScreenRes.txt
// and DmdDevice.ini; a table .res / DmdDevice.ini is copied only when the layout overrides placement.
const bgBase = path.basename(out, '.vpx');
fs.rmSync(path.join(path.dirname(out), 'backglass'), { recursive: true, force: true });
{ const pk = require('./lib/pup.cjs').writePack(L0, path.dirname(out)); if (pk) console.log(`PuP score screen: ${path.relative(process.cwd(), pk)}, to copy into PinUPSystem/PUPVideos`); }
const bg = require('./lib/displays.cjs').writeDisplays(L0, path.dirname(out), bgBase, (L0.rules && L0.rules.balls) || 3);
fs.copyFileSync(bg.directb2s, path.join(verify, 'ramp-test.directb2s'));
for (const [src, dst] of [[bg.res, 'ramp-test.res'], [bg.dmdIni, 'DmdDevice.ini']]) {
  fs.rmSync(path.join(verify, dst), { force: true });
  if (src) fs.copyFileSync(src, path.join(verify, dst));
}
fs.copyFileSync(bg.b2sSettings, path.join(verify, 'B2STableSettings.xml'));

const sha = crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex').toUpperCase();
const counts = {};
for (const [type] of items) counts[type] = (counts[type] || 0) + 1;
console.log(`Built ${path.relative(ROOT, out)}  SHA-256 ${sha}`);
console.log(`Items: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}; round trip OK (${items.length} items + script)`);
console.log(`Cabinet: ${cabJ.enabled ? 'B2S and DOF on' : 'off'}, DOF name ${cabJ.game_name}, ${cabJ.events.length} events + ${cabJ.parts.length} part events (build/cabinet-events.json)`);
console.log(`Displays: ${path.relative(ROOT, bg.directb2s)} + B2STableSettings.xml: backglass ${bg.D.backglass.enabled ? bg.D.lights ? `${bg.D.lights.list.length} shaped lights` : `${bg.D.features.length} feature lamps + ${bg.D.chaseCount} chase bulbs` : 'off'}, FullDMD ${bg.D.fulldmd.enabled ? 'on' : 'off'}, FlexDMD ${bg.D.flexdmd.enabled ? bg.D.flexdmd.mode : 'off'}; placement: ${bg.res ? 'table .res (override)' : 'global ScreenRes.txt'}, ${bg.dmdIni ? 'table DmdDevice.ini (override)' : 'global DmdDevice.ini'}`);
console.log(`Test copy: ${path.relative(ROOT, verify)} (run-regression-watchdog.ps1 -Dir ${path.relative(ROOT, verify)})`);
