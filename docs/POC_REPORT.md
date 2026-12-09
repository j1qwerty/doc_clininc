# Deployment proof of concept — status

The core application is running on Node.js with SQLite and SSE. Server-side authorization, database persistence, event delivery and recovery are verified in the development environment. Stage 0 hardware-specific work has not been attempted on the actual Windows PC. It is not approved by this report.

## Manual verification on target PC

1. Confirm PC Windows edition, virtualization, RAM, SSD, graphics outputs, USB device identifiers and applicable licensing.
2. Run the app with test data on the PC and two independent browser profiles; test local-network access from another device over trusted HTTPS.
3. Set up VirtualBox and Lubuntu using documented, properly licensed components. Configure host-only networking and dedicated USB passthrough. Launch the assistant browser in the guest and place the VM fullscreen on the second monitor.
4. Verify simultaneous independent typing and clicking, reconnect of monitor and USB, startup after login, VM crash and USB release behaviour. Do not accept unsafe crossover of inputs. Record measured startup times, CPU and RAM usage.
5. Verify reconnect and pending revisions after disconnect. If isolation is unreliable, reject VM deployment and use a phone/tablet or separate PC on the clinic LAN.

No physical test results or startup benchmarks have been fabricated. VirtualBox and service automation remain Stage 2 deliverables. Full browser acceptance is also outstanding because the development environment blocks Chromium localhost access.
