# Templates

Copy-ready Apps Script files — or let `node tools/create-app.mjs` copy exactly the ones your pages need ([recipe 32](../recipes/32-new-app-from-blueprint.md)). Every `.gs` file here is covered by the Node tests in [`../tests`](../tests) (run `node tests/run-all.mjs` from the kit root) on in-memory fakes of the Google services. The fakes model documented behaviour; real deployments, triggers and quotas still need a check in your own Apps Script project.

## Folders

| Folder | Files | What they do |
|---|---|---|
| [`backend/`](backend) | `appsscript.json`, `Config.gs`, `Utils.gs`, `Branding.gs`, `Validate.gs`, `Auth.gs`, `Log.gs`, `Db.gs`, `Http.gs`, `Api.gs`, `Jobs.gs`, `Triggers.gs`, `Webhook.gs`, `WebApp.gs`; optional `Migrations.gs`, `EventBus.gs`, `WebhooksOut.gs`, `DbSharding.gs`, `I18n.gs`, `SheetsPower.gs` | The core: settings (`APP`, incl. `BRAND`, `AUTH_MODE`, `HOME_PAGE`), helpers, company branding, schema validation, identity and roles, logging, Sheets-as-database, safe HTTP, the single `api()` entry point, background jobs, trigger installer, webhook inbox, `doGet` router, menu, sidebar and dialog. Optional: schema migrations, an in-app event bus with signed outbound webhooks, spreadsheet sharding, translations and number formats, native pivots/charts/conditional formats |
| [`data/`](data) | `Schemas.gs`, `AppRoutes.gs`, [`SampleRows.gs`](data/SampleRows.gs), [`LegacyMigration.gs`](data/LegacyMigration.gs) | Example tables with `setupDatabase()` (business tables plus the system tables the modules use, including `_Credentials` and `_Sessions` for app sign-in), and domain routes (approvals, booking, kanban moves, KPIs, registrations, uploads, `sheet.selection`). `AppRoutes.gs` is where a project's own routes go. `SampleRows.gs`: `addSampleRows()` fills the empty tables named in `SAMPLE_ROWS` with rows made from their field rules (admin only; `create-app` fills in the counts). `LegacyMigration.gs`: moves an old spreadsheet's rows into the app without losing context — `legacyDryRun`, `legacyMigrate` (resumable), `legacyStatus`, `legacyRollback`; every old row kept in `_LegacyRows`, old keys on the records; plan `LEGACY_PLAN` and Script Property `LEGACY_SOURCE_ID` (`tools/sheet-intake.mjs install`, recipe 39) |
| [`modules/`](modules) | `Ops.gs`, `Payments.gs`, `People.gs`, `Settings.gs`, `Notifications.gs`, `Portal.gs`, `Inventory.gs`, `Analytics.gs`, `Campaigns.gs`, `Forms.gs`, `Accounts.gs`, `Helpdesk.gs`, `HR.gs`, `Events.gs`, `Images.gs`, `WaPanel.gs` | Feature modules: the server side of the mockups, plus app accounts (login ID + password). Copy only the ones you need (table below) |
| [`integrations/`](integrations) | `WhatsApp.gs`, `OpenWA.gs` (self-hosted WhatsApp gateway), `Razorpay.gs`, `Stripe.gs`, `Shopify.gs`, `Slack.gs`, `Twilio.gs`, `Messaging.gs`, `Reports.gs`, `StudioSteps.gs` (Workspace Studio steps), `StudioStarters.gs` (Workspace Studio starter), `ChatAddOn.gs` (Google Chat app), `LinkPreviews.gs` (smart chips), `LookerConnector.gs` (Looker Studio connector), `PdfEngine.gs`, `DriveFiles.gs`, `GmailSync.gs`, `CalendarSync.gs`, `FormsBridge.gs`, `ExcelBridge.gs`, `OAuth2Client.gs`, `AiClient.gs`, `AiTools.gs`, `AgentApi.gs`, `mcp-bridge/server.mjs` | Optional modules; copy only what you use |
| [`sheets/`](sheets) | `CustomFunctions.gs`, `Macros.gs`, `manifest-fragment.json` | For a bound spreadsheet: custom functions (`DAYS_OVERDUE`, `AGEING_BUCKET`, `TAX_SPLIT`, `INVOICE_NUMBER`, `PHONE_E164`, `EMAIL_OK`, `CLEAN_TEXT`, `IS_DUPLICATE`, `APP_LINK`: pure, range in → range out, no authorization needed) and four macros (`sheets.macros`); `gas-sheets-power` |
| [`diagnostics/`](diagnostics) | `ContextProbe.gs` | `contextProbe_(where)`: one temporary line that logs who an execution runs as, which spreadsheet and time zone it sees, and the app role. Emails are masked and it never throws. For checking the templates' "Unverified" items on a real account (recipe 35) |
| [`edge/`](edge) | `worker.js`, `sse-relay.js` ([README](edge/README.md)) | Not Apps Script: small edge-worker relays for what Apps Script cannot do itself — verifying header-signed webhooks, pushing server-sent events |
| [`frontend/`](frontend) | `Index.html`, `App.html`, `Sidebar.html`, `UiKit.html`, `AppShell.html`, [`RecordsPage.html`](frontend/RecordsPage.html), [`pages/`](frontend/pages) | Web app / dialog shell with dashboard, customers and jobs views; the Sheets sidebar; the generated design system (`UI.*`, `gasRun`, charts, `UI.brand`, `UI.signIn`); the production app shell (navigation by role, company branding, sign-in gate, account menu); 27 pre-generated production pages (`Page<Name>.html` + `KitPages.gs`); and a schema-driven records page used by generated own-table pages |

## Feature modules

Each file in `modules/` defines one object (`PaymentsModule`, …) with its routes, and optionally background jobs and triggers. `kitModules_()` in `Config.gs` lists them; `Api.gs`, `Jobs.gs` and `Triggers.gs` find whatever is present at call time, so you can copy any subset in any file order. Each module also lists the tables it needs (`tables: [...]`); keep those in `Schemas.gs`.

| Module | Mockup | Routes (minimum role) | Tables | Optional dependencies | Jobs / triggers |
|---|---|---|---|---|---|
| `Ops.gs` | automation-control-center | `ops.quota`, `ops.jobTypes` (admin) | — | Jobs.gs | — |
| `Payments.gs` | payment-tracker, customer-portal | `payments.summary` (viewer), `payments.record`, `payments.remind` (editor), `payments.link` (customer) | Payments, Customers | Messaging.gs + WhatsApp.gs (remind), Razorpay.gs (link), Jobs.gs | job `sendOverdueReminders`; daily `markOverduePayments` |
| `People.gs` | user-management | `users.list` (adds the sign-in method when Accounts.gs is present), `users.save`, `permissions.matrix` (admin), `attendance.today`, `attendance.checkIn` (viewer) | Users, Attendance | Accounts.gs (app passwords; deactivating ends sessions) | — |
| `Settings.gs` | settings-configuration | `settings.get`, `settings.save` (incl. branding), `settings.setSecret`, `settings.testIntegration`, `settings.uploadLogo`, `settings.removeLogo` (admin) | — (logo in `_Assets`, written by Branding.gs) | Http.gs (connection tests) | — |
| `Notifications.gs` | notification-center | `notifications.list`, `notifications.markRead`, `notifications.prefs.get`, `notifications.prefs.save` (customer = anyone signed in) + `NotificationsModule.notify()` | Notifications, NotificationPrefs | Messaging.gs (email channel) | daily `pruneNotifications` |
| `Portal.gs` | customer-portal | `portal.overview`, `portal.sessions`, `portal.payments`, `portal.saveProfile`, `appointments.cancel` (customer) | Customers, Appointments, Payments | Calendar scope when appointments have events | — |
| `Inventory.gs` | inventory-management | `inventory.adjust` (editor), `inventory.movements` (viewer) | Products, StockMovements | Notifications.gs (low-stock alerts) | — |
| `Analytics.gs` | report-builder, dashboard-analytics | `reports.run`, `analytics.summary`, `analytics.drill` (viewer), `reports.schedule` (editor) | Payments, Customers, ReportSchedules (+ Deals, Appointments) | Messaging.gs | hourly `runScheduledReports` |
| `Campaigns.gs` | campaign-manager | `campaigns.templates`, `.cities`, `.audienceCount`, `.quota`, `.launch`, `.stats` (editor) | Customers, Payments, Campaigns, CampaignSends | needs Jobs.gs + WhatsApp.gs; Messaging.gs (email fallback) | job `sendCampaign` |
| `Forms.gs` | dynamic-form-builder | `forms.saveDefinition` (admin) + `FormsModule.schemaFor()` | FormDefinitions | — | — |
| `Helpdesk.gs` | helpdesk-tickets | `helpdesk.createTicket`, `helpdesk.reply` (viewer), `helpdesk.assign`, `helpdesk.close` (editor), `helpdesk.slaAudit` (admin) | Tickets, TicketComments | Messaging.gs | — |
| `HR.gs` | hr-portal | `hr.onboard`, `hr.decideLeave` (editor), `hr.requestLeave`, `hr.getBalance` (viewer) | Employees, LeaveRequests | Messaging.gs | — |
| `Events.gs` | event-checkin | `events.create`, `events.checkIn` (editor), `events.register`, `events.stats` (viewer) | Events, EventAttendees | Messaging.gs | — |
| `Images.gs` | image-library | `images.list`, `images.get` (viewer), `images.upload`, `images.update` (editor), `images.delete` (admin) — private pictures as `app-image:<id>`, optional public link (recipe 36) | Images | — | — |
| `WaPanel.gs` | whatsapp-panel | `wa.status`, `wa.chats`, `wa.messages`, `wa.seen`, `wa.send`, `wa.check`, `wa.refresh` (editor) — a first message to a number that never wrote needs confirmation; caps on new chats a day and sends a minute (recipe 40) | WaMessages | needs OpenWA.gs | triggers `openwaPoll` (every 5 minutes), `pruneWaMessages` (daily) |
| `Accounts.gs` | sign-in, user-management | `auth.config`, `auth.login`, `auth.me`, `auth.logout`, `auth.requestReset`, `auth.resetPassword` (none), `auth.changePassword` (customer), `accounts.setPassword`, `accounts.unlock`, `accounts.revokeSessions`, `accounts.removePassword` (admin) | Credentials, Sessions, Users | needs People.gs; Messaging.gs (reset emails, else MailApp) | daily `pruneSessions`; `measurePasswordHashing()` (run once in the editor) |

Script Properties used only by modules: `ACCOUNT_TYPE` (Ops: `consumer` or `workspace`), `WHATSAPP_DAILY_LIMIT` (Campaigns: your Meta messaging tier), `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `AUTH_ALLOW_RESET`, `AUTH_PEPPER` (Accounts; the pepper is generated on first use — never change it), the `SETTING_…` values written by Settings.gs (read by Branding.gs and others). Module triggers are installed by `installTriggers()` together with `TRIGGER_SPECS`; a trigger whose function is not in the project is skipped.

To add your own module: create `modules/MyThing.gs` with `const MyThingModule = { name, tables, routes, jobs?, triggers? }`, add a `typeof MyThingModule` line to `kitModules_()`, and test it like `tests/modules.test.mjs`. For a handful of routes, `APP_ROUTES` in `AppRoutes.gs` is simpler.

`frontend/UiKit.html` is **generated** from `mockups/shared/ui.css`, `ui.js` and `charts.js` by `node tools/build-catalog.mjs`. Change those sources, not UiKit.html, so mockups and real apps stay identical.

## Company branding and sign-in

- **Branding** (`backend/Branding.gs`): `getBranding_()` returns app name, company name, address, tax id, logo, colour, locale and currency — Script Properties written by **Settings → Branding** first, `APP.NAME` / `APP.BRAND` in `Config.gs` as defaults. Every page gets it in its boot data (`WebApp.gs` `pageBoot_`) and applies it with `UI.brand.apply()`; the title is `<page> · <app name>`. Never hard-code a company name, currency or locale in pages or emails ([recipe 30](../recipes/30-company-branding.md)).
- **Sign-in** (`APP.AUTH_MODE` / Script Property `AUTH_MODE`): `google` (default) uses the Google account; `password` and `both` need `modules/Accounts.gs`. The client sends a session token as the third argument of `api(action, payload, token)`; `Auth.context(token)` resolves it; routes answer `UNAUTHENTICATED` when signing in would help. With app accounts, deploy as Me with access "Anyone, even anonymous" and give yourself an app password before switching ([recipe 31](../recipes/31-password-sign-in.md)).
- **Home page** (`APP.HOME_PAGE`): the page the web app opens without `?page=` — `Index` (the single-page `App.html`) or any generated page such as `Dashboard`.

## Set up a project

The generator does steps 1–4 for you: `node tools/create-app.mjs --blueprint <id> --name "<App>" --out <folder>` ([recipe 32](../recipes/32-new-app-from-blueprint.md)).

The generator can also select and order pages, choose a home page, add optional kit files, and set web-app access/execute-as behavior. The app maker's advanced mode adds per-page title, section, menu icon and minimum-role settings, field validation rules (min, max, default, a whole-value format with its message), field presentation (label, help line, example placeholder, list columns), hidden and read-only fields, and an optional generic page for each user-defined table. Those pages (`RecordsPage.html`) use `records.schema` to build the list and form — `Db.describe` passes `label`, `help`, `example`, `list` and `ref` and leaves hidden fields out — and the server enforces the same schema and caller permissions. Link fields (`type: 'ref'`) show and pick records by name through `records.options`; auto-number fields (`type: 'autonumber'`) assign sequential formatted numbers under lock; photo fields (`type: 'image'`) store image references with thumbnails and upload support; `view: 'cards'` in the page's `KIT_PAGES` entry shows the records as cards.

1. Copy `backend/*`, `data/*`, the integrations you need and `frontend/*` into your project (with clasp: into the folder that `.clasp.json` points to).
2. Edit `appsscript.json`: `timeZone`, `webapp.executeAs` / `access`, and `oauthScopes` (table below).
3. Edit `APP` in `Config.gs` (`NAME`, `BRAND`, `AUTH_MODE`, `HOME_PAGE`). Leave `APP.SPREADSHEET_ID` empty: a script bound to the spreadsheet pins its id in the Script Property `SPREADSHEET_ID` itself; for a standalone script set that Script Property (then use the `spreadsheets` scope instead of `spreadsheets.currentonly`). An id written in code is copied with the code, so a copy in another account would still open your file.
4. Trim `SCHEMAS` (Schemas.gs), `APP_ROUTES` (AppRoutes.gs) and `TRIGGER_SPECS` (Triggers.gs) to what you need.
5. Add Script Properties (Project Settings → Script properties) for the modules you kept.
6. Run `setupDatabase()` once from the editor (it creates the sheets; the first runner becomes admin in `_Users`; it pins `SPREADSHEET_ID` and `APP_SCRIPT_ID` in Script Properties).
7. Run `installTriggers()` from the account that should own the automations.
8. Deploy: Deploy → New deployment → Web app — choose Execute as / Who has access for the people who will use it ([gas-web-app-access](../skills/gas-web-app-access/SKILL.md)). Share the `/exec` URL, never `/dev` (editors only), and open it once: that pins `WEB_APP_URL` for links in emails. For later releases, add a **new version to the same deployment** so the `/exec` URL never changes ([recipe 21](../recipes/21-deploy-version-maintain.md)).

## Scopes and Script Properties per module

| Module | OAuth scopes (add to `oauthScopes`) | Script Properties |
|---|---|---|
| Core (`backend/`) | `spreadsheets.currentonly` (bound) or `spreadsheets` (`openById`), `script.container.ui`, `script.scriptapp`, `userinfo.email` | `SPREADSHEET_ID`, `APP_SCRIPT_ID`, `WEB_APP_URL` — written by the app itself (`pinAppIds_` in `Config.gs`: the bound spreadsheet, this project, the `/exec` URL; ids a copied project inherited are replaced); set `SPREADSHEET_ID` by hand only for a standalone script. Branding `SETTING_…` (written by Settings) |
| `Accounts.gs` | `script.send_mail` (reset codes) | `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `AUTH_ALLOW_RESET`, `AUTH_PEPPER` (generated) |
| `Webhook.gs` | `script.external_request` only if handlers call APIs | `WEBHOOK_KEY_<SOURCE>`, `WEBHOOK_VERIFY_TOKEN` (Meta) |
| `AppRoutes.gs` booking / notifications | `calendar`, `script.send_mail` | — |
| `Messaging.gs` | `script.send_mail` | — |
| `WhatsApp.gs` | `script.external_request` | `WABA_TOKEN`, `WABA_PHONE_ID`, `GRAPH_API_VERSION` |
| `OpenWA.gs` + `WaPanel.gs` | `script.external_request`, `script.scriptapp` (triggers) | `OPENWA_BASE_URL` (https), `OPENWA_API_KEY`, `OPENWA_SESSION_ID`; optional `OPENWA_KEEP_DAYS` (90), `OPENWA_NEW_CHATS_PER_DAY` (5), `OPENWA_SENDS_PER_MINUTE` (6), `WEBHOOK_KEY_OPENWA`; `OPENWA_POLL` is written by the poll |
| `Razorpay.gs` | `script.external_request` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WEBHOOK_KEY_RAZORPAY` |
| `Reports.gs` | `documents`, `drive` | — |
| `DriveFiles.gs` | `drive` (or `drive.file` for files the app created) | `UPLOAD_FOLDER_ID` |
| `Images.gs` | `drive` (`File.setSharing` needs it) | `IMAGES_FOLDER_ID` |
| `AiClient.gs` | `script.external_request` (+ `cloud-platform` for the Vertex AI service) | `ANTHROPIC_API_KEY`, optional `AI_MODEL`; Gemini: `GCP_PROJECT_ID`, `GCP_REGION` |
| `AgentApi.gs` | — | `AGENT_API_KEY`, optional `AGENT_ROLE` |
| `StudioSteps.gs` | — (add `addOns` from `templates/studio/manifest-fragment.json`; recipe 34) | `SPREADSHEET_ID` (an add-on run has no container of the app; pinned automatically in a bound project) — acts as the signed-in user, tables in `STUDIO_TABLES` |
| `StudioStarters.gs` | `workspace.studio.trigger`, `script.external_request`, `script.scriptapp` + `urlFetchWhitelist` (from `templates/studio/starter-manifest-fragment.json`; recipe 37 — the allowlist then applies to every fetch in the app); a standard Cloud project with the Workspace Studio API | `SPREADSHEET_ID`; no Script Properties — each person's subscriptions are in their User Properties, sent by their own hourly trigger (`studioStartersPoll`) with their app role, tables in `STUDIO_STARTER_TABLES` |
| `ChatAddOn.gs` | — (add `"addOns": { "chat": {} }`; Chat API enabled and configured — `gas-chat-apps`) | `SPREADSHEET_ID` (as above) — commands and dialog saves (`/add`, Change status) run as the active user through `api()`; commands in `CHAT_COMMANDS`, form fields in `CHAT_ADD_FIELDS` |
| `LinkPreviews.gs` | `workspace.linkpreview` (+ `addOns` from `templates/link-previews/manifest-fragment.json`) | `SPREADSHEET_ID` (required: no previews without it; pinned automatically in a bound project, an id a copied project inherited does not count) — reads as the active user through `api()`; pages in `LINK_PREVIEW_PAGES` |
| `LookerConnector.gs` | `spreadsheets` (`openById`), `userinfo.email` (+ `dataStudio` from `templates/looker/manifest-fragment.json`) | `SPREADSHEET_ID` (required; pinned automatically in a bound project), optional `LOOKER_API_KEY` — reads as the active user (`Auth.context()`), tables in `LOOKER_TABLES` |
| `sheets/CustomFunctions.gs` | none (custom functions never ask for authorization) | none |
| `sheets/Macros.gs` | the bound project's existing spreadsheet scope (+ `sheets.macros` from `templates/sheets/manifest-fragment.json`) | none |
| `Stripe.gs` | `script.external_request` | `STRIPE_SECRET_KEY`, `WEBHOOK_KEY_STRIPE` |
| `Shopify.gs` | `script.external_request` | `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ACCESS_TOKEN`, `WEBHOOK_KEY_SHOPIFY` |
| `Slack.gs` | `script.external_request` | `SLACK_BOT_TOKEN`, `WEBHOOK_KEY_SLACK` |
| `Twilio.gs` | `script.external_request` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `WEBHOOK_KEY_TWILIO` |
| `AiTools.gs` | `script.external_request` (+ `cloud-platform` for Vertex AI) | `ANTHROPIC_API_KEY`, `GCP_PROJECT_ID`, `GCP_REGION` |
| `PdfEngine.gs` | `script.container.ui` (none / `drive` if saved) | — |
| `GmailSync.gs` | `gmail.readonly`, `gmail.send`, `gmail.modify` | — |
| `CalendarSync.gs` | `calendar` | — |
| `FormsBridge.gs` | `forms` | — |
| `ExcelBridge.gs` | `drive`, `spreadsheets` | — |
| `OAuth2Client.gs` | `script.external_request` | provider secrets (`OAUTH_*`) |
| `DbSharding.gs` | `spreadsheets` (`openById`) | — |
| `SheetsPower.gs` | `spreadsheets.currentonly` or `spreadsheets` | — |
| `I18n.gs` | — | `APP_DEFAULT_LOCALE` |
| `edge/worker.js` | Edge runtime (Cloudflare / Vercel) | `GAS_WEBAPP_URL`, `STRIPE_WEBHOOK_SECRET`, `SHOPIFY_WEBHOOK_SECRET`, `SLACK_SIGNING_SECRET`, `RELAY_SECRET` |
| `edge/sse-relay.js` | Edge runtime (Cloudflare / Vercel) | `RELAY_SECRET` |

All scope names are short forms of `https://www.googleapis.com/auth/<name>`. Each module's header comment has the details.

## Rules these files follow (keep them when you edit)

- **No top-level cross-file references.** Apps Script loads every `.gs` file into one global scope in file order. Registries are object literals resolved at call time: `API_ROUTES`/`APP_ROUTES`/modules (routes), `JOB_HANDLERS`/`APP_JOB_HANDLERS`/modules (background jobs), `TRIGGER_SPECS`/modules (triggers), `getWebhookSources_()`/`getInboxHandlers_()` (webhooks); modules are found through `kitModules_()`. Never write `JOB_HANDLERS.x = …` or `class X extends AppError` at the top level of another file.
- **One public entry point.** Pages call `api(action, payload)` (plus a session token with app sign-in); every route declares a minimum role. Helpers end with `_` so pages cannot call them.
- **Client-safe values.** Routes return plain objects with ISO date strings (`toClientSafe_`), because `google.script.run` turns a result containing a `Date` into `null`.
- **Short locks, leases for long work**, writes limited to changed cells, text that starts with `= + - @` stored as text.
- **No scriptlets inside HTML comments.** HtmlService evaluates `<?` tags even inside `<!-- -->`.

## Where the UI comes from
 
- **Pre-generated production pages (`frontend/pages/`):** 27 ready-to-run pages (`Page<Name>.html` + `KitPages.gs`), generated directly from [`../mockups`](../mockups) by `tools/build-catalog.mjs`. `WebApp.gs` routes `?page=<Name>` to the matching page, rendering it with `AppShell.html` (navigation built from user role permissions) and `UiKit.html`. All 27 pages are tested end-to-end against real server modules in headless Chrome/Edge, re-branded from Script Properties, with their navigation, and one with password sign-in.
- **Mockups of the hand-written files:** `Index.html` + `App.html` → [`mockups/navigation/web-app.html`](../mockups/navigation/web-app.html), `RecordsPage.html` → [`mockups/tables/records-page.html`](../mockups/tables/records-page.html), `AppShell.html` → [`mockups/navigation/page-shell.html`](../mockups/navigation/page-shell.html), `Sidebar.html` → [`mockups/navigation/sheets-sidebar.html`](../mockups/navigation/sheets-sidebar.html). Each runs the file's own script (and, for `Index` and `RecordsPage`, its markup and style) on the mock server, so you can try a change in the browser first. They are not generated: change the template and copy the change into its mockup, or the other way round; `tests/static.test.mjs` fails while the two differ (`TEMPLATE_MOCKUPS` in `tools/lib/pages.mjs`).
- **Single-page view inside `App.html`:** The page logic in `frontend/App.html` uses the same `gasRun(action, payload)` contract as every mockup in [`../mockups`](../mockups). To add a screen, copy the PAGE LOGIC block of the matching mockup into a new view in `App.html`, add its routes on the server, and drop the mockup's MOCK ROUTES block. The visual browser ([`../previews/index.html`](../previews/index.html)) shows each component's routes, files and a prompt you can paste into Claude Code.
