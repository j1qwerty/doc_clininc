# Local test guide

## 1. First test (no VM)

Install Git for Windows from https://git-scm.com/download/win and a supported Node.js LTS from https://nodejs.org/en/download (22.16 or newer). Node includes npm and SQLite. In PowerShell:

```powershell
git clone https://github.com/j1qwerty/doc_clininc.git
cd doc_clininc
node --version
npm start
```

Open http://127.0.0.1:8080 in Chrome or Edge. The terminal prints distinct temporary doctor and assistant access codes. Open the second role in an incognito/private browser window or a different browser profile. Both normal windows in one profile share cookies. Keep the terminal running. Restarting the server preserves records but changes the temporary codes. Use only synthetic patient and medicine data. No npm install is needed.

### Test workflow

1. Doctor creates a prescription for Test Patient A. Search for "alpa" to find Demo Alpha. Explicitly select the medicine, enter a quantity and send.
2. Assistant sees the prescription within the polling interval (about 1.5 seconds), opens details and confirms packing.
3. Doctor opens History, amends the packed record, changes the quantity and enters a reason.
4. Assistant returns to the active queue; an updated card highlights and stays marked UPDATED until packed again. Check revision history and reconcile the earlier package before confirming.
5. Doctor opens View assistant and assistant expands a card. The preview shows the visible cards and expanded details; it is not remote control or desktop streaming.
6. Doctor enables the assistant's medicine catalogue permission and checks the assistant's navigation. Add a demo medicine, then revoke the permission.
7. Restart the server, sign in with the new codes and verify the history persists.

Run automated API tests with `npm test`. Browser and physical hardware checks are manual.

## 2. Phone or VM network test

On a trusted, isolated private network with synthetic data only, stop the server (Ctrl+C) and launch:

```powershell
$env:CLINIC_HOST='0.0.0.0'
$env:CLINIC_ALLOW_INSECURE_DEMO='1'
npm start
```

Open the Windows host's private IP address on port 8080 from the other device. Use ipconfig to identify the actual IP, not the example. Windows Firewall may require a rule restricted to the relevant private interface/subnet. Do not forward ports or expose the app to the internet. HTTP sends session cookies and records without TLS; do not enter real patient data. Close the rule and remove the environment variables after testing.

## 3. Optional second monitor and virtual machine

Install Oracle VirtualBox base package for Windows hosts from https://www.virtualbox.org/wiki/Downloads. Use the official Lubuntu 24.04 LTS 64-bit ISO from https://lubuntu.me/downloads/ (a supported 26.04 LTS is also an option). Avoid optional Extension Pack unless its applicable licensing has been reviewed. Enable VT-x/AMD-V in firmware if needed.

- Suggested VM name: Clinic-Assistant.
- Allocate 2 virtual CPUs, 3 GB RAM, 25 GB dynamically allocated disk. Host should have at least 8 GB RAM; 16 GB preferred.
- Install Lubuntu. The guest needs only a browser; do not install Node or a second database inside the guest.
- Use a VirtualBox host-only adapter for access even without the router. Check the Windows host-only adapter's IPv4 address in ipconfig (often 192.168.56.1). Start the host server using the isolated network test configuration above. Open http://HOST-ONLY-IP:8080 inside the guest. Replace HOST-ONLY-IP with the actual address.
- Move the VM window to monitor 2 with Windows in extended mode, then use VirtualBox fullscreen. Disable automatic input capture/mouse integration as appropriate for testing. Configure USB filters for ONLY the assistant's dedicated wired keyboard and mouse. Use distinguishable devices. Never attach both keyboard/mouse pairs to the VM.
- Open the guest browser and sign in as assistant. Test normal fullscreen or Chromium kiosk mode manually before configuring autostart. Guest browser installation may need internet initially.

Critical: a fullscreen VM window is not a hardware security boundary. If the VM crashes or USB is released, the assistant may regain control of the Windows desktop. Test simultaneous typing, cursor isolation, unplug/replug, VM crash, guest reboot, and Windows reboot before using this approach in a clinic. Stop if the doctor receives the assistant's inputs. Phone/tablet fallback is safer. This first cloneable build does not automate VM detection, placement, pairing, startup or recovery. Those belong to later deployment work.

## 4. Limitations

This is a deliberately small test version, not the previously delivered Stage 1/2 bundle. It uses polling rather than SSE, temporary per-start access codes rather than permanent accounts, a single catalogue permission, no stock accounting, no formal device pairing, no production TLS, no automated installer and no physical workstation acceptance. Use synthetic data only. Never commit the data directory, patient records, passwords or backups. The remote repository is public.
