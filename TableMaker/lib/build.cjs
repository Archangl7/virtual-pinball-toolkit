'use strict';
// Layout JSON -> extracted VPX folder (the format vpxtool assembles). Table-independent: every table-specific
// value comes from the layout; the defaults below are the Exercise01 builder's values (Exercise01/.work/build-whitewood.cjs).
const fs = require('node:fs');
const path = require('node:path');
const G = require('./geometry.cjs');

const BASE = path.join(__dirname, '..', 'base');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const template = (file) => Object.values(readJson(path.join(BASE, 'templates', file)))[0];
const clone = (o) => JSON.parse(JSON.stringify(o));

// Per-component defaults (VP units, VPX property values). A component's "vpx" object overrides anything at the end.
const DEFAULTS = {
  wall: { height: 48, material: 'Rail Charcoal', visible: true },
  slingshot: { height: 47, material: 'Sling Rubber', score: 10, force: 40, threshold: 2.5 }, // P1c-5 (Exercise09)
  post: { radius: 10, height: 48, material: 'Rail Charcoal', sides: 12 },
  // VPW flipper values (P3, Exercise13): softer than stock VPX (strength 2600, no ramp-up), which was too strong in playtests.
  flipper: { length: 133, height: 47, strength: 2300, mass: 1, elasticity: 0.88, elasticity_falloff: 0.15, friction: 0.9, ramp_up: 2.5, return: 0.07, torque_damping: 0.375 },
  drain: { radius: 54, material: 'Drain Rim', delay_ms: 420 },
  plunger: { stroke: 108, park_position: 0.2, speed_pull: 0.8, speed_fire: 125, material: 'Metal' },
  // scatter 2 (P1c-4, Exercise08) and ring_speed 0.6 as on the whitewood (1 animated in about 2 frames). Force stays 7 and
  // threshold 1: the whitewood force 10 kicked alt02 plunges down the left outlane (run 20261217-165430, 10 of 36).
  bumper: { radius: 45, force: 7, threshold: 1, scatter: 2, ring_speed: 0.6, score: 100, cap_material: 'Plastic White', base_material: 'Plastic', socket_material: 'Plastic', ring_material: 'Metal', cap_visible: true },
  target: { width: 64, depth: 32, height: 55, rotation: 0, material: 'Plastic White', threshold: 0.65, score: 250 },
  rollover: { radius: 25, score: 50 },
  spinner: { length: 62, height: 58, rotation: 0, damping: 0.988, score: 100 },
  drop: { size: 32, material: 'Plastic White', threshold: 0.5, score: 100 },
  drop_bank: { score: 100, bonus: 1000, reset_ms: 1500, offset: 40 },
  ramp: { type: 'four_wire', width: 60, wall_height: 40, material: 'Metal' },
  gate: { length: 100, height: 40, material: 'Metal', strength: 400, open_after_points: 10000 },
  // moving diverter (2026-12-18): a short, weak flipper no key drives; its own timer swings it between angle - swing/2
  // and angle + swing/2 every period_ms, so where a ball goes depends on when it arrives. Angles as VPX flippers:
  // degrees clockwise from straight up the table (180 points down toward the flippers).
  // spinning disc (2026-12-18): a flat wheel set in the playfield; a ball rolling over it is pushed along the disc's
  // surface. The spin follows a sine wave (max_spin radians per 10 ms, one full cycle every period_ms), so it speeds up,
  // slows, reverses, and each ball gets a different push. grip: share of the surface speed added to the ball per 10 ms.
  // bias shifts the sine (spin = max_spin * (sin + bias)), so the disc spends longer turning one way (+ = clockwise on
  // the table, which pushes a ball crossing the disc's upper half toward +x).
  // scoop / saucer (2026-12-18, Gem Cavern): holds the ball hold_ms, then kicks it out at kick_angle (VPX kicker angle:
  // degrees clockwise from straight up the table) with kick_force and kick_z (inclination). `surface` puts it on a raised
  // wall or ramp (VPX kicker surface). Fleep saucer sounds. type: VPX kicker_type (hole, cup, williams, gottlieb, ...).
  kicker: { radius: 25, type: 'hole', kick_angle: 180, kick_force: 10, kick_z: 0, hold_ms: 700, score: 500, surface: '' },
  // one-way wire gate (VPX Gate, wire_w), from Exercise 20's verified ShooterGate: the ball passes in the direction it
  // swings (toward -y at rotation 0) and is blocked the other way.
  oneway_gate: { length: 70, height: 50, rotation: 0, material: 'Metal', type: 'wire_w' },
  disc: { radius: 38, max_spin: 0.18, period_ms: 2300, grip: 0.07, bias: 0 },
  diverter: { length: 45, height: 45, angle: 180, swing: 70, period_ms: 650, strength: 250, mass: 0.6, elasticity: 0.5, material: 'Plastic White', rubber_material: 'Red Rubber' },
};
const TYPE_LAYERS = { Wall: [0, 'Walls'], Flipper: [1, 'Flippers'], Kicker: [2, 'Kickers'], Plunger: [2, 'Kickers'], Bumper: [3, 'Switches'], HitTarget: [3, 'Switches'], Trigger: [3, 'Switches'], Timer: [4, 'Code'], Ramp: [0, 'Walls'], Primitive: [0, 'Walls'], Light: [5, 'Lights'], Rubber: [6, 'Art'], Gate: [3, 'Switches'], Spinner: [3, 'Switches'], Flasher: [5, 'Lights'] };

const withDefaults = (kind, c) => ({ ...DEFAULTS[kind], ...c });

// ---------- component -> VPX game items ----------
const texName = (p) => 'tex_' + path.basename(p, path.extname(p)).replace(/[^A-Za-z0-9_]/g, '_');
function wallItem(name, vertices, height, material, kickEdge = -1, visible = true) {
  const base = template('Wall.LeftSlingShot.json');
  const point = base.drag_points[0];
  const n = G.normalizeWinding(vertices, kickEdge);
  return {
    ...base, name, height_top: height, height_bottom: 0, hit_event: true, // hit events feed the Fleep wall sounds (Walls collection) slingshot_force: 65, slingshot_threshold: 1,
    elasticity: 0.46, friction: 0.18, scatter: 0, is_top_bottom_visible: visible, is_side_visible: visible,
    top_material: material, side_material: material,
    drag_points: n.points.map(([x, y], edge) => ({ ...point, x, y, is_slingshot: edge === n.kickEdge })),
  };
}

const BUILDERS = {
  walls: (c) => { c = withDefaults('wall', c); const w = wallItem(c.name, c.points, c.height, c.material, -1, c.visible);
    if (c.bottom) w.height_bottom = c.bottom; // hangs above the playfield (a stop at a wire's end); a ball on the floor passes under
    if (c.elasticity !== undefined) w.elasticity = c.elasticity;
    // texture: a PNG (relative to the TableMaker folder) on the wall's top and sides, added as an image named tex_<file>
    if (c.texture) Object.assign(w, { image: texName(c.texture), side_image: texName(c.texture) });
    return [['Wall', w]]; },
  slingshots: (c) => { c = withDefaults('slingshot', c); const [[, w]] = [['Wall', wallItem(c.name, c.points, c.height, c.material, c.kick_edge)]]; return [['Wall', { ...w, slingshot_force: c.force, slingshot_threshold: c.threshold }]]; },
  posts: (c) => { c = withDefaults('post', c); return [['Wall', wallItem(c.name, G.circlePolygon(c.x, c.y, c.radius, c.sides), c.height, c.material)]]; },
  flippers: (c) => {
    c = withDefaults('flipper', c);
    const t = template(c.side === 'right' ? 'Flipper.RightFlipper.json' : 'Flipper.LeftFlipper.json');
    const item = { ...t, name: c.name, center: { x: c.x, y: c.y }, flipper_radius_max: c.length, height: c.height, strength: c.strength, mass: c.mass, elasticity: c.elasticity, elasticity_falloff: c.elasticity_falloff, friction: c.friction, ramp_up: c.ramp_up, return: c.return, torque_damping: c.torque_damping };
    if (c.start_angle !== undefined) item.start_angle = c.start_angle;
    if (c.end_angle !== undefined) item.end_angle = c.end_angle;
    for (const k of ['material', 'rubber_material']) if (c[k]) item[k] = c[k];   // colours only: the feel is in the numbers above
    return [['Flipper', item]];
  },
  kickers: (c) => {
    c = withDefaults('kicker', c);
    return [['Kicker', { ...template('Kicker.Drain.json'), name: c.name, center: { x: c.x, y: c.y }, radius: c.radius, kicker_type: c.exit_only ? 'invisible' : c.type, surface: c.surface,
      material: c.material || 'Metal', is_enabled: !c.exit_only, fall_through: false, is_timer_enabled: false, timer_interval: c.hold_ms, orientation: c.kick_angle }]];
  },
  oneway_gates: (c) => {
    c = withDefaults('oneway_gate', c);
    return [['Gate', { ...template('Gate.json'), name: c.name, center: { x: c.x, y: c.y }, length: c.length, height: c.height, rotation: c.rotation, material: c.material, gate_type: c.type, two_way: false }]];
  },
  discs: (c) => {
    c = withDefaults('disc', c);
    return [
      ['Primitive', { ...template('Primitive.json'), name: c.name, position: { x: c.x, y: c.y, z: 0.3 }, size: { x: c.radius * 2, y: c.radius * 2, z: 1 }, sides: 32, use_3d_mesh: false, mesh_file_name: null,
        is_collidable: false, is_toy: true, static_rendering: false, image: 'tm_disc', material: 'Plastic', backfaces_enabled: false, depth_bias: -5, disable_lighting_below: 1 }],
      ['Timer', { ...template('Timer.json'), name: `${c.name}Spin`, center: { x: c.x, y: c.y }, is_timer_enabled: true, timer_interval: 17 }], // no faster than a 60 fps frame
    ];
  },
  diverters: (c) => {
    c = withDefaults('diverter', c);
    const t = template('Flipper.LeftFlipper.json');
    return [['Flipper', { ...t, name: c.name, center: { x: c.x, y: c.y }, flipper_radius_max: c.length, flipper_radius_min: 0, base_radius: 10, end_radius: 6, height: c.height,
      start_angle: c.angle - c.swing / 2, end_angle: c.angle + c.swing / 2, strength: c.strength, return: 1, mass: c.mass, elasticity: c.elasticity, elasticity_falloff: 0.2, friction: 0.6, ramp_up: 0, torque_damping: 0.75, torque_damping_angle: 6,
      material: c.material, rubber_material: c.rubber_material, rubber_thickness: 4, rubber_thickness_int: 4, rubber_height: 16, rubber_height_int: 16, rubber_width: 20, rubber_width_int: 20,
      surface: c.surface || '', is_timer_enabled: c.period_ms > 0, timer_interval: c.period_ms > 0 ? c.period_ms : 100 }]];
  },
  drain: (c) => { c = withDefaults('drain', c); return [['Kicker', { ...template('Kicker.Drain.json'), center: { x: c.x, y: c.y }, radius: c.radius, kicker_type: c.type || 'hole', material: c.material, timer_interval: c.delay_ms }]]; },
  shooter: (c) => {
    const p = { ...DEFAULTS.plunger, ...c.plunger };
    return [
      ['Kicker', { ...template('Kicker.BallRelease.json'), center: { x: c.release.x, y: c.release.y }, ...clone(c.release.vpx || {}) }],
      ['Plunger', { ...template('Plunger.Plunger.json'), center: { x: p.x, y: p.y }, material: p.material, stroke: p.stroke, park_position: p.park_position, speed_pull: p.speed_pull, speed_fire: p.speed_fire, ...clone(p.vpx || {}) }],
    ];
  },
  bumpers: (c) => {
    c = withDefaults('bumper', c);
    return [['Bumper', { ...template('Bumper.json'), name: c.name, center: { x: c.x, y: c.y }, radius: c.radius, force: c.force, threshold: c.threshold, scatter: c.scatter, ring_speed: c.ring_speed, cap_material: c.cap_material, base_material: c.base_material, socket_material: c.socket_material, ring_material: c.ring_material, is_cap_visible: c.cap_visible, hit_event: true }]];
  },
  targets: (c) => {
    if (c.drop) {
      // A drop target (built into a bank by drop_banks): VPX's simple drop target; it drops when hit and the bank's
      // script raises it again.
      const d = { ...DEFAULTS.drop, ...c };
      return [['HitTarget', { ...template('HitTarget.json'), name: c.name, target_type: 'drop_target_simple', position: { x: c.x, y: c.y, z: 0 }, size: { x: d.size * (d.width_scale ?? 1), y: d.size, z: d.size }, image: c.image || '', material: d.material, rot_z: c.rotation, threshold: d.threshold, scatter: 0, is_dropped: false, use_hit_event: true, is_visible: c.visible ?? true }]];
    }
    c = withDefaults('target', c);
    return [['HitTarget', { ...template('HitTarget.json'), name: c.name, position: { x: c.x, y: c.y, z: 0 }, size: { x: c.width, y: c.depth, z: c.height }, image: '', material: c.material, rot_z: c.rotation, threshold: c.threshold, scatter: 3 }]];
  },
  ramps: (c) => {
    // A ramp along points (smooth curve), rising linearly from height_bottom at the first point to height_top at the last.
    // A ramp that crosses itself is made of several ramps whose heights clear each other by more than a ball (50).
    c = withDefaults('ramp', c);
    const t = template('Ramp.json');
    const p = t.drag_points[0];
    return [['Ramp', { ...t, name: c.name, ramp_type: c.type, height_bottom: c.height_bottom, height_top: c.height_top, width_bottom: c.width_bottom ?? c.width, width_top: c.width,
      material: c.material, left_wall_height: c.wall_height, right_wall_height: c.wall_height, left_wall_height_visible: c.wall_height, right_wall_height_visible: c.wall_height,
      wire_diameter: 6, wire_distance_x: 38, wire_distance_y: 40, is_reflection_enabled: false,
      drag_points: c.points.map(([x, y]) => ({ ...p, x, y, z: 0, smooth: true })) }]];
  },
  // A wireform (lib/wireform.cjs): hidden collision ramps <name>_C1..n plus a visual wire mesh <name>_Wires.
  wireforms: (c) => require('./wireform.cjs').wireformItems(c, template('Ramp.json'), template('Primitive.json')),
  // A visual-only mesh made in Blender (e.g. the cave rock): { name, file, material }. file is a JSON mesh
  // { v: [[x,y,z]], n: [[nx,ny,nz]], f: [[a,b,c]] } in VPX units, relative to the TableMaker folder, written by
  // .agents/skills/table-layout-blender/export_vpx_mesh.py. Nothing collides with it: the physics stays in walls/ramps.
  // texture: a baked image (PNG, relative to the TableMaker folder) for a mesh exported with UVs; it is added as <name>Tex.
  models: (c) => {
    const mesh = JSON.parse(fs.readFileSync(path.join(__dirname, '..', c.file), 'utf8'));
    const { toObj } = require('./wireform.cjs');
    return [['Primitive', {
      // x, y, z, rot_z, scale: place a prop mesh modelled at its own origin (default: the mesh is already in table units)
      ...template('Primitive.json'), name: c.name, position: { x: c.x ?? 0, y: c.y ?? 0, z: c.z ?? 0 }, size: { x: c.scale ?? 1, y: c.scale ?? 1, z: c.scale ?? 1 }, rot_and_tra: [c.rot_x ?? 0, c.rot_y ?? 0, c.rot_z ?? 0, 0, 0, 0, 0, 0, 0],   // rot_x / rot_y tilt a prop (gems leaning out of the rock)
      material: c.material, image: c.texture ? `${c.name}Tex` : '', is_visible: true, is_collidable: false, is_toy: true, use_3d_mesh: true, static_rendering: !c.follow_drop && !c.moves && !(c.glow_on || []).length, // moves: turned by the script (a spinner's plate); follow_drop: the script moves it (TMPropDrop)
      backfaces_enabled: c.backfaces ?? true, hit_event: false, disable_lighting_top: c.disable_lighting ?? 0, mesh_file_name: c.name, __obj: toObj(c.name, mesh),
    }]];
  },
  gates: (c) => {
    // A script-driven flap (an outlane gate or diverter), built as a flipper with no key: closed_angle at rest,
    // open_angle when the script opens it. Angles are VPX flipper angles (0 = up the table, clockwise).
    c = withDefaults('gate', c);
    const t = template('Flipper.LeftFlipper.json');
    return [['Flipper', { ...t, name: c.name, center: { x: c.pivot[0], y: c.pivot[1] }, start_angle: c.closed_angle, end_angle: c.open_angle, flipper_radius_max: c.length, base_radius: 9, end_radius: 6, height: c.height, material: c.material, rubber_thickness: 0, rubber_thickness_int: 0, strength: c.strength, elasticity: 0.3, return: 1 }]];
  },
  // A spinner in a lane: VPX's own Spinner does the physics and the count, unseen; `plate` names a model (two pictures, front and
  // back) that turns with it (script <name>_Animate). score: per half turn VPX reports.
  spinners: (c) => {
    c = withDefaults('spinner', c);
    return [['Spinner', { ...template('Spinner.json'), name: c.name, center: { x: c.x, y: c.y }, rotation: c.rotation, length: c.length, height: c.height, damping: c.damping, is_visible: !c.plate, show_bracket: !c.plate, material: 'Metal' }]];
  },
  rollovers: (c) => {
    c = withDefaults('rollover', c);
    const t = template('Trigger.json');
    const dx = c.x - t.center.x, dy = c.y - t.center.y;
    return [['Trigger', { ...t, name: c.name, center: { x: c.x, y: c.y }, radius: c.radius, is_visible: c.visible ?? true, is_enabled: true, surface: c.surface || '', material: 'Metal', shape: c.shape || 'star', drag_points: t.drag_points.map((p) => ({ ...p, x: G.round(p.x + dx), y: G.round(p.y + dy) })) }]];
  },
};
const LIST_KINDS = ['walls', 'slingshots', 'posts', 'flippers', 'bumpers', 'targets', 'rollovers', 'spinners', 'gates', 'ramps', 'wireforms', 'diverters', 'discs', 'kickers', 'oneway_gates', 'models'];

// drop_banks -> drop targets in L.targets, evenly spaced on the from-to line and turned to face facing_point. Each
// target can carry a letter (letters: "FAST" gives one target per letter, textured from base/letters).
function expandDropBanks(L) {
  for (const k of L.drop_banks || []) {
    const b = { ...DEFAULTS.drop_bank, ...k };
    const n = b.letters ? b.letters.length : b.at ? b.at.length : b.count;
    const [x0, y0] = b.from, [x1, y1] = b.to, len = Math.hypot(x1 - x0, y1 - y0);
    const d = [(x1 - x0) / len, (y1 - y0) / len];
    let nrm = [-d[1], d[0]];
    const nrm0 = () => nrm;
    const mid = [(x0 + x1) / 2, (y0 + y1) / 2];
    if ((b.facing_point[0] - mid[0]) * nrm[0] + (b.facing_point[1] - mid[1]) * nrm[1] < 0) nrm = [-nrm[0], -nrm[1]];
    // hit_target face normal is (-sin a, cos a) for rotation a; choose a so it equals nrm.
    const rot0 = G.round((Math.atan2(-nrm[0], nrm[1]) * 180) / Math.PI);
    b.names = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, ch = b.letters ? b.letters[i] : String(i + 1);
      let x = G.round(x0 + d[0] * len * t + nrm[0] * b.offset), y = G.round(y0 + d[1] * len * t + nrm[1] * b.offset), rot = rot0;
      // arc: { center: [x, y], r, deg: [...] }: targets on a curve (gemcavern2 Crystal gate, measured from the art),
      // each facing straight out from the centre; from/to are then only used for the cap and the bank's direction
      // at: [[x, y], ...]: each target's own spot, all facing the bank's way (gemcavern2 RightDrops: two on the art's
      // slots, one added above; an even spread left a pocket behind the middle one against the orbit guide)
      // at: [{ x, y, out, width_scale, twin_elasticity, test }]: a spot of its own with its own heading; out is the way its face looks, in degrees
      // (gemcavern2 smash room: wide front crystals on a half circle, narrower ones up the sides; its twin faces the other way)
      const spot = b.at && !Array.isArray(b.at[i]) ? b.at[i] : null;
      if (b.at) { x = spot ? spot.x : b.at[i][0]; y = spot ? spot.y : b.at[i][1]; }
      if (spot && spot.out !== undefined) { const a = spot.out * Math.PI / 180; nrm = [Math.cos(a), Math.sin(a)]; rot = G.round((Math.atan2(-nrm[0], nrm[1]) * 180) / Math.PI); }
      const ws = spot && spot.width_scale !== undefined ? spot.width_scale : b.width_scale;
      if (b.arc) {
        const a = b.arc.deg[i] * Math.PI / 180, out = [Math.cos(a), Math.sin(a)];
        x = G.round(b.arc.center[0] + b.arc.r * out[0]); y = G.round(b.arc.center[1] + b.arc.r * out[1]);
        nrm = out; rot = G.round((Math.atan2(-out[0], out[1]) * 180) / Math.PI);
      }
      const name = `${b.name}_${ch}`;
      b.names.push(name);
      L.targets.push({ name, x, y, rotation: rot, drop: true, score: b.score, bank: b.name, ...(ws ? { width_scale: ws } : {}), ...(spot && spot.twin_elasticity !== undefined ? { twin_elasticity: spot.twin_elasticity } : {}), ...(b.visible === false ? { visible: false } : {}), image: b.letters ? `letter_${ch}` : (b.image || ''),
        // arc banks (a gate across a pen mouth) are shot straight up the table: along each face normal the start point can
        // land on a neighbouring ramp foot (CrystalGate_1 on the gold ramp, run 20261220-210013: script overflow)
        // `at` banks (each target placed on its own) are shot from the facing point's side: along the face normal the start
        // point landed on the blue ramp's mouth (RightDrops_1, run 20261221-191419)
        // inside: these can only be reached from the arc's centre side (a ring round a bumper): the test ball starts there
        test: spot && spot.test ? spot.test   // at[i].test: its own shot (gemcavern2: along the face the start landed on the moved gold ramp)
          : spot && spot.out !== undefined && (b.inside || []).includes(i + 1) ? { from: [G.round(x - nrm[0] * 36), G.round(y - nrm[1] * 36)], velocity: [G.round(nrm[0] * 9), G.round(nrm[1] * 9)] }
          : spot && spot.out !== undefined ? { from: [G.round(x + nrm[0] * 90), G.round(y + nrm[1] * 90)], velocity: [G.round(-nrm[0] * 12), G.round(-nrm[1] * 12)] }
          : b.arc && (b.inside || []).includes(i + 1) ? { from: [G.round(x - nrm[0] * 36), G.round(y - nrm[1] * 36)], velocity: [G.round(nrm[0] * 9), G.round(nrm[1] * 9)] }
          : b.arc ? { from: [x, G.round(y + 90)], velocity: [0, -12] }
          : b.at && b.facing_point ? (() => { const v = [b.facing_point[0] - x, b.facing_point[1] - y], l = Math.hypot(...v), u = [v[0] / l, v[1] / l];
            return { from: [G.round(x + u[0] * 90), G.round(y + u[1] * 90)], velocity: [G.round(-u[0] * 12), G.round(-u[1] * 12)] }; })()
          : { from: [G.round(x + nrm[0] * 90), G.round(y + nrm[1] * 90)], velocity: [G.round(-nrm[0] * 12), G.round(-nrm[1] * 12)] } });
    }
    // Cap: a drop target's up-table end is a flat ledge, and with the bank's backing wall beside it a ball can come to
    // rest on it (seen by the user on alt04). A bank running mostly up the table gets a sloped wedge over that end,
    // from behind the bank down to its front corner, so a ball landing there rolls off in front of the targets.
    // cap: true / false overrides the automatic choice.
    if (b.cap ?? Math.abs(d[1]) > 0.8) {
      const top = d[1] < 0 ? n - 1 : 0, u = d[1] < 0 ? d : [-d[0], -d[1]]; // u points up the table along the bank
      const t = L.targets.find((c) => c.name === b.names[top]), c = [t.x, t.y];
      const size = DEFAULTS.drop.size, hl = size * 0.625 + 3, hd = size * 0.3125 + 2, back = b.offset + 30;
      const pt = (along, side) => [G.round(c[0] + u[0] * along + nrm[0] * side), G.round(c[1] + u[1] * along + nrm[1] * side)];
      L.walls.push({ name: `${b.name}Cap`, points: [pt(hl, hd), pt(hl, -back), pt(hl + (hd + back) * 0.8, -back)], height: 50, ...(b.cap_visible === false ? { visible: false, sound: true } : {}) });
    }
    Object.assign(k, { names: b.names, score: b.score, bonus: b.bonus, reset_ms: b.reset_ms, auto_reset: b.auto_reset });
  }
}

function componentItems(kind, c) {
  const out = BUILDERS[kind](c);
  if (c.vpx) for (const [, item] of out) Object.assign(item, clone(c.vpx));
  return out;
}

// ---------- layout expansion (mirror entries, macros) ----------
function expandLayout(layout) {
  const L = clone(layout);
  for (const k of LIST_KINDS) L[k] = L[k] || [];
  if (L.flipper_assembly) require('./assembly.cjs').expand(L);
  require('./trough.cjs').expand(L); // physical trough (needs the drain and shooter divider)
  L.drop_banks = L.drop_banks || [];
  expandDropBanks(L);
  for (const g of L.gates) Object.assign(g, { ...DEFAULTS.gate, ...g });
  // Rollover look: in/outlane switches (within 400 above the flippers) are wire rollovers, others stars, unless the
  // layout gives a VPX trigger shape (star, wire_a .. wire_d, button, inder).
  const fy = L.flippers.length ? Math.min(...L.flippers.map((f) => f.y)) : Infinity;
  for (const r of L.rollovers) if (!r.shape) r.shape = r.y > fy - 400 ? 'wire_d' : 'star';
  const mx = L.table.mirror_x;
  for (const m of L.mirror || []) {
    const kind = LIST_KINDS.find((k) => L[k].some((c) => c.name === m.source));
    if (!kind) throw new Error(`mirror: no component named ${m.source}`);
    if (mx === undefined) throw new Error('mirror needs table.mirror_x');
    const src = clone(L[kind].find((c) => c.name === m.source));
    const c = { ...src, ...m.set, name: m.name };
    if (src.points) { const r = G.mirrorPolygon(src.points, mx, src.kick_edge ?? -1); c.points = r.points; if (src.kick_edge !== undefined) c.kick_edge = r.kickEdge; }
    if (src.x !== undefined) c.x = 2 * mx - src.x;
    if (kind === 'flippers') { c.side = src.side === 'left' ? 'right' : 'left'; if (src.start_angle !== undefined) c.start_angle = -src.start_angle; if (src.end_angle !== undefined) c.end_angle = -src.end_angle; }
    if (src.rotation !== undefined) c.rotation = -src.rotation;
    L[kind].push(c);
  }
  return L;
}

// ---------- materials, gamedata, info ----------
function buildMaterials(layout) {
  const stock = readJson(path.join(BASE, 'materials.json'));
  const find = (n) => { const m = stock.find((x) => x.name === n); if (!m) throw new Error(`unknown stock material ${n}`); return m; };
  return layout.materials.map((m) => {
    if (m.stock) return clone(find(m.stock));
    const out = { ...clone(find(m.base || 'Playfield')), name: m.name, base_color: m.color, glossy_color: '#0a0a0a', wrap_lighting: 0.55 };
    return m.vpx ? Object.assign(out, m.vpx) : out;
  });
}

function defaultGamedata(t) {
  return {
    right: t.width ?? 952, bottom: t.height, offset_y: (t.height) / 2, name: t.name, image: '', image_color_grade: '',
    ball_image: '', ball_image_front: '', env_image: '', glass_bottom_height: 145, playfield_material: t.playfield_material,
    playfield_reflection_strength: 0, reflect_elements_on_playfield: false, bloom_strength: 0.15,
    bg_view_mode_desktop: 'legacy', bg_inclination_desktop: 17, bg_layback_desktop: 14, bg_offset_y_desktop: 0, bg_offset_z_desktop: 0, bg_fov_desktop: 44,
    bg_scale_x_fullscreen: 1.3, bg_scale_y_fullscreen: 0.98, bg_scale_z_fullscreen: 1,
  };
}
// Cabinet view (user 2026-12-22, "the builder needs to address that"): VPX takes it from each table. The base file's
// default was enlarged 1.2 all round, which pushed the shooter end off the screen. Length 0.98 shows the whole table,
// plunger included; width 1.3 fills the sides. Same orientation as always: never change mode, rotation or angle here.
const buildGamedata = (t) => ({ ...readJson(path.join(BASE, 'gamedata.json')), ...defaultGamedata(t), ...(t.gamedata || {}) });

function buildInfo(t) {
  return { ...readJson(path.join(BASE, 'info.json')), table_name: t.title || t.name, table_description: t.description || '', table_save_rev: '1', table_version: t.version || '1.0', author_website: null, table_save_date: null, ...(t.info || {}) };
}

// All game items of an expanded layout, in a stable order: [type, item, kind, component].
function allItems(L) {
  const out = [];
  const push = (kind, c) => { for (const [type, item] of componentItems(kind, c)) out.push([type, item, kind, c]); };
  for (const k of ['walls', 'slingshots', 'posts']) for (const c of L[k]) push(k, c);
  for (const c of L.flippers) push('flippers', c);
  push('drain', L.art && L.drain ? { type: 'invisible', ...L.drain } : L.drain); // under the apron on a finished table; the rim showed through it
  push('shooter', L.shooter);
  for (const k of ['bumpers', 'targets', 'rollovers', 'spinners', 'gates', 'ramps', 'wireforms', 'diverters', 'discs', 'kickers', 'oneway_gates', 'models']) for (const c of L[k]) push(k, c);
  // One reset timer per drop bank (the bank script enables it when the bank is complete).
  for (const b of L.drop_banks) out.push(['Timer', { ...template('Timer.json'), name: `${b.name}Reset`, center: { x: 40, y: 80 }, is_timer_enabled: false, timer_interval: b.reset_ms }, 'infra', null]);
  for (const b of L.drop_banks.filter((k) => k.stall_ms)) out.push(['Timer', { ...template('Timer.json'), name: `${b.name}Stall`, center: { x: 40, y: 160 }, is_timer_enabled: true, timer_interval: 100 }, 'infra', null]); // lib/script.cjs: a resting ball cracks a target
  // VPW physics: nFozzy flipper triggers, flipper-tricks and CoR timers, sling end points (lib/physics.cjs)
  for (const [type, item] of require('./physics.cjs').physicsItems(L, template)) out.push([type, item, 'physics', null]);
  for (const [type, item] of require('./trough.cjs').troughItems(L, template)) out.push([type, item, 'trough', null]);
  // drop_banks[].both_sides: VPX's drop target only answers a hit on its face. A twin behind each one, facing the other way and
  // unseen, answers the ball from inside (a ring of targets round a bumper); lib/script.cjs keeps the pair together.
  // inside_elasticity: the twins' own bounce (at[i].twin_elasticity for one target) (gemcavern2: 0.35 let a ball settle against the ring instead of going back to the bumper)
  for (const b of L.drop_banks.filter((k) => k.both_sides)) for (const n of b.names) {
    const t = L.targets.find((c) => c.name === n), a = (t.rotation * Math.PI) / 180;
    for (const [type, item] of componentItems('targets', { ...t, name: `${n}_in`, x: G.round(t.x + Math.sin(a) * 2), y: G.round(t.y - Math.cos(a) * 2), rotation: t.rotation + 180, visible: false, ...((t.twin_elasticity ?? b.inside_elasticity) !== undefined ? { vpx: { elasticity: t.twin_elasticity ?? b.inside_elasticity } } : {}) })) out.push([type, item, 'infra', null]);
  }
  // models[].follow_drop: a prop on a drop target sinks and rises with it (script TMPropDrop_Timer, lib/script.cjs)
  // models[].glow_on: switch names that make a prop glow (script TMGemGlowHit / TMGemGlow_Timer, lib/script.cjs)
  // TMCPU: the computer player's 5 ms watcher (a ball rolls 3 units along the bat in that time) (lib/cpu.cjs)
  if (L.cpu) out.push(['Timer', { ...template('Timer.json'), name: 'TMCPU', center: { x: 40, y: 200 }, is_timer_enabled: true, timer_interval: 5 }, 'infra', null]);
  if ((L.models || []).some((m) => (m.glow_on || []).length)) out.push(['Timer', { ...template('Timer.json'), name: 'TMGemGlow', center: { x: 40, y: 160 }, is_timer_enabled: false, timer_interval: 30 }, 'infra', null]);
  if ((L.models || []).some((m) => m.follow_drop)) out.push(['Timer', { ...template('Timer.json'), name: 'TMPropDrop', center: { x: 40, y: 120 }, is_timer_enabled: true, timer_interval: 10 }, 'infra', null]);
  // TMTimer: a disabled timer the test harness (and later modules) use; it does nothing in play.
  out.push(['Timer', { ...template('Timer.json'), name: 'TMTimer', center: { x: 40, y: 40 }, is_timer_enabled: false, timer_interval: 20 }, 'infra', null]);
  // lights, timers and collections for the game and sound modules (lib/polish.cjs)
  for (const [type, item] of require('./polish.cjs').polishItems(L, template).items) out.push([type, item, 'polish', null]);
  // plastics, rubber bands and the apron: visual only, nothing collides (lib/art.cjs)
  for (const [type, item] of require('./art.cjs').artItems(L, template, wallItem)) out.push([type, item, 'art', null]);
  if (require('./art.cjs').artOn(L)) for (const [type, item, kind, c] of out) if (type === 'Wall' && kind === 'walls' && item.is_top_bottom_visible && !(c && c.keep_material)) Object.assign(item, { top_material: 'TM Wall', side_material: 'TM Wall' });
  // editor_walls: walls the user changed in the VPX editor, read back by tools/readback.cjs; applied last, so the editor wins
  applyEditorWalls(L, out);
  return out;
}

// layout.editor_walls = { walls: { name: <VPX Wall item JSON> }, removed: [names] } (tools/readback.cjs writes it; make.cjs inlines it).
// A changed wall's item is replaced whole by the editor's; an added one (__added) is appended; removed ones are dropped.
function applyEditorWalls(L, out) {
  const E = L.editor_walls;
  if (!E) return;
  const gone = new Set(E.removed || []), done = new Set();
  for (let i = out.length - 1; i >= 0; i--) {
    const [type, item] = out[i];
    if (type !== 'Wall') continue;
    if (gone.has(item.name)) { out.splice(i, 1); continue; }
    const w = (E.walls || {})[item.name];
    if (w) { const { __added, ...json } = w; out[i] = [type, json, out[i][2], out[i][3]]; done.add(item.name); }
  }
  for (const [name, w] of Object.entries(E.walls || {})) if (!done.has(name)) { const { __added, ...json } = w; out.push(['Wall', json, 'editor', null]); }
}

// Writes the extracted folder. Returns { items, layout } (the expanded layout).
function writeStage(layout, stage, script) {
  const L = expandLayout(layout);
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(path.join(stage, 'gameitems'), { recursive: true });
  const w = (f, d) => fs.writeFileSync(path.join(stage, f), JSON.stringify(d, null, 2) + '\n');
  w('gamedata.json', buildGamedata(L.table));
  w('info.json', buildInfo(L.table));
  fs.writeFileSync(path.join(stage, 'version.txt'), '1080');
  for (const f of ['fonts.json', 'renderprobes.json']) w(f, []);
  w('collections.json', require('./polish.cjs').polishItems(L, template).collections);
  // Sounds: those in base/sounds (VPW Example Table 1.7, Fleep) whose names the script can build (a string literal in
  // the script is a prefix of the sound's name, as Fleep builds names like "Sling_L" & n).
  const SND = path.join(BASE, 'sounds');
  const lits = [...new Set([...script.matchAll(/"([A-Za-z_][A-Za-z0-9_-]{3,})"/g)].map((m) => m[1].toLowerCase()))];
  const sounds = readJson(path.join(SND, 'sounds.json')).filter((x) => lits.some((l) => x.name.toLowerCase().startsWith(l)));
  if (sounds.length) fs.mkdirSync(path.join(stage, 'sounds'));
  for (const x of sounds) fs.copyFileSync(path.join(SND, x.path), path.join(stage, 'sounds', x.path));
  w('sounds.json', sounds);
  // Images the items use (letters from base/letters), copied into the stage's images folder.
  const used = [...new Set(L.targets.map((c) => c.image).filter(Boolean))].sort();
  fs.mkdirSync(path.join(stage, 'images'), { recursive: true });
  for (const n of used) fs.copyFileSync(path.join(BASE, 'letters', `${n}.png`), path.join(stage, 'images', `${n}.png`));
  // generated playfield and plastics images (lib/art.cjs, tools/make-art.py)
  const art = require('./art.cjs').artImages(L, stage, { ...require('./script.cjs').RULES, ...(L.rules || {}) });
  // VPW's ball, ball decal, environment and colour grade (base/images) come with the art layer
  const look = [...(art.length ? readJson(path.join(BASE, 'images', 'images.json')) : []), { name: 'ballshadow', path: 'ballshadow.png', alpha_test_value: 1, is_opaque: false, is_signed: false }];
  for (const x of look) fs.copyFileSync(path.join(BASE, 'images', x.path), path.join(stage, 'images', x.path));
  // baked textures of visual models (L.models[].texture)
  const tex = (L.models || []).filter((m) => m.texture).map((m) => {
    fs.copyFileSync(path.join(__dirname, '..', m.texture), path.join(stage, 'images', `${m.name}Tex.png`));
    return { name: `${m.name}Tex`, path: `${m.name}Tex.png`, alpha_test_value: 1, is_opaque: true, is_signed: false };
  });
  // wall textures (L.walls[].texture), one image per file
  for (const p of [...new Set((L.walls || []).filter((c) => c.texture).map((c) => c.texture))]) {
    fs.copyFileSync(path.join(__dirname, '..', p), path.join(stage, 'images', texName(p) + path.extname(p)));
    tex.push({ name: texName(p), path: texName(p) + path.extname(p), alpha_test_value: 1, is_opaque: true, is_signed: false });
  }
  // the finished picture's colours (table.color_grade, tools/make-lut.py)
  if (L.table.color_grade) { const p = L.table.color_grade; fs.copyFileSync(path.join(__dirname, '..', p), path.join(stage, 'images', texName(p) + '.png')); tex.push({ name: texName(p), path: texName(p) + '.png', alpha_test_value: 1, is_opaque: true, is_signed: false }); }
  w('images.json', [...used.map((n) => ({ name: n, path: `${n}.png`, alpha_test_value: 1, is_opaque: true, is_signed: false })), ...art, ...look, ...tex]);
  if (art.length) w('gamedata.json', { ...buildGamedata(L.table), image: 'tm_playfield', playfield_material: 'Playfield', ball_image: 'ball_HDR', ball_image_front: 'Scratches', env_image: 'environment_shiny3blur4', image_color_grade: L.table.color_grade ? texName(L.table.color_grade) : 'ColorGradeLUT256x16_ConSat', ball_spherical_mapping: true });
  // stock materials the polish and art layers use, added when the layout doesn't list them
  const mats = buildMaterials(L), stock = readJson(path.join(BASE, 'materials.json'));
  for (const n of ['Plastic', 'Plastic with an image', 'Plastic with opaque image', 'Rubber White', 'Playfield']) if (!mats.some((m) => m.name === n)) mats.push(clone(stock.find((m) => m.name === n)));
  if (require('./art.cjs').artOn(L)) mats.push(require('./art.cjs').wallMaterial(L, stock));
  // one material per ball shadow (BSInit changes each with UpdateMaterial)
  for (let i = 0; i < 4; i++) mats.push({ ...readJson(path.join(BASE, 'templates', 'Material.BallShadow.json')), name: `BallShadow${i}` });
  w('materials.json', mats);
  const items = allItems(L);
  const index = [];
  const names = new Set();
  for (const [type, item] of items) {
    if (names.has(item.name)) throw new Error(`duplicate item name ${item.name}`);
    names.add(item.name);
    const file = `${type}.${item.name}.json`;
    // a mesh primitive carries its OBJ text in __obj: written beside its JSON (Primitive.<name>.obj), as vpxtool expects
    const { __obj, ...json } = item;
    if (__obj) fs.writeFileSync(path.join(stage, 'gameitems', `${type}.${item.name}.obj`), __obj);
    w(path.join('gameitems', file), { [type]: json });
    const [layer, layerName] = TYPE_LAYERS[type];
    index.push({ file_name: file, is_locked: false, editor_layer: layer, editor_layer_name: layerName, editor_layer_visibility: true });
  }
  w('gameitems.json', index);
  fs.writeFileSync(path.join(stage, 'script.vbs'), script.replace(/\r?\n/g, '\r\n'));
  return { items, layout: L };
}

module.exports = { DEFAULTS, LIST_KINDS, expandLayout, componentItems, buildMaterials, defaultGamedata, buildGamedata, buildInfo, allItems, writeStage, template, readJson };
