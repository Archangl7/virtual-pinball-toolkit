# Opens a table in VPX, brings the player to the front (VPX dims a player without focus), captures the screen the
# player is on a few times, closes VPX (only the instance this script started).
# Usage: shot.ps1 -Table <vpx> -Out <png prefix> [-Screen <left X of the player's screen, default 0>] [-WaitSec 20] [-Frames 3]
# Writes <prefix>-1.png ... ; the caller crops and deletes them (desktop captures are not committed).
param([Parameter(Mandatory)][string]$Table, [Parameter(Mandatory)][string]$Out, [int]$Screen = 0, [int]$WaitSec = 20, [int]$Frames = 3)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
$psi = New-Object System.Diagnostics.ProcessStartInfo (& (Join-Path $PSScriptRoot 'config.ps1')).vpxExe, "-play `"$Table`""
$psi.WorkingDirectory = Split-Path $Table; $psi.UseShellExecute = $false
$p = [System.Diagnostics.Process]::Start($psi)
Start-Sleep $WaitSec
$ws = New-Object -ComObject WScript.Shell
[void]$ws.AppActivate($p.Id)
Start-Sleep 2
$sc = [System.Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.X -eq $Screen } | Select-Object -First 1
if (-not $sc) { $sc = [System.Windows.Forms.Screen]::PrimaryScreen }
$b = $sc.Bounds
for ($i = 1; $i -le $Frames; $i++) {
  $bmp = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.X, $b.Y, 0, 0, $bmp.Size); $f = "$Out-$i.png"; $bmp.Save($f); $g.Dispose(); $bmp.Dispose(); "shot $f"
  Start-Sleep -Milliseconds 400
}
if (-not $p.HasExited) { $p.CloseMainWindow() | Out-Null; Start-Sleep 4 }
if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force; Start-Sleep 2 }
"exited: " + $p.HasExited
