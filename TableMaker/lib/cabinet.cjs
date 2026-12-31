'use strict';
// Cabinet feedback (DOF/MX) for every generated table: the standard event interface, the script module that sends the
// events through B2S, and default DOF effects made from the layout.
//
// Sources: ex46/ex53 (controller.vbs, LoadEM, SendCabinetEvent and the E101-E150 numbers, which stay as they are);
// a community table builder's "VPX table building guide" (2026-12-15): two events per hit so solenoids and LEDs can be mapped
// apart (1xx mechanical, 2xx = 1xx + 100 lighting), flipper events off on tilt and game over, the layer bands and the
// 96x16 matrix recipes; a community table builder's dof-hd-matrix-effects skill (E codes for no-ROM tables, Config Tool import limits).
// Path: script -> controller.vbs DOF -> B2S.Server B2SSetData -> B2S DOF plugin -> DirectOutput (E<code> triggers).
// Part events: every switch part also sends its own code (400 + n) so an effect can sit at that part's place.
const fs = require('node:fs');
const path = require('node:path');

// The standard events. 101-150 keep the ex53 numbers; the rest are new (2026-12-18).
const EVENTS = [
  ['FlipperLeft', 101, 'held'], ['FlipperRight', 102, 'held'], ['SlingLeft', 103], ['SlingRight', 104], ['Drain', 105],
  ['Pop1', 106], ['Pop2', 107], ['Pop3', 108], ['Pop4', 109], ['Spinner', 110], ['Kicker', 111], ['DropTarget', 112],
  ['BankComplete', 113], ['Ramp', 114], ['Subway', 115], ['Target', 116], ['Rollover', 117], ['LaneSet', 118],
  ['Launch', 119], ['Award', 120], ['GameStart', 121], ['BallSaved', 122], ['HighScore', 123], ['SkillShot', 124],
  ['HotShot', 125], ['GameOver', 126], ['Multiball', 127], ['Jackpot', 128], ['Loop', 129], ['Milestone1', 130], ['Milestone2', 131], ['Milestone3', 132],
  ['Milestone4', 133], ['Milestone5', 134], ['Dynamite', 135], ['CaveIn', 136], ['LoopBack', 137], ['ExtraBall', 138],   // LoopBack: a loop that came in from the right
  ['Attract', 150, 'held'],
  // the timed skill shot (lib/gems.cjs): the cart starts a pass, then how it ended. 140-146 gems won and 155-162 gem hits are numbers in the layout
  ['SkillCart', 151], ['SkillRight', 152], ['SkillSoon', 153], ['SkillLate', 154],
].map(([name, code, kind]) => ({ name, code, kind: kind || 'pulse' }));
const MILESTONES = [10000, 25000, 50000, 100000, 250000];
const ev = (n) => EVENTS.find((e) => e.name === n).code;

function cabinetOn(L) { return !(L.cabinet && L.cabinet.enabled === false); }
function gameName(L) { return (L.cabinet && L.cabinet.game_name) || L.table.name.toLowerCase().slice(0, 31); }

// Switch parts that get a part code, in a fixed order, with their place (x and y as 0-100 of the playfield).
function parts(L) {
  const W = L.table.width ?? 952, H = L.table.height ?? 2100;
  const at = (c) => {
    const p = c.points ? c.points.reduce((a, q) => [a[0] + q[0] / c.points.length, a[1] + q[1] / c.points.length], [0, 0]) : [c.x, c.y];
    return { x: Math.round((p[0] / W) * 100), y: Math.round((p[1] / H) * 100) };
  };
  const list = [];
  const add = (c, kind, code) => list.push({ name: c.name, kind, code, part: 400 + list.length + 1, ...at(c) });
  const W2 = W / 2;
  for (const c of L.slingshots) add(c, 'sling', at(c).x < 50 ? ev('SlingLeft') : ev('SlingRight'));
  // pops: numbered left to right
  [...L.bumpers].sort((a, b) => a.x - b.x).forEach((c, i) => add(c, 'pop', ev('Pop1') + Math.min(i, 3)));
  for (const c of L.targets) add(c, c.drop ? 'drop' : 'target', c.drop ? ev('DropTarget') : ev('Target'));
  for (const c of L.rollovers.filter((r) => !r.lane)) add(c, 'rollover', ev('Rollover'));
  for (const c of L.kickers || []) add(c, 'scoop', ev('Kicker')); // appended last: other tables' part codes don't move
  void W2;
  return list;
}

// The VBScript module: event constants, B2S start and stop, CabEvent and CabPart.
function cabinetScript(L, mod) {
  const on = cabinetOn(L);
  const consts = EVENTS.map((e) => `Ev${e.name} = ${e.code}`);
  const lines = [];
  for (let i = 0; i < consts.length; i += 6) lines.push('Const ' + consts.slice(i, i + 6).join(', '));
  return mod('cabinet.vbs').replace('{{GAMENAME}}', gameName(L)).replace('{{B2SOFF}}', on ? 'False' : 'True')
    .replace('{{EVENT_CONSTS}}', lines.join('\n'))
    .replace('{{MILESTONES}}', `Array(${(L.cabinet?.milestones || MILESTONES).join(', ')})`);
}

// ---- default effects (DOF Config Tool / directoutputconfig strings) ----
// Toys of the user's cabinet (DOF\config, Cabinet6.xml): LedWizEquivalent 30 outputs 1 PF Right, 4 PF Left, 7 PF Back
// (32x8), 10 speakers (undercab 1x92), 13 HD matrix (96x16); directoutputconfig120 = Pinscape solenoids and shaker.
// Recipes from a community table builder's guide, pages 39-40; layer bands: -20..-1 ambient, 10-19 held, 20-49 frequent hits, 50-79 big
// moments, 80-99 strobes. Colours must be in the INI's colour list.
function effectStrings(L) {
  const P = parts(L);
  const has = (k) => P.some((p) => p.kind === k);
  const toy = () => { const layers = []; const n = {}; return { layers, add(t, band) { n[band] = (n[band] ?? band); layers.push(`${t} L${n[band]++}`); } }; };
  const E2 = (n) => `E${ev(n) + 100}`;
  const side = (s) => { // side strips: the left strip shows left events, the right one right events, both the big ones
    const t = toy();
    t.add(`${E2('Attract')} Dark_orange AFDEN30 AFMIN100 AFMAX400`, -5);
    t.add(`${E2(s === 'L' ? 'SlingLeft' : 'SlingRight')} White 120 AT65 AH35 FD100`, 20);
    for (const p of P.filter((p) => p.kind === 'pop' && (s === 'L' ? p.x < 50 : p.x >= 50))) t.add(`E${p.part} Yellow 150 AT${Math.max(0, p.y - 15)} AH30 FD120`, 25);
    t.add(`${E2('Launch')} White 80 AT0 AH100 ADU AS600 FD150`, 45);
    t.add(`${E2('BankComplete')} Gold 600 AT0 AH100 ADU AS250 FD200`, 50);
    t.add(`${E2('LaneSet')} Lime 600 AT0 AH100 ADU AS250 FD200`, 50);
    t.add(`${E2('GameStart')} Gold 300 AT0 AH100 ADU AS400 FD150`, 55);
    t.add(`${E2('Drain')} Red 500 FD400`, 60);
    t.add(`${E2('BallSaved')} Cyan 600 3`, 60);
    t.add(`${E2('GameOver')} Red 1200 AT0 AH100 ADD AS120 FD600`, 65);
    for (let i = 1; i <= 5; i++) t.add(`${E2('Milestone' + i)} Gold ${400 + i * 100} ${2 + i}`, 80);
    t.add(`${E2('SkillShot')} Lime 800 4`, 85);
    t.add(`${E2('HotShot')} Magenta 800 4`, 85);
    t.add(`${E2('HighScore')} Magenta 2500 5`, 90);
    return t.layers.join('/');
  };
  const matrix = (wide) => { // HD matrix and back matrix: part effects at the part's place
    const t = toy(), w = wide ? 8 : 12;
    t.add(`${E2('Attract')} Navy APS40 APD84 APC#000000`, -12);
    t.add(`${E2('Attract')} Blue AFDEN6 AFMIN400 AFMAX1200 AFFADE300`, -10);
    t.add(`${E2('SlingLeft')} Orange_red 100 AL0 AW100 AT0 AH100 ADR AS450 FD250`, 20);
    t.add(`${E2('SlingRight')} Orange_red 100 AL0 AW100 AT0 AH100 ADL AS450 FD250`, 20);
    for (const p of P) {
      const al = Math.max(0, Math.min(100 - w, p.x - w / 2));
      if (p.kind === 'pop') { t.add(`E${p.part} Dark_orange 40 FD300`, 33); t.add(`E${p.part} White 250 AL${al} AW${w * 2} AT0 AH100 SHPRoundPulse`, 34); }
      if (p.kind === 'target' || p.kind === 'drop') t.add(`E${p.part} ${p.kind === 'drop' ? 'Orange' : 'Yellow'} 80 AL${al} AW${w} AT0 AH100 FD300`, 26);
      if (p.kind === 'rollover') t.add(`E${p.part} Lime 100 AL${al} AW${w} AT0 AH100 ADD AS500 FD150`, 36);
    }
    t.add(`${E2('Launch')} White 80 AL0 AW100 AT0 AH100 ADU AS600 FD150`, 45);
    t.add(`${E2('BankComplete')} Gold 600 AL0 AW100 AT0 AH100 ADR AS250 FD200`, 50);
    t.add(`${E2('LaneSet')} Cyan 120 AL0 AW100 AT0 AH50 ADR AS350 FD200`, 52);
    t.add(`${E2('GameStart')} Gold 300 AL0 AW100 AT0 AH100 ADR AS300 FD200`, 55);
    t.add(`${E2('BallSaved')} Cyan 600 3`, 58);
    t.add(`${E2('Drain')} Red 1200 AL0 AW100 AT0 AH100 ADD AS120 FD600`, 60);
    t.add(`${E2('GameOver')} Dark_red 1500 FD400 AFDEN35 AFMIN60 AFMAX160`, 65);
    for (let i = 1; i <= 5; i++) t.add(`${E2('Milestone' + i)} Gold ${400 + i * 100} ${2 + i}`, 80);
    t.add(`${E2('SkillShot')} Lime 800 4`, 85);
    t.add(`${E2('HotShot')} Magenta 800 4`, 85);
    t.add(`${E2('HighScore')} Magenta 2500 5`, 90);
    return t.layers.join('/');
  };
  const under = () => {
    const t = toy();
    t.add(`${E2('Attract')} Dark_orange AT0 AH100 APS40 APD84 APC#000060`, -5);
    t.add(`${E2('Launch')} White 80 AT0 AH100 ADU AS600 FD150`, 45);
    t.add(`${E2('GameStart')} Gold 300 FD200`, 55);
    t.add(`${E2('Drain')} Red 500 FD400`, 60);
    t.add(`${E2('GameOver')} Red 1200 FD600`, 65);
    for (let i = 1; i <= 5; i++) t.add(`${E2('Milestone' + i)} Gold ${400 + i * 100} ${2 + i}`, 80);
    t.add(`${E2('HighScore')} Magenta 2500 5`, 90);
    return t.layers.join('/');
  };
  void has;
  // directoutputconfig30: one column per RGB toy. DOF counts three outputs for a column with colours and one for a column with 0, so an
  // empty toy is three zeros and a filled one has no zeros after it (extra zeros moved every later toy out of place, 2026-12-28).
  // Column 1 is the LEFT strip on the real machine and in most tables, though Cabinet6.xml calls that output "PF Right" (user, 2026-12-28).
  const rgb = (s) => (s && s !== '0' ? [s] : ['0', '0', '0']);
  const row30 = [side('L'), side('R'), matrix(true), under(), matrix(false)].flatMap(rgb);
  // directoutputconfig120 (Pinscape): the same column meaning as the ex53 staged row; mechanical (1xx) codes
  const pops = P.filter((p) => p.kind === 'pop');
  const popCol = (k) => pops.filter((p, i) => (k === 3 ? i === 0 : k === 6 ? i === pops.length - 1 && i > 0 : i > 0 && i < pops.length - 1)).map((p) => `E${p.code} 60 I48`);
  const row120 = [
    [`E${ev('BankComplete')} 300`, `E${ev('LaneSet')} 300`, `E${ev('HighScore')} 400`, `E${ev('Award')} 250`, `E${ev('SkillShot')} 300`, `E${ev('HotShot')} 300`].join('/'),
    [`E${ev('FlipperLeft')}`, `E${ev('SlingLeft')} 60 I48`].join('/'),
    [...popCol(3), `E${ev('DropTarget')} 60 I48`].join('/') || '0',
    [...popCol(4), `E${ev('Target')} 60 I48`].join('/') || '0',
    [`E${ev('FlipperRight')}`, `E${ev('SlingRight')} 60 I48`].join('/'),
    [...popCol(6), `E${ev('BankComplete')} 60 I48`].join('/') || '0',
    [`E${ev('Drain')} 60 I48`, `E${ev('GameOver')} 120 I48`].join('/'),
  ];
  return { row30: [gameName(L), ...row30].join(','), row120: [gameName(L), ...row120].join(','), parts: P };
}

// events.json: what the table sends, for effect designers and the Config Tool hand-over.
function eventsJson(L) {
  const { parts: P, row30, row120 } = effectStrings(L);
  return {
    game_name: gameName(L), enabled: cabinetOn(L),
    note: 'Each standard event is sent twice: E<code> (mechanical, for solenoids and the shaker) and E<code+100> (lighting). Part events E4xx carry a part\'s place (x, y: 0-100 of the playfield, x left to right, y top to bottom).',
    events: EVENTS.map((e) => ({ ...e, lighting: e.code + 100 })),
    milestones: L.cabinet?.milestones || MILESTONES,
    parts: P,
    dof: { directoutputconfig30: row30, directoutputconfig120: row120 },
  };
}

function writeCabinetFiles(L, dir) {
  const j = eventsJson(L);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'cabinet-events.json'), JSON.stringify(j, null, 2) + '\n');
  return j;
}

module.exports = { EVENTS, MILESTONES, cabinetOn, gameName, parts, cabinetScript, effectStrings, eventsJson, writeCabinetFiles };
