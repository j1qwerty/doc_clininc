# Stage 4 development guide (synthetic evaluation only)

## Billing
Create a verified patient and visit, issue and pack a prescription, then open Bills. Doctor sets medicine prices per catalogue unit. Record only actual quantities handed to the patient, with reconciliation note. Packing does not create a sale. Each handover references a packing revision; amendments do not reset prior handovers. Preview a bill using unallocated handovers, review quantity, discount and price, and confirm. Test bills have TEST numbers, integer minor-unit arithmetic and half-up line rounding, not approved tax invoices. Record synthetic payments, view and reprint bills. Doctor may void unpaid bills with a reason and issue linked corrections. Paid voids/refunds are blocked until the clinic approves refund policy. A verified handover return cannot consume actively billed quantity; stock returns are separate and require verification. No actual payments are processed.

## Patient files
Upload PDF, PNG or JPEG up to 5 MiB per version, with patient, optional matching visit and category. Doctor controls per-document sharing independently from delegated assistant file permissions. New uploads default private. Replacement preserves earlier content and metadata. Archive instead of delete. File bytes and SHA-256 are stored as SQLite BLOBs, outside the public directory, so the existing SQLite backup is atomic with metadata and all versions. This decision avoids filesystem/database snapshot races. File signature validation is basic, not malware scanning or full document validation; use trusted synthetic files only. Protect the database and backups with OS access controls. PDFs may open in the browser or download according to browser support.

## Printing
Configure clinic/doctor details under Settings, then History > Print. Select revision, review and explicitly select allowed attachments. Images print with the prescription; selected PDFs are links for separate browser printing, not automatically merged. Print events record a request, not physical printer success. A4/A5 prescription preview styles are available; actual paper size, thermal bill format, printer drivers and layout acceptance remain manual.

## Test scenarios
- Confirm packing alone creates no handover; confirm a partial handover, amend and repack, reject over-delivery and duplicate allocation.
- Change price after a bill; original price stays fixed. Void unpaid bill, return actual medicine, link correction. Reject paid void and excess payments.
- Upload a private file; delegate file view but confirm it remains invisible until shared. Replace with a new version; reject stale replace, invalid signature, cross-patient visit and path traversal. Revoke permission and reject direct access.
- Print a selected revision; reject unrelated files. Check explicit print history.
- Create backup, restore into a separate directory and compare original attachment version bytes. Never overwrite the original database.
- Verify physical printer, permissions, trusted HTTPS, workstation and recovery on actual clinic equipment before any real records.

Current development baseline: Stage 4 integration commit 9bb09fe passed 17 Node tests on Linux and existing browser regression plus Windows API job (run 48275318858). Expanded Stage 4 browser and attachment restore checks passed in run 48275818473. Combined Stage 1–5 regression passed at f6915f8 in run 48279325672.
