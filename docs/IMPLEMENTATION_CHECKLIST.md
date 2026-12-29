# Windows desktop implementation checklist

This checklist tracks work on `exe`. A checked item needs implementation evidence; planned work is not complete merely because the target behavior is described.

## E0 — inventory and decisions

- [ ] Map existing screens, APIs, data tables, permissions, tests and external network features.
- [ ] Create a fresh desktop data store; verify the existing Node database is untouched.
- [ ] Define backup, restore and upgrade behavior for the new desktop data store.
- [ ] Verify .NET 10 and WebView2 deployment support on exact Windows 10/11 editions; resolve Windows 10 Home/Pro support status.
- [ ] Resolve interception driver sourcing, license, signing and fail-open feasibility; remove routing if unresolved.
- [ ] Run a small isolated pass-through/capture feasibility spike on the current Windows 11 25H2 PC before implementing host routing.
- [ ] Define supported Windows versions, monitors and keyboard layouts.

## E1 — desktop host

- [ ] Create the .NET 10 `net10.0-windows` x64 WinExe project and Per-Monitor V2 manifest.
- [ ] Implement STA startup, named mutex, tray lifetime and orderly disposal.
- [ ] Start Kestrel in-process with a verified loopback-only binding.
- [ ] Add versioned config loading, validation, atomic save and recovery.
- [ ] Serve doctor static assets and settings API with explicit SPA routing.
- [ ] Keep both seats usable when a secondary monitor or routing capability is absent.
- [ ] Add a first-launch wizard for runtime checks, monitor setup, optional driver flow, device binding, self-test and auto-start choice.
- [ ] Ensure wizard supports skip/finish-later, cancel, recovery after reboot and reopening setup from Settings.

## E2 — seats and displays

- [ ] Enumerate monitors with bounds, primary flag and DPI information.
- [ ] Implement identify overlays, selection and display-change re-snap.
- [ ] Host doctor and assistant WebViews with separate user-data folders.
- [ ] Add assistant restart and missing-monitor notification.
- [ ] Keep assistant available in a normal window when only one display is connected.
- [ ] Add fake-monitor tests, then validate physical display placement with a reviewed virtual display driver.
- [ ] Test repeated hot-plug notifications and stale-window cleanup.

## E3 — clinic workflows and data

- [ ] Migrate account/session and permission rules to host-owned APIs.
- [ ] Preserve medicines, prescription revisions, packing, inventory, patients/visits, billing, files, appointments and reports as applicable.
- [ ] Remove LAN, Wi-Fi, remote device, VM and network settings from UI, services, config, docs and scripts.
- [ ] Preserve audit history and attachment access controls.
- [ ] Implement fresh-store backup/restore and upgrade validation without touching the old Node database.

## E4 — install and startup

- [ ] Publish versioned `win-x64` artifacts with an explicit runtime strategy.
- [ ] Add opt-in per-user auto-start and remove only this app's registration.
- [ ] Integrate only a licensed, signed driver installer after explicit user/admin action; never disable Windows security settings.
- [ ] Document prerequisites, upgrade, rollback and uninstall.
- [ ] Verify clean install and upgrade using synthetic data.

## E5 — optional input routing

- [ ] Complete driver/rights review and prove capture failure returns input safely.
- [ ] Add bounded channel, target device binding, timeout and cancellation.
- [ ] Add CDP pointer/key dispatch with DPI and layout tests.
- [ ] Add tray and keyboard emergency disable, overflow behavior and crash recovery.
- [ ] Complete physical hardware tests before enabling this capability in a release.

## E6 — acceptance

- [ ] Automated regression, authorization, persistence, backup and lifecycle suites pass.
- [ ] Manual monitor, sleep/wake and input scenarios are recorded with hardware/OS details.
- [ ] Security, accessibility, performance and clinic workflow reviews are recorded.
- [ ] README and release docs match shipped behavior; no planned feature is described as complete.

Full acceptance criteria are in [the Windows desktop plan](EXE_WINDOWS_DESKTOP_PLAN.md) and [test scenarios](TEST_SCENARIOS.md).
