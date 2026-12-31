# Checks everything the toolkit needs, and with -Install gets what is missing. Run it as often as you like: it only does what is still open.
#   setup.cmd            (double-click, in the toolkit folder)   check, ask, install
#   .\TableMaker\tools\setup.ps1                 check only, changes nothing
#   .\TableMaker\tools\setup.ps1 -Install        get what is missing
#   .\TableMaker\tools\setup.ps1 -Vpw "<path>\Example Table VPW 1.7.vpx"
# It never changes Visual Pinball, your tables or your cabinet's settings.
param([switch]$Install, [switch]$Ask, [string]$Vpw)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$VPXTOOL_URL = 'https://github.com/francisdb/vpxtool/releases/download/v0.40.3/vpxtool-windows-x86_64-v0.40.3.zip'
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
function Find-Vpw {
    if ($Vpw) { if (Test-Path -LiteralPath $Vpw) { return (Resolve-Path -LiteralPath $Vpw).Path }; throw "Not found: $Vpw" }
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
    @{ name = 'Visual Pinball X'; need = $true; link = 'https://github.com/vpinball/vpinball/releases'
       test = { $s = Get-Setting; Test-Path (Join-Path $s.vpxDir $s.vpxExe) }
       help = 'Install it yourself. Already have it somewhere else? Copy pinball-config.example.json to pinball-config.json and put its folder there.' }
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
    @{ name = 'Physics and sounds from the VPW example table'; need = $true; link = 'https://vpuniverse.com (search: VPW Example Table)'; get = 'from your own copy of the table'
       test = { (Test-Path (Join-Path $root 'TableMaker\modules\physics.vbs')) -and (Test-Path (Join-Path $root 'TableMaker\modules\fleep.vbs')) }
       ready = { [bool](Find-Vpw) }
       help = 'Download "Example Tables VPW 1.7.1" (free account), unzip it in Downloads, and run this again. It is found by itself.'
       fix = { & node (Join-Path $root 'TableMaker\tools\import-vpw.cjs') (Find-Vpw) | Out-Host; if ($LASTEXITCODE -ne 0) { throw 'The import stopped, see above.' } } }
    @{ name = 'Blender 4.2.23 (only for baking light)'; need = $false; link = 'https://www.blender.org/download/lts/4-2/'
       test = { Test-Path (Join-Path $root 'tools\blender-4.2.23-windows-x64\blender.exe') }
       help = 'Skip it for now. Later: unpack the portable zip into the tools folder.' }
)

function Show-State {
    $open = @()
    foreach ($p in $parts) {
        $ok = $false; try { $ok = [bool](& $p.test) } catch { $ok = $false }
        if ($ok) { Write-Host ('  OK       ' + $p.name) -ForegroundColor Green; continue }
        Write-Host ($(if ($p.need) { '  MISSING  ' } else { '  optional ' }) + $p.name) -ForegroundColor $(if ($p.need) { 'Yellow' } else { 'Gray' })
        if ($p.need) { $open += $p }
        if (-not $p.fix -or ($p.ready -and -not (& $p.ready))) { Write-Host ('             ' + $p.help); Write-Host ('             ' + $p.link) }
    }
    , $open
}

Write-Host "`nVirtual Pinball Toolkit setup`n"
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
if ($open.Count) { Write-Host "`nNot ready yet: $($open.Count) to go.`n"; exit 1 }
Write-Host "`nReady. Build the example table with:`n  node TableMaker/generate.cjs TableMaker/tables/example/layout.json --force`n"
exit 0
