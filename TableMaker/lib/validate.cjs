'use strict';
// Checks a layout before anything is generated. Returns a list of error strings (empty = valid).
// Format reference: TableMaker/LAYOUT_FORMAT.md.
const G = require('./geometry.cjs');

const IDENT = /^[A-Za-z][A-Za-z0-9_]*$/;
const RESERVED = new Set(['Drain', 'BallRelease', 'Plunger', 'TMTimer']);

function validate(layout) {
  const e = [];
  const t = layout.table || {};
  if (layout.format !== 'tablemaker-layout/1') e.push('format must be "tablemaker-layout/1"');
  if (!IDENT.test(t.name || '')) e.push('table.name must be a VBScript identifier (it prefixes Init/KeyDown/KeyUp)');
  if (!(t.height > 0)) e.push('table.height must be a positive number (VP units)');
  const W = t.width ?? 952, H = t.height;
  const mats = new Set((layout.materials || []).map((m) => m.name || m.stock));
  const names = new Set();
  const named = (kind, c) => {
    if (!IDENT.test(c.name || '')) e.push(`${kind}: name "${c.name}" is not a VBScript identifier`);
    else if (names.has(c.name) || RESERVED.has(c.name)) e.push(`${kind}: name "${c.name}" is used twice or reserved`);
    names.add(c.name);
  };
  const inside = (kind, c, x, y) => { if (!(x >= 0 && x <= W && y >= 0 && y <= H)) e.push(`${kind} ${c.name}: (${x},${y}) is off the table (0..${W}, 0..${H})`); };
  const mat = (kind, c, m) => { if (m && !mats.has(m)) e.push(`${kind} ${c.name}: material "${m}" is not in materials`); };
  const poly = (kind, c) => {
    if (!Array.isArray(c.points) || c.points.length < 3) { e.push(`${kind} ${c.name}: points needs 3 or more [x, y] pairs`); return; }
    for (const p of c.points) if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) { e.push(`${kind} ${c.name}: bad point ${JSON.stringify(p)}`); return; }
    for (const [x, y] of c.points) inside(kind, c, x, y);
    if (Math.abs(G.windingSum(c.points)) < 1) e.push(`${kind} ${c.name}: polygon has no area`);
  };
  for (const c of layout.walls || []) { named('wall', c); poly('wall', c); mat('wall', c, c.material); }
  for (const c of layout.slingshots || []) {
    named('slingshot', c); poly('slingshot', c); mat('slingshot', c, c.material ?? 'Sling Rubber');
    if (!(Number.isInteger(c.kick_edge) && c.kick_edge >= 0 && c.kick_edge < (c.points || []).length)) e.push(`slingshot ${c.name}: kick_edge must be an edge index 0..${(c.points || []).length - 1}`);
  }
  for (const c of layout.posts || []) { named('post', c); inside('post', c, c.x, c.y); mat('post', c, c.material); }
  for (const c of layout.flippers || []) {
    named('flipper', c); inside('flipper', c, c.x, c.y);
    if (!['left', 'right'].includes(c.side)) e.push(`flipper ${c.name}: side must be "left" or "right"`);
  }
  if (!(layout.flippers || []).length && !layout.flipper_assembly) e.push('a table needs at least one flipper');
  for (const k of ['bumpers', 'targets', 'rollovers', 'spinners', 'kickers', 'oneway_gates']) for (const c of layout[k] || []) { named(k, c); inside(k, c, c.x, c.y); }
  const d = layout.drain;
  if (!d && !layout.flipper_assembly) e.push('drain {x, y} is required');
  if (d) inside('drain', { name: 'Drain' }, d.x, d.y);
  const s = layout.shooter;
  if (!s?.release || !s?.plunger) e.push('shooter needs release {x, y} and plunger {x, y}');
  else { inside('shooter', { name: 'BallRelease' }, s.release.x, s.release.y); inside('shooter', { name: 'Plunger' }, s.plunger.x, s.plunger.y); }
  for (const m of layout.mirror || []) { if (!names.has(m.source)) e.push(`mirror: no component named ${m.source}`); named('mirror', m); }
  if ((layout.mirror || []).length && t.mirror_x === undefined) e.push('mirror entries need table.mirror_x');
  // a drop bank's targets (<bank>_1 ...) are made by the build, so a test may also expect one of them
  const drops = new Set((layout.drop_banks || []).flatMap((b) => Array.from({ length: b.count || (b.at || []).length }, (_, i) => `${b.name}_${i + 1}`)));
  for (const p of layout.tests?.paths || []) if (!names.has(p.expect) && !drops.has(p.expect)) e.push(`tests.paths ${p.name}: expect "${p.expect}" is not a component`);
  return e;
}

module.exports = { validate };
