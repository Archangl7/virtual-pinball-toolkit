'use strict';
// Polish layer (2026-12-18): what turns a playable layout into a finished-looking table, made from the layout alone.
//   - insert lamps (classic VPX lights shaped as inserts) for lane sets, targets, the bonus multiplier and shoot again;
//   - GI glow lights beside the slingshots, along the sides and at the top (VPW gi settings, How to VPX L16);
//   - above-playfield flashers (How to VPX L18), flashed by the rules;
//   - the timers and collections the game and Fleep modules use (Exercises 26-34).
// Lights don't collide, so none of this changes a ball path. `polish: false` in the layout turns the layer off;
// `polish: {gi: false, inserts: false, flashers: false}` turns parts off.
const G = require('./geometry.cjs');

const PALETTE = ['#ff3020', '#ffb000', '#20d040', '#20a0ff', '#c040ff', '#ff60c0', '#ffffff'];
const dim = (hex, k = 0.35) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const unit = (dx, dy) => { const d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };

function dragPoints(points, smooth) {
  // VPX wants light outlines counter-clockwise (on screen, y down)
  if (G.windingSum(points) > 0) points = [...points].reverse();
  return points.map(([x, y]) => ({ x: G.round(x), y: G.round(y), z: 0, smooth, is_slingshot: false, has_auto_texture: true, tex_coord: 0, is_locked: false }));
}

// Where the polish puts things; shared with the playfield art (lib/art.cjs).
function plan(L) {
  const W = L.table.width ?? 952, cx = L.table.mirror_x ?? W / 2;
  const fy = Math.max(...L.flippers.map((f) => f.y));
  const lamps = []; // {name, x, y, shape: 'circle'|'arrow', r, dir:[dx,dy] (arrow points that way), color, role}
  const sets = L.switch_sets || [];
  sets.forEach((s, si) => s.members.forEach((m, i) => {
    const r = L.rollovers.find((c) => c.name === m);
    if (!r) return;
    const d = r.test?.from ? unit(r.test.from[0] - r.x, r.test.from[1] - r.y) : [0, 1];
    lamps.push({ name: `L_${m}`, x: r.x + d[0] * 62, y: r.y + d[1] * 62, shape: 'circle', r: 15, dir: [-d[0], -d[1]], color: PALETTE[(si + 1) % 6], role: 'set', set: s.name, member: m });
  }));
  (L.drop_banks || []).forEach((b, bi) => b.names.forEach((n) => {
    const t = L.targets.find((c) => c.name === n);
    const d = unit(b.facing_point[0] - t.x, b.facing_point[1] - t.y);
    lamps.push({ name: `L_${n}`, x: t.x + d[0] * 50, y: t.y + d[1] * 50, shape: 'arrow', r: 15, dir: [-d[0], -d[1]], color: PALETTE[(bi + 2) % 6], role: 'drop', bank: b.name, target: n });
  }));
  for (const t of L.targets.filter((c) => !c.drop)) {
    const d = unit(cx - t.x, fy - t.y);
    lamps.push({ name: `L_${t.name}`, x: t.x + d[0] * 55, y: t.y + d[1] * 55, shape: 'arrow', r: 15, dir: [-d[0], -d[1]], color: PALETTE[4], role: 'target', target: t.name });
  }
  for (let k = 2; k <= 5; k++) lamps.push({ name: `L_Mult${k}`, x: cx + (k - 3.5) * 46, y: fy - 270, shape: 'circle', r: 17, dir: [0, -1], color: '#ffe060', role: 'mult', label: `${k}X` });
  for (const m of L.inserts || []) lamps.push({ shape: 'circle', r: 16, dir: [0, -1], color: '#ffffff', label: '', ...m, name: `L_${m.name}`, role: 'custom' });
  lamps.push({ name: 'L_ShootAgain', x: cx, y: fy + 75, shape: 'circle', r: 19, dir: [0, -1], color: '#ff2020', role: 'shootagain', label: 'SHOOT AGAIN' });

  const gi = [];
  for (const s of L.slingshots) {
    const c = G.centroid(s.points);
    const top = s.points.reduce((a, p) => (p[1] < a[1] ? p : a));
    const bot = s.points.reduce((a, p) => (p[1] > a[1] ? p : a));
    for (const p of [top, bot]) { const d = unit(p[0] - c[0], p[1] - c[1]); gi.push([p[0] + d[0] * 28, p[1] + d[1] * 28]); }
  }
  const sideL = 60, sideR = 2 * cx - 60;
  for (let y = 420; y < fy - 420; y += 430) gi.push([sideL, y], [sideR, y]);
  gi.push([cx - 260, 140], [cx + 260, 140]);

  const bump = L.bumpers.length ? G.centroid(L.bumpers.map((b) => [b.x, b.y])) : [cx, 600];
  const flashers = [[110, 150], [2 * cx - 110, 150], [bump[0], bump[1]]];
  return { lamps, gi, flashers, cx, fy, W };
}

function polishItems(L, template) {
  const P = L.polish === false ? null : { gi: true, inserts: true, flashers: true, ...(L.polish || {}) };
  const out = [], col = [];
  const timer = (name, interval, on) => out.push(['Timer', { ...template('Timer.json'), name, center: { x: 80, y: 40 }, is_timer_enabled: on, timer_interval: interval }]);
  // the timers the game and Fleep modules need, also when the polish is off
  timer('RollingTimer', -1, true); /* every frame, as VPW's FrameTimer */ timer('RampRoll', 100, true); timer('GITimer', 500, false); timer('FlashTimer', 20, false); timer('TMGameTimer', 100, true); timer('TMMBTimer', 50, true);
  // ambient ball shadows (VPW ZSHA, Exercise 44): one shadow plane per ball, moved under it by BSUpdate
  const fs = require('node:fs'), path = require('node:path');
  const shObj = fs.readFileSync(path.join(__dirname, '..', 'base', 'templates', 'BallShadow.obj'), 'utf8');
  for (let i = 0; i < 4; i++) out.push(['Primitive', { ...template('Primitive.BallShadow.json'), name: `BallShadow${i}`, material: `BallShadow${i}`, position: { x: 100 + i * 60, y: 2000, z: 0 }, is_visible: false, mesh_file_name: `BallShadow${i}`, __obj: shObj }]);
  const pl = plan(L);
  const base = template('Light.json');
  const light = (o) => ({ ...base, state: 0, state_u32: 0, surface: '', image: '', is_timer_enabled: false, blink_pattern: '10', blink_interval: 125, ...o });
  const lampNames = [], giNames = [], flNames = [];
  // inserts carry the playfield image, so a lit insert shows the printed insert and its label, brighter
  if (P) for (const m of pl.lamps.filter((m) => P.inserts || m.role === 'custom')) {
    const r = m.r, [dx, dy] = m.dir, [nx, ny] = [-dy, dx];
    // outline: the insert's own shape in table units (a lit piece of art.playfield_image.lit shows through it)
    const pts = m.outline || (m.shape === 'arrow'
      ? [[m.x + dx * r * 1.3, m.y + dy * r * 1.3], [m.x - dx * r * 0.8 + nx * r, m.y - dy * r * 0.8 + ny * r], [m.x - dx * r * 0.8 - nx * r, m.y - dy * r * 0.8 - ny * r]]
      : G.circlePolygon(m.x, m.y, r, 16));
    // twinkle (layout insert_twinkle): a custom insert with no state blinks on its own short pattern and speed, so the
    // field shimmers; kept out of AllLamps so the game's lamp resets leave it running
    let tw = null;
    if (m.role === 'custom' && m.state === undefined && L.insert_twinkle) {
      let h = 0; for (const ch of m.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const n = 6 + (h % 9), on = 1 + ((h >>> 4) % 2), at = (h >>> 8) % n;
      tw = { state: 2, blink_pattern: Array.from({ length: n }, (_, i) => ((i - at + n) % n) < on ? '1' : '0').join(''), blink_interval: 70 + ((h >>> 12) % 90) };
    }
    out.push(['Light', light({ name: m.name, state: tw ? 2 : (m.state ?? 0), state_u32: tw ? 2 : (m.state ?? 0), ...(tw ? { blink_pattern: tw.blink_pattern, blink_interval: tw.blink_interval } : {}), center: { x: G.round(m.x), y: G.round(m.y) }, height: 0, falloff_radius: r * 1.6, falloff_power: 2, color: m.color, color2: dim(m.color, 0.6), intensity: 8, transmission_scale: 0, is_bulb_light: false, image: L.art === false ? '' : m.lit ? '' : 'tm_playfield', ...(m.lit ? { is_bulb_light: true, bulb_halo_height: 1, bulb_modulate_vs_add: m.modulate ?? 0.9, intensity: m.intensity ?? 3, falloff_radius: r * 3.2, falloff_power: 2.5, color: m.light || m.color, color2: m.light || m.color } : {}), ...(m.attract ? { blink_pattern: m.attract[0], blink_interval: m.attract[1] } : {}), ...(m.pattern ? { state: 2, state_u32: 2, blink_pattern: m.pattern, blink_interval: m.interval ?? 125 } : {}), show_bulb_mesh: false, has_static_bulb_mesh: false, show_reflection_on_ball: true, fader: 'incandescent', fade_speed_up: 0.04, fade_speed_down: 0.04, shadows: 'none', visible: true, drag_points: dragPoints(pts, m.shape !== 'arrow') })]);
    // lit: a flasher over the insert shows its piece of the lit picture (table coordinates), as strongly as the light burns. The light's
    // own image can't do it: VPX draws a classic light's image even when the light is off.
    if (m.lit) out.push(['Flasher', { ...template('Flasher.json'), name: `${m.name}_Glow`, image_a: 'tm_playfield_lit', light_map: m.name, height: 0.25, pos_x: G.round(m.x), pos_y: G.round(m.y), drag_points: dragPoints(pts, false) }]);
    if (m.role !== 'custom' || m.named) lampNames.push(m.name); // named: a custom shape for one of the game's own lamps (L_Mult2, L_<target>...)
  }
  if (P && P.gi) pl.gi.forEach(([x, y], i) => {
    const name = `gi${String(i + 1).padStart(3, '0')}`;
    out.push(['Light', light({ name, center: { x: G.round(x), y: G.round(y) }, height: 28, falloff_radius: 230, falloff_power: 3, color: '#ffb464', color2: '#ffb464', intensity: 2, is_bulb_light: true, show_bulb_mesh: false, has_static_bulb_mesh: false, show_reflection_on_ball: true, mesh_radius: 20, bulb_modulate_vs_add: 1, bulb_halo_height: 1, fader: 'linear', fade_speed_up: 0.2, fade_speed_down: 0.4, shadows: 'raytraced_ball_shadows', visible: true, drag_points: dragPoints(G.circlePolygon(x, y, 15, 8), true) })]);
    giNames.push(name);
  });
  // pop bumper bulbs: a warm light under each cap, in the GI collection; the bumper's hit blinks it off briefly
  const bumperLights = [];
  if (P && P.gi) for (const b of L.bumpers) {
    const name = `${b.name}Light`;
    out.push(['Light', light({ name, center: { x: G.round(b.x), y: G.round(b.y) }, height: 30, falloff_radius: 110, falloff_power: 2, color: '#fff0c0', color2: '#ffb464', intensity: 6, is_bulb_light: true, show_bulb_mesh: false, has_static_bulb_mesh: false, show_reflection_on_ball: true, mesh_radius: 20, bulb_modulate_vs_add: 1, bulb_halo_height: 40, fader: 'linear', fade_speed_up: 0.5, fade_speed_down: 0.3, shadows: 'none', visible: true, timer_interval: 120, drag_points: dragPoints(G.circlePolygon(b.x, b.y, 15, 8), true) })]);
    giNames.push(name); bumperLights.push(name);
  }
  if (P && P.flashers) pl.flashers.forEach(([x, y], i) => {
    const name = `Flasher${i + 1}`;
    out.push(['Light', light({ name, center: { x: G.round(x), y: G.round(y) }, height: 150, falloff_radius: 400, falloff_power: 8, color: '#ffffff', color2: '#ffffff', intensity: 1000, is_bulb_light: true, show_bulb_mesh: false, has_static_bulb_mesh: false, show_reflection_on_ball: true, mesh_radius: 20, bulb_modulate_vs_add: 1, bulb_halo_height: 150, fader: 'linear', fade_speed_up: 20000, fade_speed_down: 20000, shadows: 'none', visible: false, drag_points: dragPoints(G.circlePolygon(x, y, 20, 8), true) })]);
    flNames.push(name);
  });
  const coll = (name, items, fire = false) => col.push({ name, items, fire_events: fire, stop_single_events: false, group_elements: false });
  coll('GI', giNames); coll('Flashers', flNames); coll('AllLamps', lampNames);
  coll('Rollovers', L.rollovers.filter((c) => !c.lane).map((c) => c.name), true);
  coll('Targets', L.targets.filter((c) => !c.drop).map((c) => c.name), true);
  // Fleep's wall sounds: every visible colliding wall that isn't a slingshot; the other Fleep collections stay empty
  coll('Walls', L.walls.filter((w) => (w.visible !== false || w.sound) && (w.height ?? 50) >= 20).map((w) => w.name), true);
  coll('GatesWire', (L.oneway_gates || []).map((c) => c.name), true); // Fleep SoundPlayfieldGate
  for (const n of ['Rubbers', 'Metals', 'Gates', 'Apron', 'ShooterDiverter', 'Arch1', 'Arch2']) coll(n, [], true);
  return { items: out, collections: col, plan: pl, lamps: new Set([...lampNames, ...bumperLights]) };
}

module.exports = { polishItems, plan };
