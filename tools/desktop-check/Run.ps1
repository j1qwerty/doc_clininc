param([switch]$PhysicalMouse, [switch]$KeepOpen, [string]$DriverDll, [string]$ExpectedMouse)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if ($PhysicalMouse -and !$DriverDll) {
    $defaultDll = Join-Path $repo 'artifacts\publish\win-x64\interception.dll'
    if (Test-Path -LiteralPath $defaultDll -PathType Leaf) { $DriverDll = $defaultDll }
}
if ($PhysicalMouse -and !$DriverDll) { throw 'Specify -DriverDll pointing to the reviewed x64 interception.dll.' }
if ($PhysicalMouse -and !$KeepOpen -and !$ExpectedMouse) { throw 'Specify -ExpectedMouse (or use -KeepOpen to bind any single USB mouse).' }
$caseDir = Join-Path $repo ('artifacts\desktop-check-' + [guid]::NewGuid().ToString('N'))
$project = Join-Path $caseDir 'MultiSeatHost'
New-Item -ItemType Directory -Path $project | Out-Null
Write-Output "Isolated desktop check: $caseDir"
Get-ChildItem -LiteralPath (Join-Path $repo 'MultiSeatHost') | Where-Object Name -notin 'bin','obj' | Copy-Item -Destination $project -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'public') -Destination $caseDir -Recurse
Copy-Item -Path (Join-Path $repo '*.mjs') -Destination $caseDir
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'DesktopCheck.cs') -Destination $project
$cfg = Join-Path $project 'Services\ConfigService.cs'
$src = (Get-Content -Raw -LiteralPath $cfg).Replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MultiSeatHost"', 'AppContext.BaseDirectory, "check-data"')
if (!$src.Contains('AppContext.BaseDirectory, "check-data"')) { throw 'Data isolation failed.' }
Set-Content -LiteralPath $cfg -Value $src -Encoding utf8
$driver = Join-Path $project 'Services\DriverService.cs'
$src = (Get-Content -LiteralPath $driver -Raw).Replace('var root = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);','var root = ConfigService.Root;')
Set-Content -LiteralPath $driver -Value $src -Encoding utf8
$tray = Join-Path $project 'Forms\TrayManager.cs'
$src = (Get-Content -LiteralPath $tray -Raw).Replace('sealed class TrayManager','sealed partial class TrayManager').Replace('await Relaunch();','await Relaunch(); await CheckDesktop();')
if (!$src.Contains('await CheckDesktop();')) { throw 'Missing desktop check entry point.' }
Set-Content -LiteralPath $tray -Value $src -Encoding utf8
$seat = Join-Path $project 'Forms\SeatForm.cs'
$src = (Get-Content -LiteralPath $seat -Raw).Replace('sent = Browser.CoreWebView2.CallDevToolsProtocolMethodAsync(method, json);',
    'if (json.Contains("mousePressed") || json.Contains("mouseReleased")) File.AppendAllText(Path.Combine(AppContext.BaseDirectory,"check-result.txt"),json + Environment.NewLine);
            sent = Browser.CoreWebView2.CallDevToolsProtocolMethodAsync(method, json);')
Set-Content -LiteralPath $seat -Value $src -Encoding utf8
$bin = Join-Path $caseDir 'app'
$argsForBuild = @('build', $project, '-c', 'Release','-o',$bin,"-p:NodeExe=$((Get-Command node.exe).Source)")
if ($DriverDll) { $argsForBuild += "-p:InterceptionDllPath=$((Resolve-Path -LiteralPath $DriverDll).Path)" }
& dotnet @argsForBuild
if ($LASTEXITCODE -ne 0) { throw 'Desktop check build failed.' }
if ($PhysicalMouse) {
    $modelValue = if ($ExpectedMouse) { $ExpectedMouse } else { 'ANY' }
    Set-Content -LiteralPath (Join-Path $bin 'mouse-model.txt') -Value $modelValue -Encoding ascii
}
if ($KeepOpen) { Set-Content -LiteralPath (Join-Path $bin 'keep-open.txt') -Value '1' -Encoding ascii }
$child = Start-Process -FilePath (Join-Path $bin 'MultiSeatHost.exe') -WorkingDirectory $bin -PassThru
$child.WaitForExit()
$report = Join-Path $bin 'check-result.txt'
if (!(Test-Path -LiteralPath $report)) { throw 'Close other Doc Clinic instances before the check.' }
Get-Content -LiteralPath $report
if ((Get-Content -LiteralPath $report -Tail 1) -ne 'PASS') { throw 'Desktop check incomplete.' }
