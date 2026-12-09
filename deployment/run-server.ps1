param([string]$InstallDir=(Join-Path $PSScriptRoot '..'))
$ErrorActionPreference='Stop'
$InstallDir=(Resolve-Path $InstallDir).Path
$config=Get-Content (Join-Path $InstallDir 'clinic-config.json') -Raw | ConvertFrom-Json
foreach($p in $config.PSObject.Properties){[Environment]::SetEnvironmentVariable($p.Name,[string]$p.Value,'Process')}
$env:CLINIC_DATA=Join-Path $InstallDir 'data'
Set-Location $InstallDir
$node=(Get-Command node.exe -ErrorAction Stop).Source
& $node server.mjs
exit $LASTEXITCODE
