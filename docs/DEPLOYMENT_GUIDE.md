# Stage 2 deployment guide (development evaluation)

This guide is for synthetic records only. Physical workstation acceptance, trusted certificate setup and clinical approval are outstanding. Stage 2 is a development build, not a completed production installation. No internet is needed to run the app after Node is installed.

## 1. Fast local test (no VM)

Install Node.js 22.16 or newer. From the repository root run `npm start`, or double-click `start-clinic.cmd`. Open `http://127.0.0.1:8080`. Initialize the doctor and assistant passwords if the database is new. A previous Stage 1 database is upgraded additively; back it up first. Use a second browser profile for the assistant. Doctor > Workstations & Devices shows network diagnostics, pairing and helper status. The first local doctor login opens the setup overview. Choose a mode, save it and continue. The device and operation panels refresh automatically when no form is being edited. This test requires no VirtualBox.

On Windows `npm start` and `start-clinic.cmd` launch the helper automatically. If you chose `npm run server`, run `npm run workstation` in another PowerShell. The interactive helper which obtains a local secret from `data/workstation.key`. It reports displays, RAM, processor, virtualization status and VirtualBox/USB details if available. Only the server and the authorized local Windows account should have access to the data folder. Close the helper with Ctrl+C. Use Identify monitors to show display labels. The helper cannot run on Linux or inside a non-interactive Windows session.

## 2. Test phone/tablet access over LAN

1. Start the app normally, sign in as Doctor on the main Windows PC and open Workstations & Devices. Select the detected private clinic LAN interface. If testing with synthetic data, explicitly check Allow HTTP network testing, then Save network configuration. Click Enable access in Phones & tablets. The doctor stays on loopback port 8080; the LAN listener defaults to 8081. Select the separate host-only interface and enable Virtual workstation access (port 8082) only if using a VM. The two listeners can be enabled or disabled independently. No firewall rules are automatically added.
2. Settings persist in SQLite across server restarts. If an address changes, disable its endpoint, select the new detected interface and enable access again. Prefer a router DHCP reservation. HOST must remain loopback. Environment variables `CLINIC_LAN_HOST`, `CLINIC_VM_HOST` and `CLINIC_ALLOW_INSECURE_DEMO` remain initial defaults; saved app settings take precedence. Do not configure the same port on overlapping interfaces. The setup page displays actual addresses and connection errors.

3. On Windows, if required, add a narrowly scoped firewall rule for TCP 8081 on the Private profile, restricted to the actual clinic subnet and local LAN address. Example, from an elevated PowerShell, replacing the address and subnet:

```powershell
New-NetFirewallRule -DisplayName 'Doc Clinic LAN' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8081 -LocalAddress 192.168.1.100 -RemoteAddress 192.168.1.0/24 -Profile Private
```

Never expose the port via internet forwarding, public firewall profiles or a public IP. Remove the rule when no longer needed.

4. Open the displayed LAN address on the phone. The device sees the pairing screen. On the doctor's screen, click Add device, choose the Assistant account, and enter the six-digit code on the phone with its name/type. The code expires after five minutes and is single-use. Refresh the doctor's device list, approve the pending device, and sign in on the phone with the assistant password. Repeat for any additional devices. Registered devices have revocable credentials and can sign out/revoke individually. Pairing does not replace authentication. This build uses a PIN and displayed URL, not a generated QR image.
5. Confirm live packing, amendments, assistant preview and device status. Revoke the phone while it is signed in and confirm access is blocked. Disable LAN on the local doctor PC and verify that the phone disconnects, while the local doctor continues working.

### Trusted HTTPS (required for real data)

Obtain or create a trusted local certificate with subject alternative names matching all actual endpoint names/IPs (including 127.0.0.1 if using the documented loopback URL). Install the issuing CA as trusted on the clinic devices and configure `CLINIC_TLS_CERT`, `CLINIC_TLS_KEY` with protected PEM paths and `NODE_EXTRA_CA_CERTS` for the Windows Node helper when using a private CA. Remove `CLINIC_ALLOW_INSECURE_DEMO`. All listeners use the same TLS certificate. Restart, open the HTTPS address, and confirm there are no certificate warnings. Certificate generation, trust installation and firewall provisioning are manual in this build. Never bypass TLS verification. HTTP is for synthetic data only.

## 3. Optional VirtualBox workstation

**Do not assume this mode is safe until tested on the actual PC.** A VM shutdown or crash may return passed-through USB devices to Windows. Do not work with real records until independent input and failure tests are complete. Prefer the tablet fallback if isolation cannot be made reliable.

### What VirtualBox USB support does

The VirtualBox Windows host package includes a USB proxy driver. It lets a VM take ownership of a selected physical USB device while the VM is running. Installing this driver does not assign a keyboard or mouse by itself. The host can no longer use a device while it is attached to the guest; it should return to Windows when the VM releases it. A crash or unplug must be tested because input may be interrupted or returned to the host unexpectedly.

The USB devices are assigned to the VM, not directly to a monitor. Connect the second monitor to the PC, then place the `Clinic-Assistant` VM window on that display with the workstation helper. The keyboard and mouse selected for USB passthrough are then available inside that guest. Keep the doctor's keyboard and mouse on Windows.

For VirtualBox 7.2, local USB 2.0/3.0 controller support is in the base package; an Extension Pack is not needed for keyboard/mouse passthrough. Install the host package with its USB support and host-only networking components enabled. The default full Windows installation includes these components. See [Oracle's Windows installation guide](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/installation.html) and [USB device settings](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/working-with-vms.html).

1. On the clinic PC, confirm hardware virtualization is enabled in BIOS/UEFI before starting a 64-bit guest. Install VirtualBox on Windows with USB support and host-only networking enabled. Verify the installation and detected devices:

   ```powershell
   & 'C:\Program Files\Oracle\VirtualBox\VBoxManage.exe' --version
   & 'C:\Program Files\Oracle\VirtualBox\VBoxManage.exe' list usbhost
   & 'C:\Program Files\Oracle\VirtualBox\VBoxManage.exe' list hostonlyifs
   ```

   Connect the assistant keyboard and mouse before checking `list usbhost`. The current helper requires two distinct USB devices with nonempty, stable serial numbers and rejects ambiguous identities. A keyboard/mouse combo receiver can appear as one USB device. Devices without stable serials cannot be used with the current helper; select compatible devices or update and physically revalidate the helper before relying on them. No OVA or OS installer is bundled. Create a dedicated VM named exactly `Clinic-Assistant`; no other VM is managed. Allocate memory and CPU manually (suggested starting point: 2 vCPU and 2–3 GB RAM on a PC with 8+ GB RAM).
2. Configure VirtualBox host-only networking with a private host IPv4 address. For example, set `CLINIC_VM_HOST=192.168.56.1` on the Windows server if that is its actual host-only adapter address. Or choose the detected VirtualBox host-only adapter from Workstations & Devices, save configuration and enable Virtual workstation access. The separate VM endpoint defaults to 8082. For a synthetic test set `CLINIC_ALLOW_INSECURE_DEMO=1`; use trusted HTTPS for real data. Restrict the firewall to the VM subnet and host-only adapter. The VM endpoint starts separately from LAN and is not affected by the LAN toggle. Verify the host-only IP and connectivity before using the guest.
3. Run the interactive helper (`npm run workstation`). In Workstations & Devices, identify displays, choose the secondary monitor, the designated VM and two distinguishable USB devices. Do not select the doctor's devices. The helper's automatic USB-filter creation requires nonempty stable serial numbers and rejects ambiguous identities. Many inexpensive input devices lack serials; automatic filtering may be unavailable for those devices. This build does not identify input by asking the user to move/press it. Check assignments manually. Save configuration with automatic startup/recovery off.
4. With VM stopped, click Apply USB bindings; inspect the job result and verify filters in VirtualBox. Existing VM filters are not modified automatically. Manual repair and removal of old filters may be required. If the helper cannot verify the exact filter, it refuses to start. Start VM from the UI; the helper attempts to locate the designated GUI process and position/maximize its window on the selected monitor. Fullscreen/host-key escape and window behavior must be configured and verified manually. Fullscreen is not a security boundary. No guest folder sharing should be enabled.
5. Inside Lubuntu, create a restricted non-admin kiosk account, configure its autologin, install Chromium, copy `deployment/setup-lubuntu-kiosk.sh` into the guest, and run it as the kiosk user with the actual host-only address:

   ```bash
   bash setup-lubuntu-kiosk.sh http://192.168.56.1:8082
   ```

   Use HTTPS with a trusted certificate for production. The script installs a Chromium kiosk autostart with a restart loop. Guest OS account restrictions, browser policy/URL allowlisting and certificate trust require manual configuration. On first launch pair the VM with the doctor and sign in as assistant. The guest is only a client; it stores no clinic database. Test browser close/restart and guest shutdown. Do not use kiosk mode as the sole access control.
6. Test both mouse/keyboard pairs simultaneously, both display outputs, disconnection/reconnection, VM crashes, Windows restart and loss of USB isolation. Only then re-open the configuration, check the physical-test confirmation, and enable startup/recovery. The helper bounds automatic VM restart attempts to three per configuration/helper run, waits when required devices are unavailable and allows manual stop. It checks VM running state, not a dedicated guest heartbeat or hardware-level isolation. Guest browser recovery is separate. The helper and Windows login tasks must themselves be tested.

## 4. Windows installation and auto-start

For an evaluation install, run the included PowerShell installer from an elevated PowerShell in the intended clinic Windows account. Review the script before running it. Node must be installed first. Install into a new folder; this is not an MSI or executable installer.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\deployment\install-windows.ps1
```

It copies application files to `%LOCALAPPDATA%\DocClinic`, creates a protected data directory, a config file and desktop shortcut, and registers three Windows Scheduled Tasks (`DocClinic-Server`, `DocClinic-Workstation`, `DocClinic-Tray`) to start after Windows login with bounded process restart settings. It launches the app and tray. The tray opens the clinic and provides basic start/stop controls. This is a login-task alternative, not a native Windows SCM service; it does not start before login. Task permissions and PowerShell execution policy may need adjustment on the target PC. The installer does not download Node, VirtualBox or Lubuntu or modify firewall rules. If a policy prevents task scripts from running, use an approved signing/execution policy rather than weakening system-wide restrictions.

Configure LAN and host-only VM interfaces and enable their listeners in Workstations & Devices. For certificate, port or other host-level settings, stop `DocClinic-Server`, edit `clinic-config.json` in the install directory using the example keys and restart the task. Saved interface settings take precedence over environment defaults. Edit the config only as the authorized Windows user. Use separate TLS key paths protected by Windows ACLs. Restart the helper and tray if URL or TLS settings change. The default tray/shortcut URL is loopback HTTP/8080; update the desktop shortcut for custom TLS or port. Uninstall startup tasks with `deployment/uninstall-windows.ps1`; it deliberately preserves records and program files.

## 5. Backup and manual upgrade

Settings > Backup now creates an SQLite-consistent backup. Settings > Backup schedule enables/disables daily backup (enabled by default). When enabled and initialized, the server checks every minute and creates a backup if none has succeeded in the last 24 hours. Manual backup also resets that interval. `CLINIC_BACKUP_DIR` can point to a pre-authorized separate protected disk; otherwise backups reside in `data/backups`. There is no automatic deletion, offsite backup or scheduled restore drill in this build. Check available space and copy protected backups elsewhere. `.partial` files are incomplete and must not be restored.

The earlier small remote v0.1.0 POC is not schema-compatible: preserve its complete `data` folder as `data-poc-backup` while stopped, then initialize a new database. The app rejects the old schema without changing its tables. For a compatible Stage 1–3 upgrade, back up and stop the app and helper; retain the old source and complete data directory. Copy the new application files (not another data directory) into place and restart. Check all records, login, packing and permissions. For rollback, stop the server, preserve the new database separately, restore the prior code and the matching pre-upgrade backup into a separate data directory, and verify it. Never overwrite the sole database or copy a live SQLite WAL database casually.

## 6. Local acceptance checklist

- Run `npm test` on Windows with synthetic data, then perform the optional Playwright test from README.
- Test both browser workspaces, creating/packing/amending previously packed prescriptions, permissions and live read-only preview.
- Test PIN pairing, approval, role binding, rename, sign-out, revocation and persisted network settings on a real phone/tablet.
- Test LAN disconnect/reconnect and confirm VM/doctor endpoints survive LAN shutdown.
- Test actual Windows helper detection, VM CLI, GUI placement, passthrough, kiosk, startup tasks and crash recovery. Measure time and memory on the target PC. Record all failures in POC_REPORT.md.
- Test TLS trust, scoped firewall, folder ACLs, database backup integrity and a restore on a separate copy before clinical use.

## 7. Stage 4/5 upgrade and restore

The v0.5.0 installer copy list includes stage4.mjs, stage5.mjs and billing-core.mjs. No additional runtime packages are required. Follow the manual upgrade above for existing installs; do not run the clean-install script over them. Backup now includes file bytes, every attachment version, bills, handovers and appointments in the SQLite snapshot. Use a separate directory to restore clinic.sqlite, run the current code with CLINIC_DATA pointing there, sign in and verify document version downloads, patient/visit relationships, stock, bills and appointments. Keep the original database untouched. Restoring a previous backup intentionally loses subsequent changes; retain the new database before rollback. The automated restore test used a separate synthetic database and verified both attachment versions and SQLite integrity. Verify OS folder ACLs, backup capacity, protected independent storage and real restore drills on the target PC.

For hardware and clinic approval, use the original local acceptance checklist plus Stage 4 and Stage 5 guides. CI parses Windows scripts but does not execute installation or workstation automation. Test the actual print driver/paper, independent monitor/USB behavior, phone fallback, restart, trusted TLS and data access with synthetic records first. Do not activate real billing or use real clinic data until clinic policy and local security gates are satisfied.
