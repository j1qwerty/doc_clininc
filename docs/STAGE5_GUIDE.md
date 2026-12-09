# Stage 5 development guide

## Appointments

Open Appointments as doctor. Choose Working hours, review the clinic timezone (proposed default Asia/Kolkata), enable internal booking, set slot duration (5–120 minutes), and select opening and closing times for each working day. Defaults are examples, not approved clinic hours. Booking is disabled initially. Existing future bookings must be rescheduled or cancelled before making conflicting hours changes.

Use Previous, Today, Next or Schedule date to select a day. Available slots can be booked against an active patient profile. Search by patient name or P-number. The server rejects past slots, blocked slots and overlapping bookings, including concurrent requests. Only the doctor can configure working hours and block/unblock dates. Use Block time / holiday for an interval or entire day; existing occupied slots must be resolved first.

The daily schedule has booked, arrived, completed and cancelled statuses. Reschedule only an unlinked booked appointment, with a reason. Cancellation requires a reason and is unavailable after a visit is linked. Mark a patient arrived on the appointment date or later, link a verified existing visit or create a new visit with the appropriate permissions, and complete only after linking. Doctor can open the prescription composer using the linked visit. Appointment booking is not a prescription. History records status changes, reschedule, cancellation and link events. Public booking, SMS, payment collection and external integrations are absent.

Assistant appointments view, creation, rescheduling, cancellation, status and visit linkage are separate default-off permissions. Creating a new visit additionally requires existing patient and visit permissions. Doctor-only changes remain server-enforced.

## Reports

Choose Reports, a report type, and date range (maximum 367 days). Use Apply date filters. Source permissions are required as well as report viewing permission. CSV export requires its own delegation and escapes formula-like text.

- Daily prescriptions: unique prescriptions issued within the range and their current status/latest revision.
- Packing: current pending/packed state of prescriptions issued within the range; cancelled records excluded and prior packed revisions not repeated.
- Stock movements: actual signed ledger movements in the catalogue unit; unlike units are not summed.
- Stock alerts: current low/expired stock snapshot, not a reconstructed historical inventory.
- Synthetic billing/payment: active bills, voids, corrections, payments by payment date, and separate confirmed handover and return event counts.
- Appointments: one current appointment per record, with cancellations separate; reschedules are not duplicated.

All reports use clinic timezone, not browser timezone. Report data is operational and not an accounting, tax or clinical certification. No unnecessary analytics dashboard is added. The read-only assistant preview shows appointment cards and report filter/page metadata, not full report content or physical desktop.

## Verification scenarios

1. Configure hours; verify disabled, closed, past and blocked slot rejection.
2. Book the same slot from two authenticated sessions; only one succeeds.
3. Reschedule and cancel with reasons; reject stale versions, overlapping blocks and incompatible working-hour changes.
4. Verify arrival, matching patient visit linkage and completion, as well as unauthorized linking.
5. Grant and revoke individual assistant permissions; verify navigation and direct API enforcement.
6. Run reports across dates; verify prescription revisions, voided bills and cancelled appointments are not counted twice; test CSV formula escaping and export denial.
7. Verify mobile schedule and navigation, doctor keyboard prescription search, prior Stage 4 and Stage 1–3 workflows.
8. Follow DEPLOYMENT_GUIDE.md for local upgrade, protected backup, LAN fallback and physical Windows/VirtualBox acceptance.

No physical printer, USB isolation, Windows installer execution, trusted certificate or clinic production acceptance is certified by CI. Use synthetic data.

## Recorded verification

Final runtime commit f6915f8 passed all three jobs in [run 48279325672](https://github.com/j1qwerty/doc_clininc/actions/runs/48279325672): Linux and Windows each 19/19 Node tests, Chromium Stage 1–5 browser workflow passed. The previous report-selector accessibility/test-locator failure was corrected and the full suite rerun. See TEST_SCENARIOS.md for coverage and open manual tests.
