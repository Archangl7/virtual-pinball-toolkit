'use strict';
// Art layer (2026-12-18): plastics over the slingshots, rubber bands around them, an apron with a rules card, and a
// generated playfield image with insert shapes and labels. All of it is visual only (nothing here collides), so ball
// paths and the geometry checks are unchanged. The images are drawn by tools/make-art.py (Pillow) from a spec this
// module writes. `art: false` in the layout turns the layer off; `art: {palette: 'sunset'|'ocean'|'neon'}` picks
// colours; `art.plastics: [wall names]` adds plastic caps over those walls; `art.plastic_art: [{path, box: [x0, y0, x1, y1], wall?, points?}]`
// puts a painted picture (with alpha) on the plastics at box, in table units; wall + points add a plastic of that shape (2026-12-23).
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const G = require('./geometry.cjs');
const { plan } = require('./polish.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const PY = require('./config.cjs').python;
const SCALE = 1.5; // image pixels per VPX unit

const PALETTES = {
  sunset: { top: '#141c48', bottom: '#4a1450', rays: '#ffb040', accent: '#ffcc40', plastic: ['#ff4030', '#ffb000'], apron: '#1a1a22', wall: '#2c2148' },
  ocean: { top: '#04203a', bottom: '#0a5060', rays: '#60e0ff', accent: '#80ffe0', plastic: ['#2080ff', '#20d0c0'], apron: '#101820', wall: '#0e2a3c' },
  neon: { top: '#0a0a14', bottom: '#2a0838', rays: '#ff40c0', accent: '#40ffb0', plastic: ['#ff30a0', '#30ffd0'], apron: '#0c0c12', wall: '#16121e' },
};

const offset = (pts, d) => { const c = G.centroid(pts); return pts.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]) || 1; return [x + (x - c[0]) / l * d, y + (y - c[1]) / l * d]; }); };
// A stretched rubber band round posts at the corners: straight between them, rounded at each corner, d outside the shape. Every point is a
// sharp one: smooth points make VPX bow the straights outward, which reads as a loose band (user 2026-12-23).
// bow: how far the middle of edge k is pushed out (the kick).
const band = (pts, d, k = -1, bow = 0) => {
  const n = pts.length, s = G.windingSum(pts) > 0 ? 1 : -1, area = Math.sign(pts.reduce((t, p, i) => t + p[0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * p[1], 0)) || s, out = [];
  const nrm = (i) => { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * area, (a[0] - b[0]) / l * area]; };
  for (let i = 0; i < n; i++) {
    const u = nrm((i + n - 1) % n), v = nrm(i), turn = (u[0] * v[1] - u[1] * v[0]) * area, p = pts[i];
    if (turn <= 0) { const q = Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1]); out.push([p[0] + (u[0] + v[0]) / q * d, p[1] + (u[1] + v[1]) / q * d]); } else {
      const a0 = Math.atan2(u[1], u[0]); let da = Math.atan2(v[1], v[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const m = Math.max(1, Math.ceil(Math.abs(da) / 0.45)); for (let j = 0; j <= m; j++) out.push([p[0] + Math.cos(a0 + da * j / m) * d, p[1] + Math.sin(a0 + da * j / m) * d]);
    }
    if (i === k && bow) { const b = pts[(i + 1) % n]; out.push([(p[0] + b[0]) / 2 + v[0] * (d + bow), (p[1] + b[1]) / 2 + v[1] * (d + bow)]); }
  }
  return out;
};
const bbox = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

function artOn(L) { return L.art !== false; }
function slingAnimated(L, s) { return artOn(L) && Number.isInteger(s.kick_edge) && s.kick_edge >= 0 && s.kick_edge < s.points.length; }

// The palette's wall colour as a glossy material: visible walls (not slingshots) use it when the art layer is on.
function wallMaterial(L, stock) {
  const pal = PALETTES[(L.art || {}).palette] || PALETTES.sunset;
  return { ...stock.find((m) => m.name === 'Plastic'), name: 'TM Wall', base_color: pal.wall, glossy_color: '#2a2a2a', roughness: 0.6, opacity: 1, opacity_active: false };
}

// The visual items: plastics, rubber bands, apron.
function artItems(L, template, wallItem) {
  if (!artOn(L)) return [];
  const A = { palette: 'sunset', ...(L.art || {}) };
  const out = [];
  const W = L.table.width ?? 952, cx = L.table.mirror_x ?? W / 2, fy = Math.max(...L.flippers.map((f) => f.y));
  const plasticWall = (name, pts, zb, zt) => {
    const w = wallItem(name, pts.map(([x, y]) => [G.round(x), G.round(y)]), zt, 'Plastic with an image', -1, true);
    return ['Wall', { ...w, height_bottom: zb, height_top: zt, is_collidable: false, hit_event: false, image: 'tm_plastics', side_material: 'Plastic', top_material: 'Plastic with an image', is_side_visible: true, is_top_bottom_visible: true, display_texture: false }];
  };
  for (const s of L.slingshots) out.push(plasticWall(`${s.name}Plastic`, offset(s.points, 16), 52, 57));
  for (const n of A.plastics || []) { const w = L.walls.find((c) => c.name === n); if (w) out.push(plasticWall(`${n}Plastic`, offset(w.points, 10), 52, 57)); }
  for (const p of A.plastic_art || []) if (p.wall) { const [t, w] = plasticWall(p.wall, p.points, ...(p.z || [52, 57])); out.push([t, p.z ? { ...w, side_material: 'Metal' } : w]); }
  if (A.plastic_art) for (const [, w] of out) w.disable_lighting_top = 0.35;   // paintings read darker under the table lights than they were painted
  const rub = template('Rubber.json');
  // Sling bands: the band at rest, and (for a sling with a kick edge) two more with the kick edge bowed out 9 and 18
  // units toward the ball; the sling's hit shows the far one, then the near one, then the rest band (script.cjs).
  for (const s of L.slingshots) {
    const anim = slingAnimated(L, s);
    for (const [i, bow] of (anim ? [0, 9, 18] : [0]).entries()) {
      let pts = band(s.points, 4, s.kick_edge, bow);
      if (G.windingSum(pts) > 0) pts = pts.reverse(); // VPX wants counter-clockwise
      out.push(['Rubber', { ...rub, name: `${s.name}Band${i || ''}`, height: 25, hit_height: 25, thickness: 8, material: 'Rubber White', is_collidable: false, hit_event: false, is_visible: i === 0, static_rendering: !anim,
        is_timer_enabled: false, timer_interval: 25,
        drag_points: pts.map(([x, y]) => ({ ...rub.drag_points[0], x: G.round(x), y: G.round(y), z: 0, smooth: false })) }]);
    }
  }
  // apron: a plate over the drain area below the flippers (the ball passes under it into the drain)
  const div = L.walls.find((w) => w.name === 'ShooterDivider');
  const right = div ? Math.min(...div.points.map((p) => p[0])) : W - 100;
  const top = fy + 175, bottom = (L.table.height) - 34;
  if (bottom - top > 60) { const [t, w] = plasticWall('TMApron', [[32, top], [right, top], [right, bottom], [32, bottom]], 0, 50); out.push([t, { ...w, top_material: 'Plastic with opaque image', ...((A.plastic_art || []).some((p) => p.apron) ? { is_top_bottom_visible: false, is_side_visible: false } : {}) }]); }   // a painted apron takes its place
  return out;
}

// Writes tm_playfield.png and tm_plastics.png into <stage>/images; returns the image list entries (or [] if off or
// Python/Pillow is missing).
function artImages(L, stage, rules) {
  if (!artOn(L)) return [];
  if (PY !== 'python' && !fs.existsSync(PY)) { console.log('art: Python not found; no playfield image'); return []; }
  const A = { palette: 'sunset', ...(L.art || {}) };
  const pal = PALETTES[A.palette] || PALETTES.sunset;
  const P = plan(L);
  const W = L.table.width ?? 952, H = L.table.height;
  const fy = P.fy, cx = P.cx;
  const div = L.walls.find((w) => w.name === 'ShooterDivider');
  const right = div ? Math.min(...div.points.map((p) => p[0])) : W - 100;
  const spec = {
    scale: SCALE, width: W, height: H, palette: pal, title: A.title || (L.table.title || L.table.name).replace(/^TableMaker\s*/i, '').replace(/\s*\(.*\)\s*$/, ''),
    cx, fy, lamps: P.lamps.map((m) => ({ x: m.x, y: m.y, r: m.r, shape: m.shape, dir: m.dir, color: m.color, label: m.label || '' })),
    bumpers: L.bumpers.map((b) => ({ x: b.x, y: b.y, r: (b.radius ?? 45) + 18 })),
    lanes: (L.switch_sets || []).flatMap((s) => s.members.map((m) => L.rollovers.find((r) => r.name === m)).filter(Boolean).map((r) => ({ x: r.x, y: r.y }))),
    slings: L.slingshots.map((s) => offset(s.points, 16)),
    plastics: (A.plastics || []).map((n) => L.walls.find((c) => c.name === n)).filter(Boolean).map((w) => offset(w.points, 10)),
    plastic_art: (A.plastic_art || []).map((p) => ({ path: path.resolve(ROOT, p.path), box: p.box })),
    apron: [32, fy + 175, right, H - 34],
    disc: (L.discs || []).length > 0,
    background: A.playfield_image ? { path: A.playfield_image.path, quad: A.playfield_image.quad || null, lit: A.playfield_image.lit || null } : null,
    rules: [
      `${rules.balls} BALLS PER GAME`,
      'COMPLETE LIT LANES FOR BONUS MULTIPLIER - FLIPPERS CHANGE LANES',
      'FLASHING LANE ON PLUNGE: SKILL SHOT',
      'HIT THE FLASHING TARGETS: HOT SHOT',
      'DROP A WHOLE BANK: BONUS + FLASH',
    ],
  };
  fs.mkdirSync(path.join(stage, 'images'), { recursive: true });
  const specFile = path.join(stage, '..', 'art-spec.json');
  fs.writeFileSync(specFile, JSON.stringify(spec, null, 1));
  execFileSync(PY, ['-I', path.join(__dirname, '..', 'tools', 'make-art.py'), specFile, path.join(stage, 'images')], { stdio: 'pipe' });
  return ['tm_playfield', ...(A.playfield_image?.lit ? ['tm_playfield_lit'] : []), 'tm_plastics', ...(spec.disc ? ['tm_disc'] : [])].map((n) => ({ name: n, path: `${n}.png`, alpha_test_value: n === 'tm_plastics' ? 0.05 : 1, is_opaque: n !== 'tm_plastics', is_signed: false }));
}

module.exports = { artItems, artImages, artOn, slingAnimated, wallMaterial, PALETTES };
