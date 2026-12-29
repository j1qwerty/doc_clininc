# Desktop proof of concept status

The `exe` branch currently contains the existing app checkpoint and a Windows desktop architecture plan. A .NET host, WebView2 seats, loopback API, monitor management and WebView input dispatch have not yet been implemented. The development PC is Windows 11 Home Single Language, version 25H2, build 26200.10251 (x64).

An isolated x64 .NET 10 probe is available at `tools/input-routing-probe/`. It builds with zero warnings/errors. On the installed Interception filters, the one-minute pass-through run delivered 1,414 mouse strokes and 44 keyboard strokes without a send/receive error. It reported the USB mouse as device slot 12 and the built-in keyboard as slot 3. A 15-second selective-capture run suppressed 416 strokes from USB mouse slot 12; the user confirmed the USB mouse stopped moving the pointer while the touchpad continued moving it. Interception did not report the ELAN touchpad as a device. This supports routing the external mouse while leaving the touchpad to normal Windows input.

The official installer and user-mode DLL report Authenticode `NotSigned`; the installed `keyboard.sys` and `mouse.sys` report `Valid`. The driver install and first input tests were on this Windows 11 build only. No WebView/CDP redirection, separate assistant keyboard, Windows 10 compatibility or deployment licensing has been tested or established.

No Windows hardware acceptance or deployment result is claimed by this document. The earlier Node app's automated results do not establish desktop host behavior.

## Evidence required for a desktop proof of concept

1. Record Windows edition/build, .NET SDK/runtime, WebView2 runtime and publish configuration.
2. Verify single-instance launch and orderly exit, including failure during partial startup.
3. Inspect listening sockets and prove the settings service is loopback-only.
4. Test primary-only and dual-monitor startup, identify overlay, disconnect/reconnect, sleep/wake and resolution changes.
5. Verify separate doctor/assistant WebView profiles and local authorization.
6. Use synthetic data to exercise the migrated clinic workflows and backup/restore.
7. If routing is prototyped, test driver unavailable, capture error, channel overflow, target close, emergency disable and machine restart with distinct devices.

For display testing without a physical second monitor, start with an injected fake monitor provider in automated tests. A reviewed third-party virtual display driver can then test actual Windows monitor enumeration and window placement. A phone viewer such as spacedesk is another option but uses LAN/TCP-IP or its documented USB mode and remains a separate test helper.

Record the exact configuration, outcome and remaining limits in [TEST_SCENARIOS.md](TEST_SCENARIOS.md). Do not treat input-routing results as a security-isolation certification.
