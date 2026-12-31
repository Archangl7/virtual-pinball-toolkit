# Plays a generated table with its own display setup: VPX starts in the build folder (B2S reads the table's
# B2STableSettings.xml there, so the DOF plugin loads; DOF writes DirectOutput.log there), and the table's DmdDevice.ini
# places the FlexDMD outputs for this launch only (DMDDEVICE_CONFIG; Popper's global DmdDevice.ini is not touched).
#   .\TableMaker\tools\play-table.ps1 -Table alt04
param([Parameter(Mandatory)][string]$Table, [string]$Exe = (& (Join-Path $PSScriptRoot 'config.ps1')).vpxExe)
$ErrorActionPreference = 'Stop'
$build = Join-Path (Split-Path $PSScriptRoot) "tables\$Table\build"
$vpx = Get-ChildItem $build -Filter *.vpx | Select-Object -First 1
if (-not $vpx) { throw "No .vpx in $build; build the table first." }
if (Get-Process VPinballX* -ErrorAction SilentlyContinue) { throw 'VPX is already running.' }
$psi = New-Object System.Diagnostics.ProcessStartInfo $Exe, "-play `"$($vpx.FullName)`""
$psi.WorkingDirectory = $build; $psi.UseShellExecute = $false
$ini = Join-Path $build 'DmdDevice.ini'
if (Test-Path $ini) { $psi.EnvironmentVariables['DMDDEVICE_CONFIG'] = $ini }
$p = [System.Diagnostics.Process]::Start($psi)
"Started VPX pid $($p.Id): $($vpx.Name) (displays: $(Join-Path $build 'displays.json'))"
