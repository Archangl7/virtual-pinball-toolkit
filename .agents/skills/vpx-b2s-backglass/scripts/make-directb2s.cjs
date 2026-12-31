#!/usr/bin/env node
// Builds a working .directb2s backglass (temporary art) and a matching .res screen file from a small JSON spec.
// Usage: node make-directb2s.cjs <spec.json> <out-dir> <base-name>
//   writes <out-dir>/<base-name>.directb2s, <base-name>.res, and preview PNGs in <out-dir>/art/.
// The format follows B2S Server's own loader (vpinball/b2s-backglass formBackglass.vb LoadB2SData):
//   required root children Name, TableType, DMDType, GrillHeight; Bulb needs ID, Name, Parent, Intensity, InitialState,
//   Visible, LocX/LocY/Width/Height, Image (base64 image bytes) and B2SID (+B2SValue) or RomID+RomIDType;
//   Score needs Parent, ID, ReelType ("Dream7LED8" = 8-segment Dream7 LEDs), ReelLitColor/ReelDarkColor ("R.G.B"),
//   Glow, Thickness, Shear (value/100), Digits, Spacing, LocX/LocY/Width/Height; B2SPlayerNo links B2SSetScorePlayer n.
// A Bulb with B2SID n lights when the script calls Controller.B2SSetData n, v (v = B2SValue when B2SValue > 0).
// Static text (no lamp) goes in labels[]: {text, x, y, w, h, color, size}.
// Art mode: give artDark and artLit (two same-size PNGs, every lamp off / on, paths relative to the spec). The dark
// image becomes the backglass and each bulb's image is cut from the lit one at its x/y/w/h, so no boxes or text are
// drawn. bulbs may then come from bulbsFile and scores from scoresFile (JSON arrays); bulb.initial 1 starts it lit.
// The EM helpers use fixed IDs: PlayerUp 30, CanPlay 31, BallInPlay 32, Tilt 33, Match 34, GameOver 35 (Server.vb).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [specFile, outDir, base] = process.argv.slice(2);
if (!specFile || !outDir || !base) { console.error('usage: make-directb2s.cjs <spec.json> <out-dir> <base-name>'); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const rel = p => path.resolve(path.dirname(specFile), p);
const readList = (o) => { for (const [k, fk] of [['bulbs', 'bulbsFile'], ['scores', 'scoresFile']]) if (o[fk]) o[k] = JSON.parse(fs.readFileSync(rel(o[fk]), 'utf8').replace(/^\uFEFF/, '')); o.bulbs = o.bulbs || []; o.scores = o.scores || []; };
readList(spec);
// Optional B2S DMD panel (art mode only): spec.dmd = { width, height, artDark, artLit, bulbsFile, scoresFile }. B2S shows it
// in its own window (DMDType 3) at the .res DMD size and place (res.dmdW/H/X/Y, X/Y from the backglass screen's corner).
// Its lamps and score displays take Parent="DMD"; B2S IDs are shared with the backglass (one B2SSetData drives both).
const dmd = spec.dmd || null;
if (dmd) readList(dmd);
const artMode = !!(spec.artDark && spec.artLit);
const W = spec.width, H = spec.height, art = path.resolve(outDir, 'art');
fs.mkdirSync(art, { recursive: true });
const esc = s => String(s).replace(/'/g, "''");
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const col = (h, k = 1) => { const [r, g, b] = rgb(h).map(v => Math.round(v * k)); return `([System.Drawing.Color]::FromArgb(255,${r},${g},${b}))`; };
// One PowerShell run draws every image with System.Drawing (no extra software needed).
let ps = artMode ? '' : `$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
function Text($g,$t,$x,$y,$w,$h,$c,$size,$bold){ $st=if($bold){[System.Drawing.FontStyle]::Bold}else{[System.Drawing.FontStyle]::Regular}; $f=New-Object System.Drawing.Font('${esc(spec.font || 'Arial Black')}',([single]$size),$st,([System.Drawing.GraphicsUnit]::Pixel)); $sf=New-Object System.Drawing.StringFormat; $sf.Alignment='Center'; $sf.LineAlignment='Center'; $b=New-Object System.Drawing.SolidBrush $c; $g.DrawString($t,$f,$b,(New-Object System.Drawing.RectangleF $x,$y,$w,$h),$sf); $f.Dispose(); $b.Dispose() }
function Box($g,$x,$y,$w,$h,$fill,$edge){ $b=New-Object System.Drawing.SolidBrush $fill; $g.FillRectangle($b,$x,$y,$w,$h); $p=New-Object System.Drawing.Pen $edge,3; $g.DrawRectangle($p,$x,$y,$w,$h); $b.Dispose(); $p.Dispose() }
function NewG($bmp){ $g=[System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode='AntiAlias'; $g.TextRenderingHint='AntiAliasGridFit'; $g }
$bg=New-Object System.Drawing.Bitmap ${W},${H}; $g=NewG $bg; $g.Clear(${col(spec.background)})
Text $g '${esc(spec.title)}' 0 ${spec.titleY ?? 30} ${W} ${spec.titleH ?? 170} ${col(spec.titleColor)} ${spec.titleSize ?? 130} $true
Text $g '${esc(spec.subtitle || '')}' 0 ${(spec.titleY ?? 30) + (spec.titleH ?? 170)} ${W} 50 ${col(spec.titleColor, 0.6)} 34 $false
`;
if (!artMode) for (const l of spec.labels || []) ps += `Text $g '${esc(l.text)}' ${l.x} ${l.y} ${l.w} ${l.h} ${col(l.color)} ${l.size || Math.round(l.h * 0.5)} $true
`;
if (!artMode) for (const s of spec.scores) ps += `Box $g ${s.x - 12} ${s.y - 12} ${s.w + 24} ${s.h + 24} ${col('#000000')} ${col(spec.frameColor)}
`;
if (!artMode) for (const b of spec.bulbs) ps += `Box $g ${b.x} ${b.y} ${b.w} ${b.h} ${col(b.color, 0.12)} ${col(b.color, 0.3)}
Text $g '${esc(b.text)}' ${b.x} ${b.y} ${b.w} ${b.h} ${col(b.color, 0.28)} ${Math.round(b.h * (b.textScale || 0.5))} $true
`;
if (!artMode) ps += `$bg.Save('${esc(path.join(art, 'backglass.png'))}'); $g.Dispose()
$lit=New-Object System.Drawing.Bitmap $bg; $gl=NewG $lit
`;
if (!artMode) spec.bulbs.forEach((b, i) => { ps += `$bb=New-Object System.Drawing.Bitmap ${b.w},${b.h}; $g=NewG $bb
Box $g 0 0 ${b.w - 1} ${b.h - 1} ${col(b.color, 0.45)} ${col(b.color)}
Text $g '${esc(b.text)}' 0 0 ${b.w} ${b.h} ${col('#ffffff')} ${Math.round(b.h * (b.textScale || 0.5))} $true
$bb.Save('${esc(path.join(art, `bulb${i + 1}.png`))}'); $gl.DrawImage($bb,${b.x},${b.y}); $g.Dispose(); $bb.Dispose()
`; });
if (artMode) ps = `$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$bg=[System.Drawing.Image]::FromFile('${esc(rel(spec.artDark))}'); $bg.Save('${esc(path.join(art, 'backglass.png'))}'); $lit=New-Object System.Drawing.Bitmap ([System.Drawing.Image]::FromFile('${esc(rel(spec.artLit))}'))
` + (dmd ? `$dbg=[System.Drawing.Image]::FromFile('${esc(rel(dmd.artDark))}'); $dbg.Save('${esc(path.join(art, 'dmd.png'))}'); $dlit=New-Object System.Drawing.Bitmap ([System.Drawing.Image]::FromFile('${esc(rel(dmd.artLit))}'))
` + dmd.bulbs.map((b, i) => b.image ? '' : `$dlit.Clone((New-Object System.Drawing.Rectangle ${b.x},${b.y},${b.w},${b.h}),$dlit.PixelFormat).Save('${esc(path.join(art, `dmdbulb${i + 1}.png`))}')`).join('\n') + '\n' : '') + spec.bulbs.map((b, i) => b.image ? '' : `$lit.Clone((New-Object System.Drawing.Rectangle ${b.x},${b.y},${b.w},${b.h}),$lit.PixelFormat).Save('${esc(path.join(art, `bulb${i + 1}.png`))}')`).join('\n') + '\n';
ps += `$lit.Save('${esc(path.join(art, 'preview-all-lit.png'))}'); $th=New-Object System.Drawing.Bitmap $bg,320,${Math.round(320 * H / W)}; $th.Save('${esc(path.join(art, 'thumb.png'))}')
`;
execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: 'inherit' });
// a lamp with its own picture (bulb.image, relative to the spec) instead of a piece of artLit: several steps in one place, told apart by value
for (const [list, img] of [[spec.bulbs, 'bulb'], [dmd ? dmd.bulbs : [], 'dmdbulb']]) list.forEach((b, i) => { if (b.image) fs.copyFileSync(rel(b.image), path.join(art, `${img}${i + 1}.png`)); });
const b64 = f => fs.readFileSync(path.join(art, f)).toString('base64');
const x = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const c3 = h => rgb(h).join('.');
let id = 0;
const bulbXml = (list, parent, img) => list.map((b, i) => `    <Bulb ID="${++id}" Parent="${parent}" Name="${x(b.name)}" B2SID="${b.b2sid}" B2SValue="${b.value || 0}" InitialState="${b.initial ? 1 : 0}" DualMode="0" Intensity="1" LightColor="255.255.255" DodgeColor="255.255.255" IlluMode="0" Visible="1" LocX="${b.x}" LocY="${b.y}" Width="${b.w}" Height="${b.h}" IsImageSnippit="0" ZOrder="1" Image="${b64(`${img}${i + 1}.png`)}" />`).join('\n');
const bulbs = [bulbXml(spec.bulbs, 'Backglass', 'bulb'), dmd ? bulbXml(dmd.bulbs, 'DMD', 'dmdbulb') : ''].filter(Boolean).join('\n');
let digit = 1;
const scoreXml = (list, parent) => list.map(s => { const r = `    <Score Parent="${parent}" ID="${++id}" ReelType="Dream7LED8" ReelLitColor="${c3(s.lit || spec.ledLit)}" ReelDarkColor="${c3(s.dark || spec.ledDark)}" Glow="${spec.ledGlow ?? 800}" Thickness="${spec.ledThickness ?? 1600}" Shear="${spec.ledShear ?? 7}" Digits="${s.digits}" Spacing="${s.spacing ?? 20}" DisplayState="0" B2SStartDigit="${digit}" B2SScoreType="0" B2SPlayerNo="${s.player}" LocX="${s.x}" LocY="${s.y}" Width="${s.w}" Height="${s.h}" />`; digit += s.digits; return r; }).join('\n');
const scores = [scoreXml(spec.scores, 'Backglass'), dmd ? scoreXml(dmd.scores, 'DMD') : ''].filter(Boolean).join('\n');
const nScores = spec.scores.length + (dmd ? dmd.scores.length : 0);
const xml = `<?xml version="1.0" encoding="utf-8"?>
<DirectB2SData Version="1.2">
  <Name Value="${x(spec.name)}" />
  <TableType Value="1" />
  <DMDType Value="${dmd ? 3 : 1}" />
  <GrillHeight Value="0" Small="0" />
  <DualBackglass Value="0" />
  <NumberOfPlayers Value="${Math.min(4, nScores)}" />
  <Author Value="${x(spec.author || '')}" />
  <Illumination>
${bulbs}
  </Illumination>
  <Scores ReelRollingDirection="0" ReelRollingInterval="2">
${scores}
  </Scores>
  <Images>
    <ThumbnailImage Value="${b64('thumb.png')}" />
    <BackglassImage Value="${b64('backglass.png')}" FileName="backglass.png" />${dmd ? `\n    <DMDImage Value="${b64('dmd.png')}" FileName="dmd.png" />` : ''}
  </Images>
</DirectB2SData>
`;
fs.writeFileSync(path.join(outDir, base + '.directb2s'), xml);
// .res: B2S Server reads <backglass-name>.res before the global ScreenRes.txt (B2SScreen.vb). Written only when the spec
// has res: by convention screens are placed once in the cabinet's global ScreenRes.txt, and a .res is an override.
const r = spec.res;
if (r) fs.writeFileSync(path.join(outDir, base + '.res'), [r.playfieldW, r.playfieldH, r.backglassW, r.backglassH, r.backglassScreen, r.backglassX, r.backglassY, r.dmdW || 0, r.dmdH || 0, r.dmdX || 0, r.dmdY || 0, 0].join('\r\n') + '\r\n');
console.log(`wrote ${base}.directb2s${r ? '' : ' (no .res: placement from the global ScreenRes.txt)'} (${spec.bulbs.length} bulbs, ${spec.scores.length} score displays${dmd ? `; DMD panel: ${dmd.bulbs.length} bulbs, ${dmd.scores.length} score displays` : ''})${r ? ` and ${base}.res` : ''}`);
