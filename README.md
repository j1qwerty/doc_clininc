# Doc Clinic

Local-first clinic management application for one doctor and one assistant.

**Status:** v0.5.0, Stage 1–5 development build for local evaluation. Linux and Windows API regression and Chromium browser acceptance tests passed on the verified runtime commit `f6915f8`. Not approved for clinical use. Physical workstation, printer, security and clinic policy acceptance are outstanding. Use synthetic data only.

## Windows desktop direction

The [`exe` branch](https://github.com/j1qwerty/doc_clininc/tree/exe) develops a separate Windows-only desktop approach while carrying forward the useful clinic workflows from this app. Its target is a .NET 10 WinForms and ASP.NET Core host with embedded WebView2 doctor and assistant seats, local configuration, monitor management and a loopback-only settings API. The branch removes Wi-Fi/LAN, remote browser, phone/tablet, VM and network workstation features. Input interception is an optional, gated capability. The branch currently contains the architecture plan and documentation; it does not yet claim a completed desktop implementation. See `docs/EXE_WINDOWS_DESKTOP_PLAN.md` on that branch.

## Run on Windows

Install Node.js 22.16 or later (prefer a supported LTS release with `node:sqlite`). No npm packages, .NET runtime, database server, Docker or internet connection are required to run the app once Node is installed.

```powershell
node --version
npm start
```

Alternatively double-click `start-clinic.cmd`. On Windows, the launcher starts the server, interactive workstation helper and opens the doctor browser. On other platforms open http://127.0.0.1:8080 manually. Use `npm run server` to run the backend alone. Keep the terminal open while testing. On first run, initialize the two accounts using different passwords of at least 10 characters. Sign in as Doctor. The first login opens Workstations & Devices with a guided setup overview. Select Single PC, LAN, dual monitor or hybrid, click Finish setup, then Open prescriptions. Add synthetic medicine entries under Medicines before creating a test prescription. Open an incognito window or another browser profile, sign in as Assistant, and test packing. Both users must use separate browser profiles when on the same computer, because each browser profile has its own login cookie.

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

The automated backend tests use temporary databases with synthetic records. Browser navigation to localhost was blocked in the local development environment. GitHub Actions runs the browser scenario separately; consult the actual run result. Run it on the target PC too. Tests are not a clinical certification.

## Stage 2 workstation and device management

Open **Workstations & Devices** as doctor. The Windows launcher starts the helper automatically. If using `npm run server`, start `npm run workstation` in a second PowerShell window instead. It reports real hardware where supported; this is not required for normal local or phone use.

See [the Stage 2 deployment guide](docs/DEPLOYMENT_GUIDE.md) for managed LAN, PIN enrollment, host-only VM, Windows login tasks, kiosk setup, certificate trust and manual acceptance. Do not set `HOST=0.0.0.0`; LAN uses a separate listener on a detected private address (default port 8081), with a separate host-only VM listener (8082). Select interfaces and explicitly enable synthetic HTTP testing from the setup page, save, then enable the desired endpoint. Firewall and certificate setup remain host operations. Synthetic HTTP testing only; trusted HTTPS is required for real data.

## Upgrading from the earlier small GitHub prototype

The small v0.1.0 remote POC used a different schema and temporary access codes. This consolidated build imports the original Stage 1/2 implementation, including persistent accounts. If you previously ran the small POC, stop its server and preserve the entire `data` directory by renaming it to `data-poc-backup` before starting this version. The new server refuses to silently open that legacy schema. No automatic migration from that prototype is provided. Do not delete the old data or overwrite the only database. Existing databases created by the original Stage 1/2 bundle use the compatible schema; back them up before upgrading.

## Database and backup

Records are in `data/clinic.sqlite` by default. Set `CLINIC_DATA` to a protected data directory before first run if desired. The backend owns the database. Do not open or modify the live SQLite file directly. Settings > Backup now creates a consistent SQLite backup under `data/backups/`. Copy it to protected separate storage. To test restoration, stop the app, preserve the original data directory, copy a backup into a **new** directory as a file named `clinic.sqlite`, set `CLINIC_DATA` to that directory, restart, and verify records. Never overwrite the only copy. In-memory sessions expire on restart; records persist. No live patient files or databases are in Git.

## Technology and project layout

- Node.js built-in HTTP/HTTPS, SQLite, crypto and test runner; no runtime npm dependencies. Node 22.16 emits an experimental SQLite warning; validate on the intended LTS version.
- Local HTML, CSS and ES modules. Browser EventSource (SSE) signals saved changes, and clients fetch authoritative state.
- `server.mjs`: local API, persistence and authorization.
- `public/`: doctor and assistant screens; fuzzy search in `search.js`.
- `tests/`: API/regression tests and optional Playwright workflow.
- `docs/`: original requirements and implementation notes. The original architecture proposed .NET/React/SignalR. The user approved replacing .NET with a simpler implementation; Node and SSE are the implementation decisions for this build.

## Roadmap

See `docs/IMPLEMENTATION_CHECKLIST.md` for what is implemented, verified and blocked. Stages 1–5 include inventory, patients, synthetic billing, protected documents, revision-specific printing, internal appointments and operational reports. Physical Windows/VirtualBox/printer acceptance, native pre-login Windows service, production billing/refund policy and security approval remain outstanding.

## Stage 3: Inventory and patients

Open **Inventory** to record batches, opening balances, receipts, issues, adjustments and verified returns. Tracking and packing deduction are opt-in per medicine and require doctor confirmation of physical stock and policy. For tracked medicines the assistant reviews actual suggested batches and confirms packing. Amendments debit only additional units; reducing/removing medicines or cancelling never creates a return. Open **Patients** to create/search profiles and visits; each prescription links to a visit. Quick and legacy free-text visits stay unlinked until the doctor verifies identity. Private notes are doctor-only. New assistant permissions default off. See [Stage 3 guide](docs/STAGE3_GUIDE.md). Back up the SQLite database before upgrade; Stage 1/2 schema changes are additive. See [the implementation plan](docs/STAGE4_5_IMPLEMENTATION_PLAN.md) for the original Stage 4 and 5 milestones.

CI tests run only for a push whose head commit message contains `[CI]` or via manual workflow dispatch. Ordinary pushes skip the test jobs.

## Stage 4: Bills, patient files and printing

Open **Bills** to configure medicine prices, confirm actual handovers, preview synthetic bills, record test payments and review history. Packing alone never constitutes a sale. Open **Patient files** to upload, view, replace and share approved document types. Use History > Print for revision-specific prescriptions and selected authorized documents. See [Stage 4 guide](docs/STAGE4_GUIDE.md). Real invoices, paid refunds, printer-specific formats and clinical document policies require approval.

## Stage 5: Appointments and reports

Open **Appointments**, configure working hours and enable internal slot booking. Use the daily schedule to book, reschedule, cancel, mark arrived and link a visit. **Reports** provides date-filtered operational summaries and authorized CSV exports. See [Stage 5 guide](docs/STAGE5_GUIDE.md).

## Verification and upgrade to v0.5.0

Back up the existing SQLite database and stop the server/helper before upgrading. Pull with `git pull --ff-only origin main`, then run `npm test` and `npm start`. Stage 4 and 5 migrations add tables and default-off assistant permissions; previous records are preserved by design. Test the upgrade on a separate copy first. Attachments and version bytes reside inside the database and are included in consistent backups. See [deployment guide](docs/DEPLOYMENT_GUIDE.md).

Verified runtime commit [f6915f8](https://github.com/j1qwerty/doc_clininc/commit/f6915f8eb11ced0f80aabe99cd2d721f2c190c8d): [CI run 48279325672](https://github.com/j1qwerty/doc_clininc/actions/runs/48279325672), 19/19 Node tests on both Linux and Windows; Chromium browser scenario passed across Stages 1–5. The v0.5.0 metadata/documentation update does not alter the verified runtime. See [acceptance scenarios](docs/TEST_SCENARIOS.md). No physical workstation/actual printer testing was performed by CI.
