'use strict';
// Wireforms: a ball path built the way modern VPX tables do it (technique studied, read-only, from the VPW Twilight
// Zone; no geometry or code copied). The ball rides HIDDEN flat VPX ramps that only collide; the wires the player sees
// are a separate, NON-colliding mesh swept along the same centreline. The generator owns the curve: it smooths the
// control points itself, gives every drag point its own height (z; VPX adds it to the ramp's height) and writes the
// ramps as dense straight-segment polylines, so VPX does not re-smooth them and sections join exactly.
//
// Layout entry (see LAYOUT_FORMAT.md, "wireforms"):
//   { name, path: [[x, y, z], ...]   z = height of the ball path's floor at that point (0 = playfield)
//     width 56, wall_height 50, step 15, section_max 420, rails, rail_radius 3, tie_every 90, tie_radius 2,
//     material "Metal", friction 0.15, elasticity 0.3, fed_by "plunger" (optional), test {...} (optional) }
// Expands to ramps <name>_C1.._Cn (collision) and a primitive <name>_Wires (visual).

const DEFAULTS = {
  // wall_height: the hidden walls on a stretch that passes under another part of the path (keeps room above it);
  // wall_height_max: everywhere else, tall enough to hold a fast ball in a bend (alt04: a full plunge at speed 52
  // jumped 50-high walls on the first bend).
  // section_max: joins are only made where the path comes back near itself; a join on a fast stretch can throw the
  // ball (alt04 run 20261218-001223: a full plunge left the track just past a join in the straight climb at speed 52).
  width: 56, wall_height: 50, wall_height_max: 80, step: 15, section_max: 1000,
  // rails as [lateral offset, height above the floor] of each wire's centre: two the ball rolls on, two at its sides
  rails: [[-12, 0], [12, 0], [-31, 28], [31, 28]], rail_radius: 3, tie_every: 90, tie_radius: 2, hoop_segments: 12, sides: 6,
  material: 'Metal', friction: 0.15, elasticity: 0.3,
  // A wireform that starts at table level (floor z <= 5) flares from entry_width (default width + 24) to width over
  // entry_length, so a ball that is off-centre funnels in instead of meeting the ends of the walls (user, alt04).
  entry_width: null, entry_length: 90,
  // At an end at table level the rails bend down into the table over `recess` units: no blunt wire ends stick up.
  recess: 60,
  // Lid: a hidden, colliding ceiling lid_height above the floor over bends (turn radius under lid_bend_radius, plus
  // lid_extend either side), never under another stretch of the path. A fast ball that leaves the floor in a bend
  // hits it and drops back (alt04: a full plunge at speed 52 jumped the walls of the first bend). lid: false turns it off.
  lid: true, lid_height: 62, lid_bend_radius: 300, lid_extend: 60,
  // Each end of a lid rises lid_lead extra over lid_lead_length, so a ball already flying high is guided down rather
  // than stopped by the lid's edge (alt04 run 20261218-002928: a full plunge hit the front edge and rolled back).
  lid_lead: 70, lid_lead_length: 120,
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Centripetal Catmull-Rom point between p1 and p2 (2D); centripetal does not loop or overshoot on uneven spacing.
function crPoint(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t;
  const lerp = (a, b, ta, tb) => [0, 1].map((i) => ((tb - u) * a[i] + (u - ta) * b[i]) / (tb - ta));
  const A1 = lerp(p0, p1, t0, t1), A2 = lerp(p1, p2, t1, t2), A3 = lerp(p2, p3, t2, t3);
  return lerp(lerp(A1, A2, t0, t2), lerp(A2, A3, t1, t3), t1, t2);
}

// Monotone cubic (Fritsch-Carlson) through (xs, ys): smooth heights that never overshoot the given ones.
function monotone(xs, ys) {
  const n = xs.length, dx = [], dl = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { dx.push(xs[i + 1] - xs[i]); dl.push((ys[i + 1] - ys[i]) / dx[i]); }
  m[0] = dl[0]; m[n - 1] = dl[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = dl[i - 1] * dl[i] <= 0 ? 0 : (dl[i - 1] + dl[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (dl[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / dl[i], b = m[i + 1] / dl[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * dl[i]; m[i + 1] = t * b * dl[i]; }
  }
  return (x) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = dx[i], t = Math.min(1, Math.max(0, (x - xs[i]) / h)), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// The centreline: [{x, y, z, s}] every `step` units of plan length.
function centreline(path, step) {
  const P = path.map((p) => [p[0], p[1]]);
  const ext = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P.at(-1)[0] - P.at(-2)[0], 2 * P.at(-1)[1] - P.at(-2)[1]]];
  const fine = [], ctrlS = [0];
  for (let i = 0; i < P.length - 1; i++) {
    for (let k = 0; k < 60; k++) fine.push(crPoint(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], k / 60));
    if (i < P.length - 2) ctrlS.push(null); // filled below
  }
  fine.push(P.at(-1));
  const s = [0];
  for (let i = 1; i < fine.length; i++) s.push(s[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  for (let i = 1; i < P.length; i++) ctrlS[i] = s[i * 60];
  // A point whose z is null (or missing) takes its height from its neighbours, evenly by length: give the heights that
  // matter (entry, top, crossings, exit) and the slope between them is spread out.
  const zs = path.map((p) => (p[2] === null || p[2] === undefined ? null : p[2]));
  if (zs[0] === null) zs[0] = 0;
  if (zs.at(-1) === null) zs[zs.length - 1] = [...zs].reverse().find((z) => z !== null);
  for (let i = 1; i < zs.length - 1; i++) if (zs[i] === null) {
    const a = zs.slice(0, i).map((z, k) => [z, k]).filter(([z]) => z !== null).at(-1)[1];
    const b = i + 1 + zs.slice(i + 1).findIndex((z) => z !== null);
    zs[i] = zs[a] + ((zs[b] - zs[a]) * (ctrlS[i] - ctrlS[a])) / (ctrlS[b] - ctrlS[a]);
  }
  const zAt = monotone(ctrlS, zs);
  const L = s.at(-1), n = Math.max(2, Math.round(L / step)), out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const want = (L * k) / n;
    while (j < fine.length - 2 && s[j + 1] < want) j++;
    const f = (want - s[j]) / ((s[j + 1] - s[j]) || 1);
    out.push({ x: fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f, y: fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f, z: zAt(want), s: want });
  }
  return out;
}

// Cut the centreline into sections: a section ends before it would pass near itself (so no single ramp overlaps
// itself in plan) or when it reaches section_max. Neighbouring sections share their joining point.
function sections(pts, c) {
  const gapN = Math.ceil((3 * c.width) / c.step), out = [];
  let start = 0;
  for (let i = 1; i < pts.length; i++) {
    if (c.flare && start === 0 && pts[i].s >= c.entry_length && i >= 2) { out.push([0, i]); start = i; continue; }
    let near = false;
    for (let j = start; j <= i - gapN && !near; j++) near = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < c.width + 10;
    if ((near && i - 1 - start >= 2) || pts[i].s - pts[start].s > c.section_max) { const end = near ? i - 1 : i; out.push([start, end]); start = end; }
  }
  if (pts.length - 1 - start >= 1) out.push([start, pts.length - 1]);
  return out.map(([a, b]) => pts.slice(a, b + 1));
}

// A tube of radius r along 3D points (one ring per point), appended to mesh {v, n, f}.
function tube(mesh, line, r, sides, up) {
  const base = mesh.v.length;
  for (let i = 0; i < line.length; i++) {
    const t = norm(sub(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]));
    const ref = up ? up[i] : Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const b1 = norm(cross(t, ref)), b2 = cross(b1, t);
    for (let k = 0; k < sides; k++) {
      const a = (2 * Math.PI * k) / sides, n = add(mul(b1, Math.cos(a)), mul(b2, Math.sin(a)));
      mesh.v.push(add(line[i], mul(n, r))); mesh.n.push(n);
    }
  }
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < sides; k++) {
    const a = base + i * sides + k, b = base + i * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
    mesh.f.push([a, c, b], [b, c, d]);
  }
}

function wireMesh(pts, c) {
  const P = pts.map((p) => [p.x, p.y, p.z]);
  const frame = P.map((p, i) => {
    const t = norm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]));
    const side = norm([-t[1], t[0], 0]);            // horizontal, to the left of travel
    return { side, up: norm(cross(t, side)) };      // up: perpendicular to travel, mostly +z
  });
  const L = pts.at(-1).s;
  const flare = (i) => (c.flare ? 1 + (c.entry_width / c.width - 1) * Math.max(0, 1 - pts[i].s / c.entry_length) : 1);
  const sink = (i, h) => {
    const k = Math.max(c.startLow ? Math.max(0, 1 - pts[i].s / c.recess) : 0, c.endLow ? Math.max(0, 1 - (L - pts[i].s) / c.recess) : 0);
    return -(h + c.rail_radius + 8) * k * k; // down into the table at a low end
  };
  const at = (i, [a, h]) => add(add(add(P[i], mul(frame[i].side, a * flare(i))), mul(frame[i].up, h)), [0, 0, sink(i, h)]);
  const mesh = { v: [], n: [], f: [] };
  for (const rail of c.rails) tube(mesh, P.map((_, i) => at(i, rail)), c.rail_radius, c.sides, frame.map((f) => f.up));
  // ties: round hoops every tie_every units, an arc around the ball's centre (0, 25 above the floor) from the outermost
  // rail on one side, under the rails the ball rolls on, to the outermost rail on the other side
  const BALL_R = 25, ctr = [0, BALL_R];
  const dist = (r) => Math.hypot(r[0] - ctr[0], r[1] - ctr[1]);
  const outer = [...c.rails].sort((a, b) => a[0] - b[0]);
  const lowest = Math.min(...c.rails.map((r) => r[1]));
  const R = Math.max(dist(outer[0]), dist(outer.at(-1)), ...c.rails.filter((r) => r[1] === lowest).map((r) => dist(r) + c.rail_radius + c.tie_radius * 0.5));
  // angles measured from straight down (0) towards the right (+); the arc runs from the left outer rail to the right one
  const ang = (r) => Math.atan2(r[0] - ctr[0], -(r[1] - ctr[1]));
  const aL = ang(outer[0]), aR = ang(outer.at(-1)), n = c.hoop_segments;
  const hoop = Array.from({ length: n + 1 }, (_, k) => { const t = aL + ((aR - aL) * k) / n; return [ctr[0] + R * Math.sin(t), ctr[1] - R * Math.cos(t)]; });
  for (let d = c.tie_every / 2; d < pts.at(-1).s; d += c.tie_every) {
    const i = pts.findIndex((p) => p.s >= d);
    tube(mesh, hoop.map((r) => at(i, r)), c.tie_radius, c.sides);
  }
  return mesh;
}

// OBJ text in vpxtool's convention (z is stored negated; faces are 1-based v/vt/vn).
function toObj(name, mesh) {
  const r = (x) => +x.toFixed(4);
  const L = ['# VPXTOOL table OBJ file', '# TableMaker wireform', `# numVerts: ${mesh.v.length} numFaces: ${mesh.f.length}`, `o ${name}`];
  for (const v of mesh.v) L.push(`v ${r(v[0])} ${r(v[1])} ${r(-v[2])}`);
  // texture coordinates when the mesh has them (a baked Blender model: mesh.t), else none
  for (let i = 0; i < mesh.v.length; i++) L.push(mesh.t ? `vt ${r(mesh.t[i][0])} ${r(mesh.t[i][1])}` : 'vt 0 0');
  for (const n of mesh.n) L.push(`vn ${r(n[0])} ${r(n[1])} ${r(-n[2])}`);
  for (const f of mesh.f) L.push('f ' + [f[0], f[2], f[1]].map((i) => `${i + 1}/${i + 1}/${i + 1}`).join(' '));
  return L.join('\n') + '\n';
}

// [type, item] pairs for one wireform. rampT and primT are the Ramp and Primitive templates.
function wireformItems(spec, rampT, primT) {
  const c = { ...DEFAULTS, ...spec };
  const pts = centreline(c.path, c.step);
  c.startLow = pts[0].z <= 5; c.endLow = pts.at(-1).z <= 5;
  c.flare = c.startLow; c.entry_width = c.entry_width ?? c.width + 24;
  const secs = sections(pts, c);
  const p0 = rampT.drag_points[0];
  const r4 = (x) => Math.round(x * 1000) / 1000;
  // each section's walls: as tall as wall_height_max allows, but 15 under anything that passes over it
  const wallFor = (sp) => {
    let allowed = c.wall_height_max;
    for (const p of sp) for (const q of pts) {
      if (Math.abs(p.s - q.s) < 2 * c.width || q.z <= p.z || Math.hypot(p.x - q.x, p.y - q.y) >= c.width) continue;
      allowed = Math.min(allowed, q.z - p.z - 18); // 15 clearance + 3 for sampling
    }
    return Math.max(c.wall_height, Math.floor(allowed));
  };
  const ramps = secs.map((sp, k) => ['Ramp', {
    ...rampT, name: `${c.name}_C${k + 1}`, ramp_type: 'flat', height_bottom: 0, height_top: 0, width_bottom: k === 0 && c.flare ? c.entry_width : c.width, width_top: c.width,
    material: c.material, image: '', left_wall_height: wallFor(sp), right_wall_height: wallFor(sp), left_wall_height_visible: 0, right_wall_height_visible: 0,
    is_visible: false, is_collidable: true, hit_event: false, friction: c.friction, elasticity: c.elasticity, overwrite_physics: true, physics_material: '', is_reflection_enabled: false,
    drag_points: sp.map((p) => ({ ...p0, x: r4(p.x), y: r4(p.y), z: r4(p.z), smooth: false })),
  }]);
  const mesh = wireMesh(pts, c);
  const prim = ['Primitive', {
    ...primT, name: `${c.name}_Wires`, position: { x: 0, y: 0, z: 0 }, size: { x: 1, y: 1, z: 1 }, rot_and_tra: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    material: c.material, image: '', is_visible: true, is_collidable: false, is_toy: true, use_3d_mesh: true, static_rendering: true,
    backfaces_enabled: true, hit_event: false, mesh_file_name: `${c.name}_Wires`, __obj: toObj(`${c.name}_Wires`, mesh),
  }];
  const lid = c.lid ? lidItem(pts, c, primT) : null;
  return [...ramps, prim, ...(lid ? [lid] : [])];
}

// Which samples get a lid, as runs of consecutive indices.
function lidRuns(pts, c) {
  const n = pts.length, want = new Array(n).fill(false);
  for (let i = 3; i < n - 3; i++) {
    const a = pts[i - 3], b = pts[i], d = pts[i + 3];
    const cross = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
    const rad = (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(d.x - b.x, d.y - b.y) * Math.hypot(d.x - a.x, d.y - a.y)) / (2 * Math.abs(cross) || 1e-9);
    if (rad < c.lid_bend_radius) for (let j = 0; j < n; j++) if (Math.abs(pts[j].s - b.s) <= c.lid_extend) want[j] = true;
  }
  // A plunger-fed wireform takes the ball at full speed: lid the climb too, from just past the entrance up to the
  // first lidded bend (alt04 run 20261218-011447: a full plunge took off on the straight climb before the bend's lid).
  if (c.fed_by === 'plunger') {
    const firstBend = want.indexOf(true);
    if (firstBend > 0) for (let j = 0; j < firstBend; j++) if (pts[j].s >= c.entry_length + 30) want[j] = true;
  }
  // never where another stretch passes over the lid with less than a ball (50) + 15 of room above it
  for (let i = 0; i < n; i++) if (want[i]) for (const q of pts) {
    if (Math.abs(q.s - pts[i].s) < 2 * c.width || Math.hypot(q.x - pts[i].x, q.y - pts[i].y) >= c.width) continue;
    if (q.z > pts[i].z && q.z - pts[i].z < c.lid_height + 65) { want[i] = false; break; }
  }
  const runs = [];
  for (let i = 0; i < n; i++) if (want[i]) { if (runs.length && runs.at(-1).at(-1) === i - 1) runs.at(-1).push(i); else runs.push([i]); }
  return runs.filter((run) => run.length >= 3);
}

function lidItem(pts, c, primT) {
  const runs = lidRuns(pts, c);
  if (!runs.length) return null;
  const mesh = { v: [], n: [], f: [] }, half = c.width / 2;
  for (const run of runs) {
    const base = mesh.v.length, s0 = pts[run[0]].s, s1 = pts[run.at(-1)].s;
    const lead = (sv) => c.lid_lead * Math.max(0, 1 - Math.min(sv - s0, s1 - sv) / c.lid_lead_length) ** 2;
    for (const i of run) {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const side = [-(b.y - a.y) / L, (b.x - a.x) / L], p = pts[i], z = p.z + c.lid_height + lead(p.s);
      for (const k of [1, -1]) { mesh.v.push([p.x + side[0] * half * k, p.y + side[1] * half * k, z]); mesh.n.push([0, 0, -1]); }
    }
    for (let j = 0; j < run.length - 1; j++) {
      const a = base + 2 * j, b = a + 1, cc = a + 2, d = a + 3;
      mesh.f.push([a, cc, b], [b, cc, d], [a, b, cc], [b, d, cc]); // both windings: it stops the ball from either side
    }
  }
  return ['Primitive', {
    ...primT, name: `${c.name}_Lid`, position: { x: 0, y: 0, z: 0 }, size: { x: 1, y: 1, z: 1 }, rot_and_tra: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    material: c.material, image: '', is_visible: false, is_collidable: true, is_toy: false, use_3d_mesh: true, static_rendering: false,
    backfaces_enabled: false, hit_event: false, elasticity: 0.2, friction: 0.1, collision_reduction_factor: 0, overwrite_physics: true,
    mesh_file_name: `${c.name}_Lid`, __obj: toObj(`${c.name}_Lid`, mesh),
  }];
}

// Checkpoints for the ball-travel test: n points evenly along the path (the last one at the exit), as "x,y,z;...".
function checkpoints(spec, n = 10) {
  const c = { ...DEFAULTS, ...spec };
  const pts = centreline(c.path, c.step);
  const out = [];
  for (let k = 1; k <= n; k++) { const p = pts[Math.round(((pts.length - 1) * k) / n)]; out.push(`${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`); }
  return { cps: out.join(';'), pts };
}

module.exports = { DEFAULTS, centreline, sections, wireformItems, checkpoints, toObj, lidRuns };
