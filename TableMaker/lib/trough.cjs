'use strict';
// Physical trough (2026-12-18), from the VPW Example Table 1.7 (ZDRN: "best practice is to never destroy balls"):
// the balls are created once in trough kickers and never destroyed; the drain kicks a ball up into the trough, each
// kicker that empties pulls the next ball up (UpdateTroughTimer, 300 ms), and the first kicker releases a ball sideways
// into the shooter lane. Strengths start from ex56/ex60, where the same pattern ran under a hollow drain guide.
// Generalised: the trough runs in a straight channel from the drain to a point beside the ball's place in the shooter
// lane (the release kicker), under the apron. The right drain guide (flipper assembly) becomes a thin wall so the
// channel fits under it, and the shooter divider gets a gap where the trough kicks a ball into the lane.
// Needs: a drain, shooter.release and a wall named ShooterDivider. On with "trough": true (or an object of the settings below).
const DEF = { balls: 3, spacing: 62, step_strength: 8, drain_strength: 22, release_strength: 10, gap: 34 };

function troughOn(L) {
  // opt-in until the lane hand-off is proven (2026-12-18: a released ball came to rest off the plunger tip)
  return !!L.trough && !!L.drain && !!(L.shooter && L.shooter.release) && L.walls.some((w) => w.name === 'ShooterDivider');
}

const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// VPX outlines are counter-clockwise on screen (y down), i.e. negative shoelace area in these coordinates
const ccw = (P) => (area(P) < 0 ? P : [...P].reverse());
const r1 = (v) => Math.round(v * 10) / 10;

// keep the part of polygon P on one side of the line y = yc (Sutherland-Hodgman, one edge)
function clipY(P, yc, keepAbove) {
  const inside = (p) => (keepAbove ? p[1] <= yc : p[1] >= yc);
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) { const t = (yc - a[1]) / (b[1] - a[1]); out.push([r1(a[0] + t * (b[0] - a[0])), yc]); }
  }
  return out;
}

// a wall along segment a-b, thickness t, on the side n (unit normal)
function strip(a, b, n, t) {
  return ccw([[a[0], a[1]], [b[0], b[1]], [b[0] + n[0] * t, b[1] + n[1] * t], [a[0] + n[0] * t, a[1] + n[1] * t]].map((p) => p.map(r1)));
}

function expand(L) {
  if (!troughOn(L)) return;
  const T = { ...DEF, ...(typeof L.trough === 'object' ? L.trough : {}) };
  const div = L.walls.find((w) => w.name === 'ShooterDivider');
  const R = L.shooter.release, D = L.drain;
  const divX = Math.min(...div.points.map((p) => p[0]));
  const K1 = [divX - 27, R.y];
  const v = [K1[0] - D.x, K1[1] - D.y], len = Math.hypot(v[0], v[1]), u = [v[0] / len, v[1] / len];
  const kickers = [];
  for (let i = 0; i < T.balls; i++) kickers.push({ name: `TroughK${i + 1}`, x: r1(K1[0] - u[0] * T.spacing * i), y: r1(K1[1] - u[1] * T.spacing * i) });
  // VPX kick angle: 0 = up, 90 = right
  const angle = Math.round((Math.atan2(u[0], -u[1]) * 180) / Math.PI);
  // channel: walls 29 units each side of the line, from the drain to past the release kicker; the side nearer the
  // playfield starts outside the drain hole so balls still fall in from above
  const n = [-u[1], u[0]]; // normal (points down-right of a line going up-right)
  const up = n[1] < 0 ? n : [-n[0], -n[1]], down = [-up[0], -up[1]];
  const endHigh = [K1[0] + u[0] * 30, K1[1] + u[1] * 30], endLow = [K1[0] - u[0] * 10, K1[1] - u[1] * 10]; // high: up to the divider; low: clear of the lane gap
  const startLow = [D.x + u[0] * 40, D.y + u[1] * 40], startHigh = [D.x + u[0] * ((D.radius ?? 54) + 8), D.y + u[1] * ((D.radius ?? 54) + 8)];
  const off = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
  const H0 = off(startHigh, up, 29).map(r1); // where the drain guide now ends: a ball rolling off it drops into the drain
  L.walls.push({ name: 'TroughWallHigh', points: strip(off(startHigh, up, 29), off(endHigh, up, 29), up, 10), height: 50, visible: false, material: 'Metal' });
  L.walls.push({ name: 'TroughWallLow', points: strip(off(startLow, down, 29), off(endLow, down, 29), down, 10), height: 50, visible: false, material: 'Metal' });
  // the right drain guide (a solid block) becomes its top edges only, thickened 12 units upward (not into the channel), so the channel runs beneath it
  const g = L.walls.find((w) => w.name === 'RightDrainGuide');
  if (g) {
    const top = [...g.points.filter((p) => p[1] < H0[1] - 20).sort((a, b) => b[0] - a[0]), H0]; // right to left along the top
    if (top.length >= 2) g.points = ccw([...top, ...[...top].reverse().map((p) => [p[0], p[1] - 12])]);
  }
  // divider gap at the release height
  const lower = ccw(clipY(div.points, R.y + T.gap, false)), upper = ccw(clipY(div.points, R.y - T.gap, true));
  div.points = upper;
  L.walls.push({ ...div, name: 'ShooterDividerLow', points: lower });
  // a trough ball enters the lane from the side and can rest anywhere across it: a ball-wide plunger tip (a real tip
  // is about ball-wide; the stock VPX plunger is 25) reaches it there
  L.shooter.plunger = { ...L.shooter.plunger, vpx: { width: 48, ...((L.shooter.plunger || {}).vpx || {}) } };
  L.trough_built = { ...T, kickers, angle, len: r1(len), u };
}

function troughItems(L, template) {
  const T = L.trough_built;
  if (!T) return [];
  const out = T.kickers.map((k) => ['Kicker', { ...template('Kicker.BallRelease.json'), name: k.name, center: { x: k.x, y: k.y }, radius: 25, kicker_type: 'invisible', is_enabled: true }]);
  out.push(['Timer', { ...template('Timer.json'), name: 'UpdateTroughTimer', center: { x: 40, y: 200 }, is_timer_enabled: false, timer_interval: 300 }]);
  return out;
}

function troughScript(L) {
  const T = L.trough_built;
  if (!T) return { module: "Const TMTroughOn = False\nFunction TMLiveBalls(): TMLiveBalls = GetBalls: End Function\nSub TroughInit(): End Sub\nSub TroughRelease(): End Sub\nSub TroughDrainKick(): End Sub\nDim troughServePending", on: false };
  const K = T.kickers, last = K[K.length - 1];
  const lines = [
    "' ---- TableMaker module: trough (VPW Example Table 1.7, ZDRN; lib/trough.cjs) ----",
    `' ${K.length} balls, created once and never destroyed. Channel at ${T.angle} degrees from the drain to TroughK1 beside the`,
    "' shooter lane; TroughK1 kicks a ball into the lane. Strengths from ex56/ex60 (step 8, drain 22, release 10-12).",
    'Const TMTroughOn = True',
    `Dim gBOT, troughServePending: troughServePending = False`,
    'Sub TroughInit()',
    "    BallRelease.Enabled = False ' the old serve kicker sits where trough balls rest in the lane",
    ...K.map((k, i) => `    Dim b${i + 1}: Set b${i + 1} = ${k.name}.CreateSizedBallWithMass(BallSize / 2, BallMass)`),
    `    gBOT = Array(${K.map((k, i) => `b${i + 1}`).join(', ')})`,
    'End Sub',
    ...K.flatMap((k) => [`Sub ${k.name}_Hit(): UpdateTrough: End Sub`, `Sub ${k.name}_UnHit(): UpdateTrough: End Sub`]),
    'Sub UpdateTrough()', '    UpdateTroughTimer.Interval = 300', '    UpdateTroughTimer.Enabled = True', 'End Sub',
    'Sub UpdateTroughTimer_Timer()', '    UpdateTroughTimer.Enabled = False',
    ...K.slice(1).map((k, i) => `    If ${K[i].name}.BallCntOver = 0 Then ${k.name}.Kick ${T.angle}, ${T.step_strength}`),
    '    If troughServePending And TroughK1.BallCntOver > 0 Then troughServePending = False: TroughRelease',
    'End Sub',
    `Sub TroughRelease(): TroughK1.Kick 90, ${T.release_strength}: RandomSoundBallRelease TroughK1: End Sub`,
    `Sub TroughDrainKick(): Drain.Kick ${T.angle}, ${T.drain_strength}: End Sub`,
    "' a ball in the drain, the channel or a trough kicker is not in play",
    'Function TMInTrough(b)',
    `    Dim dx, dy, t: dx = b.X - ${L.drain.x}: dy = b.Y - ${L.drain.y}`,
    `    t = dx * ${r1(T.u[0] * 1000) / 1000} + dy * ${r1(T.u[1] * 1000) / 1000}`,
    `    TMInTrough = (t > -60 And t < ${r1(T.len + 40)} And Abs(dx * ${r1(-T.u[1] * 1000) / 1000} + dy * ${r1(T.u[0] * 1000) / 1000}) < 45)`,
    'End Function',
    'Function TMLiveBalls()',
    '    Dim bs, b, n, out(): bs = GetBalls: n = 0',
    '    ReDim out(UBound(bs))',
    '    For Each b In bs',
    '        If Not TMInTrough(b) Then Set out(n) = b: n = n + 1',
    '    Next',
    '    If n = 0 Then', '        TMLiveBalls = Array()', '    Else', '        ReDim Preserve out(n - 1): TMLiveBalls = out', '    End If',
    'End Function',
  ];
  void last;
  return { module: lines.join('\n'), on: true };
}

module.exports = { troughOn, expand, troughItems, troughScript, clipY };
