'use strict';
// Geometry checks on a table's game items, run by generate.cjs before anything is assembled or played. Table-independent:
// it looks only at the generated items. Two families:
//   PINCH  two solid parts whose gap a ball can enter but not pass (it wedges there); found by every VPX trap in
//          alt02/alt03 (bumper-wall 40, star pair, bank wall-divider pocket, 52-unit lanes).
//   RAMP   wire/flat ramps sampled the way VPX smooths them: tight turns, steepness, crossings without room for the
//          ball and its wire cage, joins that do not line up, ramps running into walls, entry and exit problems.
// Errors stop the build (generate.cjs --allow-geometry overrides); warnings are reported only.
const G = require('./geometry.cjs');

const BALL = 50;                      // ball diameter (VP units)
const PINCH_MIN = 25, PINCH_MAX = BALL; // gaps in [25, 50): a ball wedges; in a narrower gap it sinks in only a few units (25 - sqrt(25^2 - (gap/2)^2))
const TIGHT_MAX = 56;                 // gaps in [50, 56): passes, but only just (warning)
// Drop targets: VPX's simple drop-target mesh is wider than its "size"; footprint estimated from alt03, where two
// stars 82 apart trapped a ball (gap < 50) and the 52-spaced numbered banks did not.
const DROP_W = 1.25, DROP_D = 0.625;

const rad = (d) => (d * Math.PI) / 180;
const rect = (cx, cy, w, d, rotDeg) => {
  const a = rad(rotDeg), u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [cx + (u[0] * w * s + n[0] * d * t) / 2, cy + (u[1] * w * s + n[1] * d * t) / 2]);
};

// Solid, non-moving parts as polygons with a top height. Flippers and gates move, triggers are not solid.
function solids(items) {
  const out = [];
  for (const [type, it] of items) {
    if (type === 'HitTarget' && /_in$/.test(it.name)) continue; // a both_sides twin: it stands where its partner does
    // a wall whose underside is above a ball's top (52) hangs over the playfield: a ball on the floor passes under it
    if (type === 'Wall' && it.is_collidable !== false && it.height_top >= 20 && !(it.height_bottom >= 52)) out.push({ name: it.name, kind: 'wall', poly: it.drag_points.map((p) => [p.x, p.y]), top: it.height_top });
    else if (type === 'Bumper') out.push({ name: it.name, kind: 'bumper', poly: G.circlePolygon(it.center.x, it.center.y, it.radius, 20), top: 60, c: [it.center.x, it.center.y] });
    else if (type === 'HitTarget') {
      const drop = /^drop/.test(it.target_type);
      const w = drop ? it.size.x * DROP_W : it.size.x, d = drop ? it.size.y * DROP_D : it.size.y; // depth goes with size.y: a wide (width_scale) target is no deeper
      out.push({ name: it.name, kind: drop ? 'drop' : 'target', poly: rect(it.position.x, it.position.y, w, d, it.rot_z), top: 55, c: [it.position.x, it.position.y], normal: [-Math.sin(rad(it.rot_z)), Math.cos(rad(it.rot_z))] });
    }
  }
  return out;
}

function segIntersect(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
// Gap between two polygons and the midpoint of the closest pair (0 when they touch or overlap).
function gap(P, Q) {
  let best = { d: Infinity, at: null };
  const edges = (R) => R.map((p, i) => [p, R[(i + 1) % R.length]]);
  for (const [a, b] of edges(P)) for (const [c, d] of edges(Q)) if (segIntersect(a, b, c, d)) return { d: 0, at: a };
  if (G.pointInPolygon(P[0], Q) || G.pointInPolygon(Q[0], P)) return { d: 0, at: P[0] };
  const near = (p, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return [a[0] + t * dx, a[1] + t * dy]; };
  for (const [R, S] of [[P, Q], [Q, P]]) for (const p of R) for (const e of edges(S)) {
    const q = near(p, e), d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < best.d) best = { d, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q };
  }
  return best;
}

function pinchChecks(S, report) {
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const A = S[i], B = S[j];
    if (A.kind === 'wall' && B.kind === 'wall' && /^(OuterRail|LowerStop)/.test(A.name) && /^(OuterRail|LowerStop)/.test(B.name)) continue;
    // the trough channel's low wall and the bottom stop enclose space no playfield ball can reach (lib/trough.cjs)
    if ([A.name, B.name].includes('TroughWallLow') && /LowerStop/.test(A.name + B.name)) continue;
    // targets of one drop bank: the target between them spans the gap (gemcavern Emerald, 2026-12-19)
    const bank = (T) => T.kind === 'drop' && T.name.replace(/_[^_]+$/, '');
    if (bank(A) && bank(A) === bank(B)) continue;
    const g = gap(A.poly, B.poly);
    if (g.d < PINCH_MIN || g.d >= TIGHT_MAX) continue;
    // A drop target's back faces its backing wall; the space behind it opens only when it drops, so it is no pocket.
    const behind = (T, U) => T.kind === 'drop' && (g.at[0] - T.c[0]) * T.normal[0] + (g.at[1] - T.c[1]) * T.normal[1] < 0 && U.kind === 'wall';
    if (behind(A, B) || behind(B, A)) continue;
    // a two-row drop bank (front row with a back row right behind it): the space between the rows is only open when a
    // front target is down, and then the ball is meant to go in and hit the back one (gemcavern2 EmeraldBack, 2026-12-20)
    const stacked = (T, U) => T.kind === 'drop' && U.kind === 'drop' && (g.at[0] - T.c[0]) * T.normal[0] + (g.at[1] - T.c[1]) * T.normal[1] < 0;
    if (stacked(A, B) || stacked(B, A)) continue;
    const at =`(${Math.round(g.at[0])},${Math.round(g.at[1])})`;
    if (g.d < PINCH_MAX) report.errors.push(`PINCH ${A.name} - ${B.name}: gap ${Math.round(g.d)} at ${at}; a ball (${BALL}) can wedge there. Close the gap (< ${PINCH_MIN}) or open it (>= ${TIGHT_MAX}).`);
    else report.warnings.push(`TIGHT ${A.name} - ${B.name}: gap ${Math.round(g.d)} at ${at}; a ball (${BALL}) only just passes.`);
  }
}

// ---------- ramps ----------
// The ball path as VPX builds it: smooth drag points are joined by uniform Catmull-Rom curves (ends repeated), others by
// straight segments. Height = the drag point's own z (VPX adds it; wireforms set every point's z) plus height_bottom
// rising linearly to height_top along the length.
function sampleRamp(it, step = 5) {
  const P = it.drag_points.map((p) => [p.x, p.y, p.z || 0]);
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const smooth = it.drag_points[i].smooth !== false && it.drag_points[i + 1].smooth !== false;
    const n = Math.max(smooth ? 2 : 1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = smooth ? (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3) : (a, b, c) => b + (c - b) * t;
      pts.push([0, 1, 2].map((j) => f(p0[j], p1[j], p2[j], p3[j])));
    }
  }
  pts.push(P[P.length - 1]);
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = s[s.length - 1];
  return pts.map((p, i) => ({ x: p[0], y: p[1], s: s[i], z: p[2] + it.height_bottom + (it.height_top - it.height_bottom) * (s[i] / L), L }));
}
// Steepest climb (sign +1) or descent (sign -1) over any 60-unit stretch, in the ramp's direction (first point to last).
function steepest(pts, sign = 1) {
  let g = 0, at = pts[0];
  for (let i = 0, j = 0; i < pts.length; i++) {
    while (j < pts.length - 1 && pts[j].s - pts[i].s < 60) j++;
    if (pts[j].s - pts[i].s < 30) break;
    const v = (sign * (pts[j].z - pts[i].z)) / (pts[j].s - pts[i].s);
    if (v > g) { g = v; at = pts[i]; }
  }
  return { g, at };
}

function rampChecks(items, S, report) {
  const ramps = items.filter(([t]) => t === 'Ramp').map(([, it]) => ({ it, pts: sampleRamp(it) }));
  const fmt = (p) => `(${Math.round(p.x)},${Math.round(p.y)})`;
  const cage = (it) => (/wire/.test(it.ramp_type) ? (it.wire_distance_y ?? 40) + (it.wire_diameter ?? 6) : Math.max(it.left_wall_height ?? 0, it.right_wall_height ?? 0));
  const half = (it) => Math.max(it.width_bottom, it.width_top) / 2;
  // half width at a sample: VPX narrows a ramp evenly from width_bottom to width_top (a flared mouth, gemcavern2)
  const halfAt = (it, p) => (it.width_bottom + (it.width_top - it.width_bottom) * (p.L ? p.s / p.L : 0)) / 2;
  // joins: the end of one ramp at the start of another
  const joins = [];
  for (const A of ramps) for (const B of ramps) if (A !== B) {
    const e = A.pts[A.pts.length - 1], b = B.pts[0];
    if (Math.hypot(e.x - b.x, e.y - b.y) <= 10) joins.push([A, B]);
  }
  const fedFrom = (R) => joins.some(([, B]) => B === R), feeds = (R) => joins.some(([A]) => A === R);
  for (const [A, B] of joins) {
    const e = A.pts[A.pts.length - 1], e0 = A.pts[A.pts.length - 3], b = B.pts[0], b1 = B.pts[2];
    if (Math.abs(e.z - b.z) > 3) report.errors.push(`RAMP JOIN ${A.it.name} -> ${B.it.name}: heights ${Math.round(e.z)} and ${Math.round(b.z)} do not meet.`);
    const ang = (u, v) => Math.atan2(v.y - u.y, v.x - u.x);
    let d = Math.abs(ang(e0, e) - ang(b, b1)) * 180 / Math.PI; if (d > 180) d = 360 - d;
    if (d > 25) report.errors.push(`RAMP JOIN ${A.it.name} -> ${B.it.name}: direction changes ${Math.round(d)} deg at the join ${fmt(e)}; the path kinks.`);
    const sl = (u, v) => (v.z - u.z) / ((v.s - u.s) || 1), ga = sl(A.pts[Math.max(0, A.pts.length - 9)], e), gb = sl(b, B.pts[Math.min(B.pts.length - 1, 8)]);
    if (Math.abs(ga - gb) > 0.08) report.warnings.push(`RAMP JOIN ${A.it.name} -> ${B.it.name}: slope jumps from ${(ga * 100).toFixed(0)}% to ${(gb * 100).toFixed(0)}%.`);
  }
  for (const R of ramps) {
    const { it, pts } = R, L = pts[0].L, h = half(it);
    // turn radius: circle through samples 3 apart
    let minR = Infinity, at = null;
    for (let i = 3; i < pts.length - 3; i++) {
      const a = pts[i - 3], b = pts[i], c = pts[i + 3];
      const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      const r = (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y) * Math.hypot(c.x - a.x, c.y - a.y)) / (2 * Math.abs(cross) || 1e-9);
      if (r < minR) { minR = r; at = b; }
    }
    if (minR < h + 15) report.errors.push(`RAMP ${it.name}: turn radius ${Math.round(minR)} at ${fmt(at)} is too tight for a ramp ${2 * h} wide (needs >= ${h + 15}); the rails fold over.`);
    const { g: grade, at: gAt } = steepest(pts, 1), { g: drop, at: dAt } = steepest(pts, -1);
    if (grade > 0.2) report.errors.push(`RAMP ${it.name}: slope ${(grade * 100).toFixed(0)}% (${(Math.atan(grade) * 180 / Math.PI).toFixed(0)} deg) is too steep near ${fmt(gAt)}.`);
    else if (grade > 0.12) report.warnings.push(`RAMP ${it.name}: slope ${(grade * 100).toFixed(0)}% is steep near ${fmt(gAt)}; weak shots will roll back.`);
    // downhill (first point to last) only needs to stay controllable
    if (drop > 0.35) report.errors.push(`RAMP ${it.name}: drops ${(drop * 100).toFixed(0)}% near ${fmt(dAt)}; the ball can leave the floor.`);
    else if (drop > 0.25) report.warnings.push(`RAMP ${it.name}: drops ${(drop * 100).toFixed(0)}% near ${fmt(dAt)}; the ball arrives fast.`);
    if (!fedFrom(R) && pts[0].z > 2) report.warnings.push(`RAMP ${it.name}: starts ${Math.round(pts[0].z)} above the playfield with nothing feeding it; a ball cannot roll on.`);
    if (!feeds(R)) {
      const e = pts[pts.length - 1];
      if (e.z > 60) report.warnings.push(`RAMP ${it.name}: drops the ball from height ${Math.round(e.z)} at ${fmt(e)}.`);
      for (const s of S) if (G.distToPolygon([e.x, e.y], s.poly) < 30 && !G.pointInPolygon([e.x, e.y], s.poly)) report.warnings.push(`RAMP ${it.name}: the exit ${fmt(e)} lands within 30 of ${s.name}.`);
    }
    // running into solid parts below the ramp's floor
    const hit = new Set();
    for (const p of pts) for (const s of S) {
      if (hit.has(s.name) || p.z >= s.top) continue;
      const inside = G.pointInPolygon([p.x, p.y], s.poly), d = G.distToPolygon([p.x, p.y], s.poly);
      if (inside || d < halfAt(it, p) - 2) { hit.add(s.name); report.errors.push(`RAMP ${it.name}: runs into ${s.name} at ${fmt(p)} (ramp floor ${Math.round(p.z)} is below its top ${s.top}).`); }
    }
  }
  // crossings: two stretches of ramp closer in plan than a ramp width need room for the ball and the lower cage
  const joinedNear = (A, p, B, q) => joins.some(([X, Y]) => (X === A && Y === B && A.pts[0].L - p.s < 3 * half(A.it) && q.s < 3 * half(B.it)) || (X === B && Y === A && B.pts[0].L - q.s < 3 * half(B.it) && p.s < 3 * half(A.it)));
  const worst = new Map(); // one report per pair of ramps: the point with the least clearance
  // a lifting ramp's raised copy (<name>Up beside <name>, layout lifts, lib/lifts.cjs) is never ridden: only one of the pair is solid
  // at a time and the ball passes under the raised one, so it neither crosses its twin nor needs a ball's room below other ramps
  const names = new Set(ramps.map((r) => r.it.name)), lifted = (r) => /Up$/.test(r.it.name) && names.has(r.it.name.slice(0, -2));
  for (let i = 0; i < ramps.length; i++) for (let j = i; j < ramps.length; j++) {
    const A = ramps[i], B = ramps[j];
    if (lifted(A) || lifted(B)) continue;
    for (const p of A.pts) for (const q of B.pts) {
      if (A === B && Math.abs(p.s - q.s) < 4 * half(A.it)) continue;
      if (Math.hypot(p.x - q.x, p.y - q.y) >= half(A.it) + half(B.it)) continue;
      if (A !== B && joinedNear(A, p, B, q)) continue;
      const [lo, hi, loR] = p.z <= q.z ? [p, q, A] : [q, p, B];
      const need = Math.max(BALL, cage(loR.it)) + 15; // the lower ball or its walls/cage, 15 under the upper floor
      if (hi.z - lo.z >= need) continue;
      const key = `${A.it.name}${A === B ? ' (itself)' : ' / ' + B.it.name}`;
      if (!worst.has(key) || hi.z - lo.z < worst.get(key).dz) worst.set(key, { dz: hi.z - lo.z, at: lo, need });
    }
  }
  for (const [k, w] of worst) report.errors.push(`RAMP CROSSING ${k} near ${fmt(w.at)}: the stretches pass ${Math.round(w.dz)} apart in height; the ball and the lower wire cage need ${w.need}.`);
}

function geocheck(items, table) {
  const report = { errors: [], warnings: [] };
  const S = solids(items);
  pinchChecks(S, report);
  rampChecks(items, S, report);
  // resting spots (lib/settle.cjs): needs the table's drain, plunger and flipper line
  if (table) for (const t of require('./settle.cjs').settleCheck(items, S, sampleRamp, table))
    report.errors.push(`TRAP a ball comes to rest at (${Math.round(t.at[0])},${Math.round(t.at[1])}) against ${t.by.join(', ') || 'nothing named'}; nothing makes it roll on. Slope the surface it rests on or close the space.`);
  return report;
}

module.exports = { geocheck, sampleRamp, solids, BALL };
