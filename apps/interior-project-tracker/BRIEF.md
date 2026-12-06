/gas:gas-app-blueprints

# AKcelerateHQ Interior Project & Payment Tracker — project brief and build prompt

> Written by `create-app` on 2026-11-13 with this project (blueprint `services`, Service business (bookings, payments, clients)). This is the brief for the app: read it before every change and keep it current.
> Sections 1–8 are the brief; "The plan" is what was generated — trust it over guesses. Where a part says _Not given_, propose it and ask me before building.
> Paths that start with `templates/`, `recipes/`, `skills/`, `mockups/` or `research/` are at the repository root (`../..`).

> Working mode: **guided** — after each step, show me what changed and wait for my go-ahead before the next one.

## 1. Goal

_Not given._ Start from the blueprint: Clients, appointments, installment payments with reminders, campaigns, analytics and reports, public registration and a client portal. Write version 1's goal in two sentences and confirm it with me.

From the plan:

- AKcelerateHQ Interior Project & Payment Tracker — blueprint Service business (bookings, payments, clients).
- Home page: Dashboard (`?page=Dashboard`).

## 2. Users and where it runs

_Not given._ Say who uses it (staff, clients, public), roughly how many, and whether on phones or desktops.

From the plan:

- Sign-in: Google accounts or app accounts (login ID + password, `templates/modules/Accounts.gs`) for people without one; roles come from the Users page.
- Web app: execute as `USER_DEPLOYING`, access `ANYONE_ANONYMOUS` (`src/appsscript.json`). Bound to a Google Sheet that holds the data.
- Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Each page has a minimum role (section 4).
- Public pages (no sign-in): Register.
- Pages for customers: Portal, Notifications — they see only rows that carry their email.
- Every page must work at 390 px wide (phones) and 1366 px, in light and dark themes.

## 3. Data

_Not given._ Name your main record types and their columns, and the size now and in a year; or ask the agent to adapt the tables below.

Rename hint from the blueprint: `Customers` → Clients, Members or Patients.

Tables `setupDatabase()` creates (one sheet each; definitions in `src/Schemas.gs`): `Customers`, `Registrations`, `Appointments`, `Payments`, `Attendance`. Internal tables the kit's modules manage (sheet names start with `_`; keep their columns): `ReportSchedules`, `Campaigns`, `CampaignSends`, `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`, `Users`.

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

### Registrations

Access: read editor · write admin · delete admin. Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `reference` | string | read-only for pages |
| `fullName` | string | required |
| `email` | email | required; unique |
| `phone` | phone | required |
| `dob` | date | required |
| `city` | string | — |
| `guardianName` | string | — |
| `guardianPhone` | phone | — |
| `program` | enum | required; one of: Individual coaching, Group sessions, Corporate wellness |
| `company` | string | — |
| `teamSize` | integer | — |
| `goals` | string | — |
| `notes` | text | — |
| `startDate` | date | required |
| `slot` | string | — |
| `mode` | enum | one of: Online, In person |
| `members` | json | — |
| `createdAt` | datetime | set by the server on create |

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

### Payments

Access: read viewer · write editor · delete admin · customers see only rows where `customerEmail` is their email (read). Key: `id`.

| Field | Type | Rules |
|---|---|---|
| `id` | id | — |
| `invoiceNo` | string | — |
| `customerId` | string | — |
| `customerName` | string | required |
| `customerEmail` | email | — |
| `plan` | string | — |
| `installmentNo` | integer | — |
| `amount` | money | required |
| `currency` | string | — |
| `dueDate` | date | required |
| `status` | enum | one of: Due, Paid, Overdue, Failed, Refunded, Waived |
| `paidAt` | datetime | — |
| `method` | string | — |
| `reference` | string | — |
| `recordedBy` | email | read-only for pages |
| `lastRemindedAt` | datetime | read-only for pages |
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
| Dashboard (home) | `?page=Dashboard` | viewers and up | Headline numbers with period comparison, a goal meter, a trend chart and an activity feed. All numbers come from ONE server call so they always agree. |
| Customers | `?page=Customers` | viewers and up | A server-paginated table over a Google Sheet with search, filters, sorting, inline edits, bulk actions and a validated create/edit form. |
| Calendar | `?page=Calendar` | viewers and up | Month view of appointments, a day agenda, and a booking flow that checks Google Calendar plus the Appointments sheet for clashes inside a lock before creating the event. |
| Payments | `?page=Payments` | viewers and up | An installment ledger with overdue detection, manual payment recording, reminders over WhatsApp/email, printable receipts and bulk reminders as a background job. |
| Campaigns | `?page=Campaigns` | editors and up | Build an audience from sheet filters, map WhatsApp template variables to columns, preview, then launch a checkpointed background job that sends in throttled batches with email fallback and records delivery statuses from the webhook. |
| Analytics | `?page=Analytics` | viewers and up | A filter row scopes every chart; one server call returns all aggregates for the slice so numbers always agree. Columns drill down into the underlying records. |
| Report builder | `?page=Reports` | viewers and up | Users pick dataset, filters, grouping, metric and chart; the server aggregates with one read and returns a small result for charting, CSV and printing. Reports can be scheduled to email weekly. |
| Registration | `?page=Register` | anyone (public) | A public registration wizard: per-step validation, conditional sections, a repeatable group, a searchable select, draft autosave, a review screen and server-side validation as the final authority. |
| Customer portal | `?page=Portal` | customers (own rows) and up | An external-facing web app where each customer sees only their own sessions and invoices, can cancel within policy, pay via a payment link and update their profile. |
| Automations | `?page=Automations` | admins only | Admin view of triggers and background jobs: start a job, watch progress by polling, cancel it, see history and quota headroom. |
| Notifications | `?page=Notifications` | customers (own rows) and up | An in-app notification inbox backed by a _Notifications sheet (one row per recipient), standard feedback components, and per-user delivery preferences. |
| Users & roles | `?page=Users` | admins only | Admin screen for the _Users table (email, role, active), a permission matrix generated from SCHEMAS access rules, and a simple attendance log with server timestamps. |
| Settings | `?page=Settings` | admins only | Admin settings with validation and an unsaved-changes guard. Branding (app name, company name, logo, colour, address, tax id, locale, currency) re-brands every page, invoice and email without code changes, with a live preview. Secrets (API tokens) can be set, replaced or tested but are never sent back to the browser. |
| Execution logs | `?page=Logs` | admins only | Reads the newest entries from the _Logs sheet with level/category/text filters and refreshes by polling while the tab is visible. |

### Dashboard

- Mockup (try it in the catalog): `mockups/dashboards/dashboard-kpi.html` · component `kpi-cards` · production page `templates/frontend/pages/PageDashboard.html`
- Server actions: `dashboard.kpis`
- Production rule: Compute aggregates server-side with Db.all() (never paginate aggregates)
- Production rule: Return ISO date strings, not Date objects
- Production rule: Cache with CacheService keyed by range (≤100 KB per key)
- Production rule: Show 'last updated' and a manual refresh instead of auto-polling
- Limit: A sheet with 50k+ rows makes each call slow; pre-aggregate on a schedule into a summary sheet
- Limit: google.script.run calls are asynchronous and can complete out of order — ignore stale responses (see requestSeq)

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

### Payments

- Mockup (try it in the catalog): `mockups/business/payment-tracker.html` · component `payment-installment-tracker` · production page `templates/frontend/pages/PagePayments.html`
- Server actions: `jobs.get`, `jobs.start`, `payments.record`, `payments.remind`, `payments.summary`, `records.list`
- Production rule: Mark Paid ONLY from verified sources: staff entry with audit log, or webhook + Razorpay API check
- Production rule: Store amounts as numbers with 2 decimals; send gateways paise
- Production rule: Make reminder sends idempotent: record lastRemindedAt per row in the same step
- Production rule: Respect WhatsApp template rules outside the 24-hour window
- Limit: MailApp: 100 recipients/day consumer, 1,500 Workspace
- Limit: UrlFetch: 20,000/day consumer, 100,000 Workspace
- Limit: Trigger runtime: 90 min/day consumer, 6 h/day Workspace — large reminder runs must be chunked

### Campaigns

- Mockup (try it in the catalog): `mockups/automation/campaign-manager.html` · component `campaign-messaging` · production page `templates/frontend/pages/PageCampaigns.html`
- Server actions: `campaigns.audienceCount`, `campaigns.cities`, `campaigns.launch`, `campaigns.quota`, `campaigns.stats`, `campaigns.templates`
- Production rule: Respect consent: only message contacts who opted in; honour opt-out replies (STOP) from the webhook
- Production rule: Template name and language must match the approved template exactly
- Production rule: Outside the 24-hour window only templates are allowed
- Production rule: Make sends idempotent: store (campaignId, contactId) before/after each send so retries never double-send
- Production rule: Pre-check quotas: MailApp.getRemainingDailyQuota(), WhatsApp messaging tier
- Limit: Accepted ≠ delivered: delivery/read arrive later via webhook (if Meta can reach your endpoint)
- Limit: UrlFetch 20k/day consumer, 100k Workspace; trigger runtime 90 min/6 h per day
- Limit: Very large audiences (tens of thousands) are better sent from a dedicated messaging platform or a backend worker

### Analytics

- Mockup (try it in the catalog): `mockups/dashboards/dashboard-analytics.html` · component `date-range-filter-dashboard` · production page `templates/frontend/pages/PageAnalytics.html`
- Server actions: `analytics.drill`, `analytics.summary`
- Production rule: Aggregate server-side; return dozens of points, not thousands of rows
- Production rule: Cap scatter plots at a sample (e.g. 300 points) and say so
- Production rule: Pre-aggregate nightly with a trigger if Db.all takes > 5 s
- Limit: google.script.run responses are fine for KBs; avoid sending MBs
- Limit: No live streaming; use a refresh button or slow polling

### Report builder

- Mockup (try it in the catalog): `mockups/reports/report-builder.html` · component `report-builder` · production page `templates/frontend/pages/PageReports.html`
- Server actions: `reports.run`, `reports.schedule`
- Production rule: Allowlist datasets, group-by fields and metrics on the server (never build formulas from raw client strings)
- Production rule: Aggregate on the server; never ship 50k rows to the browser
- Production rule: Escape every value placed in email HTML
- Limit: One trigger per schedule hits the 20-trigger cap quickly — use a single dispatcher
- Limit: Very large datasets: pre-aggregate nightly into a summary sheet, or use BigQuery

### Registration

- Mockup (try it in the catalog): `mockups/forms/multi-step-form.html` · component `multi-step-wizard` · production page `templates/frontend/pages/PageRegister.html`
- Server actions: `registrations.submit`
- Production rule: Public web apps run as you: anyone can call ANY public server function — keep helpers private_ and validate every field
- Production rule: Add throttling (CacheService counter per email) and a honeypot; there is no built-in CAPTCHA
- Production rule: Do not collect sensitive health data unless you have consent and a lawful basis; restrict the sheet's sharing
- Production rule: Send the confirmation from a Workspace account (1,500 recipients/day) if volume is high
- Limit: Anonymous visitors have no identity (Session.getActiveUser() is blank)
- Limit: Each submit is a separate execution: 30 simultaneous executions per user (the owner) for 'Execute as me'
- Limit: Large file attachments: see the file upload pattern

### Customer portal

- Mockup (try it in the catalog): `mockups/portals/customer-portal.html` · component `customer-portal` · production page `templates/frontend/pages/PagePortal.html`
- Server actions: `appointments.cancel`, `payments.link`, `portal.overview`, `portal.payments`, `portal.saveProfile`, `portal.sessions`
- Production rule: Decide the identity model FIRST (see skills/gas-auth-security)
- Production rule: Never accept an email from the client as identity — use Session on the server
- Production rule: Rate-limit actions like cancel/pay-link per user (CacheService)
- Production rule: Show prices from the server, never compute totals in the browser
- Limit: 'User accessing' web apps show Google's authorization screen to each customer the first time
- Limit: Google may limit how quickly new users can authorize a user-executed web app
- Limit: Payments must be verified server-side (webhook + API fetch), never from the browser redirect alone

### Automations

- Mockup (try it in the catalog): `mockups/automation/automation-control-center.html` · component `background-job-progress` · production page `templates/frontend/pages/PageAutomations.html`
- Server actions: `jobs.cancel`, `jobs.get`, `jobs.list`, `jobs.start`, `ops.jobTypes`, `ops.quota`, `triggers.install`, `triggers.list`
- Production rule: Install triggers from ONE service account; other editors cannot see or delete them
- Production rule: Give every job an idempotent step function and a maxAttempts
- Production rule: Alert on failures: the trigger owner gets Google's failure emails; also log to _Logs
- Limit: Trigger total runtime: 90 min/day (consumer), 6 h/day (Workspace)
- Limit: Each poll is an execution; poll gently and only while the page is visible
- Limit: There is no API to read trigger runtime or URL Fetch usage; the kit measures only its own trigger handlers and shows the rest as 'Not measured'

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

## 5. Rules

_Not given._ List who may see, edit or approve what, required fields and formats, and business rules ("no double booking", "can't approve your own request").

From the plan:

- Already enforced by the kit: a role on every server route, table access and row rules in `src/Schemas.gs`, validation from the field types, writes under a lock, text starting with = + - @ stored as text (no formula injection).

## 6. Automations

_Not given._ List schedules (daily 9 am …), reactions (on form submit, on payment), messages and documents to send.

From the plan:

- Triggers installed by `installTriggers()`: `markOverduePayments`, `pruneNotifications`, `pruneSessions`, `runScheduledReports` — run it once from the account that should own them (they run as that account).
- Long work runs as checkpointed background jobs (`Jobs.gs`, 6-minute limit per run).
- Email goes through `Messaging.gs` with a daily quota guard (MailApp: 100 recipients a day on consumer accounts, 1,500 on Workspace).

## 7. Integrations

_Not given._ Name the outside services (WhatsApp Cloud API, Razorpay, Stripe, a CRM, an AI model) and which accounts already exist.

From the plan:

- Included: `Razorpay.gs`, `WhatsApp.gs`.
- Inbound webhooks (`Webhook.gs`): a secret key in the URL, buffered in `_Inbox`, de-duplicated; money events are re-checked with the provider's API. Apps Script cannot read request headers, so header signatures cannot be verified.
- Secrets and settings these features read (Script Properties): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WABA_PHONE_ID`, `WABA_TOKEN`.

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
| Pages (navigation order) | Dashboard, Customers, Calendar, Payments, Campaigns, Analytics, Reports, Register, Portal, Automations, Notifications, Users, Settings, Logs |
| Server modules | Accounts.gs, Analytics.gs, Campaigns.gs, Notifications.gs, Ops.gs, Payments.gs, People.gs, Portal.gs, Settings.gs |
| Integrations | Messaging.gs, Razorpay.gs, WhatsApp.gs |
| Core backend | Config.gs, Utils.gs, Branding.gs, Validate.gs, Auth.gs, Log.gs, Db.gs, Http.gs, Api.gs, Jobs.gs, Triggers.gs, Webhook.gs, WebApp.gs |
| Added kit files | — |
| AppRoutes routes | `appointments.availability`, `appointments.book`, `appointments.range`, `dashboard.kpis`, `registrations.submit`, `sheet.selection` |
| Tables | Customers, Registrations, Appointments, Payments, Attendance, ReportSchedules, Campaigns, CampaignSends, Notifications, NotificationPrefs, Credentials, Sessions, Users |
| OAuth scopes | `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.external_request`, `script.send_mail`, `userinfo.email`, `calendar` |
| Script Properties | required: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WABA_PHONE_ID`, `WABA_TOKEN`; optional: `ACCOUNT_TYPE`, `AUTH_ALLOW_RESET`, `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `GRAPH_API_VERSION`, `WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_DAILY_LIMIT` |
| Triggers | `markOverduePayments`, `pruneNotifications`, `pruneSessions`, `runScheduledReports` |
| Web app | execute as `USER_DEPLOYING`, access `ANYONE_ANONYMOUS`, bound to a spreadsheet |
| Server actions the pages call | 57 (each has a route; `node --test` in the new project checks they load) |

## Build it, step by step

Commands run in this project folder; kit tools are called by their path in the kit. After each step, report and wait for my go-ahead; always stop before a step that changes Google (deploy, triggers, sharing) and tell me what you are about to do.

1. Done: `create-app` generated this project on 2026-11-13 (`app.json` records the choices). Review `src/appsscript.json`: every scope must be explainable to the users.
2. Run the generated tests (no Google account needed).

   ```bash
   node --test "tests/*.test.mjs"
   ```
3. Brand and people: check `src/Config.gs` (APP block), Settings → Branding, the Users page, and app accounts as in kit recipe 31 (give yourself an app password before switching sign-in). Skills: `gas-app-branding`, `gas-user-accounts`.
4. Data: adapt `src/Schemas.gs` to section 3 (types, required, unique, access, ownRows). Keep the kit tables. Skill: `gas-sheets-database`.
5. Screens: adapt the pages to sections 4–5, then build "Still to build" one screen at a time from the catalog (mockup → route → page). Every `gasRun` action needs a route in `src/AppRoutes.gs` or a module; loading, empty, error and success states at 390 px. Skill: `gas-ui-ux-builder`.
6. Automations and integrations from sections 6–7: jobs bounded and idempotent, triggers installed once, webhooks keyed and buffered. Skills: `gas-automation-engine`, `gas-api-integrations`.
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
    node "../../tools/live-check.mjs" --url <your /exec URL> --page Register
    ```

Good follow-up prompts for this kind of app:

- "Set our plans and prices: … and use them in Payments and the registration form."
- "Give our clients portal accounts (app passwords) and send them a welcome email."

## Skills, in order

`gas-app-blueprints` → `gas-app-branding` → `gas-user-accounts` → `gas-ui-ux-builder` → `gas-sheets-database` → `gas-automation-engine` → `gas-api-integrations` → `gas-dashboard-builder` → `gas-auth-security` → `gas-testing-debugging` → `gas-deployment-emulator` → `gas-deployment-maintenance`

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
- App accounts: hashing time (`measurePasswordHashing`), how the browser isolates the session token, `google.script.run` for anonymous visitors.
- How each webhook provider handles the web app's redirect (test with a test key).

## Answers

The choices behind this file. Load it (this .md or the JSON) in the app maker to change them, or save the JSON as an answers file for `create-app --answers`.

```json
{
  "format": "gas-app-maker/1",
  "blueprint": "services",
  "name": "AKcelerateHQ Interior Project & Payment Tracker",
  "locale": "en-IN",
  "currency": "INR",
  "timeZone": "Asia/Kolkata",
  "auth": "both",
  "home": "Dashboard",
  "agent": "claude-plugin",
  "detail": "full",
  "pages": [
    "Dashboard",
    "Customers",
    "Calendar",
    "Payments",
    "Campaigns",
    "Analytics",
    "Reports",
    "Register",
    "Portal",
    "Automations",
    "Notifications",
    "Users",
    "Settings",
    "Logs"
  ]
}
```
