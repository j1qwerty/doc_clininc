param(
    [Parameter(Mandatory = $true)][string]$PublishedApp,
    [string]$WebView2Installer,
    [string]$InterceptionPackage,
    [switch]$EnableLocalInterceptionTest,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'out')
)
$ErrorActionPreference = 'Stop'

$appPath = (Resolve-Path -LiteralPath $PublishedApp).Path
$outputPath = [IO.Path]::GetFullPath($OutputDirectory)
$appExe = Join-Path $appPath 'MultiSeatHost.exe'
if (-not (Test-Path -LiteralPath $appExe -PathType Leaf)) { throw "Published app folder must contain MultiSeatHost.exe: $appPath" }
$hasInterception = -not [string]::IsNullOrWhiteSpace($InterceptionPackage)
if ($hasInterception -and -not $EnableLocalInterceptionTest) { throw 'Interception packaging is disabled. Use -EnableLocalInterceptionTest only for a private local build; this does not grant distribution rights.' }
if ($EnableLocalInterceptionTest -and -not $hasInterception) { throw 'Local Interception test packaging requires -InterceptionPackage.' }

$stage = Join-Path $outputPath ('.stage-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $outputPath, $stage | Out-Null
Copy-Item -Path (Join-Path $appPath '*') -Destination $stage -Recurse -Force
if (-not $hasInterception) { Remove-Item -LiteralPath (Join-Path $stage 'interception.dll') -Force -ErrorAction SilentlyContinue }
if ($hasInterception) {
    $driverRoot = (Resolve-Path -LiteralPath $InterceptionPackage).Path
    $dll = Join-Path $driverRoot 'library\x64\interception.dll'
    $driverInstaller = Join-Path $driverRoot 'command line installer\install-interception.exe'
    if (-not (Test-Path -LiteralPath $dll -PathType Leaf) -or -not (Test-Path -LiteralPath $driverInstaller -PathType Leaf)) { throw 'Interception source must be the reviewed v1.0.1 package.' }
    if ((Get-FileHash -LiteralPath $dll -Algorithm SHA256).Hash -ne 'AB88164C11B1B48488772D4C3BFAA4509D5B0AE9DBC5A691DC4F96F0260443C8' -or (Get-FileHash -LiteralPath $driverInstaller -Algorithm SHA256).Hash -ne 'E137863A79DA797F08E7A137280FF2A123809044A888FD75CE9C973198915ABE') { throw 'Reviewed Interception file hashes do not match.' }
    $support = Join-Path $stage 'Support\Interception'
    New-Item -ItemType Directory -Force -Path $support | Out-Null
    Copy-Item -LiteralPath $dll -Destination (Join-Path $stage 'interception.dll')
    Copy-Item -LiteralPath $driverInstaller -Destination (Join-Path $support 'install-interception.exe')
    Copy-Item -LiteralPath (Join-Path $driverRoot 'licenses') -Destination $support -Recurse -Force
    @'
INTERNAL TEST BUILD — NOT FOR REDISTRIBUTION
Contains Interception v1.0.1 binaries. Distribution rights are not verified.
Do not publish or share this installer. See packaging/LICENSING.md.
'@ | Set-Content -LiteralPath (Join-Path $stage 'LOCAL-TEST-ONLY.txt') -Encoding utf8
}
if ($WebView2Installer) {
    $runtimePath = (Resolve-Path -LiteralPath $WebView2Installer).Path
    if ([IO.Path]::GetFileName($runtimePath) -notmatch '^MicrosoftEdgeWebView2RuntimeInstaller(X64)?\.exe$') { throw "Provide Microsoft's x64 Evergreen Standalone WebView2 Runtime installer." }
    $sig = Get-AuthenticodeSignature -LiteralPath $runtimePath
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft Corporation') { throw 'WebView2 installer must have a valid Microsoft signature.' }
    Copy-Item -LiteralPath $runtimePath -Destination (Join-Path $stage 'WebView2RuntimeInstallerX64.exe')
}

$payload = Join-Path $outputPath 'MultiSeatHost-payload.zip'
if (Test-Path -LiteralPath $payload) { throw "Payload already exists; choose a fresh output directory: $payload" }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $payload -CompressionLevel Optimal
Remove-Item -LiteralPath $stage -Recurse -Force
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw 'The inbox .NET Framework x64 C# compiler was not found.' }
$name = if ($hasInterception) { 'MultiSeatHost-LOCAL-NONREDISTRIBUTABLE-Setup.exe' } else { 'MultiSeatHost-Setup.exe' }
$target = Join-Path $outputPath $name
if (Test-Path -LiteralPath $target) { throw "Installer already exists; choose a fresh output directory: $target" }
$manifest = Join-Path $PSScriptRoot 'app.manifest'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ "/win32manifest:$manifest" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll "/resource:$payload,MultiSeatHost.Payload.zip" "/out:$target" (Join-Path $PSScriptRoot 'Installer.cs')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $target -PathType Leaf)) { throw "csc.exe failed to build installer (exit $LASTEXITCODE)." }
Write-Host "Created offline installer: $target"
Write-Host "Embedded payload: $payload"
