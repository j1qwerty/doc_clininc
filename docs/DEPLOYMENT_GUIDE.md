# Windows desktop deployment guide

**Branch:** `exe`<br>
**Status:** deployment approach; do not use as an installation procedure until packaging is implemented and verified.

## Development prerequisites

- Supported Windows x64 version and .NET 10 SDK.
- Node.js only if the existing React/web assets require it to build; a published desktop install should not require Node unless explicitly documented.
- Microsoft Edge WebView2 Runtime, installed or supplied through an approved deployment route.
- Visual Studio or `dotnet` toolchain appropriate to the repository's solution.

## Intended local operation

The desktop host starts one WinForms tray context and an ASP.NET Core service bound exclusively to `127.0.0.1` (or another explicitly selected loopback address). It opens the doctor WebView on the primary display and the assistant WebView on the configured secondary display. A missing monitor leaves the doctor seat available and reports the assistant seat as pending.

There is no LAN listener or remote workstation setup. Do not open firewall ports. Confirm listening sockets during acceptance to ensure no wildcard or external interface is exposed.

On first launch, a setup wizard should check prerequisites, help select displays, detect the optional input driver, bind devices, run a self-test and offer auto-start. Driver setup must be an explicit elevated action through an approved signed installer. The user can finish setup without routing if the driver is unavailable or declined.

## Planned publish and install

The target is a versioned `win-x64` publish. Decide framework-dependent versus self-contained packaging before release. Package only reviewed application assets and approved native dependencies. A per-user install should be sufficient for normal use. Auto-start is opt-in and owned by the current user.

If a native input driver is retained, it is a separately reviewed prerequisite. Installation, elevation, signing, Windows security compatibility, rollback and uninstallation require their own documented process. The app must not disable Memory Integrity or other Windows protections as a standard setup step.

## Data protection and upgrade

Before changing persistence, provide an export or consistent backup, schema/version inspection and restore rehearsal. Upgrade must preserve the source database and attachments until validation succeeds. Document rollback using a preserved copy. Keep user data outside the application install directory and apply Windows account ACLs.

## Acceptance checklist

- Install on a clean supported Windows profile and on a copy of the previous app's data.
- Verify app startup, single-instance behavior, local-only binding, WebView2 runtime handling and no firewall prompts.
- Test primary-only and dual-monitor startup, monitor reconnect, user auto-start toggle and orderly uninstall.
- Rehearse backup, restore and rollback with synthetic data.
- If routing is shipped, separately complete the hardware scenarios in [TEST_SCENARIOS.md](TEST_SCENARIOS.md).

See [the desktop plan](EXE_WINDOWS_DESKTOP_PLAN.md) for release gates and unresolved choices.
