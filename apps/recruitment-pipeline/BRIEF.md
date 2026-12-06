/gas:gas-app-blueprints

# AKcelerateHQ Recruitment Pipeline — project brief and build prompt

> Written by `create-app` on 2026-11-13 with this project (blueprint `crm`, Sales CRM). This is the brief for the app: read it before every change and keep it current.
> Sections 1–8 are the brief; "The plan" is what was generated — trust it over guesses. Where a part says _Not given_, propose it and ask me before building.
> Paths that start with `templates/`, `recipes/`, `skills/`, `mockups/` or `research/` are at the repository root (`../..`).

> Working mode: **guided** — after each step, show me what changed and wait for my go-ahead before the next one.

## 1. Goal

_Not given._ Start from the blueprint: Leads and customers, a drag-and-drop deal pipeline with activities, a task board and a booking calendar. Write version 1's goal in two sentences and confirm it with me.

From the plan:

- AKcelerateHQ Recruitment Pipeline — blueprint Sales CRM.
- Home page: Sales pipeline (`?page=Pipeline`).

## 2. Users and where it runs

_Not given._ Say who uses it (staff, clients, public), roughly how many, and whether on phones or desktops.

From the plan:

- Sign-in: Google accounts. Everyone who uses the app has one the app can see; roles come from the Users page.
- Web app: execute as `USER_DEPLOYING`, access `DOMAIN` (`src/appsscript.json`). Bound to a Google Sheet that holds the data.
- Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Each page has a minimum role (section 4).
- Pages for customers: Notifications — they see only rows that carry their email.
- Every page must work at 390 px wide (phones) and 1366 px, in light and dark themes.

## 3. Data

_Not given._ Name your main record types and their columns, and the size now and in a year; or ask the agent to adapt the tables below.

Tables `setupDatabase()` creates (one sheet each; definitions in `src/Schemas.gs`): `Customers`, `Deals`, `Activities`, `Tasks`, `Appointments`, `Attendance`. Internal tables the kit's modules manage (sheet names start with `_`; keep their columns): `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`, `Users`.

### Customers

Access: read viewer · write editor · delete admin. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `name` | string | required |
| `email` | email | unique |
| `phone` | phone | — |
| `city` | string | — |
| `status` | enum | one of: Lead, Active, Paused, Churned |
| `tags` | string | — |
| `notes` | text | — |
| `plan` | string | — |
| `source` | string | — |
| `whatsappOptIn` | boolean | — |
| `emailOptIn` | boolean | — |
| `createdAt` | datetime | set by the server on create |
| `updatedAt` | datetime | set by the server on update |
| `archivedAt` | datetime | read-only for pages |

### Deals

Access: read viewer · write editor · delete admin. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `title` | string | required |
| `customerId` | string | — |
| `customerName` | string | — |
| `stage` | enum | one of: New, Qualified, Proposal, Negotiation, Won, Lost |
| `value` | money | — |
| `probability` | integer | — |
| `owner` | email | — |
| `expectedClose` | date | — |
| `createdAt` | datetime | set by the server on create |
| `updatedAt` | datetime | set by the server on update |
| `archivedAt` | datetime | read-only for pages |

### Activities

Access: read viewer · write editor · delete admin. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `dealId` | string | required |
| `type` | enum | one of: Note, Call, Email, Meeting, Created |
| `note` | text | required |
| `by` | email | — |
| `at` | datetime | set by the server on create |

### Tasks

Access: read viewer · write editor · delete editor. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `title` | string | required |
| `status` | enum | one of: Backlog, To do, In progress, Review, Done |
| `priority` | enum | one of: Low, Medium, High, Urgent |
| `assignee` | email | — |
| `dueDate` | date | — |
| `labels` | string | — |
| `position` | number | — |
| `createdAt` | datetime | set by the server on create |
| `updatedAt` | datetime | set by the server on update |
| `archivedAt` | datetime | read-only for pages |

### Appointments

Access: read viewer · write editor · delete admin · customers see only rows where `customerEmail` is their email (read, write). Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `customerName` | string | required |
| `customerEmail` | email | required |
| `service` | enum | required; one of: Consultation, Follow-up, Group session, Assessment |
| `coach` | string | — |
| `start` | datetime | required |
| `end` | datetime | required |
| `status` | enum | one of: Booked, Confirmed, Completed, Cancelled, No-show |
| `calendarEventId` | string | read-only for pages; never sent to pages |
| `notes` | text | — |
| `createdAt` | datetime | set by the server on create |
| `updatedAt` | datetime | set by the server on update |

### Attendance

Access: read viewer · write admin · delete admin. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `email` | email | required |
| `name` | string | — |
| `date` | date | required |
| `inAt` | datetime | — |
| `outAt` | datetime | — |
| `createdAt` | datetime | set by the server on create |

## 4. Screens

| Page | Opens with | Who | What it does |
|---|---|---|---|
| Sales pipeline (home) | `?page=Pipeline` | viewers and up | Deals grouped by stage with totals, a weighted forecast and a conversion funnel. Stage changes and activity notes are single-row writes; metrics are computed from the same dataset. |
| Customers | `?page=Customers` | viewers and up | A server-paginated table over a Google Sheet with search, filters, sorting, inline edits, bulk actions and a validated create/edit form. |
| Tasks board | `?page=Tasks` | viewers and up | Status columns over the Tasks sheet. Moves are optimistic: the UI updates instantly and rolls back if tasks.move fails or detects a conflicting edit. |
| Calendar | `?page=Calendar` | viewers and up | Month view of appointments, a day agenda, and a booking flow that checks Google Calendar plus the Appointments sheet for clashes inside a lock before creating the event. |
| Notifications | `?page=Notifications` | customers (own rows) and up | An in-app notification inbox backed by a _Notifications sheet (one row per recipient), standard feedback components, and per-user delivery preferences. |
| Users & roles | `?page=Users` | admins only | Admin screen for the _Users table (email, role, active), a permission matrix generated from SCHEMAS access rules, and a simple attendance log with server timestamps. |
| Settings | `?page=Settings` | admins only | Admin settings with validation and an unsaved-changes guard. Branding (app name, company name, logo, colour, address, tax id, locale, currency) re-brands every page, invoice and email without code changes, with a live preview. Secrets (API tokens) can be set, replaced or tested but are never sent back to the browser. |
| Execution logs | `?page=Logs` | admins only | Reads the newest entries from the _Logs sheet with level/category/text filters and refreshes by polling while the tab is visible. |

### Sales pipeline

- Mockup (try it in the catalog): `mockups/crm/crm-pipeline.html` · component `sales-pipeline` · production page `templates/frontend/pages/PagePipeline.html`
- Server actions: `deals.activities`, `deals.logActivity`, `records.create`, `records.list`, `records.update`
- Production rule: Store stage probabilities in a settings table so sales managers can tune them
- Production rule: Keep an Activities table instead of appending notes to one cell (cells max 50,000 chars)
- Production rule: Owner-based row access (ownRows on owner) if reps must only see their deals
- Limit: A sheet-backed CRM fits small teams (thousands of deals). Beyond that, consider a dedicated CRM or AppSheet/Cloud SQL
- Limit: No email sync out of the box

### Customers

- Mockup (try it in the catalog): `mockups/tables/crud-data-table.html` · component `crud-data-table` · production page `templates/frontend/pages/PageCustomers.html`
- Server actions: `records.bulkDelete`, `records.bulkUpdate`, `records.create`, `records.delete`, `records.export`, `records.list`, `records.update`
- Production rule: Declare the table in SCHEMAS with access rules and searchable fields
- Production rule: Never trust client-side filtering for security — Db enforces access
- Production rule: Keep page size ≤ 100 for snappy calls
- Production rule: Use soft delete (archivedAt) so mistakes are recoverable
- Limit: Each call re-reads the sheet: fine to ~20–50k rows; beyond that pre-index or move to a database
- Limit: Concurrent human edits in the sheet are not locked by LockService
- Limit: Export via records.export is capped at 500 rows per call; larger exports should be a background job writing a CSV to Drive

### Tasks board

- Mockup (try it in the catalog): `mockups/kanban/kanban-board.html` · component `kanban-board` · production page `templates/frontend/pages/PageTasks.html`
- Server actions: `records.create`, `records.list`, `tasks.move`
- Production rule: Re-number positions occasionally (a scheduled job) when fractions get tiny
- Production rule: Refresh the board after focus returns to the tab (no push updates)
- Production rule: Restrict who can move cards via Schemas access rules
- Limit: No real-time sync between users; use polling (e.g. every 30–60 s while visible) if needed
- Limit: HTML5 drag-and-drop does not work on most touch devices; the menu/keyboard path does

### Calendar

- Mockup (try it in the catalog): `mockups/calendars/calendar-scheduler.html` · component `appointment-scheduler` · production page `templates/frontend/pages/PageCalendar.html`
- Server actions: `appointments.availability`, `appointments.book`, `appointments.range`
- Production rule: Build slots from wall-clock strings in the project time zone (DST-safe)
- Production rule: Re-check clashes inside Db.withLock_ right before createEvent
- Production rule: Create the calendar event first and delete it if the sheet write fails (no orphans)
- Production rule: Show times in the project zone and say so; convert only for display
- Limit: Calendar events created: 5,000/day consumer, 10,000/day Workspace
- Limit: CalendarApp reads one calendar at a time; for many staff calendars use the Advanced Calendar service Freebusy.query
- Limit: No real-time push: refresh after booking or poll

### Notifications

- Mockup (try it in the catalog): `mockups/navigation/notification-center.html` · component `notification-center` · production page `templates/frontend/pages/PageNotifications.html`
- Server actions: `notifications.list`, `notifications.markRead`, `notifications.prefs.get`, `notifications.prefs.save`
- Production rule: Filter by the server-side identity, never a client-sent email
- Production rule: Prune read notifications older than 90 days (dailyMaintenance)
- Production rule: Badge counts: return a count with any page load instead of polling often
- Limit: No push: the bell count updates on navigation or light polling
- Limit: Links are limited to #…, ?… and https:// so stored data can never become a javascript: URL

### Users & roles

- Mockup (try it in the catalog): `mockups/admin/user-management.html` · component `user-roles-permissions` · production page `templates/frontend/pages/PageUsers.html`
- Server actions: `accounts.setPassword`, `attendance.checkIn`, `attendance.today`, `permissions.matrix`, `users.list`, `users.save`
- Production rule: Roles are only as reliable as the identity: deploy as 'User accessing' or same-domain 'Execute as me'
- Production rule: Log every role change (who, when, from → to)
- Production rule: Share the spreadsheet itself with as few people as possible — sheet editors can bypass the app
- Limit: Anyone with edit access to the sheet can edit _Users directly; protect the range (Protection API) or keep users in a separate locked spreadsheet
- Limit: Session.getActiveUser() is blank for consumer-account visitors of 'Execute as me' apps

### Settings

- Mockup (try it in the catalog): `mockups/admin/settings-configuration.html` · component `admin-control-panel` · production page `templates/frontend/pages/PageSettings.html`
- Server actions: `settings.get`, `settings.removeLogo`, `settings.save`, `settings.setSecret`, `settings.testIntegration`, `settings.uploadLogo`
- Production rule: Allowlist setting keys and secret names server-side
- Production rule: Redact secrets in logs (Log.gs does this for keys like token/secret)
- Production rule: Changing the time zone means editing appsscript.json and redeploying — not a runtime setting
- Production rule: Rotate tokens: setSecret overwrites; consider storing a 'set at' timestamp
- Limit: Script Properties are visible to anyone who can edit the script project — they protect secrets from app users, not from project editors
- Limit: Property reads count toward the daily properties quota (50k consumer / 500k Workspace)

### Execution logs

- Mockup (try it in the catalog): `mockups/automation/execution-logs-monitor.html` · component `execution-logs-viewer` · production page `templates/frontend/pages/PageLogs.html`
- Server actions: `logs.recent`
- Production rule: Never log secrets or full payloads with personal data; Log.redact_ masks keys like token/secret/password
- Production rule: Keep LOG_MAX_ROWS modest (5,000); rely on Cloud Logging for long retention
- Production rule: Link each error to its requestId shown to users
- Limit: No push/streaming from Apps Script — polling only
- Limit: Each poll is an execution and counts toward simultaneous-execution limits
- Limit: The execution log in the editor is short-lived; Cloud Logging needs a standard Cloud project for full access

Still to build (the kit has no page for these yet):

- Email/WhatsApp follow-up reminders from deals (see templates/modules/Campaigns.gs for the sending pattern)
- Sales dashboard by stage and owner

## 5. Rules

_Not given._ List who may see, edit or approve what, required fields and formats, and business rules ("no double booking", "can't approve your own request").

From the plan:

- Already enforced by the kit: a role on every server route, table access and row rules in `src/Schemas.gs`, validation from the field types, writes under a lock, text starting with = + - @ stored as text (no formula injection).

## 6. Automations

_Not given._ List schedules (daily 9 am …), reactions (on form submit, on payment), messages and documents to send.

From the plan:

- Triggers installed by `installTriggers()`: `pruneNotifications`, `pruneSessions` — run it once from the account that should own them (they run as that account).
- Email goes through `Messaging.gs` with a daily quota guard (MailApp: 100 recipients a day on consumer accounts, 1,500 on Workspace).

## 7. Integrations

_Not given._ Name the outside services (WhatsApp Cloud API, Razorpay, Stripe, a CRM, an AI model) and which accounts already exist.

## 8. Constraints and done

_Not given._ Say what must be true to accept version 1 (for example "I can add a booking from my phone and the client gets an email").

From the plan:

- Branding: colour #0f766e, locale en-IN, currency INR, time zone Asia/Kolkata. Never write these into pages or emails: they come from Settings → Branding.
- No new paid services, no secrets in code, nothing sent to real people while testing.

## 9. Out of scope

_Not given._ Anything not asked for above is out of scope for version 1: ask before adding features, pages or services.

## 10. Look and feel

_Not given._ Use the kit's design system (`UiKit.html`: cards, tables, forms, charts), the brand colour from Settings → Branding, light and dark themes, phone and desktop layouts.

## The plan (worked out from the kit)

| | |
|---|---|
| Pages (navigation order) | Pipeline, Customers, Tasks, Calendar, Notifications, Users, Settings, Logs |
| Server modules | Accounts.gs, Notifications.gs, People.gs, Settings.gs |
| Integrations | Messaging.gs |
| Core backend | Config.gs, Utils.gs, Branding.gs, Validate.gs, Auth.gs, Log.gs, Db.gs, Api.gs, Triggers.gs, WebApp.gs |
| Added kit files | — |
| AppRoutes routes | `appointments.availability`, `appointments.book`, `appointments.range`, `deals.activities`, `deals.logActivity`, `sheet.selection`, `tasks.move` |
| Tables | Customers, Deals, Activities, Tasks, Appointments, Attendance, Notifications, NotificationPrefs, Credentials, Sessions, Users |
| OAuth scopes | `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`, `calendar` |
| Script Properties | required: none; optional: `AUTH_ALLOW_RESET`, `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `GRAPH_API_VERSION`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WABA_PHONE_ID`, `WABA_TOKEN` |
| Triggers | `pruneNotifications`, `pruneSessions` |
| Web app | execute as `USER_DEPLOYING`, access `DOMAIN`, bound to a spreadsheet |
| Server actions the pages call | 31 (each has a route; `node --test` in the new project checks they load) |

## Build it, step by step

Commands run in this project folder; kit tools are called by their path in the kit. After each step, report and wait for my go-ahead; always stop before a step that changes Google (deploy, triggers, sharing) and tell me what you are about to do.

1. Done: `create-app` generated this project on 2026-11-13 (`app.json` records the choices). Review `src/appsscript.json`: every scope must be explainable to the users.
2. Run the generated tests (no Google account needed).

   ```bash
   node --test "tests/*.test.mjs"
   ```
3. Brand and people: check `src/Config.gs` (APP block), Settings → Branding, the Users page. Skills: `gas-app-branding`, `gas-user-accounts`.
4. Data: adapt `src/Schemas.gs` to section 3 (types, required, unique, access, ownRows). Keep the kit tables. Skill: `gas-sheets-database`.
5. Screens: adapt the pages to sections 4–5, then build "Still to build" one screen at a time from the catalog (mockup → route → page). Every `gasRun` action needs a route in `src/AppRoutes.gs` or a module; loading, empty, error and success states at 390 px. Skill: `gas-ui-ux-builder`.
6. Automations and integrations from sections 6–7: jobs bounded and idempotent, triggers installed once, webhooks keyed and buffered. Skills: `gas-automation-engine`.
7. Security review with the checklist of `gas-auth-security`: roles per route, row rules, secrets, scopes, injection. No critical finding left open.
8. Tests: add a test for each new route (happy path, FORBIDDEN for a lower role, VALIDATION for bad input) and run them all. Skill: `gas-testing-debugging`.

   ```bash
   node --test "tests/*.test.mjs"
   ```
9. Rehearse the deployment locally: pages as /exec and /dev, each role, webhooks through the redirect, triggers. Report results as "emulated". Skill: `gas-deployment-emulator`.

   ```bash
   node "../../tools/gas-local.mjs" serve --project .
   # dashboard: http://127.0.0.1:8484/__gas/
   ```
10. Deploy (ask me first): follow the README — clasp push, run setupDatabase, installTriggers, Deploy → Web app; later releases are a new version on the same deployment. Then check it from outside and share the /exec URL (never /dev). Skills: `gas-deployment-maintenance`, `gas-web-app-access` (who has access; "Sorry, unable to open the file").

    ```bash
    node "../../tools/live-check.mjs" --url <your /exec URL>
    ```

Good follow-up prompts for this kind of app:

- "Change the pipeline stages to: … and add a "lost reason" field to Deals."
- "Add a dashboard of deal value by stage and by owner for the last 90 days."

## Skills, in order

`gas-app-blueprints` → `gas-app-branding` → `gas-user-accounts` → `gas-ui-ux-builder` → `gas-sheets-database` → `gas-automation-engine` → `gas-auth-security` → `gas-testing-debugging` → `gas-deployment-emulator` → `gas-deployment-maintenance`

## How to work

1. Inspect before editing: `src/appsscript.json`, every `.gs` and `.html` file, `app.json`. Reuse what exists; keep working behaviour; smallest change that works.
2. Before writing code, give me a short plan for the step: screens and states, server routes and roles, sheet columns, triggers, scopes, Script Properties, and anything Apps Script can't do well here (with the alternative).
3. Server actions are routes `{ role, handler }` in `APP_ROUTES` (`src/AppRoutes.gs`) or a module — never new public functions; no top-level code that reads another file's globals.
4. Validate on the server; writes inside `Db.withLock_`; throw `AppError` with the kit's codes; return ISO date strings, never `Date` objects.
5. Pages: build the DOM with `UI.h`, text with `textContent` (no `innerHTML` with data); every call through `gasRun` with loading, empty, error and success states; buttons disabled while busy.
6. Secrets only in Script Properties (`getSecret_`); list every new Script Property and OAuth scope in the README.
7. Say which tests you ran and what you could not test. Never report something as working on Google that only ran on the fakes or the emulator.
8. Finish each step with: files changed, Script Properties to set, triggers to install and from which account, deployment steps, rollback, open questions.
Ask before anything that sends messages, changes sharing, deletes data or needs broad Google permissions.

## Done when

- [ ] The generated tests and every new test pass (`node --test "tests/*.test.mjs"`).
- [ ] Each page in section 4 works for its role, and is refused to lower roles, in the local rehearsal.
- [ ] Pages checked at 390 px and 1366 px, light and dark: no horizontal scroll, no console errors.
- [ ] No company name, currency, colour or secret written into code, pages or emails.
- [ ] README lists Script Properties, triggers and their owner account, the deployment id and the rollback version.
- [ ] Web app opens without "Sorry, unable to open the file" when multiple accounts are logged in: deployed as "Execute as: Me" with "Who has access: Anyone" (or domain), clean /exec URL shared (no /u/N/), and setupDatabase() or syncAppIds() run once.
- [ ] After the real deploy: `live-check` passes and a person with each role has tried the main flow.

## Limits and checks on a real account

- Each execution stops after 6 minutes; simultaneous executions are limited (30 per user).
- Google Sheets as the database: each request reads the whole table — comfortable to tens of thousands of rows (kit heuristic, not a Google limit); archive or move hot tables beyond that.
- No push to the browser (no websockets): pages refresh or poll gently while visible.
- Each page's own limits are listed under it in section 4.
- Details and when to move a piece out of Apps Script: kit `research/limitations.md`.

Not verified by the kit (check on your account, kit recipe 35, and record the result):

- Deployments, `/exec` and `/dev`, execute-as and access, and what `Session.getActiveUser()` returns for each kind of visitor.
- Triggers firing on Google, trigger ownership and daily runtime quotas.

## Answers

The choices behind this file. Load it (this .md or the JSON) in the app maker to change them, or save the JSON as an answers file for `create-app --answers`.

```json
{
  "format": "gas-app-maker/1",
  "blueprint": "crm",
  "name": "AKcelerateHQ Recruitment Pipeline",
  "locale": "en-IN",
  "currency": "INR",
  "timeZone": "Asia/Kolkata",
  "auth": "google",
  "home": "Pipeline",
  "agent": "claude-plugin",
  "detail": "full",
  "pages": [
    "Pipeline",
    "Customers",
    "Tasks",
    "Calendar",
    "Notifications",
    "Users",
    "Settings",
    "Logs"
  ]
}
```
