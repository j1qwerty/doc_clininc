param([string]$InstallDir=(Join-Path $PSScriptRoot '..'))
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$config=Get-Content (Join-Path $InstallDir 'clinic-config.json') -Raw|ConvertFrom-Json
$scheme=if($config.CLINIC_TLS_CERT){'https'}else{'http'}
$url="${scheme}://127.0.0.1:$($config.PORT)"
$tray=New-Object Windows.Forms.NotifyIcon
$tray.Icon=[Drawing.SystemIcons]::Application;$tray.Text='Doc Clinic';$tray.Visible=$true
$menu=New-Object Windows.Forms.ContextMenuStrip
$status=$menu.Items.Add('Checking server…');$status.Enabled=$false
$open=$menu.Items.Add('Open clinic');$open.add_Click({Start-Process $url})
$start=$menu.Items.Add('Start server');$start.add_Click({try{Start-ScheduledTask -TaskName 'DocClinic-Server'}catch{[Windows.Forms.MessageBox]::Show($_.Exception.Message)}})
$stop=$menu.Items.Add('Stop server');$stop.add_Click({if([Windows.Forms.MessageBox]::Show('Stop clinic server for all devices?','Doc Clinic','YesNo') -eq 'Yes'){try{Stop-ScheduledTask -TaskName 'DocClinic-Server'}catch{[Windows.Forms.MessageBox]::Show($_.Exception.Message)}}})
$helper=$menu.Items.Add('Start workstation helper');$helper.add_Click({try{Start-ScheduledTask -TaskName 'DocClinic-Workstation'}catch{[Windows.Forms.MessageBox]::Show($_.Exception.Message)}})
$settings=$menu.Items.Add('Open local configuration folder');$settings.add_Click({Start-Process explorer.exe $InstallDir})
$quit=$menu.Items.Add('Exit tray');$quit.add_Click({$tray.Visible=$false;[Windows.Forms.Application]::Exit()})
$tray.ContextMenuStrip=$menu;$tray.add_DoubleClick({Start-Process $url})
$timer=New-Object Windows.Forms.Timer;$timer.Interval=5000;$timer.add_Tick({try{$r=Invoke-WebRequest -UseBasicParsing -Uri "$url/api/setup" -TimeoutSec 2;$status.Text='Server responding';$tray.Text='Doc Clinic - running'}catch{$status.Text='Server unavailable';$tray.Text='Doc Clinic - unavailable'}});$timer.Start()
# Open doctor interface on login. Server can be started from the tray if not ready.
Start-Process $url
[Windows.Forms.Application]::Run();$timer.Dispose();$tray.Dispose()
