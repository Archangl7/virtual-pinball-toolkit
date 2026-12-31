# Reusable VPX regression driver with the stall / script-error watchdog (from Exercise04, self-tested 3x).
# Usage: run-regression-watchdog.ps1 -Dir <verify folder holding ramp-test.vpx and its ramp-test.vbs sidecar>
# The sidecar must write its trace to <Dir>\ramp-test.txt, log "Ready for keys", "Keys held" and "Finished".
# Stall rule (2026-12-15): if the trace stops growing for $StallSec seconds, or a dialog
# window appears, capture a full-screen screenshot and every VPX window with its dialog
# text before closing VPX, so a script error is seen and recorded.
# The sidecar runs the scripted ball feeds; this driver supplies the real key
# input the test waits for (Z, slash, Enter held then released), captures one
# screenshot, and exits the table with Q pressed twice (returns to the editor),
# then closes the editor window. Each run's trace, driver log and screenshot are
# moved to runs\<yyyyMMdd-HHmmss>\ so earlier evidence is never overwritten.
param(
    [string]$Exe = (& (Join-Path $PSScriptRoot '..\..\..\..\TableMaker\tools\config.ps1')).vpxExe,
    [int]$TimeoutSec = 180,
    [int]$StallSec = 20,
    [switch]$ZFlippers,   # older test copies (ex47 and before) flip with Z and /; the default is Shift (trial passed 2026-12-16, Exercise37/.work/verify-shift)
    [Parameter(Mandatory = $true)][string]$Dir
)
$ErrorActionPreference = 'Stop'
$here  = (Resolve-Path $Dir).Path
$table = Join-Path $here 'ramp-test.vpx'
$log   = Join-Path $here 'ramp-test.txt'
$shot  = Join-Path $here 'regression-player.png'
$run   = Join-Path $here 'driver-log.txt'
$stallShot = Join-Path $here 'stall-screen.png'

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Drv {
  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public UNION u; }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, EnumProc cb, IntPtr l);
  [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  // the words in a message box, so a start that stops at an "Error" window says why
  public static string DialogText(uint pid) { var o = new List<string>(); EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); var c = new StringBuilder(64); GetClassNameW(h, c, 64);
    if (p == pid && IsWindowVisible(h) && c.ToString() == "#32770") EnumChildWindows(h, (k, m) => { var t = new StringBuilder(1024); GetWindowText(k, t, 1024); if (t.Length > 0) o.Add(t.ToString()); return true; }, IntPtr.Zero);
    return true; }, IntPtr.Zero); return string.Join(" / ", o.ToArray()); }
  [DllImport("user32.dll", EntryPoint = "GetClassNameW", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, StringBuilder l);
  public static string ChildText(IntPtr parent) {
    var sb = new StringBuilder();
    EnumChildWindows(parent, (h, l) => { var t = new StringBuilder(4096); SendMessage(h, 0x000D, (IntPtr)4096, t);
      if (t.Length > 0) sb.Append(t.ToString().Replace("\r", " ").Replace("\n", " ")).Append(" || "); return true; }, IntPtr.Zero);
    return sb.ToString();
  }
  public static uint Key(ushort scan, bool up) {
    var i = new INPUT[1]; i[0].type = 1; i[0].u.ki.wScan = scan;
    i[0].u.ki.dwFlags = 0x0008u | (up ? 0x0002u : 0u);
    return SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  public static List<string> Windows(uint pid) {
    var list = new List<string>();
    EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p);
      if (p == pid && IsWindowVisible(h)) { var sb = new StringBuilder(256); GetWindowText(h, sb, 256);
        RECT r; GetWindowRect(h, out r); list.Add(h.ToInt64() + "|" + sb + "|" + (r.R - r.L) + "x" + (r.B - r.T)); }
      return true; }, IntPtr.Zero);
    return list;
  }
}
'@

function Note($m) { $line = '{0:HH:mm:ss.fff} {1}' -f (Get-Date), $m; Add-Content -Path $run -Value $line; Write-Output $line }
function LogText { if (Test-Path $log) { Get-Content $log -Raw } else { '' } }
function WaitFor($text, $sec) {
    $end = (Get-Date).AddSeconds($sec)
    while ((Get-Date) -lt $end) {
        if ((LogText) -match [regex]::Escape($text)) { return $true }
        if ($script:p.HasExited) { return $false }
        Start-Sleep -Milliseconds 200
    }
    return $false
}
function PlayerWindow {
    $best = $null; $bestArea = 0
    foreach ($w in [Drv]::Windows([uint32]$script:p.Id)) {
        $h, $title, $size = $w -split '\|'
        $wd, $ht = $size -split 'x'; $area = [int]$wd * [int]$ht
        if ($title -match 'Player' -and $area -gt $bestArea) { $best = [IntPtr][long]$h; $bestArea = $area }
    }
    return $best
}
function Focus($h) { for ($i = 0; $i -lt 10; $i++) { [Drv]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 150; if ([Drv]::GetForegroundWindow() -eq $h) { return $true } }; return $false }

if (Test-Path $log) { throw "ramp-test.txt already exists; move it before a new run." }
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
if (Get-Process VPinballX* -ErrorAction SilentlyContinue) { throw 'Another VPX instance is running.' }
Remove-Item $run -ErrorAction SilentlyContinue

$vi = (Get-Item $Exe).VersionInfo
Note "VPX $Exe build $($vi.FileVersion)"
Note "Table $table (sidecar ramp-test.vbs)"
# Start in the table folder, as frontends do: B2S reads B2STableSettings.xml (ArePluginsOn) and DOF writes
# DirectOutput.log there (2026-12-18: from VPX's own folder B2S never loaded the DOF plugin). A DmdDevice.ini next to
# the table (TableMaker writes one) places the DMD outputs for this launch only, through DMDDEVICE_CONFIG.
$dmdIni = Join-Path (Split-Path $table) 'DmdDevice.ini'
if (Test-Path $dmdIni) { $env:DMDDEVICE_CONFIG = $dmdIni; Note "DMD outputs from $dmdIni" }
# Sound here goes out through the screens (HDMI). Windows switches them off after 5 minutes and the sound device goes with them: VPX then stops at
# "BASS ... can't find a free/valid driver" (found 2026-12-27). Wake them, keep them on while this script runs, and wait for a sound device.
[void][Drv]::SetThreadExecutionState([uint32]2147483651)   # continuous, system and display needed; ends with this script
[Drv]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); [Drv]::mouse_event(1, -1, 0, 0, [UIntPtr]::Zero)
$snd = 0; for ($w = 0; $w -lt 20 -and -not $snd; $w++) { $snd = @(Get-PnpDevice -Class AudioEndpoint -Status OK -ErrorAction SilentlyContinue).Count; if (-not $snd) { Start-Sleep 1 } }
Note "Sound devices ready: $snd (waited $w s)"
$script:p = Start-Process $Exe -ArgumentList '-Play', "`"$table`"" -WorkingDirectory (Split-Path $table) -PassThru
Note "Started pid $($p.Id)"

$ok = WaitFor 'Ready for keys' 90
$player = PlayerWindow
Note ("Player window: " + $(if ($player) { $player } else { 'not found' }) + " | windows: " + ([Drv]::Windows([uint32]$p.Id) -join ' ; '))
if (-not $ok -or -not $player) { Note 'ABORT: test never reached Ready for keys (script error dialog or load failure?)'; Note ('Message box says: ' + [Drv]::DialogText([uint32]$p.Id)) }
else {
    Note ("Focus: " + (Focus $player))
    # DirectInput scancodes: Z=0x2C, slash=0x35, Enter=0x1C, left Shift=0x2A, right Shift=0x36
    $keys = if (-not $ZFlippers) { 0x2A, 0x36, 0x1C } else { 0x2C, 0x35, 0x1C }
    $names = if (-not $ZFlippers) { 'left Shift, right Shift, Enter' } else { 'Z, slash, Enter' }
    foreach ($k in $keys) { [Drv]::Key($k, $false) | Out-Null; Start-Sleep -Milliseconds 40 }
    Note "Key down: $names"
    $held = WaitFor 'Keys held' 15
    Start-Sleep -Milliseconds 600   # let the plunger pull back
    foreach ($k in $keys) { [Drv]::Key($k, $true) | Out-Null; Start-Sleep -Milliseconds 40 }
    Note "Key up: $names (Keys held seen: $held)"
    # Wait for Finished, watching for a stalled trace or a dialog window.
    $done = $false; $stalled = $false
    $end = (Get-Date).AddSeconds($TimeoutSec); $lastLen = -1; $lastChange = Get-Date; $refocus = 0
    while ((Get-Date) -lt $end -and -not $p.HasExited) {
        $t = LogText
        if ($t -match 'Finished') { $done = $true; break }
        if ($t.Length -ne $lastLen) { $lastLen = $t.Length; $lastChange = Get-Date }
        # VPX pauses without focus: a window of another process (the B2S backglass, 2026-12-18) can take it; take it back
        if ([Drv]::GetForegroundWindow() -ne $player) { $refocus++; $f = Focus $player; if ($refocus -le 5) { Note "Refocus player ($refocus): $f" } }
        $dialogs = @([Drv]::Windows([uint32]$p.Id) | Where-Object { ($_ -split '\|')[1] -notmatch 'Player|Visual Pinball - \[|^Virtual DMD$|^FlexDMD|^B2S|^Form|^D3DProxyWindow$' }) # display windows (DMD, backglass; VPX's D3D full-screen proxy, seen 2026-12-17) are not dialogs (ex46)
        if ($dialogs.Count -gt 0 -or ((Get-Date) - $lastChange).TotalSeconds -ge $StallSec) { $stalled = $true; break }
        Start-Sleep -Milliseconds 250
    }
    Note "Finished seen: $done"
    if ($stalled -or -not $done) {
        Note ("STALL: trace unchanged for " + [int]((Get-Date) - $lastChange).TotalSeconds + " s or a dialog appeared; last trace line: " + (((LogText) -split "`r?`n") | Where-Object { $_ } | Select-Object -Last 1))
        $vs = [System.Windows.Forms.SystemInformation]::VirtualScreen
        $bmp = New-Object Drawing.Bitmap $vs.Width, $vs.Height
        $g = [Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($vs.Left, $vs.Top, 0, 0, $bmp.Size); $bmp.Save($stallShot); $g.Dispose(); $bmp.Dispose()
        Note "Stall screenshot $stallShot"
        foreach ($w in [Drv]::Windows([uint32]$p.Id)) {
            $h, $title = $w -split '\|'
            if ($title -match 'Player|Visual Pinball - \[|MODIFYING EXTERNAL SCRIPT') { Note ("Window " + $w); continue }
            $txt = [Drv]::ChildText([IntPtr][long]$h); if ($txt.Length -gt 600) { $txt = $txt.Substring(0, 600) + '...' }
            Note ("Dialog " + $w + " | text: " + $txt)
        }
    }
    Start-Sleep -Milliseconds 800
    $r = New-Object Drv+RECT; [Drv]::GetWindowRect($player, [ref]$r) | Out-Null
    $bmp = New-Object Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
    $g = [Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($r.L, $r.T, 0, 0, $bmp.Size); $bmp.Save($shot); $g.Dispose(); $bmp.Dispose()
    Note "Screenshot $shot"
}

# Clean exit: Q twice leaves the table for the editor, then close the editor.
# (Holding Esc also returned to the editor in the first run on 2026-12-15.)
if (-not $p.HasExited) {
    if ($player) { Focus $player | Out-Null }
    foreach ($i in 1, 2) { [Drv]::Key(0x10, $false) | Out-Null; Start-Sleep -Milliseconds 80; [Drv]::Key(0x10, $true) | Out-Null; Start-Sleep -Milliseconds 700 }
    Note 'Sent Q twice'
    $end = (Get-Date).AddSeconds(10)
    while ((Get-Date) -lt $end -and -not $p.HasExited -and (PlayerWindow)) { Start-Sleep -Milliseconds 200 }
    $p.Refresh()
    Note ("After Q: player window open=" + [bool](PlayerWindow) + ", main window='" + $p.MainWindowTitle + "'")
    if (-not $p.HasExited) { $p.CloseMainWindow() | Out-Null; $p.WaitForExit(15000) | Out-Null }
    if (-not $p.HasExited) { Note "VPX did not close; stopping the instance this driver started (pid $($p.Id))"; Stop-Process -Id $p.Id -Force; $p.WaitForExit(5000) | Out-Null }
}
Note "VPX exited: $($p.HasExited)"
Get-Process B2SBackglassServerEXE -ErrorAction SilentlyContinue | Where-Object { $_.StartTime -gt $p.StartTime } | ForEach-Object { Note "Stopping B2S backglass $($_.Id) started with this run"; Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
$left = Get-Process VPinballX* -ErrorAction SilentlyContinue
Note ("Remaining VPX instances: " + $(if ($left) { ($left.Id -join ',') } else { 'none' }))
$t = LogText
Note ("Result: PASS=" + ([regex]::Matches($t, '(?m)^PASS ')).Count + " FAIL=" + ([regex]::Matches($t, '(?m)^FAIL ')).Count)
$dest = Join-Path $here ('runs\' + $stamp)
New-Item -ItemType Directory -Force $dest | Out-Null
foreach ($f in $log, $run, $shot, $stallShot) { if (Test-Path $f) { Move-Item $f $dest } }
Write-Output "Run outputs: $dest"
