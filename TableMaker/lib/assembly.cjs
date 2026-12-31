'use strict';
// "flipper_assembly" macro: the lower playfield (flippers, slingshots, inlane/outlane guides, drain funnel, drain)
// from a few numbers. Shapes follow the standard modern layout of the VPW example table (ref/Basic Example Table
// VPW 1.7.1.vpx: pivots 277/595 at y 1789, bats 116.4, side wall 25): each slingshot sits just above and outside its
// flipper, with a guide down its outer side that splits the inlane from the outlane.
//   x: each side maps the reference's [side wall .. pivot] (25 .. 277) onto its own wall .. pivot, so both sides fit
//      their own wall (the right one is usually the shooter lane);
//   y: everything moves with the flippers, except the funnel's bottom edge (bottom_y) and drain corner (drain_y − 35).
// Any component the layout already lists under the same name wins (the macro only fills in what is missing).
// Playtest 1 of alt01 (2026-12-17) replaced the earlier Exercise 1 shapes: slings sat high above gray inlane guides,
// and the flipper tips were only one ball apart.
const REF = { wall: 25, pivotX: 277, pivotY: 1789 };
// Slingshot (VPW LeftSlingshot + RubberBandWall002 as one wall); kick edge 1 runs from the top corner down the inner face.
const SLING = [[161, 1454], [176, 1455], [246, 1648], [235, 1660], [168, 1614], [160, 1599]];
const SLING_KICK = 1;
// Inlane/outlane guide (VPW MetalWall003): a post at the top, straight down, then curving in to the flipper pivot.
const GUIDE = [[89, 1456], [94, 1446], [99, 1457], [99, 1606], [103, 1629], [111, 1644], [128, 1658], [266, 1753], [268, 1759],
  [258, 1765], [251, 1773], [248, 1789], [236, 1788], [89, 1687]];
// Drain funnel: from the side wall under the outlane, under the flipper, to the drain opening.
const FUNNEL_TOP = [[25, 1743], [319, 1938]];

function expand(L) {
  const a = { center_x: 436, flipper_y: 1789, pivot_offset: 159, length: 116, left_wall_x: 25, right_wall_x: 842, bottom_y: 2134, drain_y: 2081, drain_radius: 54, drain_opening: 76, ...L.flipper_assembly };
  const dy = a.flipper_y - REF.pivotY;
  const r = (v) => Math.round(v);
  const side = (s) => {
    const sign = s === 'left' ? 1 : -1;
    const wall = s === 'left' ? a.left_wall_x : a.right_wall_x;
    const pivot = a.center_x - sign * a.pivot_offset;
    const mapX = (x) => wall + ((x - REF.wall) * (pivot - wall)) / (REF.pivotX - REF.wall);
    const map = ([x, y]) => [r(mapX(x)), r(y + dy)];
    const inner = a.center_x - sign * (a.drain_opening / 2);
    const P = s === 'left' ? 'Left' : 'Right';
    return {
      flipper: { name: `${P}Flipper`, side: s, x: r(pivot), y: a.flipper_y, length: a.length },
      guide: { name: `${P}InlaneWall`, points: GUIDE.map(map), ...(a.guide_material ? { material: a.guide_material, keep_material: true } : {}) },
      sling: { name: `${P}SlingShot`, points: SLING.map(map), kick_edge: SLING_KICK },
      funnel: { name: `${P}DrainGuide`, points: [...FUNNEL_TOP.map(map), [r(inner), a.drain_y - 35], [r(inner), a.bottom_y], [wall, a.bottom_y]], ...(a.funnel_visible === false ? { visible: false } : {}) }, // hidden when a mesh stands in for it
    };
  };
  const add = (kind, c) => { if (!L[kind].some((x) => x.name === c.name)) L[kind].push(c); };
  for (const s of ['left', 'right']) {
    const p = side(s);
    add('flippers', p.flipper);
    add('walls', p.guide);
    add('slingshots', p.sling);
    add('walls', p.funnel);
  }
  if (!L.drain) L.drain = { x: a.center_x, y: a.drain_y, radius: a.drain_radius };
}

module.exports = { expand };
