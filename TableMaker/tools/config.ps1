# The same settings as lib/config.cjs, for the PowerShell tools:  $cfg = & (Join-Path $PSScriptRoot 'config.ps1')
$json = & node -p "JSON.stringify(require(process.argv[1]))" (Join-Path $PSScriptRoot '..\lib\config.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Could not read the settings (pinball-config.json).' }
$json | ConvertFrom-Json
