# CHANGES — AKcelerateHQ Salon & Spa Appointment Manager

## 2026-11-19 — v0.4.0: every visit paid once, at its booked price; prepaid sessions within their validity; days and times as Sheets keeps them; no invented text to clients (not yet in the published template)

**Why:** the pass before Salon goes on sale checks the rule the trade lives by: every visit is paid once, at the price it was booked at, to the client who came, and a prepaid session pays for that client's own visit while the package is valid. It failed at the till.
- **Bills took their amounts from the page** (`bills.create` stored the total, subtotal, tax and discount as sent and added the total to the client's spend). An appointment could be billed twice, after it was cancelled, or to another client; billing freed the stylist even when they were still with another client. Now a bill for an appointment is the appointment's own client at its booked amount (the menu's price less the booking's discount), plus extras sold at the till (amount and what they were, both on the bill), with the tip kept apart; once; never for a cancelled visit. A counter sale (no appointment) keeps its typed amount, above zero, for a known client. "Prepaid package session" is no longer a way to pay a bill.
- **Package sessions:** a session could pay for another client's visit, a visit already paid on a bill, or after the package's expiry date (it stayed Active), and two clicks could both use the last session. Now redemption runs inside the lock, only for the owner's own unpaid visit, before the expiry date (after it the package becomes Expired and the session is refused); with an appointment and no package named, the client's active package that expires first pays. The visit records it (`packageId`, a new column: added by the automatic setup). At checkout, "Prepaid package session" pays this way.
- **A visit counted at booking:** visits and the last visit moved when a booking was made, so no-shows and cancellations counted and a future booking became the "last visit" the win-back list reads. A visit now counts when it is paid (a bill or a package session).
- **Days and times as Google Sheets keeps them:** Sheets turns a typed "2026-11-20" or "8:00 PM" into a date or time cell, and Db hands those back as instants ("2026-11-19T18:30:00.000Z"). The book compared `String(day).slice(0, 10)`, UTC's day (the day before in India), so a live copy could stop seeing clashes, empty the dashboard and expire packages a day off. Every day and time now goes through one reader (`salonDay_`, `salonMinutes_`; appointments, packages and clients as they are read); the page gets "2026-11-20" and "8:00 PM". The day's list is now in clock order (9:30 AM before 2:00 PM).
- **Messages to clients said what was not true:** the booking confirmation gave every salon the address "Luxury Wellness Lounge, 2nd Floor"; the follow-up promised "₹300 OFF with code GLOW300"; the receipt was an "Official Tax Receipt" (the app works out no tax) and went out with no phone. Now: the salon's own address from ⚙ (or no address line), no offer, "Receipt", to the client's phone.
- **The Settings page was a form that saved nothing:** a salon name ("AKcelerateHQ Luxury Salon & Spa Lounge"), opening hours and "GST 18%", prefilled, with no save. It now says where those live (⚙ Business settings: name, address, GSTIN) and that bills work out no tax; the sample-data button stays.
- **Tests:** 34/34 (was 26). New `tests/billing.test.mjs` (7: the booked price once, refusals, a counter sale, the stylist freed only when free, package sessions, date and time cells, messages; all 7 fail on v0.3.0: checked) and `tests/billing.browser.test.mjs` (the bill form in headless Chrome). Two older tests asserted the invented receipt title and offer: changed to the new behaviour. **Not checked live.** An existing copy needs no setup step (the new column is added on the first request).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Salon morning briefing** (every day at 08:00).
- **New for this trade:** **Tomorrow’s appointments** (every day at 19:00); **Packages expiring** (every Monday at 10:00); **Clients to win back** (on day 1 of every month at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — package, bill and booking numbers carry the salon's year; package expiry from the salon's day (not yet in the published template)

Found by the fleet check of dates taken from UTC (`toISOString().slice(0, 10)`; see `docs/CHANGES.md`).
- **Package codes and bill numbers said 2026 whatever the year** (`PKG-2026-…`, `INV-2026-…`), and were the count of rows plus one, taken outside the lock: once a row was removed, the next code repeated one already on a bill or a pass. Packages, bills and appointments now take the highest number of the salon's current year plus one (`PKG-2027-001` on 1 January 2027), inside the lock.
- **A package's expiry came from the UTC date:** in India that is still yesterday until 5:30 AM, so a package bought then expired a day early. It is now 365 days from the salon's own today. The sample packages' expiries and the sample codes use the salon's today and year too.
- **Tests:** 26/26 (was 25). New in `tests/booking.test.mjs`, on a clock fixed at 1:00 AM on 1 January 2027 in India (31 December in UTC): this year's sample codes and expiries, a new package (`PKG-2027-003`, expires 2028-01-01), bills before and after one is removed (no repeated number), a booking (`APT-2027-005`). It fails on the previous code (checked: `PKG-2026-001`, expiry `2027-06-29`). The older package test no longer expects 2026 for ever. No new columns; existing copies need no setup step.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-17 — bookings past midnight hold their slot; "today" is the salon's own day

Found by `tests/walkin.browser.test.mjs` failing when run at 23:40, then by the booking tests failing at 00:40.
- **A booking that ran past midnight stopped blocking its slot.** A 45-minute walk-in at 11:40 PM ends "12:25 AM", and `salonBusy_` read that as 25 minutes after midnight, so a second booking for the same stylist or chair at the same time was accepted, and the floor board showed the stylist as free. An end at or before the start now counts as the next day.
- **"Today" was UTC's day, not the salon's.** The dashboard (today's appointments, waiting lounge, in service, today's revenue) and the sample data used the UTC date. In India that is yesterday until 5:30 AM; in a copy set to a time zone west of UTC the dashboard went empty every evening. Both now use the salon's time zone (`tz_()`), as the booking form already did.
- **Tests:** 25/25 (was 23). New in `tests/booking.test.mjs`: a booking at 11:40 PM refuses the same and an overlapping slot with "Next free: 12:25 AM"; and, on a clock fixed at 1:00 AM IST (still the day before in UTC), the sample day, the dashboard's today and today's revenue. Both fail on the previous code (checked).
- Still day-scoped: a booking for just after midnight on the *next* date does not see one that ran over from the night before. No new columns; existing copies need no setup step.

## 2026-11-15 — copy buttons say "copied" only when something was copied (not yet in the published template)

- The **Copy** button in the WhatsApp dialog said "copied" without waiting for the browser. When the browser refuses (it can inside Google's app frame), the clipboard kept whatever was copied before, and staff could paste that, perhaps another client's message, into this client's chat.
- Now: the browser's clipboard first; if it refuses, the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C.
- Checked in headless Chrome on the local preview (refused, older command, allowed). `tools/tests/clipboard.test.mjs` now fails on any copy button in any app that does not wait. Not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 62 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 12 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — v0.3.0: no double-booked stylist or chair, and "Walk-in now" (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A salon's day is its appointment book and the client who walks in asking "can someone do me now?".

**Fixed**
- **The same stylist or chair could be booked twice at the same time.** Booking never checked. Now a stylist or a chair already held at that time (Scheduled, Arrived or In Service) is refused, with who has it and the next free time ("Meera Joshi is booked 11:45 AM–12:30 PM (Hydra-Facial). Next free: 12:30 PM."). Back-to-back is fine; a cancelled booking frees its slot. Bookings are made one at a time (lock), so two desks cannot take the same slot.
- **The booking form sent "Chair #1" for every booking** whatever the stylist. Choosing a stylist now fills in their own chair.
- **Prices came from the page.** The price and length of a treatment now come from the treatment menu; a discount stops at the price.
- **Every booking code said APT-2026**, whatever the year. It now carries the current year.
- **Any status from any status:** a finished or cancelled appointment could be reopened. Now: Scheduled → Arrived / Waiting → In Service → Completed, or Cancelled before the treatment. A stylist goes back to "Available" only when nothing else of theirs is in service.
- **Messages could run as code:** pop-up messages were inserted as HTML, and they contain client and treatment names. They are plain text now.

**Added**
- **Walk-in now** on the Radar & Floor page, above the day's schedule: every stylist on the roster, free now and for how long (until their next booking today), busy until when, on a break, or still in service past the planned end (so the desk checks on it). **Book walk-in** opens the booking form with that stylist, their chair, today and the next five minutes. Server route `floor.now` (any signed-in role).

**Tests:** `tests/booking.test.mjs` (4, all failing on v0.2.0: checked) and `tests/walkin.browser.test.mjs` (headless Chrome: the board, a walk-in booked from it, the same slot refused with the next free time). 23/23. Local fakes and headless Chrome only: not checked live.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Digest:** the scheduled `salonDailyDigest` only wrote the briefing to the execution log, its "once a day" was a two-hour cache entry, and "today" was the UTC date. It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. "Today" is the business time zone's.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the confirmation, reminder, receipt and feedback WhatsApp messages said "AKcelerateHQ Salon & Spa"; they use `businessName_()`. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- **Public handler returns only the outcome (security):** `salonDailyDigest()` returned today's appointment and stylist counts to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added `NotificationPrefs`, `Credentials`, `Sessions`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Clients, Stylists, Services, Appointments, Packages, Bills.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.1] - 2026-11-13
### Changed
- Added `shared/ui/` to `sharedPaths` in `apps.json` and synchronized centralized `shared/ui/theme.css` tokens. Rebuilt `localindex.html`.

## [0.1.0] - 2026-11-13
### Added
- Initial core build of `AKcelerateHQ Salon & Spa Appointment Manager` (`salon-spa-manager`).
- 2-file Apps Script architecture: `src/Code.gs` and `src/Index.html` with `src/appsscript.json`.
- Berry Rose, Vibrant Fuchsia, and Violet Orchid multi-stop gradient theme (`#db2777`) with glassmorphic top bar, 6 color-coded KPI accent indicator strips, responsive drawer, and dark mode support.
- Executive Salon & Spa Radar tracking Today's Appointments, Waiting Lounge Guests, In-Service Chairs, Completed Treatments Today, Today's Revenue (₹), Total Revenue, Active Chairs, and Available Stylists.
- Client beauty profile directory (`Clients` schema) with sequential codes (`CLI-001`), hair/scalp characteristics, skin type, chemical/color allergies, patch test notes, preferred stylist, total visits, and lifetime spend.
- Service and treatment catalog (`Services` schema) across Hair Care, Skin & Facial, Hands & Feet, Body & Massage, Makeup & Styling, duration in minutes, standard prices, and required station types.
- Stylist and therapist floor roster (`Stylists` schema) with specializations, chair stations, commission percentages, and live operational status (`Available`, `In Service`, `On Break`, `Off Duty`).
- Real-time appointment scheduler (`Appointments` schema) with sequential codes (`APT-2026-001`), duration-based end time calculation, chair station assignment, and status progression (`Scheduled` → `Arrived / Waiting` → `In Service` → `Completed` → `Cancelled`).
- Atomic stylist floor status synchronization linked to appointment check-in, service start, completion, and cancellation.
- 1-Click WhatsApp appointment confirmation, upcoming reminder, and post-service follow-up draft generators.
- Prepaid packages & membership passes ledger (`Packages` schema) tracking session balances, expiry dates, and 1-click session redemption with automatic status transition to `Exhausted`.
- POS invoicing & checkout system (`Bills` schema) with sequential invoice numbers (`INV-2026-001`), itemized services, tax/discount calculation, stylist tip, multi-mode payment, and client lifetime spend updating.
- 1-Click WhatsApp digital invoice receipt draft generator.
- Automated morning 8 AM salon operations digest (`salonDailyDigest_`) with script lock and lease control (`LEASE_SALON_DIGEST`).
- Full test suite: `app.test.mjs`, `salon.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs` (18/18 passing).
- Offline browser preview `localindex.html` with IndexedDB persistence and role switcher.
- Registered in monorepo manifest (`deployment/manifests/apps.json`), catalog (`deployment/templates/catalog.json`), and CI workflows.
