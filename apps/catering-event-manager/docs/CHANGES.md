# Changelog — AKcelerateHQ Banquet & Catering Event Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Chef briefing** (every day at 08:00).
- **New for this trade:** **Guest counts to lock** (every day at 10:00); **Event balances due** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. The dashboard, events and billing pages showed timestamps.

## 2026-11-15 — v0.2.0: the final guest count, an honest settlement, and the event countdown (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A banquet or catering business lives by the final guest count: the host confirms it a few days before, the kitchen buys and cooks for it, and the bill is never below it. The app had no final count at all.

**Fixed**
- **The bill followed the guests who turned up, not the count the kitchen cooked for.** If the host confirmed 300 and 220 came, the caterer billed 220 plates. Now, once a final count is locked, the bill is for at least that count; more guests than locked are billed as served.
- **Settling twice charged the extras twice.** The settle form shows the extra charges already on the bill and the server added them again, so saving the form without a change doubled them on the client's bill. It now replaces them.
- **Invented numbers in real bookings.** A blank guest count became 100 guests and a blank rate ₹1,200 a plate. Both are now required. The kitchen list no longer fills in supplier brand names, no longer orders 10 kg of anything that rounded to 0 for a small event, and is not duplicated when made twice.
- **The advance was dated on the event day**, not the day it was paid.
- **The general update could settle an event or type over its payments** (any field was accepted). It now accepts only the booking details; the stage, payments and final count have their own actions, with their checks.
- **Dates were read a day early.** Dates come back from the sheet as timestamps ("2026-11-19T18:30:00.000Z" is 20 November in India) and the page cut the text at 10 characters, so an event today did not count as upcoming. Dates now follow the caterer's own day.
- **Refusals read "[object Object]".** Every reason the server gave for refusing something (for example "Cannot settle event with outstanding balance") was shown as "[object Object]". The reason is shown now.
- Event, bill and kitchen-list numbers are taken inside the lock, so two people saving at once cannot get the same number.

**Added**
- **Final Count & Countdown** (new page in the menu): every event in the next 14 days, soonest first, marked **On track**, **Needs attention** or **At risk**, with what is missing: the final count (due 3 days before the event), the menu and its tasting approvals, the kitchen list (made yet? for the current count? still to order?), the service staff.
- **Lock final count** on each event: the kitchen cooks for it and the bill is never below it; once locked it can only go up (more guests, more food). If the kitchen list was made for another count, the page says so, and making the list again scales every line to the new count (anything already bought that is now short goes back to "To Order").
- **WhatsApp host** on each event: asks for the final count (or, once locked, confirms it), with the balance, in the caterer's own name from Settings. Nothing is sent by itself.
- The 8 AM kitchen digest lists final counts due within 2 days or overdue.
- The sample data's events are now dated from today (2, 9 and 12 days ahead), so the preview always shows one event at risk, one needing attention and one on track.
- Server routes `events.lockCount` (editors), `events.countdown` and `events.countdownWhatsapp` (any signed-in role). The 3-day deadline is the usual 72 hours; it is `FINAL_COUNT_DAYS` in `src/Code.gs`.

**For an existing copy:** after updating the code, run **Set up database sheets** once: it adds five columns to Events (`guaranteedPax`, `paxLockedAt`, `paxLockedBy`, `paxServedAt`, `kitchenListPax`). Existing events have no final count until one is locked. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new columns can stay.

**Tests:** `tests/finalcount.test.mjs` (4, all failing on v0.1.0: checked) and `tests/countdown.browser.test.mjs` (headless Chrome: cards in server order, locking and raising a count, a refusal shown in words, the host's WhatsApp, copying). 21/21. Local fakes and headless Chrome only: not checked live, and no message was sent.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 102 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 9 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Digest:** `cateringDailyDigest` e-mailed again on every run (its guard looked for a `Lease` object that does not exist) and went to `Session.getActiveUser()`, which a time-driven trigger does not reliably have. It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. The top-level wrapper now returns the result.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the tasting and settlement WhatsApp messages said "AKcelerateHQ Banquets", and `APP.BRAND.COMPANY_NAME` was "AKcelerateHQ Royal Catering & Banquets"; the messages and the kitchen digest use `businessName_()`, and the company name is blank. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.1.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added all four besides `Users`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Events, MenuItems, EventMenu, KitchenPrepBOM, ServiceStaffRoster, EventBilling.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person (it used personal @gmail.com and @outlook.com addresses).
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-14

### Added
- Initial implementation of AKcelerateHQ Banquet & Catering Event Manager (Product #25).
- Relational schema for Events, Menu Items, Event Tastings, Kitchen BOM, Staff Roster, and Billing.
- Executive Dashboard with 6 KPI radar cards and live upcoming banquets view.
- 1-click Kitchen Prep BOM generator calculating bulk kg/L raw material requirements.
- Front-of-House and Kitchen Brigade staff roster with WhatsApp briefing dispatch.
- Night-of event settlement calculator reconciling actual pax, extra plates, and instant payment receipts.
- Daily 8 AM scheduled morning operations digest (`cateringDailyDigest_`).
- Full local preview `localindex.html` with in-memory Google Workspace mocks.
- Complete automated test suite (`16/16` passing across unit, integration, and browser tests).
