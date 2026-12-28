# Desktop proof of concept status

The `exe` branch currently contains the existing app checkpoint and a Windows desktop architecture plan. A .NET host, WebView2 seats, loopback API, monitor management and native input routing have not yet been implemented or verified.

No Windows hardware acceptance or deployment result is claimed by this document. The earlier Node app's automated results do not establish desktop host behavior.

## Evidence required for a desktop proof of concept

1. Record Windows edition/build, .NET SDK/runtime, WebView2 runtime and publish configuration.
2. Verify single-instance launch and orderly exit, including failure during partial startup.
3. Inspect listening sockets and prove the settings service is loopback-only.
4. Test primary-only and dual-monitor startup, identify overlay, disconnect/reconnect, sleep/wake and resolution changes.
5. Verify separate doctor/assistant WebView profiles and local authorization.
6. Use synthetic data to exercise the migrated clinic workflows and backup/restore.
7. If routing is prototyped, test driver unavailable, capture error, channel overflow, target close, emergency disable and machine restart with distinct devices.

Record the exact configuration, outcome and remaining limits in [TEST_SCENARIOS.md](TEST_SCENARIOS.md). Do not treat input-routing results as a security-isolation certification.
