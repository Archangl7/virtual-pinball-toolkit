<#
TableMaker local test runner: one command, no AI model needed, short output.

  .\TableMaker\tools\test-table.ps1 -Table alt01 [-Runs 2] [-NoTriage] [-TriageModel qwen3.5:4b] [-NoBuild] [-NoCabinet]

-NoCabinet: layout and physics runs. B2S and DOF stay on and B2S and FlexDMD are still checked, but the cabinet event
walk (each event 3 s apart, about 3 minutes) and the DOF chain report are left out. Use a full run for cabinet/DOF work.

Does, for tables\<Table>:
  1. generate.cjs layout.json --force           (skipped with -NoBuild)
  2. the regression driver -Runs times           (one VPX at a time; stray desktop captures deleted)
  3. static audit + release gate on the build
  4. writes .work\summary\<stamp>.md and prints the short version (counts, every FAIL/NOTE/TRAPPED line, launch stats)
  5. local triage of every run (skip with -NoTriage): tools\local-worker\worker.py regression-triage, local Ollama,
     verified JSON in <run>\triage.json and a few lines in the summary. Advisory: it never changes the result.
     Runs after VPX has closed, then unloads the model (the two share the GPU). Skill: .agents\skills\local-worker.
Exit code 0 = every run finished with 0 FAIL and the audit and gate passed; 1 otherwise.
Any VPX left running by a crashed driver run is stopped (only instances started after this script began).
#>
param(
    [Parameter(Mandatory)][string]$Table,
    [int]$Runs = 1,
    [switch]$NoTriage,
    [string]$TriageModel = 'qwen3.5:4b',
    [switch]$NoBuild,
    [switch]$NoCabinet,
    [int]$TimeoutSec = 900
)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $root
$t = Join-Path $root "TableMaker\tables\$Table"
$verify = Join-Path $t '.work\verify'
$cfg = & (Join-Path $PSScriptRoot 'config.ps1')
$py = $cfg.python # for dof-chain.py
$started = Get-Date
$stamp = $started.ToString('yyyyMMdd-HHmmss')
$out = New-Object System.Collections.Generic.List[string]
function Say($s) { $out.Add($s); Write-Host $s }

# 1. build
$layout = Get-Content (Join-Path $t 'layout.json') -Raw | ConvertFrom-Json
$vpxName = if ($layout.table.output) { $layout.table.output } else { "$($layout.table.name).vpx" }
$build = Join-Path $t "build\$vpxName"
$env:TM_NO_CABINET = if ($NoCabinet) { '1' } else { '' } # read by lib/testplan.cjs when it writes the test copy
if ($NoBuild -and $NoCabinet) { Say 'NOTE -NoCabinet has no effect with -NoBuild: the test copy keeps the plan of its last build' }
if (-not $NoBuild) {
    $ErrorActionPreference = 'Continue' # under 'Stop', PowerShell 5.1 throws at the first line a program writes to stderr and hides the message
    $g = & node TableMaker\generate.cjs (Join-Path $t 'layout.json') --force 2>&1 | ForEach-Object { "$_" }
    $ErrorActionPreference = 'Stop'
    if ($LASTEXITCODE -ne 0) { Say "BUILD FAILED"; $g | ForEach-Object { Say "  $_" }; exit 1 }
    Say ($g | Select-Object -First 1)
}

# DOF's table row must match this build (part codes are renumbered when parts change); only warn: the live
# DirectOutput config is changed by tools/dof-setup.ps1, never here
$evFile = Join-Path $t 'build\cabinet-events.json'
if (Test-Path $evFile) {
    $env:DOF_LIVE_INI = Join-Path $cfg.dofConfig 'directoutputconfig30.ini'   # dof-chain.py checks the row DOF really used
    $row = (Get-Content $evFile -Raw | ConvertFrom-Json).dof.directoutputconfig30
    $live = Select-String -Path (Join-Path $cfg.dofConfig 'directoutputconfig30.ini') -Pattern ('^' + [regex]::Escape(($row -split ',')[0]) + ',') -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $live) { Say "DOF: no row for this table in $($cfg.dofConfig); run tools\dof-setup.ps1 -Table $Table (DOF chain will fail)" }
    # a hand-made row (Gemstone: DOF\config\<table>\cabinet-package) is right when it is the packed one; dof-setup would overwrite it
    elseif (Get-ChildItem 'DOF\config\*\cabinet-package\row30.txt' -ErrorAction SilentlyContinue | Where-Object { (Get-Content $_.FullName) -contains $live.Line.TrimEnd() }) { Say 'DOF: the live row is the hand-made one from its cabinet package' }
    elseif ($live.Line.TrimEnd() -ne $row) { Say "DOF: the live row is stale (parts changed since); run tools\dof-setup.ps1 -Table $Table (DOF chain will fail)" }
}

# 2. regression runs
$runDirs = @()
for ($i = 1; $i -le $Runs; $i++) {
    # outputs left by an earlier crashed run would block the driver: file them first
    if (Test-Path (Join-Path $verify 'ramp-test.txt')) {
        $old = New-Item -ItemType Directory -Force (Join-Path $verify "runs\$((Get-Date).ToString('yyyyMMdd-HHmmss'))-leftover")
        foreach ($f in 'ramp-test.txt', 'driver-log.txt') { if (Test-Path (Join-Path $verify $f)) { Move-Item (Join-Path $verify $f) $old.FullName } }
        Say "run ${i}: filed outputs left by an earlier run in $($old.Name)"
    }
    # DOF chain (software only): record DOF's ArtNet output while the harness sends its cabinet events
    $dofDir = Join-Path $verify 'dof'; New-Item -ItemType Directory -Force $dofDir | Out-Null
    $frames = Join-Path $dofDir 'frames.jsonl'; $stopF = Join-Path $dofDir 'stop'
    Remove-Item $frames, $stopF, (Join-Path $verify 'DirectOutput.log') -ErrorAction SilentlyContinue
    $listener = Start-Process $py -ArgumentList '-I', "`"$(Join-Path $PSScriptRoot 'dof-chain.py')`"", 'listen', "`"$frames`"", "`"$stopF`"" -WindowStyle Hidden -PassThru
    try {
        & .\.agents\skills\vpx-development\scripts\run-regression-watchdog.ps1 -Dir $verify -TimeoutSec $TimeoutSec *> $null
    } catch { Say "run ${i}: driver error: $($_.Exception.Message)" }
    Get-Process VPinballX -ErrorAction SilentlyContinue | Where-Object { $_.StartTime -gt $started } | ForEach-Object {
        Say "run ${i}: stopping VPX $($_.Id) left by the driver"; Stop-Process -Id $_.Id -ErrorAction SilentlyContinue }
    Start-Sleep 2
    Remove-Item (Join-Path $verify 'stall-screen.png') -ErrorAction SilentlyContinue
    $rd = Get-ChildItem (Join-Path $verify 'runs') -Directory -ErrorAction SilentlyContinue | Where-Object { $_.CreationTime -gt $started -and $_.Name -notmatch '-(leftover|incomplete)$' } | Sort-Object Name | Select-Object -Last 1
    if (-not $rd) {
        # the driver died before filing its outputs: file them ourselves
        $rd = New-Item -ItemType Directory (Join-Path $verify "runs\$((Get-Date).ToString('yyyyMMdd-HHmmss'))-incomplete")
        foreach ($f in 'ramp-test.txt', 'driver-log.txt') { if (Test-Path (Join-Path $verify $f)) { Move-Item (Join-Path $verify $f) $rd.FullName } }
    }
    Remove-Item (Join-Path $rd.FullName 'stall-screen.png') -ErrorAction SilentlyContinue
    New-Item -ItemType File -Force $stopF | Out-Null; $listener | Wait-Process -Timeout 5 -ErrorAction SilentlyContinue
    if (-not $listener.HasExited) { Stop-Process -Id $listener.Id -ErrorAction SilentlyContinue }
    if (Test-Path $frames) { Move-Item $frames $rd.FullName -Force }
    if (Test-Path (Join-Path $verify 'DirectOutput.log')) { Move-Item (Join-Path $verify 'DirectOutput.log') $rd.FullName -Force }
    $ev = Join-Path $t 'build\cabinet-events.json'
    if ($NoCabinet) { Say "run ${i}: DOF chain: skipped (-NoCabinet)" }
    elseif ((Test-Path $ev) -and (Test-Path (Join-Path $rd.FullName 'ramp-test.txt'))) {
        $dof = & $py -I (Join-Path $PSScriptRoot 'dof-chain.py') report (Join-Path $rd.FullName 'ramp-test.txt') (Join-Path $rd.FullName 'frames.jsonl') $ev (Join-Path $rd.FullName 'dof-chain.md') (Join-Path $rd.FullName 'DirectOutput.log') 2>&1
        Say "run ${i}: DOF chain: $($dof | Select-Object -Last 1)"
        if ($LASTEXITCODE -ne 0) { $script:dofFail = $true }
    }
    if ($runDirs -notcontains $rd.FullName) { $runDirs += $rd.FullName }
}

# 3. audit + gate
$ErrorActionPreference = 'Continue'
$auditDir = Join-Path $t '.work\audit'
$audit = (& node .agents\skills\vpx-static-audit\scripts\vpx-static-audit.cjs $build --out $auditDir 2>&1 | Select-Object -Last 2 | Select-Object -First 1)
$auditOk = $LASTEXITCODE -eq 0
$gateArgs = @('--table', $build, '--audit', (Join-Path $auditDir 'audit-report.json'), '--build', "TableMaker $Table", '--out', (Join-Path $t '.work\release-gate'))
foreach ($rd in $runDirs) { if (Test-Path (Join-Path $rd 'ramp-test.txt')) { $gateArgs += @('--trace', (Join-Path $rd 'ramp-test.txt')) } }
$shot = $runDirs | ForEach-Object { Join-Path $_ 'regression-player.png' } | Where-Object { Test-Path $_ } | Select-Object -Last 1
if ($shot) { $gateArgs += @('--screenshot', $shot) }
$gate = & node .agents\skills\vpx-release-gate\scripts\vpx-release-gate.cjs @gateArgs 2>&1
$gateOk = $LASTEXITCODE -eq 0

# 4. summary
$ErrorActionPreference = 'Stop'
$allOk = $auditOk -and $gateOk -and -not $script:dofFail
foreach ($rd in $runDirs) {
    $trace = Join-Path $rd 'ramp-test.txt'
    $name = Split-Path $rd -Leaf
    if (-not (Test-Path $trace)) { Say "$name : NO TRACE"; $allOk = $false; continue }
    $lines = Get-Content $trace
    $pass = @($lines | Where-Object { $_ -like 'PASS *' }).Count
    $fail = @($lines | Where-Object { $_ -like 'FAIL *' })
    $done = $lines -contains 'Finished'
    if ($fail.Count -or -not $done) { $allOk = $false }
    Say "$name : $pass PASS, $($fail.Count) FAIL$(if (-not $done) { ', DID NOT FINISH (last: ' + $lines[-1] + ')' })"
    $lines | Where-Object { $_ -like 'FAIL *' -or $_ -like 'NOTE *' -or $_ -clike '*TRAPPED*' -or $_ -like '*trapped at*' -or $_ -like 'OUT OF BOUNDS*' } | ForEach-Object { Say "  $_" }
    $launch = @($lines | Where-Object { $_ -like 'LAUNCH *' })
    if ($launch.Count) {
        $lane = @($launch | Where-Object { $_ -like '*stayed in the shooter lane*' }).Count
        $none = @($launch | Where-Object { $_ -like '*NO flipper chance*' }).Count
        Say "  launches: $($launch.Count) total, $lane stayed in the lane, $none drained with no flipper chance"
        # where the no-chance balls came down (first point in the lower playfield): left / centre / right third
        $where = $launch | Where-Object { $_ -like '*NO flipper chance*' } | ForEach-Object { if ($_ -match 'at \((\d+),') { $x = [int]$Matches[1]; if ($x -lt 250) { 'left side' } elseif ($x -gt 600) { 'right side' } else { 'centre' } } }
        if ($where) { $where | Group-Object | ForEach-Object { Say "    no-chance drains down the $($_.Name): $($_.Count) (x of first arrival: $(($launch | Where-Object { $_ -like '*NO flipper chance*' } | ForEach-Object { if ($_ -match 'at \((\d+),') { $Matches[1] } }) -join ', '))" } }
    }
    $stall = Get-Content (Join-Path $rd 'driver-log.txt') -ErrorAction SilentlyContinue | Where-Object { $_ -match 'STALL|ABORT' }
    $stall | ForEach-Object { Say "  driver: $($_.Substring(0, [Math]::Min(200, $_.Length)))" }
}
Say "audit: $audit"
Say "gate: $(($gate | Where-Object { $_ -match 'GATES|^FAIL' }) -join ' / ')"

# 5. local triage (verified, advisory; skill .agents\skills\local-worker). VPX has exited by now.
if (-not $NoTriage -and $runDirs.Count) {
    $worker = Join-Path $PSScriptRoot 'local-worker\worker.py'
    foreach ($rd in $runDirs) {
        if (-not (Test-Path (Join-Path $rd 'ramp-test.txt'))) { continue }
        try {
            $j = (& $py -I $worker regression-triage --run $rd --model $TriageModel --out (Join-Path $rd 'triage.json') | Out-String) | ConvertFrom-Json
            $r = $j.result
            Say "triage $(Split-Path $rd -Leaf) ($TriageModel, local, $($j.wall_s) s): $(if ($j.trusted) { 'trusted' } else { 'UNTRUSTED, read the trace: ' + ($j.objections -join '; ') })"
            if ($j.trusted -and $r) {
                if (@($r.failures).Count) { Say "  look first: $($r.first_look)" }
                foreach ($f in @($r.failures)) { Say "  $($f.line) [$($f.area)] $($f.summary)" }
                Say "  $($r.summary)"
            }
        } catch { Say "triage skipped for $(Split-Path $rd -Leaf): $($_.Exception.Message)" }
    }
    try { & $py -I $worker unload --model $TriageModel | Out-Null } catch { }
}
Say $(if ($allOk) { 'RESULT: PASS' } else { 'RESULT: FAIL' })

$sumDir = Join-Path $t '.work\summary'
New-Item -ItemType Directory -Force $sumDir | Out-Null
$out | Set-Content -Encoding utf8 (Join-Path $sumDir "$stamp.md")
if ($allOk) { exit 0 } else { exit 1 }
