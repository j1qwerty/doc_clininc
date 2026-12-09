# Deployment proof of concept — status

The core application is running on Node.js with SQLite and SSE. Server-side authorization, database persistence, event delivery and recovery are verified in the development environment. Stage 0 hardware-specific work has not been attempted on the actual Windows PC. It is not approved by this report.

## Manual verification on target PC

1. Confirm PC Windows edition, virtualization, RAM, SSD, graphics outputs, USB device identifiers and applicable licensing.
2. Run the app with test data on the PC and two independent browser profiles; test local-network access from another device over trusted HTTPS.
3. Set up VirtualBox and Lubuntu using documented, properly licensed components. Configure host-only networking and dedicated USB passthrough. Launch the assistant browser in the guest and place the VM fullscreen on the second monitor.
4. Verify simultaneous independent typing and clicking, reconnect of monitor and USB, startup after login, VM crash and USB release behaviour. Do not accept unsafe crossover of inputs. Record measured startup times, CPU and RAM usage.
5. Verify reconnect and pending revisions after disconnect. If isolation is unreliable, reject VM deployment and use a phone/tablet or separate PC on the clinic LAN.

No physical test results or startup benchmarks have been fabricated. VirtualBox and service automation remain Stage 2 deliverables. Full browser acceptance is also outstanding because the development environment blocks Chromium localhost access.

## Stage 2 follow-up

Added a Windows helper protocol and implementation, designated VM commands, monitor detection and placement scripts, PIN enrollment, separately managed LAN/VM endpoints, startup tasks, a tray and guest kiosk script. Automated tests verify API authorization, job delivery/result, pairing approval/role binding, revocation, LAN disable preserving internal access, USB parser and ambiguity checks, and the manual physical validation gate. The Windows native operations have not been executed. No measured VM startup time or proof of independent USB input is available. Keep LAN as fallback; do not enable automatic VM startup/recovery before physical testing.

## Consolidated setup evaluation

Node 22.16 in the Linux development environment: all eight automated test groups passed, including guided setup, persistence, independent listeners and protection of the old prototype schema. Physical Windows/VirtualBox input testing still requires the clinic PC. Browser navigation in the local environment is blocked; a separate GitHub Actions browser job is configured. No startup time or memory benchmark is claimed for the clinic hardware.

## Stage 4 and 5 automated regression update

Runtime commit f6915f8 passed GitHub Actions run 48279325672: 19 Node tests on both Linux and Windows and the combined browser workflow. This proves synthetic application behavior in CI, including prior core/packing, deployment setup, inventory, billing, private documents, prescription preview, appointments and report scenarios. It does not prove actual monitor/USB isolation, Windows installation/startup tasks, physical LAN conditions, printer output, clinical safety or regulatory compliance. These require the target PC and clinic review. The direct local Git checkout remains unavailable in the development environment; integrated verification used GitHub runners.
