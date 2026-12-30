# Windows installer and bundled components

## Interception

The reviewed local input is Interception v1.0.1. Non-commercial use is subject to the repository's LGPL terms and distribution conditions; commercial distribution requires a separate applicable license. See the [official license overview](https://github.com/oblitum/Interception#license) and [licenses directory](https://github.com/oblitum/Interception/tree/master/licenses).

Driver packaging is off by default. A local test build requires `-EnableLocalInterceptionTest`, checks SHA-256 hashes for the reviewed x64 DLL and official installer, and is marked `LOCAL-NONREDISTRIBUTABLE`. No distribution right is asserted. Do not publish or share a driver-containing build until applicable written rights are obtained and reviewed. The local POC report says the official installer and user-mode DLL are unsigned, while installed driver files are signed; hashes detect substitution but do not authenticate a publisher or establish safety or licensing.

Setup checks `keyboard.sys` and `mouse.sys` against the pinned v1.0.1 SHA-256 hashes and verifies their Authenticode signatures. If both checks pass for both files, driver installation is skipped. Otherwise it asks the user before requesting UAC elevation, checks the pinned installer hash again, and runs the official command-line installer with `/install`. It logs the result without device identifiers, validates both installed driver hashes and signatures, and reports that Windows may need a restart without forcing one. Declining or canceling leaves the app installed and usable without routing. Setup does not edit app configuration or the registry. The app checks driver context when it starts.

## WebView2 Runtime

The installer can optionally bundle Microsoft's x64 Evergreen Standalone Runtime installer. The build requires a valid Microsoft Authenticode signature; setup verifies the embedded installer's signature again. Setup checks Microsoft's documented Runtime client registration (`{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`) and installs the bundled runtime when missing. See Microsoft's [WebView2 deployment guide](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) and [official download page](https://developer.microsoft.com/microsoft-edge/webview2/).

Without `-WebView2Installer`, setup explains that the prerequisite is missing and still launches the app. Do not substitute Fixed Version runtime files without a separate version and update decision.

## Installer builder

`build-installer.ps1` uses the inbox x64 .NET Framework `csc.exe` to compile `Installer.cs` as a WinForms executable. It embeds `MultiSeatHost-payload.zip` as a manifest resource and adds no runtime build tools. The installer does not invoke PowerShell. Run the finished executable with `--verify-only` to read and validate its embedded ZIP and required app executable without installing or changing anything.

## Build commands

Private local driver test build (not for redistribution):

```powershell
.\packaging\build-installer.ps1 -PublishedApp .\artifacts\publish\win-x64 `
  -InterceptionPackage 'E:\Downloads\soft\Interception-v1.0.1-review\Interception' `
  -WebView2Installer .\artifacts\MicrosoftEdgeWebView2RuntimeInstallerX64.exe `
  -EnableLocalInterceptionTest -OutputDirectory .\artifacts\setup-final
```

This creates `MultiSeatHost-LOCAL-NONREDISTRIBUTABLE-Setup.exe` and its inspectable payload ZIP. The published input must be x64 and contain `MultiSeatHost.exe`. Setup installs per-user, refuses to overwrite files while the app is running, creates a Start Menu shortcut, and launches the app as the interactive user. It never reboots automatically.
