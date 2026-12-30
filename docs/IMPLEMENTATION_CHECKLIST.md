# Desktop implementation checklist

Checked items describe implemented functionality. See [POC_REPORT.md](POC_REPORT.md) for observed results and [TEST_SCENARIOS.md](TEST_SCENARIOS.md) for acceptance criteria.

## E0–E2 · Host and displays

- [x] Keep the existing vanilla UI, role rules and clinic logic. Isolate the new desktop database from the original app.
- [x] Create an x64 .NET 10 WinForms host with a per-user mutex, STA message loop, tray, startup configuration and local Kestrel API.
- [x] Add separate WebView2 profiles, screen identification, window placement, single-screen fallback, startup checks, setup wizard and a configurable Windows login launch.
- [ ] Verify physical extended desktop, hot-plug, sleep/wake, mixed DPI, reconnect and resolution changes.

## E3 · Clinic operations

- [x] Retain accounts, permissions, catalogue, prescriptions, packing, revisions, audit, assistant preview, stock, patients, synthetic billing, files, printing, appointments, reports and backup.
- [x] Remove legacy network, pairing, workstation and VM controls, listeners, launchers and tests. The test adapter binds only to loopback.
- [ ] Rehearse desktop upgrade and manual rollback with a separate backup. Check physical printing, download policies and restore on the intended machine.

## E4 · Packaging

- [x] Publish self-contained win-x64 output and provide a local setup build with WebView2, optional Interception installation, launch and diagnostics.
- [ ] Test setup, upgrade, declined elevation, reboot and removal on clean Windows 10 and 11 installations.
- [ ] Complete package signing, redistribution approval and OS edition review before external deployment.

## E5–E6 · Input and acceptance

- [x] Run Interception pass-through and selective suppression on the development laptop.
- [x] Implement hardware matching, timed binding, mouse-only mode, bounded input queue, CDP dispatch, driver startup check and emergency release.
- [x] Confirm that a physical USB mouse click reaches the assistant target on the laptop screen. Repeat the software target check in shared input mode.
- [ ] Confirm the full USB mouse → assistant pointer → packing workflow with physical input and the doctor touchpad in parallel.
- [ ] Exercise a second keyboard, supported key layouts, independent typing, the physical emergency chord and failure recovery.
- [ ] Complete clinical, security, operational and accessibility review before using real records.
