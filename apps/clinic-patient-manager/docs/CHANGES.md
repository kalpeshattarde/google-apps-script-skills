# CHANGES — AKcelerateHQ Clinic & Patient Appointment Manager

## 2026-11-19 — v0.3.1: the WhatsApp receipt is a receipt, not a "tax invoice" (not yet in the published template)

- The receipt sent to patients was headed "Clinic OPD Receipt & Tax Invoice". The app works out no GST and prints no GSTIN, so a patient (or a tax officer) would read a tax invoice that is not one. It is now "Clinic OPD Receipt". Found by a fleet check of the words apps send to customers, before the clinic goes on sale. Test: `tests/clinic.test.mjs` (the receipt says no "tax invoice"). Not checked live; existing copies need no setup step.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Morning clinic briefing** (every day at 08:00).
- **New for this trade:** **Tomorrow’s appointments** (every day at 18:00); **Follow-up visits due this week** (every Monday at 09:00); **Unpaid bills** (every Friday at 17:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. The appointments, consultations, billing and follow-ups pages showed timestamps.

## 2026-11-15 — copy buttons say "copied" only when something was copied (not yet in the published template)

- The **Copy** button in the WhatsApp dialog said "copied" without waiting for the browser. When the browser refuses (it can inside Google's app frame), the clipboard kept whatever was copied before, and staff could paste that, perhaps another client's message, into this client's chat.
- Now: the browser's clipboard first; if it refuses, the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C.
- Checked in headless Chrome on the local preview (refused, older command, allowed). `tools/tests/clipboard.test.mjs` now fails on any copy button in any app that does not wait. Not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** Names with an apostrophe or quotes broke buttons (the WhatsApp follow-up buttons carried patient names into their click handlers, written as HTML-escaped text that the browser turns back into quotes before running), and a crafted name could run code there.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 12 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 22 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — v0.3.0: an OPD token queue that works, and a waiting-room screen (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. In a clinic the token queue is the day: who is next, which room, how long. Reading this app's queue found it unsafe for a real OPD, and its dashboard showing ₹0.

**Fixed**
- **The same token for two patients.** A token was "patients still booked with this doctor today + 1", so after one cancellation the next patient was handed a number someone already held (book 1, 2, 3, cancel 2: the next patient got token 3 again). A doctor's token is now one more than the highest given that day, whatever happened to it.
- **Any status from any status.** A finished visit could go back to "Scheduled", and **Advance Status** on a cancelled or missed appointment marked it Completed. Now: Scheduled → Checked In → In Consultation → Completed; Cancelled or No Show before the consultation; a patient marked No Show who turns up late can still check in. Arrival, call-in and finish times are recorded. A doctor sees one patient at a time: calling a second one in while the first is still inside is refused with the reason.
- **The dashboard read fields the server never sent** (the page had been built against its own made-up data): "Today's collections" always showed ₹0, "7-day follow-ups due" 0, and the follow-up list stayed empty. The server now sends what the page reads.
- **Made-up data when not connected:** opened outside Apps Script and outside the local preview, the page filled itself from a built-in mock: invented patients and a ₹2,450 collection, under the "Not connected" notice. That mock is also why the field names above never matched. It is gone; such a page shows only the notice.
- **Refusals looked like success:** a refused booking still said "Appointment successfully booked", and a refused status change did nothing without a word. Both now show the reason; a booking shows the token it got.
- **Patient messages said the product's name** ("AKcelerateHQ Clinic & Patient Appointment Manager"). They now use the clinic's own name from Settings ("our clinic" until it is set), and never make up a token number.

**Added**
- **Call next** on the OPD Queue page: a card per doctor with the token now inside, the tokens waiting (in token order, not arrival order) and one button that finishes the patient inside and calls the next. Server route `clinic.queue.callNext` (editors and admins).
- **Waiting-room screen** (OPD Queue → **Waiting-room screen**): full screen for a TV in the waiting room. For each doctor and room: the token now being seen, in large numbers, and the next tokens; the clinic's name and a clock; refreshed every 20 seconds; a changed token flashes. **Token numbers only:** no names, phone numbers or complaints on a screen in a public room. Server route `clinic.queue.board` (any signed-in role). Escape or **Close screen** closes it.
- Waits are estimated from today's own finished consultations (10 minutes per patient until there are some).

**Tests:** `tests/queue.test.mjs` (6, all failing on v0.2.0: checked) and `tests/queue.browser.test.mjs` (headless Chrome: call next from the page, the screen shows token 1 and no name, fits a phone, closes with Escape). 24/24 with the earlier tests. Local fakes and headless Chrome only: not checked on a real TV, a real phone or a live deployment.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Digest:** `clinicDailyDigest_` was never scheduled, and it built the summary and returned `sentTo` without sending anything. It is scheduled now (public handler `clinicDailyDigest`, 08:00). It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing.
- **Public handler returns only the outcome (security):** `clinicDailyDigest()` returned the dashboard summary to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added `NotificationPrefs`, `Credentials`, `Sessions`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Patients, Doctors, Appointments, Consultations, Billings.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-13
### Added
- Initial core build of `AKcelerateHQ Clinic & Patient Appointment Manager` (`clinic-patient-manager`).
- 2-file Apps Script architecture: `src/Code.gs` and `src/Index.html` with `src/appsscript.json`.
- Modern clinical teal & deep navy gradient visual styling with glassmorphic header, 6 color-coded KPI indicator strips, and responsive navigation.
- Real-time Clinic & OPD Radar with live queue feed and 7-day follow-up review alerts.
- Patient Directory with health profiles, blood groups, known allergies, chronic conditions, and emergency contacts.
- Doctor Roster with specializations, standard consultation fees, chamber numbers, and weekly schedules.
- Outpatient Appointment Booking with daily sequential doctor token allocation (`Token #1`, `Token #2`) and status lifecycle advancement (`Scheduled` → `Checked In` → `In Consultation` → `Completed`).
- 1-Click WhatsApp appointment confirmation draft generator.
- Clinical Consultation recording with vital signs (BP, Pulse, Temp, SpO2, Weight), diagnosis summary, Rx medications course, and ordered lab investigations.
- 1-Click WhatsApp digital prescription summary generator.
- OPD Billing Ledger with official receipts (`BILL-2026-XXX`) and multi-mode payment tracking (UPI, Cash, Card, Net Banking).
- 1-Click WhatsApp payment receipt draft generator.
- 7-Day Patient Follow-Up Radar with 1-click WhatsApp review reminder generator.
- Automated daily 8 AM clinic operations briefing digest (`clinicDailyDigest_`) with script lock and lease protection.
- Full test suite: `app.test.mjs`, `clinic.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs` (17/17 passing).
- Offline browser preview `localindex.html` with IndexedDB persistence and role switcher.
- Registered in monorepo manifest (`deployment/manifests/apps.json`), catalog (`deployment/templates/catalog.json`), and CI workflows.
