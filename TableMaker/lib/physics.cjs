'use strict';
// VPW physics for every generated table (M3, 2026-12-18): nFozzy flipper corrections and tricks, rubber dampeners,
// slingshot correction and the target bouncer, from modules/physics.vbs (ported from our ex60 table, which copied the
// VPW Example Table 1.7). This file makes the items that code needs and the script lines that call it.
// Layout option: "physics": false leaves it out (flippers then just RotateToEnd / RotateToStart).
const G = require('./geometry.cjs');

const on = (L) => L.physics !== false;
const sideOf = (pts, cx) => { const xs = pts.map((p) => p[0]); return (Math.min(...xs) + Math.max(...xs)) / 2 < cx ? 'left' : 'right'; };
const centre = (L) => L.table.mirror_x ?? (L.table.width ?? 952) / 2;

// the main flipper on each side (nFozzy corrects these two) and the sling nearest the flippers on each side
function mains(L) {
  const f = { left: L.flippers.find((x) => x.side === 'left'), right: L.flippers.find((x) => x.side === 'right') };
  const cx = centre(L), s = {};
  for (const side of ['left', 'right']) {
    const cand = L.slingshots.filter((c) => sideOf(c.points, cx) === side && Number.isInteger(c.kick_edge) && c.kick_edge >= 0);
    cand.sort((a, b) => Math.max(...b.points.map((p) => p[1])) - Math.max(...a.points.map((p) => p[1])));
    s[side] = cand[0];
  }
  return { f, s };
}

// the kicking edge's two ends: EndPoint1 the upper one (smaller y), EndPoint2 the lower one, as on ex60
function kickEnds(c) {
  const a = c.points[c.kick_edge], b = c.points[(c.kick_edge + 1) % c.points.length];
  return a[1] <= b[1] ? [a, b] : [b, a];
}

// nFozzy's trigger around a flipper: the area the flipper sweeps, 27 units out, 3 degrees past the end angle (VPW).
function flipperZone(f) {
  const left = f.side === 'left';
  const a0 = f.start_angle ?? (left ? 120.5 : -120.5), a1 = f.end_angle ?? (left ? 70 : -70);
  const len = f.length ?? 133, rb = 20.59, re = 11.77;
  const pastEnd = a1 + 3 * Math.sign(a1 - a0), pastStart = a0 + 5 * Math.sign(a0 - a1);
  const lo = Math.min(pastEnd, pastStart), hi = Math.max(pastEnd, pastStart);
  const Ro = len + re + 27, Rb = rb + 27, at = (a, r) => [f.x + r * Math.sin((a * Math.PI) / 180), f.y - r * Math.cos((a * Math.PI) / 180)];
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(at(lo + ((hi - lo) * i) / 10, Ro));
  for (let i = 1; i < 10; i++) pts.push(at(hi + ((360 - (hi - lo)) * i) / 10, Rb));
  return G.windingSum(pts) > 0 ? pts.reverse() : pts;
}

function physicsItems(L, template) {
  if (!on(L)) return [];
  const { f, s } = mains(L), out = [];
  const tr = template('Trigger.json');
  for (const [side, tag] of [['left', 'LF'], ['right', 'RF']]) {
    if (!f[side]) continue;
    const pts = flipperZone(f[side]);
    out.push(['Trigger', { ...tr, name: `Trigger${tag}`, center: { x: f[side].x, y: f[side].y }, is_visible: false, is_enabled: true, hit_height: 150, shape: 'none',
      drag_points: pts.map(([x, y]) => ({ ...tr.drag_points[0], x: G.round(x), y: G.round(y) })) }]);
  }
  out.push(['Timer', { ...template('Timer.json'), name: 'FlipperTricksTimer', center: { x: 40, y: 120 }, is_timer_enabled: true, timer_interval: 1 }]);
  out.push(['Timer', { ...template('Timer.json'), name: 'CorTimer', center: { x: 40, y: 160 }, is_timer_enabled: true, timer_interval: 10 }]);
  for (const [side, tag] of [['left', 'LS'], ['right', 'RS']]) {
    if (!s[side]) continue;
    kickEnds(s[side]).forEach(([x, y], i) => out.push(['Primitive', { ...template('Primitive.json'), name: `EndPoint${i + 1}${tag}`, position: { x: G.round(x), y: G.round(y), z: 0 },
      size: { x: 10, y: 10, z: 10 }, sides: 4, use_3d_mesh: false, mesh_file_name: null, is_visible: false, is_collidable: false, is_toy: true }]));
  }
  return out;
}

// physics.vbs with the table's names, plus the generated subs; flipLines(side, up) are the key lines for a flipper side
function physicsScript(L, mod) {
  const { f, s } = mains(L);
  if (!on(L) || !f.left || !f.right) return { module: '', events: [], flip: null, sling: () => '', target: '', post: '' };
  let m = mod('physics.vbs').replace(/\bLeftFlipper\b/gi, f.left.name).replace(/\bRightFlipper\b/gi, f.right.name);
  const init = [];
  if (s.left) init.push(`\tLS.Object = ${s.left.name}`, '\tLS.EndPoint1 = EndPoint1LS', '\tLS.EndPoint2 = EndPoint2LS');
  if (s.right) init.push(`\tRS.Object = ${s.right.name}`, '\tRS.EndPoint1 = EndPoint1RS', '\tRS.EndPoint2 = EndPoint2RS');
  m = m.replace('{{SLING_INIT}}', init.join('\n'));
  const events = [];
  // flipper rubber: live catch, polarity re-check, Fleep sound
  for (const [side, tag, S] of [['left', 'LF', 'Left'], ['right', 'RF', 'Right']]) {
    events.push(`Sub ${f[side].name}_Collide(parm)`, `    CheckLiveCatch ActiveBall, ${f[side].name}, ${tag}Count, parm`, `    ${tag}.ReProcessBalls ActiveBall`, `    ${S}FlipperCollide parm`, 'End Sub');
  }
  // the main flipper goes through nFozzy (activate, then LF.Fire); the others just rotate
  const flip = (fl, up) => {
    const tag = fl === f.left ? 'LF' : fl === f.right ? 'RF' : null;
    if (!tag) return `${fl.name}.${up ? 'RotateToEnd' : 'RotateToStart'}`;
    return up ? `FlipperActivate ${fl.name}, ${tag}Press: ${tag}.Fire` : `FlipperDeActivate ${fl.name}, ${tag}Press: ${fl.name}.RotateToStart`;
  };
  const sling = (c) => (c === s.left ? 'LS.VelocityCorrect ActiveBall: ' : c === s.right ? 'RS.VelocityCorrect ActiveBall: ' : '');
  return { module: m, events, flip, sling, target: 'TargetBouncer ActiveBall, 1: ', post: 'RubbersD.Dampen ActiveBall: ' };
}

module.exports = { physicsItems, physicsScript, flipperZone, kickEnds, mains, on };
