# Local one-command test launch (auto-login & isolated synthetic data)

These commands launch a **disposable synthetic copy** of Doc Clinic with both **Doctor** and **Assistant** open side by side and already signed in, leaving your normal `%LOCALAPPDATA%\MultiSeatHost` database untouched.

Production `MultiSeatHost.exe` intentionally keeps separate Doctor and Assistant password sign-ins enabled (never put hardcoded auto-login into the production build).

## 1. Live dual-cursor session (USB mouse isolated to Assistant + touchpad for Doctor)

```powershell
.\tools\desktop-check\Run.ps1 -KeepOpen -PhysicalMouse
```

What happens:
1. Uses `artifacts\publish\win-x64\interception.dll` by default (pass `-DriverDll <path>` if stored elsewhere, and optionally `-ExpectedMouse 'VID_10C4&PID_0005'` to lock to one model).
2. Opens both **Doctor** and **Assistant** side by side, creates synthetic accounts (`SyntheticDoctor1` / `SyntheticAssistant1`), logs both seats in, and seeds 14 dummy medicines (tablet, capsule, sachet, syrup, eye drops, ointment, cream, gel, injection, inhaler, nasal spray, patch), 5 dummy patients, and 2 mixed sample prescriptions in the Assistant queue.
3. Shows a **`Doc Clinic · USB mouse test`** dialog on top. Click **Start** with the **touchpad**, then immediately wiggle **only the USB mouse** (10s window).
4. Click the target in **Assistant** with the green pointer. Once accepted, **live dual-cursor routing stays enabled** and both windows stay open so you can test packing/revisions in parallel.
5. Press **Ctrl + Alt + Shift + F12** (or use **Release all input** in the tray) to release the USB mouse anytime. Close the **Doctor** window to exit.

> Close any other running `MultiSeatHost.exe` first (single-instance mutex and port `127.0.0.1:5055`).

## 2. Live shared-input session (no driver needed)

```powershell
.\tools\desktop-check\Run.ps1 -KeepOpen
```

Opens both seats auto-signed-in side by side using normal shared Windows input.

## 3. Automated checks (exit with `PASS` / `FAILED`)

```powershell
# Isolated physical USB mouse target-click check (INPUT-09)
.\tools\desktop-check\Run.ps1 -PhysicalMouse -DriverDll .\artifacts\publish\win-x64\interception.dll -ExpectedMouse 'VID_10C4&PID_0005'

# Headless/shared-input WebView workflow check (INPUT-08)
.\tools\desktop-check\Run.ps1
```

## Notes

- Each run creates a fresh isolated folder under `artifacts\desktop-check-<id>` (ignored by Git).
- Never use real patient records in these synthetic test runs.
- For the normal production desktop app (with real password sign-in and persistent records under `%LOCALAPPDATA%\MultiSeatHost`), run `artifacts\publish\win-x64\MultiSeatHost.exe` or install the package documented in [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).
