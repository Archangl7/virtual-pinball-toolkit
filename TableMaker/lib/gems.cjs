'use strict';
// A gem quest, loops and a timed skill shot (Gemstone Madness, user 2026-12-27). Each part only if the layout has it; every sub always exists.
//   "gems": { "list": [{ "name": "EMERALD", "switch": "EmeraldGem", "lamp": "L_GemEmerald", "model": "GemEmerald", "event": 140,
//                        "clear": "LeftTargets" }      won when this switch comes (a cleared target bank)
//                       { ..., "multiball": true }],   won when multiball starts
//             "score": 25000, "rest": 1.3,             rest: how bright the won gem's crystal stays
//             "all": { "name": "HEART OF THE CAVERN", "score": 250000, "lamp": "L_HeartCrystal" } }
//      The others are won by lifts and trips (lib/lifts.cjs), whose award is the gem's switch. Kept for each player, all game.
//   "loops": { "sides": ["LeftOrbit", "RightOrbit"], "ms": 4000, "score": 5000 }
//      Up one side and down the other raises the bonus multiplier. A plunged ball only comes down, so it never counts.
//   "skill": { "lane": "ShooterLane", "pass_ms": 2000, "fall_ms": 400, "land_ms": 1024, "window_ms": 160, "score": 10000 }
//      A cart crosses the display every pass_ms while a ball waits on the plunger; the lane switch is a rollover with lane: true. The launched ball
//      passing the switch drops the gem, which lands fall_ms later: within window_ms of land_ms it is in the cart. One try a ball.
//      How hard the plunger is pulled doesn't matter. The art must keep the same times (DOF/config/gemcavern2/make-gif.py).
const CART = { pass_ms: 2000, fall_ms: 400, land_ms: 1024, window_ms: 160, score: 10000 };

// how far a gem is: `expr` counts the hits so far of player p, `of` is how many win it (the arrows here, the score screen in lib/pup.cjs)
function gemSteps(L, g) {
  const c = (L.lifts || []).findIndex((f) => f.crash && f.crash.award === g.switch), t = (L.trips || []).findIndex((x) => x.award === g.switch), bank = g.clear && L.drop_banks.find((b) => b.name === g.clear);
  return { c, t, bank, of: c >= 0 ? L.lifts[c].crash.hits || 3 : t >= 0 ? L.trips[t].hits || 3 : bank ? bank.count : g.multiball ? L.lock.balls : 1,
    expr: c >= 0 ? `CLng(0 & tmCrashP(p, ${c}))` : t >= 0 ? `CLng(0 & tmTripP(p, ${t}))` : bank ? (bank.names || Array.from({ length: bank.count }, (_, k) => `${bank.name}_${k + 1}`)).map((n) => `Abs(${n}.IsDropped)`).join(' + ') : g.multiball ? 'CLng(0 & tmLocked(p))' : '0' };
}

function gemsScript(L) {
  const G = L.gems, list = (G && G.list) || [], n = Math.max(list.length - 1, 0), S = L.skill && { ...CART, ...L.skill }, Q = L.loops;
  const { x: sx, y: sy } = (L.shooter && L.shooter.release) || { x: 0, y: 0 };
  const all = (G && G.all) || {}, out = [], add = (...l) => out.push(...l), q = (s) => `"${s}"`;
  // things to show or send a little later, so one show doesn't cover the one before it
  add("' ---- gems, loops and the cart skill shot (lib/gems.cjs) ----",
    'Dim tmLateT(7), tmLateE(7), tmLateX(7), tmGemWonAt: tmGemWonAt = -9999',
    'Sub TMLater(ByVal ms, ByVal ev, ByVal text)', '    Dim i', '    If ms <= 0 Then', '        If text <> "" Then TMBigEvent text', '        If ev > 0 Then CabEvent ev, DOFPulse', '        Exit Sub', '    End If',
    '    For i = 0 To 7', '        If tmLateT(i) = 0 Then tmLateT(i) = GameTime + ms: tmLateE(i) = ev: tmLateX(i) = text: Exit Sub', '    Next', 'End Sub',
    'Sub TMLateTick()', '    Dim i', '    For i = 0 To 7', '        If tmLateT(i) > 0 And GameTime >= tmLateT(i) Then', '            tmLateT(i) = 0', '            If Not gameOver And Not tmTilted Then TMLater 0, tmLateE(i), tmLateX(i)', '        End If', '    Next', 'End Sub',
    "' a message right after a gem waits its turn", `Sub TMSay(ByVal text): TMLater TMIf2(GameTime - tmGemWonAt < 100, 1900, 0), 0, text: End Sub`);
  add(`Dim tmGemDone(4, ${n}), tmGemAllDone(4)`,
    'Sub TMGemNewGame()', '    Dim p, i', `    For p = 0 To 4: tmGemAllDone(p) = False: For i = 0 To ${n}: tmGemDone(p, i) = False: Next: Next`, 'End Sub',
    'Function TMGemCount()', '    Dim i: TMGemCount = 0', ...(list.length ? [`    For i = 0 To ${n}`, '        If CBool(tmGemDone(TMPlayerIdx(), i)) Then TMGemCount = TMGemCount + 1', '    Next'] : []), 'End Function',
    'Function TMGemAll(): TMGemAll = CBool(tmGemAllDone(TMPlayerIdx())): End Function');
  const model = (g) => g.model && (L.models || []).find((m) => m.name === g.model);
  add("' how bright a cave crystal rests: a won gem stays lit", 'Function TMGemRest(ByVal m, ByVal base)', '    TMGemRest = base', '    Select Case m',
    ...list.filter(model).map((g) => `        Case ${q(g.model)}: If CBool(tmGemDone(TMPlayerIdx(), ${list.indexOf(g)})) Then TMGemRest = ${G.rest ?? 1.3}`), '    End Select', 'End Function');
  add('Sub TMGemLamps()', '    Dim p: p = TMPlayerIdx()', ...list.flatMap((g, i) => [...(g.lamp ? [`    ${g.lamp}.State = TMIf2(CBool(tmGemDone(p, ${i})), 1, 0)`] : []),
    ...(model(g) ? [`    ${g.model}.BlendDisableLighting = TMGemRest(${q(g.model)}, ${model(g).disable_lighting ?? 0})`] : [])]),
  ...(all.lamp ? [`    If Not tmMBActive Then ${all.lamp}.State = TMIf2(TMGemAll(), 1, 0)`] : []), 'End Sub');
  // a gem's own progress light: off, on after the first hit, blinking when one more wins it, on with the gem once won. Between games: its attract show
  const steps = list.map((g, i) => ({ g, i, h: g.step && gemSteps(L, g), a: ((L.inserts || []).find((q) => g.step && [q.name, `L_${q.name}`].includes(g.step)) || {}).attract || ['10', 250] })).filter((q) => q.g.step);
  add(...(steps.length ? ['Dim tmArrowShow: tmArrowShow = True'] : []), "Sub TMGemArrows()   ' from the 50 ms TMMBTimer", ...(steps.length ? ['    Dim p, k: p = TMPlayerIdx()',
    '    If gameOver And Not tmTest Then', '        If tmArrowShow Then Exit Sub', '        tmArrowShow = True', ...steps.map(({ g, a }) => `        TMArrowSet ${g.step}, 2, ${q(a[0])}, ${a[1]}`), '        Exit Sub', '    End If', '    tmArrowShow = False',
    ...steps.flatMap(({ g, i, h }) => [`    k = ${h.expr}: k = TMIf2(k < 1, 0, TMIf2(k < ${h.of - 1}, 1, 2)): If CBool(tmGemDone(p, ${i})) Then k = 1`, `    If ${g.step}.State <> k Or ${g.step}.BlinkInterval <> 220 Then TMArrowSet ${g.step}, k, "10", 220`])] : []), 'End Sub',
  ...(steps.length ? ['Sub TMArrowSet(ByVal l, ByVal st, ByVal pat, ByVal ms)', '    l.State = 0: l.BlinkPattern = pat: l.BlinkInterval = ms: l.State = st', 'End Sub'] : []));
  add('Sub TMGemNewBall()', '    Dim i: For i = 0 To 7: tmLateT(i) = 0: Next', '    TMGemLamps', ...(Q ? ['    tmLoopFrom = ""'] : []), ...(S ? ['    tmCartOn = True: tmCartT0 = 0: tmCartRes = ""'] : []), 'End Sub');
  add("' from TMSwitch: a cleared bank wins its gem; a gem's own switch marks it", 'Sub TMGemSwitch(ByVal n)', ...list.flatMap((g, i) => [
    ...(g.clear ? [`    If n = ${q(g.clear)} And Not CBool(tmGemDone(TMPlayerIdx(), ${i})) Then TMSwitch ${q(g.switch)}, ${G.score ?? 25000}`] : []),
    `    If n = ${q(g.switch)} Then TMGemWin ${i}, ${q(g.name)}, ${g.event || 0}, 0`]), 'End Sub',
  'Sub TMGemWin(ByVal i, ByVal nm, ByVal ev, ByVal wait)', '    Dim p: p = TMPlayerIdx()', '    If CBool(tmGemDone(p, i)) Then Exit Sub',
  '    tmGemDone(p, i) = True: tmGemWonAt = GameTime: FlashAll', '    TMLater wait, ev, nm & " WON"', '    TMGemLamps',
  ...(list.length ? [`    If TMGemCount() = ${list.length} Then`, '        tmGemAllDone(p) = True: tmHits("AllGems") = TMHitCount("AllGems") + 1',
    `        TMPoints ${all.score ?? 250000}: TMLater wait + 2700, EvAward, ${q(`${all.name || 'ALL GEMS'} ${(all.score ?? 250000).toLocaleString('en-US')}`)}`, '        TMGemLamps', '    End If'] : []), 'End Sub');
  const mb = list.findIndex((g) => g.multiball);
  add("' multiball has started: its gem, after the multiball show", 'Sub TMGemMultiball()', ...(mb < 0 ? [] : [`    If CBool(tmGemDone(TMPlayerIdx(), ${mb})) Then Exit Sub`, `    TMGemWin ${mb}, ${q(list[mb].name)}, ${list[mb].event || 0}, 2900`, `    TMSwitch ${q(list[mb].switch)}, ${G.score ?? 25000}`]), 'End Sub');
  add('Sub TMPoints(ByVal pts)', '    If (gameOver And Not tmTest) Or tmTilted Then Exit Sub', '    tmScore = tmScore + pts: CabScore tmScore: TMCheckReplay: TMDisplayUpdate', 'End Sub');
  // loops
  add('Dim tmLoopFrom, tmLoopT, tmLoopWay: tmLoopFrom = "": tmLoopWay = ""', 'Sub TMLoopHit(ByVal n, ByVal vy)');
  if (Q) add('    If vy < 0 Then tmLoopFrom = n: tmLoopT = GameTime: Exit Sub', `    If tmLoopFrom <> "" And tmLoopFrom <> n And GameTime - tmLoopT < ${Q.ms ?? 4000} And Not ((gameOver And Not tmTest) Or tmTilted) Then`,
    '        If tmMult < MaxMult Then tmMult = tmMult + 1: TMRulesMultLamps', '        tmHits("LoopComplete") = TMHitCount("LoopComplete") + 1',
    `        CabEvent TMIf2(tmLoopFrom = "${Q.sides[1]}", EvLoopBack, EvLoop), DOFPulse: tmLoopWay = tmLoopFrom: TMAward "LOOP COMPLETE " & tmMult & "X", ${Q.score ?? 5000}`, '    End If', '    tmLoopFrom = ""');
  add('End Sub');
  // the cart
  add('Dim tmCartOn, tmCartT0, tmInLane, tmCartAim, tmCartRes, tmCartRel: tmCartRel = 0: tmCartOn = False: tmCartT0 = 0: tmInLane = False: tmCartAim = -1: tmCartRes = ""');
  if (S) add("' a ball waiting on the plunger, pulled back or not: it follows the plunger, so a switch under its resting place would let go too early",
    'Function TMCartWaits()', '    Dim b: TMCartWaits = False', '    For Each b In GetBalls', `        If Abs(b.X - ${sx}) < 30 And b.Y > ${sy - 30} And b.VelY > -3 Then TMCartWaits = True`, '    Next', 'End Function',
    "' the lane switch, a little up the lane: the launched ball passes it going up", `Sub ${S.lane}_Hit()`, '    Dim d',
    '    If Not tmCartOn Or tmCartT0 = 0 Or gameOver Or tmTilted Then Exit Sub', '    If ActiveBall.VelY > -6 Then Exit Sub   \' only a launch counts, not a ball rolling down to the plunger or bouncing on it',
    `    d = GameTime - tmCartT0 + ${S.fall_ms} - ${S.land_ms}: tmCartOn = False: tmCartRel = GameTime: tmHits("CartDrop") = TMHitCount("CartDrop") + 1`,
    `    If Abs(d) <= ${S.window_ms} Then`, `        tmCartRes = "right": tmHits("SkillShot") = TMHitCount("SkillShot") + 1: CabEvent EvSkillRight, DOFPulse: CabEvent EvSkillShot, DOFPulse: TMAward "JUST RIGHT! SKILL SHOT", ${S.score}`,
    '    ElseIf d < 0 Then', '        tmCartRes = "soon": CabEvent EvSkillSoon, DOFPulse: TMEvent "TOO SOON"', '    Else', '        tmCartRes = "late": CabEvent EvSkillLate, DOFPulse: TMEvent "TOO LATE"', '    End If', 'End Sub');
  add("' the 50 ms TMMBTimer: late shows, and the cart starts another pass", 'Sub TMGemTick()', '    TMLateTick: TMGemArrows',
    ...(S ? ['    tmInLane = False: If tmCartOn Then tmInLane = TMCartWaits()', `    If tmCartOn And tmInLane And Not gameOver And (tmCartT0 = 0 Or GameTime - tmCartT0 >= ${S.pass_ms}) Then tmCartT0 = GameTime: CabEvent EvSkillCart, DOFPulse`] : []), '    PupTick   \' the same cart on the PuP score screen (lib/pup.cjs)', 'End Sub',
    "' the computer lets go of the plunger near the right moment, off by up to 320 ms either way: about half land (user 2026-12-28)", 'Function TMCartGo()', '    TMCartGo = True',
    ...(S ? ['    If Not tmCartOn Or tmCartT0 = 0 Then Exit Function', `    If tmCartAim < 0 Then tmCartAim = ${S.land_ms - S.fall_ms - 40} + Rnd * 640 - 320`,
      '    TMCartGo = (GameTime - tmCartT0 >= tmCartAim And GameTime - tmCartT0 < tmCartAim + 80)', '    If TMCartGo Then tmCartAim = -1'] : []), 'End Function', '');
  return out;
}

// what the lifts and trips say after a hit that isn't the last: "DIAMOND: ONE MORE!"
const more = (left) => ['', 'ONE MORE!', 'TWO MORE', 'THREE MORE', 'FOUR MORE'][left] || `${left} MORE`;

module.exports = { gemsScript, gemSteps, more, CART };
