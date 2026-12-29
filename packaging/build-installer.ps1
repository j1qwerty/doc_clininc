param(
    [Parameter(Mandatory = $true)][string]$PublishedApp,
    [string]$WebView2Installer,
    [string]$InterceptionPackage,
    [switch]$EnableLocalInterceptionTest,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'out'),
    [string]$InnoCompiler = 'ISCC.exe'
)
$ErrorActionPreference = 'Stop'

$appPath = (Resolve-Path -LiteralPath $PublishedApp).Path
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
$appExe = Join-Path $appPath 'MultiSeatHost.exe'
if (-not (Test-Path -LiteralPath $appExe -PathType Leaf)) { throw "Published app folder must contain MultiSeatHost.exe: $appPath" }

$compiler = (Get-Command $InnoCompiler -ErrorAction SilentlyContinue)?.Source
if (-not $compiler -and (Test-Path -LiteralPath $InnoCompiler -PathType Leaf)) { $compiler = (Resolve-Path -LiteralPath $InnoCompiler).Path }
if (-not $compiler) { throw 'Inno Setup compiler (ISCC.exe) was not found. Install it separately; this script does not install build tools.' }

$hasInterception = -not [string]::IsNullOrWhiteSpace($InterceptionPackage)
if ($hasInterception -and -not $EnableLocalInterceptionTest) {
    throw 'Interception packaging is disabled. Only pass -EnableLocalInterceptionTest after confirming applicable distribution rights; resulting installer is local and non-redistributable.'
}
if ($EnableLocalInterceptionTest -and -not $hasInterception) { throw 'Local Interception test packaging requires -InterceptionPackage.' }

$stage = Join-Path $OutputDirectory 'stage'
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item -Path (Join-Path $appPath '*') -Destination $stage -Recurse -Force

if ($hasInterception) {
    $driverRoot = (Resolve-Path -LiteralPath $InterceptionPackage).Path
    $dll = Join-Path $driverRoot 'library\x64\interception.dll'
    $driverInstaller = Join-Path $driverRoot 'command line installer\install-interception.exe'
    if (-not (Test-Path -LiteralPath $dll -PathType Leaf) -or -not (Test-Path -LiteralPath $driverInstaller -PathType Leaf)) {
        throw 'Interception source must be the reviewed v1.0.1 package with library\x64\interception.dll and command line installer\install-interception.exe.'
    }
    $expectedDll = 'AB88164C11B1B48488772D4C3BFAA4509D5B0AE9DBC5A691DC4F96F0260443C8'
    $expectedInstaller = 'E137863A79DA797F08E7A137280FF2A123809044A888FD75CE9C973198915ABE'
    if ((Get-FileHash -LiteralPath $dll -Algorithm SHA256).Hash -ne $expectedDll -or
        (Get-FileHash -LiteralPath $driverInstaller -Algorithm SHA256).Hash -ne $expectedInstaller) {
        throw 'Interception package hashes do not match the reviewed local v1.0.1 files. No driver bits were staged.'
    }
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
    if ([IO.Path]::GetFileName($runtimePath) -notmatch '^MicrosoftEdgeWebView2RuntimeInstaller(X64)?\.exe$') {
        throw 'Provide Microsoft’s x64 Evergreen Standalone WebView2 Runtime installer.'
    }
    $signature = Get-AuthenticodeSignature -LiteralPath $runtimePath
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Microsoft Corporation') {
        throw 'The WebView2 runtime installer must have a valid Microsoft Authenticode signature.'
    }
    Copy-Item -LiteralPath $runtimePath -Destination (Join-Path $stage 'WebView2RuntimeInstallerX64.exe')
}

$env:MULTISEAT_APP_DIR = $stage
$env:MULTISEAT_OUTPUT_DIR = $OutputDirectory
if ($hasInterception) { $env:MULTISEAT_LOCAL_DRIVER_TEST = '1' } else { Remove-Item Env:\MULTISEAT_LOCAL_DRIVER_TEST -ErrorAction SilentlyContinue }
if ($WebView2Installer) { $env:MULTISEAT_BUNDLE_WEBVIEW2 = '1' } else { Remove-Item Env:\MULTISEAT_BUNDLE_WEBVIEW2 -ErrorAction SilentlyContinue }
try {
    $name = if ($hasInterception) { 'MultiSeatHost-LOCAL-NONREDISTRIBUTABLE-Setup.exe' } else { 'MultiSeatHost-Setup.exe' }
    $env:MULTISEAT_OUTPUT_NAME = $name
    & $compiler (Join-Path $PSScriptRoot 'MultiSeatHost.iss')
    if ($LASTEXITCODE -ne 0) { throw "Inno Setup compiler failed with exit code $LASTEXITCODE." }
} finally {
    Remove-Item Env:\MULTISEAT_APP_DIR -ErrorAction SilentlyContinue
    Remove-Item Env:\MULTISEAT_OUTPUT_DIR -ErrorAction SilentlyContinue
    Remove-Item Env:\MULTISEAT_OUTPUT_NAME -ErrorAction SilentlyContinue
    Remove-Item Env:\MULTISEAT_LOCAL_DRIVER_TEST -ErrorAction SilentlyContinue
    Remove-Item Env:\MULTISEAT_BUNDLE_WEBVIEW2 -ErrorAction SilentlyContinue
}
Write-Host "Created installer in $OutputDirectory"
