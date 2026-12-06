# AKcelerateHQ Marketing Planner — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md). **Prototype — not for sale.**

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **New for this trade:** **Posts going out this week** (every Monday at 09:00); **Posts due soon, not approved** (every day at 10:00); **Tasks due and overdue** (every day at 09:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. Pipeline dates were a day early.

## 2026-11-15 — Domain elevation: 1-click WhatsApp workflows for deliverables, review requests, & campaign briefs

- **`content.whatsapp`**: Added route supporting:
  - `brief`: Formats actionable deliverable brief for freelance copywriters, creators, and editors (title, channel, deadline date, tag, deliverable format, and brief instructions) with pre-filled WhatsApp link (`https://wa.me/...`).
  - `review`: Formats draft review/approval request for marketing managers, founders, or clients (title, channel, scheduled date, draft status, asset URL preview link, and feedback instructions).
  - `campaign`: Formats campaign executive brief (name, channel, status, budget vs spent formatted in Indian Currency `₹`, target audience, date range, and notes).
  - Auto-normalizes 10-digit Indian mobile numbers with country prefix (`91`).
- **UI Integration (`Index.html`)**:
  - Content Pipeline table: added 1-click `💬 WhatsApp` button to every content item row with interactive modal for switching between `📋 Deliverable Brief` and `👀 Review Request`, with live message preview, copy to clipboard, and direct WhatsApp launch.
  - Campaigns table: added 1-click `💬 WhatsApp` button to every campaign row with modal for sending executive campaign briefs to founders and marketing leads.
- **Tests**: Added comprehensive unit test in `tests/content.test.mjs` verifying all 3 WhatsApp modes and validation errors. 18/18 tests pass. Rebuilt `localindex.html`.

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 17/17 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Marketing'), so it reads as before.
- **Removed "Open app sidebar"** from the spreadsheet menu. It opened `Sidebar.html`, which this app does not have, so it could only fail.
- The page data now includes the business time zone (`timeZone`), as in every kit app. This app's page does not use it yet.
- Notifications: Sales CRM's `followup` event is now in the shared list of notification types. This app never sends it, and no page shows the list.
- Tests: 17/17 pass, browser tests included. Not live-tested.

## 2026-11-07 — Set-up functions refuse web-app visitors (security fix)

- **The problem:** `setupDatabase()`, `seedSampleData()` and `installTriggers()` could be run by any visitor of the web app. Every global without a trailing `_` can be called through `google.script.run`, and in an "execute as me" web app it runs as the owner. On a fresh install, a visitor became the first admin; `seedSampleData(ctx)` also accepted a forged `{ role: 'admin' }`.
- **The fix:**
  - The three now require the account the script runs as, or an admin (`requireOwnerOrAdmin_`). The first-admin step only happens for that owner.
  - `seedSampleData()` takes no arguments. The `demo.seed` route uses `seedSampleData_(ctx)` and is now **admin** only.
- **Kit-file edits** (Triggers and Schemas sections of `Code.gs`):
  - added: `requireOwnerOrAdmin_`, `effectiveEmail_`, `setupDatabase_`, `seedSampleData_`;
  - changed: `installTriggers` is guarded.
  - `tests/lib/gas-mocks.mjs` gains an `effectiveUser` option.
- New test in `tests/app.test.mjs`: "web-app visitors cannot run the set-up functions…".
- On the old code, a visitor who called `setupDatabase()` came out as admin (checked).
- **17/17** tests pass. `localindex.html` rebuilt; the preview now also refuses Date arguments in calls, like Google does.
- Found in the [Sales CRM security review](../../sales-crm/docs/SECURITY-REVIEW.md) (item C).

## 2026-11-06 — Renamed to AKcelerateHQ Marketing Planner and moved to `apps/marketing-planner/`

- **Name:** ReachFlow → **AKcelerateHQ Marketing Planner**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `reachflow/` → `apps/marketing-planner/` (moved with `git mv`, so the history follows). GitHub secret names now start with `MARKETING_PLANNER_` instead of `REACHFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.2.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- **Bug fix (production):** the Content Pipeline screen crashed with "items.forEach is not a function". `content.list` returns `{ rows, total }`, but the page expected an array. It now handles both shapes, like the Campaigns screen already did. Found by the local preview; the old silent stub (`resolve({ ok: true, data: [] })`) had hidden it and is gone.
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **16/16 pass.**

## v0.1.0 — 2026-10-20 — Scaffold + content core (prototype)

- Generated with `tools/create-app.mjs`, blueprint `crm`, pages overridden to `Tasks, Customers, Notifications, Users, Settings, Logs` (home Tasks), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, company AKcelerateHQ. Messaging-only.
- `src/Content.gs` (`ContentModule`, registered in `kitModules_()`): `content.list` (by status), `content.setStatus` (Idea/Draft/Approved/Published, validated), `leads.bySource` (tally over `Customers.source`). `ContentItems` table.
- `tests/content.test.mjs` — pipeline + list-by-status, unknown-status rejection, source rollup.
- Tests: **7/7** (4 smoke + 3 content).
- Docs: CONTINUATION, CONTEXT, CHANGES. PRD = the spec at `../../docs/specs/06-marketing-campaign.md`. **Kept a prototype by design.**
