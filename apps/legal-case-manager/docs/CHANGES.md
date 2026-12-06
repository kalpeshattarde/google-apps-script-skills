# CHANGES — AKcelerateHQ Legal Practice & Case Hearing Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Court diary and limitation briefing** (every day at 08:00).
- **New for this trade:** **Tomorrow’s hearings** (every day at 16:00); **Limitation dates approaching** (every Monday at 09:00); **Fee notes unpaid** (every Friday at 16:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Page:** the setup card's "Install Daily 8 AM Trigger" is now **Turn on automations** and says where to choose them (⚡).
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-16 — buttons that did nothing (not yet in the published template)

- **"🌱 Seed Demo Data"** in the header called a function that did not exist; **Seed Sample Data** and **Install triggers** in Settings asked the server for actions it did not have, and failed without a word. They now work (new admin route `admin.seed`; triggers through the framework's `triggers.install`) and say so when they cannot.
- Checked in headless Chrome on the local preview; `tools/tests/page-wiring.test.mjs` now fails on any button in any kit app that calls a missing function or server action. Not checked live.

## 2026-11-15 — v0.2.0: next dates in the diary, and a printable cause list (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A practice's worst day is a missed date: a matter dismissed for non-appearance because the next date never made it into the diary.

**Fixed**
- **Next dates never reached the diary.** Logging a hearing's outcome with a next date only wrote the date on the matter: no hearing was created, so the date was missing from that day's list and from "today's hearings". Now it becomes a hearing in the diary for that date, with the same court, bench, counsel and time (once: logging the same date again does not add a second one). A next date on or before the hearing itself is refused as a typing mistake, and the page shows why instead of doing nothing.
- **Dates read a day early.** The tables showed stored timestamps such as "2026-11-18T18:30:00.000Z", which in India is 19 November: a limitation date looked a day earlier than it is. Dates now leave the server as days in the practice's time zone.
- **Two people saving at once could get the same number.** Matter, hearing and other numbers came from a counter outside the lock; the number is the record's key. They are taken inside the lock now.

**Added**
- **Cause List** tab: the next court day by default (Sunday skipped) or any day you pick, grouped by court and bench, in item-number order, with the case, parties, client, purpose, time and counsel; the limitation deadlines of those matters in the next 15 days; **Print** prints only the list. Server route `causeList.get` (any signed-in role).
- **Matters without a next date**, under the cause list: active matters whose last hearing has passed with no next date recorded, oldest first, with the last outcome, so the clerk can find the date before it is missed.

**Tests:** `tests/causelist.test.mjs` (4, all failing on v0.1.0: checked) and `tests/causelist.browser.test.mjs` (headless Chrome: a chosen day, grouped by court, printed). 21/21. Local fakes and headless Chrome only: not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 63 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 11 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: client letters were signed "AKcelerateHQ Legal Practice" (also the digest heading and `APP.BRAND.COMPANY_NAME`); they use `businessName_()`, and the company name is blank. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.1.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added all four besides `Users`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Matters, Hearings, LimitationTracker, Disbursements, FeeNotes.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 0.1.0 — 2026-11-14

- Initial core build of **AKcelerateHQ Legal Practice & Case Hearing Manager (#23)** (`apps/legal-case-manager/`).
- Implemented court litigation command center:
  - Matters directory with court forums, case types, bench/judges, opposing counsels, stage tracking, and fee agreements.
  - Daily court diary cause list with courtroom numbers, serial items, purpose, and attendance counsels.
  - Statutory limitation period countdown radar with automatic days-remaining calculation, visual countdown badges, and filing stage progression.
  - Hearing outcome logger with automatic next-hearing date scheduling and matter stage progression.
  - Case disbursements ledger with unbilled tracking and automatic fee note aggregation.
  - Professional legal fee notes with itemized disbursements, optional 18% GST calculation, advance fee deductions, and balance due tracking.
  - 1-Click WhatsApp drafts for hearing outcomes, limitation alerts, and fee notes.
  - Automated morning 8 AM court cause-list briefing digest (`legalDailyDigest_`) with script lock and lease control (`LEASE_LEGAL_DIGEST`).
  - Realistic demo data seeding with multi-court litigation matters (DIAC Arbitration, NCLT Company Petition, Supreme Court SLP).
  - Standalone local preview (`localindex.html`, 354 KB) with full in-memory Google Workspace mocks.
- 16/16 automated tests green (smoke, unit, browser integration, local preview).
- Registered in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and GitHub workflow dispatch lists.
