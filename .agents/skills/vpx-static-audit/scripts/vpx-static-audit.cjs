#!/usr/bin/env node
// vpx-static-audit: read-only static checks for a VPX table.
//
// Usage:
//   node vpx-static-audit.cjs <table.vpx | extracted-dir> [--out <dir>]
//        [--vpxtool <exe>] [--scripts-dir <dir>] [--label <text>]
//
// For a .vpx it runs `vpxtool audit`, extracts a media-free copy into
// <out>/_extract with `vpxtool extract --no-media`, and hashes the input before
// and after so the report proves the table was not modified. For an extracted
// directory (a folder holding gameitems/ and script.vbs) it skips both vpxtool
// steps. Writes audit-report.md and audit-report.json to <out>.
//
// Exit codes: 0 no ERROR findings, 1 one or more ERROR findings,
//             2 usage or tool failure (no verdict).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const SKILL_VERSION = '1.0.0';
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const DEFAULTS = {
  vpxtool: path.join(ROOT, 'tools', 'vpxtool', 'vpxtool.exe'),
  scriptsDir: require(path.join(ROOT, 'TableMaker', 'lib', 'config.cjs')).scriptsDir,
};
const NAME_LIMIT = 31; // VLM exporter truncates longer names; the table then fails to start.
const WINDING_TYPES = ['Wall', 'Trigger', 'Light', 'Flasher', 'Rubber'];
const EVENT_SUFFIXES = new Set(['hit', 'unhit', 'timer', 'slingshot', 'spin', 'collide', 'animate',
  'init', 'keydown', 'keyup', 'exit', 'paused', 'unpaused', 'dropped', 'raised', 'optionevent',
  'mousedown', 'mouseup', 'limiteos', 'limitbos', 'contact']);
const SWITCH_TYPES = new Set(['Trigger', 'HitTarget', 'Kicker', 'Spinner', 'Bumper', 'Gate']);

function fail(msg) { console.error('vpx-static-audit: ' + msg); process.exit(2); }

function parseArgs(argv) {
  const a = { input: null, out: null, vpxtool: DEFAULTS.vpxtool, scriptsDir: DEFAULTS.scriptsDir, label: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => { if (i + 1 >= argv.length) fail('missing value for ' + k); return argv[++i]; };
    if (k === '--out') a.out = next();
    else if (k === '--vpxtool') a.vpxtool = next();
    else if (k === '--scripts-dir') a.scriptsDir = next();
    else if (k === '--label') a.label = next();
    else if (k === '-h' || k === '--help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 16).join('\n')); process.exit(0); }
    else if (k.startsWith('--')) fail('unknown option ' + k);
    else if (!a.input) a.input = k;
    else fail('only one input is supported');
  }
  if (!a.input) fail('give a .vpx file or an extracted table directory (see --help)');
  return a;
}

function stamp() {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase(); }
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }

// ---------------------------------------------------------------- VBScript --
// Strip a line's comment and blank out string contents (keeps quotes) so that
// keywords inside strings and comments are ignored.
function cleanLine(line) {
  let out = '', inStr = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inStr) {
      if (c === '"') { if (line[i + 1] === '"') { out += '  '; i++; continue; } inStr = false; out += c; }
      else out += ' ';
    } else if (c === '"') { inStr = true; out += c; }
    else if (c === "'") break;
    else out += c;
  }
  if (/^\s*rem(\s|$)/i.test(out)) return '';
  return out;
}

// Returns logical statements with 1-based source line numbers.
function statements(src) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out = []; let buf = '', start = 0;
  lines.forEach((raw, idx) => {
    const c = cleanLine(raw);
    if (!buf) start = idx + 1;
    if (/\s_\s*$/.test(c)) { buf += c.replace(/\s_\s*$/, ' '); return; }
    buf += c;
    // split on ':' outside strings (strings are already blanked, quotes kept)
    let part = '', inStr = false;
    for (const ch of buf) {
      if (ch === '"') inStr = !inStr;
      if (ch === ':' && !inStr) { if (part.trim()) out.push({ text: part.trim(), line: start }); part = ''; }
      else part += ch;
    }
    if (part.trim()) out.push({ text: part.trim(), line: start });
    buf = '';
  });
  return out;
}

const RE_PROC = /^(?:(?:public|private)\s+)?(?:default\s+)?(sub|function|property\s+(?:get|let|set))\s+([a-z_][\w]*)/i;
const RE_END_PROC = /^end\s+(sub|function|property)\b/i;
const RE_CLASS = /^(?:(?:public|private)\s+)?class\s+([a-z_]\w*)/i;
const RE_END_CLASS = /^end\s+class\b/i;
// ReDim is deliberately excluded: "Dim x" followed by "ReDim x(n)" is valid and is not a redeclaration.
const RE_DIM = /^(?:dim|public|private)\s+(?!sub\b|function\b|property\b|const\b|default\b|class\b)(.+)$/i;
const RE_CONST = /^(?:(?:public|private)\s+)?const\s+(.+)$/i;

function splitNames(list) {
  // "a, b(3), c" -> names; ignores dimension expressions
  const names = []; let depth = 0, cur = '';
  for (const ch of list) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { names.push(cur); cur = ''; } else cur += ch;
  }
  names.push(cur);
  return names.map((s) => (s.trim().match(/^([a-z_]\w*)/i) || [])[1]).filter(Boolean);
}

function analyseScript(src) {
  const st = statements(src);
  const procs = [], globals = [], consts = [], classes = [];
  let inProc = null, inClass = null;
  for (const s of st) {
    const t = s.text;
    if (inClass) { if (RE_END_CLASS.test(t)) inClass = null; continue; }
    if (inProc) { if (RE_END_PROC.test(t)) inProc = null; continue; }
    let m;
    if ((m = t.match(RE_CLASS))) { classes.push({ name: m[1], line: s.line }); inClass = m[1]; continue; }
    if ((m = t.match(RE_PROC))) {
      const kind = m[1].toLowerCase().replace(/\s+/g, ' ');
      procs.push({ kind, name: m[2], line: s.line });
      // one-line procedure: "Sub x() : ... : End Sub" is split into statements, so End arrives later
      inProc = m[2]; continue;
    }
    if ((m = t.match(RE_CONST))) {
      m[1].split(',').forEach((part) => {
        const cm = part.trim().match(/^([a-z_]\w*)\s*=\s*(.+)$/i);
        if (cm) consts.push({ name: cm[1], value: cm[2].trim(), line: s.line });
      });
      continue;
    }
    if ((m = t.match(RE_DIM))) splitNames(m[1]).forEach((n) => globals.push({ name: n, line: s.line }));
  }
  return { statements: st, procs, globals, consts, classes };
}

function topLevelNames(file) {
  if (!fs.existsSync(file)) return null;
  const a = analyseScript(fs.readFileSync(file, 'latin1'));
  const map = new Map();
  for (const p of a.procs) map.set(p.name.toLowerCase(), { name: p.name, kind: p.kind });
  for (const g of a.globals) map.set(g.name.toLowerCase(), { name: g.name, kind: 'variable' });
  for (const c of a.consts) map.set(c.name.toLowerCase(), { name: c.name, kind: 'const' });
  for (const c of a.classes) map.set(c.name.toLowerCase(), { name: c.name, kind: 'class' });
  return map;
}

// ----------------------------------------------------------------- geometry --
function signedArea(points) {
  let a = 0;
  for (let i = 0; i < points.length; i++) { const p = points[i], q = points[(i + 1) % points.length]; a += p.x * q.y - q.x * p.y; }
  return a / 2;
}

function materialChecks(type, o) {
  // Returns the material fields that are visible but empty.
  const miss = [];
  const need = (cond, field) => { if (cond && !o[field]) miss.push(field); };
  switch (type) {
    case 'Wall': need(o.is_top_bottom_visible, 'top_material'); need(o.is_side_visible, 'side_material'); break;
    case 'Ramp': case 'Rubber': case 'Gate': case 'Spinner': case 'HitTarget': case 'Primitive': case 'Plunger': need(o.is_visible, 'material'); break;
    case 'Trigger': need(o.is_visible && o.shape !== 'none', 'material'); break;
    case 'Flipper': need(o.is_visible, 'material'); need(o.is_visible && o.rubber_thickness > 0, 'rubber_material'); break;
    case 'Kicker': need(o.kicker_type && o.kicker_type !== 'invisible', 'material'); break;
    case 'Bumper':
      need(o.is_cap_visible, 'cap_material'); need(o.is_base_visible, 'base_material');
      need(o.is_socket_visible, 'socket_material'); need(o.is_ring_visible, 'ring_material'); break;
    default: break;
  }
  return miss;
}

// ------------------------------------------------------------------- main --
function main() {
  const args = parseArgs(process.argv.slice(2));
  const input = path.resolve(args.input);
  if (!fs.existsSync(input)) fail('input not found: ' + input);
  const isVpx = fs.statSync(input).isFile();
  if (isVpx && !/\.vpx$/i.test(input)) fail('input file must be a .vpx');
  const base = isVpx ? path.basename(input, path.extname(input)) : path.basename(input);
  const out = path.resolve(args.out || path.join(isVpx ? path.dirname(input) : input, '.work', 'audit', `${base}-${stamp()}`));
  fs.mkdirSync(out, { recursive: true });

  const report = {
    tool: 'vpx-static-audit', version: SKILL_VERSION, generated: new Date().toISOString(),
    label: args.label, input, inputType: isVpx ? 'vpx' : 'extracted', out,
    hashBefore: null, hashAfter: null, inputUnchanged: null,
    vpxtool: null, summary: null, findings: [], inventory: {},
  };
  const add = (severity, check, message, where) => report.findings.push({ severity, check, message, where: where || null });

  let dir = input;
  if (isVpx) {
    if (!fs.existsSync(args.vpxtool)) fail('vpxtool not found at ' + args.vpxtool + ' (use --vpxtool)');
    report.hashBefore = sha256(input);
    const au = spawnSync(args.vpxtool, ['audit', input], { encoding: 'utf8' });
    if (au.error) fail('vpxtool audit could not run: ' + au.error.message);
    const auText = (au.stdout || '') + (au.stderr || '');
    fs.writeFileSync(path.join(out, 'vpxtool-audit.txt'), auText);
    report.vpxtool = { command: 'audit', exitCode: au.status, output: 'vpxtool-audit.txt' };
    for (const line of auText.split(/\r?\n/)) {
      const m = line.match(/^\s*(error|warning|suggestion|info):\s*(.+)$/i);
      if (!m) continue;
      const sev = { error: 'ERROR', warning: 'WARN', suggestion: 'INFO', info: 'INFO' }[m[1].toLowerCase()];
      add(sev, 'vpxtool-audit', m[2].trim());
    }
    dir = path.join(out, '_extract');
    const ex = spawnSync(args.vpxtool, ['extract', '--no-media', '-f', '-o', dir, input], { encoding: 'utf8' });
    if (ex.error || ex.status !== 0) fail('vpxtool extract failed: ' + (ex.error ? ex.error.message : ex.stderr));
    report.hashAfter = sha256(input);
    report.inputUnchanged = report.hashBefore === report.hashAfter;
    if (!report.inputUnchanged) add('ERROR', 'input-integrity', 'The input .vpx hash changed during the audit. Stop and investigate.');
  }

  const giDir = path.join(dir, 'gameitems');
  const scriptFile = path.join(dir, 'script.vbs');
  if (!fs.existsSync(giDir) || !fs.existsSync(scriptFile)) fail('no gameitems/ or script.vbs under ' + dir);

  // ---- game items
  const items = [];
  for (const f of fs.readdirSync(giDir).filter((x) => x.endsWith('.json')).sort()) {
    const type = f.split('.')[0];
    const o = Object.values(readJson(path.join(giDir, f)))[0] || {};
    items.push({ type, name: o.name || f.replace(/^[^.]+\.|\.json$/g, ''), file: f, o });
  }
  const gamedata = fs.existsSync(path.join(dir, 'gamedata.json')) ? readJson(path.join(dir, 'gamedata.json')) : {};
  const collections = fs.existsSync(path.join(dir, 'collections.json')) ? readJson(path.join(dir, 'collections.json')) : [];
  const tableName = gamedata.name || 'Table1';
  const itemNames = new Map();
  for (const it of items) {
    const k = it.name.toLowerCase();
    if (itemNames.has(k)) add('ERROR', 'duplicate-element-name', `Two elements share the name "${it.name}" (case-insensitive).`, it.file);
    else itemNames.set(k, it);
  }
  for (const c of collections) {
    if (itemNames.has(c.name.toLowerCase())) add('ERROR', 'collection-element-clash', `Collection "${c.name}" has the same name as an element.`, 'collections.json');
  }

  // ---- name length
  for (const n of [tableName, ...items.map((i) => i.name), ...collections.map((c) => c.name)]) {
    if (n.length > NAME_LIMIT) add('WARN', 'name-length', `"${n}" is ${n.length} characters; the VLM exporter cuts names over ${NAME_LIMIT} and the table then fails to start.`);
  }

  // ---- winding
  let windingChecked = 0, clockwise = 0;
  for (const it of items) {
    if (!WINDING_TYPES.includes(it.type)) continue;
    const pts = it.o.drag_points || [];
    if (pts.length < 3) continue;
    windingChecked++;
    if (signedArea(pts) > 0) { clockwise++; add('WARN', 'clockwise-outline', `${it.type} "${it.name}" is drawn clockwise; redraw counter-clockwise.`, it.file); }
  }
  report.inventory.outlines = { checked: windingChecked, clockwise };

  // ---- materials
  const matFile = path.join(dir, 'materials.json');
  const matNames = new Set(fs.existsSync(matFile) ? readJson(matFile).map((m) => m.name.toLowerCase()) : []);
  for (const it of items) {
    for (const field of materialChecks(it.type, it.o)) add('WARN', 'missing-material', `${it.type} "${it.name}" is visible but ${field} is empty; it can render pink on other machines.`, it.file);
  }
  report.inventory.materials = { defined: matNames.size, zCol: [...matNames].filter((n) => n.startsWith('zcol_')).length };

  // ---- script
  const src = fs.readFileSync(scriptFile, 'latin1');
  const sc = analyseScript(src);
  const procByName = new Map();
  for (const p of sc.procs) {
    const k = p.name.toLowerCase();
    if (procByName.has(k)) add('ERROR', 'duplicate-procedure', `${p.kind} "${p.name}" at line ${p.line} duplicates line ${procByName.get(k).line}; only the last definition runs.`, `script.vbs:${p.line}`);
    else procByName.set(k, p);
  }
  const scriptGlobals = [
    ...sc.globals.map((g) => ({ ...g, kind: 'variable' })),
    ...sc.consts.map((c) => ({ name: c.name, line: c.line, kind: 'const' })),
    ...sc.procs.map((p) => ({ name: p.name, line: p.line, kind: p.kind })),
    ...sc.classes.map((c) => ({ name: c.name, line: c.line, kind: 'class' })),
  ];
  const seenDecl = new Map();
  for (const g of scriptGlobals.filter((x) => x.kind === 'variable' || x.kind === 'const')) {
    const k = g.name.toLowerCase();
    if (seenDecl.has(k)) add('ERROR', 'duplicate-declaration', `"${g.name}" is declared at line ${g.line} and line ${seenDecl.get(k)}.`, `script.vbs:${g.line}`);
    else seenDecl.set(k, g.line);
  }
  const elementLike = new Map([...itemNames].concat(collections.map((c) => [c.name.toLowerCase(), { name: c.name, type: 'Collection' }])));
  elementLike.set(tableName.toLowerCase(), { name: tableName, type: 'Table' });
  for (const g of scriptGlobals) {
    const hit = elementLike.get(g.name.toLowerCase());
    if (hit) add('ERROR', 'script-element-clash', `Script ${g.kind} "${g.name}" (line ${g.line}) has the same name as ${hit.type} "${hit.name}".`, `script.vbs:${g.line}`);
  }

  // loaded library clashes
  const loaded = new Set();
  for (const m of src.matchAll(/GetTextFile\(\s*"([^"]+\.vbs)"\s*\)/gi)) loaded.add(m[1].toLowerCase());
  if (/\bLoadVPM\b|\bLoadCore\b/i.test(src)) loaded.add('core.vbs');
  const libs = {};
  for (const lib of loaded) {
    const names = topLevelNames(path.join(args.scriptsDir, lib));
    libs[lib] = names ? names.size : 'not found';
    if (!names) { add('INFO', 'library-not-found', `The script loads ${lib}, but it was not found in ${args.scriptsDir}; clash check skipped for it.`); continue; }
    for (const g of scriptGlobals) {
      const hit = names.get(g.name.toLowerCase());
      if (!hit) continue;
      const hard = g.kind === 'variable' || g.kind === 'const' || hit.kind === 'variable' || hit.kind === 'const' || hit.kind === 'class';
      add(hard ? 'ERROR' : 'WARN', 'library-name-clash',
        `Script ${g.kind} "${g.name}" (line ${g.line}) clashes case-insensitively with ${hit.kind} "${hit.name}" in ${lib}.`, `script.vbs:${g.line}`);
    }
    for (const it of items) {
      const hit = names.get(it.name.toLowerCase());
      if (hit) add('ERROR', 'library-name-clash', `Element "${it.name}" clashes with ${hit.kind} "${hit.name}" in ${lib}.`, it.file);
    }
  }
  report.inventory.loadedLibraries = libs;

  // script hygiene
  if (!/^\s*Option\s+Explicit\b/im.test(src)) add('WARN', 'option-explicit', 'The script has no Option Explicit; typos become silent new variables.');
  if (!/\bSetLocale\s*\(?\s*1033\b/i.test(src)) add('INFO', 'setlocale', 'No SetLocale 1033; decimal parsing can change with the player\'s Windows locale.');
  for (const s of sc.statements) {
    for (const m of s.text.matchAll(/&H([0-9A-F]+)\b(?!&)/gi)) {
      const v = parseInt(m[1], 16);
      if (v >= 0x8000 && v <= 0xFFFF) add('WARN', 'hex-literal', `&H${m[1]} at line ${s.line} is a 16-bit signed Integer (${v - 0x10000}), not ${v}. Use a decimal value.`, `script.vbs:${s.line}`);
    }
    const om = s.text.match(/\.Option\s*\(?\s*"[^"]*"\s*,\s*([^,]+?)\s*,\s*([^,]+?)\s*,/i);
    if (om && om[1].trim().toLowerCase() === om[2].trim().toLowerCase()) add('ERROR', 'table-option-range', `Table.Option at line ${s.line} has min equal to max (${om[1].trim()}); VPX 10.8 rejects it silently.`, `script.vbs:${s.line}`);
    if (/\bGetMaterial\b/i.test(s.text) && !/\bRound\s*\(/i.test(s.text)) add('INFO', 'getmaterial-round', `GetMaterial at line ${s.line}: round colour values before arithmetic.`, `script.vbs:${s.line}`);
  }

  // event handlers for unknown elements, and switch elements with no handler
  const handled = new Set();
  for (const p of sc.procs) {
    const m = p.name.match(/^(.+)_([a-z]+)$/i);
    if (!m || !EVENT_SUFFIXES.has(m[2].toLowerCase())) continue;
    const owner = m[1].toLowerCase();
    handled.add(owner);
    // Helper routines are often named X_Init, so an unmatched _Init is only INFO.
    if (!elementLike.has(owner)) add(m[2].toLowerCase() === 'init' ? 'INFO' : 'WARN', 'orphan-handler', `${p.kind} "${p.name}" (line ${p.line}) handles an event for "${m[1]}", which is not an element, collection or the table.`, `script.vbs:${p.line}`);
  }
  const unwired = items.filter((it) => SWITCH_TYPES.has(it.type) && !handled.has(it.name.toLowerCase())
    && !collections.some((c) => c.fire_events && (c.items || []).some((n) => n.toLowerCase() === it.name.toLowerCase()) && handled.has(c.name.toLowerCase())));
  report.inventory.unwiredSwitchElements = unwired.map((it) => `${it.type}.${it.name}`);

  // DOF / B2S inventory (for the preservation rule; never edited by this tool)
  const dof = { cGameName: null, b2sOffLines: [], eventConsts: [], dofCallLiterals: [], soundFxDofLiterals: [] };
  const gm = src.match(/Const\s+cGameName\s*=\s*"([^"]*)"/i); if (gm) dof.cGameName = gm[1];
  src.split(/\r?\n/).forEach((l, i) => { if (/^\s*B2SOff\s*=/i.test(cleanLine(l))) dof.b2sOffLines.push({ line: i + 1, text: l.trim() }); });
  for (const c of sc.consts) if (/(event|dof)/i.test(c.name) && /^\d+$/.test(c.value)) dof.eventConsts.push(`${c.name}=${c.value}`);
  for (const m of src.matchAll(/\bDOF\s*\(?\s*(\d+)\s*,/g)) dof.dofCallLiterals.push(Number(m[1]));
  for (const m of src.matchAll(/SoundFXDOF\s*\([^,]+,\s*(\d+)/gi)) dof.soundFxDofLiterals.push(Number(m[1]));
  dof.dofCallLiterals = [...new Set(dof.dofCallLiterals)].sort((a, b) => a - b);
  dof.soundFxDofLiterals = [...new Set(dof.soundFxDofLiterals)].sort((a, b) => a - b);
  report.inventory.dofB2s = dof;

  // physics summary against the guide's reference values (informational)
  const G = 1.81751; // VPX internal gravity units per UI unit
  report.inventory.physics = {
    gravityUi: gamedata.gravity != null ? +(gamedata.gravity / G).toFixed(3) : null,
    playfieldFriction: gamedata.friction ?? null,
    elasticity: gamedata.elasticity ?? null,
    scatter: gamedata.scatter ?? null,
    overridePhysics: gamedata.override_physics ?? null,
    ballSizeConst: ((src.match(/Const\s+BallSize\s*=\s*([\d.]+)/i) || [])[1]) || null,
    ballMassConst: ((src.match(/Const\s+BallMass\s*=\s*([\d.]+)/i) || [])[1]) || null,
    guide: 'gravity 0.97, friction 0.15-0.25, elasticity 0.25, BallSize 50, BallMass 1 (nFozzy/VPW)',
  };
  if (gamedata.friction != null && (gamedata.friction < 0.15 || gamedata.friction > 0.25)) add('INFO', 'physics-reference', `Playfield friction ${gamedata.friction} is outside the guide's nFozzy range 0.15-0.25. Change only in a physics exercise.`);

  // sidecar script
  if (isVpx) {
    const side = input.replace(/\.vpx$/i, '.vbs');
    if (fs.existsSync(side)) {
      const norm = (t) => t.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
      const same = norm(fs.readFileSync(side, 'latin1')) === norm(src);
      report.inventory.sidecar = { path: side, identicalToEmbedded: same };
      add(same ? 'INFO' : 'WARN', 'sidecar-script', `A same-name sidecar ${path.basename(side)} exists and ${same ? 'matches' : 'DIFFERS FROM'} the embedded script. VPX runs the sidecar.`);
    } else report.inventory.sidecar = null;
  }

  report.inventory.counts = { elements: items.length, collections: collections.length, procedures: sc.procs.length, scriptLines: src.split(/\r?\n/).length };
  const count = (s) => report.findings.filter((f) => f.severity === s).length;
  report.summary = { errors: count('ERROR'), warnings: count('WARN'), info: count('INFO'), verdict: count('ERROR') ? 'FAIL' : 'PASS' };

  fs.writeFileSync(path.join(out, 'audit-report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(out, 'audit-report.md'), renderMd(report));
  console.log(`${report.summary.verdict}: ${report.summary.errors} errors, ${report.summary.warnings} warnings, ${report.summary.info} info`);
  console.log('Report: ' + path.join(out, 'audit-report.md'));
  process.exit(report.summary.errors ? 1 : 0);
}

function renderMd(r) {
  const L = [];
  L.push(`# Static audit: ${path.basename(r.input)}`, '');
  L.push(`- Verdict: **${r.summary.verdict}** (${r.summary.errors} errors, ${r.summary.warnings} warnings, ${r.summary.info} info)`);
  L.push(`- Tool: vpx-static-audit ${r.version}, ${r.generated}${r.label ? ` — ${r.label}` : ''}`);
  L.push(`- Input: \`${r.input}\` (${r.inputType})`);
  if (r.hashBefore) L.push(`- SHA-256 before/after: \`${r.hashBefore}\` / \`${r.hashAfter}\` — ${r.inputUnchanged ? 'unchanged' : '**CHANGED**'}`);
  if (r.vpxtool) L.push(`- vpxtool audit exit code ${r.vpxtool.exitCode}; raw output in \`${r.vpxtool.output}\``);
  const inv = r.inventory;
  L.push('', '## Inventory', '');
  L.push(`- Elements ${inv.counts.elements}, collections ${inv.counts.collections}, procedures ${inv.counts.procedures}, script lines ${inv.counts.scriptLines}`);
  L.push(`- Outlines checked ${inv.outlines.checked}, clockwise ${inv.outlines.clockwise}`);
  L.push(`- Materials defined ${inv.materials.defined}, zCol_* ${inv.materials.zCol}`);
  L.push(`- Loaded libraries: ${Object.entries(inv.loadedLibraries).map(([k, v]) => `${k} (${v} names)`).join(', ') || 'none'}`);
  const d = inv.dofB2s;
  L.push(`- DOF/B2S: cGameName ${d.cGameName ? `"${d.cGameName}"` : 'none'}; event consts ${d.eventConsts.join(', ') || 'none'}; DOF literals ${d.dofCallLiterals.join(', ') || 'none'}; SoundFXDOF literals ${d.soundFxDofLiterals.join(', ') || 'none'}; B2SOff lines ${d.b2sOffLines.map((b) => b.line).join(', ') || 'none'}`);
  const p = inv.physics;
  L.push(`- Physics: gravity ${p.gravityUi}, friction ${p.playfieldFriction}, elasticity ${p.elasticity}, scatter ${p.scatter}, BallSize ${p.ballSizeConst ?? 'not set'}, BallMass ${p.ballMassConst ?? 'not set'} (guide: ${p.guide})`);
  if (inv.sidecar !== undefined) L.push(`- Sidecar script: ${inv.sidecar ? `${path.basename(inv.sidecar.path)}, ${inv.sidecar.identicalToEmbedded ? 'identical to embedded' : 'differs from embedded'}` : 'none'}`);
  L.push(`- Switch-type elements with no handler: ${inv.unwiredSwitchElements.join(', ') || 'none'}`);
  for (const sev of ['ERROR', 'WARN', 'INFO']) {
    const fs_ = r.findings.filter((f) => f.severity === sev);
    L.push('', `## ${sev} (${fs_.length})`, '');
    if (!fs_.length) { L.push('None.'); continue; }
    for (const f of fs_) L.push(`- \`${f.check}\` ${f.message}${f.where ? ` _(${f.where})_` : ''}`);
  }
  L.push('');
  return L.join('\n');
}

main();
