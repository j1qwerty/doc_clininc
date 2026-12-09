# Stage 3: inventory and patient management (v0.3.0)

## Scope and approval gate

Stage 3 adds local inventory, batches, expiry/low-stock alerts, immutable stock movements and patient/visit records. All records stay in the existing SQLite database. No runtime package, cloud service or new device is required. Use synthetic data until clinical, security, browser, backup and hardware acceptance is complete. The doctor must approve stock units, opening counts, reconciliation and return policy before activating deduction in a real clinic.

## Inventory

1. Add the medicine in **Medicines** with its exact strength, dosage form and pack unit (for example individual tablet, not a box). No automatic unit conversion. Changing a stocked medicine's identity is blocked; create a distinct entry instead.
2. Open **Inventory**, find the medicine and choose **Receive / opening**. Enter actual batch/lot, expiry date, supplier if known, quantity and reason. A batch is unique by medicine, lot and expiry; its opening balance is recorded only once. Later deliveries use Receipt. Expired lots cannot be received or allocated.
3. The summary shows usable quantity, expired quantity, low-stock status and individual batch quantities. Filter by name or batch and low/expired/tracked status. The movements screen shows the most recent 500 events (per medicine or across medicines). Older events remain in the database for later reporting.
4. For a physical count, disposal, supplier return or other non-prescription movement use **Issue / adjust** and record the reason. The ledger never permits a negative batch balance. Use a decrease for disposal of expired/damaged stock. Do not record a manual issue for a tracked prescription already deducted at packing.
5. Doctor-only **Tracking**: set the threshold and confirm that physical opening balances and deduction policy are understood. Tracking is off by default, per medicine. Activation is deliberate and cannot silently be disabled after use. Untracked prescriptions still follow the original packing flow; their stock is not automatically deducted. Retain the original catalogue availability flag as a manual clinical catalogue status.

### Packing and amendments

- Issuing or editing a prescription does not deduct stock. After the assistant checks each item, Mark packed opens a batch confirmation when at least one current medicine is tracked.
- The server proposes earliest-expiring usable lots first (FEFO), shows exact batch numbers and quantities, and requires confirmation that the physical pack matches. If the proposed lots do not match, do not confirm; reconcile stock with the doctor. Manual allocation override is not part of this first release.
- For an already-packed prescription, additional quantities only are deducted. Earlier packing records remain. Reducing a quantity, removing a line, or cancelling never implies a physical return. Quantities held remain recorded until a verified return is entered. Prior untracked packing is conservatively treated as retained baseline when tracking starts later; no retroactive deductions.
- **Return**: choose the original batch and prescription from eligible recorded deductions, record actual returned quantity/reason and confirm suitability for reuse. No returned quantity may exceed the unreturned quantity actually deducted for that batch. Untracked historic issues are not eligible for automated linked returns; use an audited adjustment only after physical count. Returned stock must be physically verified, correctly identified, unexpired and approved for reuse; do not restock unsuitable medicines.
- The batch plan is version-bound and revalidated atomically at confirmation. If an intervening transaction changes the allocation or the stock is insufficient, packing is blocked; review the latest plan or report a shortage. Duplicate confirmation does not duplicate stock movements. No reservation is made on issue. Partial packing and pack-to-unit conversion are not implemented.

Example: opening 20 tablets, pack 10 -> 10 available; amend to 6 and confirm reconciliation -> still 10; amend to 11 -> deduct 1, leaving 9. Return 1 verified tablet -> 10. If later 11 are needed again, one additional tablet is deducted. Cancel never automatically adds stock.

## Patient records and visits

- Open **Patients** and add/search profiles by name, stable P-number, DOB or phone. Only collect needed demographics. Similar profiles require deliberate duplicate confirmation; never merge by name. Profile updates are version-checked; archive instead of deleting.
- Use **New visit** or **Visits & history**. The doctor can use an existing visit or create a new one and open the prescription composer with the patient selected. Patient identity is fixed for a linked prescription revision. The historical prescription name is retained when a profile is edited.
- A quick prescription with free-text patient/visit name still works. Each creates a distinct unlinked visit. During schema upgrade existing free-text prescriptions receive separate unlinked visits, without inventing patient identities or merging records. Doctor can link these from **Unlinked visits** only after checking identity. No automatic migration from the older small POC schema is provided.
- Patient notes are doctor-only; the assistant never receives them from the API or preview. Delegated patient access exposes only required profile and visit data, and prescription history requires the existing history permission. Files and appointment booking belong to later stages.

## Delegation and workspace preview

New assistant permissions default off: inventory view, receive/opening stock, issue/adjust, verified returns, patient view, profile maintenance and visit creation. The doctor enables each under Settings. A write requires the related view and action permission. The doctor controls tracking activation and linking existing unlinked visits. The assistant's navigation updates on server events. The read-only doctor preview includes visible inventory and patient cards (no private notes). New module dialogs are represented as metadata, not full screen mirroring.

## Upgrade and local acceptance

Stop the application, create a consistent SQLite backup and preserve the complete data directory. Use `git pull --ff-only origin main`, then `npm start`. Compatible Stage 1/2 databases are upgraded additively; older POC databases require separate handling per README. Test using a new synthetic database first. The installer now includes the inventory and patient backend modules. Run `npm test` and the Playwright walkthrough in README. Do not accept the VM or actual clinic workflows until the manual checklist in DEPLOYMENT_GUIDE.md is passed.
