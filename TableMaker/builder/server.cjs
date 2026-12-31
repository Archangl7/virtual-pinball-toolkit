#!/usr/bin/env node
'use strict';
// Table Builder: a drag-and-drop screen for layout.json, in the browser. First version (2026-12-29).
//   node TableMaker/builder/server.cjs [--port 8770] [--open]
// Works only on this PC (127.0.0.1). It changes only tables made with it (folder with a .table-builder file); every other
// table can be opened as a starting point and is copied. Building is generate.cjs, checking is geocheck.cjs: nothing is new here but the screen.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const TM = path.resolve(__dirname, '..'), ROOT = path.resolve(TM, '..'), TABLES = path.join(TM, 'tables');
const B = require('../lib/build.cjs'), CFG = require('../lib/config.cjs');
const { validate } = require('../lib/validate.cjs'), { geocheck } = require('../lib/geocheck.cjs'), { laneCheck } = require('../lib/lanecheck.cjs');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg('--port', 8770);
const NAME = /^[a-z][a-z0-9_]{0,23}$/;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const file = (n) => { if (!NAME.test(n || '')) throw new Error('A table name needs small letters, digits or _, and starts with a letter.'); return path.join(TABLES, n, 'layout.json'); };
const ours = (n) => fs.existsSync(path.join(TABLES, n, '.table-builder'));
const list = () => fs.readdirSync(TABLES).filter((n) => NAME.test(n) && fs.existsSync(path.join(TABLES, n, 'layout.json')) && !fs.existsSync(path.join(TABLES, n, 'make.cjs'))).map((n) => ({ name: n, ours: ours(n) }));

function start(from) { // a layout to begin with: "blank", or a copy of an existing table
  if (from === 'blank') return read(path.join(__dirname, 'blank.json'));
  const f = file(from), L = read(f);
  if (JSON.stringify(L).match(/"(path|image)":"[^"]*[\\/]/)) throw new Error('This table uses its own pictures; copying those is not possible yet.');
  return L;
}
function create(name, from) {
  const f = file(name); if (fs.existsSync(path.dirname(f))) throw new Error(`There is already a table called ${name}.`);
  const L = start(from);
  Object.assign(L.table, { name: `table_${name}`, title: name, output: `${name}.vpx`, description: `Made with the Table Builder, started from ${from}.` });
  if (L.tests) delete L.tests.paths; // shots aimed at the old places
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(path.join(path.dirname(f), '.table-builder'), 'The Table Builder may change this table.\n');
  fs.writeFileSync(f, JSON.stringify(L, null, 2) + '\n');
}
function check(layout) {
  const errors = validate(layout); let warnings = [], fixed = {};
  if (!errors.length) {
    const L = B.expandLayout(structuredClone(layout)), had = new Set(['walls', 'slingshots', 'flippers'].flatMap((k) => (layout[k] || []).map((c) => c.name)));
    for (const k of ['walls', 'slingshots', 'flippers']) fixed[k] = L[k].filter((c) => !had.has(c.name)); // made by the flipper macro and mirrors
    fixed.drain = L.drain;
    const r = geocheck(B.allItems(L), { width: L.table.width ?? 952, height: L.table.height, drain: { x: L.drain.x, y: L.drain.y, radius: L.drain.radius ?? 54 }, plunger: { x: L.shooter.plunger.x, y: L.shooter.plunger.y }, flipperY: Math.max(...L.flippers.map((c) => c.y)) });
    errors.push(...r.errors, ...laneCheck(B.allItems(L), { width: L.table.width ?? 952, height: L.table.height, release: L.shooter.release })); warnings = r.warnings;
  }
  return { errors, warnings, fixed };
}
const run = (args) => new Promise((ok) => execFile(process.execPath, args, { cwd: ROOT, maxBuffer: 1e7 }, (e, so, se) => ok({ ok: !e, text: (so + se).trim() })));
const api = {
  list, load: ({ name }) => ({ layout: read(file(name)), ours: ours(name) }),
  create: ({ name, from }) => { create(name, from); return { name }; },
  check: ({ layout }) => check(layout),
  save: ({ name, layout }) => {
    const f = file(name); if (!ours(name)) throw new Error('This table was not made with the Table Builder. Use "New" to make a copy.');
    fs.copyFileSync(f, f.replace(/\.json$/, '.previous.json')); fs.writeFileSync(f + '.tmp', JSON.stringify(layout, null, 2) + '\n'); fs.renameSync(f + '.tmp', f); return {};
  },
  build: async ({ name }) => { if (!ours(name)) throw new Error('Make a copy first.'); return run([path.join(TM, 'generate.cjs'), file(name), '--force']); },
  play: ({ name }) => {
    if (!ours(name)) throw new Error('Make a copy first.');
    const t = path.join(TABLES, name, 'build', read(file(name)).table.output); if (!fs.existsSync(t)) throw new Error('Build it first.');
    spawn(CFG.vpxExe, ['-play', t], { detached: true, stdio: 'ignore', cwd: CFG.vpxDir }).unref(); return {};
  },
};
http.createServer((q, r) => {
  const send = (c, b, t = 'application/json') => { r.writeHead(c, { 'Content-Type': t + '; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(typeof b === 'string' ? b : JSON.stringify(b)); };
  const here = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  if (!here.includes(q.headers.host)) return send(403, { error: 'only from this PC' });
  if (q.method === 'GET' && q.url === '/') return send(200, fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), 'text/html');
  const f = q.url.startsWith('/api/') && Object.hasOwn(api, q.url.slice(5)) && api[q.url.slice(5)];
  // a page from the web can't send this content type to us without our consent, which we never give
  if (q.method !== 'POST' || !f || q.headers['content-type'] !== 'application/json') return send(404, { error: 'not found' });
  let b = ''; q.on('data', (d) => { b += d; if (b.length > 5e6) q.destroy(); });
  q.on('end', async () => { try { send(200, await f(JSON.parse(b || '{}'))); } catch (e) { send(400, { error: e.message }); } });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Table Builder: http://127.0.0.1:${PORT}   (close this window to stop it)`);
  if (process.argv.includes('--open')) spawn('cmd', ['/c', 'start', '', `http://127.0.0.1:${PORT}`], { stdio: 'ignore' });
});
