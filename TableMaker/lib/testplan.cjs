'use strict';
// Generates a table's regression plan from its expanded layout. Everything table-specific is derived from the layout
// (geometry) or read from its "tests" block; the harness itself (harness/harness.vbs) is shared.
const fs = require('node:fs');
const path = require('node:path');
const G = require('./geometry.cjs');

const BALL_R = 25;
const r1 = (v) => Math.round(v * 10) / 10;

// Kick-edge approach for a slingshot, from the item as written (after winding normalisation).
function slingShot(item) {
  const pts = item.drag_points.map((p) => [p.x, p.y]);
  const i = item.drag_points.findIndex((p) => p.is_slingshot);
  const a = pts[i], b = pts[(i + 1) % pts.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let n = [-(b[1] - a[1]), b[0] - a[0]]; const len = Math.hypot(...n); n = [n[0] / len, n[1] / len];
  const c = G.centroid(pts);
  if ((m[0] - c[0]) * n[0] + (m[1] - c[1]) * n[1] < 0) n = [-n[0], -n[1]];
  const d = BALL_R + 45;
  return [m[0] + n[0] * d, m[1] + n[1] * d, -n[0] * 12, -n[1] * 12];
}

function plan(L, items, opts = {}) {
  const steps = [];
  const q = (s) => `"${s}"`;
  const tests = L.tests || {};
  // Launch outcomes: plunges of several strengths, each followed until it drains. Gameplay-level: a plunge must leave
  // the lane (full pull) and must not drain before any flipper could reach the ball.
  // Plunger power in percent of a full pull (default 100, 75, 50: the user's rule is never below 50%); full first, so
  // the harness learns where full is. A layout may still give pull times in ms (tests.launch.pulls).
  // Cabinet chain (VPX -> B2S -> DOF): every standard event and part event fired in turn, each logged with the clock
  // time; tools/dof-chain.py matches them with DOF's ArtNet output. Software integration only, not hardware.
  // TM_NO_CABINET=1 (test-table.ps1 -NoCabinet, layout and physics runs; user 2026-12-20): B2S and DOF stay on and
  // B2S and FlexDMD are still checked, but the 3 s-an-event walk (about 3 minutes) is left out
  if (require('./cabinet.cjs').cabinetOn(L) && process.env.TM_NO_CABINET === '1') steps.push('Array("cabquick")');
  else if (require('./cabinet.cjs').cabinetOn(L)) steps.push(`Array("cabinet", Array(${[...require('./cabinet.cjs').EVENTS.map((e) => e.code), ...require('./cabinet.cjs').parts(L).map((p) => p.part)].join(', ')}))`);
  const launch = { repeats: 3, ...(tests.launch || {}) };
  if (launch.pulls) for (const ms of launch.pulls) steps.push(`Array("launch", ${ms}, ${launch.repeats}, "ms")`);
  else for (const p of [...(launch.power || [100, 75, 50])].sort((a, b) => b - a)) steps.push(`Array("launch", ${p}, ${launch.repeats}, "pct")`);
  // Wireforms: a ball placed at the entrance at each test speed must ride every checkpoint to the exit.
  // test.then: a switch the ball must also hit after the exit (a wire that ends in the air above an inlane),
  // and it must then come out at the bottom of that lane, not hop its guide into the outlane.
  // Array("ride", name, x, y, floorZ, vx, vy, speed, ms, checkpoints, must, then, table centre x)
  for (const w of L.wireforms || []) {
    const t = { speeds: [30], probe_speeds: [], ms: 10000, ...(w.test || {}) };
    const { cps, pts } = require('./wireform.cjs').checkpoints(w);
    const a = pts[1], b = pts[3], d = Math.hypot(b.x - a.x, b.y - a.y);
    for (const [v, must] of [...t.probe_speeds.map((v) => [v, 0]), ...t.speeds.map((v) => [v, 1])])
      steps.push(`Array("ride", ${q(w.name)}, ${r1(a.x)}, ${r1(a.y)}, ${r1(a.z)}, ${r1(((b.x - a.x) / d) * v)}, ${r1(((b.y - a.y) / d) * v)}, ${v}, ${t.ms}, ${q(cps)}, ${must}, ${q(t.then || '')}, ${L.table.mirror_x ?? 426})`);
  }
  const override = (c) => c.test && [c.test.from[0], c.test.from[1], c.test.velocity[0], c.test.velocity[1]];
  for (const f of L.flippers) {
    const item = items.find(([, it]) => it.name === f.name)[1];
    const d = G.flipperDirection(item.start_angle), len = item.flipper_radius_max * 0.6;
    const p = f.test?.from || [item.center.x + d[0] * len, item.center.y + d[1] * len - 45];
    steps.push(`Array("flip", ${q(f.name)}, ${r1(p[0])}, ${r1(p[1])})`);
  }
  // shot map (tests.shot_map): the ball is dropped at points along each bat and flipped at once, and rolled down from
  // the inlane on the flipper's side and flipped after each delay; the trace reports what each real flipper shot
  // reaches, its heading off the bat and where it crosses y 1400 ... 400 (SHOT lines, information only).
  // Either a list of switch names, or { switches, feed_ms: [from, to, step] (default 250, 850, 100), bat: true,
  // drop: [drop targets knocked down before each shot, e.g. a barrier in front of a ramp] }. paths[].drop does the same.
  // The ball crosses the bat in about 100 ms, so use 20-25 ms steps to find the lines of fire (gemcavern2).
  const sm = Array.isArray(tests.shot_map) ? { switches: tests.shot_map } : tests.shot_map;
  // shot_map.call: statements run before every shot (e.g. 'TMLiftSet 0, True': sweep with a lifting ramp raised, so shots under it
  // reach its crash target; QA player two, 2026-12-23)
  // drop targets stand again before every shot: one knocked down earlier would hide every later hit on it (found 2026-12-23)
  const pre = () => { { const up = L.targets.filter((t) => t.drop && !(sm.drop || []).includes(t.name)); if (up.length) steps.push(`Array("call", "${up.map((t) => `${t.name}.IsDropped = False`).join(': ')}")`); } for (const n of sm.drop || []) steps.push(`Array("drop", ${q(n)})`); for (const st of [].concat(sm.call || [])) steps.push(`Array("call", "${st.replace(/"/g, '""')}")`); };
  // shot_map.aim: { along: [from, to, step], speeds }: the computer player flips a ball rolling down each bat at each place along it (AIM lines,
  // tools/aimbook.cjs). A speed "lane" rolls the ball in from the inlane; a number starts it on the bat, 6 from the pivot, at that speed.
  if (sm && sm.aim) for (const sp of sm.aim.speeds || ['lane']) for (const f of L.flippers) {
    const item = items.find(([, it]) => it.name === f.name)[1];
    const d = G.flipperDirection(item.start_angle), n = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
    const lane = L.rollovers.find((o) => /inlane/i.test(o.name) && Math.sign(o.x - L.table.mirror_x) === Math.sign(item.center.x - L.table.mirror_x));
    const st = sp === 'lane' ? [lane.x, lane.y - 20, 0, 4] : [item.center.x + d[0] * 6 + n[0] * 48, item.center.y + d[1] * 6 + n[1] * 48, d[0] * sp, d[1] * sp];
    for (let al = sm.aim.along[0]; al <= sm.aim.along[1]; al += sm.aim.along[2]) { pre(); steps.push(`Array("roll", ${q(f.name)}, ${r1(st[0])}, ${r1(st[1])}, ${r1(al)}, ${q(sm.switches.join(' '))}, ${r1(st[2])}, ${r1(st[3])})`); }
  }
  // shot_map.fly: { balls: [[bat, x, y, vx, vy], ...], delays: [0, 40, -1] }: falling balls taken from real games, each answered in every way (FLY lines)
  if (sm && sm.fly) for (const b of sm.fly.balls) for (const d of sm.fly.delays) steps.push(`Array("fly", ${[...b, d].join(', ')})`);
  if (sm && !sm.aim && !sm.fly) for (const f of L.flippers) {
    const item = items.find(([, it]) => it.name === f.name)[1];
    const d = G.flipperDirection(item.start_angle);
    const sw = q(sm.switches.join(' '));
    if (sm.bat !== false) for (const k of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      pre();
      const len = item.flipper_radius_max * k;
      steps.push(`Array("shot", ${q(f.name)}, ${r1(item.center.x + d[0] * len)}, ${r1(item.center.y + d[1] * len - 30)}, 90, ${sw}, 0, 0)`);
    }
    const lane = L.rollovers.find((r) => /inlane/i.test(r.name) && Math.sign(r.x - L.table.mirror_x) === Math.sign(item.center.x - L.table.mirror_x));
    const [a, b, st] = sm.feed_ms || [250, 850, 100];
    if (lane) for (let ms = a; ms <= b; ms += st) { pre(); steps.push(`Array("shot", ${q(f.name)}, ${r1(lane.x)}, ${r1(lane.y - 20)}, ${ms}, ${sw}, 0, 4)`); }
  }
  // shot_map.feeds: [{ flipper, from: [x, y], velocity: [vx, vy], ms: [from, to, step] }] a ball sent from anywhere (down an orbit,
  // out of a ramp) and flipped after each delay: can the player shoot it straight back? (QA player two, 2026-12-23)
  if (sm) for (const fd of sm.feeds || []) for (let ms = fd.ms[0]; ms <= fd.ms[1]; ms += fd.ms[2]) {
    pre();
    steps.push(`Array("shot", ${q(fd.flipper)}, ${fd.from.map(r1).join(', ')}, ${ms}, ${q(sm.switches.join(' '))}, ${fd.velocity.map(r1).join(', ')})`);
  }
  const hit = (name, s, ms = 800) => steps.push(`Array("hit", ${q(name)}, ${s.map(r1).join(', ')}, ${ms})`);
  for (const c of L.slingshots) hit(c.name, override(c) || slingShot(items.find(([, it]) => it.name === c.name)[1]), c.test?.ms);
  for (const c of L.bumpers) hit(c.name, override(c) || [c.x, c.y + (c.radius ?? 45) + BALL_R + 40, 0, -12], c.test?.ms);
  for (const c of L.targets) {
    // A drop target may already be down (a ball fired at its neighbour can roll on into it): raise it first.
    if (c.drop) steps.push(`Array("raise", ${q(c.name)})`);
    // test.call: statements first (e.g. raise a lifting ramp so the ball can reach a crash target under it)
    for (const st of [].concat(c.test?.call || [])) steps.push(`Array("call", "${st.replace(/"/g, '""')}")`);
    // a back row (drop_banks[].behind: the front bank's name) is only reachable once the target in front of it is down
    const bank = c.drop && (L.drop_banks || []).find((b) => b.name === c.bank);
    // (the whole front row: its targets are narrower than the ball, run 20261221-191419)
    if (bank && bank.behind) for (const f of L.targets.filter((t) => t.drop && t.bank === bank.behind)) steps.push(`Array("drop", ${q(f.name)})`);
    // The target's face is perpendicular to its width axis (cos a, sin a); approach from the playfield side: toward the
    // table's centre line for side-facing targets, from below for targets facing up or down the table.
    const a = ((c.rotation ?? 0) * Math.PI) / 180;
    let f = [-Math.sin(a), Math.cos(a)];
    const mid = (L.table.width ?? 952) / 2;
    if (Math.abs(f[0]) > 0.3 ? f[0] * (mid - c.x) < 0 : f[1] < 0) f = [-f[0], -f[1]];
    hit(c.name, override(c) || [c.x + f[0] * 90, c.y + f[1] * 90, -f[0] * 12, -f[1] * 12], c.test?.ms);
  }
  // Rollovers are shot the way play reaches them: rolling down from above (top lanes give their own test along the
  // lane). One just below an outlane gate can only be reached through the open gate, so the gate's open run checks it.
  // the switch on the outlane side of a gate (the outer side: left of a left-side gate, right of a right-side one)
  const gatedBy = (c) => (L.gates || []).find((g) => g.test && Math.abs(g.pivot[0] - c.x) < 70 && c.y > g.pivot[1] && c.y - g.pivot[1] < 200 && (c.x - g.pivot[0]) * (g.pivot[0] < (L.table.width ?? 952) / 2 ? 1 : -1) < 0);
  for (const c of L.rollovers) if (!gatedBy(c) && c.test !== false) hit(c.name, override(c) || [c.x, c.y - 90, 0, 4], c.test?.ms);
  // A drop bank is complete once each of its targets has been hit (above): the bank bonus must have fired.
  // a pen gate pops each target back up outside multiball, so its bank never completes in these single-ball tests
  for (const b of (L.drop_banks || []).filter((b) => !b.pen_gate)) steps.push(`Array("count", ${q(b.name)}, 1)`);
  for (const s of L.switch_sets || []) steps.push(`Array("count", ${q(s.name)}, 1)`);
  // Gates: a ball rolled down from c.test.from must pass the pivot into the inlane while the gate is closed, and drain
  // past it once the gate is open.
  for (const g of L.gates || []) for (const open of [0, 1]) if (g.test) steps.push(`Array("gate", ${q(g.name)}, ${g.test.from.map(r1).join(", ")}, ${g.test.velocity.map(r1).join(", ")}, ${open}, ${r1(g.pivot[0])}, ${r1(g.pivot[1])}, ${g.test.ms || 4000}, ${g.pivot[0] < (L.table.width ?? 952) / 2 ? 1 : -1}, ${q((L.rollovers.find((c) => gatedBy(c) === g) || {}).name || '')})`);
  // a path may first run statements (call: set table state, e.g. reset the cave) and knock barriers down (drop)
  for (const p of tests.paths || []) {
    for (const c of [].concat(p.call || [])) steps.push(`Array("call", "${c.replace(/"/g, '""')}")`);
    for (const n of [].concat(p.drop || [])) steps.push(`Array("drop", ${q(n)})`);
    // path.yank: ms after which the ball is moved to the drain instead of being watched
    if (p.yank) { steps.push(`Array("yank", ${p.from.map(r1).join(', ')}, ${p.velocity.map(r1).join(', ')}, ${p.yank})`); continue; }
    steps.push(`Array("path", ${q(p.name)}, ${p.from.map(r1).join(', ')}, ${p.velocity.map(r1).join(', ')}, ${p.ms || 1500}, ${q(p.expect)})`);
  }
  // multiball (lib/lock.cjs): start it, expect n balls in play, then expect it to end as they drain
  // with a pen (lock.pen_gate) the multiball balls are released behind the gate: knock it down first so they can drain
  if (L.lock && L.lock.pen_gate) for (const b of L.drop_banks.filter((b) => b.name === L.lock.pen_gate)) for (const n of b.names) steps.push(`Array("drop", ${q(n)})`);
  if (L.lock) steps.push(`Array("mb", ${L.lock.balls || 3}, 60000)`);
  const sweep = sweepShots(L, items, tests.sweep || {});
  if (sweep.length) steps.push('Array("sweep", ' + sweep.length + ')');
  // the game module (credits, start, bonus, ball save, game over): last, as it ends a game
  steps.push('Array("game")');
  // tests.games: { n, balls }: the computer player (lib/cpu.cjs) plays whole games by the table's own rules; user 2026-12-23: the standard table,
  // no test rules, at most 5 balls instead of 3 (not in a regression unless asked)
  if (tests.players) steps.push(`Array("players", ${tests.players.n}, ${tests.players.balls})`);   // a game with people and the CPU as player 2: the turns' hand-over
  if (tests.games) steps.push(`Array("games", ${tests.games.n}, ${tests.games.balls})`);
  // tests.only: keep only these step kinds, for a quick run (["shot"] maps the shots alone; not a regression)
  if (tests.only) { const keep = steps.filter((x) => tests.only.some((k) => x.startsWith(`Array("${k}"`))); return { steps: keep, sweep: tests.only.includes('sweep') ? sweep : [] }; }
  return { steps, sweep };
}

// Free sweep: shots from open playfield points (away from every wall, post and switch), seeded and reproducible.
function sweepShots(L, items, cfg) {
  const count = cfg.shots ?? 16;
  if (!count) return [];
  const polys = items.filter(([t, it]) => t === 'Wall' && !(it.height_bottom >= 52)).map(([, it]) => it.drag_points.map((p) => [p.x, p.y]));
  // ramp footprints: a ball placed under a ramp starts somewhere play can never put it (Gem Cavern 2 run
  // 20261220-005834: a shot from under the blue ramp, floor ~30, crept along under it for 10 s and was counted trapped)
  const ramps = items.filter(([t]) => t === 'Ramp').map(([, it]) => ({ pts: it.drag_points.map((p) => [p.x, p.y]), hw: Math.max(it.width_top ?? 0, it.width_bottom ?? 0) / 2 }));
  const underRamp = ([x, y]) => ramps.some(({ pts, hw }) => pts.slice(1).some((b, k) => G.distToSegment([x, y], pts[k], b) < hw + BALL_R));
  const round = [];
  for (const c of L.bumpers) round.push([c.x, c.y, (c.radius ?? 45) + 40]);
  for (const c of L.targets) round.push([c.x, c.y, 75]);
  for (const c of L.rollovers) round.push([c.x, c.y, 40]);
  const flipY = Math.min(...L.flippers.map((f) => f.y));
  const laneX = laneLeftX(L);
  const [x0, x1] = cfg.x || [60, laneX - 40], [y0, y1] = cfg.y || [250, flipY - 250];
  const free = [];
  for (let y = y0; y <= y1; y += 40) for (let x = x0; x <= x1; x += 40) {
    if (polys.some((p) => G.distToPolygon([x, y], p) < BALL_R + 12)) continue;
    if (round.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r)) continue;
    if (underRamp([x, y])) continue;
    free.push([x, y]);
  }
  const rand = G.rng(cfg.seed ?? 1);
  const out = [];
  for (let i = 0; i < count && free.length; i++) {
    const [x, y] = free[Math.floor(rand() * free.length)];
    const speed = 10 + rand() * 12, ang = ((rand() * 140 - 70) * Math.PI) / 180;
    out.push([x, y, r1(speed * Math.sin(ang)), r1(-speed * Math.cos(ang))]);
  }
  return out;
}

const laneLeftX = (L) => L.shooter.lane_left_x ?? L.shooter.release.x - 100;

// TM_BALL_DIAG=1 (test copy only): VPW's FlipperPolarity logs every ball it takes and drops, and a ball it can no longer read is a FAIL
// with the last events, instead of "Runtime error" in RemoveBall (regression 20261223-181943 stopped there, cause then unknown).
function ballDiag(script) {
  let s = script.replace(/\r\n/g, '\n');
  const put = (re, to) => { if (!re.test(s)) throw new Error('TM_BALL_DIAG: FlipperPolarity code not found: ' + re); s = s.replace(re, to); };
  put(/(\tPublic Sub AddBall\(aBall\)\n\t\tDim x\n)/, '$1\t\tTMDiag Name & " takes", aBall\n');
  put(/\tPrivate Sub RemoveBall\(aBall\)\n[\s\S]*?\n\tEnd Sub\n/, `\tPrivate Sub RemoveBall(aBall)
		Dim x, ia, ib
		TMDiag Name & " drops", aBall
		On Error Resume Next
		ia = -1: ia = aBall.ID
		If Err.Number <> 0 Then TMDiagFail Name & ": the ball leaving can't be read, error " & Hex(Err.Number): Err.Clear
		For x = 0 To UBound(balls)
			If TypeName(balls(x)) = "IBall" Then
				ib = -2: ib = Balls(x).ID
				If Err.Number <> 0 Then
					TMDiagFail Name & ": the ball held in slot " & x & " can't be read, error " & Hex(Err.Number): Err.Clear
					balls(x) = Empty: Balldata(x).Reset
				ElseIf ia = ib Then
					balls(x) = Empty: Balldata(x).Reset
				End If
			End If
		Next
		On Error GoTo 0
	End Sub
`.replace(/\$/g, '$$$$'));
  return s + `
Dim tmDiagLog(19), tmDiagN: tmDiagN = 0
Sub TMDiag(ByVal what, b)
    Dim t: t = GameTime & " " & what & " "
    On Error Resume Next
    t = t & "id " & b.ID & " (" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ") v " & Round(b.VelX, 1) & "," & Round(b.VelY, 1)
    If Err.Number <> 0 Then t = t & " unreadable": Err.Clear
    On Error GoTo 0
    tmDiagLog(tmDiagN Mod 20) = t & " [" & tmSub & " step " & tmStep & "]": tmDiagN = tmDiagN + 1
End Sub
Sub TMDiagFail(ByVal why)
    Check False, "flipper script lost a ball | " & why & " at " & GameTime: TMDiagDump
End Sub
Sub TMDiagDump()
    Dim k
    For k = 0 To 19: If tmDiagLog((tmDiagN + k) Mod 20) <> "" Then QA "  DIAG " & tmDiagLog((tmDiagN + k) Mod 20)
    Next
End Sub
`;
}

// The test script: the table script with its test hook switched on, the shared harness, and the generated plan.
function testScript(L, items, tableScript, tracePath) {
  if (!tableScript.includes("' TM:TEST-HOOK")) throw new Error('table script has no TM:TEST-HOOK line');
  const { steps, sweep } = plan(L, items);
  const harness = fs.readFileSync(path.join(__dirname, '..', 'harness', 'harness.vbs'), 'utf8').replace(/\r\n/g, '\n');
  const planVbs = [
    "' ---- generated test plan (from the layout) ----",
    `Const TM_TRACE = "${tracePath}"`,
    'Dim tmFlippers',
    'Sub TMPlanInit()',
    `    tmFlippers = Array(${L.flippers.map((f) => f.name).join(', ')})`,
    `    tmRelX = ${L.shooter.release.x}: tmRelY = ${L.shooter.release.y}: tmLaneX = ${laneLeftX(L)}: tmLowY = ${Math.min(...L.flippers.map((f) => f.y)) - 350}`,
    `    tmDrainX = ${L.drain.x}: tmDrainY = ${L.drain.y}: tmDrainR = ${L.drain.radius ?? 54}`,
    `    tmWidth = ${L.table.width ?? 952}: tmHeight = ${L.table.height}: tmTableName = "${L.table.name}"`,
    // the plunger-fed wireform, if any: launches report how far along it each ball got
    ((w) => `    tmWFName = "${w ? w.name : ''}": tmWFCps = "${w ? require('./wireform.cjs').checkpoints(w).cps : ''}"`)((L.wireforms || []).find((w) => w.fed_by === 'plunger')),
    '    tmPlan = Array( _',
    steps.map((s) => '        ' + s).join(', _\n') + ')',
    '    tmSweep = Array( _',
    (sweep.length ? sweep.map((s) => `        Array(${s.join(', ')})`).join(', _\n') : '        Array(0, 0, 0, 0)') + ')',
    'End Sub',
  ].join('\n');
  if (process.env.TM_BALL_DIAG === '1') tableScript = ballDiag(tableScript);
  return tableScript.replace("' TM:TEST-HOOK", 'TMTestStart') + harness + '\n' + planVbs + '\n';
}

module.exports = { plan, testScript, sweepShots };
