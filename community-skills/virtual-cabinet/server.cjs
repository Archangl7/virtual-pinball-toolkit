#!/usr/bin/env node
// Virtual cabinet: shows a table's staged DOF effects (HD matrix, LED strips, solenoids) in a browser page, live,
// without the hardware. No install needed (plain Node).
//   node server.cjs [--cabinet cabinet.json] [--port 8765]
//   then open http://localhost:8765
// The page reads the table's rows from the staged INI files (never the live D:\Config ones), and the shapes atlas
// read-only. It reloads by itself when an INI file changes. Events come from the page's buttons, or live from VPX:
// a table that calls GET /e?id=<event>&v=<0 off|1 on|2 pulse> (see SKILL.md, "Virtual cabinet") drives it while
// you play.
const http = require('http'), fs = require('fs'), path = require('path');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const here = __dirname, root = path.resolve(here, '../../../..');
const cabFile = path.resolve(arg('cabinet', path.join(here, 'example-cabinet.json')));
const port = +arg('port', 8765);
const cab = JSON.parse(fs.readFileSync(cabFile, 'utf8'));
const abs = p => path.isAbsolute(p) ? p : path.resolve(root, p);

// One INI row: "<name>,col1,col2,..." (columns hold no commas). Returns column strings by 1-based number.
function iniRow(file, name) {
  const text = fs.readFileSync(abs(file), 'utf8'); const lines = text.split(/\r?\n/);
  const row = lines.find(l => l.split(',')[0].trim().toLowerCase() === name.toLowerCase());
  const colors = {}; let on = false;
  for (const l of lines) { const t = l.trim(); if (t.toLowerCase() === '[colors dof]') { on = true; continue; } if (on && t.startsWith('[')) break;
    if (on && t.includes('=')) { const [n, v] = t.split('='); const h = v.trim().replace(/^#/, ''); if (h.length >= 6) colors[n.trim().toLowerCase()] = h.slice(0, 6).toUpperCase(); } }
  return { cols: row ? row.split(',').map(s => s.trim()) : null, colors };
}
function config() {
  const out = { table: cab.table, toys: [], colors: {}, events: {}, warnings: [] };
  for (const t of cab.toys) {
    const r = iniRow(t.ini, cab.table); Object.assign(out.colors, r.colors);
    if (!r.cols) { out.warnings.push(`no row "${cab.table}" in ${t.ini}`); continue; }
    // "output" is the toy's number in Cabinet.xml: DOF counts three outputs for a column with colours, one for a column with 0
    let src = '0';
    if (t.output) { let o = 1; for (const c of r.cols.slice(1)) { if (o === t.output) { src = c || '0'; break; } o += c && c !== '0' ? 3 : 1; } } else src = r.cols[t.column] || '0';
    out.toys.push({ ...t, src: src === '0' ? '' : src });
  }
  if (cab.events && fs.existsSync(abs(cab.events))) out.events = JSON.parse(fs.readFileSync(abs(cab.events), 'utf8'));
  out.hasGif = !!(cab.gif && fs.existsSync(abs(cab.gif)));
  out.hasShapes = !!(cab.shapesDir && fs.existsSync(path.join(cab.shapesDir, 'DirectOutputShapes.xml')));
  return out;
}

const clients = new Set();
const send = (type, data) => { const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`; for (const c of clients) c.write(msg); };
// tell the page to reload when a staged INI or the event list changes
const watched = [...new Set(cab.toys.map(t => abs(t.ini)).concat(cab.events ? [abs(cab.events)] : []))];
for (const f of watched) fs.watchFile(f, { interval: 700 }, () => send('reload', { file: path.basename(f) }));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.gif': 'image/gif', '.xml': 'text/xml', '.json': 'application/json' };
const file = (res, f) => fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(b); });

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/e') { // from the table: one DOF event
    const id = u.searchParams.get('id'), v = +(u.searchParams.get('v') ?? 2);
    if (id) send('dof', { id: String(id).replace(/^E/i, ''), v, src: 'vpx' });
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }); res.end(); return;
  }
  if (u.pathname === '/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': hi\n\n');
    clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  if (u.pathname === '/config') { try { const c = JSON.stringify(config()); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(c); }
    catch (e) { res.writeHead(500); res.end(String(e)); } return; }
  if (u.pathname === '/shapes.xml' || u.pathname === '/shapes.png') return file(res, path.join(cab.shapesDir, 'DirectOutputShapes' + path.extname(u.pathname)));
  if (u.pathname === '/table.gif' && cab.gif) return file(res, abs(cab.gif));
  if (u.pathname === '/' || u.pathname === '/index.html') return file(res, path.join(here, 'index.html'));
  if (u.pathname === '/engine.js') return file(res, path.join(here, 'engine.js'));
  res.writeHead(404); res.end();
}).listen(port, '127.0.0.1', () => console.log(`virtual cabinet for ${cab.table}: http://localhost:${port}`));
