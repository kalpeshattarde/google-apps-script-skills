# Changelog — AKcelerateHQ Security Guard & Facility Staffing Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Guard force briefing** (every day at 08:00).
- **New for this trade:** **Site contracts ending** (every Monday at 09:00); **Incidents still open** (every day at 09:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write guards, client sites, deployments, incidents and monthly invoices (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore change an invoice's amount or mark it paid straight through `google.script.run`, behind every rule this app's own actions keep, and leave no trace of it. The page never needed those routes for these tables.
- **The fix:** those tables are internal now: `records.*` refuses them, and only the app's own actions write them. Nothing changes for the page or for the data.
- **Checked:** this app's tests (a stranger now gets "not found" for the table; the preview's saved-change check uses the framework's Users table), and a new fleet guard in `tools/tests/kit-apps.test.mjs` that fails when editors can write a table through `records.*` that the page does not write through it (it flags this app on the previous code: checked). Local fakes, not a live deployment.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 86 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 0 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Settings:** `getSetting_(key)` read the Script Property `SETTING_` + key, so the shared modules never saw the values saved in Settings (sender name, reply-to, WhatsApp and Razorpay keys). It reads the property it is given now.
- **Digest:** "Install triggers" never scheduled the 8 AM digest (the product module was not in `kitModules_()` and had no `triggers`), and the function e-mailed `DIGEST_EMAIL` or the owner again on every run. It is scheduled now (public handler `guardDailyDigest`, 08:00). It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. The undocumented `DIGEST_EMAIL` property is no longer read. "Today's post deployments" counted every deployment ever recorded; it counts today's (business time zone) now.
- **Look:** the shared theme block is the current `shared/ui/theme.css` (card depth and brand accent bar).
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the daily muster message said "greetings from AKcelerateHQ Security", and `APP.BRAND.COMPANY_NAME` was "AKcelerateHQ Facility Security & Protection Services"; the message uses `businessName_()`, and the company name is blank. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- **Public handler returns only the outcome (security):** `guardDailyDigest()` returned guard, site and incident counts to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14: Complete Build, Verification & Marketing Release

- Built **AKcelerateHQ Security Guard & Facility Staffing Manager** (`apps/security-staffing-manager/`), product #31 in Category `07 Facilities, Operations & Security Services`.
- Implemented core operational schemas: `GuardProfiles`, `ClientSites`, `DutyDeployments`, `IncidentReports`, `MonthlyInvoices`, and `Users`.
- Frontend architecture: 7 views (`dashboard`, `guards`, `sites`, `deployments`, `incidents`, `invoices`, `settings`) and 6 operational modals.
- Backend architecture: PSARA compliance, shift muster scheduling, attendance & reliever tracking, incident response workflows, 18% GST billing calculations, WhatsApp templates, and 8 AM daily email briefing digest (`guardDailyDigest_`).
- Synchronized with `shared/kit/core/` and `shared/ui/theme.css`.
- Generated offline interactive preview `localindex.html` (361 KB).
- Registered app in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and CI workflow files.
- Built marketing content pack and captured 9 screenshots in `AKcelerateHQ-Template-Apps/Apps/23 Security Guard & Facility Staffing Manager/`. Rebuilt interactive showcase at `AKcelerateHQ-Template-Apps/index.html`.
- Verification: 20 automated tests passing (5 base app tests, 11 domain tests, 3 localindex tests, 1 browser CDP test). Zero errors in `npm run validate`.
