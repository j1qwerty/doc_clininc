# Clinic application verification scenarios

Scope: synthetic development acceptance of Stages 1–5. Verified runtime commit f6915f8, CI run 48279325672. API suites passed 19/19 on each Linux and Windows runner; Chromium browser flow passed. These are scenario summaries, not a claim that every permutation or physical workflow was tested.

| ID | Role | Scenario / expected outcome | API or component | Evidence |
|---|---|---|---|---|
| A-01 | Doctor | Initialize, sign in, search typo, explicitly issue once | setup, login, medicines, prescriptions | Node/browser |
| A-02–03 | Assistant / Doctor | Pack, amend, reopen, acknowledge, repack, reject stale revision and duplicate action | prescriptions, check, pack, ack | Node/browser |
| A-04 | Doctor / Assistant | Grant/revoke action access, hide navigation and reject direct unauthorized call | permissions, me, protected routes | Node/browser |
| A-05–06 | Doctor / device | Pair and revoke devices, toggle LAN without affecting local access | devices, workstation/network settings | Node; actual hardware manual |
| A-07 | Doctor | Consistent backup, server restart and separate-directory restore including both attachment versions and integrity | backup, SQLite, files/download | Node |
| A-08–10 | Both | Setup screen, responsive phone width, assistant preview, inventory and patient linking | workspace, workspaces, stock, visits | Node/browser |
| 4.1 | Doctor / delegated assistant | Pack without creating a sale; confirm actual handover, amend, repack and reject over-handover | billing/handover, billing/handovers, packing | Node/browser |
| 4.2 | Doctor | Set unit price, preview, create bill once, change price without altering original, record payment, reject excess payment and paid void | billing/prices, preview, bills, payment, void, return | Node/browser for standard bill/payment |
| 4.3 | Doctor / assistant | Upload private attachment; deny invalid signature, unauthorized access, cross-patient link and traversal; replace, share and revoke | files, files/history, files/access, files/download | Node/browser for private upload/visibility |
| 4.4 | Doctor | Backup, restore both attachment versions, compare bytes and integrity | backup, files/download, PRAGMA integrity_check | Node |
| 4.5 | Doctor / delegated assistant | Preview historical revision, select authorized documents, reject unrelated file, record print request | printing/prescription, printing/record, printing/history | Node/browser preview; physical print manual |
| 5.1–2 | Doctor / assistant | Disabled booking, configure hours, race two bookings, prevent overlap, reschedule, cancel, block and reopen | appointments/config, appointments, reschedule, cancel, blocks | Node/browser |
| 5.2 | Doctor | Mark arrived, link same-patient visit, reject wrong patient, complete | appointments/status, appointments/link | Node conditional on same-day future slot |
| 5.3 | Both | Daily schedule, mobile view and navigation revocation | appointments, workspace, permissions | Browser |
| 5.4 | Doctor / authorized assistant | Filter reports by date, one prescription across revisions, reject unauthorized source and export, escape formula text | reports/options, reports, reports/export | Node/browser |
| 5.5 | Both | Regress existing workflow through new modules, syntax and script checks | npm test, tests/browser.py, node --check | CI |

## Manual clinic acceptance still required

- Verify actual printer paper, physical output, signature layout, separate PDF printing and approved invoice format.
- Approve real billing pricing, rounding, currency, tax, numbering, refunds and retention; real billing is not enabled in this build.
- Verify Windows installation/startup, workstation helper, dual-monitor and USB isolation, VM crashes/recovery, phone/tablet LAN fallback and physical reconnection.
- Verify trusted HTTPS, scoped firewall, filesystem ACLs, protected backup storage and separate restore drill on the clinic PC. Measure actual performance with representative synthetic volume.
- Approve clinic hours, appointment statuses, patient identifiers, document categories/retention, clinical and stock handling policies.

Do not enter actual patient information until these gates are accepted.
