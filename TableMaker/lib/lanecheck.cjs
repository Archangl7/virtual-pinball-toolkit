'use strict';
// Can the launched ball get out of the shooter lane? Floods the space a ball's centre can reach from its release point,
// around everything solid. No way out to the playfield, and no ramp or kicker in the lane to carry it: LANE.
// Found on the Table Builder's first blank table (2026-12-30): its divider, from alt04, ran up to the top rail because
// alt04's ball leaves on a wireform, which the blank table doesn't have.
const G = require('./geometry.cjs');
const { solids } = require('./geocheck.cjs');
const R = 25, STEP = 8;

function laneCheck(items, { width, height, release }) {
  const S = solids(items).filter((s) => s.kind !== 'drop').map((s) => {
    const x = s.poly.map((p) => p[0]), y = s.poly.map((p) => p[1]);
    return { poly: s.poly, box: [Math.min(...x) - R, Math.min(...y) - R, Math.max(...x) + R, Math.max(...y) + R] };
  });
  // half a unit of slack, so that a lane exactly as wide as the ball counts as open here (geocheck reports tight gaps)
  const free = (p) => S.every((s) => p[0] < s.box[0] || p[0] > s.box[2] || p[1] < s.box[1] || p[1] > s.box[3] || (!G.pointInPolygon(p, s.poly) && G.distToPolygon(p, s.poly) >= R - 0.5));
  const seen = new Set([`${release.x},${release.y}`]), todo = [[release.x, release.y]];
  let top = todo[0];
  const near = (x, y) => seen.has(`${release.x + Math.round((x - release.x) / STEP) * STEP},${release.y + Math.round((y - release.y) / STEP) * STEP}`);
  while (todo.length) {
    const p = todo.pop();
    if (p[1] < top[1]) top = p;
    if (p[0] < release.x - 150) return []; // out on the playfield
    for (const [dx, dy] of [[0, -STEP], [-STEP, 0], [STEP, 0], [0, STEP]]) {
      const q = [p[0] + dx, p[1] + dy], k = `${q[0]},${q[1]}`;
      if (q[0] < 0 || q[0] > width || q[1] < 0 || q[1] > height || seen.has(k) || !free(q)) continue;
      seen.add(k); todo.push(q);
    }
  }
  for (const [type, it] of items) {
    if (type === 'Kicker' && !['Drain', 'BallRelease'].includes(it.name) && near(it.center.x, it.center.y)) return [];
    if (type === 'Ramp' && it.is_collidable !== false && it.drag_points.some((d) => near(d.x, d.y) && (d.z || 0) + it.height_bottom < 10)) return [];
  }
  return [`LANE the launched ball can't get out of the shooter lane; it is closed at (${Math.round(top[0])},${Math.round(top[1])}). Leave a gap of 56 or more at the top of the lane.`];
}
module.exports = { laneCheck };
