# CHANGES — AKcelerateHQ Packers & Movers Dispatch Tracker

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Dispatch briefing** (every day at 08:00).
- **New for this trade:** **Vehicle papers and licences expiring** (every Monday at 09:00); **Freight to collect** (every Friday at 16:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — a browser test waits for the road board (test only)

- `tests/index.browser.test.mjs` checked the road board right after assigning a truck. Under the full repository run the board's reload could land after the test's wait for pending calls gave up, and the check found no lane (2026-11-17 and 2026-11-19); alone it always passed. The test now waits for the lane before checking it. No change to the app; 27/27, alone twice and in the full run.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## [0.3.0] - 2026-11-15
### Added
- **Road board** at the top of the Dispatch board: one lane per truck that has goods on it or is about to load, from the pickup city to the delivery city, with the plate, driver, LR number and the driver's last update. The truck's place on its lane is estimated from the pickup and expected dates (the app has no GPS, and the board says so). The next step (Loaded, Update, Delivered) is one click from the lane; the five most urgent lanes show, the rest are one click away.
- **Quiet trucks:** goods on a truck and no news for 6 hours (`DispatchModule.QUIET_HOURS`) turns its lane rose, says how long it has been and where it was last, and offers **Call <driver>** (a phone link). Quiet trucks count in the board's badge, the summary line and the 08:00 digest ("call the driver"). Every status change and transit update restarts the clock (status changes now record the time too). A truck with no time recorded counts as quiet until someone updates it.
- **Highway identity** (`shared/ui/skins/highway.css`): asphalt sidebar with lane markings, a double yellow line under the header, KPI tiles shaped like roadside milestones, signage lettering. The office's brand colour still sets the colours.
### Tests
- 27 (was 26): a rule test for quiet trucks (6-hour edge, cleared by an update or a status change, never for a delivered or not-yet-loaded consignment); the sample office has one quiet truck (LR-00003, last heard of 9 hours earlier at Kolhapur toll plaza); the digest line; the browser test covers the empty road board, an assigned truck's lane, a quiet lane with its call link, a transit update from the lane, and the flag clearing.
- Not verified live. The public template is still v0.1.0 until it is pushed again.

## [0.2.0] - 2026-11-14
### Changed (rebuilt: server rules, page and tests)
- **Security:** every table is now internal (written only through `dispatch.*` and `fleet.*`; the generic `records.*` routes are refused); the user list is admin-only; the framework's standard Notifications tables replace an open, mismatched one; `seedSampleData` takes no arguments.
- **Daily summary really runs:** `dispatchDailyDigest` is registered as an 08:00 trigger and notifies active editors and admins (in-app + e-mail), once a day, only when something needs action. v0.1's digest was never scheduled and only wrote a log line.
- **Customer messages** use the office's name from Office settings ("our office" until set); v0.1 said "AKcelerateHQ Packers & Movers" to every customer of every copy.
- **Sample data** cannot reach real people or vehicles: phones `+91 55…`, RTO code `00`, `SAMPLE-` licences (v0.1 used real-format mobile numbers).
- **Workflow:** Booked → Assigned → Loaded → In transit → Out for delivery → Delivered, in order; Cancelled with a reason; delivery needs the receiver's name.
- **Fleet:** no double-booked vehicle or driver (a shared part-load trip needs consent); expired insurance, fitness, permit or licence blocks a trip; documents running out in 30 days are flagged; "On trip"/"Available" follow the consignments.
- **Money:** LR numbers `LR-00001` and receipts `RCP-00001` from the server; receipts capped at the balance, safe to double-click, voided (admin) instead of deleted; **Cash with drivers** until the office marks it received.
- **Page:** dispatch board with hero summary, KPI tiles and tabs; consignment view with progress stepper, history and printable LR (bilty); fleet with document badges; payments; insights; office settings with brand colour. Built on the shared theme; light/dark; phone layout.
- **Tests:** 26 (was 17): 7 smoke/security, 15 rules, a full browser workflow, 3 preview checks. Old `tests/logistics.test.mjs` replaced by `tests/dispatch.test.mjs`.
- Added `AGENTS.md` and `CLAUDE.md`; rewrote README, PRD, REVIEW, CONTINUATION, MEMORY.
- Not verified live. The public template is still v0.1.0 until it is pushed again.

## [0.1.1] - 2026-11-13
### Changed
- Added `shared/ui/` to `sharedPaths` in `apps.json` and synchronized centralized `shared/ui/theme.css` tokens. Rebuilt `localindex.html`.

## [0.1.0] - 2026-11-13
### Added
- Initial core build of `AKcelerateHQ Packers & Movers Dispatch Tracker` (`logistics-dispatch-tracker`).
- 2-file Apps Script architecture: `src/Code.gs` and `src/Index.html` with `src/appsscript.json`.
- Modern industrial orange & slate charcoal gradient visual styling with glassmorphic header, 6 color-coded KPI indicator strips, and responsive navigation.
- Real-time Dispatch & Fleet Radar with live transit feed and urgent delivery due alerts.
- Consignment booking register with automated sequential Lorry Receipt (LR) bilty numbers.
- Consignor and consignee party directory with pickup and destination routes, package counts, and inventory goods descriptions.
- Commercial truck fleet register with tonnage capacity, ownership types, and fitness/insurance expiry dates.
- Commercial driver roster with driving license numbers, emergency contacts, and active trip status.
- 1-Click fleet & driver trip assignment locking assigned vehicles/drivers to `On Trip`.
- 1-Click WhatsApp booking confirmation & bilty generator ready to send to clients.
- Interstate transit checkpoint logger with location stations, odometer remarks, and status progression (`Booked` → `Driver Assigned` → `Loaded & Dispatched` → `In Transit` → `Out for Delivery` → `Delivered & Unloaded`).
- 1-Click WhatsApp live transit update draft generator.
- Proof of Delivery (POD) and unloading confirmation with recipient signature recording and vehicle/driver release.
- 1-Click WhatsApp delivery confirmation draft generator.
- Freight billing ledger tracking advance booking deposits, packaging charges, and balance freight due at unloading.
- 1-Click WhatsApp official freight payment receipt generator.
- Automated daily 8 AM fleet and dispatch operations briefing digest (`dispatchDailyDigest_`) with script lock and lease protection.
- Full test suite: `app.test.mjs`, `logistics.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs` (17/17 passing).
- Offline browser preview `localindex.html` with IndexedDB persistence and role switcher.
- Registered in monorepo manifest (`deployment/manifests/apps.json`), catalog (`deployment/templates/catalog.json`), and CI workflows.
