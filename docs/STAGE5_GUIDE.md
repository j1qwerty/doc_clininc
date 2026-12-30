# Stage 5 feature migration: appointments and reports

This guide describes behavior to preserve from the current application while moving it into the `exe` Windows host.

## Appointments

Keep booking internal to the local app. Preserve working-hour configuration, blocked intervals, conflict checks, patient identity, reasoned reschedule/cancellation, arrival/completion states and visit linkage. Booking, visit creation and status changes remain permission-controlled. Public booking, SMS and external calendar integrations are outside this branch's scope.

The local clinic worker handles date and time, enforces permissions, rejects invalid and overlapping appointments and preserves the booking history. The existing JavaScript screens run in both WebViews.

## Reports

Preserve authorized date-filtered operational summaries and CSV exports where useful. Validate export scope and escaping, avoid adding patient details without a requirement, and test with synthetic records.

## Desktop boundary

All storage and requests remain local to the Windows PC. Remove LAN and remote workstation status from these screens. See [the migration plan](STAGE4_5_IMPLEMENTATION_PLAN.md) and [acceptance scenarios](TEST_SCENARIOS.md).
