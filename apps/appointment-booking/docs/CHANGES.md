# AKcelerateHQ Appointment Booking — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md).

## 2026-11-20 — v0.5.0: the pass before sale (your own services, your name in messages, status by the clock, phone layout; not yet in the published template)

Found by reading the code against a real day at a booking desk. Each fault has a test in `tests/bookingrules.test.mjs` (clock fixed at noon on 20 November 2026 in India) that fails on v0.4.1: checked, 5 of 5.
- **Your own services could never be booked.** The app offered the services in the Script Property `BOOKING_SERVICES`, but the `Appointments` table only accepted the four defaults, so every booking of a service the business set up failed ("Choose one of: Consultation, …"). Minutes written as text ("90") gave no slots at all. Now any listed service with a whole number of minutes (5 to the working day) is booked for its own length; other entries are left out. How to set it: [README](../README.md#your-services-hours-and-name-v050).
- **Messages to customers carried our name.** Reminder e-mails, which are on from the start, were signed "AKcelerateHQ" until the owner named the business; WhatsApp texts ignored the name saved under ⚙ and were signed "— AKcelerateHQ Appointment Booking". Now both are signed with ⚙ → Business name, and unsigned until it is set. A coach recorded as an e-mail address no longer appears in the text ("with admin@example.com", seen in the preview). `APP.BRAND.COMPANY_NAME` is blank, as in the newer apps (the e-mail sender name is the app's own name until a business name is set). The older Script Property `COMPANY_NAME` still signs the WhatsApp texts.
- **Status changes followed no rule.** Through `appointments.setStatus`, "Cancelled" left the Google Calendar event and the customer's invite in place; a cancelled appointment could be set back to Confirmed after its time was booked by someone else (two appointments at once); Done and No-show could be set on visits days ahead, which also stopped their reminder. Now "Cancelled" removes the event and frees the time, a cancelled appointment is booked again rather than re-opened, Done is allowed from the visit's day and No-show once its time has started. The page shows those buttons only when they apply.
- **A made-up revenue figure.** `appointments.summary` returned an "estimated revenue" from invented prices (₹1,000 a consultation, ₹500 for anything else). The app has no prices, so it is gone (no page showed it).
- **Phone layout (390 px):** the bell and the calendar's "Today" button ran past the screen's edge, and the "No-show" and "Cancelled" filters were cut off. The header, the month controls and the filters now wrap; the appointment table still scrolls sideways for its status and actions.
- **Test fakes:** the date fake now writes a single `d` as the day number, as Apps Script does; the preview showed "Sat, d Nov 2026".
- **Checked:** 36/36 app tests (Local fakes + headless Chrome); the preview in headless Chrome at 1366 and 390 px (no off-screen controls outside the table, no script errors). **Not checked live:** calendar events, invites and e-mails on a real account. Existing copies keep the old drop-down of four services on the sheet's `service` column (automatic setup adds, never changes, a column); rows with your own services may show a red corner there until that rule is removed (Data → Data validation). Not seen live.

## 2026-11-19 — v0.4.1: the open guest booking route is closed (not yet in the published template)

- `appointments.publicBook` took bookings from anyone who could open the web app, with no sign-in (role `none`): it created customers and calendar events that sent invites from the owner's calendar to any e-mail address typed in, without a limit. No page used it (the open item since 2026-11-07). The route is removed; `publicBookAppointment_` stays for a public booking page, which needs its own review (rate limit, spam check) first. Test: `tests/appointments.test.mjs` (a guest is refused; no customer, appointment or invite). Found in the pass before the app goes on sale. Not checked live; existing copies need no setup step.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Appointment reminders to customers** (every day at 09:00; reaches customers).
- **New for this trade:** **Tomorrow’s appointments** (every day at 18:00); **No-shows last week** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Day panel names readable; dates as calendar days

- **Day panel (calendar):** the client's name was drawn under the Done, WhatsApp, Reschedule and Cancel buttons: the buttons kept 315 px of the 334 px panel and the name got none. A session row now wraps: time and name on top, the buttons below when the panel is narrow.
- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.
- **Checked:** 31/31 tests; the calendar's day panel in the preview.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 17 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 0 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — Interactive WhatsApp appointment dispatch modal & agenda schedule actions

- **Interactive Appointment Dispatch Modal (`openWhatsappAppointmentModal`)**: Built interactive modal with 4 tailored message modes:
  - `📅 Booking Reminder`: Confirms upcoming appointment date, time, and service with rescheduling instructions.
  - `✗ Missed Session / No-show`: Missed appointment follow-up inviting the client to reschedule with available slots.
  - `🙏 Thank You / Feedback`: Post-session appreciation note requesting feedback and offering follow-up care.
  - `🚫 Cancellation Notice`: Clear cancellation acknowledgment with re-booking link.
- **Calendar & Agenda View 1-Click Action**: Added dedicated `💬 WhatsApp` button directly onto the daily schedule agenda cards, allowing receptionists and practitioners to message arriving clients in 1 click.
- **Directory Table Integration**: Replaced raw browser prompt with the interactive modal, providing live text preview and one-click clipboard copying.
- **Tests & Previews**: Rebuilt `localindex.html` (412 KB). **31/31 tests passing**.

## 2026-11-15 — Domain Elevate: 1-Click WhatsApp Client Messaging & Double-Booking Clash Radar

- **1-Click WhatsApp Client Messaging (`appointments.whatsapp`)**:
  - Automatically formats pre-drafted WhatsApp click-to-chat links for appointment confirmations, reminders, no-show follow-ups, and thank-yous.
  - Automatically pulls and normalizes client phone number from the linked `Customers` record, or prompts for phone fallback if not yet on profile.
  - Contextual copy including client first name, service name, coach/staff, date, and appointment time.
- **Double-Booking & Slot Conflict Clash Radar (`appointments.conflicts`)**:
  - Scans active upcoming appointments for overlapping time windows on the same practitioner/resource.
  - Displays real-time double-booking warning banner in the appointments view highlighting conflicting client names.
- **Quick Status Actions & No-Show Filter**:
  - Added 1-click "✓ Done" (Completed) and "✗ No-show" action buttons directly in appointments table.
  - Added dedicated "No-show" status tab filter.
  - `setAppointmentStatus_` now supports `'Booked'` status alongside Confirmed, Completed, No-show, and Cancelled.
- **Tests & Verification**:
  - Added unit tests in `apps/appointment-booking/tests/appointments.test.mjs`; 31/31 tests pass cleanly. Rebuilt `localindex.html`.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.4.0)

- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 2026-11-13 — Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 29/29 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Appointments'), so it reads as before.
- **Removed "Open app sidebar"** from the spreadsheet menu. It opened `Sidebar.html`, which this app does not have, so it could only fail.
- Notifications: Sales CRM's `followup` event is now in the shared list of notification types. This app never sends it, and no page shows the list.
- Tests: 29/29 pass, browser tests included. Not live-tested.

## 2026-11-07 — Set-up functions refuse web-app visitors (security fix)

- **The problem:** `setupDatabase()`, `seedSampleData()` and `installTriggers()` could be run by any visitor of the web app. Every global without a trailing `_` can be called through `google.script.run`, and in an "execute as me" web app it runs as the owner. On a fresh install, a visitor became the first admin; `seedSampleData(ctx)` also accepted a forged `{ role: 'admin' }`.
- **The fix:**
  - The three now require the account the script runs as, or an admin (`requireOwnerOrAdmin_`). The first-admin step only happens for that owner.
  - `seedSampleData()` takes no arguments. The `demo.seed` route uses `seedSampleData_(ctx)` and is now **admin** only.
- **Kit-file edits** (Triggers and Schemas sections of `Code.gs`):
  - added: `requireOwnerOrAdmin_`, `effectiveEmail_`, `setupDatabase_`, `seedSampleData_`;
  - changed: `installTriggers` is guarded.
  - `tests/lib/gas-mocks.mjs` gains an `effectiveUser` option.
- `tests/appointments.test.mjs`: the guest-booking test ran `setupDatabase()` as the "guest", which made it the first admin, so it never tested a real guest. Now the owner sets up and a real guest (role `none`) books. **Open:** no page uses `appointments.publicBook`, and guests can't call `appointments.availability` (role `customer`). Review both before advertising guest booking.
- New test in `tests/app.test.mjs`: "web-app visitors cannot run the set-up functions…".
- On the old code, a visitor who called `setupDatabase()` came out as admin (checked).
- **29/29** tests pass. `localindex.html` rebuilt; the preview now also refuses Date arguments in calls, like Google does.
- Found in the [Sales CRM security review](../../sales-crm/docs/SECURITY-REVIEW.md) (item C).

## 2026-11-07 — Booking "today" uses the business time zone (fixes audit F6)

- **Bug:** the page asked for slots on the *browser's* date, while the server checks dates in the script's zone (`Asia/Kolkata`). Between 18:30 and 24:00 UTC a visitor on UTC (or anyone behind India) asked for a date the server calls the past, and got "Choose a date within the next 30 days". This also failed CI every evening (UTC runners).
- **Fix:** `pageBoot_` (WebApp section, kit framework code: surgical edit, also in MEMORY.md) adds `timeZone: tz_()` to the boot data. `Index.html` computes "today" with `businessToday()` in that zone (calendar, slot loading, reschedule minimum, the Today button), and falls back to the browser's date when no zone is sent.
- **Test:** `tests/localindex.test.mjs` simulates a UTC browser at 20:00 UTC and checks for zero server errors. It fails on the previous build and passes now (28/28).

## 2026-11-06 — Renamed to AKcelerateHQ Appointment Booking and moved to `apps/appointment-booking/`

- **Name:** SlotFlow → **AKcelerateHQ Appointment Booking**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `slotflow/` → `apps/appointment-booking/` (moved with `git mv`, so the history follows). GitHub secret names now start with `APPOINTMENT_BOOKING_` instead of `SLOTFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.3.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- Removed the "standalone mockup fallback" in `src/Index.html`: when no server was connected it invented responses (empty calendars, fake bookings with made-up ids). That is now the "not connected" banner.
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **27/27 pass.**

## v0.2.0 — 2026-10-20 — Appointment Cancellation & CDP Browser Verification

- Added `appointments.cancel` route in `src/AppRoutes.gs`: allows customers to cancel their own sessions and staff to cancel any appointment. Integrates with `CalendarApp` to delete the Google Calendar event and release the busy slot in `busyIntervals_`.
- Enforces row-level security (`ownRows` in `SCHEMAS.Appointments`): stranger accounts cannot access or cancel appointments belonging to other users.
- Updated `src/PageCalendar.html`: added "Cancel" action with confirmation dialog to scheduled appointments on the daily agenda.
- Added unit tests in `tests/appointments.test.mjs`: availability calculation, slot booking, double-booking prevention (`CONFLICT`), calendar event creation and deletion, and `ownRows` access control.
- Added headless-browser integration test in `tests/calendar.browser.test.mjs` (via CDP driver): exercises day selection, slot availability display, customer booking, agenda rendering, and interactive cancellation with slot release.
- Tests: **14/14 pass** (13 local on fakes + 1 headless Chrome browser CDP test).

## v0.1.0 — 2026-10-20 — Booking MVP + pre-appointment reminders

**Generated** with `tools/create-app.mjs`, base blueprint `starter` with pages overridden to `Calendar, Customers, Notifications, Users, Settings, Logs` (home Calendar), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, colour `#0ea5e9`, company AKcelerateHQ. Messaging-only base (no Razorpay/WhatsApp scopes). Pulls in the kit booking engine: `appointments.availability/book/range`, the `Appointments` table, `calendar` scope.

**Added (product-specific)**
- `Appointments.reminderSentAt` (datetime, readOnly) for reminder idempotency.
- `src/Reminders.gs` — `RemindersModule` + the `appointmentReminders` daily trigger: emails each client with an upcoming (≤48 h) Booked/Confirmed appointment, then stamps `reminderSentAt`. Registered in `kitModules_()` (Config.gs).
- `tests/reminders.test.mjs` — 4 tests (window/status filtering, idempotency, no-email skip, trigger install).
- `docs/` — PRD, PROBLEM-VS-SOLUTION, CONTEXT, RULES, AGENTS, MEMORY, CHANGES, CONTINUATION.

**Tests:** **8/8 pass** (4 smoke + 4 reminder).

**Not verified:** live deploy, Calendar invites, real reminder email; the Calendar UI is stock kit (not re-tested here).
