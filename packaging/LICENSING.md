# Windows installer and bundled components

## Interception

The reviewed local input is Interception v1.0.1. The repository states that non-commercial use uses LGPL terms and permits distribution of related binary assets only under the stated conditions; commercial distribution requires one of its separate commercial licenses. The API license is the one described as including an installer library for embedding installation. See the [official Interception license overview](https://github.com/oblitum/Interception#license) and its [licenses directory](https://github.com/oblitum/Interception/tree/master/licenses).

The app does not install the kernel driver from its setup process. The optional local build only stages the x64 user DLL and the official command-line installer as support files. The option requires an explicit `-EnableLocalInterceptionTest`, verifies exact SHA-256 hashes from the locally reviewed v1.0.1 package, puts a warning in the installed folder, and names the result `LOCAL-NONREDISTRIBUTABLE`. No distribution right is asserted by this repository change. Do not publish, share, or commercially distribute a driver-containing build until the applicable written license has been obtained and reviewed.

The v1.0.1 installer and user-mode DLL were reported unsigned in the local POC report. The hashes pinned by the build script and `DriverService` detect accidental substitution; they do not authenticate the publisher or establish that the files are safe or licensed.

## WebView2 Runtime

The installer can optionally bundle Microsoft's x64 Evergreen Standalone Runtime installer. The build script requires a valid Microsoft Authenticode signature. At install time, the runtime installer runs only if WebView2 is not already registered. Microsoft documents Evergreen standalone deployment for offline installs in [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) and provides downloads at the [official WebView2 page](https://developer.microsoft.com/microsoft-edge/webview2/).

Without `-WebView2Installer`, the app package remains usable when WebView2 is already present; a missing runtime is left for the application startup UI to explain. Do not substitute Fixed Version runtime files without making a separate version/update decision.

## Installer compiler

The package is built with Inno Setup, which is not installed by this script. Its publisher currently asks commercial users to purchase a license; see [Inno Setup's commercial licensing page](https://jrsoftware.org/isinfo.php#license). Confirm the applicable compiler license before commercial production use.

## Build example

```powershell
.\packaging\build-installer.ps1 -PublishedApp .\artifacts\publish\win-x64 -WebView2Installer .\MicrosoftEdgeWebView2RuntimeInstallerX64.exe
```

Local driver test packaging (never for redistribution):

```powershell
.\packaging\build-installer.ps1 -PublishedApp .\artifacts\publish\win-x64 `
  -InterceptionPackage 'E:\Downloads\soft\Interception-v1.0.1-review\Interception' `
  -WebView2Installer .\MicrosoftEdgeWebView2RuntimeInstallerX64.exe `
  -EnableLocalInterceptionTest
```

The published input must be an x64 output folder containing `MultiSeatHost.exe`. The installer is per-user, creates shortcuts, offers a desktop shortcut, handles the optional offline WebView2 prerequisite, and launches the app after an interactive install. It does not silently install a driver or require administrator privileges for the app files.
