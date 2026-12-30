# Doc Clinic for Windows

The `exe` branch builds a Windows x64 desktop app for one doctor and one assistant. Both windows work on the laptop screen. Each has a separate sign-in and both share one new SQLite database. Use synthetic records during evaluation.

## Start here

Open `MultiSeatHost.exe` from the complete published folder, or run the [local installer](packaging/LICENSING.md). Keep the files beside the executable. The desktop build includes its own Node runtime, .NET runtime when published self-contained, and local HTML, CSS and JavaScript.

1. In **Doctor**, choose two different passwords of at least 10 characters. The assistant window waits for account setup.
2. Choose **Side by side**. The second display and keyboard can be added later.
3. To try separate pointers, use the touchpad to click **Detect mouse**, then move only the USB mouse. Leave **Keyboard** empty. Click **Test mouse** with the touchpad, then use the green pointer to click the target in the assistant window within 30 seconds. Choose **Enable routing** if the test succeeds.
4. Choose whether to start with Windows. Click **Open prescriptions**. Sign in to the Assistant window with the assistant password.
5. Add a synthetic medicine in **Medicines**, issue a test prescription, then check and pack it in the assistant queue. Verify a revision by amending it from **History** and acknowledging the change in Assistant.

Use **Ctrl + Alt + Shift + F12** or the tray menu’s **Release all input** to stop routing. Closing the doctor window exits both seats. Return to **Settings → Displays & input** to change screens, unbind devices, or restart the assistant. Without the driver, either window accepts ordinary shared Windows input.

## Layout

| Path | Responsibility |
| --- | --- |
| [MultiSeatHost](MultiSeatHost) | .NET 10 WinForms, WebView2, loopback Kestrel, displays, tray and input |
| [public](public) | Shared vanilla UI, including the setup wizard and packing queue |
| [server.mjs](server.mjs) and domain modules | Private SQLite worker for prescriptions, role permissions, activity, inventory, patients, billing, documents, appointments, reports and backups |
| [packaging](packaging) | Offline setup, prerequisites and local driver packaging |
| [tests](tests) and [tools](tools) | Synthetic clinic regression, routing checks and physical input probe |

Kestrel listens on `127.0.0.1:5055` and requires a per-window secret supplied by the host. The worker communicates over standard input and output. There is no LAN, phone, pairing or VM mode. The original browser app remains on `main`.

## Build and verification

See the [deployment guide](docs/DEPLOYMENT_GUIDE.md) for build commands, paths and recovery. For a **one-command local test launch** that auto-logs into both seats side by side on a fresh synthetic database (with optional live USB mouse routing), see [docs/LOCAL_DEV_TEST.md](docs/LOCAL_DEV_TEST.md). See [test evidence](docs/POC_REPORT.md), [remaining work](docs/IMPLEMENTATION_CHECKLIST.md), [acceptance scenarios](docs/TEST_SCENARIOS.md), the [design plan](docs/EXE_WINDOWS_DESKTOP_PLAN.md) and the [UI improvements list](docs/UI_IMPROVEMENTS.md) for the v2 interface and the Settings → Displays & input device panel. Windows 10 compatibility, physical dual-seat operation and deployment rights remain open. This build is for local evaluation.
