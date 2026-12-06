---
name: gas-project-scaffolding
description: Start a NEW Google Apps Script project the right way - requirements, architecture choice (sidebar vs web app vs add-on vs AppSheet vs external backend), UI mockup selection, sheet schema, kit templates, tests and first deployment. Use when creating an Apps Script app or automation from scratch.
---

# New project: requirements → architecture → mockup → schema → build → test → deploy

Input: `[short description of the app]`. Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it.

## 1. Requirements (ask only what you can't infer; max 5 questions)
- Who uses it, where (inside Sheets, browser, phone), Google accounts or not?
- Main records (customers, payments, bookings…) and rough volume (rows now / in a year).
- Automations: schedules, webhooks, messages (email/WhatsApp), documents.
- Integrations and money flows.
- Success criteria for a first usable version.

## 2. Choose the architecture

| Situation | Choose |
|---|---|
| Users live in Sheets; tools act on rows | **Bound script**: custom menu + sidebar/dialog |
| Staff app in a browser, Google Workspace users | **Web app**, Execute as *Me*, Access *Domain* |
| External users with Google accounts, private data | **Web app**, Execute as *User accessing* + ownRows |
| Public form / webhook receiver | **Web app**, Execute as *Me*, Access *Anyone* (no identity; validate + throttle) |
| Context in Gmail/Calendar/Drive, mobile Gmail | **Workspace add-on** (Card Service) |
| Mobile/offline field app, mostly CRUD | **AppSheet** — a separate no-code product; this kit doesn't cover it |
| Realtime, non-Google logins, heavy traffic, signed webhooks, >~50k hot rows | **External backend** (Cloud Run/Firebase/Supabase) + Apps Script for Workspace glue |

Record the decision and why in the project README.

## 3. Pick the UI from the catalog
Open `previews/index.html` (or search `catalog/components.json`) and pick 1–3 components; note their mockups and `contexts` compatibility (sidebar/dialog/webapp). Use the `gas-visual-component-selector` skill if unsure.

## 4. Design the data
- One sheet per entity; header row = field names (camelCase); add to `templates/data/Schemas.gs` with types, `required`, `unique`, `access`, `ownRows`, `archivedAt` for soft delete, `createdAt/updatedAt`.
- Keep computed/formula columns marked `computed` (never written by scripts).
- Plan system sheets: `_Users`, `_Logs`, `_Jobs`, `_Inbox`.

## 5. Scaffold from templates

```
my-app/
├── appsscript.json            ← templates/backend/appsscript.json (set timeZone, scopes, webapp)
├── Config.gs Utils.gs Validate.gs Auth.gs Log.gs Db.gs Http.gs Api.gs Jobs.gs Triggers.gs Webhook.gs WebApp.gs
├── Schemas.gs AppRoutes.gs    ← templates/data (trim to your tables/routes)
├── <integrations you need>.gs ← templates/integrations (WhatsApp, Razorpay, Messaging, Reports, DriveFiles, AiClient, AgentApi)
├── Index.html Sidebar.html App.html UiKit.html ← templates/frontend (UiKit is generated — copy as-is)
└── tests/                      ← copy the kit's tests/lib and write focused tests
```
Full layout (separate project folder, `src/` as clasp `rootDir`, `tests/lib`, project `CLAUDE.md`, which modules each app type needs): `PROJECT-STRUCTURE.md` in the kit root. Jobs, Triggers, Webhook and Http are optional — leave them out when the app doesn't use them.

Steps: copy files → edit `APP` in Config.gs → trim `SCHEMAS`/`APP_ROUTES`/`TRIGGER_SPECS` → move page logic from the chosen mockup into `App.html` (replace mock routes with real `api()` routes) → `clasp create-script` in an empty folder, its `scriptId` copied into the project's `.clasp.json` (run in `src/` it would replace your `appsscript.json` — `gas-clasp`) → `clasp push`.

Set Script Properties (Project Settings) for every `getSecret_` key. Run `setupDatabase()` once (you become admin), then `installTriggers()` from the account that should own automations.

## 6. Test
- `node --test "tests/*.test.mjs"` with your files added to the loader list.
- Smoke test inside Apps Script (recipe 20). UI at 1366 and 390 px; keyboard path.

## 7. Deploy
Deploy → New deployment → Web app (if any). Record deployment id and `/exec` URL. Future changes: new **version** on the same deployment (recipe 21). Write the README: purpose, architecture decision, Script Properties, triggers + owner, deployment ids, rollback.

## Definition of done (first version)
All states (loading/empty/error/success) work · server validates and enforces roles · no secrets in code · locks around writes · triggers installed idempotently · tests pass · deployment documented.
