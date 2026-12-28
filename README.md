# Doc Clinic

Local clinic management software for a doctor and an assistant. The current `main` branch is the existing Node.js web application. The `exe` branch is a separate Windows desktop product direction built from the existing clinic workflows.

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Existing Node.js app, browser interface and current deployment options. |
| [`exe`](https://github.com/j1qwerty/doc_clininc/tree/exe) | Windows-only desktop host plan: a native WinForms shell, embedded WebView2 doctor and assistant seats, and local-only control API. The branch removes LAN, Wi-Fi, phone/tablet access, VM and remote workstation features as its implementation progresses. |

The `exe` branch starts from a checkpoint of the current app so clinic features can be carried forward. Its implementation plan is [docs/EXE_WINDOWS_DESKTOP_PLAN.md](docs/EXE_WINDOWS_DESKTOP_PLAN.md). The plan is the source of truth for scope, architecture, milestones and acceptance gates. Documentation on `exe` describes the target direction; it does not claim that the .NET desktop host is already implemented.

## Current `main` branch

`main` contains the existing local-first Node.js application. See its deployment and feature documentation on that branch. The `exe` work is intentionally isolated and does not change the `main` product direction.

## `exe` branch scope at a glance

- Windows 10/11 x64 desktop application with one doctor seat and an optional assistant seat on a second monitor, configured through a first-launch setup wizard.
- .NET 10 Windows target, ASP.NET Core hosted in-process, WinForms tray/shell and WebView2 views that reuse the existing web UI where practical.
- Loopback-only settings API and static assets. No Wi-Fi, LAN, remote clients, cloud services, VM, or network listener.
- Monitor-aware launch, separate WebView2 profiles, local configuration, controlled auto-start, and optional per-device input routing with an explicit driver detection/install step.
- Existing clinic workflows and data should be retained where technically sound. Data migration and compatibility must be designed before replacing the current runtime.

Input interception is a privileged, failure-sensitive feature. It must be isolated behind a disabled-by-default capability until driver availability, device binding, fail-open behavior and recovery controls pass the plan's acceptance gates. The app must remain usable with ordinary doctor input when interception is absent or stopped.

## Documentation map on `exe`

- [Windows desktop plan](docs/EXE_WINDOWS_DESKTOP_PLAN.md): authoritative plan and decisions.
- [Requirements](docs/Clinic_Management_System_Requirements.md): product goals and Windows-only boundaries.
- [Implementation checklist](docs/IMPLEMENTATION_CHECKLIST.md): staged work and completion evidence.
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md): development, publish and machine setup direction.
- [Test scenarios](docs/TEST_SCENARIOS.md): acceptance coverage, including hardware-only checks.
- Stage guides and the handoff document describe how existing clinic features map into the desktop host.

Use synthetic records during development. This project is not approved for clinical use until the relevant security, workflow, backup, hardware and operational reviews are complete.
