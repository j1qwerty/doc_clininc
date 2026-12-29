# Input routing probe

This isolated console probe checks whether the official Interception API can create a context, distinguish physical keyboard/mouse devices by hardware ID, and pass strokes through on the current Windows build. IDs are printed only in the live console and are not saved. It does not redirect input to a WebView, alter a stroke, install/uninstall the driver, or copy native driver binaries into the repository.

## Build

```powershell
dotnet build .\tools\input-routing-probe\InputRoutingProbe.csproj -c Release
```

For an actual run, obtain a reviewed x64 `interception.dll` from a licensed official package and place it beside the executable. Driver installation is a separate elevated action and is not performed by this probe. No native binary or installer belongs in Git.

## Run protocol

1. Keep the existing keyboard and mouse usable, leave this console visible, and close unrelated input tools.
2. Start with `dotnet run --project .\tools\input-routing-probe\InputRoutingProbe.csproj -c Release -- --seconds 60`.
3. During the one-minute window, type into a harmless text editor and move/click the USB mouse and touchpad separately. Confirm ordinary input reaches the focused app and the console reports separate device IDs.
4. Stop early with `Ctrl+Alt+Shift+F12`. The probe passes that stroke through, clears its filters and destroys its context in `finally`.
5. Confirm the console reports normal stop and repeat only after reviewing the first result.

The timeout bounds normal waiting; it is not a guarantee against a kernel-driver defect or OS hang. Do not run the probe until the driver package, signature, license and recovery steps have been reviewed. It uses one physical display and therefore needs no virtual display or phone. This is a feasibility check, not evidence of safe multi-seat routing or Windows 10 compatibility.
