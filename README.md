# Doc Clinic

Local-first clinic management application for one doctor and one assistant.

**Status:** Stage 1 + Stage 2 development build for local evaluation, not approved for clinical use. Stage 0 physical workstation validation is outstanding. Use synthetic data until security, browser, hardware and clinical workflow acceptance are complete.

## Run on Windows

Install Node.js 22.16 or later (prefer a supported LTS release with `node:sqlite`). No npm packages, .NET runtime, database server, Docker or internet connection are required to run the app once Node is installed.

```powershell
node --version
npm start
```

Alternatively double-click `start-clinic.cmd`. Open http://127.0.0.1:8080 in a browser. On first run, initialize the two accounts using different passwords of at least 10 characters. Sign in as Doctor, add test medicine entries under Medicines, then create a test prescription. Open an incognito window or another browser profile, sign in as Assistant, and test packing. Both users must use separate browser profiles when on the same computer, because each browser profile has its own login cookie.

To test an amendment, pack the prescription, go to History on the doctor account, select Amend, change an item or quantity, enter a reason and confirm. The assistant gets a persistent update notice. Review the change and record reconciliation before confirming the new revision. Do not use test packing actions for real medicines.

Click **View assistant screen** on the doctor workspace to follow a signed-in assistant browser. It mirrors application records, filter, page and expanded details, not the physical desktop. The current implementation represents the active dialog and selected record; it does not mirror every field or exact pixel. Switching devices is supported for separate assistant sessions.

## Tests

```powershell
npm test
node --check server.mjs
node --check public/app.js
```

Optional full browser workflow test (development machine with Python):

```powershell
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

The automated backend tests use temporary databases with synthetic records. Browser navigation to localhost was blocked by the development environment policy, so browser test results must be collected on the target PC. Tests are not a clinical certification.

## Stage 2 workstation and device management

Open **Workstations & Devices** as doctor. For local Windows helper testing, start `npm run workstation` in a second PowerShell window. It reports real hardware where supported; this is not required for normal local or phone use.

See [the Stage 2 deployment guide](docs/DEPLOYMENT_GUIDE.md) for managed LAN, PIN enrollment, host-only VM, Windows login tasks, kiosk setup, certificate trust and manual acceptance. Do not set `HOST=0.0.0.0`; LAN uses a separate listener on a private address (default port 8081). The app can enable/disable it after host configuration. Synthetic HTTP testing only; trusted HTTPS is required for real data.

## Database and backup

Records are in `data/clinic.sqlite` by default. Set `CLINIC_DATA` to a protected data directory before first run if desired. The backend owns the database. Do not open or modify the live SQLite file directly. Settings > Backup now creates a consistent SQLite backup under `data/backups/`. Copy it to protected separate storage. To test restoration, stop the app, preserve the original data directory, copy a backup into a **new** directory named `clinic.sqlite`, set `CLINIC_DATA` to that directory, restart, and verify records. Never overwrite the only copy. In-memory sessions expire on restart; records persist. No live patient files or databases are in Git.

## Technology and project layout

- Node.js built-in HTTP/HTTPS, SQLite, crypto and test runner; no runtime npm dependencies. Node 22.16 emits an experimental SQLite warning; validate on the intended LTS version.
- Local HTML, CSS and ES modules. Browser EventSource (SSE) signals saved changes, and clients fetch authoritative state.
- `server.mjs`: local API, persistence and authorization.
- `public/`: doctor and assistant screens; fuzzy search in `search.js`.
- `tests/`: API/regression tests and optional Playwright workflow.
- `docs/`: original requirements and implementation notes. The original architecture proposed .NET/React/SignalR. The user approved replacing .NET with a simpler implementation; Node and SSE are the implementation decisions for this build.

## Roadmap

See `docs/IMPLEMENTATION_CHECKLIST.md` for what is implemented, verified and blocked. No inventory deduction, patient profiles, billing or bookings have been implemented; those belong to later stages. Stage 2 development tools are included; physical Windows/VirtualBox and browser testing, native pre-login Windows service, complete installer and production security acceptance remain outstanding.
