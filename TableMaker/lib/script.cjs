'use strict';
// Builds a table's script from the shared modules plus generated event subs and rules. Nothing table-specific lives in
// the modules.
//
// Rules (2026-12-18), made from the layout's parts:
//   - every switch scores its points; rollovers and targets also add a bonus unit, paid at the end of the ball
//     (bonus units x rules.bonus_unit x multiplier);
//   - a switch set (e.g. top lanes) lights a lamp per lane; the flippers move the lit lanes (lane change); completing
//     the set scores its bonus and raises the bonus multiplier (up to 5X);
//   - skill shot: on each new ball one lane of the first set blinks; if the first switch the ball hits is that lane it
//     scores rules.skill_shot;
//   - hot shot (Firepower-style "flash the target first"): one drop bank or stand-up target blinks; hitting it scores
//     the hot value, which then grows, and another shot is picked at random;
//   - a completed drop bank adds 3 bonus units and flashes the flashers.
const fs = require('node:fs');
const path = require('node:path');
const MOD = path.join(__dirname, '..', 'modules');
const mod = (f) => fs.readFileSync(path.join(MOD, f), 'utf8').replace(/\r\n/g, '\n');

const RULES = { balls: 3, ball_save_ms: 10000, bonus_unit: 1000, skill_shot: 5000, hot_start: 2500, hot_step: 2500 };

function tableScript(L, lamps = new Set()) {
  const R = { ...RULES, ...(L.rules || {}) };
  const W = L.table.width ?? 952, cx = L.table.mirror_x ?? W / 2;
  const has = (n) => lamps.has(n);
  const P = require('./physics.cjs').physicsScript(L, mod); // VPW physics (lib/physics.cjs); P.flip is null when off
  const flipCall = (f, up) => (P.flip ? P.flip(f, up) : `${f.name}.${up ? 'RotateToEnd' : 'RotateToStart'}`);
  const first = (side) => L.flippers.find((f) => f.side === side);
  const lines = (side, call, sound) => {
    const fl = L.flippers.filter((f) => f.side === side);
    if (!fl.length) return "        ' (no flipper on this side)";
    const S = side === 'left' ? 'Left' : 'Right', f0 = fl[0].name;
    const snd = sound === 'up' ? `        SoundFlipperUpAttack${S} ${f0}: RandomSoundFlipperUp${S} ${f0}` : `        RandomSoundFlipperDown${S} ${f0}`;
    return [...fl.map((f) => `        ${flipCall(f, call === 'RotateToEnd')}`), snd].join('\n');
  };
  const T = L.table.name, title = (L.table.title || T).replace(/"/g, '').toUpperCase().slice(0, 22);
  const core = mod('core.vbs').replaceAll('{{TABLE}}', T)
    .replace('{{LEFT_UP}}', lines('left', 'RotateToEnd', 'up')).replace('{{RIGHT_UP}}', lines('right', 'RotateToEnd', 'up'))
    .replace('{{LEFT_DOWN}}', lines('left', 'RotateToStart', 'down')).replace('{{RIGHT_DOWN}}', lines('right', 'RotateToStart', 'down'));
  // rules.balls_option: false: always rules.balls, no 3 or 5 choice in F12 (a 5 saved there earlier is not read either)
  const ballsLine = R.balls_option === false ? '' : `        BallsPerGame = 3 + 2 * ${T}.Option("Balls Per Game", 0, 1, 1, ${R.balls >= 5 ? 1 : 0}, 0, Array("3 Balls", "5 Balls"))\n`;
  const game = mod('game.vbs').replace(/\{\{BALLS_LINE\}\}/, ballsLine).replaceAll('{{TABLE}}', T).replaceAll('{{TITLE}}', title)
    .replace('{{BALLS}}', R.balls).replace('{{BALL_SAVE_MS}}', R.ball_save_ms).replace('{{BONUS_UNIT}}', R.bonus_unit);
  const fleep = mod('fleep.vbs').replaceAll('{{TABLE}}', T);
  const given = R.awards || (R.replays || [150000, 300000, 450000]).map((score) => ({ score, give: 'credit' })), top = R.high_score ?? 0;
  const highscore = mod('highscore.vbs').replace('{{HIGH_SCORES}}', `Array(${[1, 0.75, 0.5, 0.25].map((f) => Math.round((top * f) / 10) * 10).join(', ')})`);
  const awards = mod('awards.vbs').replace('{{REPLAYS}}', `Array(${given.map((a) => a.score).join(', ')})`).replace('{{AWARD_BALL}}', `Array(${given.map((a) => (a.give === 'ball' ? 'True' : 'False')).join(', ')})`).replace('{{MATCH_PERCENT}}', R.match_percent ?? 10);
  const CAB = require('./cabinet.cjs'), cab = CAB.cabinetScript(L, mod), cabParts = CAB.parts(L);
  const cp = (n) => { const p = cabParts.find((q) => q.name === n); return p ? `CabPart ${p.code}, ${p.part}: ` : ''; };

  const ev = [];
  // flipper rubber sounds (Fleep) for the two main flippers
  for (const side of ['left', 'right']) {
    const f = first(side), S = side === 'left' ? 'Left' : 'Right';
    if (f && !P.flip) ev.push(`Sub ${f.name}_Collide(parm): ${S}FlipperCollide parm: End Sub`);
  }
  ev.push(...P.events);
  // TMFlip: the test harness flips through the same path as the keys (nFozzy included)
  ev.push('Sub TMFlip(f, up)', '    Select Case LCase(f.Name)', ...L.flippers.flatMap((f) => [`        Case "${f.name.toLowerCase()}"`, '            If up Then', `                ${flipCall(f, true)}`, '            Else', `                ${flipCall(f, false)}`, '            End If']),
    '        Case Else', '            If up Then', '                f.RotateToEnd', '            Else', '                f.RotateToStart', '            End If', '    End Select', 'End Sub');
  // rubber posts and rubber walls: VPW dampener (the ball loses speed into rubber as on a real table)
  if (P.post) for (const c of [...L.posts, ...L.walls.filter((w) => /rubber/i.test(w.material || ''))]) ev.push(`Sub ${c.name}_Hit(): ${P.post}End Sub`);
  // spinning discs: the spin timer turns the disc and pushes a ball on it along the disc's surface
  const G2 = (v) => Math.round(v * 10000) / 10000;
  for (const d0 of L.discs || []) {
    const d = { ...require('./build.cjs').DEFAULTS.disc, ...d0 }, n = d.name;
    // every tick it looks at the balls on the table (holding a ball across ticks breaks when the ball is destroyed)
    ev.push(`Dim ${n}T, ${n}W`,
      `Sub ${n}Spin_Timer()`, `    Dim bs, b, dx, dy`, `    ${n}T = ${n}T + 17: If ${n}T >= ${d.period_ms} Then ${n}T = ${n}T - ${d.period_ms}`,
      `    ${n}W = ${d.max_spin} * (Sin(${n}T * 6.28318 / ${d.period_ms}) + ${d.bias}) ' radians per 10 ms`,
      `    ${n}.RotZ = ${n}.RotZ + ${n}W * 97.403 ' degrees this 17 ms tick`,
      `    bs = GetBalls`,
      `    For Each b In bs`,
      `        dx = b.X - ${d.x}: dy = b.Y - ${d.y}`,
      `        If dx * dx + dy * dy < ${d.radius ** 2} And b.Z < 40 Then b.VelX = b.VelX - ${n}W * dy * ${G2(d.grip * 1.7)}: b.VelY = b.VelY + ${n}W * dx * ${G2(d.grip * 1.7)}`,
      '    Next', 'End Sub');
  }
  // moving diverters swing on their own timer, in play and in attract
  for (const d of (L.diverters || []).filter((d) => (d.period_ms ?? 650) > 0)) ev.push(`Dim ${d.name}Out`, `Sub ${d.name}_Timer()`, `    If ${d.name}Out Then`, `        ${d.name}.RotateToStart`, '    Else', `        ${d.name}.RotateToEnd`, '    End If', `    ${d.name}Out = Not ${d.name}Out`, 'End Sub');
  for (const c of L.slingshots) {
    const anim = require('./art.cjs').slingAnimated(L, c), b = `${c.name}Band`;
    ev.push(`Sub ${c.name}_Slingshot(): ${P.sling(c)}${cp(c.name)}TMSwitch "${c.name}", ${c.score ?? 10}: RandomSoundSlingshot${G_side(c, cx)} ActiveBall${anim ? `: ${c.name}Step = 0: ${b}.Visible = 0: ${b}1.Visible = 0: ${b}2.Visible = 1: ${b}.TimerEnabled = True` : ''}: End Sub`);
    // the band snaps out (Band2), comes back (Band1), and rests (Band), 25 ms a step
    if (anim) ev.push(`Dim ${c.name}Step`, `Sub ${b}_Timer()`, `    ${c.name}Step = ${c.name}Step + 1`, `    Select Case ${c.name}Step`,
      `        Case 1: ${b}2.Visible = 0: ${b}1.Visible = 1`, `        Case 2: ${b}1.Visible = 0: ${b}.Visible = 1: ${b}.TimerEnabled = False`, '    End Select', 'End Sub');
  } // a wall has no position: the sound plays at the ball
  for (const c of L.bumpers) {
    const bl = has(`${c.name}Light`);
    ev.push(`Sub ${c.name}_Hit(): ${cp(c.name)}TMSwitch "${c.name}", ${c.score ?? 100}: RandomSoundBumperMiddle ${c.name}${bl ? `: ${c.name}Light.State = 0: ${c.name}Light.TimerEnabled = True` : ''}: End Sub`);
    if (bl) ev.push(`Sub ${c.name}Light_Timer(): ${c.name}Light.TimerEnabled = False: ${c.name}Light.State = gilvl: End Sub`);
  }

  // hot shots: each drop bank, then each stand-up target
  const banks = L.drop_banks || [];
  const standups = L.targets.filter((t) => !t.drop);
  const shots = [...banks.map((b) => ({ name: b.name, targets: b.names, drop: true })), ...standups.map((t) => ({ name: t.name, targets: [t.name], drop: false }))];
  const shotOf = (n) => shots.findIndex((s) => s.targets.includes(n));
  for (const c of standups) ev.push(`Sub ${c.name}_Hit(): ${P.target}${cp(c.name)}TMSwitch "${c.name}", ${c.score ?? 250}: TMAdvanceBonus 1: TMRulesShot ${shotOf(c.name)}: End Sub`);
  // Drop-target banks: each target scores and stays down; when the whole bank is down it scores the bonus (as a switch
  // named after the bank) and the bank timer raises every target again.
  // a back row (drop_banks[].behind) is reachable only with its whole front row down (front targets are narrower than
  // the ball, run 20261221-191419): a completed front row stays down while it has a back row, and the back row's
  // completion raises both rows
  const backOf = (b) => banks.find((x) => x.behind === b.name);
  const frontOf = (b) => b.behind && banks.find((x) => x.name === b.behind);
  for (const b of banks) {
    // pen_gate: a gate in front of a ball pen (gemcavern2 Crystal Smash): outside multiball a knocked target pops back up
    // (reset_ms) so no ball gets in; in multiball it stays down to let the balls out, until multiball ends (lib/lock.cjs)
    // (a one-line If would swallow the End Sub, so the pen line goes on a line of its own)
    for (const n of b.names) ev.push(`Sub ${n}_Hit(): ${n}.IsDropped = True: SoundDropTargetDrop ${n}: ${cp(n)}TMSwitch "${n}", ${b.score}: TMAdvanceBonus 1: TMRulesShot ${shotOf(n)}: ${b.name}Check`,
      ...(b.pen_gate ? [`    If Not tmMBActive Then ${b.name}Reset.Enabled = True`] : []), 'End Sub');
    ev.push(`Sub ${b.name}Check()`, `    If ${b.names.map((n) => n + '.IsDropped').join(' And ')} Then`,
      `        If Not tmTilted Then CabEvent EvBankComplete, DOFPulse: TMAdvanceBonus 3: FlashAll: TMEvent "${b.label || b.name.toUpperCase() + ' COMPLETE'}"`, `        TMSwitch "${b.name}", ${b.bonus}`,   // the message first: what the bank starts may say more
      // auto_reset: false keeps a completed bank down until the rules raise it (a barrier, gemcavern2)
      ...(b.auto_reset === false || backOf(b) ? [] : [`        ${b.pen_gate ? 'If Not tmMBActive Then ' : ''}${b.name}Reset.Enabled = True`]), '    End If', 'End Sub');
    ev.push(`Sub ${b.name}Reset_Timer()`, `    ${b.name}Reset.Enabled = False`, ...[...b.names, ...(frontOf(b) ? frontOf(b).names : [])].map((n) => `    ${n}.IsDropped = False`), `    RandomSoundDropTargetReset ${b.names[0]}`, '    TMHotCheck', 'End Sub');
  }
  // stall_ms + stall_area [x0, y0, x1, y1] (gemcavern2 smash room, user 2026-12-22): a ball sitting still in the area for
  // stall_ms cracks the nearest standing target of the bank (scored as a hit), so it rolls out instead of resting there
  // for good (a closed room has a low spot out of the bumper's reach). The target stays down until the ball is clear of it.
  for (const b of banks.filter((k) => k.stall_ms)) {
    const [x0, y0, x1, y1] = b.stall_area, P = b.names.map((n) => (L.targets.find((t) => t.name === n) || {}));
    ev.push(`Dim ${b.name}StallT, ${b.name}Held: ${b.name}StallT = 0: ${b.name}Held = -1`,
      `Dim ${b.name}SX: ${b.name}SX = Array(${P.map((t) => t.x).join(', ')})`, `Dim ${b.name}SY: ${b.name}SY = Array(${P.map((t) => t.y).join(', ')})`,
      `Sub ${b.name}Stall_Timer()`, '    Dim b, s, i, k, d, best, near, t', '    Set s = Nothing',
      '    For Each b In GetBalls', `        If b.X > ${x0} And b.X < ${x1} And b.Y > ${y0} And b.Y < ${y1} And b.Z < 40 Then`,
      '            If Abs(b.VelX) + Abs(b.VelY) < 0.6 Then Set s = b', '        End If', '    Next',
      `    If ${b.name}Held >= 0 Then`, '        near = False', '        For Each b In GetBalls',
      `            If (b.X - ${b.name}SX(${b.name}Held)) ^ 2 + (b.Y - ${b.name}SY(${b.name}Held)) ^ 2 < 3600 Then near = True`, '        Next',
      `        If Not near Then ${b.name}Held = -1: ${b.pen_gate ? 'If Not tmMBActive Then ' : ''}${b.name}Reset.Enabled = True`, '    End If',
      `    If s Is Nothing Then ${b.name}StallT = 0: Exit Sub`,
      `    ${b.name}StallT = ${b.name}StallT + ${b.name}Stall.Interval`, `    If ${b.name}StallT < ${b.stall_ms} Then Exit Sub`, `    ${b.name}StallT = 0: k = -1: best = 99999`,
      `    For i = 0 To ${b.names.length - 1}`, `        Set t = Eval(Array(${b.names.map((n) => `"${n}"`).join(', ')})(i))`,
      `        d = (s.X - ${b.name}SX(i)) ^ 2 + (s.Y - ${b.name}SY(i)) ^ 2`, '        If Not t.IsDropped And d < best Then best = d: k = i', '    Next',
      '    If k < 0 Or best > 4900 Then Exit Sub', `    Select Case k`, ...b.names.map((n, i) => `        Case ${i}: ${n}_Hit`), '    End Select',
      `    ${b.name}Reset.Enabled = False: ${b.name}Held = k`, 'End Sub');
  }
  // Gates: closed on every new ball; open once the ball has scored open_after_points since it was served.
  ev.push('Dim tmBallScore: tmBallScore = 0', 'Sub TMOnServe()', '    tmBallScore = tmScore', ...(L.gates || []).map((g) => `    ${g.name}.RotateToStart`), 'End Sub');
  ev.push('Sub TMOnScore()', ...(L.gates || []).map((g) => `    If tmScore - tmBallScore >= ${g.open_after_points} Then ${g.name}.RotateToEnd`), 'End Sub');

  // Switch sets: lane lamps, lane change, completion raises the multiplier.
  const sets = L.switch_sets || [];
  const setOf = (n) => sets.filter((s) => s.members.includes(n)).map((s) => `: ${s.name}Mark "${n}"`).join('');
  for (const c of L.rollovers.filter((r) => !r.lane)) ev.push(`Sub ${c.name}_Hit(): ${(L.loops?.sides || []).includes(c.name) ? `TMLoopHit "${c.name}", ActiveBall.VelY: ` : ''}${cp(c.name)}TMSwitch "${c.name}", ${c.score ?? 50}: TMAdvanceBonus 1${setOf(c.name)}: End Sub`);
  // spinners: every turn scores, clicks and flashes; the plate model turns with the hidden VPX spinner
  for (const c of L.spinners || []) ev.push(`Sub ${c.name}_Spin(): SoundSpinner ${c.name}: CabEvent EvSpinner, DOFPulse: TMSwitch "${c.name}", ${c.score ?? 100}: End Sub`,
    ...(c.plate ? [`Sub ${c.name}_Animate(): ${c.plate}.RotX = ${c.name}.CurrentAngle${c.lean ? ` + ${c.lean}` : ''}: End Sub`, `${c.plate}.RotX = ${c.lean || 0}`] : []));
  // a painted top on a bat (flippers[].cap: a model with moves: true) turns with it; looks only
  for (const c of L.flippers) if (c.cap) ev.push(`Sub ${c.name}_Animate(): ${c.cap}.RotZ = ${c.name}.CurrentAngle: End Sub`, `${c.cap}.RotZ = ${c.name}.StartAngle`);
  ev.push(...require('./lock.cjs').lockScript(L));
  ev.push(...require('./cave.cjs').caveScript(L));
  ev.push(...require('./lifts.cjs').liftScript(L));
  ev.push(...require('./gems.cjs').gemsScript(L));
  // computer player (lib/cpu.cjs): needs the built flippers' geometry
  ev.push(...require('./cpu.cjs').cpuScript(L, require('./build.cjs').allItems(L)).map((l) => l.replaceAll('{{TABLE}}', T)));
  // scoops / saucers (kickers): hold the ball hold_ms, then kick it out (Fleep saucer sounds)
  // exit-only kickers (ball sources for scripted routes) have no hit sub; the lock kicker's subs come from lib/lock.cjs
  for (const c of (L.kickers || []).filter((k) => !k.exit_only && !(L.lock && L.lock.kicker === k.name) && !require('./cave.cjs').caveKickers(L).includes(k.name) && !require('./lifts.cjs').liftKickers(L).includes(k.name))) {
    const k = { kick_angle: 180, kick_force: 10, kick_z: 0, score: 500, ...c };
    ev.push(`Sub ${k.name}_Hit(): SoundSaucerLock: ${cp(k.name)}TMSwitch "${k.name}", ${k.score}: ${k.name}.TimerEnabled = True: End Sub`);
    ev.push(`Sub ${k.name}_Timer(): ${k.name}.TimerEnabled = False: ${k.name}.Kick ${k.kick_angle}, ${k.kick_force}, ${k.kick_z}: SoundSaucerKick 1, ${k.name}: End Sub`);
  }
  const skillSet = L.skill ? null : sets.find(   // the timed skill shot (lib/gems.cjs) replaces the lit lane
    (s) => s.members.length >= 3 && s.members.every((m) => L.rollovers.some((r) => r.name === m)));
  for (const s of sets) {
    const n = s.members.length, arr = `Array(${s.members.map((m) => `"${m}"`).join(', ')})`;
    ev.push(`Dim tmSet${s.name}: Set tmSet${s.name} = CreateObject("Scripting.Dictionary")`,
      `Sub ${s.name}Mark(ByVal n)`, '    If tmTilted Then Exit Sub', `    tmSet${s.name}(n) = True`,
      `    If tmSet${s.name}.Count = ${n} Then tmSet${s.name}.RemoveAll: TMSwitch "${s.name}", ${s.bonus ?? 500}: CabEvent EvLaneSet, DOFPulse: TMMultUp: FlashAll`,
      `    TMLamps${s.name}`, 'End Sub');
    ev.push(`Sub TMLamps${s.name}()`,
      ...s.members.filter((m) => has(`L_${m}`)).map((m) => `    L_${m}.State = TMIf2(tmSkillLive And tmSkillLane = "${m}", 2, TMIf2(tmSet${s.name}.Exists("${m}"), 1, 0))`), 'End Sub');
    // lane change: the flippers move the lit lanes (and the skill lane) one place left or right
    ev.push(`Sub TMShift${s.name}(ByVal d)`, `    Dim m, k, i, lit(${n - 1})`, `    m = ${arr}`,
      `    For i = 0 To ${n - 1}: lit(i) = tmSet${s.name}.Exists(m(i)): Next`, `    tmSet${s.name}.RemoveAll`,
      ...(s === skillSet ? ["    tmSkillNext = tmSkillLane"] : []),
      `    For i = 0 To ${n - 1}`, `        k = (i + d + ${n}) Mod ${n}`, `        If lit(i) Then tmSet${s.name}(m(k)) = True`,
      ...(s === skillSet ? [`        If tmSkillLive And tmSkillLane = m(i) Then tmSkillNext = m(k)`] : []), '    Next',
      ...(s === skillSet ? ['    If tmSkillLive Then tmSkillLane = tmSkillNext'] : []),
      `    TMLamps${s.name}`, 'End Sub');
  }
  // skill shot
  ev.push('Dim tmSkillLive, tmSkillLane, tmSkillNext: tmSkillLive = False');
  ev.push('Sub TMRulesFirstSwitch(ByVal name)', '    If Not tmSkillLive Then Exit Sub', '    tmSkillLive = False',
    `    If name = tmSkillLane Then TMSwitch "SkillShot", ${R.skill_shot}: TMEvent "SKILL SHOT ${R.skill_shot}": CabEvent EvSkillShot, DOFPulse: FlashAll`,
    ...(skillSet ? [`    TMLamps${skillSet.name}`] : []), 'End Sub');
  // hot shot
  ev.push(`Dim tmHot: tmHot = -1`, `Dim tmHotValue: tmHotValue = ${R.hot_start}`);
  // only a target that can be hit now, and one the player can see if any has a lamp (a community table builder's review 2026-12-29, bug 4). None: -1, until a bank is back up
  const lit = shots.some((s) => s.targets.some((n) => has(`L_${n}`)));
  const canBeHot = shots.map((s) => !lit || s.targets.some((n) => has(`L_${n}`)));
  ev.push('Function TMHotOk(ByVal k)', '    TMHotOk = False', '    Select Case k',
    ...shots.flatMap((s, k) => (canBeHot[k] ? [`        Case ${k}: TMHotOk = ${s.drop ? `Not (${s.targets.map((n) => `${n}.IsDropped`).join(' And ')})` : 'True'}`] : [])), '    End Select', 'End Function');
  ev.push('Sub TMPickHot()', '    Dim i, j, was: was = tmHot: tmHot = -1', ...(shots.length ? [`    j = Int(Rnd * ${shots.length})`, `    For i = 0 To ${shots.length - 1}`,
    `        If tmHot < 0 And (i + j) Mod ${shots.length} <> was And TMHotOk((i + j) Mod ${shots.length}) Then tmHot = (i + j) Mod ${shots.length}`, '    Next',
    '    If tmHot < 0 And TMHotOk(was) Then tmHot = was'] : []), '    TMHotLamps', 'End Sub');
  ev.push('Sub TMHotCheck()', '    If TMHotOk(tmHot) Then', '        TMHotLamps', '    Else', '        TMPickHot', '    End If', 'End Sub');
  ev.push('Sub TMRulesShot(ByVal k)', '    If k <> tmHot Or tmTilted Or (gameOver And Not tmTest) Then TMHotCheck: Exit Sub',
    '    TMSwitch "HotShot", tmHotValue', '    CabEvent EvHotShot, DOFPulse', '    TMEvent "HOT SHOT " & TMFmt(tmHotValue)', '    FlashAll',
    `    tmHotValue = tmHotValue + ${R.hot_step}`, '    TMPickHot', 'End Sub');
  ev.push('Sub TMHotLamps()');
  shots.forEach((s, k) => s.targets.filter((n) => has(`L_${n}`)).forEach((n) => ev.push(`    L_${n}.State = TMIf2(tmHot = ${k} And Not ${s.drop ? `${n}.IsDropped` : 'False'}, 2, TMIf2(${s.drop ? `${n}.IsDropped` : 'False'}, 1, 0))`)));
  ev.push('End Sub');
  // per ball, multiplier lamps, shoot again, flippers, game over
  // inserts with an attract pattern of their own put on a show from the moment the table opens
  ev.push('Sub TMRulesInit()', `    Dim l: For Each l In AllLamps: l.State = ${(L.inserts || []).some((m) => m.attract) ? 2 : 0}: Next`, 'End Sub');
  ev.push('Sub TMRulesNewBall()', '    Dim l: For Each l In AllLamps: l.State = 0: Next',
    ...sets.map((s) => `    tmSet${s.name}.RemoveAll`),
    ...(skillSet ? [`    tmSkillLane = Array(${skillSet.members.map((m) => `"${m}"`).join(', ')})(Int(Rnd * ${skillSet.members.length})): tmSkillLive = True: TMEvent "SKILL SHOT LIT"`] : []),
    ...sets.map((s) => `    TMLamps${s.name}`),
    `    tmHotValue = ${R.hot_start}: TMPickHot`, '    TMRulesMultLamps', 'End Sub');
  ev.push('Sub TMRulesMultLamps()', ...[2, 3, 4, 5].filter((k) => has(`L_Mult${k}`)).map((k) => `    L_Mult${k}.State = TMIf2(tmMult >= ${k}, 1, 0)`), 'End Sub');
  ev.push('Sub TMRulesShootAgain(ByVal s)', '    If s = 0 And CLng(0 & tmExtra(TMPlayerIdx())) > 0 Then s = 1   \' an extra ball is waiting', ...(has('L_ShootAgain') ? ['    L_ShootAgain.State = s'] : []), '    TMBgSet 41, TMIf2(s > 0, 1, 0)', 'End Sub');
  // tilt: every flipper drops (the keys stay dead until the next ball)
  ev.push('Sub TMFlippersDown()', '    leftDown = False: rightDown = False', ...L.flippers.map((f) => `    ${flipCall(f, false)}`), 'End Sub');
  ev.push('Sub TMRulesFlipper(ByVal d)', '    If gameOver And Not tmTest Then Exit Sub', ...sets.filter((s) => s.lane_change !== false && s.members.every((m) => L.rollovers.some((r) => r.name === m))).map((s) => `    TMShift${s.name} d`), 'End Sub');
  ev.push("Sub TMRulesGameOver()", "    Dim l: For Each l In AllLamps: l.State = 2: Next ' attract: every insert blinks", '    TMResetBanks', 'End Sub');
  // raises any bank with a target down (game over, game start); the bank's reset timer plays the reset sound
  // test helpers: knock one target of each bank down; count the targets still down
  // props riding drop targets (models[].follow_drop): each tick, ease the prop's TransZ toward its target's state, so
  // it sinks with the target (drop_by: far enough to hide the whole prop under the playfield) and rises again on reset, whatever set IsDropped
  const riders = (L.models || []).filter((m) => m.follow_drop);
  const twins = banks.filter((b) => b.both_sides).flatMap((b) => b.names);
  ev.push(...twins.map((n) => `Sub ${n}_in_Hit(): If Not ${n}.IsDropped Then ${n}_Hit\nEnd Sub`));
  if (riders.length) ev.push('Sub TMPropDrop_Timer()', '    Dim g', ...twins.map((n) => `    If ${n}_in.IsDropped <> ${n}.IsDropped Then ${n}_in.IsDropped = ${n}.IsDropped`), ...riders.flatMap((m) => [
    `    g = 0: If ${m.follow_drop}.IsDropped Then g = -${m.drop_by ?? 60}`,
    `    If ${m.name}.TransZ > g Then`, `        ${m.name}.TransZ = TMIf2(${m.name}.TransZ - 8 < g, g, ${m.name}.TransZ - 8)`,
    `    ElseIf ${m.name}.TransZ < g Then`, `        ${m.name}.TransZ = TMIf2(${m.name}.TransZ + 4 > g, g, ${m.name}.TransZ + 4)`, '    End If']), 'End Sub');
  // models[].glow_on (2026-12-23, Gemstone cave gems): a switch in the list makes the prop glow (BlendDisableLighting up to 2.5),
  // fading back over about a second. Called from TMSwitch, so it adds no score and changes no rule. tmGemHits counts glows for tests.
  const glow = (L.models || []).filter((m) => (m.glow_on || []).length);
  const gb = (m) => ((L.gems?.list || []).some((g) => g.model === m.name) ? `TMGemRest("${m.name}", ${m.disable_lighting ?? 0})` : m.disable_lighting ?? 0);
  ev.push('Dim tmGemHits: Set tmGemHits = CreateObject("Scripting.Dictionary")', 'Sub TMGemGlowHit(ByVal n)', ...glow.map((m) =>
    `    If InStr(" ${m.glow_on.join(' ')} ", " " & n & " ") > 0 Then ${m.name}.BlendDisableLighting = 2.5: tmGemHits("${m.name}") = tmGemHits("${m.name}") + 1: TMGemGlow.Enabled = True`), 'End Sub');
  ev.push('Function TMGemLevels()', '    TMGemLevels = ""', ...glow.map((m) => `    TMGemLevels = TMGemLevels & "${m.name}=" & CLng(0 & tmGemHits("${m.name}")) & "/" & FormatNumber(${m.name}.BlendDisableLighting, 2) & " "`), 'End Function');
  if (glow.length) ev.push('Sub TMGemGlow_Timer()', '    Dim busy: busy = False', ...glow.flatMap((m) => [
    `    If ${m.name}.BlendDisableLighting > ${gb(m)} + 0.01 Then ${m.name}.BlendDisableLighting = TMIf2(${m.name}.BlendDisableLighting * 0.93 < ${gb(m)}, ${gb(m)}, ${m.name}.BlendDisableLighting * 0.93): busy = True`]),
    '    If Not busy Then TMGemGlow.Enabled = False', 'End Sub');
  ev.push('Sub TMDropOnePerBank()', ...banks.map((b) => `    ${b.names[0]}.IsDropped = True`), 'End Sub');
  ev.push('Function TMDroppedCount()', '    TMDroppedCount = 0', ...banks.flatMap((b) => b.names.map((n) => `    If ${n}.IsDropped Then TMDroppedCount = TMDroppedCount + 1`)), 'End Function');
  // half-finished banks belong to the player who hit them (user 2026-12-23: player one's progress must never help player two): saved
  // when a ball ends, put back on that player's next ball. Not pen gates and barriers: those go back up by their own rules.
  const kept = banks.filter((b) => !b.pen_gate && b.auto_reset !== false && !b.behind && !backOf(b));
  ev.push('Dim tmBankDown: Set tmBankDown = CreateObject("Scripting.Dictionary")',
    'Sub TMBankSave()', '    Dim p, full: p = TMPlayerIdx()', ...kept.flatMap((b) => [`    full = ${b.names.map((n) => n + '.IsDropped').join(' And ')}`,
      ...b.names.map((n) => `    tmBankDown(p & "${n}") = CBool(${n}.IsDropped And Not full)`)]), 'End Sub',
    'Sub TMBankRestore()', '    Dim p: p = TMPlayerIdx()', ...kept.flatMap((b) => [`    ${b.name}Reset.Enabled = False`,
      ...b.names.map((n) => `    ${n}.IsDropped = CBool(tmBankDown(p & "${n}"))`)]), 'End Sub',
    'Sub TMBankNewGame(): tmBankDown.RemoveAll: End Sub');
  ev.push('Sub TMResetBanks()', ...banks.map((b) => `    If ${b.names.map((n) => n + '.IsDropped').join(' Or ')} Then ${b.name}Reset.Enabled = True`), 'End Sub');

  return [
    `' ${L.table.title || T}: generated by TableMaker from ${L.table.source || 'its layout JSON'}. Do not edit; edit the layout and regenerate.`,
    core, cab, require('./trough.cjs').troughScript(L).module, mod('switches.vbs'), game, highscore, awards, require('./displays.cjs').displaysScript(L, mod), require('./pup.cjs').pupScript(L, mod, R.bonus_unit), fleep, P.module,
    "' ---- generated from the layout: switch events and rules ----", ...ev, '',
  ].join('\n');
}

function G_side(c, cx) {
  const xs = c.points.map((p) => p[0]);
  return (Math.min(...xs) + Math.max(...xs)) / 2 < cx ? 'Left' : 'Right';
}

module.exports = { tableScript, RULES };
