'use strict';
// "displays": { "pup": { "pack": "gemcavern2", "pieces": "tables/gemcavern2/score-screen", "font": "...", "gems": [left to right] } }
// The full-picture score screen (modules/pup.vbs). The pieces folder has places.json and pieces/*.png; writePack puts the pack together in
// build/pup/<pack>, to copy into PinUPSystem/PUPVideos. "force": true skips the check of PinUP's screen setup and also runs in tests.
const fs = require('node:fs'), path = require('node:path'), { gemSteps } = require('./gems.cjs');
const COLORS = { DIAMOND: [225, 246, 255], OPAL: [255, 225, 240], SAPPHIRE: [150, 180, 255], EMERALD: [140, 255, 165], TOPAZ: [255, 225, 110], AMETHYST: [225, 160, 255], RUBY: [255, 120, 120] };

function pupScript(L, mod, bonusUnit) {
  const p = (L.displays || {}).pup;
  if (!p) return ["' ---- no PuP score screen on this table (layout displays.pup) ----", 'Dim pupOn: pupOn = False', 'Function PupInit(): PupInit = False: End Function', 'Sub PupUpdate(): End Sub', 'Sub PupTick(): End Sub', 'Sub TMBgGems(): End Sub', ''].join('\n');
  const pl = JSON.parse(fs.readFileSync(path.join(__dirname, '..', p.pieces, 'places.json'))), at = (n) => { const [x, y, w, h] = pl.places[n]; return `${x + w / 2}, ${y + h / 2}, ${w}, ${h}`; };
  const list = (L.gems && L.gems.list) || [], names = p.gems || list.map((g) => g.name), rgb = (n) => `RGB(${(COLORS[n] || [255, 232, 160]).join(', ')})`;
  // how far each gem is: hits so far, by what wins it
  const hits = names.map((n) => {
    const i = list.findIndex((g) => g.name === n), g = list[i]; if (i < 0) return null;
    const s = gemSteps(L, g); return { i, g, ...s, ...(s.bank ? { expr: `PupDown_${s.bank.name}()` } : {}) };
  });
  const pic = (n) => `gem_${n.toLowerCase()}_`;
  const layout = [`Dim PupGemNames, PupGemCol: PupGemNames = Array(${names.map((n) => `"${n}"`).join(', ')}): PupGemCol = Array(${names.map(rgb).join(', ')})`,
    'Sub PupLayout()', '    Dim i',
    '    PupNewPic "Rail": PupNewPic "Cart": PupNewPic "Ruby": PupNewPic "MsgGem": PupNewPic "Title"',
    ...names.map((_, k) => `    PupNewPic "Gem${k}"`), '    For i = 0 To 10: PupNewPic "Dg" & i: Next',
    '    PupNewText "Top", 40, RGB(238, 226, 200), 960, 42: PupNewText "Msg", 120, RGB(255, 232, 160), 960, 190: PupNewText "MsgR", 120, RGB(255, 232, 160), 1080, 190',
    '    PupNewText "Hint", 40, RGB(255, 208, 90), 960, 706', '    PupNewText "Ball", 36, RGB(238, 226, 200), 326, 1022: PupNewText "Bonus", 36, RGB(238, 226, 200), 960, 1022: PupNewText "Credits", 36, RGB(238, 226, 200), 1594, 1022',
    '    PupNewText "Pl1", 42, RGB(238, 226, 200), 169, 420: PupNewText "Pl2", 42, RGB(238, 226, 200), 169, 586: PupNewText "Pl3", 42, RGB(238, 226, 200), 1751, 420: PupNewText "Pl4", 42, RGB(238, 226, 200), 1751, 586', 'End Sub',
    ...hits.filter((h) => h && h.bank).flatMap(({ bank }) => [`Function PupDown_${bank.name}()   ' targets down`, `    PupDown_${bank.name} = ${(bank.names || Array.from({ length: bank.count }, (_, k) => `${bank.name}_${k + 1}`)).map((n) => `Abs(${n}.IsDropped)`).join(' + ')}`, 'End Function']),
    ...[['Sub PupGems()', (n, k) => `    PupPic "Gem${k}", "${pic(n)}" & k, ${at(pic(n) + '0')}, 1`], ['Sub TMBgGems()   \' the same steps on the B2S panel: lamps 70 and up, the value is the step', (n, k) => `    TMBgSet ${70 + k}, k`]].flatMap(([head, show]) => [head, '    Dim p, k: p = TMPlayerIdx()', ...names.flatMap((n, k) => (hits[k] ? [`    k = ${hits[k].expr}: If k > ${hits[k].of - 1} Then k = ${hits[k].of - 1}`, `    If CBool(tmGemDone(p, ${hits[k].i})) Then k = ${hits[k].of}`, show(n, k)] : [])), 'End Sub']),
    "' the line under the window: what to do now", 'Function PupHint()', '    Dim p, n: p = TMPlayerIdx()', ...(L.skill ? ['    If (pupCartSeen Or (tmHasMatrix And tmInLane)) And tmCartOn Then PupHint = "SKILL SHOT: DROP THE RUBY IN THE CART": Exit Function'] : []),
    ...(L.lock ? ['    If tmMBActive Then PupHint = TMIf2(tmSuperLit, "SUPER JACKPOT: CENTER SHOT", "MULTIBALL: SIDE RAMPS PAY JACKPOTS"): Exit Function'] : []),
    ...(L.cave && L.cave.modes.some((m) => m.pays) ? ['    If tmCaveMode >= 0 Then PupHint = "CAVE-IN: NEXT CAVE OR RAMP " & TMFmt(tmCavePay): Exit Function'] : []),
    ...(L.lock ? ['    If CBool(tmLockLit(p)) Then PupHint = "CENTER SHOT LOCKS BALL " & (CLng(0 & tmLocked(p)) + 1): Exit Function'] : []),
    ...names.flatMap((n, k) => { const h = hits[k], how = (p.hints || {})[n]; return h && how ? [`    If Not CBool(tmGemDone(p, ${h.i})) Then n = ${h.of} - ${h.expr}: PupHint = "${how}: " & n & " MORE FOR THE ${n}": Exit Function`] : []; }),
    ...(L.gems ? ['    PupHint = TMIf2(TMGemAll(), "ALL SEVEN GEMS WON", "GREEN TARGETS LIGHT THE LOCK")'] : ['    PupHint = ""']), 'End Function'];
  const cart = L.skill ? [
    '    Dim t, x, y, f, k, on1: If tmInLane Then pupLaneT = GameTime',
    "    ' only with a ball waiting on the plunger, and after the launch until the ruby has landed",
    '    on1 = tmCartT0 > 0 And Not gameOver: If on1 Then on1 = TMIf2(tmCartOn, GameTime - pupLaneT < 300, GameTime - tmCartRel < 1800)',
    '    If tmHasMatrix Then on1 = False: If tmInLane <> pupLaneWas Then pupLaneWas = tmInLane: PupUpdate   \' the cart is on the matrix; only the hint line here', '    If Not on1 Then', '        If pupCartSeen Then pupCartSeen = False: PupPic "Cart", "cart", -300, 482, 330, 244, 0: PupPic "Ruby", "ruby", 960, 408, 190, 190, 0: PupPic "Rail", "rail", 960, 620, 1242, 46, 0: PupUpdate',
    '        Exit Sub', '    End If',
    '    If Not pupCartSeen Then pupCartSeen = True: PupUpdate: PupPic "Rail", "rail", 960, 620, 1242, 46, 1',
    `    t = (GameTime - tmCartT0) / ${L.skill.pass_ms || 2000}: x = 339 + (-165 + 1260 * t) * 1.294: y = 408`,
    '    If Not tmCartOn Then', '        f = (GameTime - tmCartRel) / 400: If f > 1 Then f = 1', '        y = 408 + 82 * f * f',
    '        If f >= 1 And tmCartRes <> "right" Then y = 575', '    End If',
    "    ' only the part inside the window (339 to 1581): pictures cut every 33", '    k = 10', '    If x - 165 < 339 Then k = Int((x + 165 - 339) / 33): If k > 0 Then PupPic "Cart", "cart_l" & k, x + 165 - 16.5 * k, 483, 33 * k, 244, 1',
    '    If x + 165 > 1581 Then k = Int((1581 - x + 165) / 33): If k > 0 Then PupPic "Cart", "cart_r" & k, x - 165 + 16.5 * k, 483, 33 * k, 244, 1',
    '    If k <= 0 Then PupPic "Cart", "cart", 960, 483, 330, 244, 0', '    If k >= 10 Then PupPic "Cart", "cart", x, 483, 330, 244, 1', '    PupPic "Ruby", "ruby", TMIf2(Not tmCartOn And f >= 1 And tmCartRes = "right", x, 960), y, 190, 190, TMIf2(k > 0, 1, 0)   \' no cart in the window, no ruby (user)'] : [];
  return mod('pup.vbs').replace('{{PUP_PACK}}', p.pack).replace('{{PUP_FORCE}}', p.force ? 'True' : 'False').replace('{{PUP_FONT}}', p.font || 'Palatino Linotype').replace('{{BONUS_UNIT}}', bonusUnit).replace('{{PUP_LAYOUT}}', () => layout.join('\n')).replace('{{PUP_CART}}', () => cart.join('\n'));
}

function writePack(L, outDir) {
  const p = (L.displays || {}).pup; if (!p) return null;
  const src = path.join(__dirname, '..', p.pieces, 'pieces'), d = path.join(outDir, 'pup', p.pack); fs.rmSync(d, { recursive: true, force: true });
  for (const f of ['Background', 'PuPOverlays']) fs.mkdirSync(path.join(d, f), { recursive: true });
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(d, f === 'background.png' ? 'Background' : 'PuPOverlays', f));
  const w = (f, l) => fs.writeFileSync(path.join(d, f), l.join('\r\n') + '\r\n');
  if (p.matrix_choice) {   // with an LED matrix the cart runs there, not here
    w('I have a matrix.bat', ['@echo off', 'echo yes> "%~dp0has-matrix.txt"', 'if exist "%~dp0has-matrix.txt" (echo Done. The mine cart plays on your LED matrix only.) else (echo That did not work: this folder cannot be written to.)', 'pause']);
    w('No matrix.bat', ['@echo off', 'if exist "%~dp0has-matrix.txt" del "%~dp0has-matrix.txt"', 'if exist "%~dp0has-matrix.txt" (echo That did not work: has-matrix.txt could not be removed.) else (echo Done. The mine cart plays on the score screen.)', 'pause']);
  }
  w('playlists.pup', ['ScreenNum,Folder,Des,AlphaSort,RestSeconds,Volume,Priority', '0,Background,,1,0,0,0', '0,PuPOverlays,,1,0,0,0']);
  w('screens.pup', ['ScreenNum,ScreenDes,PlayList,PlayFile,Loopit,Active,Priority,CustomPos', '0,Topper,,,0,Off,,', '1,DMD,,,0,Off,,', '2,Backglass,,,0,Off,,', '3,Playfield,,,0,Off,,', '4,Music,,,0,Off,,', `5,FullDMD,,,0,ForceOn,,${p.custom_pos ? `"${p.custom_pos}"` : ''}`]);
  w('triggers.pup', ['ID,Active,Descript,Trigger,ScreenNum,PlayList,PlayFile,Volume,Priority,Length,Counter,RestSeconds,Loop,Defaults']);
  return d;
}
module.exports = { pupScript, writePack };
