# UI improvements — v2 redesign and Displays & input panel

This release rebuilds the clinic UI around a proper desktop-workshell look and adds a full
**displays, mice, keyboard and routing management panel** for the assistant seat in the
doctor portal. Everything below was verified in a browser harness against the vanilla UI
(`npm test` stays green: 24/24) and respects the offline, self-contained desktop packaging
(no external fonts, CDNs or new libraries).

## 1. New “Displays & input” settings panel (doctor portal)

The doctor portal now has a dedicated device management panel under
**Settings → Displays & input**. It replaces the old behaviour of re-running the four-step
setup wizard inside Settings — the wizard now only appears for genuine first-run setup
(before the checklist is complete); afterwards Settings shows the management panel.

- **Displays card** — every connected screen is listed with resolution and DPI scale, the
  current arrangement is marked “Current”, and one click switches the assistant window
  between side-by-side and fullscreen on a secondary screen. *Identify screens*
  (number overlays), *Refresh displays* and *Restart assistant window* are one click away.
- **Assistant mouse card** — shows the bound USB device (readable `USB VID:PID` label plus
  the full hardware ID), *Detect mouse* listens for 10 seconds with a live pulsing
  “Listening…” state and a **Cancel** button, and *Unbind* removes just the mouse.
- **Assistant keyboard card** — identical binding, unbinding and detection for an optional
  second keyboard.
- **Connected device lists** — a new host endpoint (`GET /api/seat/devices`, see §3)
  enumerates every mouse and keyboard the input driver can see, so the doctor can tell at
  a glance which devices are candidates before binding. The currently bound device is
  highlighted in the list. Degrades gracefully: with an older host build the list is
  simply omitted.
- **Input routing card** — routing state at a glance (Windows controls / test running /
  routing enabled with distinct colours), *Test mouse*, *Enable routing*, *Stop routing*,
  per-device and combined **Unbind**, pointer speed with Apply, and the emergency-stop
  reminder rendered as keyboard hints.
- **Driver health card** — the interception-driver status and diagnostic log path stay
  visible, including the shared-input fallback explanation when the driver is missing.

Host-side additions that power the panel:

- `GET /api/seat/devices` — non-intercepting enumeration of driver slots 1–20 returning
  `{driverReady, mice:[{hardwareId,slot}], keyboards:[...]}`. It never sets input filters,
  so it is safe even while routing is active, and without the driver it reports
  `driverReady:false` with empty lists instead of failing.
- `unbind/mouse` and `unbind/keyboard` seat actions — previously only “unbind both”
  existed; the panel can now release one device at a time. Both stop routing first,
  mirroring the existing `monitors/select` pattern.

## 2. Complete visual redesign

### Navigation and shell

- **Left side navigation replaces the top menubar.** Doctor and assistant get a dark
  teal sidebar with the clinic brand, a role chip (Doctor/Assistant), grouped sections
  (Clinical, Medicines & stock, Billing & files, Reporting) with labelled items and
  inline SVG icons per page, and a persistent **Settings** entry for the doctor.
  Previously most pages were hidden behind dropdown menus; every destination is now one
  visible click.
- **Auto-collapsing icon rail.** Below 1020 px width (the real assistant split window)
  the sidebar collapses to a 64 px icon rail so the workspace keeps its full usable
  width. Verified overflow-free at 1075 px (doctor split) and 845 px (assistant split).
- **Slim utility topbar** — seat context (“Doctor workspace · Prescriptions”), connection
  and assistant-presence dots with tooltips, the assistant-preview eye and settings
  shortcuts. The page title no longer fights the content header.
- **Profile moved into the sidebar footer** — avatar, role and device name, opening the
  same Profile/Sign-out menu.

### Screens

- **Redesigned sign-in** — full-height deep-teal backdrop, centred elevated card, larger
  brand mark, setup hints and a spinner “waiting for setup” state on the assistant window.
- **First-run wizard restyled** — same four steps and flow, new screen tiles with a
  “Current” marker, and the same mouse/keyboard detection cards as the settings panel
  (including the live listening state and connected-device chips).
- **Document titles** now follow the page (`Medicine catalogue · Doc Clinic`), and page
  switches reset scroll to the top.

### Components

- **Typography and colour** — new clinical palette (deeper teal primary with a layered
  gradient on primary buttons), refined neutrals, a full shadow/radius scale, and
  `Segoe UI Variable` first in the font stack.
- **Buttons** — gradient primary with pressed state, consistent sizing, small variant,
  and a full-width block style for auth actions.
- **Cards** — softer elevation, hover lift on prescription cards, and clearer section
  headings inside device cards.
- **Tables** — row separators, hover tint, uppercase header labels, and refined
  DataTable tabs, pagination, sort states and toolbar.
- **Badges, chips and pills** — semantic colours kept but recoloured for contrast;
  new “ok” and “testing” tints for routing states.
- **Dialogs** — deeper blur backdrop, larger radius, and consistent headers.
- **Toasts** — elevated dark card with border and softer entrance animation.
- **Empty states** — more generous dashed placeholders with guidance text.
- **Scrollbars** — thin, styled Chromium scrollbars that match the theme.
- **Focus visibility** — consistent 3 px ring with matching border colour on inputs and
  buttons for keyboard navigation.
- **Report summary tiles** (`.setup-stat`) — previously unstyled; now proper stat tiles.
- **Motion** — all new animations honour `prefers-reduced-motion`; print styles keep the
  original output contract unchanged.

## 3. Files changed

| File | Change |
| --- | --- |
| `public/style.css` | Complete rewrite of the design system (every existing selector preserved) |
| `public/app.js` | New shell (sidebar + topbar), icon set, auth screens, titles, page switching |
| `public/devices.js` | Settings panel for displays/input + restyled wizard + cancelable detection |
| `public/index.html` | Meta description, `color-scheme`, updated theme colour |
| `MultiSeatHost/Services/InputRouterService.cs` | `ListDevices()` enumeration (mice/keyboards by hardware ID) |
| `MultiSeatHost/Controllers/SeatSettingsController.cs` | `GET /api/seat/devices`, `unbind/mouse`, `unbind/keyboard` |
| `docs/UI_IMPROVEMENTS.md` | This document |

## 4. Verification

- `npm test` — 24/24 passing after the changes.
- Browser harness (vanilla UI served from `public/`, host seat endpoints mocked to the
  real controller contract): doctor login, every doctor page, medicines DataTable, modals,
  assistant preview, first-run wizard walk-through (bind mouse → finish → workspace),
  settings panel actions (screen select, identify, restart, bind/unbind mouse and
  keyboard, test/stop routing, pointer speed), assistant login, queue with
  update-pending alert, J/K keyboard navigation, presence dots, and no horizontal
  overflow at 1075 px and 845 px window widths.
- The C# host additions follow the existing patterns (`monitors/select`,
  `DetectCore`) and are compiled only on Windows (`net10.0-windows`); review them as part
  of the next desktop build.
