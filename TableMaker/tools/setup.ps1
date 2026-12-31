# Checks everything the toolkit needs, and with -Install gets what is missing. Run it as often as you like: it only does what is still open.
#   setup.cmd            (double-click, in the toolkit folder)   check, ask, install
#   .\TableMaker\tools\setup.ps1                 check only, changes nothing
#   .\TableMaker\tools\setup.ps1 -Install        get what is missing
#   .\setup.cmd -Vpw "<path>\Example Table VPW 1.7.vpx"   the same, for a VPW table saved where setup doesn't search
# It never changes Visual Pinball, your tables or your cabinet's settings.
param([switch]$Install, [switch]$Ask, [string]$Vpw)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$VPXTOOL_URL = 'https://github.com/francisdb/vpxtool/releases/download/v0.40.3/vpxtool-windows-x86_64-v0.40.3.zip'
$VPW_URL = 'https://vpuniverse.com/files/file/7787-vpin-workshop-example-resource-table/'
$VPXTOOL_SHA = 'cf7d4e7de1b5dbd2fc46c2c76a9ba8c7f0920b5faf582ccd7c235288d12881cc'

function Update-SearchPath { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + $env:Path }
function Test-Run([string]$exe, [string[]]$arguments) {
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { return $false }
    $old = $ErrorActionPreference; $ErrorActionPreference = 'SilentlyContinue'
    try { & $exe @arguments 2>$null | Out-Null; return ($LASTEXITCODE -eq 0) } catch { return $false } finally { $ErrorActionPreference = $old }
}
function Get-Setting {
    $s = @{ vpxDir = 'C:\vPinball\VisualPinball'; vpxExe = 'VPinballX.exe'; python = '' }
    $f = Join-Path $root 'pinball-config.json'
    if (Test-Path $f) { $j = Get-Content $f -Raw | ConvertFrom-Json; foreach ($k in 'vpxDir', 'vpxExe', 'python') { if ($j.$k) { $s[$k] = $j.$k } } }
    if (-not $s.python) {
        $b = Join-Path $root 'tools\blender-4.2.23-windows-x64\4.2\python\bin\python.exe'
        $s.python = $(if (Test-Path $b) { $b } else { 'python' })
    }
    $s
}
# The Visual Pinball program: its version, and whether it is 32 or 64 bit (B2S Server, FlexDMD and PinUP are registered for each separately).
function Get-Vpx {
    $s = Get-Setting; $f = Join-Path $s.vpxDir $s.vpxExe
    if (-not (Test-Path -LiteralPath $f)) { return @{ found = $false; path = $f; bits = 64 } }
    $v = (Get-Item -LiteralPath $f).VersionInfo
    $bits = 64
    $r = New-Object IO.BinaryReader ([IO.File]::Open($f, 'Open', 'Read', 'ReadWrite'))
    try { $r.BaseStream.Position = 60; $r.BaseStream.Position = $r.ReadInt32() + 4; if ($r.ReadUInt16() -eq 0x14c) { $bits = 32 } } catch { } finally { $r.Close() }
    @{ found = $true; path = $f; bits = $bits; version = (New-Object Version $v.FileMajorPart, $v.FileMinorPart, $v.FileBuildPart, $v.FilePrivatePart) }
}
# Is a Windows component registered for this kind of program, and is its file still there?
function Test-Component([string]$progId, [int]$bits) {
    $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey('ClassesRoot', $(if ($bits -eq 32) { 'Registry32' } else { 'Registry64' }))
    $k = $base.OpenSubKey("$progId\CLSID"); if (-not $k) { return $false }
    $id = $k.GetValue('')
    $k = $base.OpenSubKey("CLSID\$id\InprocServer32")
    if ($k) {
        $file = [string]$k.GetValue('')
        if ($file -match 'mscoree\.dll$') { $file = [string]$k.GetValue('CodeBase'); if (-not $file) { return $true }; $file = ([Uri]$file).LocalPath }
        return (Test-Path -LiteralPath $file.Trim('"'))
    }
    # a separate program (PinUP Player) serves both kinds
    foreach ($view in 'Registry64', 'Registry32') {
        $k = [Microsoft.Win32.RegistryKey]::OpenBaseKey('ClassesRoot', $view).OpenSubKey("CLSID\$id\LocalServer32")
        if ($k -and ([string]$k.GetValue('')) -match '^\s*"?(.+?\.exe)') { if (Test-Path -LiteralPath $Matches[1]) { return $true } }
    }
    $false
}
function Get-ComponentNote([string]$progId) {
    $bits = (Get-Vpx).bits; $other = 96 - $bits
    if (Test-Component $progId $other) { "It is registered for $other-bit programs only, and your Visual Pinball is $bits-bit. Register it for $bits-bit too." }
}
function Find-Vpw {
    if ($Vpw) { return (Resolve-Path -LiteralPath $Vpw).Path }
    foreach ($d in $root, (Join-Path $root 'ref'), (Join-Path $env:USERPROFILE 'Downloads'), (Join-Path $env:USERPROFILE 'Desktop'), (Join-Path (Get-Setting).vpxDir 'Tables')) {
        if (Test-Path $d) { $f = Get-ChildItem $d -Filter 'Example Table VPW 1.7.vpx' -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 1; if ($f) { return $f.FullName } }
    }
}
function Install-Winget([string]$id) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'Windows'' own installer (winget) is missing. Get "App Installer" from the Microsoft Store, or use the link.' }
    & winget install --id $id -e --source winget | Out-Host
    Update-SearchPath
}

$parts = @(
    @{ name = 'Visual Pinball X 10.8 or newer'; need = $true; link = 'https://github.com/vpinball/vpinball/releases'
       test = { $x = Get-Vpx; $x.found -and $x.version -ge [Version]'10.8' }
       note = { $x = Get-Vpx; if (-not $x.found) { "Not found: $($x.path)" } elseif ($x.version.Major -eq 0) { "Could not read the version of $($x.path)" } else { "Found $($x.version), $($x.bits)-bit: $($x.path)" } }
       help = 'Install 10.8 yourself. Already have it in another folder or under another name? Copy pinball-config.example.json to pinball-config.json and set vpxDir and vpxExe there.' }
    @{ name = 'Node.js 22 or newer'; need = $true; link = 'https://nodejs.org'; get = 'with Windows'' own installer'
       test = { (Get-Command node -ErrorAction SilentlyContinue) -and ([int]((& node -p 'process.versions.node.split(String.fromCharCode(46))[0]')) -ge 22) }
       fix = { Install-Winget 'OpenJS.NodeJS.LTS' } }
    @{ name = 'Python with Pillow and numpy'; need = $true; link = 'https://www.python.org'; get = 'with Windows'' own installer and pip'
       test = { Test-Run (Get-Setting).python @('-c', 'import PIL, numpy') }
       fix = {
           $py = (Get-Setting).python
           if (-not (Test-Run $py @('--version'))) { Install-Winget 'Python.Python.3.12' }
           & $py -m pip install pillow numpy | Out-Host } }
    @{ name = 'vpxtool 0.40.3'; need = $true; link = 'https://github.com/francisdb/vpxtool/releases'; get = 'from its GitHub page, 7.6 MB'
       test = { Test-Path (Join-Path $root 'tools\vpxtool\vpxtool.exe') }
       fix = {
           $zip = Join-Path $env:TEMP 'vpxtool-v0.40.3.zip'; $dir = Join-Path $root 'tools\vpxtool'
           [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
           $ProgressPreference = 'SilentlyContinue'
           Invoke-WebRequest $VPXTOOL_URL -OutFile $zip -UseBasicParsing
           if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $VPXTOOL_SHA) { Remove-Item $zip; throw 'The download is not the file we expect. Nothing was installed.' }
           New-Item -ItemType Directory -Force $dir | Out-Null
           Expand-Archive $zip $dir -Force; Remove-Item $zip
           $exe = Get-ChildItem $dir -Filter vpxtool.exe -Recurse | Select-Object -First 1
           if (-not $exe) { throw 'vpxtool.exe is not in the download, or Windows Defender removed it. See SETUP.md.' }
           if ($exe.DirectoryName -ne $dir) { Move-Item $exe.FullName $dir -Force } } }
    @{ name = 'Basic parts from your own Visual Pinball'; need = $true; link = 'https://github.com/vpinball/vpinball/releases'; get = 'from the example tables that came with it'
       test = { Test-Path (Join-Path $root 'TableMaker\base\templates\Light.json') }
       ready = { Test-Path (Join-Path (Get-Setting).vpxDir 'assets\exampleTable.vpx') }
       help = 'Needs Visual Pinball X 10.8 with its "assets" folder.'
       fix = { & node (Join-Path $root 'TableMaker\tools\import-vpx-parts.cjs') | Out-Host; if ($LASTEXITCODE -ne 0) { throw 'The import stopped, see above.' } } }
    @{ name = 'Physics and sounds from the VPW example table'; need = $true; link = $VPW_URL; get = 'from your own copy of the table'
       test = { (Test-Path (Join-Path $root 'TableMaker\modules\physics.vbs')) -and (Test-Path (Join-Path $root 'TableMaker\modules\fleep.vbs')) }
       ready = { [bool](Find-Vpw) }
       help = @('Setup looks for the file "Example Table VPW 1.7.vpx" and did not find it.',
           '1. Sign in to VPUniverse, or create a free account. You can''t download without one.',
           "2. Download the VPin Workshop Example & Resource Table: $VPW_URL",
           '3. Unzip it in Downloads and run setup again.',
           'Saved it somewhere else? Open PowerShell in the toolkit folder and run:',
           '  .\setup.cmd -Vpw "C:\your folder\Example Table VPW 1.7.vpx"')
       fix = { & node (Join-Path $root 'TableMaker\tools\import-vpw.cjs') (Find-Vpw) | Out-Host; if ($LASTEXITCODE -ne 0) { throw 'The import stopped, see above.' } } }
    @{ name = 'B2S Server (backglass)'; need = $false; lack = 'No backglass support: tables play, but the backglass stays dark.'; link = 'https://github.com/vpinball/b2s-backglass/releases'
       test = { Test-Component 'B2S.Server' (Get-Vpx).bits }; note = { Get-ComponentNote 'B2S.Server' }
       help = 'Install it and register it as its own instructions say.' }
    @{ name = 'FlexDMD (score display)'; need = $false; lack = 'No DMD support: tables play, but without the score display.'; link = 'https://github.com/vbousquet/flexdmd/releases'
       test = { Test-Component 'FlexDMD.FlexDMD' (Get-Vpx).bits }; note = { Get-ComponentNote 'FlexDMD.FlexDMD' }
       help = 'Install it and register it with its own FlexDMDUI program.' }
    @{ name = 'PinUP Player (only for PuP packs)'; need = $false; link = 'https://www.nailbuster.com/wikipinup'
       test = { Test-Component 'PinUpPlayer.PinDisplay' (Get-Vpx).bits }
       help = 'Skip it if you don''t make PuP packs.' }
    @{ name = 'Blender 4.2.23 (only for baking light)'; need = $false; link = 'https://www.blender.org/download/lts/4-2/'
       test = { Test-Path (Join-Path $root 'tools\blender-4.2.23-windows-x64\blender.exe') }
       help = 'Skip it for now. Later: unpack the portable zip into the tools folder.' }
)

function Show-State {
    $open = @(); $script:lacks = @()
    foreach ($p in $parts) {
        $ok = $false; try { $ok = [bool](& $p.test) } catch { $ok = $false }
        $note = $null; if ($p.note) { try { $note = & $p.note } catch { } }
        if ($ok) { Write-Host ('  OK       ' + $p.name) -ForegroundColor Green; if ($note -and $p.need) { Write-Host ('             ' + $note) }; continue }
        Write-Host ($(if ($p.need -or $p.lack) { '  MISSING  ' } else { '  optional ' }) + $p.name) -ForegroundColor $(if ($p.need -or $p.lack) { 'Yellow' } else { 'Gray' })
        if ($p.need) { $open += $p } elseif ($p.lack) { $script:lacks += $p }
        if ($note) { Write-Host ('             ' + $note) }
        if (-not $p.fix -or ($p.ready -and -not (& $p.ready))) {
            foreach ($h in $p.help) { Write-Host ('             ' + $h) }
            if (-not ($p.help -match [regex]::Escape($p.link))) { Write-Host ('             ' + $p.link) }
        }
    }
    , $open
}

Write-Host "`nVirtual Pinball Toolkit setup`n"
if ($Vpw) {
    if (-not (Test-Path -LiteralPath $Vpw -PathType Leaf)) { Write-Host "There is no file at: $Vpw`nGive the whole path, ending in Example Table VPW 1.7.vpx.`n" -ForegroundColor Red; exit 1 }
    if (-not $Install) { $Ask = $true }
}
Update-SearchPath
$open = Show-State
$can = @($open | Where-Object { $_.fix -and (-not $_.ready -or (& $_.ready)) })
if ($can.Count -and $Ask) {
    Write-Host "`nI can get these for you:"
    $can | ForEach-Object { Write-Host ('  ' + $_.name + ', ' + $_.get) }
    $Install = (Read-Host "`nGet them now? (y/n)") -match '^\s*y'
}
if ($can.Count -and $Install) {
    foreach ($p in $can) {
        Write-Host ("`n" + $p.name + ' ...')
        try { & $p.fix } catch { Write-Host ('  Did not work: ' + $_.Exception.Message) -ForegroundColor Red; Write-Host ('  By hand: ' + $p.link) }
    }
    Write-Host "`nNow:`n"
    $open = Show-State
}
function Show-Lacks { foreach ($p in $script:lacks) { Write-Host ('  ' + $p.lack + ' Missing: ' + $p.name + '.') -ForegroundColor Yellow } }
if ($open.Count) { Write-Host "`nNot ready to build yet: $($open.Count) to go."; Show-Lacks; Write-Host ''; exit 1 }
Write-Host "`nReady to build." -ForegroundColor Green
Show-Lacks
Write-Host "`nBuild the example table with:`n  node TableMaker/generate.cjs TableMaker/tables/example/layout.json --force`n"
exit 0
