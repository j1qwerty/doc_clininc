# Stage 3 feature migration: inventory and patients

This guide maps existing Stage 3 clinic behavior into the `exe` desktop host. It is not an end-user guide to a finished desktop build.

## Inventory behavior to preserve

- Medicine identity includes exact strength, form and pack unit. Do not silently convert units.
- Record batch/lot, expiry, supplier, quantity and reason for opening balance and later receipts.
- Keep an auditable movement ledger, prevent negative batch quantity, and distinguish expired, available and low stock.
- Stock tracking is deliberate and per medicine. Do not infer returns from prescription edits or cancellations.
- Doctor approval remains required for stock adjustments and tracking policy.

## Patient and visit behavior to preserve

- Keep stable patient identity and visit linkage with permission checks.
- Doctor-only private notes stay private. Assistant access remains explicitly permissioned.
- Legacy/free-text workflows must not silently attach a visit to the wrong patient.
- Preserve audit history and references when migrating records.

## Desktop integration

Expose these operations through local host APIs backed by the chosen migration-compatible persistence layer. The doctor and assistant WebViews must use the same authoritative host data, with server-side authorization. Remove network enrollment and remote workstation coupling. Before migration, back up and verify the existing SQLite database and attachments.

See [the plan](EXE_WINDOWS_DESKTOP_PLAN.md), [checklist](IMPLEMENTATION_CHECKLIST.md) and [test scenarios](TEST_SCENARIOS.md).
