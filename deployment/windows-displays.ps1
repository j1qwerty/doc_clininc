param([ValidateSet('detect','identify','place','inputs')][string]$Action='detect',[string]$Monitor='', [int]$ProcessId=0)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$screens=@([System.Windows.Forms.Screen]::AllScreens)
if($Action -eq 'inputs'){
  @(Get-PnpDevice -PresentOnly | Where-Object { $_.Class -in @('Keyboard','Mouse') } | ForEach-Object { @{id=$_.InstanceId;name=$_.FriendlyName;kind=$_.Class} }) | ConvertTo-Json -Compress
  exit
}
if($Action -eq 'detect'){
  @($screens | ForEach-Object { @{id=$_.DeviceName;name="$($_.DeviceName) ($($_.Bounds.Width)x$($_.Bounds.Height))";primary=$_.Primary;x=$_.Bounds.X;y=$_.Bounds.Y;width=$_.Bounds.Width;height=$_.Bounds.Height} }) | ConvertTo-Json -Compress
  exit
}
if($Action -eq 'identify'){
  $forms=@();$i=0
  foreach($s in $screens){$i++;$f=New-Object Windows.Forms.Form;$f.StartPosition='Manual';$f.Bounds=New-Object Drawing.Rectangle(($s.Bounds.X+30),($s.Bounds.Y+30),320,140);$f.TopMost=$true;$f.FormBorderStyle='FixedToolWindow';$label=New-Object Windows.Forms.Label;$label.Text="Monitor $i`n$($s.DeviceName)";$label.Dock='Fill';$label.Font=New-Object Drawing.Font('Segoe UI',24);$f.Controls.Add($label);$f.Show();$forms+=$f}
  $until=(Get-Date).AddSeconds(4);while((Get-Date) -lt $until){[Windows.Forms.Application]::DoEvents();Start-Sleep -Milliseconds 50};$forms|ForEach-Object{$_.Close()};exit
}
$s=$screens|Where-Object DeviceName -eq $Monitor|Select-Object -First 1
if(!$s -or $s.Primary){throw 'Selected secondary monitor is unavailable'}
Add-Type @'
using System;using System.Runtime.InteropServices;
public class ClinicWindow { [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h,int x,int y,int w,int hgt,bool repaint); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int cmd); }
'@
$p=Get-Process -Id $ProcessId -ErrorAction Stop
if($p.ProcessName -notin @('VirtualBoxVM','VirtualBox')){throw 'Not a VirtualBox window'}
if(!$p.MainWindowHandle){throw 'VM window not ready'}
[ClinicWindow]::ShowWindow($p.MainWindowHandle,9)|Out-Null
if(![ClinicWindow]::MoveWindow($p.MainWindowHandle,$s.Bounds.X,$s.Bounds.Y,$s.Bounds.Width,$s.Bounds.Height,$true)){throw 'Unable to position VM'}
[ClinicWindow]::ShowWindow($p.MainWindowHandle,3)|Out-Null
