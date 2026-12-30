# Agent handoff for Doc Clinic Windows desktop

## Objective

Continue work in E:\saturday\doc_clinic on branch `exe`. Read the root README, this file, EXE_WINDOWS_DESKTOP_PLAN.md, POC_REPORT.md, IMPLEMENTATION_CHECKLIST.md, DEPLOYMENT_GUIDE.md, TEST_SCENARIOS.md and packaging/LICENSING.md. Inspect git status and recent commits before editing. Keep `main` and the existing Node database intact. Commit each significant change with explicit file paths. Never amend shared HEAD or stage unrelated changes.

The user wants a Windows 10 and 11 x64 desktop application for one doctor and one assistant. Today the laptop has one display, a touchpad, its built-in keyboard and a USB mouse. The user expects a second monitor and keyboard later. Both windows must work side by side on one display. The doctor uses ordinary Windows input. The assistant can use the separately bound USB mouse and eventually a second keyboard.

## Current implementation

- MultiSeatHost contains a .NET 10 WinForms host, WebView2 windows, tray controls, local Kestrel API and seat settings. Kestrel binds 127.0.0.1:5055. Each WebView receives a separate per-launch seat credential and separate data directory.
- The existing vanilla HTML/CSS/JavaScript in public/ is reused. React is deferred. A bundled Node process runs the existing clinic SQLite domain through JSON lines over standard input/output. It has no HTTP listener. Clinic accounts, prescriptions, revisions, packing, inventory, patients, billing, files, appointments, reports and backups are retained.
- New records live under %LOCALAPPDATA%\MultiSeatHost\records. The old Node database is untouched. Settings, WebView profiles and logs live under the same application data root.
- InputRouterService uses the Interception driver and an opt-in hardware ID binding. The native pointer overlay follows the latest mouse position. Adjacent movement events are combined before WebView2 dispatch while button and wheel ordering is preserved. A timed test must succeed before enabling routing. Tray release and Ctrl+Alt+Shift+F12 stop routing. A crash marker prevents automatic routing after an interrupted session.
- packaging/ builds a self-contained Windows installer with an embedded ZIP. The private test variant includes the Interception installer and DLL plus the Microsoft WebView2 offline installer. Setup asks for elevated driver installation when needed, starts the app as the user and never forces a restart. Review the source and licensing before any distribution.

## Verified evidence

- Windows 11 Home Single Language 25H2 build 26200.10251 x64. .NET SDK 10.0.302 and WebView2 159.0.4402.78.
- The official Interception v1.0.1 driver was installed on this PC and loaded after restart. Pass-through delivered 1,414 mouse and 44 keyboard strokes. A selective test suppressed 416 USB mouse strokes while the touchpad worked.
- With both devices connected, Interception returned distinct IDs for ELAN and USB VID_10C4&PID_0005. Slots 11 and 12 were observed on this machine. Never hardcode slot numbers.
- The first WebView trial was sluggish and missed the target. The native pointer and coalesced movement change fixed the observed issue. A physical USB click produced trusted mousedown, mouseup and click inside the assistant target. The host accepted the click, released routing and the user reported smooth enough movement.
- The isolated desktop test opened both WebViews, initialized and signed in separate accounts, checked doctor-only settings, issued and packed a synthetic prescription and created a backup. Shared-input fallback and synthetic CDP click passed.
- The isolated host listened on 127.0.0.1:5055, rejected an unauthenticated request with 403 and rejected duplicate launch. The test host was closed afterward.
- npm test passed 14 clinic tests. The routing test project passed 27 synthetic checks. Release publish compiled without warnings or errors.
- The earlier private installer passed --verify-only. Its embedded ZIP matched all 451 published files by hash. The final installer build and any additional verification should be checked against the current source and publish output.

## Continue from here

1. Inspect git status and log. Review uncommitted documentation, CI, installer and desktop-check changes. Preserve other work. Review the installer rollback and build the latest installer into a fresh output directory if source changed since the last build.
2. Run the synthetic clinic and routing suites and publish the current host. Use Luna Low for testing if available and explicitly authorized. Use tools/desktop-check/Run.ps1 for the isolated WebView workflow. Physical mode requires an explicit user choice and a connected USB mouse. Do not start capture while the user is working without their agreement.
3. For the next physical session test a second display in extended mode, hot-plug, DPI, sleep/wake and a second keyboard. Verify simultaneous typing and packing, emergency release, device unplug, window close and restart. Record actual observations. Physical printer acceptance and backup restore also remain open.
4. Test installation, upgrade, canceled elevation and uninstall on clean Windows 10 and 11 machines. Windows 10 Home/Pro is outside the current .NET 10 supported matrix. Record exact editions and builds. Complete driver distribution licensing before sharing any installer.
5. Update POC_REPORT.md and TEST_SCENARIOS.md with evidence and limits. Commit scoped changes. Push only if requested.

## Local artifacts

The self-contained app is under artifacts/publish/win-x64. The private installer with the latest installer source is artifacts/release/MultiSeatHost-LOCAL-Verified-Setup.exe. Build outputs and driver binaries are ignored by Git. The latest installer verification used `--verify-only` and returned 0. Setup does not yet have a clean-machine installation acceptance result. Use a fresh output directory when rebuilding with packaging/build-installer.ps1. See packaging/LICENSING.md for the command and prerequisites.

## Machine setup records

The user's setup instructions require reading E:\notes\setup\AGENTS.md, README.md and CATALOG.md before changing PC installations or configuration. Record verified changes, update applicable snapshots and logs, and review staged changes in E:\notes before committing or pushing. The notes repository had unrelated staged and unstaged work during the previous session. Preserve it. The installed Interception record is in configs/interception-driver.md.

Use synthetic data for all work. Avoid recording passwords, session credentials, raw hardware identifiers or patient information in logs. Do not disable Windows security protections. If the driver is unavailable, shared input remains usable. Do not claim Windows 10, second-monitor or second-keyboard acceptance until tested.
