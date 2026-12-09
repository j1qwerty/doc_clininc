# Run explicitly as administrator on the intended clinic Windows account.
# Installs an automatic scheduled-task service substitute, not a Windows SCM service.
param([string]$InstallDir="$env:LOCALAPPDATA\DocClinic",[switch]$EnableDemoLAN,[string]$LANAddress='',[string]$VMAddress='')
$ErrorActionPreference='Stop'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent();$principal=New-Object Security.Principal.WindowsPrincipal($identity)
if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Run this installer from an elevated PowerShell in the clinic Windows account'}
$node=(Get-Command node.exe -ErrorAction Stop).Source
$ver=& $node -p 'process.versions.node';if([version]$ver -lt [version]'22.16.0'){throw 'Node 22.16 or newer required'}
$source=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
New-Item -ItemType Directory -Force -Path $InstallDir|Out-Null
$InstallDir=(Resolve-Path $InstallDir).Path
if(Test-Path (Join-Path $InstallDir 'server.mjs')){throw 'Existing installation detected. Do not overwrite: back up the database and use the documented manual upgrade procedure.'}
if($source -ne $InstallDir){foreach($name in @('server.mjs','inventory.mjs','patients.mjs','stage4.mjs','stage5.mjs','billing-core.mjs','package.json','public','deployment','docs','start-clinic.cmd','README.md')){Copy-Item (Join-Path $source $name) $InstallDir -Recurse -Force}}
New-Item -ItemType Directory -Force -Path (Join-Path $InstallDir 'data')|Out-Null
# Data and helper secret are limited to the installation account, SYSTEM and administrators.
& icacls (Join-Path $InstallDir 'data') /inheritance:r /grant:r "$($identity.Name):(OI)(CI)F" 'SYSTEM:(OI)(CI)F' 'BUILTIN\Administrators:(OI)(CI)F'|Out-Null
if($LASTEXITCODE -ne 0){throw 'Unable to secure data folder'}
$config=Get-Content (Join-Path $InstallDir 'deployment\config.example.json') -Raw|ConvertFrom-Json
if($EnableDemoLAN){$config.CLINIC_ALLOW_INSECURE_DEMO='1';$config.CLINIC_LAN_HOST=$LANAddress;$config.CLINIC_VM_HOST=$VMAddress}
$config|ConvertTo-Json|Set-Content (Join-Path $InstallDir 'clinic-config.json') -Encoding UTF8
# The server runs under the current authorized user at login, so no elevated server process or saved password is required.
# The Windows task starts after login; a true pre-login boot service is deliberately deferred.
$settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Seconds 0) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
foreach($item in @(@('Server','run-server.ps1'),@('Workstation','run-workstation.ps1'),@('Tray','clinic-tray.ps1'))){
 $script=Join-Path $InstallDir ('deployment\'+$item[1]);$args="-NoProfile -ExecutionPolicy RemoteSigned -WindowStyle Hidden -File `"$script`" -InstallDir `"$InstallDir`""
 $action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $args -WorkingDirectory $InstallDir
 $trigger=New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
 $p=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
 Register-ScheduledTask -TaskName ('DocClinic-'+$item[0]) -Action $action -Trigger $trigger -Principal $p -Settings $settings -Force|Out-Null
}
@('[InternetShortcut]','URL=http://127.0.0.1:8080') | Set-Content (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Doc Clinic.url')
Start-ScheduledTask -TaskName 'DocClinic-Server';Start-Sleep -Seconds 2
Start-ScheduledTask -TaskName 'DocClinic-Workstation';Start-ScheduledTask -TaskName 'DocClinic-Tray'
Write-Host "Installed to $InstallDir. No firewall changes were made; configure LAN separately."
