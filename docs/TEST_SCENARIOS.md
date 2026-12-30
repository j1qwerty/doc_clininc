# Windows desktop acceptance scenarios

See the [POC report](POC_REPORT.md) for the completed checks. Record the build, OS version, device configuration and observed outcome for each additional run.

| ID | Scenario | Expected result | Evidence type |
| --- | --- | --- | --- |
| DESK-01 | Launch app twice for the same user | One host instance, one tray context and no duplicate server/window set | Automated + manual |
| DESK-02 | Start host and inspect sockets | API is reachable from loopback only; no LAN/Wi-Fi listener or firewall rule is created | Automated + OS inspection |
| DESK-03 | Missing secondary monitor | Doctor and assistant open as separate visible windows on the primary display without a crash | Automated + manual |
| DESK-03A | Second display disconnects while app is running | Assistant moves back to a visible window on the primary display | Automated + manual |
| DESK-04 | Connect, disconnect and reconnect display; change resolution/DPI | One assistant window re-snaps to the selected display and recovers safely | Physical hardware |
| DESK-05 | Open both seats | Doctor and assistant WebViews have separate cookie, cache and local storage profiles | Automated |
| DESK-06 | Corrupt or interrupt config save | Prior valid config remains recoverable and safe defaults are reported | Automated |
| DESK-07 | Enable/disable auto-start | Only this app's per-user registration changes; quoting and removal work | Automated + manual |
| DESK-08 | Complete first-launch setup with driver absent, declined, blocked and available | Wizard explains status, supports skip/resume, and never enables routing without explicit successful test | Automated + manual |
| DATA-01 | Start desktop app beside existing Node app | A fresh desktop database is created; the Node database and attachments remain untouched | Automated + file hash/check |
| DATA-02 | Backup and restore fresh desktop data | Restored synthetic records and attachments match; failed backup is not presented as complete | Automated + manual |
| APP-01 | Exercise doctor and assistant clinic workflows | Role checks, revisions, packing, inventory, billing, files, appointments and reports retain expected rules | Regression suite |
| INPUT-01 | Driver absent or unsupported | App remains usable; routing is unavailable and ordinary input is unaffected | Automated + manual |
| INPUT-02 | Bind distinct assistant devices and use both seats | Only selected device events reach assistant; doctor input remains responsive | Physical hardware |
| INPUT-03 | Routing error, queue overflow, assistant close or app shutdown | Routing disables, native context is released and normal input resumes safely | Fault injection + hardware |
| INPUT-04 | Emergency kill switch | Routing disables promptly and remains disabled until deliberately re-enabled | Physical hardware |
| INPUT-05 | Keyboard layouts, modifiers, dead keys and DPI scaling | Routed input matches the documented supported behavior and stays inside assistant viewport | Physical hardware |
| INPUT-06 | Run pass-through probe with USB mouse, touchpad and built-in keyboard | USB mouse and keyboard IDs are reported; touchpad may remain a normal Windows device; input remains usable | Physical hardware + probe |
| INPUT-07 | Suppress USB mouse slot 12 for 15 seconds | USB mouse stops moving the pointer while touchpad remains usable; device resumes after timeout | Physical hardware + probe |
| INPUT-08 | Run the isolated desktop check with no driver DLL | Both windows load in shared input mode. A synthetic CDP click reaches the assistant target | WebView2 integration |
| INPUT-09 | Run the same check with a verified mouse model and click Start | Only the matching mouse can drive the timed trial. A routed click ends the test and releases input | Physical laptop + USB mouse — PASS (2026-12-30, trusted target click at 394,547) |
| SEC-01 | Attempt unauthorized API and cross-origin access | Host rejects request; hidden UI is not relied on as authorization | Automated |

## Evidence log template

For each run, record scenario ID, commit, build configuration, Windows edition/build, .NET and WebView2 versions, monitor/device details, steps, observed result, pass/fail, log location with sensitive data removed, and follow-up issue. Mark unrun scenarios as pending. Do not use real patient data.
