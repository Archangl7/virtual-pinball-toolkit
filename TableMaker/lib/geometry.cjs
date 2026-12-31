'use strict';
// Geometry helpers for TableMaker layouts. VPX coordinates: x to the right, y down the table (toward the player),
// 1 VP unit ~ 0.53 mm; a standard ball is 50 units across.

// Shoelace sum as the Exercise01 builder computed it. VPX walls are stored with a non-positive sum;
// a polygon with a positive sum is reversed (and its kick edge renumbered) before it is written.
function windingSum(points) {
  return points.reduce((s, [x, y], i) => { const [nx, ny] = points[(i + 1) % points.length]; return s + x * ny - y * nx; }, 0);
}

// Returns { points, kickEdge } in VPX winding. Edge i joins point i and point i+1.
function normalizeWinding(points, kickEdge = -1) {
  if (windingSum(points) <= 0) return { points: points.map((p) => [...p]), kickEdge };
  const n = points.length;
  return { points: points.slice().reverse(), kickEdge: kickEdge >= 0 ? (2 * n - 2 - kickEdge) % n : -1 };
}

// Mirror a polygon about the vertical line x = mx (reversed so the winding stays the same) and renumber the kick edge.
function mirrorPolygon(points, mx, kickEdge = -1) {
  const n = points.length;
  return { points: points.map(([x, y]) => [2 * mx - x, y]).reverse(), kickEdge: kickEdge >= 0 ? n - 2 - kickEdge : -1 };
}

function circlePolygon(cx, cy, r, sides = 12) {
  const pts = [];
  for (let i = 0; i < sides; i++) { const a = (2 * Math.PI * i) / sides; pts.push([round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a))]); }
  return pts;
}

function centroid(points) {
  const n = points.length; return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
}

function pointInPolygon([x, y], points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distToPolygon(p, points) {
  let d = Infinity;
  for (let i = 0; i < points.length; i++) d = Math.min(d, distToSegment(p, points[i], points[(i + 1) % points.length]));
  return pointInPolygon(p, points) ? -d : d;
}

// VPX flipper angle (degrees): 0 points up the table, positive turns clockwise. Returns the unit vector along the bat.
function flipperDirection(angleDeg) {
  const a = (angleDeg * Math.PI) / 180; return [Math.sin(a), -Math.cos(a)];
}

function round(v, d = 3) { const f = 10 ** d; return Math.round(v * f) / f; }

// Small deterministic random generator (mulberry32) so generated tests are reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

module.exports = { windingSum, normalizeWinding, mirrorPolygon, circlePolygon, centroid, pointInPolygon, distToSegment, distToPolygon, flipperDirection, round, rng };
