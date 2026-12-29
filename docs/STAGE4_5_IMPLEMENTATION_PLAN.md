# Stage 4 and Stage 5 feature migration plan

Stages 4 and 5 describe existing clinic capabilities to carry into the `exe` branch. This document is a migration map; it does not claim the desktop implementation is complete.

| Feature area | Behavior to preserve | Desktop acceptance focus |
| --- | --- | --- |
| Handover and bills | Packing is separate from actual handover; retain revision references, price snapshots, explicit payments and audit trail. | Authorization, idempotency, amount arithmetic, correction/void policy and new-store persistence. |
| Patient files | Private-by-default access, patient/visit association, version history and protected backup. | File validation, role access, no public asset exposure, checksum and restore. |
| Printing | Select a prescription revision and permitted documents; record print request accurately. | WebView/Windows print flow and manual printer acceptance. |
| Appointments | Internal scheduling, conflict checks, status changes, reasons and visit linkage. | Local persistence, permissions, timezone behavior and concurrent updates. |
| Reports | Role-authorized date-filtered operational summaries and exports. | Export authorization, synthetic data checks and privacy-safe file handling. |

Do not bring forward network device enrollment, LAN APIs, phone/tablet access, VM mode or remote workstation preview. Keep real billing, tax, refund and clinical policies blocked until the clinic confirms them.

Use [EXE_WINDOWS_DESKTOP_PLAN.md](EXE_WINDOWS_DESKTOP_PLAN.md) as the architectural source of truth and [TEST_SCENARIOS.md](TEST_SCENARIOS.md) for acceptance evidence.
