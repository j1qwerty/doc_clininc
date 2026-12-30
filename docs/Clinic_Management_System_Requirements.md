# Product requirements: Windows desktop branch

**Branch:** `exe`<br>
An evaluation build is available. See [current verification](POC_REPORT.md) for limits.

## Product goal

Provide a local clinic management application for one doctor and one assistant on a Windows PC. The doctor uses the primary display. The assistant may use a second display on the same PC. Preserve the current clinic workflows where they meet these requirements and can be migrated safely.

## Required scope

- Windows x64 desktop executable with a native tray/shell and embedded WebView2 user interfaces.
- Local persistence, role-based permissions, auditable clinical and operational actions, and dependable backup/restore.
- Doctor and assistant workflows for medicines, prescriptions and revisions, packing, patients/visits, inventory, bills, patient files, appointments and reports, subject to existing feature acceptance and clinic policy.
- Monitor discovery, selection, identification, reconnect handling, app restart and user-level auto-start.
- Local settings API reachable only from the host process or loopback UI.
- Optional assistant input routing only after its safety and licensing gates pass.

## Explicit exclusions

No Wi-Fi/LAN access, remote browsers, phone/tablet clients, VM or host-only workstation, cloud service, public booking, network listener, remote pairing, or network TLS configuration. A loopback HTTP endpoint is an internal transport only and must never bind to a wildcard address.

## Quality and safety requirements

1. A second launch must not create another host instance.
2. A missing secondary monitor must not prevent either seat from opening; both seats use separate visible windows on the primary display. Monitor changes must not create duplicate assistant windows.
3. Doctor and assistant WebViews must use separate storage profiles.
4. Invalid or interrupted config writes must leave a recoverable prior configuration.
5. Clinic authorization is enforced by the host API, not only by hiding UI controls.
6. Create a fresh desktop data store without importing or modifying the old Node app database. Provide tested backup and restore for the new store.
7. Input routing is disabled by default. If it cannot restore normal input after failure, it is not releasable.
8. Logs must not contain passwords, session tokens, patient details or unnecessary raw hardware identifiers.
9. Published artifacts must identify prerequisites, version, upgrade and uninstall behavior.
10. Development and automated acceptance use synthetic data. Clinical use requires separate clinic, security and operational acceptance.

## Architecture requirement

Use one .NET 10 Windows project combining ASP.NET Core and WinForms, with WebView2 for the existing vanilla web UI. Windows 10 Home/Pro support must be verified against Microsoft's current .NET support matrix before promising it. The authoritative design, milestones and implementation constraints are in [the Windows desktop plan](EXE_WINDOWS_DESKTOP_PLAN.md).
