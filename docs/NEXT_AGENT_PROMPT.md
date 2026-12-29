# Handoff: continue the `exe` branch

Work on the Windows desktop direction described in [EXE_WINDOWS_DESKTOP_PLAN.md](EXE_WINDOWS_DESKTOP_PLAN.md). First inspect the current branch, repository status, project tree and existing app behavior. The checkpoint commit is the starting codebase, not a .NET host implementation.

## Guardrails

- Keep this branch Windows-only and local to one PC. Remove LAN/Wi-Fi clients, phone/tablet mode, VM/workstation agent and network listener setup from the product as migration proceeds.
- Preserve existing clinic workflows, role checks and audit behavior where practical. Create a fresh desktop data store and leave the old Node database untouched; do not build a legacy data import unless the user later asks for one.
- Follow the plan's E0–E6 gates in order. Settle persistence, runtime, WebView2 and driver decisions before implementing dependent work.
- Treat input interception as optional and disabled by default. Do not ship it until fail-open behavior and recovery are demonstrated on actual hardware. Never ask users to weaken Windows security as a normal prerequisite.
- Distinguish implemented, automated, manually verified and still-planned behavior in docs and release notes.
- Use synthetic data. Do not claim clinical acceptance, hardware success or production readiness without recorded evidence.

## First task

Complete E0 inventory: map existing screens, APIs, SQLite schema, attachments, permissions, tests, packaging and network-only code. Record a feature/data migration map and unresolved decisions. Then implement E1 host shell as a separately reviewable slice. Keep `main` unchanged.

Update the checklist, plan and relevant user docs with every completed slice. Use [TEST_SCENARIOS.md](TEST_SCENARIOS.md) to record evidence and limits.
