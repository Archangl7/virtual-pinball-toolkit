# Bakes light and shadow into a table's model textures (tools/bake-models.py explains bake.json). The graphics card does it; no AI needed.
# Usage: bake.ps1 -Bake tables\<table>\bake.json [-Test]     -Test = small and rough, to look at first
param([Parameter(Mandatory)][string]$Bake, [switch]$Test, [string]$Blender)
$tm = Split-Path $PSScriptRoot
if (-not $Blender) { $Blender = Get-ChildItem (Join-Path $tm '..\tools') -Filter 'blender-*' -Directory -EA SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'blender.exe' } | Where-Object { Test-Path $_ } | Select-Object -Last 1 }
if (-not $Blender -or -not (Test-Path $Blender)) { throw 'Blender was not found. To fix it: unpack Blender into the tools folder, or pass -Blender <path to blender.exe>.' }
$a = @('-b', '--python-exit-code', '1', '-P', (Join-Path $PSScriptRoot 'bake-models.py'), '--', $Bake); if ($Test) { $a += '--test' }
$ErrorActionPreference = 'Continue'; $all = & $Blender $a 2>&1 | ForEach-Object { "$_" }; $code = $LASTEXITCODE
$all | Where-Object { $_ -match '^BAKE|Error' }
if ($code -ne 0) { $all | Select-Object -Last 15; throw 'The bake failed (see above).' }
