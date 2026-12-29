# Desktop proof of concept status

The `exe` branch currently contains the existing app checkpoint and a Windows desktop architecture plan. A .NET host, WebView2 seats, loopback API, monitor management and native input routing have not yet been implemented or verified. The development PC is Windows 11 Home Single Language, version 25H2, build 26200.10251 (x64). The Interception driver has not yet been installed or tested on this PC.

An isolated x64 .NET 10 pass-through probe is now available at `tools/input-routing-probe/`. It builds successfully with zero warnings/errors. A safe no-driver run exits with “interception.dll is not beside the probe executable”; therefore this is only a built harness, not a driver or input test result. Windows currently enumerates two pointing devices (ELAN touchpad and a USB HID mouse); confirm their Interception hardware IDs after the driver is installed and tested.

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
