'use strict';
// Resting-spot check: drop a ball (radius 25) from a grid of points over the table and let it roll down the table
// (gravity along +y, as on a tilted playfield), sliding along every surface it touches. A ball that comes to rest
// anywhere other than the drain, the shooter lane's plunger or a flipper is trapped: a ledge facing up the table, a
// cup, or a box. Pairs of parts with a ball-sized gap are the pinch check's job; this finds what pairs cannot (found
// by the user on alt04: the up-table end of a drop target against its bank wall, and a pocket under the wireform).
const G = require('./geometry.cjs');

const R = 25;

// Shapes: polygons (solid parts), capsules (flippers and gates at rest), and the low parts of ramps, where the floor
// is between 2 and 50 above the playfield (a playfield ball cannot pass under it, and its walls stand on the table).
function shapes(items, solids, sampleRamp) {
  const out = solids.map((s) => ({ name: s.name, poly: s.poly }));
  for (const [type, it] of items) {
    if (type === 'Flipper') {
      const d = G.flipperDirection(it.start_angle), a = [it.center.x, it.center.y];
      out.push({ name: it.name, cap: { a, b: [a[0] + d[0] * it.flipper_radius_max, a[1] + d[1] * it.flipper_radius_max], ra: it.base_radius, rb: it.end_radius }, flipper: true });
    }
    if (type === 'Ramp' && it.is_collidable !== false) {
      const P = sampleRamp(it, 10);
      for (let i = 0; i < P.length - 1; i++) {
        // VPX narrows a ramp evenly from width_bottom to width_top (flared mouths, gemcavern2)
        const w = (it.width_bottom + (it.width_top - it.width_bottom) * (P[i].L ? P[i].s / P[i].L : 0)) / 2;
        const z = (P[i].z + P[i + 1].z) / 2;
        if (z <= 2 || z >= 50) continue;
        const dx = P[i + 1].x - P[i].x, dy = P[i + 1].y - P[i].y, L = Math.hypot(dx, dy) || 1, n = [-dy / L * w, dx / L * w];
        out.push({ name: it.name, poly: [[P[i].x + n[0], P[i].y + n[1]], [P[i + 1].x + n[0], P[i + 1].y + n[1]], [P[i + 1].x - n[0], P[i + 1].y - n[1]], [P[i].x - n[0], P[i].y - n[1]]] });
      }
    }
  }
  for (const s of out) {
    const pts = s.poly || [[s.cap.a[0], s.cap.a[1]], [s.cap.b[0], s.cap.b[1]]], m = s.poly ? 0 : Math.max(s.cap.ra, s.cap.rb);
    s.box = [Math.min(...pts.map((p) => p[0])) - m - R - 4, Math.min(...pts.map((p) => p[1])) - m - R - 4, Math.max(...pts.map((p) => p[0])) + m + R + 4, Math.max(...pts.map((p) => p[1])) + m + R + 4];
  }
  return out;
}

// Signed distance from p to a shape's surface, and the outward normal there.
function contact(p, s) {
  if (s.cap) {
    const { a, b, ra, rb } = s.cap, dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)), q = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1e-6;
    return { d: d - (ra + (rb - ra) * t), n: [(p[0] - q[0]) / d, (p[1] - q[1]) / d] };
  }
  let best = Infinity, q = null;
  const P = s.poly;
  for (let i = 0; i < P.length; i++) {
    const A = P[i], B = P[(i + 1) % P.length], dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L)), c = [A[0] + t * dx, A[1] + t * dy];
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
    if (d < best) { best = d; q = c; }
  }
  const inside = G.pointInPolygon(p, P), d = best || 1e-6;
  const n = [(p[0] - q[0]) / d, (p[1] - q[1]) / d];
  return inside ? { d: -best, n: [-n[0], -n[1]] } : { d: best, n };
}

function settleCheck(items, solids, sampleRamp, opts) {
  const S = shapes(items, solids, sampleRamp);
  const { width, height, drain, plunger, flipperY } = opts;
  const near = (p) => S.filter((s) => p[0] >= s.box[0] && p[0] <= s.box[2] && p[1] >= s.box[1] && p[1] <= s.box[3]);
  const free = (p) => near(p).every((s) => contact(p, s).d >= R - 0.5);
  const resolve = (p) => {
    for (let k = 0; k < 6; k++) {
      let moved = false;
      for (const s of near(p)) { const c = contact(p, s); if (c.d < R) { p = [p[0] + c.n[0] * (R - c.d), p[1] + c.n[1] * (R - c.d)]; moved = true; } }
      if (!moved) break;
    }
    return p;
  };
  const fine = (p) => p[1] > flipperY + 90 || p[0] < 0 || p[0] > width || p[1] > height
    || Math.hypot(p[0] - drain.x, p[1] - drain.y) < drain.radius + R
    || (Math.abs(p[0] - plunger.x) < 60 && p[1] > plunger.y - 250);
  const cell = new Map(), key = (p) => `${Math.round(p[0] / 8)},${Math.round(p[1] / 8)}`;
  // Roll from p; returns null (reaches the drain/lane/flippers) or the resting point.
  const roll = (p0, useCache = true) => {
    let p = p0, last = p0;
    const path = [];
    for (let i = 0; i < 4000; i++) {
      if (fine(p)) { for (const k of path) cell.set(k, null); return null; }
      const k = key(p);
      if (useCache && cell.has(k)) { const r = cell.get(k); for (const q of path) cell.set(q, r); return r; }
      path.push(k);
      p = resolve([p[0], p[1] + 2]);
      if (i % 60 === 59) { if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5) break; last = p; }
    }
    if (fine(p)) return null;
    for (const k of path) cell.set(k, p);
    return p;
  };
  // Only where a ball can get to: flood-fill the free space (8-unit cells) from the playfield above the flippers and
  // from the shooter lane. A space the parts seal off (e.g. the shooter lane under a ramp, once its top is closed)
  // cannot trap a ball.
  const C = 8, reach = new Set(), q = [];
  const ck = (i, j) => i + ',' + j;
  for (const [sx, sy] of [[width / 2, flipperY - 300], [plunger.x, plunger.y - 200]]) {
    const i = Math.round(sx / C), j = Math.round(sy / C);
    if (free([i * C, j * C])) { reach.add(ck(i, j)); q.push([i, j]); }
  }
  while (q.length) {
    const [i, j] = q.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const k = ck(a, b);
      if (reach.has(k) || a < 0 || b < 0 || a * C > width || b * C > height || !free([a * C, b * C])) continue;
      reach.add(k); q.push([a, b]);
    }
  }
  const reachable = ([x, y]) => reach.has(ck(Math.round(x / C), Math.round(y / C)));
  const traps = [];
  for (let y = 40; y < height - 40; y += 24) for (let x = 20; x < width - 20; x += 24) {
    if (!free([x, y]) || !reachable([x, y])) continue;
    const r = roll([x, y]);
    if (!r || traps.some((t) => Math.hypot(t.at[0] - r[0], t.at[1] - r[1]) < 30)) continue;
    // a ball balanced on a narrow top rolls off when nudged 10 sideways; a real trap holds it either way
    const l = roll(resolve([r[0] - 10, r[1] - 2]), false), rr = roll(resolve([r[0] + 10, r[1] - 2]), false);
    const held = (q) => q && Math.hypot(q[0] - r[0], q[1] - r[1]) < 40;
    if (!held(l) || !held(rr)) continue;
    const by = S.map((s) => ({ s, d: contact(r, s).d })).filter((o) => o.d < R + 3).map((o) => o.s.name);
    traps.push({ at: r, by: [...new Set(by)] });
  }
  return traps;
}

module.exports = { settleCheck };
