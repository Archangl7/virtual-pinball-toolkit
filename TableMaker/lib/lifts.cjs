'use strict';
// Lifting ramps and cave crashes (Gemstone Madness, user 2026-12-22/23).
//   "lifts": [{ "ramp": "AmberRamp", "up": "AmberRampUp", ("lowered_by": a bank that lowers it early,)
//               "crash": { "target": "CrashLeft", "hits": 3, "arrows": ["L_LeftCave1", ...4], "award": "DiamondGem", "score": 25000,
//                          "lamp": "L_GemDiamond", "name": "DIAMOND" } }]
// Two ramps share one place: "ramp" is the ridden (lowered) one, "up" a copy whose bottom end is raised so a ball rolls under it
// to the crash target at the cave face. The script shows and makes solid one of the two (Visible + Collidable), the usual VPX way
// to move a ramp. No gem, no ramp (user 2026-12-23): only the award lowers it, unless lowered_by names a bank. Every new ball raises it, until the player has its
// award: collecting it lowers the ramp, and it stays down for the rest of that player's game (user 2026-12-23).
// The last crash hit comes from a ball that is still under the raised ramp, so lowering waits until no ball is there (TMLiftBusy, asked
// every 100 ms by the crash target's own timer); a ramp lowered onto a ball would shut it in.
// Counts and awards are kept for each player.
// Crash: while the ramp is up, each hit on the crash target lights the next arrow (the first blinks to show the shot is open);
// the last hit collects the award (TMSwitch award, score) and lights its lamp. Counts last all game.
// crash.exit (a cave.exits name): the crash is a floor kicker in the cave mouth, not a target: the ball goes in, counts, and comes out there.
//   "trips": [{ "switch": "BlueTop", "hits": 3, "arrows": [...], "award": "SapphireGem", "score": 25000, "lamp": "L_GemSapphire", "name": "SAPPHIRE" }]
// The same count for a ramp that doesn't move: so many rides collect its gem. Also kept for each player.
// "after_lift": 0 on a trip: its rides count only once that lift's gem is won, and it shares the lift's arrows from then on (Topaz, 2026-12-27).
// "hit_events": [two left, one left] on a crash or trip: cabinet events for the hits before the last. crash.lock: true: the crash is also the lock
// shot (lib/lock.cjs TMCentreTake), so a ball locks there while the ramp is up.
// Table init lowers both (tests ride them as before; a test raises one with call TMLiftSet i, True).
// Hooks: TMSwitch calls TMLiftSwitch (modules/switches.vbs), StartGame TMLiftNewGame and TMNewBall TMLiftNewBall (modules/game.vbs); all always exist.

function liftScript(L) {
  const lifts = L.lifts || [], trips = L.trips || [];
  const out = [];
  const q = (s) => `"${s}"`;
  const { more } = require('./gems.cjs');
  // the hits before the last, as one Select: what is left, and its cabinet event
  const say = (c, count, pad) => [`${pad}Select Case ${c.hits || 3} - ${count}`, ...Array.from({ length: (c.hits || 3) - 1 }, (_, k) => k + 1).map((left) => `${pad}Case ${left}: TMEvent ${q(`${c.name || c.award}: ${more(left)}`)}${(c.hit_events || [])[(c.hit_events || []).length - left] ? `: CabEvent ${c.hit_events[c.hit_events.length - left]}, DOFPulse` : ''}`), `${pad}End Select`];
  out.push(`Dim tmLiftUp(${Math.max(lifts.length - 1, 0)}), tmCrashN(${Math.max(lifts.length - 1, 0)})`);
  out.push('Sub TMLiftSet(ByVal i, ByVal up)', '    Select Case i');
  lifts.forEach((f, i) => out.push(`    Case ${i}`, `        tmLiftUp(${i}) = up: ${f.up}.Visible = up: ${f.up}.Collidable = up: ${f.ramp}.Visible = Not up: ${f.ramp}.Collidable = Not up`));
  out.push('    End Select', '    TMCrashLamps i', 'End Sub');
  out.push('Sub TMCrashLamps(ByVal i)', '    Dim k, c', '    c = tmCrashN(i)', '    Select Case i');
  lifts.forEach((f, i) => {
    const a = f.crash?.arrows || [], under = f.crash?.under || [];   // under: a second set of arrows, in the lane under the ramp
    out.push(`    Case ${i}`);
    // (a one-line If can't have ElseIf in VBScript)
    for (const set of [a, under]) set.forEach((lamp, k) => out.push(`        k = 0: If tmLiftUp(${i}) Then k = TMIf2(${k} < c, 1, TMIf2(${k} = c, 2, 0))`, `        ${lamp}.State = k`));
  });
  out.push('    End Select');
  // an arrow the cave also uses (cave.lamps.open): the trips have it while the ramp is up, the cave once it is down
  const shared = lifts.findIndex((f) => (f.crash?.arrows || []).includes(L.cave?.lamps?.open));
  if (shared >= 0) out.push(`    If i = ${shared} And Not tmLiftUp(${shared}) Then TMCaveLamps`);
  if (trips.some((t) => t.after_lift !== undefined)) out.push('    TMTripLamps');
  out.push('End Sub');
  out.push('Sub TMLiftInit()', ...lifts.map((f, i) => `    TMLiftSet ${i}, ${f.start_up ? 'True' : 'False'}`), 'End Sub');   // start_up: raised from the start (pictures)
  const N = Math.max(lifts.length - 1, 0);
  out.push(`Dim tmLiftPend(${N}), tmCrashP(4, ${N}), tmLiftDone(4, ${N})   ' waiting to lower; crash hits and awards of each player`);
  const NT = Math.max(trips.length - 1, 0);
  out.push(`Dim tmTripP(4, ${NT}), tmTripDone(4, ${NT}), tmCaveHeld(${N}), tmCaveHeldT(${N})   ' rides of each player; balls inside a crash cave`);
  out.push('Sub TMTripLamps()', ...(trips.length ? ['    Dim p, k: p = TMPlayerIdx()'] : []), ...trips.flatMap((t, i) => [
    ...(t.after_lift !== undefined ? [`    If Not tmLiftUp(${t.after_lift}) And CBool(tmLiftDone(p, ${t.after_lift})) Then`] : []),
    ...(t.arrows || []).map((lamp, k) => `    k = 0: If Not CBool(tmTripDone(p, ${i})) Then k = TMIf2(${k} < CLng(0 & tmTripP(p, ${i})), 1, TMIf2(${k} = CLng(0 & tmTripP(p, ${i})), 2, 0))\n    ${lamp}.State = k`),
    ...(t.after_lift !== undefined ? ['    End If'] : []),
    ...(t.lamp ? [`    ${t.lamp}.State = TMIf2(tmTripDone(p, ${i}), 1, 0)`] : [])]), 'End Sub');
  out.push('Sub TMLiftNewGame()', '    Dim p, i', `    For p = 0 To 4: For i = 0 To ${N}: tmCrashP(p, i) = 0: tmLiftDone(p, i) = False: Next: Next`,
    `    For p = 0 To 4: For i = 0 To ${NT}: tmTripP(p, i) = 0: tmTripDone(p, i) = False: Next: Next`, 'End Sub');
  out.push('Sub TMLiftNewBall()', ...(lifts.length ? ['    Dim p: p = TMPlayerIdx()'] : []), '    TMTripLamps',
    ...lifts.flatMap((f, i) => [`    tmLiftPend(${i}) = False: tmCrashN(${i}) = CLng(0 & tmCrashP(p, ${i})): TMLiftSet ${i}, Not CBool(tmLiftDone(p, ${i}))`,
      ...(f.crash?.lamp ? [`    ${f.crash.lamp}.State = TMIf2(tmLiftDone(p, ${i}), 1, 0)`] : [])]), 'End Sub');
  // is a ball on the floor in the ramp's lane?
  out.push('Function TMLiftBusy(ByVal i)', '    Dim b, a, k, w, x', '    TMLiftBusy = False', '    Select Case i');
  lifts.forEach((f, i) => { const r = L.ramps.find((q) => q.name === f.ramp); if (!r) throw new Error(`lifts: no ramp ${f.ramp}`);
    out.push(`    Case ${i}: w = ${Math.round(Math.max(r.width || 0, r.width_bottom || 0) / 2 + 30)}: a = Array(${r.points.flatMap((p) => [p[0], p[1]]).join(', ')})`); });
  if (!lifts.length) out.push('    Case Else: Exit Function');
  out.push('    End Select', '    For Each b In GetBalls', '        If b.Z < 60 Then',
    '            For k = 0 To UBound(a) - 3 Step 2',
    '                If b.Y <= a(k + 1) + 30 And b.Y >= a(k + 3) - 30 And a(k + 1) <> a(k + 3) Then',
    '                    x = a(k) + (a(k + 2) - a(k)) * (b.Y - a(k + 1)) / (a(k + 3) - a(k + 1))',
    '                    If Abs(b.X - x) < w Then TMLiftBusy = True: Exit Function',
    '                End If', '            Next', '        End If', '    Next', 'End Function');
  out.push('Sub TMLiftLower(ByVal i)', '    If Not tmLiftUp(i) Then Exit Sub', '    tmLiftPend(i) = False',
    '    If Not TMLiftBusy(i) Then TMLiftSet i, False: Exit Sub', '    tmLiftPend(i) = True', '    Select Case i',
    ...lifts.filter((f) => f.crash).map((f) => `    Case ${lifts.indexOf(f)}: ${f.crash.target}.TimerInterval = 100: ${f.crash.target}.TimerEnabled = True`), '    End Select', 'End Sub');
  out.push('Dim tmLockHeld: tmLockHeld = 0', "' a new ball out of a crash cave's way out", 'Sub TMLiftKick(ByVal n)', '    Select Case n', ...[...new Map(lifts.filter((f) => f.crash?.exit).map((f) => ((L.cave || {}).exits || {})[f.crash.exit]).filter(Boolean).map((e) => [e.kicker, e])).values()].map((ex) =>
    `    Case ${q(ex.kicker)}: ${ex.kicker}.Enabled = True: ${ex.kicker}.CreateBall: ${ex.kicker}.Kick ${ex.angle ?? 180}, ${ex.force ?? 4}: ${ex.kicker}.Enabled = False: CabEvent EvSubway, DOFPulse: SoundSaucerKick 1, ${ex.kicker}`), '    End Select', 'End Sub');
  lifts.forEach((f, i) => {
    if (!f.crash) return;
    const k = f.crash.target, ex = f.crash.exit && ((L.cave || {}).exits || {})[f.crash.exit];
    if (f.crash.exit && !ex) throw new Error(`lifts: no cave exit ${f.crash.exit}`);
    if (ex) out.push(`Sub ${k}_Hit()`, '    SoundSaucerLock', `    TMForgetBall ${k}.X, ${k}.Y: ${k}.DestroyBall`,
      `    tmCaveHeld(${i}) = tmCaveHeld(${i}) + 1: tmCaveHeldT(${i}) = GameTime`,
      ...(f.crash.lock ? [`    If TMCentreTake() Then tmLockHeld = tmLockHeld + 1`] : []),
      `    TMSwitch ${q(k)}, ${f.crash.hit_score ?? 1000}: TMAdvanceBonus 1`, `    ${k}.TimerInterval = 100: ${k}.TimerEnabled = True`, 'End Sub');
    out.push(`Sub ${k}_Timer()`,
      ...(ex ? [`    If tmCaveHeld(${i}) > 0 And GameTime - tmCaveHeldT(${i}) >= ${f.crash.hold_ms ?? 600} Then`,
        `        tmCaveHeld(${i}) = tmCaveHeld(${i}) - 1: tmCaveHeldT(${i}) = GameTime`,
        ...(f.crash.lock ? ['        If tmLockHeld > 0 Then', `            tmLockHeld = tmLockHeld - 1: tmMBKicker = ${q(ex.kicker)}: TMLockTake: tmMBKicker = ""`, '        Else', `            TMLiftKick ${q(ex.kicker)}`, '        End If'] : [`        TMLiftKick ${q(ex.kicker)}`]), '    End If'] : []),
      `    If tmLiftPend(${i}) Then TMLiftLower ${i}`, `    If Not tmLiftPend(${i})${ex ? ` And tmCaveHeld(${i}) < 1` : ''} Then ${k}.TimerEnabled = False`, 'End Sub');
  });
  out.push('Sub TMLiftSwitch(ByVal n)');
  lifts.forEach((f, i) => {
    if (f.lowered_by) out.push(`    If n = ${q(f.lowered_by)} And tmLiftUp(${i}) Then TMLiftLower ${i}: TMEvent ${q((f.crash?.name || f.ramp) + ' RAMP DOWN')}`);
    const c = f.crash;
    if (!c) return;
    out.push(`    If n = ${q(c.target)} And tmLiftUp(${i}) And Not CBool(tmLiftDone(TMPlayerIdx(), ${i})) Then`,
      `        tmCrashN(${i}) = tmCrashN(${i}) + 1`,
      `        If tmCrashN(${i}) >= ${c.hits || 3} Then`,
      `            tmCrashN(${i}) = 0: tmLiftDone(TMPlayerIdx(), ${i}) = True: TMLiftLower ${i}: ${c.lamp ? `${c.lamp}.State = 1: ` : ''}TMEvent ${q((c.name || c.award) + ' COLLECTED')}: TMSwitch ${q(c.award)}, ${c.score ?? 25000}`,
      `        Else`, ...say(c, `tmCrashN(${i})`, '            '), '        End If',
      `        tmCrashP(TMPlayerIdx(), ${i}) = tmCrashN(${i})`, `        TMCrashLamps ${i}`, '    End If');
  });
  trips.forEach((t, i) => out.push(`    If n = ${q(t.switch)} And Not CBool(tmTripDone(TMPlayerIdx(), ${i}))${t.after_lift !== undefined ? ` And CBool(tmLiftDone(TMPlayerIdx(), ${t.after_lift}))` : ''} Then`,
    `        tmTripP(TMPlayerIdx(), ${i}) = CLng(0 & tmTripP(TMPlayerIdx(), ${i})) + 1`,
    `        If tmTripP(TMPlayerIdx(), ${i}) >= ${t.hits || 3} Then`,
    `            tmTripDone(TMPlayerIdx(), ${i}) = True: TMEvent ${q((t.name || t.award) + ' COLLECTED')}: TMSwitch ${q(t.award)}, ${t.score ?? 25000}`,
    '        Else', ...say(t, `tmTripP(TMPlayerIdx(), ${i})`, '            '), '        End If', '        TMTripLamps', '    End If'));
  out.push('End Sub');
  return out;
}

// crash caves: kickers whose subs are written here
const liftKickers = (L) => (L.lifts || []).filter((f) => f.crash?.exit).map((f) => f.crash.target);

module.exports = { liftScript, liftKickers };
