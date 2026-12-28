# Windows desktop (`exe`) branch plan

**Status:** architecture and delivery plan. This document does not claim implementation is complete.

## 1. Goal and boundaries

Build a single Windows x64 desktop application for the existing one-doctor, one-assistant clinic workflow. Preserve the useful clinic screens, domain rules, records and audit behavior from the current app wherever migration and security review support it. Replace its multi-mode deployment surface with a native Windows host.

This branch is Windows-only. It will have no Wi-Fi or LAN access, remote browser clients, phone/tablet mode, VirtualBox/VM seat, network workstation listener, or cloud dependency. HTTP is allowed only on loopback for the in-process UI/settings API. Do not bind Kestrel to a wildcard or network interface. Existing external network features must be removed from runtime code, UI, configuration, scripts, tests and documentation as each slice is migrated.

## 2. Target architecture

```text
MultiSeatHost/
├── MultiSeatHost.csproj          # .NET 10 Windows x64, WinForms, ASP.NET Core
├── app.manifest                  # Per-monitor DPI awareness
├── Program.cs                    # Single-instance host and lifetime coordination
├── Config/SeatConfig.cs
├── Services/                     # Config, monitors, routing, startup
├── Controllers/SeatSettingsController.cs
├── Forms/                        # Doctor, assistant and tray context
├── wwwroot/doctor/               # Reused/built doctor web UI
└── wwwroot/assistant/            # Reused/built assistant web UI
```

Use `Microsoft.NET.Sdk.Web`, `net10.0-windows`, `OutputType=WinExe`, `UseWindowsForms=true`, x64 target and nullable/implicit usings. Add the current supported stable WebView2 SDK version and pin it; do not use a floating `1.0.*` package version. Include a manifest with Per-Monitor V2 DPI awareness. Native interception binaries, if approved, must be sourced, versioned, licensed and architecture-checked; never invent or silently substitute `interception.dll`.

The host runs Kestrel on an available loopback-only port and exposes only the local UI/settings API. Doctor and assistant WebViews use different user-data directories. The doctor WebView hosts the existing doctor application including settings. The assistant WebView hosts a restricted assistant application. The tray menu provides settings access, assistant restart, input-routing emergency disable and orderly exit.

## 3. Startup and shutdown lifecycle

1. Enter through `[STAThread]` and acquire a named per-user mutex. A second launch exits without starting another server or window.
2. Build the web host and register config, monitor, startup and routing services as shared singletons. Configure only loopback binding, static assets, API routes, and explicit SPA fallbacks.
3. Start Kestrel without blocking the WinForms message loop. Surface startup failures in a useful local error screen/tray notice and clean up partial startup.
4. Load configuration from `%LocalAppData%\MultiSeatHost\seat-config.json`. Validate and version the file; write atomically, preserve a recoverable backup, and apply safe defaults on invalid or missing values.
5. For `--autostart`, wait briefly for Windows display enumeration to settle. Open the doctor seat on the primary display. Open the assistant only when the configured secondary display is present; otherwise notify once and watch display changes.
6. Display changes re-enumerate screens and re-snap an existing assistant window. Do not create duplicate windows on repeated notifications.
7. On exit, stop input routing first and release any native interception context in `finally`, then close WebViews/forms, stop and dispose the web host, unsubscribe system events, and release the mutex.

## 4. Configuration and monitor behavior

Persist a versioned configuration containing the assistant monitor device name, optional assistant mouse and keyboard hardware IDs, auto-start setting, cursor sensitivity and routing enabled state. Keep secrets and raw device data out of logs. Do not persist coordinates as monitor identity.

The monitor service reports device name, bounds, primary state and DPI scale from Windows display enumeration. An identify action briefly shows a numbered click-through overlay on each display. The assistant form is positioned and sized to the chosen monitor, with a safe windowed recovery path if the display disappears. Monitor selection and recovery remain usable without input interception.

## 5. Local settings API

Expose a small, loopback-only API for status, monitor listing/identification/selection, binding and unbinding device IDs, auto-start and assistant relaunch. Validate inputs, serialize operations that change shared state, return clear error codes, and enforce same-origin/loopback access. No endpoint may configure a network listener or accept remote workstation clients.

Binding listens for a bounded period and returns the first matching mouse movement or keyboard press hardware identifier. Cancel, timeout and host shutdown must all complete the request and restore ordinary input. Device identifiers are sensitive local configuration and must not be rendered to unrelated browser origins.

## 6. Input routing: gated critical path

Input routing is a later, optional milestone. Begin with an explicit capability probe and no interception unless the user has installed an approved compatible driver and deliberately enabled routing. The app must run normally without the driver. Never ask users to weaken Windows security protections as a routine installation step.

Separate the native capture loop from UI/WebView dispatch with a bounded `Channel<InputEvent>`. The capture loop must avoid UI calls, allocations where practical, blocking work and async continuations. Non-bound input is passed through promptly. Bound assistant input is routed only while routing is enabled and the assistant WebView is ready. Channel overflow, stale targets, driver errors and shutdown must disable routing and restore pass-through safely.

The emergency kill action must be reachable from the tray and a tested global shortcut. It disables routing and releases the native context. Verify whether the driver permits safe pass-through after a failure; if it cannot be guaranteed, do not ship interception. Device binding must distinguish keyboards/mice by stable hardware IDs and reject ambiguous or missing matches.

The dispatch worker translates mouse and keyboard events into WebView2 DevTools Protocol input events. Keep independent virtual pointer and modifier state, clamp coordinates to the assistant viewport, account for DPI, and reset state on focus/monitor/target loss. Key translation must cover layout, dead-key, modifier and Caps Lock behavior; test it against supported layouts. Avoid promising faithful global input semantics until measured.

Assistant WebView guardrails include disabled context menus and DevTools shortcuts, no native select popups where they break routed clicks, and an injected pointer indicator with pointer events disabled. These controls improve usability; they are not a security boundary. Keep authorization in the application/API.

## 7. Auto-start and packaging

Provide an explicit per-user auto-start toggle. Prefer a per-user Startup shortcut or documented `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value with correctly quoted executable path and `--autostart`. Remove only the value owned by this application. Do not install services or drivers silently. Driver setup, if retained after review, is a separate signed and documented prerequisite with a clear uninstall path.

Publish `win-x64` and define whether deployment is framework-dependent or self-contained. Include WebView2 runtime prerequisite handling, app assets, version metadata and upgrade/rollback guidance. Do not copy arbitrary native DLLs from a developer machine. Preserve user data during app upgrades and provide a tested export/backup/restore flow.

## 8. Data and feature migration

Inventory the existing Node.js domain, schema, API contracts, UI assets and tests before moving responsibilities. Keep clinic workflows such as accounts/permissions, medicines, prescriptions/revisions, packing, inventory, patients/visits, bills, files, appointments, reports and backups where applicable. Decide whether the current SQLite file can be reused or needs a one-way migration; document schema mapping, validation, backup and rollback before writing migration code.

Remove network-only modes and UI completely on this branch: LAN enrollment, device pairing for remote clients, remote workstation preview/agent, host-only VM, network TLS setup, phone/tablet instructions, and their scripts/configuration/tests. Retain local monitor enumeration and local device binding because they serve the desktop seats. Do not delete records or tables without a migration and backup policy.

## 9. Delivery milestones and gates

| Milestone | Deliverable | Gate |
| --- | --- | --- |
| E0 — Inventory | Feature/data map, dependency audit, risk register, chosen migration and licensing decisions | Existing behaviors and network-only surface are identified; no data is modified. |
| E1 — Host shell | .NET 10 WinForms tray app, mutex, loopback Kestrel, config service, static doctor UI | Single-instance, graceful start/stop, no externally reachable port, config recovery. |
| E2 — Displays and seats | Monitor list/identify/select, doctor and assistant WebViews, separate profiles, display reconnect | Correct display placement, independent storage, no duplicate or orphaned windows. |
| E3 — Clinic feature migration | Local-only APIs and existing workflows/data carried into desktop host | Role authorization, audit, persistence, backup and restore scenarios pass. |
| E4 — Startup/package | User-level auto-start, publish artifacts and upgrade/rollback docs | Install/update/remove tested on clean and upgraded Windows profiles. |
| E5 — Optional routing prototype | Capability detection, binding, bounded channel, CDP dispatch, kill switch | Driver absent/failure/overflow/shutdown all fail open; no input loss/crossover in hardware tests. |
| E6 — Acceptance | Accessibility, security, performance, real multi-monitor and recovery review | Explicit clinic acceptance; no unsupported clinical or isolation claims. |

Do not start E5 until E1–E4 are stable. If fail-open routing cannot be demonstrated on supported hardware/Windows versions, deliver the desktop app without routing and leave the assistant seat as a standard WebView.

## 10. Verification strategy

Automated coverage includes configuration validation/atomic writes, local API authorization and loopback binding, monitor selection logic, single-instance lifecycle, startup registration ownership, WebView profile isolation, data migration, backups, and clinic workflow regression. Static checks and unit/integration tests are required for implementation milestones. Hardware acceptance separately covers monitor hot-plug/resolution/DPI, driver-present and driver-absent behavior, distinct input devices, simultaneous seat use, kill switch, app crash, shutdown, sleep/wake and recovery. Record OS/build, device models and exact results; never label unrun hardware scenarios as passed.

## Decisions to lock before implementation

- Confirm .NET 10 is installed and supported on the target deployment machines.
- Choose and verify an approved interception driver/binary, license and signing/distribution model, or remove routing from scope.
- Choose the persistence migration strategy and the supported upgrade path from the current Node app.
- Decide whether one monitor should show a usable assistant window when no secondary display exists.
- Define supported Windows versions, display count, keyboard layouts, backup retention and clinic acceptance owner.
