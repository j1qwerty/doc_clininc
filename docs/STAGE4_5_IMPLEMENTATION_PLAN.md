# Stage 4 and 5 implementation plan

Baseline: v0.3.0, main at f97af47e50a98b64b3096e4f6e71ad18162c8b93.
Source: master requirements v0.2, NEXT_AGENT_PROMPT, Stage 3 guide and current inventory/server schema.
Status: planning; no stage completion is claimed. Baseline workflow run 48271427111 completed successfully (Linux API, Windows API and browser).

## Stage 4 (target v0.4.0)

| ID | Requirement | Task | Acceptance gate |
|---|---|---|---|
| 4.1 | EXT-03, PK-09, A-03, SYS-01 | Establish explicit patient handover ledger, separately from packing; integer money and quantity calculations; reconcile tracked pack/return movements and prior untracked packing; preserve source revision and actual quantities | Partial handover, repeated amendment, reduction, cancellation, verified return, duplicate request and stale state tests. Never assume packed means handed over. |
| 4.2 | EXT-03, PER-01–03 | Doctor-managed pricing, immutable bill/line snapshots, bill numbers, draft preview, payment history, audited void/correction and refund decisions | Transactional allocation of unbilled confirmed handovers, idempotency, price history, rounding and authorization tests. Real billing disabled pending explicit clinic approval. |
| 4.3 | EXT-04, SYS-02, PER-01–03 | Protected local attachments, patient/visit identity, generated IDs, categories, versions, upload validation, authorized download/view | Denied access, MIME/signature/size mismatch, traversal, cross-patient selection, missing file and replacement tests. No assistant access by default. |
| 4.4 | EXT-04, SYS-03, A-07 | Consistent attachment/database backups with manifests and separate-directory restore | Validate file checksums and DB references; interrupted backup cannot appear complete; restore on test data. |
| 4.5 | EXT-05, RX-09–10, SYS-01 | Revision-specific prescription preview, clinic details, explicit document selection, signature space, print history, bill preview/reprint | Exact historical instructions; permission checks and selection allowlist; actual printer acceptance remains manual. |
| 4.6 | EXT-03–05, PER-02, SYS-06, UI-01–03 | Bills and Patient files modules, contextual history actions, delegated permissions and read-only preview | Doctor and assistant browser scenarios, live revocation and reconnect; no private notes/files leaked through preview. |
| 4.7 | A-01–10, SYS-05, DEP-01 | Update installer, README, checklist, guide and scenarios; full regression and deliberate CI | Local Node syntax/API tests; Linux/Windows API and Playwright results; physical acceptance outstanding; do not bump version until stage gates pass. |

## Stage 5 (target v0.5.0)

| ID | Requirement | Task | Acceptance gate |
|---|---|---|---|
| 5.1 | EXT-06, PER-01–03 | Clinic timezone, working hours, slot duration, holidays/blocked intervals | Valid local dates and times, overlap checks, closed periods and configuration changes cannot silently invalidate existing bookings. |
| 5.2 | EXT-06, A-03–04 | Internal appointment booking, patient selection, reschedule, cancel, status history and visit linkage | Atomic non-overlap for active bookings, stale requests, duplicate submissions, audit, patient/visit consistency and action permissions. |
| 5.3 | EXT-06, UI-01–03, SYS-06 | Compact daily schedule, available slots, status and patient search, role-aware assistant preview | Desktop/mobile browser, keyboard access, permission revocation, SSE refresh. |
| 5.4 | EXT-07, SYS-01–02 | Date-filtered daily prescriptions, packing, movements, low/expired stock, billing/payment and appointment summaries; authorized CSV | Revision-aware distinct records, correction/void accounting, explicit packed vs handed-over counts, formula injection protection, no private notes. |
| 5.5 | A-01–10, SYS-03–06, NET-01–08, WS-01–07 | Cross-stage UX/security, performance, backup and upgrade review, installation and LAN fallback | Full regression, deliberate CI and manual clinic/physical acceptance checklist. |

## Design constraints and decisions still needed

- Existing inventory stores quantities as integer thousandths of the catalogue unit. The stock_rx_balance table means retained packed quantity, not a handover or sale. Historical untracked pack quantities are conservative baselines only; do not infer dispensing or returns.
- Each handover must refer to a confirmed packing event, stable medicine identity and actual newly handed-over quantity. Record verified handover reversals independently from return-to-stock suitability; reconcile them without double subtraction. Reject ambiguities requiring physical reconciliation. Billing cannot consume the same handover quantity twice.
- Require clinic confirmation of currency, price basis, taxes/GST, rounding, discount, numbering, payments and refunds before real billing. Synthetic arithmetic and previews do not establish a tax rule or permit real invoices.
- Confirm file categories/type/size limits, retention and printer layouts before production. Attachments must never be served from the public directory. Backups must contain all referenced attachment versions.
- Internal booking only; confirm timezone, hours, status/late booking rules. No SMS, public booking, payments, or cloud integrations.
- Keep additive migrations, two accounts, default-off new assistant permissions, current SSE, vanilla JS and Windows/VM deployment. Update installer copy list for new runtime modules. No clinical records in Git.

## Execution and verification

Implement, test, update documentation and commit one verified logical task at a time. Reinspect the related code before each task. Retain the current CI job guard; only deliberate stage-end [CI] pushes or manual dispatch run the test jobs. Record exact results and SHAs. Do not claim hardware validation from CI. Keep stage completion and production approval separate.

Current environment: GitHub connector read/write available. Direct Git clone from local execution environment fails DNS resolution; Node 22.16 is present. Full local checkout/regression is blocked until a source checkout is available. No unverified runtime integration should be pushed to main merely to demonstrate progress.

## Development delivery outcome

Stage 4 integrated and expanded acceptance checks passed at 88a4ff8 (run 48275818473). Stage 5 integrated at 29bcdf2; the browser report selector failure was corrected at f6915f8. Combined runtime regression passed all jobs in run 48279325672. The software is v0.5.0 for synthetic evaluation, not production. Paid refunds, real tax invoices, physical printer layouts, merged PDF print jobs, full hardware acceptance and local policy decisions remain excluded or open; report preview is metadata-only. The historical planning-only status above is superseded by this outcome.
