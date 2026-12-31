'use strict';
// Computer player ("player two", user 2026-12-23). Modelled on FirePower (Vs A.I.) (ref/, 2026): the computer plays whole turns
// with the same flipper and plunger keys a person uses (so sounds, cabinet events and rules all fire), and the player
// setup happens before the game with the flipper buttons. FirePower flips when the ball enters a trigger over the bat; this one
// aims: a 10 ms timer compares every ball with a shot book learned from the QA sweeps (where the ball was, how fast it moved
// when a flip happened, and what that flip reached) and flips when the ball is at a spot whose shot is worth taking.
// If no good shot comes up, it flips at the last moment near the tip to keep the ball in play.
//
// Layout:
//   "cpu": { "book": { "LeftFlipper": [[x, y, vx, vy, "Switch Switch"], ...], "RightFlipper": [...] },   tools/shotbook.cjs
//            "values": { "AmberTop": 5, ... }   what each switch is worth to the computer (outlanes negative)
//            "skill": 1 }                       0 easy, 1 normal, 2 hard (timing error and how close a match must be)
// Player 2 is a person until chosen otherwise (user 2026-12-28): a second credit and Start during ball 1 add player 2; while the ball waits on
// the plunger the left flipper button switches CPU / person, the launch settles it, and the next game starts fresh. On the computer's turn the person's flipper and plunger keys do nothing.
// Aiming off the roll (cpu.aim, tools/aimbook.cjs): a ball rolling down a lowered bat is shot by how far along the bat it is when the bat
// flips, so the book holds, per rolling speed, how often each place on the bat reached each switch:
//   "aim": { "LeftFlipper": [[speed, along, { "LeftTargets_1": 0.7, "RightOutlane": 0.1 }], ...], ... }
// Each tick the computer looks at the places still ahead of the ball, works out chance x worth now (a dropped target is worth nothing),
// and flips when the best one is reached. Practice (harness step "roll") runs this same code with the place given.
// FirePower's way (hold the ball on a raised bat, then drop and flip) fails here: inlane balls hop off the raised tip (traced 2026-12-23).
// Hooks (always defined): TMCPUTurn() (core.vbs keys, game.vbs display), TMCPUSetupKey (core.vbs), TMCPUGameStart (game.vbs).
const G = require('./geometry.cjs');

const DEFAULT_VALUES = {
  AmberTop: 6, CaveScoop: 6, BlueTop: 6, AmberMade: 5, BlueMade: 5, LeftOrbit: 4, RightOrbit: 4,
  LeftTargets: 3, RightTargets: 3, SmashGate: 3, CaveGate: 3, CrashLeft: 4, CrashCentre: 4, PopHeart: 2,
  LeftSpinner: 2, RightSpinner: 2, LeftInlane: 0, RightInlane: 0, LeftOutlane: -10, RightOutlane: -10, Drain: -10,   // Drain: straight back down between the flippers (tools/aimbook.cjs)
};

// a book entry's worth: the best switch it reached (drop targets count by bank: LeftTargets_3 -> LeftTargets), any outlane spoils it
function worth(hits, values) {
  const v = { ...DEFAULT_VALUES, ...values };
  let best = 0;
  for (const h of String(hits).split(/\s+/).filter(Boolean)) {
    const k = h.replace(/_\d+$/, '');
    if ((v[k] ?? 0) < 0) return v[k];
    best = Math.max(best, v[k] ?? 0);
  }
  return best;
}

// VPX refuses a table whose script has a very long line ("Line too long", 5947 characters, 2026-12-23): 60 numbers a line
function vbsArray(nums) {
  const rows = [];
  for (let k = 0; k < nums.length; k += 60) rows.push(nums.slice(k, k + 60).join(', '));
  return `Array(${rows.join(', _\n    ')})`;
}

function cpuScript(L, items) {
  const C = L.cpu;
  const out = ['Dim tmCPUTrain, tmCPUFired, tmCPUFiredFrom: tmCPUTrain = -999   \' practice: > -900 flips a rolling ball at this place along the bat and does nothing else', 'Dim tmCPUP(4), tmCPUPress, tmCPUForce   \' tmCPUForce: the test harness\'s games step hands every turn to the computer'];
  out.push('Sub TMCPULoad()', ...(C && C.rules ? ['    TMCPUInitBits'] : []), 'End Sub');
  if (!C) {
    out.push('Function TMCPUTurn(): TMCPUTurn = False: End Function', 'Sub TMCPUSetupKey(): End Sub', 'Sub TMCPUAdded(): End Sub', 'Function TMCPUPicking(): TMCPUPicking = False: End Function', 'Function TMCPUPickText(): TMCPUPickText = "": End Function', 'Sub TMCPUGameStart(): End Sub', 'Function TMCPUProgress(): TMCPUProgress = "": End Function');
    return out;
  }
  const skill = C.skill ?? 1, jitter = [40, 15, 5][skill], R = [14, 9, 7][skill], V = [4, 3, 2.5][skill];
  const flips = items.filter(([t]) => t === 'Flipper').map(([, it]) => it);
  const sh = L.shooter?.release || { x: 892, y: 1935 };
  out.push(`' skill ${skill}: up to ${jitter} ms late, a match within ${R} units and ${V} speed`);
  out.push('Dim tmCPUUpAt(1), tmCPUDownAt(1), tmCPUFlipAt(1), tmCPUPlungeT, tmCPUPlungeAt');
  // the shot book, one flat array per flipper: x, y, vx, vy, worth (only shots worth taking: worth > 0)
  // rules (C.rules): each book row keeps a mask of the target groups it reached instead of a fixed worth, and TMCPUValues works
  // out every group's worth from the game state each tick (user 2026-12-23: player two should progress through the game)
  const vals = { ...DEFAULT_VALUES, ...C.values };
  const groups = C.rules ? [...new Set([...Object.keys(vals), ...Object.values(C.book || {}).flat().flatMap((r) => String(r[4]).split(/\s+/).filter(Boolean).map((h) => h.replace(/_\d+$/, '')))])].filter((g) => /^[A-Za-z]\w*$/.test(g) && (vals[g] ?? 1) !== 0 && (vals[g] ?? 0) >= 0).slice(0, 30) : [];
  const gi = Object.fromEntries(groups.map((g, k) => [g, k]));
  const mask = (hits) => { let m = 0; for (const h of String(hits).split(/\s+/).filter(Boolean)) { const g = h.replace(/_\d+$/, ''); if ((vals[g] ?? 0) < 0) return -1; if (g in gi) m |= 1 << gi[g]; } return m; };
  if (C.rules) out.push(`' rules: ${groups.length} target groups: ${groups.join(' ')}`, `Dim tmCPUVal(${groups.length - 1}), tmCPUBit(${groups.length - 1})`,
    'Sub TMCPUInitBits()', '    Dim g', `    For g = 0 To ${groups.length - 1}: tmCPUBit(g) = CLng(2 ^ g): Next`, 'End Sub');
  flips.forEach((f, i) => {
    const rows = ((C.book || {})[f.name] || []).map(([x, y, vx, vy, hits]) => [x, y, vx, vy, C.rules ? mask(hits) : worth(hits, C.values)]).filter((r) => r[4] > 0);
    const flat = rows.flat().map((n) => Math.round(n * 10) / 10);
    out.push(`' ${f.name}: ${rows.length} shots worth taking`);
    out.push(`Dim tmCPUBook${i}: tmCPUBook${i} = ${vbsArray(flat.length ? flat : [-1])}`);
  });
  // the aim book: one flat array per flipper: ms, target index, chance
  const aimSw = C.rules ? [...new Set(flips.flatMap((f) => ((C.aim || {})[f.name] || []).flatMap((r) => Object.keys(r[2]))))].filter((s) => gi[s.replace(/_\d+$/, '')] !== undefined || (vals[s] ?? 0) < 0) : [];
  const aimJ = [9, 3, 1][skill];   // units along the bat
  out.push(`Dim tmCPURollT(1), tmCPUJit(1), tmCPUAims, tmCPUMade, tmCPUAimT, tmCPUAimN, tmCPUGoalSw, tmCPUDiary, tmCPUHold, tmCPUAimAt, tmCPUAimLog`,
    `Dim tmCPUAimSw: tmCPUAimSw = Array(${aimSw.map((s) => `"${s}"`).join(', ')})`);
  flips.forEach((f, i) => {
    const flat = ((C.aim || {})[f.name] || []).flatMap(([sp, al, p]) => { const e = Object.entries(p).filter(([s]) => aimSw.includes(s)); return (e.length ? e : [[aimSw[0], 0]]).flatMap(([s, v]) => [sp, al, aimSw.indexOf(s), v]); });
    out.push(`Dim tmCPUAim${i}: tmCPUAim${i} = ${vbsArray(flat)}`);
  });
  out.push('Function TMCPUAimVal(ByVal t)', '    TMCPUAimVal = 0', '    Select Case t');
  aimSw.forEach((s, t) => { const g = gi[s.replace(/_\d+$/, '')];
    const drop = items.some(([k, it]) => k === 'HitTarget' && it.name === s && /drop/i.test(String(it.target_type)));
    if ((vals[s] ?? 0) < 0) out.push(`        Case ${t}: TMCPUAimVal = ${s === 'Drain' ? -8 : -4}   ' ${s}`);
    else out.push(`        Case ${t}: TMCPUAimVal = tmCPUVal(${g})${drop ? `: If ${s}.IsDropped Then TMCPUAimVal = 0` : ''}   ' ${s}`); });
  out.push('    End Select', 'End Function',
    "' a ball rolling at speed va, now at ax along bat i: is this the best place left to flip? (also notes the target it counts on most)",
    'Function TMCPURollNow(ByVal i, ByVal ax, ByVal va)', '    Dim a, k, sp, al, w, best, bestAt, v, tv, t, bt', '    TMCPURollNow = False: best = -99: bestAt = 999: bt = -1',
    "    ' the book's speeds are the speed 90 along the bat; a ball gains speed as it rolls there (tools/aimbook.cjs ROLL)",
    '    Dim v9: v9 = va * va + 0.07 * (90 - ax): If v9 < 0.1 Then v9 = 0.1', '    v9 = Sqr(v9)',
    '    If i = 0 Then a = tmCPUAim0 Else a = tmCPUAim1',
    "    ' the practised speed nearest to this ball's",
    '    sp = -1: For k = 0 To UBound(a) - 3 Step 4', '        If sp < 0 Or Abs(a(k) - v9) < Abs(sp - v9) Then sp = a(k)', '    Next',
    '    al = -999: w = 0: tv = 0: t = -1',
    '    For k = 0 To UBound(a) - 3 Step 4',
    '        If a(k) = sp And a(k + 1) >= ax - 2 Then',
    '            If a(k + 1) <> al Then al = a(k + 1): w = 0: tv = 0: t = -1',
    '            v = a(k + 3) * TMCPUAimVal(a(k + 2)): w = w + v',
    '            If v > tv Then tv = v: t = a(k + 2)',
    '            If w > best + 0.001 Then best = w: bestAt = al: bt = t',
    '        End If',
    '    Next',
    '    If bestAt = 999 Or bestAt <= ax + va * 0.25 Then TMCPURollNow = True: tmCPUAimT = bt',
    'End Function');
  // progress for the play test's heartbeat (harness gameswatch): how far through the rules the game has got
  { const pr = [];
    (L.lifts || []).forEach((f, i) => pr.push(`" | ${f.ramp} " & TMIf2(tmLiftUp(${i}), "up", "down") & " crash " & tmCrashN(${i}) & " ${f.crash?.award || ''} " & TMHitCount("${f.crash?.award || ''}")`));
    if (L.lock) pr.push('" | lock lit " & tmLockLit(TMPlayerIdx()) & " locked " & tmLocked(TMPlayerIdx()) & " MB " & tmMBActive');
    if (L.cave) pr.push('" | cave open " & tmCaveOpen & " mode " & tmCaveMode');
    pr.push('" | aims made " & tmCPUMade & "/" & tmCPUAims & " " & tmCPUAimLog');
    out.push('Function TMCPUProgress()', `    TMCPUProgress = ${pr.length ? pr.join(' & ') : '""'}`, 'End Function'); }
  // the way through the game, step by step: how often each step was reached since TMCPULadderClear (the completion check, qa/cpu-play.ps1).
  // Polled by the harness; the diary (what the computer tried) is kept only while the harness drives it
  { const st = [], cnt = (label, sw) => st.push([label, `TMHitCount("${sw}")`]);
    (L.lifts || []).forEach((f) => { if (f.crash?.award) cnt(f.crash.award, f.crash.award); if (f.lowered_by) cnt(`${f.ramp}Down`, f.lowered_by); });
    if (L.cave?.barrier) cnt('Barrier', L.cave.barrier);
    for (const g of L.gems?.list || []) if (!st.some(([l]) => l === g.switch)) cnt(g.switch, g.switch);
    if (L.gems) cnt('AllGems', 'AllGems'); if (L.loops) cnt('Loop', 'LoopComplete'); if (L.skill) cnt('SkillShot', 'SkillShot');
    (L.cave?.modes || []).filter((m) => m.pays).forEach((m) => cnt(m.name + 'Hit', m.name));
    const n0 = st.length, ev = L.lock ? ['LockLit', 'Lock1', 'Lock2', 'Multiball', 'Jackpot', 'SuperJackpot'] : [];
    out.push(`Dim tmLad(${n0 + ev.length}), tmLad0(${n0 + ev.length}), tmLadW(4)`,
      'Sub TMCPUNote(ByVal t)', '    If tmCPUForce Then tmCPUDiary = tmCPUDiary & t & "; "', 'End Sub',
      'Sub TMCPULadderClear()', '    Dim k', `    For k = 0 To ${n0 + ev.length}: tmLad(k) = 0: Next`, '    For k = 0 To 4: tmLadW(k) = 0: Next', ...(L.lock ? ["    tmLadW(3) = tmJackpots   ' the last multiball's count stays until the next one starts: it is not this game's"] : []),
      ...st.map(([, e], k) => `    tmLad0(${k}) = ${e}`), 'End Sub',
      'Sub TMCPULadderPoll()', '    Dim p, v: p = TMPlayerIdx()', ...st.map(([, e], k) => `    tmLad(${k}) = ${e} - tmLad0(${k})`),
      ...(L.lock ? ['    v = TMIf2(tmLockLit(p), 1, 0): If v > tmLadW(0) Then tmLad(' + n0 + ') = tmLad(' + n0 + ') + 1', '    tmLadW(0) = v',
        `    If tmLocked(p) > tmLadW(1) Then tmLad(${n0 + 1} + tmLocked(p) - 1) = tmLad(${n0 + 1} + tmLocked(p) - 1) + 1`, '    tmLadW(1) = tmLocked(p)',
        `    v = TMIf2(tmMBActive, 1, 0): If v > tmLadW(2) Then tmLad(${n0 + 3}) = tmLad(${n0 + 3}) + 1`, '    tmLadW(2) = v',
        `    If tmJackpots > tmLadW(3) Then tmLad(${n0 + 4}) = tmLad(${n0 + 4}) + 1`, '    tmLadW(3) = tmJackpots',
        `    v = TMIf2(tmSuperLit, 1, 0): If v < tmLadW(4) And tmMBActive Then tmLad(${n0 + 5}) = tmLad(${n0 + 5}) + 1`, '    tmLadW(4) = v'] : []),
      'End Sub', 'Function TMCPULadder()', `    TMCPULadder = ${[...st.map(([l]) => l), ...ev].map((l, k) => `"${k ? ' ' : ''}${l}=" & tmLad(${k})`).join(' & ')}`, 'End Function'); }
  out.push('Function TMCPUTurn()', '    If tmCPUForce Then TMCPUTurn = Not gameOver: Exit Function', '    TMCPUTurn = Not gameOver And Not tmTest And tmCPUP(CurrentPlayer)', 'End Function');
  // Person or CPU (user 2026-12-28): nothing about player 2 until a second credit and Start add one, always as a person. While the ball
  // waits on the plunger the left flipper button switches; the launch settles it. Added after player 1's launch: asked at player 2's first ball.
  out.push('Dim tmCPUAsk, tmCPUWaitSet: tmCPUAsk = 0: tmCPUWaitSet = 0   \' tmCPUWaitSet: tests say whether a ball waits (1 yes, 2 no)',
    'Function TMCPUWaits()', '    Dim b: TMCPUWaits = (tmCPUWaitSet = 1): If tmCPUWaitSet > 0 Then Exit Function', '    For Each b In GetBalls',
    `        If Abs(b.X - ${sh.x}) < 30 And b.Y > ${sh.y - 30} And b.VelY > -3 Then TMCPUWaits = True`, '    Next', 'End Function',
    'Sub TMCPUAdded()', '    tmCPUP(2) = False: tmCPUAsk = TMIf2(CurrentPlayer = 1 And Not TMCPUWaits(), 2, 1): TMDisplayUpdate', 'End Sub',
    'Function TMCPUPicking()', '    TMCPUPicking = False', '    If gameOver Or tmShootAgain Or tmCPUAsk = 0 Or PlayerCount < 2 Or BallNumber <> 1 Or CurrentPlayer <> tmCPUAsk Then Exit Function',
    '    If tmCPUP(CurrentPlayer) Then Exit Function', '    TMCPUPicking = TMCPUWaits()', 'End Function',
    'Function TMCPUPickText(): TMCPUPickText = TMIf2(tmCPUP(2), "PLAYER 2: CPU", "PLAYER 2: PERSON"): End Function',
    'Sub TMCPUSetupKey()', '    If Not TMCPUPicking() Then Exit Sub', '    tmCPUP(2) = Not tmCPUP(2): TMEventNow TMCPUPickText()', 'End Sub',
    "' the launch settles it: once the question was open and the ball has left the plunger, a ball that comes back (ball save, weak plunge) asks nothing (user 2026-12-29)",
    'Dim tmCPUAsked: tmCPUAsked = False',
    'Sub TMCPUSettle()', '    Dim b, near', '    If tmCPUAsk = 0 Then tmCPUAsked = False: Exit Sub', '    If CurrentPlayer <> tmCPUAsk Then Exit Sub',
    '    If TMCPUWaits() Then tmCPUAsked = True: Exit Sub', '    If Not tmCPUAsked Then Exit Sub', '    near = False',
    '    If tmCPUWaitSet = 0 Then', '        For Each b In GetBalls',
    `            If Abs(b.X - ${sh.x}) < 30 And b.Y > ${sh.y - 250} Then near = True`, '        Next', '    End If',
    '    If Not near Then tmCPUAsk = 0: tmCPUAsked = False: TMDisplayUpdate', 'End Sub');
  out.push('Sub TMCPUGameStart()', '    tmCPUP(2) = False: tmCPUAsk = 0', ...(C.rules ? ['    For tmCPUI = 0 To 3: tmCPUGem(tmCPUI) = False: Next'] : []), 'End Sub');
  // gems the computer itself has collected this game (a hit counter runs from table load and counts the other player's too)
  if (C.rules) { const gems = (L.lifts || []).map((f) => f.crash?.award || '');
    out.push('Dim tmCPUGem(3), tmCPUGemN(3), tmCPUI', 'Sub TMCPUGems(ByVal mine)', '    Dim n', ...gems.flatMap((g, i) => [`    n = TMHitCount("${g}"): If mine And n > tmCPUGemN(${i}) Then tmCPUGem(${i}) = True`, `    tmCPUGemN(${i}) = n`]), 'End Sub'); }
  out.push('Sub TMCPUKey(ByVal k, ByVal down)', '    tmCPUPress = True', '    If down Then {{TABLE}}_KeyDown k Else {{TABLE}}_KeyUp k', '    tmCPUPress = False', 'End Sub');
  // geometry: pivot, bat direction at rest (d), its upward normal (n), length
  out.push('Function TMCPUShouldFlip(ByVal i, b)', '    Dim px, py, dx, dy, nx, ny, ln, ax, up, k, bk, best, w', '    TMCPUShouldFlip = False', '    Select Case i');
  flips.forEach((f, i) => {
    const d = G.flipperDirection(f.start_angle), n = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
    out.push(`        Case ${i}: px = ${f.center.x}: py = ${f.center.y}: dx = ${G.round(d[0], 4)}: dy = ${G.round(d[1], 4)}: nx = ${G.round(n[0], 4)}: ny = ${G.round(n[1], 4)}: ln = ${f.flipper_radius_max}: bk = tmCPUBook${i}`);
  });
  out.push('    End Select',
    '    ax = (b.X - px) * dx + (b.Y - py) * dy: up = (b.X - px) * nx + (b.Y - py) * ny',
    '    If ax < -15 Or ax > ln + 25 Or up < -15 Or up > 140 Then Exit Function   \' not over this bat',
    `    best = 0`,
    `    For k = 0 To UBound(bk) - 4 Step 5`,
    `        If Abs(bk(k) - b.X) < ${R} And Abs(bk(k + 1) - b.Y) < ${R} And Abs(bk(k + 2) - b.VelX) < ${V} And Abs(bk(k + 3) - b.VelY) < ${V} Then`,
    ...(C.rules ? ['            w = TMCPUWorth(bk(k + 4)): If w > best Then best = w'] : ['            If bk(k + 4) > best Then best = bk(k + 4)']),
    '        End If',
    '    Next',
    "    ' a shot from the book, or the last moment: near the tip, on or just over the bat, not going up",
    '    If best < 2 And Not (ax > ln * 0.62 And up < 75 And b.VelY > -1.5) Then Exit Function',
    // Bounce or flip? Learned from 71 falling balls out of real games, each answered three ways (qa/fly-practice.ps1, run 2026-12-23: always
    // flipping 18 under control and 25 lost, this rule 31 and 19). tw = speed towards the tip. A fast ball bounces unless it heads for the gap;
    // a slow one that is crossing to the other bat, or climbing its own, is let go. FirePower's bounce pass is the same idea, hand tuned.
    '    Dim tw: tw = b.VelX * dx / Abs(dx)',
    '    If b.VelY >= 8 Then',
    '        If (tw <= 3 And ax < 95) Or tw <= -4 Then tmCPUHold = GameTime + 400',
    '    Else',
    '        If (tw >= 7 And b.VelY <= 5) Or (tw <= -4 And ax < 120) Then tmCPUHold = GameTime + 400',
    '    End If',
    '    If GameTime < tmCPUHold Then TMCPUNote "bounce " & TMIf2(i = 0, "L", "R") & " (" & Round(b.X) & "," & Round(b.Y) & ") v " & Round(b.VelX) & "," & Round(b.VelY): Exit Function',
    '    TMCPUShouldFlip = True',
    'End Function');
  // is this ball rolling along lowered bat i? Then tmCPUax and tmCPUva are its place and speed along it. (Touching: its centre is 48 off the
  // bat's centre line at the pivot, 37 at the tip.)
  out.push('Dim tmCPUax, tmCPUva', 'Function TMCPURolling(ByVal i, b)', '    Dim px, py, dx, dy, nx, ny, ln, up, vn', '    TMCPURolling = False', '    Select Case i');
  flips.forEach((f, i) => {
    const d = G.flipperDirection(f.start_angle), n = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
    out.push(`        Case ${i}: px = ${f.center.x}: py = ${f.center.y}: dx = ${G.round(d[0], 4)}: dy = ${G.round(d[1], 4)}: nx = ${G.round(n[0], 4)}: ny = ${G.round(n[1], 4)}: ln = ${f.flipper_radius_max}`);
  });
  out.push('    End Select',
    '    tmCPUax = (b.X - px) * dx + (b.Y - py) * dy: up = (b.X - px) * nx + (b.Y - py) * ny',
    '    If tmCPUax < -25 Or tmCPUax > ln + 10 Or up < 20 Or up > 54 - tmCPUax * 0.1 Or b.Z > 60 Then Exit Function',
    '    tmCPUva = b.VelX * dx + b.VelY * dy: vn = b.VelX * nx + b.VelY * ny',
    '    TMCPURolling = tmCPUva > 0.3 And tmCPUva < 12 And Abs(vn) < 2.5', 'End Function');
  if (C.rules) out.push(...rulesScript(L, groups, vals));
  out.push('Dim tmCPUWas: tmCPUWas = False', 'Sub TMCPU_Timer()', '    Dim b, i, keys, still, roll, now', '    TMCPUSettle', '    keys = Array(LeftFlipperKey, RightFlipperKey)',
    "    ' the turn is over (drain, game over): let go of any flipper still held, or the next player finds it up",
    '    If Not TMCPUTurn() Then', '        tmCPUWas = False', ...(C.rules ? ['        TMCPUGems False'] : []),
    '        For i = 0 To 1', '            If tmCPUUpAt(i) > 0 Then TMCPUKey keys(i), False', '            tmCPUUpAt(i) = 0: tmCPUFlipAt(i) = 0', '        Next', '        Exit Sub', '    End If',
    // a flipper the person still holds comes down, as its release no longer counts (a community table builder's review 2026-12-29, bug 2; also the press that picks the CPU)
    '    If Not tmCPUWas Then tmCPUWas = True: TMFlippersDown: CabEvent EvFlipperLeft, DOFOff: CabEvent EvFlipperRight, DOFOff',
    ...(C.rules ? ['    TMCPUGems True', '    TMCPUValues'] : []));
  out.push(`    For i = 0 To ${flips.length - 1}`,
    '        If tmCPUUpAt(i) > 0 And GameTime - tmCPUUpAt(i) > 200 Then TMCPUKey keys(i), False: tmCPUUpAt(i) = 0: tmCPUDownAt(i) = GameTime',
    '        If tmCPUFlipAt(i) > 0 And GameTime >= tmCPUFlipAt(i) Then tmCPUFlipAt(i) = 0: TMCPUKey keys(i), True: tmCPUUpAt(i) = GameTime',
    // a ball rolling on the bat: aim it (a little off, by skill); it is left alone until its best place comes up
    '        roll = False',
    '        If tmCPUUpAt(i) = 0 And tmCPUFlipAt(i) = 0 And GameTime - tmCPUDownAt(i) > 100 And (tmCPUTrain > -900 Or UBound(tmCPUAimSw) >= 0) Then',
    '            For Each b In GetBalls',
    '                If TMCPURolling(i, b) Then',
    '                    roll = True',
    `                    If GameTime - tmCPURollT(i) > 60 Then tmCPUJit(i) = Rnd * ${2 * aimJ} - ${aimJ}`,
    '                    tmCPURollT(i) = GameTime',
    '                    If tmCPUTrain > -900 Then',
    '                        now = tmCPUax >= tmCPUTrain',
    '                    Else',
    '                        now = TMCPURollNow(i, tmCPUax + tmCPUJit(i), tmCPUva)',
    '                    End If',
    '                    If now Then',
    '                        tmCPUFiredFrom = Round(tmCPUax, 1) & " along, speed " & Round(tmCPUva, 1)',
    '                        TMCPUKey keys(i), True: tmCPUUpAt(i) = GameTime: tmCPUFired = GameTime',
    '                        If tmCPUTrain <= -900 Then tmCPUAims = tmCPUAims + 1: tmCPUAimAt = GameTime: tmCPUAimN = 0',
    '                        tmCPUGoalSw = "": If tmCPUAimT >= 0 Then tmCPUGoalSw = tmCPUAimSw(tmCPUAimT)',
    ...(L.cave && L.cave.barrier ? [`                        If tmCPUTrain <= -900 And tmCPUGoalSw = "${(L.cave.entrances || {}).gold || 'CaveScoop'}" And Not ${L.cave.barrier}_1.IsDropped Then tmCPUGoalSw = "${L.cave.barrier}_1"`] : []),
    '                        If tmCPUTrain <= -900 And tmCPUGoalSw <> "" Then tmCPUAimN = TMHitCount(tmCPUGoalSw)',
    '                        If tmCPUTrain <= -900 Then TMCPUNote "aim " & TMIf2(i = 0, "L", "R") & " " & tmCPUGoalSw & " from " & tmCPUFiredFrom',
    '                        Exit For',
    '                    End If',
    '                End If',
    '            Next',
    '        End If',
    '        If Not roll And GameTime >= tmCPUHold And tmCPUTrain <= -900 And tmCPUUpAt(i) = 0 And tmCPUFlipAt(i) = 0 And GameTime - tmCPUDownAt(i) > 250 Then',
    '            For Each b In GetBalls',
    `                If TMCPUShouldFlip(i, b) Then tmCPUFlipAt(i) = GameTime + Int(Rnd * ${jitter + 1}): TMCPUNote "fly " & TMIf2(i = 0, "L", "R") & " (" & Round(b.X) & "," & Round(b.Y) & ") v " & Round(b.VelX) & "," & Round(b.VelY): Exit For`,
    '            Next',
    '        End If',
    '    Next');
  // did the last aimed shot reach what it counted on? (4 s)
  out.push('    If tmCPUAimAt > 0 And tmCPUAimT >= 0 Then',
    '        If TMHitCount(tmCPUGoalSw) > tmCPUAimN Then',
    '            tmCPUMade = tmCPUMade + 1: tmCPUAimLog = "last " & tmCPUGoalSw & " made": tmCPUAimAt = 0: TMCPUNote "made " & tmCPUGoalSw',
    '        ElseIf GameTime - tmCPUAimAt > 4500 Then',
    '            tmCPUAimLog = "last " & tmCPUGoalSw & " missed": tmCPUAimAt = 0: TMCPUNote "missed " & tmCPUGoalSw',
    '        End If', '    End If');
  // auto plunge: a ball resting in the shooter lane for 0.7 s is pulled all the way (1 s) and let go
  out.push('    still = False',
    `    For Each b In GetBalls: If Abs(b.X - ${sh.x}) < 30 And b.Y > ${sh.y - 120} And Abs(b.VelY) < 1 Then still = True`,
    '    Next',
    ...(L.lock ? ['    If tmAPState > 0 Then still = False   \' the lock and multiball launch their own balls'] : []),
    '    If tmCPUPlungeAt > 0 Then',
    '        If GameTime - tmCPUPlungeAt > 1000 And (TMCartGo() Or GameTime - tmCPUPlungeAt > 4000) Then TMCPUKey PlungerKey, False: tmCPUPlungeAt = 0: tmCPUPlungeT = 0',
    '    ElseIf still Then',
    '        If tmCPUPlungeT = 0 Then tmCPUPlungeT = GameTime',
    '        If GameTime - tmCPUPlungeT > 700 Then TMCPUKey PlungerKey, True: tmCPUPlungeAt = GameTime',
    '    Else',
    '        tmCPUPlungeT = 0',
    '    End If',
    'End Sub');
  return out;
}

// The game's rules as worths (gemcavern2's lifts, lock and cave; each part only if the table has it). Order of play it follows:
// ramps raised at each ball -> crash lanes until their gem is collected -> the bank that lowers that ramp -> the ramp shots;
// left bank lights the lock -> knock the cave barrier -> the gold ramp to lock; right bank starts CAVE-IN. Right orbit: fallback.
function rulesScript(L, groups, vals) {
  const has = (g) => groups.includes(g), V = (g, v) => (has(g) ? [`tmCPUVal(${groups.indexOf(g)}) = ${v}`] : []);
  const o = ['Sub TMCPUValues()', '    Dim p: p = TMPlayerIdx()'];
  groups.forEach((g, k) => o.push(`    tmCPUVal(${k}) = ${vals[g] ?? 0}   ' ${g}`));
  const entrance = (L.cave && L.cave.entrances) || {};
  // a ramp's two switches are one shot: its "Made" switch counts only as a jackpot (below), or the ramps look twice as good as they are.
  // Ramps nobody needs now are worth little, or it rides them for ever instead of going for the lock (4 games, 2026-12-23: 164 of 255 aims)
  o.push(...(L.lock ? (L.lock.jackpot_switches || []).filter((j) => /Made$/.test(j)).flatMap((j) => V(j, 0)) : []).map((x) => '    ' + x));
  (L.trips || []).forEach((t, i) => o.push(...V(t.switch, `TMIf2(CBool(tmTripDone(p, ${i})), 2, 6)`).map((x) => '    ' + x)));
  // a bank that wins a gem is worth more until it has
  (L.gems?.list || []).forEach((g, i) => { if (g.clear) o.push(...V(g.clear, `TMIf2(CBool(tmGemDone(p, ${i})), 4, 8)`).map((x) => '    ' + x)); });
  (L.lifts || []).forEach((f, i) => {
    const c = f.crash || {};
    const rampSw = i === 0 ? (entrance.amber || 'AmberTop') : (entrance.gold || 'CaveScoop');
    o.push(`    If tmLiftUp(${i}) Then`, ...V(rampSw, 0).map((x) => '        ' + x), ...(i === 0 ? V('AmberMade', 0).map((x) => '        ' + x) : []),   // a raised ramp can't be ridden
      ...V(c.target, 10).map((x) => '        ' + x),   // a raised ramp means its gem isn't collected yet, and only the gem lowers it
      '    Else', ...V(c.target, 0).map((x) => '        ' + x), ...V(rampSw, (() => { const t = (L.trips || []).findIndex((t) => t.switch === rampSw); return t < 0 ? 2 : `TMIf2(CBool(tmTripDone(p, ${t})), 2, 8)`; })()).map((x) => '        ' + x), '    End If');
  });
  if (L.lock) {
    const lit = [].concat(L.lock.lit_by || [])[0], lockSw = (L.cave && L.cave.entrances && L.cave.entrances.gold) || 'CaveScoop', gold = (L.lifts || []).findIndex((f) => f.ramp === 'CaveRamp');
    o.push('    If tmMBActive Then', // jackpots: the switches the lock names; a raised ramp's jackpot needs its bank first
      ...(L.lock.jackpot_switches || []).flatMap((j) => { const top = j.replace(/Made$/, 'Top'), k = j === 'AmberMade' ? (L.lifts || []).findIndex((f) => f.ramp === 'AmberRamp') : -1;
        return k < 0 ? [...V(j, 9), ...V(top, 9)].map((x) => '        ' + x)
          : [`        If tmLiftUp(${k}) Then`, ...V((L.lifts[k].crash || {}).target, 8).map((x) => '            ' + x), '        Else', ...[...V(j, 9), ...V(top, 9)].map((x) => '            ' + x), '        End If']; }),
      // super jackpot lit: the lock shot collects it
      '        If tmSuperLit Then', ...(gold >= 0 ? [`            If tmLiftUp(${gold}) Then`, ...V((L.lifts[gold].crash || {}).target, 9).map((x) => '                ' + x), '            Else', ...V(lockSw, 11).map((x) => '                ' + x), '            End If'] : V(lockSw, 11).map((x) => '            ' + x)), '        End If',
      `    ElseIf tmLockLit(p) Then`);
    if (gold >= 0) o.push(`        If tmLiftUp(${gold}) Then`, ...L.lifts.flatMap((f, i) => V((f.crash || {}).target, i === gold ? 10 : 4)).map((x) => '            ' + x), '        Else');
    if (L.cave && L.cave.barrier) o.push('            If tmCaveOpen Then', ...V(lockSw, 10).map((x) => '                ' + x), '            Else', ...[...V(L.cave.barrier, 9), ...V(lockSw, 9)].map((x) => '                ' + x), '            End If');   // the lock's own shot goes through the barrier: aim that while it stands
    else o.push(...V(lockSw, 10).map((x) => '            ' + x));
    if (gold >= 0) o.push('        End If');
    o.push('    Else', ...V(lit, gold >= 0 ? `TMIf2(tmLiftUp(${gold}), 8, 12)` : 12).map((x) => '        ' + x), '    End If');   // the bank that lights the lock
  }
  o.push('End Sub', 'Function TMCPUWorth(ByVal m)', '    Dim g, w: w = 0', `    For g = 0 To ${groups.length - 1}`, '        If (m And tmCPUBit(g)) <> 0 Then', '            If tmCPUVal(g) > w Then w = tmCPUVal(g)', '        End If', '    Next', '    TMCPUWorth = w', 'End Function');
  return o;
}

module.exports = { cpuScript, worth, DEFAULT_VALUES };
