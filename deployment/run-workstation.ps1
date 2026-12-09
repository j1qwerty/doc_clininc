param([string]$InstallDir=(Join-Path $PSScriptRoot '..'))
$ErrorActionPreference='Stop'
$InstallDir=(Resolve-Path $InstallDir).Path
$config=Get-Content (Join-Path $InstallDir 'clinic-config.json') -Raw | ConvertFrom-Json
foreach($p in $config.PSObject.Properties){[Environment]::SetEnvironmentVariable($p.Name,[string]$p.Value,'Process')}
$env:CLINIC_DATA=Join-Path $InstallDir 'data'
$scheme=if($env:CLINIC_TLS_CERT){'https'}else{'http'}
$port=if($env:PORT){$env:PORT}else{'8080'}
$env:CLINIC_AGENT_URL="${scheme}://127.0.0.1:${port}"
Set-Location $InstallDir
$node=(Get-Command node.exe -ErrorAction Stop).Source
# A dedicated login task owns the helper; the tray is a separate interactive task.
& $node deployment/workstation-agent.mjs
exit $LASTEXITCODE
