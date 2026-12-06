# Changelog — AKcelerateHQ Equipment & Tool Rental Tracker

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Rental yard briefing** (every day at 08:00).
- **New for this trade:** **Returns due and overdue** (every day at 09:00); **Equipment service due** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. Rentals, invoices and maintenance dates were a day early.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 44 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 10 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Digest:** the scheduled `rentalDailyDigest` only wrote counts to the log. It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. It lists rentals due back today and overdue returns by name.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the dispatch, return and settlement receipts said "AKcelerateHQ Equipment Rental" and "Thank you for renting with AKcelerateHQ!"; they use `businessName_()`. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- **Public handler returns only the outcome (security):** `rentalDailyDigest()` returned the yard KPIs, including monthly collections to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- **Page structure:** `src/Index.html` closed its body with a stray `</head>` instead of `</body>` (browsers tolerated it). It is closed properly now, which gives the shared inbox (`shared/ui/inbox.js`, the bell in the header) its place before the end of the body.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

All notable changes to this product are documented in this file.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added all four besides `Users`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Equipment, Customers, Rentals, Invoices, MaintenanceLogs, Audit.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.1] - 2026-11-13
### Changed
- Added `shared/ui/` to `sharedPaths` in `apps.json` and synchronized centralized `shared/ui/theme.css` tokens. Rebuilt `localindex.html`.

## [0.1.0] - 2026-11-13
### Added
- Initial release of AKcelerateHQ Equipment & Tool Rental Tracker (`apps/equipment-rental-tracker/`).
- Full equipment fleet registry with serial numbers, hourly/daily/weekly rates, security deposits, and live operational status (`Available`, `On Rent`, `Under Maintenance`, `Retired`).
- Contractor & client profiles (`CUST-001`) with GSTIN, site addresses, ID proofs, and rental history tracking.
- Rental contract lifecycle management (`RC-2026-001`) with expected return dates, security deposits, and asset locking.
- Return inspection workflow with late return fee calculation, damage assessment, deposit refund / due computation, and automatic equipment status routing (restoring to `Available` or flagging `Under Maintenance`).
- Complete tax invoicing (`INV-2026-001`) with base rental charges, damage/late fee additions, 18% GST calculation, and deposit deduction settlement.
- Yard maintenance and service logs (`MNT-001`) tracking equipment repairs, routine inspections, costs, and mechanic notes.
- 1-click WhatsApp contractor notifications (Dispatch Confirmation, Return Due Reminder, Settlement Receipt).
- Industrial Teal (`#0284c7`), Safety Amber (`#f59e0b`), and Steel Slate glassmorphic UI with 6 color-coded KPI accent strips, interactive Fleet Availability Board, responsive layout, and dark/light theme switch.
- 100% test coverage across 18 automated tests (`app.test.mjs`, `rental.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`).
