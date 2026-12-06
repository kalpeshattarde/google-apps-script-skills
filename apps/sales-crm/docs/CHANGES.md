# AKcelerateHQ Sales CRM — Changelog

Running log of what changed and when. Newest first. Facts → [MEMORY.md](MEMORY.md); reasoning → [CONTEXT.md](CONTEXT.md).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Lead follow-up reminders** (every day at 08:00).
- **New for this trade:** **Tasks due and overdue** (every day at 09:00); **Weekly pipeline review** (every Monday at 09:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. A deal closing today was not marked "Due Today" and was sorted after an overdue one.

## 2026-11-15 — Interactive WhatsApp follow-up modal & directory table 1-click actions

- **Interactive Follow-up Modal:** Built interactive modal (`openWhatsappLeadModal`) supporting 4 intent modes:
  - `👋 Intro Call`: Warm greeting for new inbound leads offering a quick discovery call.
  - `📑 Proposal Review`: Value-anchored proposal follow-up prompting review and answering questions.
  - `🤝 Deal Closing`: Decision-stage push to finalize terms and secure agreement.
  - `⏰ General Follow-up`: Timely touchpoint to keep stalled opportunities moving.
- **Directory Table 1-Click Action:** Added dedicated `Actions` column with 1-click `💬 WhatsApp` buttons on every row in the deals table, allowing sales reps to initiate conversations immediately without opening the lead drawer.
- **Automated Activity Logging:** Opening WhatsApp via the modal automatically records a touchpoint entry in the `Activities` log.
- **Drawer Integration:** Upgraded drawer follow-up action to use the unified modal with live draft preview and clipboard copying.
- **Tests & Previews:** Rebuilt `localindex.html` (396 KB). **30/30 tests passing**.

## 2026-11-15 — 1-Click WhatsApp follow-ups, quick snooze & visual alert chips

- **1-Click WhatsApp Follow-ups (`followups.whatsapp`):** Pre-drafted WhatsApp chat link generator factoring lead stage, client contact name, and deal value.
- **Quick Snooze Controls:** Added `+1d`, `+3d`, and `+1w` quick snooze action buttons in the follow-ups drawer, allowing sales reps to postpone calls in one click.
- **Visual Alert Chips & Real-Time Badges:** Highlights overdue follow-ups in red, today's calls in amber, and upcoming calls in slate.
- **Test Coverage:** Added `tests/followups.test.mjs` verifying WhatsApp generation, snooze dates, and overdue filtering. **30/30 tests passing**.

## 2026-11-13 — Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 29/29 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Sales CRM'), so it reads as before.
- Its Notifications and WebApp sections became the shared versions (only a comment changed here).
- Tests: 29/29 pass, browser tests included. Not live-tested.

## 2026-11-07 — Security review fixes (pre-pilot)

Full review against docs/CODE.md: [SECURITY-REVIEW.md](SECURITY-REVIEW.md) (10 fixed; 7 open, one of them a decision for the owner).

- **Set-up functions guarded:**
  - `setupDatabase()`, `seedSampleData()` and `installTriggers()` now call `requireOwnerOrAdmin_()`: only the account the script runs as, or an admin. A web-app visitor could call them through `google.script.run`.
  - The first-admin bootstrap only happens for that owner.
  - Internals: `setupDatabase_()` and `seedSampleData_(ctx)`. The `demo.seed` route is now **admin**.
- **`leads.capture`:**
  - editors only (was `none`);
  - writes with the staff member's rights; notes signed by them;
  - every field is checked before the first write, under one lock (no half-saved inquiry).
- **Reminders** go only to active app users (viewer or above). A due lead whose owner is not one goes into the admins' alert, which names the owner. New summary field: `skippedOwnerNotStaff`.
- **`followups.summary`** adds `upcomingWeek` (the "Next 7 Days" card). The page reads `noFollowUp` (it read `untracked`, which was never sent).
- **`activities.add`** checks that the deal exists and is visible.
- **Demo data:** `.example` e-mail addresses, no phone numbers.
- **Page (`Index.html`):**
  - follow-up dates are sent as text, never as Date objects (Google rejects those calls);
  - every date is read in the business time zone (`dayOf`, `localDate`, `format.date`), so server-saved dates no longer show a day early, and saving the drawer no longer moves them;
  - the CSV export protects against formula injection;
  - honest wording on the inquiry form.
- **Kit-file edits** (WebApp and Triggers sections of `Code.gs`):
  - `pageBoot_` adds `timeZone`;
  - the menu item "Open app sidebar" was removed (no Sidebar file in this app);
  - `installTriggers()` is guarded, and `requireOwnerOrAdmin_` / `effectiveEmail_` were added.
- **Tests:**
  - `tests/lib/gas-mocks.mjs` gains an `effectiveUser` option;
  - 8 new tests and 3 changed; **29/29**;
  - the new and changed tests fail on the old code.
- **Repo tools:**
  - `tools/localindex/runtime.js` refuses a Date, function or DOM value in `google.script.run`, like production, and models the owner;
  - `tools/build-localindex.mjs` passes the owner;
  - all six previews rebuilt.

## 2026-11-07 — Dates use the user's own day, not the UTC day

- `localDate()` replaces `toISOString().slice(0, 10)` for the follow-up "due today / this week" checks, the default follow-up date (tomorrow) and the CSV file name. In India the UTC day is still yesterday until 05:30. The CSV export is now `sales_crm_deals_<date>.csv` (was `leadflow_deals_…`). Guarded by `npm run validate` (a page that takes a date from `toISOString()` now fails the apps check).

## 2026-11-06 — Renamed to AKcelerateHQ Sales CRM and moved to `apps/sales-crm/`

- **Name:** LeadFlow → **AKcelerateHQ Sales CRM**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `leadflow/` → `apps/sales-crm/` (moved with `git mv`, so the history follows). GitHub secret names now start with `SALES_CRM_` instead of `LEADFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.4.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- Test fix: `tests/followups.test.mjs` built "today" with `toISOString()` (the UTC date), so between 00:00 and 05:30 IST a "due today" lead counted as overdue and 2 tests failed. It now uses the project time zone; the product code was already correct.
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **21/21 pass.**

## v0.3.0 — 2026-10-20 — Follow-up health leading indicators & unassigned lead alerts

**Added**
- `Followups.gs`: `followups.summary` route (role `viewer`) returning leading indicators: `totalOpen`, `dueToday`, `overdue`, `noFollowUp`, `upcoming`, and `unassignedDue`. Supports `{ scope: 'all' }` for admins.
- `Followups.gs`: Alerting for unassigned due leads in `leadFollowupReminders()` — active admins receive in-app and email notifications when unassigned leads are due, preventing leads from falling into a blind spot. Stamped with `lastReminderOn` to prevent duplicate alerts on re-runs.
- `PagePipeline.html`: Follow-up health strip featuring interactive KPI filter cards (`Open Leads`, `Overdue Follow-ups`, `Due Today`, `No Follow-up Set`). Clicking a filter dynamically filters the deals board/table and toggles state. Deal cards visually highlight overdue, due today, and missing follow-up states.
- `tests/followups.test.mjs`: Tests for caller's open lead summary, admin portfolio summary, and admin notifications on unassigned due leads.
- `tests/pipeline.browser.test.mjs`: Headless Chrome tests for the follow-up health metrics calculation, overdue filter interaction, and filter resetting.

**Tests:** **13/13 pass** (12 local + 1 headless-browser). Broader live deployment (clasp) remains unverified.

## v0.2.2 — 2026-10-20 — Browser verification of the follow-up UI

**Added**
- `tests/lib/cdp.mjs` — the kit's headless Chrome/Edge (CDP) driver, copied in (no npm deps).
- `tests/pipeline.browser.test.mjs` — renders PagePipeline with UiKit + AppShell + boot, stubs `google.script.run` → `api()` in an in-memory VM, and drives the real DOM: creating a lead sends `owner` = the signed-in user (verifying the demo-data fix) and the `nextFollowUp` date; the deal drawer saves a new date via `records.update`; no script errors.

**Tests:** **10/10 pass** (9 local + 1 headless-browser). The browser test skips (not fails) where no Chrome/Edge is installed.

**Still unverified:** live deploy/triggers/email; broader UI interactions beyond the follow-up flow.

## v0.2.1 — 2026-10-20 — Idempotent reminders (hardening)

From a security/quality self-review against [../../../docs/CODE.md](../../../docs/CODE.md); the one finding was **A13 (idempotency)**.

**Added/Changed**
- `Deals.lastReminderOn` (date, readOnly) — stamped after a reminder is sent.
- `Followups.gs` `runReminders_` now skips leads already reminded today and stamps the ones it notifies, so a manual re-run or a double trigger-fire notifies nobody twice (mirrors the kit's "one reminder per day"). Returns `alreadyRemindedToday` in the summary.
- `tests/followups.test.mjs` — added the "second run same day re-notifies nobody" test.

**Tests:** **9/9 pass** (was 8/8). UI unchanged; browser/live still unverified.

## v0.2.0 — 2026-10-20 — Lead follow-up layer

Turned the generic CRM into a Lead & Follow-up Manager (the piece the `crm` blueprint flagged as `toBuild`).

**Added**
- `src/Followups.gs` — `FollowupsModule` with the `followups.due` route (a caller's leads due today/overdue, role- and owner-checked) and the global `leadFollowupReminders()` daily trigger (~08:00 project time) that notifies each owner of their due leads, grouped into one digest.
- `src/Schemas.gs` — `Deals.nextFollowUp` (date) and `Deals.lostReason` (string ≤200).
- `tests/followups.test.mjs` — 4 tests: per-owner reminder dedup + exclusion of closed/future/date-less leads; `followups.due` role/ownership/sort; unassigned-lead counting; trigger installation.
- `docs/` — PRD, PROBLEM-VS-SOLUTION, RULES, AGENTS, CONTEXT, MEMORY, CHANGES, CONTINUATION.

**Changed (surgical edits to otherwise-kit files, documented per RULES.md §3)**
- `src/Notifications.gs` — added the `followup` notification event (in-app + email default on).
- `src/Config.gs` — registered `FollowupsModule` in `kitModules_()`.
- `src/PagePipeline.html` — new-deal form gains a **Next follow-up** date field; deal drawer gains Next-follow-up + Lost-reason inputs and a save action; deal cards show the follow-up date; **new-deal owner now defaults to the signed-in user** instead of the demo `asha@example.com`.
- `tests/app.test.mjs` — added `src/Followups.gs` to the load-order file list.

**Tests:** `node --test "tests/*.test.mjs"` → **8/8 pass** (was 4/4).

**Not verified:** browser behaviour of the Pipeline UI edits; real deployment, trigger firing, email delivery, deployment access model (needs a Google account). See [CONTINUATION.md](CONTINUATION.md).

## v0.1.0 — 2026-10-19 — Generated from the kit

- Generated with `tools/create-app.mjs`, blueprint `crm`, pages Pipeline/Customers/Tasks/Notifications/Users/Settings/Logs (Calendar dropped), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, brand colour `#2563eb`, company `AKcelerateHQ`.
- 37 files: backend (Config, Utils, Branding, Validate, Auth, Log, Db, Api, Triggers, WebApp), modules (Accounts, Notifications, People, Settings), integration (Messaging), data (Schemas, AppRoutes), frontend (AppShell, UiKit, Sidebar, 7 Page*.html), tests, README, CLAUDE.md, app.json.
- Tests: 4/4 pass.
