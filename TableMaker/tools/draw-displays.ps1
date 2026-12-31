# Draws a table's two B2S panels (temporary original art, drawn in code; nothing copied from other tables):
#   backglass (screen 2): a night scene with a title marquee, a medallion, feature inserts and a ring of chase bulbs;
#             the table script animates them (modules/displays.vbs).
#   fulldmd   (screen 3, the B2S "DMD" panel): four player scores, credits, match, ball and status lamps, and an
#             optional dark slot where the FlexDMD window sits (displays.flexdmd.mode "region").
# Writes bg-dark.png, bg-lit.png, bg-lamps.json, dmd-dark.png, dmd-lit.png, dmd-lamps.json, dmd-scores.json into -Out.
# Spec (JSON, written by lib/displays.cjs): title, seed, hue, balls, chase {first, count}, features [{name, text, b2sid}],
#   bg {w, h}, dmd {w, h, slot {x, y, w, h} or null}.
# Lamp IDs: PlayerUp 30 (value = player), BallInPlay 32 (value = ball), Tilt 33, Match 34, GameOver 35, ShootAgain 41,
#   Replay 45, Title 46 (starts lit), Medallion 47, features from the spec, chase bulbs chase.first ... first+count-1.
param([Parameter(Mandatory)][string]$Spec, [Parameter(Mandatory)][string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$CFG = Get-Content $Spec -Raw | ConvertFrom-Json
New-Item -ItemType Directory -Force $Out | Out-Null

function Hsv($h, $s, $v, $a = 255) { $h = (($h % 360) + 360) % 360; $c = $v * $s; $x = $c * (1 - [Math]::Abs((($h / 60) % 2) - 1)); $m = $v - $c
  $rgb = switch ([int][Math]::Floor($h / 60)) { 0 { $c, $x, 0 } 1 { $x, $c, 0 } 2 { 0, $c, $x } 3 { 0, $x, $c } 4 { $x, 0, $c } default { $c, 0, $x } }
  [Drawing.Color]::FromArgb($a, [int](($rgb[0] + $m) * 255), [int](($rgb[1] + $m) * 255), [int](($rgb[2] + $m) * 255)) }
function Dim($col, $k, $a = 255) { [Drawing.Color]::FromArgb($a, [int]($col.R * $k), [int]($col.G * $k), [int]($col.B * $k)) }
function RRect($x, $y, $w, $h, $r) { $p = New-Object Drawing.Drawing2D.GraphicsPath; $d = 2 * $r
  $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90); $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90); $p.CloseFigure(); $p }
function Txt($g, $t, $x, $y, $w, $h, $col, $size, $font = 'Arial Black') { $f = New-Object Drawing.Font($font, [single]$size, [Drawing.FontStyle]::Bold, [Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object Drawing.StringFormat; $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'; $sf.FormatFlags = 'NoWrap'; $b = New-Object Drawing.SolidBrush $col
  $g.DrawString($t, $f, $b, (New-Object Drawing.RectangleF $x, $y, $w, $h), $sf); $f.Dispose(); $b.Dispose() }
function FitSize($g, $t, $w, $max) { $s = $max; while ($s -gt 12) { $f = New-Object Drawing.Font('Arial Black', [single]$s, [Drawing.FontStyle]::Bold, [Drawing.GraphicsUnit]::Pixel); $m = $g.MeasureString($t, $f).Width; $f.Dispose(); if ($m -le $w) { break }; $s -= 4 }; $s }
function Glow($g, $cx, $cy, $r, $col, $alpha) { $p = New-Object Drawing.Drawing2D.GraphicsPath; $p.AddEllipse($cx - $r, $cy - $r, 2 * $r, 2 * $r)
  $b = New-Object Drawing.Drawing2D.PathGradientBrush $p; $b.CenterColor = [Drawing.Color]::FromArgb($alpha, $col.R, $col.G, $col.B); $b.SurroundColors = @([Drawing.Color]::FromArgb(0, $col.R, $col.G, $col.B)); $g.FillPath($b, $p); $b.Dispose(); $p.Dispose() }
function GlowRect($g, $x, $y, $w, $h, $col, $pad) { for ($i = $pad; $i -ge 1; $i--) { $a = [int](110 * (1 - $i / ($pad + 1))); $pen = New-Object Drawing.Pen ([Drawing.Color]::FromArgb($a, $col.R, $col.G, $col.B)), 2
  $p = RRect ($x - $i) ($y - $i) ($w + 2 * $i) ($h + 2 * $i) (12 + $i); $g.DrawPath($pen, $p); $p.Dispose(); $pen.Dispose() } }
function NewG($bmp) { $g = [Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'; $g }
$PAD = 14
function Add-Lamp($list, $name, $id, $value, $x, $y, $w, $h, $initial = 0) { [void]$list.Add([ordered]@{ name = $name; b2sid = $id; value = $value; initial = $initial; x = [int]$x; y = [int]$y; w = [int]$w; h = [int]$h }) }
# an insert lamp: dark when off, glowing with white text when lit; its lamp box includes the glow
function Insert($g, $list, $name, $text, $id, $value, $x, $y, $w, $h, $col, $lit, $size) {
  if ($lit) { GlowRect $g $x $y $w $h $col ($PAD - 2); $b = New-Object Drawing.SolidBrush (Dim $col 0.85); $tc = [Drawing.Color]::White }
  else { $b = New-Object Drawing.SolidBrush (Dim $col 0.16); $tc = Dim $col 0.45 }
  $path = RRect $x $y $w $h 12; $g.FillPath($b, $path); $b.Dispose(); $pen = New-Object Drawing.Pen (Dim $col 0.6), 3; $g.DrawPath($pen, $path); $pen.Dispose(); $path.Dispose()
  Txt $g $text $x $y $w $h $tc $size
  Add-Lamp $list $name $id $value ($x - $PAD) ($y - $PAD) ($w + 2 * $PAD) ($h + 2 * $PAD) }

$hue = [double]$CFG.hue; $accent = Hsv $hue 0.85 1; $accent2 = Hsv ($hue + 150) 0.75 1; $warm = Hsv 42 0.8 1
$title = ([string]$CFG.title).ToUpper()

# ---------- backglass ----------
function Draw-Backglass($lit) {
  $L = New-Object System.Collections.ArrayList
  $W = [int]$CFG.bg.w; $H = [int]$CFG.bg.h; $rnd = New-Object System.Random ([int]$CFG.seed)
  $bmp = New-Object Drawing.Bitmap $W, $H; $g = NewG $bmp
  $sky = New-Object Drawing.Drawing2D.LinearGradientBrush((New-Object Drawing.Point 0, 0), (New-Object Drawing.Point 0, $H), (Hsv (225 + $hue % 40) 0.8 0.10), (Hsv (265 + $hue % 40) 0.7 0.26))
  $g.FillRectangle($sky, 0, 0, $W, $H); $sky.Dispose()
  # rays behind the medallion
  $cx = $W / 2; $cy = [int]($H * 0.58)
  for ($i = 0; $i -lt 24; $i++) { $a0 = $i * [Math]::PI / 12; $a1 = $a0 + [Math]::PI / 28
    $pts = [Drawing.PointF[]]@((New-Object Drawing.PointF $cx, $cy), (New-Object Drawing.PointF ($cx + 1400 * [Math]::Cos($a0)), ($cy + 1400 * [Math]::Sin($a0))), (New-Object Drawing.PointF ($cx + 1400 * [Math]::Cos($a1)), ($cy + 1400 * [Math]::Sin($a1))))
    $b = New-Object Drawing.SolidBrush (Dim $accent 0.5 24); $g.FillPolygon($b, $pts); $b.Dispose() }
  for ($i = 0; $i -lt 320; $i++) { $sx = $rnd.Next(0, $W); $sy = $rnd.Next(0, $H); $s = $rnd.Next(1, 4); $b = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb($rnd.Next(50, 190), 220, 230, 255)); $g.FillEllipse($b, $sx, $sy, $s, $s); $b.Dispose() }
  # skyline of hills along the bottom
  $b = New-Object Drawing.SolidBrush (Hsv 240 0.6 0.06); $g.FillEllipse($b, -400, $H - 260, 1500, 700); $g.FillEllipse($b, 900, $H - 300, 1500, 700); $b.Dispose()
  # title marquee (lamp 46, starts lit)
  $mw = 1460; $mh = 230; $mx = ($W - $mw) / 2; $my = 90
  $pb = New-Object Drawing.Drawing2D.LinearGradientBrush((New-Object Drawing.Point 0, $my), (New-Object Drawing.Point 0, ($my + $mh)), (Dim $accent 0.35), (Dim $accent 0.12))
  $path = RRect $mx $my $mw $mh 30; $g.FillPath($pb, $path); $pb.Dispose(); $pen = New-Object Drawing.Pen (Dim $accent 0.7), 6; $g.DrawPath($pen, $path); $pen.Dispose(); $path.Dispose()
  $ts = FitSize $g $title ($mw - 120) 150
  if ($lit) { GlowRect $g $mx $my $mw $mh $warm 14; Txt $g $title ($mx + 6) ($my + 8) $mw $mh (Dim $accent 0.3) $ts; Txt $g $title $mx $my $mw $mh (Hsv 48 0.45 1) $ts }
  else { Txt $g $title $mx $my $mw $mh (Dim $warm 0.45) $ts }
  Add-Lamp $L 'Title' 46 0 ($mx - 16) ($my - 16) ($mw + 32) ($mh + 32) 1
  # medallion (lamp 47): a star in a ring
  $r = 170
  if ($lit) { Glow $g $cx $cy ($r + 90) $warm 150 }
  $b = New-Object Drawing.SolidBrush ($(if ($lit) { Dim $accent2 0.85 } else { Dim $accent2 0.18 })); $g.FillEllipse($b, $cx - $r, $cy - $r, 2 * $r, 2 * $r); $b.Dispose()
  $pen = New-Object Drawing.Pen ($(if ($lit) { Hsv 48 0.3 1 } else { Dim $accent2 0.5 })), 10; $g.DrawEllipse($pen, $cx - $r + 12, $cy - $r + 12, 2 * $r - 24, 2 * $r - 24); $pen.Dispose()
  $pts = @(); for ($j = 0; $j -lt 10; $j++) { $rr = $(if ($j % 2 -eq 0) { $r * 0.72 } else { $r * 0.3 }); $an = -[Math]::PI / 2 + $j * [Math]::PI / 5; $pts += New-Object Drawing.PointF ($cx + $rr * [Math]::Cos($an)), ($cy + $rr * [Math]::Sin($an)) }
  $b = New-Object Drawing.SolidBrush ($(if ($lit) { [Drawing.Color]::White } else { Dim $warm 0.3 })); $g.FillPolygon($b, [Drawing.PointF[]]$pts); $b.Dispose()
  Add-Lamp $L 'Medallion' 47 0 ($cx - $r - 60) ($cy - $r - 60) (2 * $r + 120) (2 * $r + 120)
  # feature inserts, in two columns beside the medallion
  $f = @($CFG.features); $n = $f.Count; $left = [Math]::Ceiling($n / 2)
  for ($i = 0; $i -lt $n; $i++) {
    $col = Hsv ($hue + 40 + 47 * $i) 0.8 1
    if ($i -lt $left) { $x = 150; $row = $i; $rows = $left } else { $x = $W - 150 - 420; $row = $i - $left; $rows = $n - $left }
    $y = [int]($cy - ($rows * 120) / 2 + $row * 120 + 10)
    Insert $g $L $f[$i].name $f[$i].text $f[$i].b2sid 0 $x $y 420 92 $col $lit 46 }
  # chase bulbs around the edge
  $cn = [int]$CFG.chase.count; $inset = 42; $per = 2 * ($W - 2 * $inset) + 2 * ($H - 2 * $inset)
  for ($i = 0; $i -lt $cn; $i++) { $d = $per * $i / $cn
    if ($d -lt $W - 2 * $inset) { $bx = $inset + $d; $by = $inset } elseif ($d -lt ($W - 2 * $inset) + ($H - 2 * $inset)) { $bx = $W - $inset; $by = $inset + $d - ($W - 2 * $inset) }
    elseif ($d -lt 2 * ($W - 2 * $inset) + ($H - 2 * $inset)) { $bx = $W - $inset - ($d - ($W - 2 * $inset) - ($H - 2 * $inset)); $by = $H - $inset } else { $bx = $inset; $by = $H - $inset - ($d - 2 * ($W - 2 * $inset) - ($H - 2 * $inset)) }
    $br = 15
    if ($lit) { Glow $g $bx $by 34 $warm 200 }
    $b = New-Object Drawing.SolidBrush ($(if ($lit) { Hsv 50 0.25 1 } else { Dim $warm 0.25 })); $g.FillEllipse($b, $bx - $br, $by - $br, 2 * $br, 2 * $br); $b.Dispose()
    Add-Lamp $L "Chase$($i + 1)" ([int]$CFG.chase.first + $i) 0 ($bx - 34) ($by - 34) 68 68 }
  Txt $g 'TABLEMAKER  -  ORIGINAL TEMPORARY ART' 0 ($H - 120) $W 40 (Dim $warm 0.4) 22
  $g.Dispose(); @{ bmp = $bmp; lamps = $L }
}

# ---------- FullDMD panel ----------
$scores = New-Object System.Collections.ArrayList
function Draw-Dmd($lit) {
  $L = New-Object System.Collections.ArrayList; [void]$scores.Clear()
  $W = [int]$CFG.dmd.w; $H = [int]$CFG.dmd.h
  $bmp = New-Object Drawing.Bitmap $W, $H; $g = NewG $bmp
  $pb = New-Object Drawing.Drawing2D.LinearGradientBrush((New-Object Drawing.Point 0, 0), (New-Object Drawing.Point 0, $H), (Hsv ($hue + 220) 0.5 0.12), (Hsv ($hue + 220) 0.5 0.04))
  $g.FillRectangle($pb, 0, 0, $W, $H); $pb.Dispose()
  $pen = New-Object Drawing.Pen (Dim $accent 0.6), 8; $g.DrawRectangle($pen, 8, 8, $W - 16, $H - 16); $pen.Dispose()
  Txt $g $title 0 18 $W 80 (Dim $accent 0.9) (FitSize $g $title ($W - 200) 64)
  # four player score windows, PLAYER n lamps above them
  $sw = 760; $sh = 120
  for ($p = 1; $p -le 4; $p++) { $x = $(if ($p % 2 -eq 1) { 120 } else { $W - 120 - $sw }); $y = $(if ($p -le 2) { 170 } else { 380 })
    Insert $g $L "PlayerUp$p" "PLAYER $p" 30 $p ($x + ($sw - 280) / 2) ($y - 64) 280 44 $warm $lit 28
    $path = RRect ($x - 12) ($y - 10) ($sw + 24) ($sh + 20) 14; $b = New-Object Drawing.SolidBrush ([Drawing.Color]::Black); $g.FillPath($b, $path); $b.Dispose()
    $pe = New-Object Drawing.Pen (Dim $accent 0.5), 4; $g.DrawPath($pe, $path); $pe.Dispose(); $path.Dispose()
    [void]$scores.Add([ordered]@{ player = $p; x = $x; y = $y; w = $sw; h = $sh; digits = 8 }) }
  # status row
  $y = 560; Txt $g 'BALL' 60 $y 110 64 (Dim $warm 0.8) 30
  for ($n = 1; $n -le [Math]::Min(5, [int]$CFG.balls); $n++) { Insert $g $L "Ball$n" "$n" 32 $n (185 + ($n - 1) * 86) $y 70 64 (Hsv 195 0.8 1) $lit 38 }
  Insert $g $L 'ShootAgain' 'SHOOT AGAIN' 41 0 640 $y 330 64 (Hsv 135 0.8 1) $lit 30
  Insert $g $L 'Replay' 'REPLAY' 45 0 1010 $y 250 64 (Hsv 135 0.8 1) $lit 32
  Insert $g $L 'Tilt' 'TILT' 33 0 1300 $y 200 64 (Hsv 0 0.85 1) $lit 34
  Insert $g $L 'GameOver' 'GAME OVER' 35 0 1540 $y 320 64 (Hsv 0 0.85 1) $lit 32
  $y = 650
  Insert $g $L 'Match' 'MATCH' 34 0 60 $y 200 60 $warm $lit 30
  [void]$scores.Add([ordered]@{ player = 6; x = 300; y = $y; w = 120; h = 60; digits = 2; spacing = 10 })
  Txt $g 'CREDITS' 1400 $y 250 60 (Dim $warm 0.8) 30
  [void]$scores.Add([ordered]@{ player = 5; x = 1670; y = $y; w = 150; h = 60; digits = 2; spacing = 10 })
  foreach ($s in $scores | Where-Object { $_.player -ge 5 }) { $path = RRect ($s.x - 10) ($s.y - 8) ($s.w + 20) ($s.h + 16) 10; $b = New-Object Drawing.SolidBrush ([Drawing.Color]::Black); $g.FillPath($b, $path); $b.Dispose(); $path.Dispose() }
  # FlexDMD slot (region mode) or the title as a logo
  if ($CFG.dmd.slot) { $s = $CFG.dmd.slot
    $path = RRect ($s.x - 14) ($s.y - 14) ($s.w + 28) ($s.h + 28) 16; $b = New-Object Drawing.SolidBrush ([Drawing.Color]::Black); $g.FillPath($b, $path); $b.Dispose()
    $pe = New-Object Drawing.Pen (Dim $accent 0.7), 6; $g.DrawPath($pe, $path); $pe.Dispose(); $path.Dispose() }
  else { Txt $g $title 0 760 $W 240 (Dim $accent 0.5) (FitSize $g $title ($W - 200) 160) }
  $g.Dispose(); @{ bmp = $bmp; lamps = $L }
}

function Save-Pair($draw, $prefix) {
  $d = & $draw $false; $d.bmp.Save((Join-Path $Out "$prefix-dark.png"), [Drawing.Imaging.ImageFormat]::Png); $d.bmp.Dispose()
  $l = & $draw $true; $l.bmp.Save((Join-Path $Out "$prefix-lit.png"), [Drawing.Imaging.ImageFormat]::Png); $l.bmp.Dispose()
  ConvertTo-Json @($l.lamps | ForEach-Object { [pscustomobject]$_ }) | Out-File -Encoding ascii (Join-Path $Out "$prefix-lamps.json")
  $l.lamps.Count }
$nb = Save-Pair ${function:Draw-Backglass} 'bg'
$nd = Save-Pair ${function:Draw-Dmd} 'dmd'
ConvertTo-Json @($scores | ForEach-Object { [pscustomobject]$_ }) | Out-File -Encoding ascii (Join-Path $Out 'dmd-scores.json')
"backglass lamps $nb, fulldmd lamps $nd, score displays $($scores.Count)"
