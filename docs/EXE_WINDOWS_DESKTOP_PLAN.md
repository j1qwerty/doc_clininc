# Windows desktop (`exe`) branch plan

**Status** — The first local Windows build is implemented. See [current evidence](POC_REPORT.md) and the [release checklist](IMPLEMENTATION_CHECKLIST.md). The remaining design below describes the target behavior and release gates.

## Implementation decisions

- The app uses one .NET 10 project. Kestrel listens on `127.0.0.1:5055`. Every WebView request carries a per-launch seat credential. Settings also require a doctor login.
- Existing `public/` files publish into `wwwroot/`. Both seats load the same UI with different roles, profiles and origins of input. The host starts a bundled Node.js child connected by standard input/output to retain the existing SQLite rules. It has no listening socket.
- On a laptop, both seats open side by side. The assistant can use just a mouse. Persistent routing requires a successful timed test and explicit enablement. A stale active marker disables automatic capture after a crash.
- The per-user setup package contains the self-contained app. The private local variant also includes the driver installer, x64 API DLL and offline WebView2 installer. Driver installation requires an explicit choice and Windows elevation. Startup performs a passive context check. Driver failure leaves shared input available.
- Display awareness uses the WinForms PerMonitorV2 setting. Doctor and assistant implementations share `Forms/SeatForm.cs`. `Forms/TrayManager.cs` owns the message loop, timed test and release controls.
- The assistant pointer is a native click-through overlay. It reads the latest physical position independently of WebView2. The dispatcher combines adjacent motion samples, retaining the exact position of each click and scroll.

## 1. Goal and boundaries

Build a single Windows x64 desktop application for the existing one-doctor, one-assistant clinic workflow. Preserve useful screens, domain rules and audit behavior from the current app. Start with a fresh desktop data store; do not import the current Node app's SQLite database. Leave the old app and its data untouched. Replace the multi-mode deployment surface with a native Windows host.

This branch is Windows-only and targets Windows 10 and Windows 11 x64. It will have no Wi-Fi or LAN access, remote browser clients, phone/tablet mode, VirtualBox/VM seat, network workstation listener, or cloud dependency. HTTP is allowed only on loopback for the in-process UI/settings API. Do not bind Kestrel to a wildcard or network interface. Existing external network features must be removed from runtime code, UI, configuration, scripts, tests and documentation as each slice is migrated.

Windows 10 compatibility is an explicit verification gate, not an assumption. Microsoft's current .NET 10 support matrix limits Windows 10 support to Enterprise/LTSC editions; Windows 10 Home/Pro is outside that supported matrix. Test the exact Windows 10 editions/builds intended for users and decide whether to accept unsupported runtime behavior, select another supported framework/runtime strategy, or narrow the supported OS list. Windows 10 Home and Pro reached end of Microsoft support on 14 October 2025; explain this support status if those editions are still targeted.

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
├── wwwroot/                      # Existing vanilla HTML/CSS/JS assets, adapted for the host
└── wwwroot/assistant/            # Existing assistant experience, separated if needed
```

Reuse the current app's vanilla HTML, CSS and JavaScript from `public/` first. Do not introduce React during the initial host build. Reorganize/build assets only as needed for the doctor and assistant WebViews; create a React app later only if a concrete need emerges. Use `Microsoft.NET.Sdk.Web`, `net10.0-windows`, `OutputType=WinExe`, `UseWindowsForms=true`, x64 target and nullable/implicit usings. Add the current supported stable WebView2 SDK version and pin it; do not use a floating `1.0.*` package version. Include a manifest with Per-Monitor V2 DPI awareness. Native interception binaries, if approved, must be sourced, versioned, licensed, signed, architecture-checked and integrity-verified; never invent or silently substitute `interception.dll`.

The host runs Kestrel on an available loopback-only port and exposes only the local UI/settings API. Doctor and assistant WebViews use different user-data directories. The doctor WebView hosts the existing doctor application including settings. The assistant WebView hosts a restricted assistant application. The tray menu provides settings access, assistant restart, input-routing emergency disable and orderly exit.

## 3. Startup and shutdown lifecycle

1. Enter through `[STAThread]` and acquire a named per-user mutex. A second launch exits without starting another server or window.
2. Build the web host and register config, monitor, startup and routing services as shared singletons. Configure only loopback binding, static assets, API routes, and explicit SPA fallbacks.
3. Start Kestrel without blocking the WinForms message loop. Surface startup failures in a useful local error screen/tray notice and clean up partial startup.
4. Load configuration from `%LocalAppData%\MultiSeatHost\seat-config.json`. Validate and version the file; write atomically, preserve a recoverable backup, and apply safe defaults on invalid or missing values.
5. For `--autostart`, wait briefly for Windows display enumeration to settle. Open the doctor seat on the primary display. Open the assistant on the selected second display when present; with one display, open it as a normal window on the primary display so its workflows can still be tested and used.
6. Display changes re-enumerate screens and re-snap an existing assistant window. Do not create duplicate windows on repeated notifications. If a second display disconnects, move the assistant back to a visible window on the primary display instead of hiding it.
7. On exit, stop input routing first and release any native interception context in `finally`, then close WebViews/forms, stop and dispose the web host, unsubscribe system events, and release the mutex.

## 4. Configuration and monitor behavior

Persist a versioned configuration containing the assistant monitor device name, optional assistant mouse and keyboard hardware IDs, auto-start setting, cursor sensitivity and routing enabled state. Keep secrets and raw device data out of logs. Do not persist coordinates as monitor identity.

The monitor service reports device name, bounds, primary state and DPI scale from Windows display enumeration. An identify action briefly shows a numbered click-through overlay on each display. The assistant form is positioned and sized to the chosen monitor, with a safe windowed recovery path if the display disappears. Monitor selection and recovery remain usable without input interception.

## 5. Local settings API

Expose a small, loopback-only API for status, monitor listing/identification/selection, binding and unbinding device IDs, auto-start and assistant relaunch. Validate inputs, serialize operations that change shared state, return clear error codes, and enforce same-origin/loopback access. No endpoint may configure a network listener or accept remote workstation clients.

Binding listens for a bounded period and returns the first matching mouse movement or keyboard press hardware identifier. Cancel, timeout and host shutdown must all complete the request and restore ordinary input. Device identifiers are sensitive local configuration and must not be rendered to unrelated browser origins.

## 6. First-launch setup wizard

First launch opens a guided setup flow with clear progress, Back/Next, skip/finish-later where safe, and a summary that can be reopened from Settings. It should detect and explain each prerequisite instead of requiring users to find command-line tools.

1. Welcome, scope and local data location; explain this installs a Windows desktop app and has no network-seat mode.
2. Check Windows version/architecture, WebView2 Runtime and required app files. Offer the approved runtime installer path when missing.
3. Configure the doctor seat and enumerate/identify displays. Select the assistant monitor or continue in doctor-only mode.
4. Detect the optional input-routing driver. Explain the capability, publisher, license and required administrator/restart steps before any install action. Do not install a kernel driver silently.
5. If the driver is not installed, let the user continue without routing. If an approved installer exists and the user chooses Install, launch it through a signed elevated installer flow, report success/failure, and resume after any required reboot.
6. Detect and bind assistant keyboard and mouse individually. Show the device identity in a privacy-conscious readable form and provide a cancel/unbind path.
7. Run a pass-through and routed-input self-test with an always-visible stop control. Keep routing off until the user explicitly enables it and the test succeeds.
8. Offer per-user auto-start as an explicit choice, show a final configuration summary, and allow each setting to be changed later.

The assistant seat is available with one display. On a single display, keep doctor and assistant in independent resizable windows that can be arranged side by side or brought forward. When a second display later becomes available, allow the assistant window to snap there. Independent simultaneous input still depends on safe device routing; ordinary one-display window use does not prove multi-seat input isolation.

### Testing without a physical second display

First test the monitor-selection and placement logic with an injected fake monitor provider; this needs no system driver. Then test real Windows display enumeration and window placement using a virtual display driver. A current candidate is the [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver), which documents Windows 10/11 support and a signed x64 package, but it is third-party display software requiring administrator approval. It is a test aid, not a dependency of MultiSeatHost. Review its current release/signature and recovery path before installing it.

Using a phone as the visible virtual display is also possible with a tool such as spacedesk, but it sends display output over a LAN/TCP-IP connection (or a documented USB mode). Keep that helper outside the app; it does not change the app's no-network boundary. For the simplest first pass, fake-monitor unit/integration coverage plus a virtual display driver is preferable to adding a phone streaming dependency.

Never make the wizard disable Memory Integrity, Secure Boot or driver-signing enforcement. If Windows blocks the selected driver, report that routing is unavailable and finish setup in local desktop mode. Do not claim that a successful install proves the driver safe or compatible.

## 7. Input routing: gated critical path

Input routing is a later, optional milestone. Begin with an explicit capability probe and no interception unless the user has installed an approved compatible driver and deliberately enabled routing. The app must run normally without the driver. Never ask users to weaken Windows security protections as a routine installation step.

Separate the native capture loop from UI/WebView dispatch with a bounded `Channel<InputEvent>`. The capture loop must avoid UI calls, allocations where practical, blocking work and async continuations. Non-bound input is passed through promptly. Bound assistant input is routed only while routing is enabled and the assistant WebView is ready. Channel overflow, stale targets, driver errors and shutdown must disable routing and restore pass-through safely.

The emergency kill action must be reachable from the tray and a tested global shortcut. It disables routing and releases the native context. Verify whether the driver permits safe pass-through after a failure; if it cannot be guaranteed, do not ship interception. Device binding must distinguish keyboards/mice by stable hardware IDs and reject ambiguous or missing matches.

The dispatch worker translates mouse and keyboard events into WebView2 DevTools Protocol input events. Keep independent virtual pointer and modifier state, clamp coordinates to the assistant viewport, account for DPI, and reset state on focus/monitor/target loss. Key translation must cover layout, dead-key, modifier and Caps Lock behavior; test it against supported layouts. Avoid promising faithful global input semantics until measured.

Assistant WebView guardrails include disabled context menus and DevTools shortcuts, no native select popups where they break routed clicks, and an injected pointer indicator with pointer events disabled. These controls improve usability; they are not a security boundary. Keep authorization in the application/API.

### Driver and framework research

The proposed Interception driver is not a Microsoft inbox driver. Microsoft documents Virtual HID Framework (VHF) as a framework for a driver to create a virtual HID device; it is not a drop-in method to capture and suppress a selected physical keyboard/mouse while passing other devices through. A custom VHF/KMDF solution would mean owning, testing, signing and supporting a kernel driver, so it is not automatically simpler.

Microsoft's [Raw Input API overview](https://learn.microsoft.com/en-us/windows/win32/inputdev/about-raw-input) does let an app distinguish among multiple physical input devices, which is useful for the setup wizard's detect/bind step. It is an observation/input API and does not by itself suppress one physical device's events from other Windows apps. Microsoft's [keyboard/mouse HID driver guidance](https://learn.microsoft.com/en-us/windows-hardware/drivers/hid/keyboard-and-mouse-hid-client-drivers) and [keyboard filter sample](https://learn.microsoft.com/en-us/samples/microsoft/windows-driver-samples/keyboard-input-wdf-filter-driver-kbfiltr/) are references for driver authors, not an installable ready-made multi-seat driver; the sample is specifically a keyboard filter example. Microsoft requires appropriate signing for kernel-mode driver packages on supported x64 Windows versions; see [driver signing](https://learn.microsoft.com/en-us/windows-hardware/drivers/install/driver-signing). There is no Microsoft-provided generic package identified in these sources that replaces Interception for this app's per-device capture-and-suppress requirement.

The official [Interception repository](https://github.com/oblitum/Interception) currently lists release `v1.0.1` and says its code was tested from Windows XP to Windows 10. It requires an elevated installer. Its README describes a non-commercial LGPL option and separate commercial licensing; one commercial license includes an installer library for embedding installation. Get written license/distribution approval before bundling it. Do not assume the public binary can be redistributed with a commercial app just because a wrapper is MIT licensed.

The [InputInterceptor wrapper](https://github.com/0x2E757/InputInterceptor) is MIT-licensed but was archived on 23 April 2026. It depends on the Interception driver, includes an installer call, and documents a risk of losing keyboard/mouse control if interception processing freezes. Treat it as a reference/prototype only; its license does not replace the driver's license or remove the native failure risks. The other suggested [Interceptor wrapper](https://github.com/jasonpang/Interceptor) also needs a current maintenance, API, license and dependency audit before adoption.

For a simpler first release, use ordinary WebView input and ship monitor/seat management without device-level input routing. Windows raw-input APIs can identify input devices for observation, but they do not by themselves provide the required per-device suppression and forwarding semantics. Keep routing out of the release if legal distribution, current-Windows compatibility, or fail-open behavior is unresolved.

## 8. Auto-start and packaging

Provide an explicit per-user auto-start toggle. Prefer a per-user Startup shortcut or documented `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value with correctly quoted executable path and `--autostart`. Remove only the value owned by this application. Do not install services or drivers silently. Driver setup, if retained after review, is a separately signed and documented prerequisite with a clear uninstall path. A first-launch wizard can orchestrate detection and launch a reviewed elevated installer, but it cannot remove the need for administrator approval, driver signing or a reboot when Windows/driver setup requires one.

Publish `win-x64` and define whether deployment is framework-dependent or self-contained. Include WebView2 runtime prerequisite handling, app assets, version metadata and upgrade/rollback guidance. Do not copy arbitrary native DLLs from a developer machine. Preserve user data during app upgrades and provide a tested export/backup/restore flow.

## 9. Data and feature migration

Inventory the existing Node.js domain, API contracts, UI assets and tests before moving responsibilities. Keep clinic workflows such as accounts/permissions, medicines, prescriptions/revisions, packing, inventory, patients/visits, bills, files, appointments, reports and backups where applicable. Create a new empty desktop database on first run. Do not read, migrate, overwrite or delete the Node app database. Implement and test backups/restores for the new desktop store before real use.

Remove network-only modes and UI completely on this branch: LAN enrollment, device pairing for remote clients, remote workstation preview/agent, host-only VM, network TLS setup, phone/tablet instructions, and their scripts/configuration/tests. Retain local monitor enumeration and local device binding because they serve the desktop seats. Do not delete records or tables without a migration and backup policy.

## 10. Delivery milestones and gates

| Milestone | Deliverable | Gate |
| --- | --- | --- |
| E0 — Inventory | Feature/data map, dependency audit, risk register, fresh-store design, runtime and driver licensing decisions, isolated driver feasibility spike | Existing behaviors and network-only surface are identified; old app data remains untouched; driver is tested on the current Windows 11 machine before routing is built into the host. |
| E1 — Host shell | .NET 10 WinForms tray app, mutex, loopback Kestrel, config service, static doctor UI | Single-instance, graceful start/stop, no externally reachable port, config recovery. |
| E2 — Displays and seats | Monitor list/identify/select, doctor and assistant WebViews, separate profiles, one-display fallback and display reconnect | Assistant remains visible on one display; correct placement on virtual/physical second display; no duplicate or orphaned windows. |
| E3 — Clinic feature migration | Local-only APIs and existing workflows on a fresh database | Role authorization, audit, persistence, backup and restore scenarios pass. |
| E4 — Startup/package | User-level auto-start, publish artifacts and upgrade/rollback docs | Install/update/remove tested on clean and upgraded Windows profiles. |
| E5 — Optional routing prototype | Capability detection, binding, bounded channel, CDP dispatch, kill switch | Driver absent/failure/overflow/shutdown all fail open; no input loss/crossover in hardware tests. |
| E6 — Acceptance | Accessibility, security, performance, real multi-monitor and recovery review | Explicit clinic acceptance; no unsupported clinical or isolation claims. |

Do an isolated, minimal driver feasibility spike during E0 because routing is a core risk. Do not integrate production routing (E5) until E1–E4 are stable. The spike must be a small pass-through/capture sample with an emergency stop, not an installer embedded in the app. If fail-open routing cannot be demonstrated on supported hardware/Windows versions, deliver the desktop app without routing and leave the assistant seat as a standard WebView.

## 11. Verification strategy

Automated coverage includes configuration validation/atomic writes, local API authorization and loopback binding, monitor selection logic, single-instance lifecycle, startup registration ownership, WebView profile isolation, fresh-store backups and clinic workflow regression. Static checks and unit/integration tests are required for implementation milestones. Hardware acceptance separately covers monitor hot-plug/resolution/DPI, driver-present and driver-absent behavior, distinct input devices, simultaneous seat use, kill switch, app crash, shutdown, sleep/wake and recovery. Record OS/build, device models and exact results; never label unrun hardware scenarios as passed.

## Remaining release decisions

- Confirm exact Windows 10/11 editions and choose a .NET/runtime strategy that meets the intended support promise.
- Choose and verify an approved interception driver/binary, license and signing/distribution model, or remove routing from scope.
- Decide whether the first release ships without per-device input routing; this is the recommended simpler fallback.
- Define the new desktop database format, backup/restore and fresh-install upgrade path; no legacy database import is planned.
- Verify any remaining display configurations on physical hardware.
- Define supported Windows versions, display count, keyboard layouts, backup retention and clinic acceptance owner.
