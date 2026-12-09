# Clinic Management System

**Product requirements document**

Requirements, deployment architecture and implementation stages

Version 0.2 \| 8 December 2026 \| Planning baseline

## Purpose

Build a simple, local-first application for a clinic with one doctor and one assistant. The doctor creates medicine prescriptions quickly; the assistant receives them immediately, packs the medicines and confirms completion. All records remain available for later review.

## Operating environment

The clinic has one PC and two monitors. The preferred design hosts the application and records on the Windows PC, supports a second independent workstation through VirtualBox and Lubuntu, and allows the assistant to use a phone or tablet on the same local network. Normal operations must not depend on the internet or a paid hosting subscription.

## Scope and status

Core requirements and deployment goals reflect the discussion to date. Detailed workflow safeguards, technical choices and acceptance targets are proposed implementation defaults. VirtualBox input isolation must be proved on the actual hardware before it is approved for clinic use. Later clinical and administrative modules require separate validation with the doctor.

## Document guide

- [1. Scope and roles](#1-scope-and-roles)
- [2. Doctor workflow and medicine search](#2-doctor-workflow-and-medicine-search)
- [3. Assistant packing and records](#3-assistant-packing-and-records)
- [4. Medicine catalogue and permissions](#4-medicine-catalogue-and-permissions)
- [5. Deployment architecture](#5-deployment-architecture)
- [6. Workstation setup and VM management](#6-workstation-setup-and-vm-management)
- [7. Network and connected devices](#7-network-and-connected-devices)
- [8. Interface and system safeguards](#8-interface-and-system-safeguards)
- [9. Additional modules](#9-additional-modules)
- [10. Implementation stages](#10-implementation-stages)
- [11. Acceptance and open decisions](#11-acceptance-and-open-decisions)
- [12. Prescription amendments and live assistant workspace](#12-prescription-amendments-and-live-assistant-workspace)

## 1. Scope and roles

### Core objective

Replace the handoff of handwritten or verbally communicated medicine lists with a single shared prescription queue. Reduce the time the doctor spends entering medicine names and let the assistant pack without repeatedly asking what needs to be prepared. The app must stay focused on these two tasks first.

**S-01 Two user accounts.** The initial installation has exactly two named accounts: Doctor and Assistant. The doctor is the application administrator. Multiple devices may use the same account, subject to session policy; devices are not additional users.

**S-02 Doctor responsibilities.** Create and issue prescriptions, review packing status and history, manage medicines and stock, delegate permissions, and configure the local application and its devices.

**S-03 Assistant responsibilities.** Receive issued prescriptions, prepare the exact medicines and quantities, report problems and mark prescriptions as packed. Maintain the medicine catalogue and stock where authorized. Do not make independent clinical decisions or change a prescribed medicine.

**S-04 Shared records.** The doctor and assistant use the same server and database. A change saved by either authorized user is visible to the other without a manual refresh. Keep records even when they disappear from the active queue.

### Scope boundaries

| **Core / initial scope**                                             | **Later scope**                                                |
|----------------------------------------------------------------------|----------------------------------------------------------------|
| Prescription creation, search, issue and packing                     | Full patient profiles and visit histories                      |
| Medicine catalogue, basic active/inactive status and change history  | Full stock ledger, batch and expiry management                 |
| Prescription records, minimal patient identification and permissions | Billing, prescription printing, patient files and appointments |
| Local server, installation, devices and workstation management       | Additional reports and approved integrations                   |

No cloud hosting, public internet exposure, patient portal, online pharmacy, payment gateway, AI-generated treatment advice or multi-clinic management is required for the initial release. No extra accounts are assumed.

## 2. Doctor workflow and medicine search

**RX-01 Start a prescription.** Open the doctor home screen directly after login. Start a new prescription with minimal patient identification (name plus a unique visit or prescription number; other identifiers configurable). Patient selection should become available when the patient module is added.

**RX-02 Search while typing.** Show results as soon as the doctor types, without pressing Search. Match prefixes, partial words, brand names, generic names and saved aliases; tolerate common spelling mistakes. Rank exact and prefix matches ahead of fuzzy matches. Show name, strength, dosage form and availability when known.

**RX-03 Fast keyboard entry.** Allow Up/Down to move through suggestions, Enter to confirm a highlighted medicine, Escape to dismiss and keyboard navigation between fields. A click or explicit keyboard confirmation adds the chosen item. Keep focus in the search field when appropriate so another item can be added immediately.

**RX-04 Prescription details.** For each selected medicine capture exact catalogue identity, strength, dosage form, dose, route, frequency, duration, quantity to pack, unit and instructions as applicable. Use structured common options and a free-text note where needed. Do not silently infer clinical values. Validate required fields and units before issue.

**RX-05 Safe matching.** Never automatically substitute a medicine, strength or formulation because it is a similar spelling. Show clear distinctions for look-alike names. Where a duplicate is added, warn and allow the doctor to confirm or edit it.

**RX-06 Review and issue.** Show selected items and patient/visit identity in one compact review panel. Allow edits or removal before issuing. Send to assistant only on explicit confirmation and only show success after the server commits the record. Guard against duplicate submissions.

**RX-07 Changes after issue.** Doctor may amend any issued prescription, including packed or closed records. Preserve earlier versions and notify the assistant immediately. Reopen amended records for review; handle cancellations and prior packing using Section 12.

**RX-08 Doctor home.** Display current draft and active prescriptions with status, elapsed time and packing confirmation. Remove packed/cancelled items from the default active view, with a history link. Do not require the doctor to navigate away from entry to check completion.

## 3. Assistant packing and records

**PK-01 Live packing queue.** On login display all issued, uncompleted prescriptions ordered by issue time (oldest first by default). New and amended prescriptions appear automatically. Show patient/visit identifier, prescription number, issue time, medicine count and current status.

**PK-02 Multiple prescriptions at once.** Use responsive cards or compact panels that show the actual medicine name, strength, form, pack quantity and unit, plus relevant instructions. On wider monitors display several prescriptions at once; on tablets use fewer columns and on phones use a single column. Never truncate a critical quantity without a clear way to see it.

**PK-03 Packing confirmation.** Provide an item-level packing checklist and a clear Mark packed action. Only the current issued version may be confirmed. Show which items are outstanding; the assistant must confirm all required items before marking the prescription packed.

**PK-04 Unavailable or incorrect items.** Allow the assistant to flag a shortage, unclear instruction or discrepancy with a reason. Keep the prescription in the active queue and alert the doctor. The assistant cannot change the prescribed drug or dosage to resolve the problem.

**PK-05 Completion.** On successful packing, record the user, workstation, time and prescription version. Remove it from the active queue and retain it in history. Reopen it if amended (Section 12). On failure, keep it pending and offer retry.

**PK-06 Concurrent clients.** If the assistant opens the VM and a phone at the same time, both display the same records. Use version checks and atomic updates so a stale client cannot confirm an amended prescription or create duplicate completion records.

### Prescription lifecycle

| **Status**        | **Meaning / next action**                      |
|-------------------|------------------------------------------------|
| Draft             | Doctor only; edit, discard or issue.           |
| Pending           | Issued; assistant may start packing.           |
| Packing / flagged | Work underway or issue raised; remain visible. |
| Packed            | Confirmed; retained in history, not active.    |
| Cancelled         | Doctor cancels with reason; retain record.     |

Packing means preparation confirmed, not necessarily that the patient has received the medicines. Dispensing/handover may be added as a separate state only if the clinic needs it.

## 4. Medicine catalogue and permissions

**MED-01 Medicine master.** Both accounts can manage the catalogue by default, subject to doctor delegation. Store a unique medicine ID, brand/generic name as available, strength, dosage form, pack/dispense unit, optional aliases and active status. Prevent accidental duplicate entries; distinct strengths remain separate.

**MED-02 Add, edit and remove.** Authorized users can add medicines, correct catalogue details and deactivate items no longer used. Do not hard-delete an item referenced by a historical prescription. Preserve the issued name, strength and quantity as a historical snapshot.

**MED-03 Record changes.** Keep an activity history for creation, modification and deactivation, including user, time and changed fields. Basic availability can be displayed initially; full quantity tracking is a later module. A catalogue removal is not a stock deduction.

**PER-01 Doctor-managed permissions.** Doctor has all application permissions. Provide a settings page where the doctor grants or revokes specific assistant permissions by module and action. Do not require separate roles or developer intervention.

**PER-02 Visible when enabled.** When a permission is granted, show its navigation item, screen and action on the assistant interface. When revoked, hide or disable the action, invalidate the relevant cached authorization and reject requests on the server. Refresh permission state live and on reconnect.

**PER-03 Clinical boundaries.** Doctor remains responsible for issuing or correcting prescriptions. Assistant may carry out administrative preparation if a draft-entry feature is later approved, but cannot issue prescriptions under the doctor account. Device pairing, permission management and server configuration remain doctor-only.

| **Permission group**                        | **Doctor** | **Assistant default** |
|---------------------------------------------|------------|-----------------------|
| Create/issue/correct/cancel prescription    | All        | No                    |
| View queue and confirm packing              | All        | Yes                   |
| View relevant packing history               | All        | Yes                   |
| Medicine catalogue add/edit/deactivate      | All        | Yes; revocable        |
| Stock, billing, files, appointments (later) | All        | Per delegated action  |
| Manage permissions, devices and deployment  | All        | No                    |

## 5. Deployment architecture

The baseline is a local web application hosted on the Windows PC. All clients use one backend, one database and the same permissions. Deployment modes may coexist; changing the assistant device must not require a software rewrite.

| **Mode**           | **How it works**                                                                                                           |
|--------------------|----------------------------------------------------------------------------------------------------------------------------|
| Single workstation | Doctor and assistant use separate authenticated sessions on the same PC as needed.                                         |
| Dual workstation   | Doctor uses Windows monitor 1. Assistant uses Lubuntu in VirtualBox on monitor 2, with dedicated USB keyboard and mouse.   |
| Local network      | Doctor uses PC; assistant uses a paired phone, tablet or another PC on the local network.                                  |
| Hybrid (preferred) | VM and additional paired devices can be used with the same backend. Phone/tablet is the fallback if the VM is unavailable. |

### Proposed technical components

| **Component**      | **Responsibility / technology**                                                                                 |
|--------------------|-----------------------------------------------------------------------------------------------------------------|
| Clinic.Server      | ASP.NET Core (.NET 10 LTS), REST API, SignalR, business rules and local authentication; Windows Service.        |
| Clinic.Web         | React, TypeScript and Tailwind CSS; responsive doctor and assistant interfaces, built and served locally.       |
| Database and files | SQLite with EF Core; backend alone accesses DB. Patient files stored locally with controlled access and backup. |
| Clinic.Workstation | Native C# Windows tray utility and interactive workstation manager; display, USB and VirtualBox controls.       |
| Clinic.GuestAgent  | Lubuntu kiosk launcher, connectivity heartbeat and browser relaunch.                                            |
| Clinic.Setup       | Single Windows installer for app and services; optional VM provisioning, prerequisites and configuration.       |

**DEP-01 Offline operation.** No internet dependency for normal use; dependencies, fonts and app assets must be available locally. No paid hosting subscription. Third-party installation, redistribution and licensing must be checked before packaging.

**DEP-02 Internal vs LAN.** Use loopback for the Windows client and a host-only connection for the VM. Enable separate restricted LAN access for phones/tablets. Disabling LAN must not stop the internal clients or the server.

## 6. Workstation setup and VM management

**WS-01 First-run setup wizard.** Detect OS, CPU/RAM, virtualization availability, VirtualBox installation, available VMs, connected displays and USB devices. Show pass/warning/fail with next steps. If VM prerequisites fail, offer LAN or single workstation mode without blocking use of the clinic app.

**WS-02 Identify and bind devices.** Display numbered labels on each monitor. Ask the user to move the assistant mouse and press a key on the assistant keyboard. Map these identifiable USB devices to the clinic VM using USB filters/passthrough; exclude doctor devices. Save monitor identity, VM ID and USB identifiers; verify after reconnect or restart. Ambiguous devices require manual confirmation.

**WS-03 Kiosk session.** Import or provision a designated Lubuntu VM with a restricted non-admin account. Launch the assistant interface in a full-screen Chromium kiosk on the assigned monitor. Disable unnecessary host/guest sharing, clipboard and drag/drop; restrict navigation and escape shortcuts as practical. Do not manage unrelated VMs.

**WS-04 Workstations & Devices page.** Doctor-only view shows detected displays, assigned input devices, VM name/state, CPU/RAM allocation, app connectivity and last error. Provide refresh, identify monitors, select/repair bindings, start/stop/restart VM, open assistant interface and reconnect controls. Warn before changing active bindings.

**WS-05 Automatic startup.** Backend starts as a Windows Service at boot. After authorized Windows login, the interactive manager restores saved workstation settings, opens doctor interface and starts the VM if enabled. Guest kiosk starts after boot. Do not require the clinic staff to open VirtualBox manually.

**WS-06 Recovery and isolation.** Monitor service, VM and guest heartbeat; relaunch failed browser or restart VM with bounded retries and error reporting. If monitor or USB assignment is missing, pause auto-recovery and warn. A VM crash may release USB devices to Windows; verify a safe response before approval. Fullscreen alone is not a security boundary.

**WS-07 Native tray and service control.** Provide server status, open app, start/restart VM, backup and diagnostics in the tray even when the web server is unavailable. Keep graphical launch operations in the interactive user session, not the Windows Service. Require confirmation for shutdown of the shared server.

## 7. Network and connected devices

**NET-01 One server.** Run the internal backend continuously. From doctor settings, enable or disable an additional LAN endpoint without creating a separate database or server per client. Restrict firewall access to the approved clinic network; no internet port forwarding.

**NET-02 Connection information.** Detect current private IP, active interface, server port and LAN availability. Show the actual accessible address and QR pairing entry point. Prefer a DHCP reservation or suitable stable local hostname. If IP changes, update the displayed address and provide reconnection guidance.

**NET-03 Pair a device.** Doctor selects Add device. Generate a short-lived, single-use pairing code or QR link. Phone/tablet opens the pairing screen, requests authorization and is approved by the doctor. User authenticates as Doctor or Assistant; pairing never grants permissions beyond that account.

**NET-04 Device list.** List registered client name, device type, assigned account, last known IP, online/offline state, last active time and registration date. Detect connected application clients via session/heartbeat, not by scanning all devices on Wi-Fi. Allow renaming devices and viewing connection details.

**NET-05 Revoke and disconnect.** Doctor can revoke a device, sign out its sessions or disable LAN access. Revocation immediately blocks further requests and live updates. Keep the internal doctor and VM endpoints working. Log the change.

**NET-06 Security and certificates.** Use trusted HTTPS for LAN access and appropriate internal transport protection. Provide certificate setup instructions or managed provisioning; do not normalize ignoring certificate warnings. No default shared passwords. Keep device credentials revocable and protect pairing codes from guessing.

**NET-07 Reconnect and sync.** Show connection status on both interfaces. On disconnect, retain a clearly marked draft locally only if safely designed; do not claim that an issue/packing action was saved until server acknowledgement. On reconnect, fetch current queue and permission state, then resume live updates. Handle expired sessions and stale versions.

**NET-08 Fallback.** If VM fails, assistant can sign in through an already paired phone/tablet. If Wi-Fi fails, the Windows client and correctly configured host-only VM remain available. If the host PC fails, restore from backup; no independent offline database on assistant devices is proposed.

## 8. Interface and system safeguards

### Intuitive design requirements

**UI-01 Task-first screens.** Open doctor to prescription entry and assistant to packing queue. Keep common actions immediately visible. Place secondary features in a compact navigation menu and settings; avoid unnecessary steps, duplicate screens and decorative dashboards.

**UI-02 Speed and clarity.** Use consistent labels, readable type, high contrast, clear status text and touch-friendly buttons. Preserve focus during entry. Confirm consequential actions, not every minor click. Show inline errors, loading, empty and disconnected states with actionable messages.

**UI-03 Responsive and accessible.** Support desktop, tablet landscape/portrait and phone widths. Allow keyboard-only operation for frequent doctor actions. Keep packing quantities and patient identifiers visible. Never rely on colour alone to communicate status.

### Data, performance and recovery

**SYS-01 Audit and history.** Keep timestamped prescription versions, packing events, medicine changes, permission changes and device/admin events. History supports search/filter by date, patient/visit ID, medicine and status. No routine deletion of issued records.

**SYS-02 Data protection.** Enforce authorization server-side; hash passwords, protect session tokens, restrict database/file access to the backend account and avoid patient details in diagnostic logs. Apply retention, access and privacy rules agreed with the clinic. Do not claim regulatory compliance without review.

**SYS-03 Backup and restore.** Schedule consistent database backups using a SQLite-safe mechanism and include patient files when introduced. Keep at least one separate protected backup location, provide Backup now and restore guidance, verify restore on test data and report failed backups. Retention and recovery targets to be agreed.

**SYS-04 Performance targets (proposed).** On the actual PC, target search suggestions within 150 ms after typing and healthy LAN/VM queue updates within 2 seconds of commit under normal clinic load. Measure against an agreed catalogue size; do not use targets as guarantees until tested.

**SYS-05 Installation and updates.** Installer sets up services, app shortcuts, database directory and permissions; optional VM setup checks dependencies. Preserve records across upgrades, create a pre-update backup and test rollback. Normal staff should not need a terminal or development tools.

## 9. Additional modules

These modules are requested as additional features, not dependencies of the core prescription and packing workflow. Confirm detailed rules with the clinic before implementation. All added modules follow the same delegation and record-history rules.

**EXT-01 Stock management.** Track opening stock, receipts, issues, returns and adjustments per medicine and unit. Support batches, expiry dates, optional supplier details and low-stock alerts if needed. Record actor and reason for adjustments. Proposed deduction point is confirmed packing, using an atomic transaction; agree treatment of cancellations, partial packing and returns before enabling automatic deductions. Prevent duplicate deductions and distinguish packs from individual units.

**EXT-02 Patient records.** Create searchable patient profiles with unique IDs, minimal necessary demographics, contact details where needed and visit history. Link each prescription to a visit. Avoid unnecessary duplicate profiles and restrict sensitive clinical notes from assistant access unless specifically needed and authorized.

**EXT-03 Bills and print.** Generate a bill from actual dispensed/packed items and approved prices, with patient/visit reference, line items, totals, discounts and payment status as required. Support print preview, reprint and recorded void/correction rather than destructive edits. Confirm taxes, bill numbering and printer/paper requirements with the clinic.

**EXT-04 Patient files.** Attach approved document types to patient/visit records. Record file name, category, upload date and uploader; allow authorized viewing and downloading. Store files locally, validate file type/size, include them in backup and preserve replacement history where required.

**EXT-05 Prescription and file printing.** Produce a printable prescription with clinic/doctor details, patient/visit information, date, medicine instructions and applicable signature space. Allow the doctor to select which permitted patient files should print with it. Provide print preview and avoid automatically exposing unrelated records.

**EXT-06 Appointment / slot booking.** Manage clinic hours, slots, patient booking, rescheduling, cancellation and visit status. Show availability clearly and prevent accidental double-booking. This is an internal staff feature initially; public online booking and messaging are not assumed.

**EXT-07 Reports (optional).** Add only reports that the clinic uses, such as daily prescriptions, packing status, stock movements and billing totals. Allow date filters and approved exports. Avoid complex analytics until required.

## 10. Implementation stages

Stage gates are functional acceptance points, not time estimates. Keep the user-facing app small. Complete the core workflow and prove it with the clinic before expanding the scope.

### Stage 0 — Deployment proof of concept

Use the actual PC, two monitors and two USB input pairs. Test VirtualBox + Lubuntu kiosk, host-only networking, independent simultaneous input, automatic boot, monitor/USB reconnect and failure recovery. Also verify phone/tablet access through LAN. Deliver a short test report and choose whether VM deployment is safe. If not, use LAN as the production path.

### Stage 1 — Core clinic application

Build local backend and database, two accounts and doctor-managed permissions, medicine catalogue and change history, fast fuzzy search, prescription entry/issue, assistant queue/packing, history, version checks and real-time synchronization. Include prescription amendments, persistent alerts and the live assistant workspace preview (Section 12). Deliver responsive UI, LAN access, authentication and backup with test data.

### Stage 2 — Deployment and workstation management

Build the Windows installer, setup wizard, doctor-only Workstations & Devices page, native tray manager, pairing, LAN controls, startup, diagnostics and bounded recovery. Integrate VM automation only if Stage 0 passes. Verify clean installation, reboot, upgrade, permissions, device revocation and backup restore. Release the initial clinic-ready version after acceptance.

### Stage 3 — Inventory and patient management

Confirm stock rules, units, batches and expiry requirements. Implement stock movements and patient/visit profiles with role-based visibility. Migrate minimal patient references safely. Verify stock totals, returns, corrections and historical records.

### Stage 4 — Documents, printing and billing

Confirm prescription and bill formats, printer settings, billing rules and patient-file handling. Implement previews, authorized printing and attachment management; verify financial corrections and backup of documents.

### Stage 5 — Appointments and optional improvements

Add slot booking and agreed reports. Gather feedback from real use, remove unnecessary steps, and implement only approved improvements. Re-run core workflow, deployment and permission regression tests after each stage.

At every stage: implement, test, demonstrate, record unresolved issues and obtain clinic acceptance before proceeding. Keep a versioned requirements and verification checklist.

## 11. Acceptance and open decisions

### Minimum acceptance checklist

| **Test**                    | **Expected result**                                                                                                                         |
|-----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| A-01 Search and issue       | Misspelled input returns relevant distinct medicines; explicit selection and valid details create exactly one issued record.                |
| A-02 Packing                | Queue updates on both devices; packing confirmation persists; packed item leaves active view and remains in history.                        |
| A-03 Change and concurrency | Stale client cannot pack amended/cancelled record; duplicate clicks do not duplicate events or stock changes.                               |
| A-04 Permissions            | Grant/revoke shows/hides assistant features and server rejects forbidden actions, including direct API requests.                            |
| A-05 Device and LAN         | Pair, revoke, reconnect and disable LAN; local/VM access unaffected. Internet outage does not block normal use.                             |
| A-06 VM proof (conditional) | Simultaneous typing/clicking never crosses seats; reboot restores bindings; crash/unplug test demonstrates safe handling or VM is rejected. |
| A-07 Recovery and data      | Browser/server/VM failures are visible; records recover correctly; backup restored and verified on separate test location.                  |
| A-08 UI and installation    | Doctor and assistant finish tasks without technical help; desktop/tablet/phone layouts work; clean installer and upgrade preserve data.     |

### Open decisions before production

Confirm actual Windows edition/licensing, RAM, CPU, SSD, virtualization, display arrangement and USB identifiers. Confirm network/router, certificate provisioning, UPS and backup destination. Test VM cold boot and crash behavior; do not promise exact startup time or absolute isolation.

Doctor to approve patient identifiers, medicine units, prescription fields, cancellation/return rules, default assistant permissions, retention and security requirements. Confirm stock deduction, pricing/tax, bill and prescription templates, file types, appointment rules and applicable clinical/legal requirements before later stages.

Technical defaults are proposals, not tested guarantees. Review VirtualBox and Lubuntu redistribution terms before bundling; if USB capture or kiosk isolation fails, retain the same application and deploy the assistant on a separate LAN device.


## 12. Prescription amendments and live assistant workspace

These are mandatory Stage 1 requirements, not optional later modules. The implementation and verification checklist must include each new ID. Stage 0 may demonstrate live view-state synchronization and update events with mock records. Stage 3 must honor the revision-aware stock reconciliation rules.

### 12.1 Amend existing prescriptions

**RX-09 Amend any prescription.** Provide an Edit / Amend action from the doctor’s active list and prescription history. Allow changes to issued, pending, packing, packed and any subsequently introduced closed prescriptions. Amendments may add or remove medicines, change dose, strength, instructions or pack quantity. Show a review of changes and require explicit confirmation and a reason before saving. Never overwrite the original issued record.

**RX-10 Version and reopen.** Keep the same prescription ID with a new revision number, editor, timestamp and reason. An amendment to a packed or closed prescription must return it to both active lists as Update pending. Preserve prior completion events against their original versions. Draft edits are not sent until confirmed. A cancelled record stays cancelled unless the doctor explicitly reissues it through a separate authorized action.

**PK-07 Immediate update alert.** Push every committed amendment to all active assistant sessions via SignalR. Briefly pulse or highlight the affected card, place it in a prominent Updated group, and show a persistent Update pending label, even if the prior version was packed or closed. Do not use rapid flashing; support reduced motion and visible text. Keep the alert until the assistant explicitly acknowledges the latest revision. If offline, restore all unresolved alerts after reconnect.

**PK-08 Review changes before packing.** Show the current prescription and a clear before/after comparison against the last reviewed revision. Identify added, removed and modified items, including old and new quantities and instructions. Do not silently carry forward packing confirmation for changed items. The assistant must review the changes, reconcile already packed medicines and confirm the current revision. Acknowledge update and Mark packed are separate actions.

**PK-09 Safe reconciliation.** If medicines were already prepared or handed to the patient, flag this for reconciliation with the doctor. Do not automatically repeat the full pack, deduct stock again, or assume medicines were returned. Record any additional packing, removal, return or discrepancy separately. Later inventory integration must apply only verified differences, atomically and without duplicate movements.

**PK-10 Race and reconnect protection.** If a new revision arrives while packing or reviewing, invalidate outdated confirmation and show the newer revision. A stale Mark packed request must be rejected by the server. Track acknowledgements and packing by revision; never clear a newer alert using an older acknowledgement. Resynchronize on reconnect and preserve all revisions and audit events.


### 12.2 Doctor view of assistant workspace

**RX-11 View assistant workspace.** Add an always-accessible View assistant screen action on the doctor’s main interface. Open a read-only side panel or expandable modal without discarding the doctor’s prescription draft. Display only the main application content currently visible to the assistant, not the Windows or Linux desktop, browser chrome, system tray, other apps or notifications outside the clinic app.

**RX-12 Follow the actual active view.** The preview must show which assistant device is being viewed, its current application page, displayed queue/cards in their current order, opened or expanded prescriptions, selected record, filters, pagination and visible application dialogs as applicable. Follow changes to the active view and relevant packing state live. A generic copy of the pending queue is insufficient. Do not remotely click, type, navigate or otherwise control the assistant’s session.

**RX-13 Multiple devices and offline states.** Default to the designated assistant workstation when connected. If several assistant devices are active, allow the doctor to select which session to preview, including a tablet or phone. Display device name, connection state and last update time. Clearly mark stale or disconnected views and never present them as live. Close the preview without affecting the assistant or doctor workflow.

**SYS-06 Application-level view synchronization.** Prefer sending a minimal, authorized view-state snapshot and updates from the assistant client via the server, then rendering a read-only version of the same main-content components on the doctor’s screen. Include displayed record IDs and layout state; do not capture the entire OS screen, keyboard input, passwords or unrelated content. Enforce doctor-only access server-side; stop subscriptions when a device is revoked. No paid screen-sharing service is required. The preview must work on VM and LAN clients.

**A-09 Acceptance: amendments.** Issue and pack a test prescription, then amend it from history. Confirm the original revision and packing event remain in history; both queues show Update pending; the assistant sees the highlighted card and before/after changes. Test disconnected clients, repeated amendments, stale confirmations, acknowledgement and repacking without duplicate stock movements.

**A-10 Acceptance: assistant preview.** Open different prescriptions, change filters and open/close details on the assistant session. Verify the doctor’s preview follows the displayed application content without interfering with either user’s input. Switch between two assistant devices; disconnect and revoke a device. Verify stale status, doctor-only authorization and preservation of the doctor’s draft.
