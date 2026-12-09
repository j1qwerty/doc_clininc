# Implementation checklist — Stage 1 development build

Source: `Clinic_Management_System_Requirements.md` v0.2. This checklist supersedes the proposed technology choices, not the functional requirements. Stage 0 physical VM tests are still blocked. Stage 1 is implemented to a runnable evaluation baseline, not fully accepted. All data used during testing is synthetic.

| Requirement | Implementation | Verification / outstanding |
|---|---|---|
| S-01–04, PER-01–03 | Two accounts, salted scrypt passwords, cookie sessions, server permission checks, live permission refresh, doctor-only clinical actions | API tested; browser acceptance pending. No account recovery UI yet. |
| MED-01–03 | Catalogue, brand/generic/aliases, distinct strength/form/unit, availability, deactivation and audit snapshots | API tests passed. No stock ledger. |
| RX-01–06 | Patient/visit input, in-memory draft, explicit issue, typo search and explicit keyboard selection, clinical fields, duplicate warning and submission key | Search and API tested; keyboard/visual flow pending local browser. Structured preset options and server-saved drafts not implemented. |
| RX-07–10 | Amend issued or packed record, reason, revisions, active reopening, cancel with reason | API tests passed including repeat amendments and stale confirmation. Cancelled reissue deferred; packed is the completed state. |
| PK-01–06 | Responsive queue, item checklist, packing status, discrepancy report and doctor resolution, transaction and version checks, packing history | API verified; responsive browser test pending. No automatic stock deduction. |
| PK-07–10 | Persistent update status, alert banner, comparison, explicit acknowledgement and reconciliation note, version-aware repacking | API and offline scenarios passed; highlight/alert UI not browser-verified. No structured return/delta ledger until inventory stage. |
| RX-11–13, SYS-06 | Read-only assistant app view, session selection, actual page/record order/filter/expanded IDs, dialog metadata, checked state, heartbeat and stale indicator | Workspace API verified; browser synchronization not verified. Preview approximates visible content, not exact viewport/scroll/dialog field values; designated-device setting and registration/revocation pending Stage 2. |
| RX-08, UI-01–03 | Task-first screens, responsive CSS, compact medicine quantities, no external fonts, preserved in-memory draft during ordinary navigation and preview | Static syntax checks passed; full usability, accessibility and mobile layout acceptance pending. |
| NET-01, NET-06–08 | Local HTTP by default, optional HTTPS with trusted cert, explicit synthetic-only insecure LAN opt-in, SSE reconnect and authoritative refetch | Loopback API and SSE tested; physical LAN, trusted certificate setup and VM networking not tested. No pairing, managed endpoint toggle or device registration yet. |
| SYS-01–03 | Audit records, SQLite WAL, password hashing, backup API and doctor UI | API tested; backup integrity and restart persistence verified. Scheduled backups, file system ACLs, retention, protected separate storage and restoration drill pending. |
| SYS-04 | Client-side fuzzy search, SSE events | Functional tests passed; real PC and catalogue size performance targets not measured. |
| DEP-01 | No external runtime dependencies beyond Node | Development environment tested; target Windows runtime not yet tested. |
| DEP/WS, NET-02–05, SYS-05 | Native deployment wizard, VirtualBox controls, QR pairing, Windows service, monitoring, installer | Deferred to Stage 2 after hardware POC. |
| EXT-01–07 | Full stock management, patient records, billing, files/printing, appointments and reports | Later stages; not implemented. |

## Stage 1 commits

- `bf89cca` bootstrap local server, SQLite accounts and delegated permissions
- `40e9e9a` medicine catalogue, audit and fuzzy search
- `8946a9e` prescription lifecycle, amendments and atomic packing
- `cb2a25a` assistant workspace synchronization and database backup
- `481f349` responsive doctor and assistant UI
- `26670af` persistent update notices, permissions and LAN transport guards
- Final tests and documentation commit: see Git log.

## Verification performed

`npm test`: 3 passing Node test suites/subtests, covering authentication, direct API permissions, catalogue duplicates/deactivation/history, fuzzy matching, idempotent issue, item checklist, packing, reopening packed prescriptions, stale version rejection, reconciliation, live events, offline repeated amendments, flag resolution, preview authorization, backup and server restart. `node --check` on backend and frontend succeeds. `python tests/browser.py` was attempted; the environment returned `ERR_BLOCKED_BY_ADMINISTRATOR` on localhost, so this is **blocked**, not passed. The full browser test is supplied for running on Windows. No physical Windows/USB/VM test was performed.

## Next steps before production

1. Run browser test and manually validate actual doctor/assistant workflow on Windows with synthetic data. Resolve UI bugs and measure responsiveness.
2. Run Stage 0 VirtualBox and USB isolation tests; fall back to separate LAN devices if unsafe. Review Windows and VirtualBox licences.
3. Complete Stage 1 remaining safeguards and usability acceptance, including secure LAN, backup/restore drill and clinical field review.
4. Implement Stage 2 automation and pairing. Stage 3 inventory reconciliation must account for revisions and prior packing without duplicate deductions.

## Known limitations

The app is a development baseline, not ready for actual patient records. It uses an in-memory draft and sessions, compact vanilla-JS UI, manually configured TLS, no device enrollment, no password reset, no scheduled backup or native service. Some preview state is summarized rather than exactly mirrored. On restart clients must sign in again. Clinical fields, cancellation/reconciliation processes, privacy and retention require clinic approval. No clinical decision support is included. Keep the host and database protected. Do not expose the service publicly.

## Stage 2 development update (v0.2.0)

The earlier Stage 1 table is preserved as historical baseline; the following records the new changes. Source requirements remain v0.2. The Stage 0 hardware gate remains open.

| Requirement | Implementation | Verification / outstanding |
|---|---|---|
| DEP-02, NET-01, NET-02 | Separate loopback, private LAN and optional host-only listeners; persisted LAN toggle, address diagnostics | API tested with loopback simulation. Real LAN/VM and IP changes unverified; manual bind config and firewall. |
| NET-03–05 | Single-use PIN, approval, revocable credential, account binding, registered device list, rename, sign-out/revoke, session status | API tested; physical browser/device testing outstanding. QR image deferred; PIN meets alternative pairing entry. |
| NET-06–08 | TLS configuration, private bind guard, re-fetch and reconnect, separate endpoints | API tested; trusted TLS and real network acceptance pending. |
| WS-01–04 | Doctor workstation settings, interactive helper diagnostics, designated VM commands, monitor label/placement, strict serial-based USB filters | API and parser tests passed; Windows native operations untested. First-run guided wizard, press-to-identify USB, prebuilt VM, exact fullscreen lock and VM resource UI not complete. |
| WS-05–07 | Login scheduled tasks, tray, guest kiosk launcher, bounded VM restart and physical validation gate | Scripts present; Windows/guest tests blocked. True pre-login service, reliable hardware isolation, dedicated guest heartbeat, automatic repair and full tray controls outstanding. |
| SYS-01–03, SYS-05 | Consistent backup, daily schedule, configurable backup folder, PowerShell installation, protected folder ACL script, manual upgrade/rollback instructions | Backup API and SQLite tests passed. Timer duration, ACLs, Windows install, upgrade and restore drill not physically verified. |

All six Node test subtests passed. JavaScript syntax and guest shell script syntax passed. Playwright was retried and blocked by localhost navigation policy (`ERR_BLOCKED_BY_ADMINISTRATOR`), not a passed test. No Windows/VirtualBox execution or physical device validation has been performed.

See `DEPLOYMENT_GUIDE.md` for exact local steps and limitations. Stage 2 is a development baseline; do not mark it fully accepted or use actual patient records.

## Consolidated v0.2.1 setup update

The original 15 commits are replayed onto the remote prototype history. Their trees are verified byte-for-byte against the local bundle; original commit IDs are recorded in imported commit messages (the new commit SHAs differ because the parent history differs).

- WS-01/WS-04: first local doctor login opens a guided setup overview, including mode preference, detected display cards, hardware diagnostics, VM resources, USB selection and operation results. Native helper is launched automatically on Windows with `npm start`. The UI polls while not editing a form. Actual Windows operation remains unverified.
- DEP-02/NET-01/NET-02/NET-08: select detected interfaces in app, separately enable/disable LAN and VM endpoints, persist preferences and explicit synthetic HTTP opt-in, show connection errors. New API tests verify persistence, invalid/public address rejection and independent listeners. Certificate trust/firewall remain manual.
- NET-04/NET-05: list active local/VM/LAN sessions as well as registered devices, display status and allow doctor to disconnect other sessions.
- SYS-06: mirror viewport-visible records (plus selected dialog record), active filters, expanded details and packing progress; a newly revised card briefly highlights and the global update notice remains.
- SYS-05: fail closed on the small earlier remote POC schema, preserve existing records, document upgrade instructions.

Local verification: eight Node test groups pass; all JavaScript and guest shell syntax checks pass. Browser test is expanded to cover setup and connected sessions. Local Chromium navigation remains blocked by environment policy; GitHub Actions is configured to run browser checks on its own runner. Windows script parse checks are also configured. Physical hardware, Windows installer execution, exact VM fullscreen/input isolation, certificate trust and clinical acceptance are not verified. Native pre-login Windows service, prebuilt VM provisioning, QR generation, press-to-identify input and fully automated installer are not implemented. A setup preference saved in the wizard does not mean those physical gates passed.

## Stage 3 development update (v0.3.0)

| Requirement | Implementation | Verification / outstanding |
|---|---|---|
| EXT-01, PK-09, A-03, A-09 | Batch ledger (opening, receipt, issue, adjustment, verified linked return), expiry, supplier, threshold, opt-in tracking, confirmed FEFO plan, atomic revision-aware additional deduction, no automatic restock | Node regression tests cover expiry, permissions, idempotency, stale plans/shortages, retained prior pack, reductions, returns, removals, cancellations and restart. Actual stock units, physical reconciliation and approval required; manual batch override and partial packing deferred. |
| EXT-02 | Stable patient IDs, searchable minimal profiles, duplicate guard, archive, doctor-only notes, visits and linked prescription history, additive migration of existing prescriptions to unlinked visits | Node regression tests cover privacy, permissions, duplicates, stale updates and verified linkage; clinic must approve demographics and retention. |
| PER-01–03, UI-01–03, SYS-06 | Separate permissions default off, responsive inventory/patient screens, patient selection in composer, batch confirmation, read-only visible-record preview | Browser scenario expanded; check latest CI. Native hardware and usability acceptance remain outstanding. |
| SYS-01–03, DEP-01 | Same database, auditable movements, Windows installer includes new modules, no runtime dependencies | API tests run on synthetic DB; verify real backup and upgrade drill. |

SSE heartbeat crash fixed (removed an out-of-scope request reference); test jobs now require `[CI]` in the triggering commit message or manual workflow dispatch. No routine commit triggers actual test jobs. See Stage 3 guide for policy decisions and local steps. Stage 4 and Stage 5 are not implemented. See `NEXT_AGENT_PROMPT.md` for handoff.

## Stage 4 preparation (v0.3.0 remains current)

See `STAGE4_5_IMPLEMENTATION_PLAN.md` for milestone IDs and acceptance gates. EXT-03 / task 4.1: isolated synthetic billing arithmetic and handover allocation validation added in `billing-core.mjs`. Four Node 22.16 unit tests passed locally on the exact committed files. This is a partial foundation only: persisted handover events, reconciliation against stock and packing history, transactional allocation, pricing and invoice APIs, UI and authorization are not implemented. The helper is not imported by the server and cannot enable real billing. Full local checkout is blocked by DNS; no new full regression or browser run was performed. Stage 4 and 5 remain open.

## Stage 4 integration candidate

EXT-03–05: integrated synthetic handovers, pricing, bills, payments and unpaid void/corrections; protected PDF/PNG/JPEG versioned SQLite BLOB attachments; prescription/bill preview, print requests and delegated modules. Attachment BLOBs participate in the existing SQLite backup. Real billing and paid refunds remain deliberately disabled. Tests added; full integrated CI verification pending. No hardware or production approval claimed.

## Stage 4 and 5 integration verification

- Stage 4 extended browser and attachment restore checks passed on Linux, Windows and Chromium in run [48275818473](https://github.com/j1qwerty/doc_clininc/actions/runs/48275818473), commit `88a4ff8`.
- EXT-06: internal appointment hours, slots, blocks, holidays, booking, rescheduling, cancellation, arrival/completion and visit linkage; individual default-off assistant permissions. EXT-07: date-filtered prescription, packing, inventory, synthetic billing/payment and appointment reports with source authorization and CSV protection.
- Stage 5 integration `29bcdf2`: 19 Node tests passed on Linux; Windows API and syntax checks passed. Browser job failed at Reports selector lookup after appointment booking/reschedule/cancellation. Corrected accessible label and test locator; full rerun required.
- Final review: protect priced or handed-over medicine identity, count actual handover/return events separately, cache timezone formatter, include report filter in assistant view metadata. No physical or clinical acceptance claimed.

## v0.5.0 development verification (current status)

| Requirement | Status and evidence |
|---|---|
| EXT-03, PK-09 | Synthetic billing, immutable price snapshots, actual handovers and returns, duplicate prevention, payment history and audited unpaid void/correction tested. Production pricing/tax/rounding/numbering/refund approval outstanding. |
| EXT-04, SYS-02–03 | Versioned protected SQLite BLOB files, per-document sharing and permission enforcement, signature/size validation, authorized retrieval and separate-directory attachment restore verified. No malware scanning; real retention and ACL acceptance outstanding. |
| EXT-05 | Revision-aware prescription/bill preview, selected authorized document printing and print request history implemented. Images included, PDFs printed separately; actual A4/A5/thermal driver/paper acceptance outstanding. |
| EXT-06 | Internal configurable appointment schedule, overlap rejection, delegation, blocked slots, rescheduling/cancellation, visit link and status workflow implemented and tested. No public booking. |
| EXT-07 | Six operational reports with date filtering, source permission checks and authorized formula-safe CSV. Current snapshot semantics documented. |
| A-01–10, UI-01–03, SYS-01–06, NET, DEP, WS | Regression run 48279325672 at f6915f8 passed 19/19 Node tests on Linux and Windows, syntax and Windows script parsing, and combined Stage 1–5 Chromium scenario. Physical hardware, actual installer execution, performance measurements on clinic PC, full clinical and production security acceptance remain open. |

The final documentation and package version change to v0.5.0 does not modify tested runtime source. Prior entries are historical records of their respective stages, not the current status. See STAGE4_GUIDE.md, STAGE5_GUIDE.md and TEST_SCENARIOS.md. No release/production approval is implied by the version number.
