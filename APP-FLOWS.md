# Apps and build flows

What you can build with this kit, and the steps for each — on the **frontend** (the screens people use), in **code** (what runs on Google's servers) and with **skills** (what your AI agent loads to do the work). Pick an app type in section 1, follow the universal flow in section 2, then the card for your app in section 4.

Every page, module, table and permission named below comes from the kit itself (`node tools/create-app.mjs --blueprint <id> --dry-run` prints the same lists). Related guides: [PROMPT-GUIDE.md](PROMPT-GUIDE.md) (how to brief the agent), [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md) (folders), [AGENT-SETUP.md](AGENT-SETUP.md) (skills in your agent), [research/limitations.md](research/limitations.md) (what Apps Script can't do).

---

## 0. The three layers

```
 FRONTEND — what people see            CODE — what runs on Google             SKILLS — what the agent uses
 ─────────────────────────             ──────────────────────────             ─────────────────────────────
 visual catalog → mockup               Schemas.gs tables                      google-apps-script (router)
 → Page<Name>.html (generated)         → route { role, handler } in a module  → one gas-* skill per job
 + AppShell.html (nav, sign-in)        → Db (locks, row access) / Jobs        → templates, recipes, tests
 + UiKit.html (gasRun, charts, brand)  → integrations (email, WhatsApp, …)
```

How one click travels through them:

```
Page*.html ── gasRun('payments.remind', {id}) ──► google.script.run.api(action, payload, token)
                                                       │
                                     Api.gs: who is calling (Auth.context) → role check → route
                                                       │
                    ┌──────────────────────────────────┼──────────────────────────────────┐
                    ▼                                  ▼                                  ▼
          Db.withLock_ → Sheets             Jobs.enqueue → _Jobs → runJobs        Messaging / WhatsApp /
          (Schemas, ownRows)                (long work, checkpoints)              Razorpay / AiClient …
                    │
                    └─► { ok: true, data } or { ok: false, error: { code, message, requestId } } ─► page states
```

The mockups call the same action names through a mock server, so a screen's page logic moves to production unchanged.

---

## 1. Choose the app type

| What you need | App type | Where it runs | Start with |
|---|---|---|---|
| A tool that works on the rows of one spreadsheet | **Sheets tool** | Custom menu + sidebar or dialog | `gas-project-scaffolding` |
| A browser app for your staff | **Business web app** | Web app (execute as you, your domain) | A blueprint: `crm`, `inventory`, `approvals`, `helpdesk`, `hr`, `events`, `services`, `membership`, `starter` |
| Member registrations, renewals, dues and directory | **Membership management** | Web app + optional member portal | Blueprint `membership` |
| Customers sign in to see their own data | **Client portal** | Web app + app accounts (login ID and password) | Blueprint `portal` or `services` |
| A public sign-up or enquiry form | **Public form** | Web app (anyone) or your website | `Register` page, recipe 27 |
| Things should happen by themselves | **Automation** | Triggers + background jobs, no UI or the Automations page | `gas-automation-engine` |
| Another system sends you events | **Webhook receiver / integration hub** | Web app `doPost` + `_Inbox` queue | `gas-api-integrations` |
| Documents, PDFs or emails generated from data | **Document and message automation** | Jobs + `Reports.gs`/`PdfEngine.gs`/`Messaging.gs` | `gas-docs-drive-automation`, `gas-gmail-automation` |
| Numbers for the owner | **Dashboard** | A web app page, or Looker Studio for many viewers | `gas-dashboard-builder` |
| Questions answered from the app's data | **AI copilot** | `AiCopilot` page + `AiTools.gs` | `gas-api-integrations` (recipe 25) |
| Read and answer WhatsApp chats in the app, on your own number | **WhatsApp panel** (unofficial gateway you host) | `WhatsApp` page + `OpenWA.gs`; an OpenWA server holds the session | `gas-whatsapp-openwa` (recipe 40); official Cloud API for anything regulated or at scale |
| Something inside Gmail, Calendar, Drive, Docs or Sheets for many users | **Workspace add-on** (Card Service) | Add-on side panel | `gas-workspace-addons` |
| A bot in Google Chat | **Chat app** | Chat, built as a Workspace add-on | `gas-chat-apps` |
| Managing users and groups of a Workspace domain | **Admin tool** | Script run by an admin | `gas-workspace-admin` |
| Millions of rows, heavy reporting | **Data at scale** | BigQuery, Cloud SQL, Looker Studio | `gas-data-scale` |
| Offline phone use, live collaboration, many outside logins, signed webhooks | **Not Apps Script alone** | AppSheet, an external backend, an edge relay | [research/limitations.md](research/limitations.md) |

Not sure? Ask the agent with the `gas-project-scaffolding` skill and "don't write code yet — recommend the architecture" ([PROMPT-GUIDE.md](PROMPT-GUIDE.md#31-decide-the-architecture-before-any-code)).

---

## 2. The universal flow (every app)

| # | Stage | Frontend | Code | Skill | Command or output | Done when |
|---|---|---|---|---|---|---|
| 1 | Brief | — | — | — | The eight-part brief in [PROMPT-GUIDE.md](PROMPT-GUIDE.md#2-the-app-brief--the-structure-of-a-good-first-prompt); for a blueprint app, the catalog's **New project** → **Project prompt** (or `create-app --brief`) writes it with the plan, working mode, non-goals, design direction and these stages filled in | Goal, users, data, screens, rules, automations, integrations, "done" written down |
| 2 | Architecture | Sidebar, dialog, web app, add-on or Chat | Execute-as and access settings; Google sign-in or app accounts | `gas-project-scaffolding` or `gas-app-blueprints` | Decision and reason in the app README | Limits checked against [limitations.md](research/limitations.md) |
| 3 | Generate or scaffold | Choose and order pages; optionally add generic own-table pages | Only the modules, tables, integrations and scopes those pages need, plus explicitly added files | `gas-app-blueprints` | `node tools/create-app.mjs --blueprint <id> --name "<App>" --out ../<folder> --dry-run`, then without `--dry-run`; the browser app maker also saves multiple projects and supports simple/advanced options | Dry run reviewed (scopes!); generated tests pass |
| 4 | Brand and people | Settings → Branding; Users page | `Branding.gs`, `People.gs`, `Accounts.gs` | `gas-app-branding`, `gas-user-accounts` | — | Nothing hard-coded; sign-in fits the audience |
| 5 | Screens | Catalog → mockup → production page | A route for every `gasRun` action | `gas-visual-component-selector`, `gas-ui-ux-builder` | — | Loading, empty, error and success states at 390 px |
| 6 | Data | Forms and tables on the pages | `SCHEMAS` (types, access, `ownRows`), `setupDatabase()` | `gas-sheets-database` | — | Server validates; writes locked |
| 7 | Automations and integrations | Automations, Logs pages | `Jobs`, `TRIGGER_SPECS`, `Webhook.gs`, `Http.gs`, provider files | `gas-automation-engine`, `gas-api-integrations` | — | Idempotent; webhook keys; money events re-checked |
| 8 | Security review | — | Roles, row access, secrets, scopes, injection | `gas-auth-security` | Its checklist | No critical findings open |
| 9 | Test locally | Mock server, headless browser | Node tests on fakes, staging sandbox | `gas-testing-debugging` | `node --test "tests/*.test.mjs"` | Green; what needs a Google account is listed |
| 10 | Rehearse the deployment | Real pages served like `/exec` and `/dev`, each role on the dashboard | Webhooks through the redirect, access rules, versions, Execution API, triggers | `gas-deployment-emulator` | `node tools/gas-local.mjs serve --project .` | Its checklist passes; results reported as "emulated" |
| 11 | Deploy | `/dev` click-through | `clasp push`, version, same deployment | `gas-deployment-maintenance` | README release steps, then `node tools/live-check.mjs --url <…/exec>` | Smoke test and live check pass; rollback version noted |
| 12 | Operate | Logs and Automations pages | `dailyMaintenance`, quota checks | `gas-performance-quotas`, `gas-deployment-maintenance` | Maintenance calendar | Weekly check of failures, jobs, inbox |

---

## 3. Flow per layer

### 3.1 Frontend: a screen from idea to production

1. **Find it.** Open [previews/index.html](previews/index.html) (or the offline [dist/gas-kit-standalone.html](dist/gas-kit-standalone.html)) and search: "approval", "upload", "overdue", "dashboard".
2. **Check where it works.** The letters S D W E on the card: sidebar (about 300 px), dialog, web app, external site. Amber = with limits; struck through = not possible — the page names the alternative.
3. **Try the mockup.** Use the developer bar: slow network, "Fail next call", empty data, dark mode. That is the behaviour production must have.
4. **Note the contract.** The mockup's MOCK ROUTES block lists every action, payload and reply shape; its implementation notes list services, files and limits.
5. **Use the production page.** `templates/frontend/pages/Page<Name>.html` is generated from the mockup (mock code removed, links turned into `?page=Name`). Copy it with its `KIT_PAGES` entry; `AppShell.html` builds the navigation from each page's `minRole`.
6. **Brand it.** Pages read the brand from boot data (`UI.brand`); never write a company name, currency or colour into a page.
7. **Gate it.** With app accounts, `AppShell.html` shows the sign-in screen and holds every `gasRun` until the person signs in.
8. **Check it.** 1366 px light and 390 px dark (300 px for sidebars), keyboard only, every failure path.

Other front ends: **sidebar** — `Sidebar.html`, single column, `sheet.selection` for the selected row; **dialog** — `showModalDialog`, any width; **external site** — recipe 28 (no identity; key, throttle, honeypot); **Workspace add-on** — Card Service cards, no HTML (`gas-workspace-addons`); **Chat app** — card messages (`gas-chat-apps`).

### 3.2 Code: a server action from idea to production

1. **Name it** `area.verb` — the same name the mockup calls (`payments.remind`).
2. **Describe the data** in `SCHEMAS` (`templates/data/Schemas.gs`): field types, `required`, `unique`, `access` per operation, `ownRows` for customers, `searchable`.
3. **Add the route** `{ role, handler }` in a feature module (`templates/modules/X.gs`, found through `kitModules_()`) or in `APP_ROUTES` (`AppRoutes.gs`). Never a new public function.
4. **Write the handler:** `Validate.record` → `Db.withLock_` around read-modify-write → return client-safe values (ISO date strings) → throw `AppError` codes (`VALIDATION`, `FORBIDDEN`, `CONFLICT`, `BUSY`, …).
5. **Move long work to a job:** an `APP_JOB_HANDLERS` entry with a bounded, idempotent `step`, started by `Jobs.enqueue`.
6. **Schedule it:** `TRIGGER_SPECS` or the module's `triggers`, installed once with `installTriggers()` from the account that should own automations.
7. **Reach other services** through `Http.gs` (retries, idempotency keys) with secrets from Script Properties (`getSecret_`); receive their events through `Webhook.gs` (URL key, de-duplication, `_Inbox`, provider re-check before money moves).
8. **Test it** on the fakes: files load in any order; happy path; `FORBIDDEN` for the wrong role; `VALIDATION` for bad input (`tests/lib/load-gs.mjs`, `tests/lib/sandbox.mjs` for lock contention, time-outs, outages).
9. **Document** new Script Properties and OAuth scopes in the app README.

### 3.3 Skills: which skill, in which order

The master skill `google-apps-script` routes any request on its own. When you want to steer:

| Situation | Skills, in order |
|---|---|
| Complete business application (membership, operations, custom portal) | `gas-business-app-architect` → `gas-business-data-modeling` → `gas-app-blueprints` → `gas-responsive-app-builder` → `gas-business-workflow-engine` → `gas-automated-reporting` → `gas-business-ai-agent` → `gas-production-readiness` |
| New app of a common type | `gas-app-blueprints` → `gas-app-branding` → `gas-user-accounts` → `gas-ui-ux-builder` (extra screens) → `gas-testing-debugging` → `gas-deployment-emulator` → `gas-deployment-maintenance` |
| New app that fits no blueprint | `gas-project-scaffolding` → `gas-visual-component-selector` → `gas-ui-ux-builder` → `gas-sheets-database` → `gas-testing-debugging` → `gas-deployment-emulator` → `gas-deployment-maintenance` |
| "It works in tests but not deployed": webhooks, redirects, who can open it, old code still live | `gas-deployment-emulator` → `gas-api-integrations` or `gas-auth-security` → `gas-deployment-maintenance` |
| One more screen | `gas-visual-component-selector` → `gas-ui-ux-builder` |
| Fix or extend an existing project | `gas-project-audit` → the specialist skill → `gas-testing-debugging` → `gas-deployment-maintenance` |
| Old script, Rhino or editor-only | `gas-migration` → `gas-project-audit` |
| Payments, WhatsApp, CRM sync, any webhook | `gas-api-integrations` → `gas-automation-engine` → `gas-auth-security` |
| Slow or failing with quota errors | `gas-performance-quotas` → `gas-automation-engine` |
| Invoices, certificates, mail-merge | `gas-docs-drive-automation` → `gas-gmail-automation` |
| Pivot tables, formatting, validation inside the sheet | `gas-sheets-power` |
| Inside Gmail/Docs/Calendar, or a Chat bot | `gas-workspace-addons` or `gas-chat-apps` |
| Domain users and groups | `gas-workspace-admin` |
| Data outgrows Sheets | `gas-data-scale` → `gas-dashboard-builder` |
| Using another Google API | `gas-advanced-services` |

---

## 4. The apps

Each card: who it is for, the screens, the server pieces, what to set up, the skills, and what you still build. "Admin pages" means the four every blueprint gets: Notifications, Users, Settings, Logs. "Core" means `Config, Utils, Branding, Validate, Auth, Log, Db, Api, WebApp` (+ `Triggers`).

### 4.1 Starter business app — blueprint `starter`

| | |
|---|---|
| For | Any one kind of record you will rename: members, students, assets, projects |
| Frontend | Customers (rename it), admin pages; home: Customers |
| Code | Core; modules Accounts, Notifications, People, Settings; Messaging; tables Customers, Users, Notifications, NotificationPrefs, Attendance, Credentials, Sessions |
| Setup | Scopes: `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`. Web app: execute as you, access domain. No required Script Properties |
| Skills | `gas-app-blueprints` → `gas-sheets-database` |
| You build | A table and page per extra record type (copy the Customers pattern; `records.*` routes need only a schema) |

### 4.2 Sales CRM — blueprint `crm`

| | |
|---|---|
| For | Leads, deals, follow-ups, meetings |
| Frontend | Pipeline (drag-and-drop stages), Customers, Tasks board, Calendar, admin pages; home: Pipeline |
| Code | Core; Accounts, Notifications, People, Settings; routes `deals.activities`, `deals.logActivity`, `tasks.move`, `appointments.availability/book/range`; tables Customers, Deals, Activities, Tasks, Appointments (+ the system tables) |
| Setup | Adds the `calendar` scope (bookings create events) |
| Skills | `gas-app-blueprints` → `gas-ui-ux-builder` (dashboard) → `gas-automation-engine` (reminders) |
| You build | Follow-up reminders by email/WhatsApp (the sending pattern is in `Campaigns.gs`); a sales dashboard by stage and owner |

### 4.3 Service business — blueprint `services`

| | |
|---|---|
| For | Studios, clinics, coaches, tutors: bookings, instalment payments, reminders, campaigns |
| Frontend | Dashboard, Customers, Calendar, Payments, Campaigns, Analytics, Reports, Register (public), Portal (clients), Automations, admin pages; home: Dashboard |
| Code | Core + Http, Jobs, Webhook; modules Accounts, Analytics, Campaigns, Notifications, Ops, Payments, People, Portal, Settings; WhatsApp, Razorpay, Messaging; jobs `sendOverdueReminders`, `sendCampaign`; daily `markOverduePayments`; tables Customers, Registrations, Appointments, Payments, ReportSchedules, Campaigns, CampaignSends (+ system) |
| Setup | Adds `script.external_request` and `calendar`. Required Script Properties: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WABA_TOKEN`, `WABA_PHONE_ID`. Sign-in: both (staff Google, clients app accounts) → access "anyone, even anonymous" |
| Skills | `gas-app-blueprints` → `gas-user-accounts` → `gas-api-integrations` (WhatsApp templates, payment links) → `gas-automation-engine` |
| You build | Your plans and prices; approved WhatsApp templates on Meta's side |

### 4.4 Inventory and orders — blueprint `inventory`

| | |
|---|---|
| For | Shops, wholesalers, workshops |
| Frontend | Inventory (stock, movements, low-stock), Search (orders, advanced filters), Customers, admin pages; home: Inventory |
| Code | Core; Inventory module (`inventory.adjust` computes stock under the lock, no negatives; `inventory.movements`), Notifications for low-stock alerts; tables Products, StockMovements, Orders, Customers (+ system) |
| Setup | Base scopes only |
| Skills | `gas-app-blueprints` → `gas-sheets-database` → `gas-ui-ux-builder` |
| You build | Order entry that reduces stock (call `Inventory.gs` from an orders route); purchase orders and suppliers |

### 4.5 Requests and approvals — blueprint `approvals`

| | |
|---|---|
| For | Leave, purchase and expense requests; team tasks; custom forms; files |
| Frontend | Approvals, Tasks, FormBuilder, Files, admin pages; home: Approvals |
| Code | Core; Forms module; DriveFiles; routes `requests.submit/list/decide` (no self-approval, rejection note required, conflict check), `files.upload/list/trash`, `tasks.move`; tables Requests, Tasks, FormDefinitions (+ system) |
| Setup | Adds the `drive` scope; required Script Property `UPLOAD_FOLDER_ID` |
| Skills | `gas-app-blueprints` → `gas-forms-workflows` |
| You build | Amount thresholds and a second approval level (`decideRequest_` in `AppRoutes.gs`) |

### 4.6 Client portal — blueprint `portal`

| | |
|---|---|
| For | Firms whose customers log in to see their bookings and invoices |
| Frontend | Staff: Customers, Payments, Calendar; customers: Portal; admin pages; home: Customers |
| Code | Core + Http, Jobs, Webhook; Payments, Portal modules (customers see only their own rows via `ownRows`; 24-hour cancellation rule); Razorpay payment links; tables Customers, Appointments, Payments (+ system) |
| Setup | Adds `script.external_request`, `calendar`; required `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. App accounts → access "anyone, even anonymous" |
| Skills | `gas-app-blueprints` → `gas-user-accounts` → `gas-auth-security` |
| You build | A self-service profile page |

### 4.7 Helpdesk — blueprint `helpdesk`

| | |
|---|---|
| For | Support teams: ticket queues with SLA tracking |
| Frontend | Helpdesk (queue, thread, reply, assign), Customers, admin pages; home: Helpdesk |
| Code | Core; Helpdesk module (`helpdesk.createTicket`, `reply`, `assign`, `close`, `slaAudit`); tables Tickets, TicketComments (+ system) |
| Setup | Base scopes |
| Skills | `gas-app-blueprints` → `gas-gmail-automation` (tickets from email: `GmailSync.gs`) |
| You build | Auto-reply emails on new tickets; email-to-ticket ingestion if you need it |

### 4.8 HR and leave — blueprint `hr`

| | |
|---|---|
| For | Employee directory, onboarding, leave requests and balances |
| Frontend | Hr (directory, leave requests, approvals), Customers, admin pages; home: Hr |
| Code | Core; HR module (`hr.onboard`, `hr.requestLeave`, `hr.decideLeave`, `hr.getBalance`); tables Employees, LeaveRequests (+ system) |
| Setup | Base scopes |
| Skills | `gas-app-blueprints` → `gas-forms-workflows` (approval rules) |
| You build | Your leave types and yearly quotas |

### 4.9 Events and check-in — blueprint `events`

| | |
|---|---|
| For | Organisers: capacity, registrations with ticket codes, check-in |
| Frontend | Events (capacity gauge, check-in console), Register (public), Customers, admin pages; home: Events |
| Code | Core; Events module (`events.create`, `events.register` issues ticket codes, `events.checkIn` refuses duplicates, `events.stats`); `registrations.submit`; tables Events, EventAttendees, Registrations (+ system) |
| Setup | Base scopes |
| Skills | `gas-app-blueprints` → `gas-forms-workflows` |
| You build | Check-in by typed or scanned code. Live camera scanning inside an Apps Script page is unverified — use `<input type="file" accept="image/*" capture>` or a separate web app for scanning ([limitations.md](research/limitations.md)) |

### 4.10 Membership & renewals management — blueprint `membership`

| | |
|---|---|
| For | Clubs, professional associations, fitness studios, co-working spaces, subscription businesses |
| Frontend | Dashboard (KPIs, active vs renewal metrics), Customers (Members), Register (public or admin registration), Payments (renewals and installment dues), Reports (scheduled reporting), AiCopilot (governed natural language assistant), admin pages; home: Dashboard |
| Code | Core; Payments module (`payments.list`, `payments.summary`, `payments.remind`); Analytics module (`reports.run`, `reports.schedule`, `runScheduledReports`); `AppRoutes.gs` (`registrations.submit`, `dashboard.kpis`, `ai.chat`, `ai.query`, `ai.executeTool`); `AiTools.gs` + `AiClient.gs`; tables `Members`, `Payments`, `ReportSchedules`, `Registrations` (+ system) |
| Setup | `script.send_mail`, `script.external_request` (AI/notifications); Script Properties: `ANTHROPIC_API_KEY` (optional for AI assistant), `SETTING_MONTHLY_GOAL` (optional for dashboard) |
| Skills | `gas-business-app-architect` → `gas-business-data-modeling` → `gas-responsive-app-builder` → `gas-business-workflow-engine` → `gas-automated-reporting` → `gas-business-ai-agent` → `gas-production-readiness` |
| You build | Plan tiers (Standard, Premium, Annual), renewal grace-period triggers and tailored email/PDF templates |

### 4.11 Apps without a blueprint

| App | Frontend | Code | Skills | Notes |
|---|---|---|---|---|
| **Sheets tool** (menu + sidebar acting on rows) | `Sidebar.html`, `custom-menu`, `sheets-sidebar` mockup | `WebApp.gs` menu and sidebar functions, `sheet.selection`, `records.*` | `gas-project-scaffolding` → `gas-html-service` → `gas-sheets-database` | Bound script; the sidebar is about 300 px and desktop-only |
| **Background automation** (reminders, syncs, clean-ups) | Optional Automations and Logs pages | `Jobs.gs`, `Triggers.gs`, `APP_JOB_HANDLERS`, `Http.gs` | `gas-automation-engine` → `gas-performance-quotas` | One worker trigger, checkpointed jobs; 6 minutes per run |
| **Webhook receiver / integration hub** | None (or Logs) | `Webhook.gs` (`?source=x&key=…`), provider files (Razorpay, Stripe, Shopify, Slack, Twilio, WhatsApp), `processInbox` | `gas-api-integrations` → `gas-auth-security` | `doPost` can't read headers or set status codes: re-check events with the provider, or use the edge relay in `templates/edge/` |
| **Documents and messages** (invoices, certificates, mail-merge) | Report builder, print layout | `Reports.gs` (Doc template → PDF), `PdfEngine.gs` (HTML → PDF), `Messaging.gs`, jobs for volume | `gas-docs-drive-automation` → `gas-gmail-automation` | Email recipients per day are limited (100 consumer, 1,500 Workspace) |
| **Owner dashboard** | Dashboard, Analytics, chart gallery | `dashboard.kpis`, `Analytics.gs` (server-side aggregation), cache | `gas-dashboard-builder` | Many viewers or heavy BI → Looker Studio |
| **AI copilot** over the app's tables | `AiCopilot` page (chat, tool confirmation cards) | `ai.chat`, `ai.executeTool` routes → `AiTools.gs` (tools from `SCHEMAS`, table allowlist) → `AiClient.gs` (Claude, or Gemini through the Vertex AI service) | `gas-api-integrations` (recipe 25) → `gas-auth-security` | Needs `script.external_request` and an API key or a billed Cloud project; treat model output as untrusted |
| **Workspace add-on / Chat app** | Card Service cards | Trigger functions calling the kit's routes and modules | `gas-workspace-addons`, `gas-chat-apps` | Advisory skills — no kit templates yet ([research/google-ecosystem-review.md](research/google-ecosystem-review.md)) |
| **Admin tool** | Optional admin page | Admin SDK Directory/Reports advanced services | `gas-workspace-admin` | Run as a Workspace admin; suspend before delete |

---

## 5. Possible apps, by kind of business

Starting points; each row names the closest blueprint and what to add. The separate apps workspace built six products this way (a CRM, invoicing, a coaching academy, appointment booking, inventory with purchase orders, and a marketing planner).

| Business | App | Start from | Add |
|---|---|---|---|
| Coaching centre, tuition, sports academy | Batches, attendance, instalment fees, marks | `services` | Batches and marks tables; attendance per batch |
| Clinic, salon, consultant | Online booking with reminders and Calendar | `services` (or `crm` for sales-led) | Opening hours, durations, a reminder job |
| Freelancer, agency | Quotes, GST/VAT invoices, payments, statements | `starter` + Payments module + `PdfEngine.gs` | Invoices and line items, numbering under the lock |
| Shop, wholesaler, workshop | Stock, orders, suppliers, reorder alerts | `inventory` | Purchase orders and goods receipt |
| Sales team | Leads, pipeline, follow-ups | `crm` | Reminder job, dashboard by owner |
| Marketing team | Campaign tracker, content calendar | `crm` + `Campaigns.gs` | Content calendar table (publishing to social networks is out of scope) |
| Any team | Leave, purchase and expense approvals | `approvals` | Thresholds, second-level approval |
| IT or customer support | Ticket queue with SLAs | `helpdesk` | Email-to-ticket |
| HR | Onboarding, leave balances | `hr` | Leave policies |
| Event organiser | Registrations, ticket codes, check-in | `events` | Payment links for paid events |
| Consultancy, school office | Client or parent portal | `portal` | Profile page, receipts as PDF |
| Wellness studio | Memberships, WhatsApp reminders, payment links | `services` | Plans and prices; approved WhatsApp templates |
| Field team without signal | Offline data capture | Not Apps Script: AppSheet (a separate no-code product) or a self-hosted PWA | Outside this kit |

---

## 6. Runtime flows

**Opening a page**

```
GET /exec?page=Payments ─► doGet(e) ─► pageSpec_ (PAGES, then KIT_PAGES: file, title, minRole)
   ─► HtmlService template + bootJson { page, appName, brand, pages (filtered by role), user }
   ─► AppShell: navigation, brand, sign-in gate ─► page logic: gasRun(...) calls
```

**Saving something**

```
gasRun(action, payload) ─► api(action, payload, token) ─► Auth.context(token) ─► route.role check
   ─► handler: Validate.record ─► Db.withLock_ { read, change only the changed cells, flush }
   ─► { ok, data } ─► UI: success toast, or field errors / error state with request id
```

**Receiving a webhook**

```
Provider POST /exec?source=razorpay&key=… ─► doPost(e) ─► key compared in constant time
   ─► duplicate? (cache, then the _Inbox row) ─► append to _Inbox ─► reply (Google sends it via a redirect)
   ... processInbox (every 5 min, under a lease) ─► handler ─► re-fetch the payment from Razorpay
   ─► Db update (Paid) ─► notification
```

**A long job**

```
Jobs.enqueue('sendCampaign', params) ─► _Jobs row ─► one-off kick trigger (after() = minimum delay)
   or the runJobs trigger (every 5 min) ─► claim with a lease ─► step() until the 4.5-minute budget
   ─► save cursor ─► next run continues ─► done / retry with back-off / failed (visible on the Automations page)
```

**Signing in with an app account**

```
AppShell sign-in form ─► auth.login (PBKDF2 check, lockout) ─► session token (only its hash is stored)
   ─► token sent with every gasRun ─► Auth.context(token) ─► role from _Users
```

**Releasing a change**

```
rehearse: gas-local.mjs deploy --deployment <id> (same URL, new version; /dev vs /exec) ─► webhooks and roles on the dashboard
clasp push (HEAD = /dev) ─► click through /dev ─► new version ─► update the existing deployment (same /exec URL)
   ─► Script Properties and triggers checked ─► smoke test ─► live-check.mjs --url …/exec ─► watch Executions
   ─► note the rollback version
```

---

## 7. Where each app type hits Apps Script's limits

| App type | First wall | What the kit does | When to move a piece out |
|---|---|---|---|
| Business web app | Full-table reads as tables grow | Server-side paging, caching, archiving | Hot tables beyond tens of thousands of rows → Cloud SQL/BigQuery |
| Client portal | Identity for people outside Google | App accounts (small portals, no second factor) | Many users or 2-step verification → an identity provider |
| Public form | No identity, spam | Honeypot, throttle, server validation | Heavy traffic → a hosted form posting to the web app |
| Automation | 6 minutes per run; 20 triggers; daily trigger time | Checkpointed jobs, one worker trigger | Work that can't be chunked → Cloud Run jobs |
| Webhook receiver | No headers or status codes; replies via redirect | URL key, inbox, provider re-check | Signed webhooks or strict providers → edge relay (`templates/edge/`) |
| Messaging | 100 / 1,500 email recipients per day | Quota guard, WhatsApp, email fallback | Bulk email → a transactional email API |
| Dashboard | Recalculating on every request | Aggregates + cache, nightly summaries | Many viewers → Looker Studio |
| Live collaboration, offline | Not possible in HTML Service | Polling where freshness matters | Firebase/Supabase realtime, AppSheet |

Details and sources: [research/limitations.md](research/limitations.md).
