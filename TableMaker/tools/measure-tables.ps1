<#
  Measures VPX tables, READ-ONLY, and writes numbers only (no art, models, sounds or script text).
  Runs on Windows PowerShell 5.1 with the repo's own tools\vpxtool\vpxtool.exe; nothing to install.

    measure-tables.ps1                      the study list (team\tasks\003-study-tables.txt)
    measure-tables.ps1 -All                 every .vpx in the tables folder (about 2-5 s each)
    measure-tables.ps1 -Only 'Goonies*'     tables whose file name matches
    measure-tables.ps1 -All -Tables 'E:\VPW'   another drive or folder; subfolders are searched too

  Output: <Out>\measure.jsonl  one JSON record per table (a second run skips the tables already in it, by name and size)
          <Out>\errors.txt     tables that could not be read
  The .vpx files are only opened for reading. Each is extracted to <repo>\.measure-tmp, which is deleted again.
  Units are VPX units (50 = 1 1/16 inch, one ball). y grows toward the player. Heights are above the playfield.
#>
param(
  [string]$Tables = (Join-Path (& (Join-Path $PSScriptRoot 'config.ps1')).vpxDir 'Tables'),
  [string]$List,
  [string]$Out,
  [string]$Only,
  [switch]$All,
  [int]$TimeoutSec = 180
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$exe = Join-Path $repo 'tools\vpxtool\vpxtool.exe'
if (-not $List) { $List = Join-Path $repo 'team\tasks\003-study-tables.txt' }
if (-not $Out) { $Out = Join-Path $repo 'team\inbox\measurements' }
$tmp = Join-Path $repo '.measure-tmp'
if (-not (Test-Path -LiteralPath $exe)) { throw "vpxtool not found: $exe" }
if (-not (Test-Path -LiteralPath $Tables)) { throw "Tables folder not found: $Tables (pass -Tables)" }
New-Item -ItemType Directory -Force $Out | Out-Null
$jsonl = Join-Path $Out 'measure.jsonl'; $errs = Join-Path $Out 'errors.txt'
$utf8 = New-Object Text.UTF8Encoding $false

function Format-Num($v, $d = 1) { if ($null -eq $v) { $null } else { [math]::Round([double]$v, $d) } }
function Read-Items($dir, $kind) {
  foreach ($f in [IO.Directory]::GetFiles($dir, "$kind.*.json")) {
    $o = ConvertFrom-Json ([IO.File]::ReadAllText($f, $utf8)); if ($o.$kind) { $o.$kind }
  }
}
function Measure-Ramp($r) {
  $p = @($r.drag_points); if ($p.Count -lt 2) { return }
  $s = @(0.0); for ($i = 1; $i -lt $p.Count; $i++) { $s += $s[$i - 1] + [math]::Sqrt([math]::Pow($p[$i].x - $p[$i - 1].x, 2) + [math]::Pow($p[$i].y - $p[$i - 1].y, 2)) }
  $len = $s[-1]; if ($len -lt 1) { return }
  $pts = for ($i = 0; $i -lt $p.Count; $i++) { , @((Format-Num $p[$i].x), (Format-Num $p[$i].y), (Format-Num ($r.height_bottom + ($r.height_top - $r.height_bottom) * $s[$i] / $len + $p[$i].z))) }
  $steep = 0.0
  for ($i = 1; $i -lt $p.Count; $i++) { $d = $s[$i] - $s[$i - 1]; if ($d -gt 20) { $g = [math]::Abs($pts[$i][2] - $pts[$i - 1][2]) / $d; if ($g -gt $steep) { $steep = $g } } }
  [ordered]@{ name = $r.name; type = $r.ramp_type; length = Format-Num $len; width = @((Format-Num $r.width_bottom), (Format-Num $r.width_top))
    walls = @((Format-Num $r.left_wall_height), (Format-Num $r.right_wall_height)); visible = [bool]$r.is_visible; friction = $r.friction; elasticity = $r.elasticity
    average_deg = Format-Num ([math]::Atan([math]::Abs($pts[-1][2] - $pts[0][2]) / $len) * 180 / [math]::PI); steepest_deg = Format-Num ([math]::Atan($steep) * 180 / [math]::PI)
    points = @($pts) }
}
function Measure-Table($path, $dir) {
  $g = ConvertFrom-Json ([IO.File]::ReadAllText((Join-Path $dir 'gamedata.json'), $utf8))
  $w = $g.right - $g.left; $h = $g.bottom - $g.top
  $gi = Join-Path $dir 'gameitems'
  $flip = @(Read-Items $gi 'Flipper' | ForEach-Object {
    $a = $_.start_angle * [math]::PI / 180; $L = $_.flipper_radius_max
    [ordered]@{ name = $_.name; x = Format-Num $_.center.x; y = Format-Num $_.center.y; length = Format-Num $L; base_radius = Format-Num $_.base_radius; end_radius = Format-Num $_.end_radius
      start = Format-Num $_.start_angle; end = Format-Num $_.end_angle; tip = @((Format-Num ($_.center.x + $L * [math]::Sin($a))), (Format-Num ($_.center.y - $L * [math]::Cos($a))))
      strength = $_.strength; mass = $_.mass; elasticity = $_.elasticity; falloff = $_.elasticity_falloff; friction = $_.friction; return = $_.return; ramp_up = $_.ramp_up; eos_torque = $_.torque_damping; eos_angle = $_.torque_damping_angle }
  })
  # the main pair: the lowest two level flippers of about equal length whose tips point at each other
  $lf = $null; $rf = $null; $best = -1
  foreach ($a1 in $flip) { foreach ($b1 in $flip) {
    if ($a1.tip[0] -gt $a1.x -and $b1.tip[0] -lt $b1.x -and $b1.tip[0] -gt $a1.tip[0] -and [math]::Abs($a1.y - $b1.y) -lt 40 -and [math]::Abs($a1.length - $b1.length) -lt 15 -and
      $a1.length -gt 60 -and $a1.length -lt 180 -and $a1.strength -gt 500 -and $b1.x - $a1.x -lt 480 -and $a1.y -gt $h * 0.6 -and $a1.y + $b1.y -gt $best) { $lf = $a1; $rf = $b1; $best = $a1.y + $b1.y }
  } }
  $main = $null
  if ($lf -and $rf) { $main = [ordered]@{ left = $lf.name; right = $rf.name; centre_x = Format-Num (($lf.x + $rf.x) / 2); y = Format-Num (($lf.y + $rf.y) / 2); pivots_apart = Format-Num ($rf.x - $lf.x)
    tip_gap = Format-Num ([math]::Sqrt([math]::Pow($rf.tip[0] - $lf.tip[0], 2) + [math]::Pow($rf.tip[1] - $lf.tip[1], 2)) - $lf.end_radius - $rf.end_radius) } }
  $trig = @(Read-Items $gi 'Trigger')
  $lanes = @($trig | Where-Object { $_.name -match 'inlane|outlane' -or ($_.center.y -gt $h * 0.62 -and $_.center.y -lt $h * 0.82 -and $_.shape -like 'wire*' -and $_.is_enabled) } |
    ForEach-Object { [ordered]@{ name = $_.name; x = Format-Num $_.center.x; y = Format-Num $_.center.y; surface = $_.surface } })
  $ramps = @(Read-Items $gi 'Ramp' | Where-Object { $_.is_collidable } | ForEach-Object { Measure-Ramp $_ })
  # ramp ends low on the table and off the floor: where a ball drops into an inlane
  $drops = @(foreach ($r in $ramps) { foreach ($e in @($r.points[0], $r.points[-1])) {
    if ($e[1] -gt $h * 0.55 -and $e[1] -lt $h * 0.85 -and $e[2] -ge 15 -and $e[2] -le 160 -and $r.length -gt 60) {
      $o = [ordered]@{ ramp = $r.name; x = $e[0]; y = $e[1]; height = $e[2]; y_share = Format-Num ($e[1] / $h) 3 }
      if ($main) { $o.above_flippers = Format-Num ($main.y - $e[1]); $o.from_side = Format-Num ([math]::Min($e[0] - $g.left, $g.right - $e[0])) }
      $o } } })
  $sling = @(Read-Items $gi 'Wall' | Where-Object { @($_.drag_points | Where-Object { $_.is_slingshot }).Count } | ForEach-Object { [ordered]@{ name = $_.name; force = $_.slingshot_force; threshold = $_.slingshot_threshold; elasticity = $_.elasticity } })
  $vbs = ''; $vp = Join-Path $dir 'script.vbs'; if (Test-Path -LiteralPath $vp) { $vbs = [IO.File]::ReadAllText($vp) }
  $counts = [ordered]@{}; foreach ($k in 'Bumper', 'Flipper', 'Gate', 'HitTarget', 'Kicker', 'Ramp', 'Spinner', 'Trigger') { $counts[$k] = [IO.Directory]::GetFiles($gi, "$k.*.json").Count }
  [ordered]@{
    file = [IO.Path]::GetFileName($path); bytes = (Get-Item -LiteralPath $path).Length; size = @((Format-Num $w), (Format-Num $h)); slope = @($g.angle_tilt_min, $g.angle_tilt_max); difficulty = $g.global_difficulty
    gravity = $g.gravity; friction = $g.friction; elasticity = $g.elasticity; falloff = $g.elastic_falloff; scatter = $g.scatter
    # hints about how it was built; from words in the script, so a hint and not proof
    methods = [ordered]@{ vpw = $vbs -match '\bVPW\b|VPin ?Workshop'; flipper_corrections = $vbs -match 'FlipperPolarity|AddPt\s+"Polarity"'; rubber_dampeners = $vbs -match 'cor\.Update|RubbersD|class Dampener'
      drop_targets = $vbs -match 'DTHit|DTArray'; fleep_sounds = $vbs -match 'RandomSoundRollover|fleep'; baked_lighting = $vbs -match 'VLM|LM_|BM_'; script_lines = ($vbs -split "`n").Count }
    counts = $counts; main_flippers = $main; flippers = $flip
    bumpers = @(Read-Items $gi 'Bumper' | ForEach-Object { [ordered]@{ name = $_.name; x = Format-Num $_.center.x; y = Format-Num $_.center.y; radius = $_.radius; force = $_.force; threshold = $_.threshold; scatter = $_.scatter } })
    slingshots = $sling; low_lane_switches = $lanes; ramp_drops = $drops; ramps = $ramps }
}

$files = @(Get-ChildItem -LiteralPath $Tables -Filter *.vpx -File -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.Extension -eq '.vpx' } | Sort-Object Name)
if ($Only) { $files = @($files | Where-Object { $_.Name -like $Only }) }
elseif (-not $All) {
  $want = @([IO.File]::ReadAllLines($List, $utf8) | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') })
  $missing = @($want | Where-Object { @($files.Name) -notcontains $_ }); foreach ($m in $missing) { Write-Output "NOT FOUND: $m" }
  $files = @($files | Where-Object { $want -contains $_.Name })
}
$done = @{}
if (Test-Path -LiteralPath $jsonl) { foreach ($l in [IO.File]::ReadAllLines($jsonl, $utf8)) { if ($l -match '^\{"file":("(?:[^"\\]|\\.)*"),"bytes":(\d+)') { $b = $Matches[2]; $done["$(ConvertFrom-Json $Matches[1])|$b"] = $true } } }
$n = 0; $ok = 0; $bad = 0; $skip = 0; $t0 = Get-Date
foreach ($f in $files) {
  $n++
  if ($done["$($f.Name)|$($f.Length)"]) { $skip++; continue }
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
  try {
    $want_files = 'gamedata.json', 'script.vbs', 'gameitems/Flipper.*.json', 'gameitems/Bumper.*.json', 'gameitems/Gate.*.json', 'gameitems/HitTarget.*.json', 'gameitems/Kicker.*.json', 'gameitems/Ramp.*.json', 'gameitems/Spinner.*.json', 'gameitems/Trigger.*.json', 'gameitems/Wall.*.json'
    $psi = New-Object Diagnostics.ProcessStartInfo $exe
    $psi.Arguments = 'extract --no-media ' + (($want_files | ForEach-Object { "--only `"$_`"" }) -join ' ') + " -o `"$tmp`" `"$($f.FullName)`""
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $p = [Diagnostics.Process]::Start($psi); $so = $p.StandardOutput.ReadToEndAsync(); $se = $p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($TimeoutSec * 1000)) { $p.Kill(); throw "timed out after $TimeoutSec s" }
    if ($p.ExitCode -ne 0) { throw "vpxtool: $($se.Result.Trim())" }
    if (-not (Test-Path -LiteralPath (Join-Path $tmp 'gameitems'))) { New-Item -ItemType Directory (Join-Path $tmp 'gameitems') | Out-Null }
    $rec = Measure-Table $f.FullName $tmp
    [IO.File]::AppendAllText($jsonl, (ConvertTo-Json $rec -Depth 8 -Compress) + "`n", $utf8); $ok++
    Write-Output ("{0}/{1} {2}: {3} ramps, {4} inlane drops" -f $n, $files.Count, $f.Name, @($rec.ramps).Count, @($rec.ramp_drops).Count)
  } catch {
    $bad++; [IO.File]::AppendAllText($errs, "$($f.Name)`t$($_.Exception.Message)`n", $utf8); Write-Output "$n/$($files.Count) FAILED $($f.Name): $($_.Exception.Message)"
  }
}
if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
Write-Output ("Done: {0} measured, {1} already done, {2} failed, in {3:n0} s. Results: {4}" -f $ok, $skip, $bad, ((Get-Date) - $t0).TotalSeconds, $jsonl)
