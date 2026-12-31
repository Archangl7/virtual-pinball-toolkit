'use strict';
// Displays for every generated table (M4, 2026-12-18). The generator defines display CONTENT and behaviour; the
// cabinet's own global files define WHERE things go (user's rule, 2026-12-18):
//   - B2S backglass and FullDMD positions: the global ScreenRes.txt (C:\vPinball\VisualPinball\Tables), set once
//     with the B2S screen-res editor. No <table>.res is written by default (B2S would prefer it over ScreenRes.txt).
//   - FlexDMD outputs and window (virtual DMD, ZeDMD and any other dmdext output): the global
//     VPinMAME\DmdDevice.ini. No table DmdDevice.ini is written by default.
//   - B2STableSettings.xml IS written next to every table: B2S reads it from the table's folder, and without
//     ArePluginsOn there it never loads the DOF plugin (found 2026-12-18).
// Content:
//   backglass  B2S main panel: original art drawn in code (tools/draw-displays.ps1): title marquee, medallion, one
//              feature lamp per kind of part on the table and a ring of chase bulbs, animated by modules/displays.vbs.
//   fulldmd    B2S's DMD panel (DMDType 3, placed by ScreenRes.txt lines 8-11): four player scores, credits, match,
//              ball and status lamps (modules/awards.vbs TMBgSync).
//   flexdmd    FlexDMD 128x32 (modules/game.vbs). mode only changes the art:
//                region       the FullDMD panel has a dark slot (flexdmd.region, FullDMD pixels) for the virtual DMD;
//                             line the virtual DMD up with it once in the global DmdDevice.ini
//                alongside    no slot; the virtual DMD is wherever the global DmdDevice.ini puts it
//                independent  no FullDMD panel at all
// Optional per-table overrides (not standard): displays.screen_res {playfield, backglass, fulldmd: {x,y,w,h}} writes a
// <table>.res; displays.dmddevice {window: {x,y,w,h}, outputs: {section: {enabled, ...keys}}} writes a table
// DmdDevice.ini (the global one plus these changes), which play-table.ps1 and the test driver pass with DMDDEVICE_CONFIG.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..');
const B2STOOL = path.join(ROOT, '.agents', 'skills', 'vpx-b2s-backglass', 'scripts', 'make-directb2s.cjs');
const DRAW = path.join(__dirname, '..', 'tools', 'draw-displays.ps1');

const DEFAULTS = {
  backglass: { enabled: true, chase: 28 },
  fulldmd: { enabled: true },
  flexdmd: { enabled: true, mode: 'region', region: { x: 360, y: 730, w: 1200, h: 300 } },
  screen_res: null, // override only
  dmddevice: null, // override only
};
const GLOBAL_DMD_INI = require('./config.cjs').dmdIni;
// backglass feature lamps: B2S ID, label, and the cabinet events (lib/cabinet.cjs) that flash it
const FEATURES = [
  ['Pops', 'POP BUMPERS', 60, [106, 107, 108, 109], (L) => (L.bumpers || []).length],
  ['Slings', 'SLINGSHOTS', 61, [103, 104], (L) => L.flipper_assembly || (L.slings || []).length],
  ['Targets', 'TARGETS', 62, [112, 113, 116], (L) => (L.targets || []).length + (L.drop_banks || []).length],
  ['Ramps', 'RAMPS', 63, [114], (L) => (L.ramps || []).length + (L.wireforms || []).length],
  ['Lanes', 'LANES', 64, [117, 118], (L) => (L.rollovers || []).length],
  ['Spinner', 'SPINNER', 65, [110], (L) => (L.spinners || []).length],
  ['Scoop', 'SCOOP', 66, [111, 115], (L) => (L.kickers || []).length + (L.scoops || []).length],
];
const BIG = [120, 121, 122, 123, 124, 125, 130, 131, 132, 133, 134]; // award, game start, ball saved, high score, skill/hot shot, milestones

const merge = (a, b) => { if (!b || typeof b !== 'object' || Array.isArray(b)) return b === undefined ? a : b; const o = { ...a }; for (const k of Object.keys(b)) o[k] = merge(a ? a[k] : undefined, b[k]); return o; };

function displaysConfig(L) {
  const D = merge(DEFAULTS, L.displays || {});
  if (!['region', 'alongside', 'independent'].includes(D.flexdmd.mode)) throw new Error(`displays.flexdmd.mode must be region, alongside or independent (got ${D.flexdmd.mode})`);
  if (D.flexdmd.mode === 'independent') D.fulldmd.enabled = false;
  if (D.flexdmd.mode === 'region' && !D.fulldmd.enabled) D.flexdmd.mode = 'alongside';
  const lights = (D.backglass.enabled && D.backglass.image && D.backglass.lights) || null; // shaped see-through lights (tools/make-backglass-lights.py) instead of feature lamps
  const features = lights ? [] : FEATURES.filter((f) => f[4](L)).slice(0, 6).map(([name, text, b2sid, events]) => ({ name, text, b2sid, events }));
  const name = L.table.name || 'table';
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 997;
  return { ...D, lights, features, hue: D.backglass.hue ?? (h * 37) % 360, seed: h, chaseFirst: 80, chaseCount: D.backglass.enabled ? D.backglass.chase : 0, big: BIG };
}

// VBScript constants and the event-to-lamp map for modules/displays.vbs
function displaysScript(L, mod) {
  const D = displaysConfig(L);
  if (D.lights) return lightsScript(D, mod);
  const cases = D.backglass.enabled ? D.features.map((f) => `        Case ${f.events.join(', ')}: TMBgEventLamp = ${f.b2sid}`).join('\n') : '';
  return mod('displays.vbs')
    .replace('{{BG_ON}}', D.backglass.enabled ? 'True' : 'False')
    .replace('{{CHASE_FIRST}}', D.chaseFirst).replace('{{CHASE_COUNT}}', D.chaseCount)
    .replace('{{FEATURES}}', D.backglass.enabled && D.features.length ? `Array(${D.features.map((f) => f.b2sid).join(', ')})` : 'Array()')
    .replace('{{EVENT_CASES}}', cases)
    .replace('{{BIG_EVENTS}}', D.big.join(', '))
    .replace('{{DMD_ON}}', D.flexdmd.enabled ? 'True' : 'False')
    .replace('{{DMD_MODE}}', D.flexdmd.mode)
    .replace('{{FULLDMD_ON}}', D.fulldmd.enabled ? 'True' : 'False')
    .replace('{{LAYOUT_NOTE}}', placementNote(D));
}

const placementNote = (D) => `Placement: ${D.screen_res ? 'this table\'s .res' : 'the global ScreenRes.txt'} (backglass, FullDMD) and ${D.dmddevice ? 'this table\'s DmdDevice.ini' : 'the global DmdDevice.ini'} (FlexDMD, mode ${D.flexdmd.mode}).`;

// the same for shaped lights: lights.list [{ name, id }], play { id: VBScript condition }, flash { id: [events] }, seq [ids]
function lightsScript(D, mod) {
  const { list, play = {}, flash = {}, seq = [] } = D.lights, own = list.filter((q) => !q.steps).map((q) => q.id); // lights with steps are driven by TMBgGems (lib/pup.cjs)
  for (const id of [...Object.keys(play), ...Object.keys(flash), ...seq].map(Number)) if (!own.includes(id)) throw new Error(`displays.backglass.lights: no light with id ${id}`);
  const by = {}; for (const [id, evs] of Object.entries(flash)) for (const e of evs) (by[e] = by[e] || []).push(id);
  const fill = { LAYOUT_NOTE: placementNote(D), BG_ON: 'True', DMD_ON: D.flexdmd.enabled ? 'True' : 'False', FULLDMD_ON: D.fulldmd.enabled ? 'True' : 'False', DMD_MODE: D.flexdmd.mode,
    CHASE_FIRST: D.chaseFirst, CHASE_COUNT: D.chaseCount, LIGHTS: `Array(${own.join(', ')})`, SEQ: `Array(${seq.join(', ')})`, BIG_EVENTS: D.big.join(', '),
    EVENT_CASES: Object.entries(by).map(([e, ids]) => `        Case ${e}: ${ids.map((i) => `TMBgFlashOn ${i}`).join(': ')}`).join('\n'),
    PLAY_CASES: Object.entries(play).map(([id, c]) => `        Case ${id}: TMBgPlay = (${c})   ' ${list.find((q) => q.id === +id).name}`).join('\n') };
  return mod('displays-lights.vbs').replace(/\{\{(\w+)\}\}/g, (m, k) => fill[k] ?? m);
}

// override only: the cabinet's global DmdDevice.ini (read, never written) plus the table's window and outputs
function dmdDeviceIni(D) {
  if (!fs.existsSync(GLOBAL_DMD_INI)) throw new Error(`displays.dmddevice needs the global ${GLOBAL_DMD_INI} as its base`);
  const base = GLOBAL_DMD_INI;
  let ini = fs.readFileSync(base, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const w = D.dmddevice.window, outputs = { ...(D.dmddevice.outputs || {}) };
  if (w) outputs.virtualdmd = { ...(outputs.virtualdmd || {}), left: w.x, top: w.y, width: w.w, height: w.h };
  // sections in order, each a list of lines; a key is replaced in place or added after the section header
  const secs = [];
  for (const line of ini.split("\n")) { const m = /^\[([^\]]+)\]/.exec(line); if (m || !secs.length) secs.push({ name: m ? m[1].toLowerCase() : "", lines: [] }); secs[secs.length - 1].lines.push(line); }
  for (const [sec, keys] of Object.entries(outputs)) {
    let S = secs.find((x) => x.name === sec.toLowerCase());
    if (!S) { S = { name: sec.toLowerCase(), lines: [`[${sec}]`] }; secs.push(S); }
    for (const [k, v] of Object.entries(keys)) {
      const i = S.lines.findIndex((l) => new RegExp(`^\\s*${k.replace(".", "\\.")}\\s*=`, "i").test(l));
      if (i >= 0) S.lines[i] = `${k} = ${v}`; else S.lines.splice(1, 0, `${k} = ${v}`);
    }
  }
  ini = secs.map((x) => x.lines.join("\n")).join("\n");
  return `; TableMaker per-table OVERRIDE (layout displays.dmddevice): the global DmdDevice.ini plus this table's changes.\n; Used only through DMDDEVICE_CONFIG (test driver, tools/play-table.ps1); the global DmdDevice.ini is not touched.\n${ini}`.replace(/\n/g, '\r\n');
}

const B2S_SETTINGS = `<B2STableSettings>
  <ArePluginsOn>1</ArePluginsOn>
  <DefaultStartMode>2</DefaultStartMode>
  <DisableFuzzyMatching>1</DisableFuzzyMatching>
  <FormToFront>1</FormToFront>
  <ShowStartupError>0</ShowStartupError>
</B2STableSettings>
`;

function writeDisplays(L, outDir, base, balls) {
  const D = displaysConfig(L);
  const work = path.join(outDir, 'displays');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const drawSpec = {
    title: L.table.title || L.table.name, seed: D.seed, hue: D.hue, balls, chase: { first: D.chaseFirst, count: D.backglass.chase },
    features: D.features.map(({ name, text, b2sid }) => ({ name, text, b2sid })),
    bg: { w: 1920, h: 1080, image: D.backglass.image || null, crop: D.backglass.crop || null, glows: D.backglass.glows || [], title: D.backglass.title || null, ...(D.lights ? { lights: D.lights } : {}) }, dmd: { w: 1920, h: 1080, slot: D.flexdmd.mode === 'region' ? D.flexdmd.region : null },
  };
  fs.writeFileSync(path.join(work, 'draw-spec.json'), JSON.stringify(drawSpec, null, 1));
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', DRAW, '-Spec', path.join(work, 'draw-spec.json'), '-Out', work], { stdio: 'pipe' });
  if (D.backglass.image) { // supplied art replaces the drawn backglass (tools/make-backglass-image.py; with `lights`, make-backglass-lights.py)
    const PY = require('./config.cjs').python;
    execFileSync(PY, ['-I', path.join(__dirname, '..', 'tools', D.lights ? 'make-backglass-lights.py' : 'make-backglass-image.py'), path.join(work, 'draw-spec.json'), work], { stdio: 'pipe' });
  }
  if (D.fulldmd.enabled && D.fulldmd.art) { // own panel art: dmd-dark.png, dmd-lit.png, dmd-lamps.json, dmd-scores.json, plus the lamps' own pictures
    const src = path.join(__dirname, '..', D.fulldmd.art), pics = path.join(__dirname, '..', D.fulldmd.pictures || D.fulldmd.art);
    for (const f of ['dmd-dark.png', 'dmd-lit.png', 'dmd-lamps.json', 'dmd-scores.json']) fs.copyFileSync(path.join(src, f), path.join(work, f));
    for (const b of JSON.parse(fs.readFileSync(path.join(src, 'dmd-lamps.json'), 'utf8'))) if (b.image) fs.copyFileSync(path.join(pics, b.image), path.join(work, b.image));
  }
  const spec = {
    name: L.table.title || L.table.name, author: 'TableMaker (generated, temporary art)', width: 1920, height: 1080,
    artDark: 'bg-dark.png', artLit: 'bg-lit.png', bulbsFile: 'bg-lamps.json', scores: [], ledLit: '#ff5a1e', ledDark: '#1c0e08', ledGlow: 900, ledThickness: 1600, ledShear: 7,
  };
  if (!D.backglass.enabled) { spec.bulbsFile = undefined; spec.bulbs = []; }
  if (D.fulldmd.enabled) {
    spec.dmd = { width: 1920, height: 1080, artDark: 'dmd-dark.png', artLit: 'dmd-lit.png', bulbsFile: 'dmd-lamps.json', scoresFile: 'dmd-scores.json' };
  }
  // override only: a <table>.res (B2S reads it before the global ScreenRes.txt); the DMD panel is placed from the
  // backglass screen's corner
  const SR = D.screen_res;
  if (SR) {
    spec.res = { playfieldW: SR.playfield.w, playfieldH: SR.playfield.h, backglassW: SR.backglass.w, backglassH: SR.backglass.h, backglassScreen: `@${SR.backglass.x}`, backglassX: 0, backglassY: SR.backglass.y };
    if (D.fulldmd.enabled && SR.fulldmd) Object.assign(spec.res, { dmdW: SR.fulldmd.w, dmdH: SR.fulldmd.h, dmdX: SR.fulldmd.x - SR.backglass.x, dmdY: SR.fulldmd.y - SR.backglass.y });
  }
  for (const f of [base + '.res', 'DmdDevice.ini']) fs.rmSync(path.join(outDir, f), { force: true }); // no stale overrides
  fs.writeFileSync(path.join(work, 'b2s-spec.json'), JSON.stringify(spec, null, 1));
  execFileSync('node', [B2STOOL, path.join(work, 'b2s-spec.json'), outDir, base], { stdio: 'pipe' });
  fs.renameSync(path.join(outDir, 'art'), path.join(work, 'art'));
  if (D.dmddevice) fs.writeFileSync(path.join(outDir, 'DmdDevice.ini'), dmdDeviceIni(D));
  fs.writeFileSync(path.join(outDir, 'B2STableSettings.xml'), B2S_SETTINGS);
  const summary = { placement: { b2s: SR ? 'table .res (override)' : 'global ScreenRes.txt', flexdmd: D.dmddevice ? 'table DmdDevice.ini (override)' : 'global DmdDevice.ini' }, backglass: { ...D.backglass, ...(D.lights ? { lights: D.lights.list.map((q) => [q.name, q.id]) } : {}), features: D.features, chase: [D.chaseFirst, D.chaseCount] }, fulldmd: D.fulldmd, flexdmd: D.flexdmd, overrides: { screen_res: SR, dmddevice: D.dmddevice } };
  fs.writeFileSync(path.join(outDir, 'displays.json'), JSON.stringify(summary, null, 1) + '\n');
  return { D, directb2s: path.join(outDir, base + '.directb2s'), res: SR ? path.join(outDir, base + '.res') : null, dmdIni: D.dmddevice ? path.join(outDir, 'DmdDevice.ini') : null, b2sSettings: path.join(outDir, 'B2STableSettings.xml') };
}

module.exports = { DEFAULTS, displaysConfig, displaysScript, writeDisplays };
