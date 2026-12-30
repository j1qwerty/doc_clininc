# Desktop proof of concept status

The `exe` branch now builds the Windows desktop host. Development system — Windows 11 Home Single Language 25H2, build 26200.10251 x64, .NET SDK 10.0.302, WebView2 Runtime 159.0.4402.78. The self-contained publish includes a private Node 22.23.2 worker.

## Desktop checks

- The release build succeeded. An isolated copy with synthetic accounts opened separate Doctor and Assistant WebView2 windows on the laptop screen. The doctor wizard and assistant queue loaded. Startup reported a working Interception context.
- The listener was observed at `127.0.0.1:5055`. A request from outside the host returned 403. A second launch exited with code 0 while the original listener remained active.
- All 14 clinic tests passed using the isolated worker adapter. These cover roles, prescription changes, packing, inventory, patients, billing, protected documents, appointments, reports and recovery.
- All 27 [synthetic routing checks](../tools/routing-tests/README.md) passed. They exercise the per-device emergency chord, independent modifiers, text, pointer bounds, buttons, scroll, cancellation and motion coalescing across button transitions.
- With no driver DLL in the isolated test build, both windows loaded in shared input mode. A synthetic WebView2 mouse press and release produced a click in the assistant target.
- After fixing installer stale-file retention on upgrade, rollback safety/shortcut cleanup, and single-pass payload verification (`e1f7ed2`), the fresh self-contained Release publish (`artifacts/publish-20261230/win-x64`) succeeded with zero warnings/errors. The isolated desktop check (`tools/desktop-check/Run.ps1`) passed (`PASS`). The rebuilt private local installer (`artifacts/release-20261230/MultiSeatHost-LOCAL-NONREDISTRIBUTABLE-Setup.exe`, 459 ZIP entries matching the prior payload layout) passed `--verify-only` with exit code 0. Clean-machine install/upgrade/uninstall tests remain open.

## Physical input evidence

An isolated x64 .NET 10 probe is available at `tools/input-routing-probe/`. It builds with zero warnings/errors. On the installed Interception filters, the one-minute pass-through run delivered 1,414 mouse strokes and 44 keyboard strokes without a send/receive error. It reported the USB mouse as device slot 12 and the built-in keyboard as slot 3. A 15-second selective-capture run suppressed 416 strokes from USB mouse slot 12; the user confirmed the USB mouse stopped moving the pointer while the touchpad continued moving it. No separate touchpad event was observed during that probe. Later passive enumeration returned the ELAN device in slot 11 and, after reconnection, the USB mouse in slot 12 with a different hardware ID. The router uses the identifier and rechecks the device during use. Slot numbers can change.

The official installer and user-mode DLL report Authenticode `NotSigned`; the installed `keyboard.sys` and `mouse.sys` report `Valid`. The driver install and first input tests were on this Windows 11 build only. A separate assistant keyboard, Windows 10 compatibility and deployment licensing remain open.

The first physical desktop trials detected the correct device but timed out with sluggish movement. After moving the cursor to a native click-through overlay and coalescing motion, the USB mouse produced a trusted press, release and click inside the assistant target. The host accepted the click, released routing and exited the trial. The user confirmed the movement was smooth enough. A repeat `INPUT-09` run on `2026-12-30` with auto-signed-in synthetic seats (`tools/desktop-check/DesktopCheck.cs`) again detected the expected USB mouse, delivered trusted `mousedown`/`mouseup`/`click` events inside the target at `(394, 547)`, accepted the click, released routing and exited with `PASS`. This result covers the assistant target on one laptop display. The next physical session should cover a second monitor, a separate keyboard and simultaneous work in both seats.

## Repeatable acceptance protocol

1. Record Windows edition/build, .NET SDK/runtime, WebView2 runtime and publish configuration.
2. Verify single-instance launch and orderly exit, including failure during partial startup.
3. Inspect listening sockets and prove the settings service is loopback-only.
4. Test primary-only and dual-monitor startup, identify overlay, disconnect/reconnect, sleep/wake and resolution changes.
5. Verify separate doctor/assistant WebView profiles and local authorization.
6. Use synthetic data to exercise the migrated clinic workflows and backup/restore.
7. If routing is prototyped, test driver unavailable, capture error, channel overflow, target close, emergency disable and machine restart with distinct devices.

For display testing without a physical second monitor, start with an injected fake monitor provider in automated tests. A reviewed third-party virtual display driver can then test actual Windows monitor enumeration and window placement. A phone viewer such as spacedesk is another option but uses LAN/TCP-IP or its documented USB mode and remains a separate test helper.

Record the exact configuration, outcome and remaining limits in [TEST_SCENARIOS.md](TEST_SCENARIOS.md). Do not treat input-routing results as a security-isolation certification.
