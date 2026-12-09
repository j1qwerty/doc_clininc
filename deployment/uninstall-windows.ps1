# Stops/removes startup tasks; intentionally retains application and database files.
$ErrorActionPreference='Stop'
foreach($n in @('DocClinic-Tray','DocClinic-Workstation','DocClinic-Server')){if(Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue){Stop-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue;Unregister-ScheduledTask -TaskName $n -Confirm:$false}}
Write-Host 'Startup tasks removed. Application and database retained.'
