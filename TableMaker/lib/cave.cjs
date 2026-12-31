'use strict';
// Cave hub (Gem Cavern 2, 2026-12-19): several ramp entrances lead into one cave, and the cave's state decides which
// exit the ball takes (see LAYOUT_FORMAT "Cave hub"). Every exit except the entrance itself is a teleport: the ball is
// destroyed in the entrance kicker and created again at an exit-only kicker (the lib/lock.cjs mystery pattern).
//
//   "cave": {
//     "barrier": "CaveGate",                       a drop bank (one target) guarding the lock entrance; down = cave open
//     "entrances": { "amber": "AmberTop", "blue": "BlueTop", "gold": "CaveScoop" },   kickers; the lock kicker may be one
//     "exits": { "wire_left": { "kicker": "AmberDrop", "angle": 270, "force": 4 }, ... }  exit-only kickers
//     "self": { "gold": { "angle": 180, "force": 6 } }          an exit back out of the entrance kicker itself
//     "default": { "amber": "wire_left", "blue": "wire_right", "gold": "gold" },   a list = one of them at random
//     "vanish": true,     the ball disappears the moment it reaches an entrance (held out of sight for hold_ms), so a
//                         teleport looks like the ball rolled on through the cave (Gem Cavern 2, user 2026-12-19)
//     "modes": [{ "name": "CAVE-IN", "start_by": "Emerald", "times": 2, "exits": ["wire_left", "wire_right"] }],
//     "dynamite": { "lamps": ["L_Lantern1", ...], "ms": 1200 },  the miners blasting: cave open, no mode, lock entrance
//     "hold_ms": 250, "score": 2500, "lamps": { "open": "L_CaveOpen", "mode": "L_CaveIn" }
//   }
// A mode's exits are taken in turn (left, right, left ...). A mode lasts until the player's ball ends.
// modes[].pays: { "switches": [...], "score": 10000, "step": 5000 }: while it runs each of these switches pays, and the next one pays step more, up to max.
// modes[].blast: true: it starts with the dynamite show (EvDynamite, then EvCaveIn); after a gem's own show if that came first.

function caveScript(L) {
  const C = L.cave;
  if (!C) return ['Sub TMCaveSwitch(ByVal name): End Sub', 'Sub TMCaveNewBall(): End Sub', 'Sub TMCaveTick(): End Sub',
    'Function TMCaveHit(ByVal e): TMCaveHit = False: End Function', 'Sub TMCaveExit(ByVal e, k): End Sub'];
  if (!L.lock) throw new Error('cave needs a lock (lib/lock.cjs runs its hooks)');
  const c = { hold_ms: 250, score: 2500, default: {}, modes: [], self: {}, exits: {}, dynamite: {}, lamps: {}, ...C };
  const bank = (L.drop_banks || []).find((b) => b.name === c.barrier);
  if (c.barrier && !bank) throw new Error(`cave.barrier ${c.barrier} is not a drop bank`);
  const q = (s) => `"${s}"`;
  const lockK = L.lock && L.lock.kicker;
  const out = [];
  const add = (...l) => out.push(...l);
  const lamp = (n, v) => (c.lamps[n] ? `${c.lamps[n]}.State = ${v}` : "' no lamp");
  const dyn = { ms: 1200, lamps: [], ...c.dynamite };
  add(
    "' ---- cave hub (lib/cave.cjs) ----",
    'Dim tmCaveOpen: tmCaveOpen = False',
    'Dim tmCaveMode: tmCaveMode = -1',
    'Dim tmCaveAlt: tmCaveAlt = 0',
    `Dim tmCaveCount(${Math.max(c.modes.length - 1, 0)})`,
    'Dim tmDynT, tmCavePay: tmDynT = 0: tmCavePay = 0',
    `Dim tmCaveModeExits: tmCaveModeExits = Array(${c.modes.map((m) => `Array(${m.exits.map(q).join(', ')})`).join(', ') || 'Array("")'})`,
    '',
    "' every switch (TMMechSwitch): the barrier opens the cave; a mode's start switch counts toward it",
    'Sub TMCaveSwitch(ByVal name)',
    ...(c.barrier ? [`    If name = ${q(c.barrier)} And Not tmCaveOpen Then tmCaveOpen = True: TMEvent "THE CAVE IS OPEN": FlashAll: TMCaveLamps`] : []),
    ...c.modes.flatMap((m, i) => [
      `    If name = ${q(m.start_by)} And tmCaveMode <> ${i} Then`,
      `        tmCaveCount(${i}) = tmCaveCount(${i}) + 1`,
      `        If tmCaveCount(${i}) >= ${m.times ?? 1} Then tmCaveCount(${i}) = 0: tmCaveMode = ${i}: ${m.pays ? `tmCavePay = ${m.pays.score ?? 10000}: ` : ''}${m.blast ? `TMCaveBlast ${q(m.name + '!')}, ${m.score ?? 10000}` : `TMAward ${q(m.name + '!')}, ${m.score ?? 10000}: CabEvent EvAward, DOFPulse`}: TMCaveLamps`,
      '    End If',
    ]),
    ...c.modes.flatMap((m, i) => (m.pays ? [`    If tmCaveMode = ${i} And InStr(" ${m.pays.switches.join(' ')} ", " " & name & " ") > 0 Then TMAward ${q(m.name)}, tmCavePay: tmCavePay = TMIf2(tmCavePay + ${m.pays.step ?? 5000} > ${m.pays.max ?? 1e6}, ${m.pays.max ?? 1e6}, tmCavePay + ${m.pays.step ?? 5000}): tmHits(${q(m.name)}) = TMHitCount(${q(m.name)}) + 1: CabEvent EvCaveIn, DOFPulse`] : [])),
    'End Sub',
    '',
    'Sub TMCaveBlast(ByVal text, ByVal pts)', '    Dim w: w = TMIf2(GameTime - tmGemWonAt < 100, 2700, 0)',
    '    TMPoints pts: tmDynT = GameTime + w: TMLater w, EvDynamite, "DYNAMITE!": TMLater w + 1900, 0, text & " " & TMFmt(pts): TMLater w + 3100, EvCaveIn, "CAVES AND RAMPS PAY"', 'End Sub',
    '',
    'Sub TMCaveLamps()',
    `    If tmCaveOpen Then ${lamp('open', 1).replace(/^'.*/, 'tmCaveAlt = tmCaveAlt')} Else ${lamp('open', 2).replace(/^'.*/, 'tmCaveAlt = tmCaveAlt')}`,
    `    If tmCaveMode >= 0 Then ${lamp('mode', 2).replace(/^'.*/, 'tmCaveAlt = tmCaveAlt')} Else ${lamp('mode', 0).replace(/^'.*/, 'tmCaveAlt = tmCaveAlt')}`,
    ...(L.lifts || []).flatMap((f, i) => ((f.crash?.arrows || []).includes(c.lamps.open) ? [`    If tmLiftUp(${i}) Then TMCrashLamps ${i}   ' the ramp is up: its trips have this arrow`] : [])),
    'End Sub',
    '',
    "' each ball: the barrier goes back up, the cave closes and any mode ends",
    'Sub TMCaveNewBall()',
    '    Dim i',
    '    tmCaveOpen = False: tmCaveMode = -1: tmDynT = 0',
    `    For i = 0 To ${Math.max(c.modes.length - 1, 0)}: tmCaveCount(i) = 0: Next`,
    ...(bank ? [`    If ${bank.names.map((n) => n + '.IsDropped').join(' Or ')} Then ${bank.name}Reset.Enabled = True`] : []),
    '    TMCaveLamps',
    'End Sub',
    '',
    "' a ball arrives in an entrance; True when the dynamite show runs (the caller holds the ball for it)",
    'Function TMCaveHit(ByVal e)',
    '    TMCaveHit = False',
    `    TMSwitch "Cave", ${c.score}`,
    `    If Not tmTilted And tmCaveMode < 0 And tmCaveOpen And TMCavePick(e) = e Then tmDynT = GameTime: TMCaveHit = True: TMEvent "DYNAMITE! THE MINERS ARE BLASTING": CabEvent EvAward, DOFPulse`,
    'End Function',
    '',
    "' the dynamite show, from the 50 ms TMMBTimer: flashes and flickering lanterns for dynamite.ms",
    'Sub TMCaveTick()',
    '    Dim t: If tmDynT = 0 Then Exit Sub',
    '    t = GameTime - tmDynT: If t < 0 Then Exit Sub',
    `    If t > ${dyn.ms} Then tmDynT = 0: TMLockLamps: Exit Sub ' the lanterns go back to showing the locked balls`,
    '    If (t Mod 300) < 50 Then FlashAll',
    ...dyn.lamps.map((n, i) => `    If ((t \\ 50) + ${i}) Mod 3 = 0 Then ${n}.State = 1 Else ${n}.State = 0`),
    'End Sub',
    '',
    "' which exit: a running mode's exits in turn, otherwise the entrance's default",
    'Function TMCavePick(ByVal e)',
    '    Dim x',
    '    If tmCaveMode >= 0 Then',
    '        x = tmCaveModeExits(tmCaveMode)',
    '        TMCavePick = x(tmCaveAlt Mod (UBound(x) + 1))',
    '        Exit Function',
    '    End If',
    '    Select Case e',
    ...Object.entries(c.default).map(([en, ex]) => `        Case ${q(en)}: TMCavePick = ${Array.isArray(ex) ? `TMCaveRnd(Array(${ex.map(q).join(', ')}))` : q(ex)}`),
    '        Case Else: TMCavePick = e',
    '    End Select',
    'End Function',
    '',
    'Function TMCaveRnd(a): TMCaveRnd = a(Int(Rnd * (UBound(a) + 1))): End Function',
    '',
    "' send the ball held in entrance kicker k (entrance e) out of its exit (UserValue 1: it already vanished on arrival)",
    'Sub TMCaveExit(ByVal e, k)',
    '    Dim x: x = TMCavePick(e)',
    '    If tmCaveMode >= 0 Then tmCaveAlt = tmCaveAlt + 1',
    '    Select Case x',
    ...Object.entries(c.exits).flatMap(([n, ex]) => [
      `        Case ${q(n)}`,
      '            If k.UserValue >= 1 Then k.UserValue = k.UserValue - 1 Else TMForgetBall k.X, k.Y: k.DestroyBall',
      `            ${ex.kicker}.Enabled = True: ${ex.kicker}.CreateBall: ${ex.kicker}.Kick ${ex.angle ?? 180}, ${ex.force ?? 4}: ${ex.kicker}.Enabled = False`,
      '            CabEvent EvSubway, DOFPulse: SoundSaucerKick 1, k',
    ]),
    '        Case Else',
    '            If k.UserValue >= 1 Then k.UserValue = k.UserValue - 1: k.CreateBall',
    ...Object.entries(c.self).map(([en, s]) => `            If e = ${q(en)} Then k.Kick ${s.angle ?? 180}, ${s.force ?? 6}, ${s.z ?? 0}: SoundSaucerKick 1, k: Exit Sub`),
    '            k.Kick 180, 6, 0: SoundSaucerKick 1, k',
    '    End Select',
    'End Sub',
    '',
  );
  // entrance kickers other than the lock kicker (its subs come from lib/lock.cjs, which calls TMCaveHit/TMCaveExit)
  for (const [en, kn] of Object.entries(c.entrances || {})) {
    if (kn === lockK) continue;
    add(`Sub ${kn}_Hit()`, '    SoundSaucerLock', `    TMSwitch ${q(kn)}, 0`,
      `    If TMCaveHit(${q(en)}) Then ${kn}.TimerInterval = ${dyn.ms} Else ${kn}.TimerInterval = ${c.hold_ms}`,
      ...(c.vanish ? [`    TMForgetBall ${kn}.X, ${kn}.Y: ${kn}.DestroyBall: ${kn}.UserValue = CLng(0 & ${kn}.UserValue) + 1 ' a second ball may follow before the first is out`] : []),
      `    ${kn}.TimerEnabled = True`, 'End Sub',
      `Sub ${kn}_Timer(): TMCaveExit ${q(en)}, ${kn}: If CLng(0 & ${kn}.UserValue) < 1 Then ${kn}.TimerEnabled = False`, 'End Sub', '');
  }
  return out;
}

// kickers whose subs the cave writes
const caveKickers = (L) => (L.cave ? Object.values(L.cave.entrances || {}) : []);

module.exports = { caveScript, caveKickers };
