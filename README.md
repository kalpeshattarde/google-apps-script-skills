# Google Apps Script Visual Skills Kit

A Claude Code skill library plus a visual component catalog for building Google Apps Script apps: Sheets tools, sidebars and dialogs, web apps, automations, webhooks, messaging, payments and dashboards — and a generator that turns a blueprint into a new, branded app with its own users and sign-in.

You pick a screen you want from a visual browser (or a whole app type), the kit tells you how Apps Script can (or can't) build it, and Claude Code implements it in your project using tested templates.

- **89 UI components** with honest compatibility for sidebar, dialog, web app and external pages
- **26 interactive mockups** with a mock server, loading/empty/error states and implementation notes
- **21 production pages** generated from the mockups, served by one `doGet` router with role-based navigation
- **6 app blueprints** (starter, CRM, service business, inventory, approvals, client portal) and a generator: `node tools/create-app.mjs`
- **Company branding** (name, logo, colours, address, tax id, locale, currency) changed by admins in the app — no code changes
- **Users and sign-in**: Google accounts by default, optional app accounts with login ID + password for people without Google accounts
- **51 UI → Apps Script mappings**, **31 capability references**, **38 libraries/services/alternatives**
- **26 specialized skills** + a master skill that routes to them
- **Tested templates** (backend, data, feature modules, integrations, frontend) and **32 recipes**
- Facts checked against official documentation ([research/sources.md](research/sources.md)); every claim carries a status label (Documented / Kit convention / Community pattern / Unverified)

> The mockups are static HTML with fake data. They show what to build; they are not working Apps Script integrations. Server code runs only after you add it to an Apps Script project and deploy it.

## What it can build

- **New apps for different purposes** — CRMs, bookings, fee collection, inventory, approvals, registrations, attendance, task boards, client portals, dashboards, Sheets tools, background automations, webhook receivers. Generate one from a blueprint in one command (recipe 32), or assemble it from the catalog. Each app is its own project; the kit is the shared toolbox ([PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md)).
- **One app, any company** — app name, company name, logo, brand colour, address, tax id, locale and currency live in **Settings → Branding**; colours are adjusted automatically for readable contrast (recipe 30).
- **People and sign-in** — add people with roles on the Users page; they sign in with their Google account, or with an app account (login ID + password, temporary passwords, reset codes by email) where Google accounts don't work (recipe 31).
- **Changes to existing Apps Script projects** — audit, fix, extend, or rebuild step by step onto the kit's structure (`gas-project-audit`).
- **Not every feature comes pre-built.** The catalog, the templates and the recipes cover the common building blocks; for anything else the skills guide the assistant to build it with the same rules, from Apps Script features that exist.
- **Some things Apps Script can't do** — live push updates, offline apps, logins that need 2-step verification or serve many users, verifying signed webhook headers, very large or busy tables. The catalog marks them and suggests what to use instead ([research/limitations.md](research/limitations.md)).
- **Best with Claude Code**, where the skills load automatically and tests can run. Other assistants (Cursor, Copilot, ChatGPT, Gemini) can use the Markdown files as context — see [PROMPT-GUIDE.md](PROMPT-GUIDE.md#1-which-tool-and-how-it-uses-the-kit); that route hasn't been tested.

## Start here

| I want to… | Open |
|---|---|
| Create a new branded app (CRM, bookings, inventory, approvals, portal…) | [recipes/32-new-app-from-blueprint.md](recipes/32-new-app-from-blueprint.md) — or run `node tools/create-app.mjs --list` |
| Browse components visually | [previews/index.html](previews/index.html) — double-click it; no server or install needed |
| Everything in one offline file (catalog, mockups, docs) | [dist/gas-kit-standalone.html](dist/gas-kit-standalone.html) |
| Change the app's name, logo, colours or currency | [recipes/30-company-branding.md](recipes/30-company-branding.md) |
| Add users, or let people sign in with an ID and password | [recipes/31-password-sign-in.md](recipes/31-password-sign-in.md) |
| Learn the workflow step by step | [USER-GUIDE.md](USER-GUIDE.md) |
| Write prompts that get good results (any AI tool) | [PROMPT-GUIDE.md](PROMPT-GUIDE.md) |
| Set up and organise my own app projects | [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md) |
| Use the kit from Claude Code | [Install](#install-in-claude-code) below |
| Understand the project and its decisions | [CONTEXT.md](CONTEXT.md) |
| Maintain or extend the kit (people and AI agents) | [AGENTS.md](AGENTS.md), [CONTINUATION.md](CONTINUATION.md) (where work stopped) |
| See what changed | [CHANGES.md](CHANGES.md), [research/audit-original.md](research/audit-original.md) |
| Read the corrected single-file playbook | [App Script Skills.md](App%20Script%20Skills.md) |

## A new app in three commands

```powershell
node tools/create-app.mjs --list
node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" --color "#1d4ed8" --locale en-US --currency USD --timezone America/New_York --out ..\acme-crm --dry-run
node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" --color "#1d4ed8" --locale en-US --currency USD --timezone America/New_York --out ..\acme-crm
```

The generator works out the modules, tables, integrations and OAuth scopes from the pages you choose, writes a clasp-ready project (`src/`, `README.md` with setup steps, `CLAUDE.md`, local tests) and never writes inside the kit or over existing work. Then `cd ..\acme-crm`, `node --test "tests/*.test.mjs"`, and follow its README (`clasp push`, `setupDatabase`, deploy, **Settings → Branding**).

## What's inside

| Folder / file | Contents |
|---|---|
| [SKILL.md](SKILL.md) | Master skill `google-apps-script`: routing table, 11 platform rules, resource map |
| [skills/](skills/) | 26 skills (see the table below) |
| [previews/](previews/) | Visual catalog: search, filters, detail pages with live demos, prompt generator |
| [mockups/](mockups/) | 26 standalone mockups; shared design system in [mockups/shared/](mockups/shared/) |
| [templates/](templates/README.md) | `backend/` (Config, Utils, Branding, Validate, Auth, Log, Db, Http, Api, Jobs, Triggers, Webhook, WebApp, appsscript.json), `data/` (Schemas, AppRoutes), `modules/` (the server side of the mockups: Ops, Payments, People, Settings, Notifications, Portal, Inventory, Analytics, Campaigns, Forms, Accounts), `integrations/` (WhatsApp, Razorpay, Messaging, Reports, DriveFiles, AiClient, AgentApi, MCP bridge), `frontend/` (Index, App, Sidebar, AppShell, generated UiKit, 21 generated pages) |
| [recipes/](recipes/README.md) | 32 task recipes with complete code, scopes, tests and failure modes |
| [tools/](tools/) | `create-app.mjs` (new app from a blueprint), `sandbox.mjs` (staging and fault-injection CLI), `build-catalog.mjs`, `build-standalone.mjs`, `screenshot.mjs` |
| [catalog/](catalog/) | Machine-readable JSON (generated from `catalog/src/*.mjs`) |
| [reference/](reference/) | The same catalogs as Markdown |
| [research/](research/) | Sources, compatibility, limitations, audit of the original, market patterns |
| [tests/](tests/) | Node tests on in-memory Apps Script fakes; headless-browser helpers; the staging sandbox |
| [backup/](backup/) | Untouched copy of the original `App Script Skills.md` |

## Install in Claude Code

Pick one. Both work on Windows, macOS and Linux; the examples use this kit's Windows path.

### Option A — personal skill

One command to invoke: `/google-apps-script`.

Link or copy the kit folder into your personal skills folder under the name `google-apps-script`.

PowerShell (junction, so edits to the kit apply immediately):

```powershell
New-Item -ItemType Junction -Path "$env:USERPROFILE\.claude\skills\google-apps-script" -Target "D:\Wellness Vibe Automation\google-apps-script-skills"
```

Then in any project: type `/google-apps-script` or just ask an Apps Script question. The master skill reads the matching file under `skills/` itself.

### Option B — plugin

All 26 skills as `/gas:<skill-name>`.

The kit contains a plugin manifest at `.claude-plugin/plugin.json` with the name `gas`. Start Claude Code with the kit as a plugin directory:

```powershell
claude --plugin-dir "D:\Wellness Vibe Automation\google-apps-script-skills"
```

Skills are then available as `/gas:gas-project-audit`, `/gas:gas-app-blueprints`, and so on.

### The skills

| Skill | Use it to |
|---|---|
| `gas-app-blueprints` | Start a new, branded app from a blueprint with `tools/create-app.mjs` (pages → modules, tables, scopes) |
| `gas-app-branding` | Change app/company name, logo, colours, address, tax id, locale and currency; remove hard-coded company details |
| `gas-user-accounts` | Add people and roles; choose Google sign-in or app accounts (ID + password, reset codes, temporary passwords) |
| `gas-project-audit` | Inspect an existing project, rank problems, make the smallest safe fix (with `audit-checklist.md`) |
| `gas-project-scaffolding` | Start a project that fits no blueprint: requirements, architecture choice, schema, templates, first deploy |
| `gas-ui-ux-builder` | Build a feature from a mockup or component (visual-first workflow) |
| `gas-visual-component-selector` | Find the right UI pattern and check it works where you need it |
| `gas-html-service` | Sidebars, dialogs, web app pages, templates, `google.script.run` |
| `gas-sheets-database` | Sheets as a database: schemas, CRUD, pagination, imports, locks |
| `gas-forms-workflows` | Google Forms, HTML forms, registrations, approvals, uploads |
| `gas-dashboard-builder` | KPIs, charts, filters, aggregation and caching |
| `gas-automation-engine` | Triggers, schedules, long jobs, queues |
| `gas-api-integrations` | HTTP APIs, webhooks, WhatsApp, Razorpay, email, PDFs, AI, MCP |
| `gas-auth-security` | Identity, roles, row-level access, secrets, injection |
| `gas-performance-quotas` | Slow scripts, timeouts, quota errors |
| `gas-testing-debugging` | Local tests on fakes, the staging sandbox, browser checks, common errors |
| `gas-deployment-maintenance` | clasp, versions, deployments, rollback, ownership |
| `gas-workspace-addons` | Build a Card Service add-on/side panel inside Gmail, Calendar, Drive, Docs, Sheets or Slides |
| `gas-docs-drive-automation` | Generate Docs/Slides, mail-merge, export PDF, organize Drive files and sharing |
| `gas-gmail-automation` | Send and process email: search threads, labels, drafts, attachments, quota-safe sending |
| `gas-chat-apps` | Build a Google Chat app (bot): messages, slash commands, cards |
| `gas-workspace-admin` | Automate Workspace admin with the Admin SDK: users, groups, org units, usage/audit reports |
| `gas-advanced-services` | Use advanced Google services (REST API wrappers): enabling, batchUpdate, scopes, subset caveats |
| `gas-data-scale` | Data that outgrows a Sheet: BigQuery, Cloud SQL/JDBC, and when to leave Sheets |
| `gas-sheets-power` | Sheets power features: pivots, conditional formats, data validation, developer metadata, onEdit |
| `gas-migration` | Migrate Rhino→V8, adopt clasp/git, replace deprecated services, rebuild onto the kit |

## The visual-first workflow in 60 seconds

1. Open [previews/index.html](previews/index.html), search for what you want ("approval", "upload", "dashboard", "sign in", "branding").
2. Open a component: watch the demo at sidebar/phone/tablet/desktop widths, read the ten questions (what it is, when to use it, services, files, how to connect it, production changes, limits).
3. Fill in **Use in my project** and copy the generated prompt.
4. Paste it into Claude Code inside your Apps Script project folder. It inspects your project first, proposes a plan, implements, tests and reports what to deploy.

Details and a worked example: [USER-GUIDE.md](USER-GUIDE.md).

## Use the templates without Claude Code

Easiest: generate a project with `node tools/create-app.mjs` (above) — it copies exactly the files your pages need and writes the setup steps. By hand: copy the files you need from [templates/](templates/) into your Apps Script project (via the editor or `clasp push`), edit `APP` in `Config.gs` (name, `BRAND`, `AUTH_MODE`, `HOME_PAGE`), trim `SCHEMAS` and `APP_ROUTES`, run `setupDatabase()` once and `installTriggers()` from the account that should own automations. The order and options are in [skills/gas-project-scaffolding/SKILL.md](skills/gas-project-scaffolding/SKILL.md) and [templates/README.md](templates/README.md).

## Maintain the kit

The catalog's source of truth is `catalog/src/*.mjs`. After editing it (or `mockups/shared/ui.css`, `ui.js`, `charts.js`, a mockup, a skill's description, or the prompt template), regenerate everything:

```powershell
node tools/build-catalog.mjs          # catalog/*.json, reference/*.md, previews/catalog-data.js, templates/frontend/UiKit.html and pages/
node tools/build-standalone.mjs       # dist/gas-kit-standalone.html
node tools/build-catalog.mjs --check  # fails if generated files are stale or a reference is broken
```

Rules for contributors and AI agents: [AGENTS.md](AGENTS.md). Hand-off between sessions: [CONTINUATION.md](CONTINUATION.md).

## Tests

Requires Node.js 22 or newer. No Google account needed.

```powershell
node tests/run-all.mjs              # everything below in one run
node tests/run-all.mjs --external   # also checks that the official documentation URLs respond (network)
node --test "tests/*.test.mjs"      # the test files directly
node tools/sandbox.mjs run-suite    # the production edge-case battery on its own
```

| Suite | What it checks |
|---|---|
| `tests/backend.test.mjs`, `tests/integrations.test.mjs` | The `.gs` templates in a V8 context with in-memory fakes of SpreadsheetApp, LockService, CacheService, PropertiesService, triggers, UrlFetchApp, MailApp, DriveApp and CalendarApp — including a load-order test that shuffles file order, branding, the home page, and the MCP bridge over stdio |
| `tests/modules.test.mjs` | The feature modules on the same fakes, plus checks that every mockup action has a server route and every table a module needs exists; settings validation and logo upload |
| `tests/accounts.test.mjs` | App sign-in: PBKDF2 against Node's reference implementation, temporary passwords and forced change, lockout, reset codes, sessions, both sign-in modes |
| `tests/create-app.test.mjs` | Every blueprint generates a project that loads in any file order, sets up and serves its pages with its branding; scopes follow the pages; option validation and folder safety; a generated app runs its own tests |
| `tests/playbook.test.mjs` | Every JavaScript block of `App Script Skills.md`, loaded in reverse order on the same fakes |
| `tests/production-edge-cases.test.mjs` | The staging sandbox: lock contention, 6-minute cut-offs, webhook replays, upstream outages, quota exhaustion, formula injection, schema drift |
| `tests/static.test.mjs` | Generated files are fresh, JSON and skill structure valid, every relative link resolves, no unsafe HTML patterns, no secrets or real personal data, no top-level cross-file references |
| `tests/browser.test.mjs` | Headless Chrome/Edge: all mockups at 1366 px light and 390 px dark, the catalog and detail pages, the standalone bundle, the frontend templates, branding contrast and live preview, the sign-in and users screens (skipped — not passed — when no browser is installed) |
| `tests/pages.test.mjs` | All 21 production pages rendered with the real server modules: no script errors, no failed calls, no broken values (`undefined`, `NaN`…), branding and navigation present, no horizontal scroll at 390 px; password sign-in end to end on the Users page |

Results of the latest full run and what still needs a Google account: [VALIDATION-REPORT.md](VALIDATION-REPORT.md).

Not covered by local tests — needs a real Google account and deployment: real deployments and `/exec` behaviour, trigger execution and quotas, Drive/Calendar/Docs-to-PDF behaviour, provider webhooks and redirect handling, the external CORS pattern, camera/geolocation inside HTML Service, and for app accounts the real hashing speed and browser-storage behaviour inside HTML Service.

## Requirements and limits

- Apps Script V8 runtime (Rhino no longer runs).
- Node.js 22+ for tests, builds, the generator and clasp v3.
- Chrome or Edge for headless browser checks (optional).
- No API keys or real data are needed for anything in this repository; the mockups use generated people with `example.com` addresses and placeholder phone numbers.

Read [research/limitations.md](research/limitations.md) before promising realtime updates, offline use, sign-in with 2-step verification or for many users, signed webhooks or very large sheets.
