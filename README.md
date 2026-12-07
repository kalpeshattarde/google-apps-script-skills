# Google Apps Script Visual Skills Kit & App Portfolio

An open-source Google Apps Script skill library, visual component catalog, and portfolio of **32 ready-to-deploy business applications**: Sheets tools, sidebars and dialogs, web apps, automations, webhooks, messaging, payments and dashboards — and a generator that turns a blueprint into a new, branded app with its own users and sign-in.

You pick a screen you want from a visual browser (or a whole app type, or start directly from `apps/`), the kit tells you how Apps Script can (or can't) build it, and your AI coding assistant implements it using tested templates.

> **Online overview & 32-app showcase:** Browse the toolkit summary, 9 skill categories, and all 32 open-source business applications at [akceleratehq.com/google-apps-script-skills](https://www.akceleratehq.com/google-apps-script-skills).

- **32 complete Apps Script applications** (`apps/`) built on a shared core framework (`shared/kit/`) with offline interactive previews (`localindex.html`), release packaging, and client template scaffolding (`clients/client-template/`)

- **107 UI components** with honest compatibility for sidebar, dialog, web app and external pages
- **45 interactive mockups** with a mock server, loading/empty/error states and implementation notes
- **27 production pages** generated from the mockups, served by one `doGet` router with role-based navigation
- **10 app blueprints** (starter, CRM, service business, inventory, approvals, client portal, helpdesk, HR, events, membership) and a generator: `node tools/create-app.mjs`
- **16 UI themes** (from Minimal Corporate to Aurora Executive, Champagne Gold, Imperial Velvet and Turbo Carbon) and **12 modular card architectures** in [ui-options/](templates/sharable-app-templates/ui-options/)
- **Company branding** (name, logo, colours, address, tax id, locale, currency) changed by admins in the app — no code changes
- **Users and sign-in**: Google accounts by default, optional app accounts with login ID + password for people without Google accounts
- **51 UI → Apps Script mappings**, **31 capability references**, **42 libraries/services/alternatives**
- **72 specialized skills** + a master skill that routes to them — segregated by use into [9 use-wise categories](SKILL-CATEGORIES.md) (generated from one source, which also drives the in-sheet button panel, the Skills Command Center), standard [Agent Skills](https://agentskills.io/specification), installable in Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot with one command ([AGENT-SETUP.md](AGENT-SETUP.md))
- **Every kind of app and its build flow** — frontend, server code and skills, step by step: [APP-FLOWS.md](APP-FLOWS.md)
- **Tested templates** (backend, data, feature modules, integrations, frontend) and **50 recipes**
- Facts checked against official documentation ([research/sources.md](research/sources.md)); every claim carries a status label (Documented / Kit convention / Community pattern / Unverified)

> The mockups are static HTML with fake data. They show what to build; they are not working Apps Script integrations. Server code runs only after you add it to an Apps Script project and deploy it.

## What it can build

- **New apps for different purposes** — CRMs, bookings, fee collection, inventory, approvals, registrations, attendance, task boards, client portals, dashboards, Sheets tools, background automations, webhook receivers. Generate one from a blueprint in one command (recipe 32), or assemble it from the catalog. Each app is its own project; the kit is the shared toolbox ([PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md)).
- **One app, any company** — app name, company name, logo, brand colour, address, tax id, locale and currency live in **Settings → Branding**; colours are adjusted automatically for readable contrast (recipe 30).
- **People and sign-in** — add people with roles on the Users page; they sign in with their Google account, or with an app account (login ID + password, temporary passwords, reset codes by email) where Google accounts don't work (recipe 31).
- **Changes to existing Apps Script projects** — audit, fix, extend, or rebuild step by step onto the kit's structure (`gas-project-audit`).
- **Not every feature comes pre-built.** The catalog, the templates and the recipes cover the common building blocks; for anything else the skills guide the assistant to build it with the same rules, from Apps Script features that exist.
- **Some things Apps Script can't do** — live push updates, offline apps, logins that need 2-step verification or serve many users, verifying signed webhook headers, very large or busy tables. The catalog marks them and suggests what to use instead ([research/limitations.md](research/limitations.md)).
- **Works in the agent you use.** The skills follow the open Agent Skills format, so Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot load them once installed (`node tools/install-skills.mjs --agent all`, [AGENT-SETUP.md](AGENT-SETUP.md)). The kit was built and tested with Claude Code; for the other agents the install folders follow their documentation and the installer is tested, but the skills have not yet been exercised inside each of those agents. Chat-only assistants can use the Markdown files as context ([PROMPT-GUIDE.md](PROMPT-GUIDE.md#1-which-tool-and-how-it-uses-the-kit)).

## Start here

| I want to… | Open |
|---|---|
| Create a new branded app (CRM, bookings, inventory, approvals, portal…) | [recipes/32-new-app-from-blueprint.md](recipes/32-new-app-from-blueprint.md) — or run `node tools/create-app.mjs --list` |
| Explore the web overview & 32-app guide online | [akceleratehq.com/google-apps-script-skills](https://www.akceleratehq.com/google-apps-script-skills) |
| Browse components visually | [previews/index.html](previews/index.html) — double-click it; no server or install needed |
| Plan a new app and see its permissions first | The catalog's **New project** tab: blueprint, ordered pages, per-page titles and access, company and deployment settings → server files, tables, Google permissions, Script Properties, triggers and the `create-app` command to copy |
| Get a full build prompt for an AI agent | The same tab, step 8: a **project prompt** in Markdown (copy or download): your goal, rules and non-goals, every page with its server actions, every table with its fields, the build steps with exact commands, the skills in order and the checks for "done". From the command line: `node tools/create-app.mjs --blueprint <id> --name "<App>" --brief app-brief.md` |
| Everything in one offline file (catalog, mockups, docs) | [dist/gas-kit-standalone.html](dist/gas-kit-standalone.html) |
| The app maker on its own page (saved projects, examples, simple/advanced setup, table templates or a table from a spreadsheet, field rules, labels, formats and order, links between tables, sample rows, list or card pages, page icons, project prompt, answers file) | [previews/app-maker.html](previews/app-maker.html), or offline in one file: [dist/gas-app-maker.html](dist/gas-app-maker.html) |
| Change the app's name, logo, colours or currency | [recipes/30-company-branding.md](recipes/30-company-branding.md) |
| Add users, or let people sign in with an ID and password | [recipes/31-password-sign-in.md](recipes/31-password-sign-in.md) |
| Learn the workflow step by step | [USER-GUIDE.md](USER-GUIDE.md) |
| Write prompts that get good results (any AI tool) | [PROMPT-GUIDE.md](PROMPT-GUIDE.md) |
| Set up and organise my own app projects | [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md) |
| Use the kit from Claude Code, Codex, Antigravity, Gemini CLI, Cursor or Copilot | [Install](#install-for-your-ai-agent) below, details in [AGENT-SETUP.md](AGENT-SETUP.md) |
| See what kinds of apps I can build, and the steps for each | [APP-FLOWS.md](APP-FLOWS.md) |
| Know how the kit compares with what Google offers today | [research/google-ecosystem-review.md](research/google-ecosystem-review.md) |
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

The generator works out the modules, tables, integrations and OAuth scopes from the pages you choose, writes a clasp-ready project (`src/`, `README.md` with setup steps, `AGENTS.md` for any AI agent plus a one-line `CLAUDE.md`, local tests) and never writes inside the kit or over existing work. Use `--pages` to choose and order pages, `--add` for optional modules or integrations, `--access` / `--execute-as` for deployment settings, and `--standalone` when the app is not bound to a spreadsheet. The browser app maker also supports page-specific titles, sections and stricter minimum roles, reusable own-table pages, editable field rules, saved/duplicated projects and example starting points. Then `cd ..\acme-crm`, `node --test "tests/*.test.mjs"`, and follow its README (`clasp push`, `setupDatabase`, deploy, **Settings → Branding**).

## What's inside

| Folder / file | Contents |
|---|---|
| [SKILL.md](SKILL.md) | Master skill `google-apps-script`: routing table, 11 platform rules, resource map |
| [skills/](skills/) | 72 specialized skills (see the table below; by use in [SKILL-CATEGORIES.md](SKILL-CATEGORIES.md)) |
| [previews/](previews/) | Visual catalog: search, filters, detail pages with live demos, prompt generator |
| [mockups/](mockups/) | 45 standalone mockups; shared design system in [mockups/shared/](mockups/shared/) |
| [templates/](templates/README.md) | `backend/` (Config, Utils, Branding, Validate, Auth, Log, Db, Http, Api, Jobs, Triggers, Webhook, WebApp, Migrations, EventBus, WebhooksOut, DbSharding, SheetsPower, I18n), `data/` (Schemas, AppRoutes), `modules/` (the server side of the mockups: Ops, Payments, People, Settings, Notifications, Portal, Inventory, Analytics, Campaigns, Forms, Accounts, Helpdesk, HR, Events, Images, WaPanel), `integrations/` (WhatsApp, OpenWA, Razorpay, Stripe, Shopify, Slack, Twilio, Messaging, Reports, PdfEngine, DriveFiles, GmailSync, CalendarSync, FormsBridge, ExcelBridge, OAuth2Client, AiClient, AiTools, AgentApi, MCP bridge), `edge/` (worker.js, sse-relay.js), `frontend/` (Index, App, Sidebar, AppShell, generated UiKit, 27 generated pages) |
| [sharable-app-templates/](sharable-app-templates/README.md) | Sharable business app templates with 1-click `/copy` links, self-bootstrapping schemas, dynamic ID discovery, and embedded `usersetup.html` visual guides |
| [recipes/](recipes/README.md) | 50 task recipes with complete code, scopes, tests and failure modes |
| [SKILL-AND-RECIPE-GUIDE.md](SKILL-AND-RECIPE-GUIDE.md) | Decision matrix: when to use which skill or recipe |
| [tools/](tools/) | `install-skills.mjs` (skills for any AI agent), `create-app.mjs` (new app from a blueprint), `sheet-intake.mjs` (an uploaded spreadsheet → column dictionary → app; old data migration), `gas-local.mjs` (local deployment emulator), `live-check.mjs` (check a real deployment), `deploy-app.mjs` (clasp deployment wizard), `gas-cli.mjs`, `sandbox.mjs` (staging and fault-injection CLI), `security-scan.mjs`, `build-catalog.mjs`, `build-standalone.mjs`, `build-standalone-mockups.mjs`, `screenshot.mjs` |
| [AGENT-SETUP.md](AGENT-SETUP.md), [APP-FLOWS.md](APP-FLOWS.md) | Using the skills in each AI agent; every kind of app with its frontend, code and skill steps |
| [catalog/](catalog/) | Machine-readable JSON (generated from `catalog/src/*.mjs`) |
| [reference/](reference/) | The same catalogs as Markdown |
| [research/](research/) | Sources, compatibility, limitations, audit of the original, market patterns |
| [tests/](tests/) | Node tests on in-memory Apps Script fakes; headless-browser helpers; the staging sandbox |
| [backup/](backup/) | Untouched copy of the original `App Script Skills.md` |
| [APPS Portfolio (`apps/`)](docs/PORTFOLIO.md) | 32 ready-to-use business apps (CRM, invoicing, booking, academy, inventory, password vault, outreach, and more) with shared core modules in [shared/](shared/README.md) and release/deployment tooling in [deployment/](deployment/README.md) |
| [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) | Contributor guidelines, repository validation, and security hygiene rules |

## Install for your AI agent

One command installs all 73 skills (the master `google-apps-script` + 72 `gas-*`) where each agent looks for them — links by default, so kit updates apply at once. Works on Windows (directory junctions, no admin rights), macOS and Linux.

```powershell
node tools/install-skills.mjs --agent all --dry-run   # show what would change
node tools/install-skills.mjs --agent all             # claude, codex, antigravity, gemini, cursor, copilot
node tools/install-skills.mjs --agent all --check     # verify later
```

Choose agents with `--agent claude,codex,antigravity`; one project only with `--scope project --project ..\my-app`; real copies for sandboxes with `--mode copy`; undo with `--uninstall`. Where each agent looks, how to call a skill there, and troubleshooting: [AGENT-SETUP.md](AGENT-SETUP.md).

### From npm, without cloning

```powershell
npx google-apps-script-skills install --agent all --dry-run
npx google-apps-script-skills install --agent all
npx google-apps-script-skills create --blueprint crm --name "Acme CRM" --out ./acme-crm
```

Run from npm, the installer makes copies instead of links (npx keeps packages in a cache folder that npm may clear). For an install you update in place, use `npm install -g google-apps-script-skills`, then `gas-skills install --agent all`; after `npm update -g google-apps-script-skills`, run the same install command again to refresh the copies. Every option from the commands above works after `install` or `create`.

### Option A — personal skill (Claude Code)

`node tools/install-skills.mjs --agent claude` links the master skill and the 72 skills into `~/.claude/skills/`, so each is a command: `/google-apps-script`, `/gas-project-audit`, `/gas-app-blueprints`, … — or just ask an Apps Script question and the master skill routes it.

An older manual install (a junction named `google-apps-script` in `~/.claude/skills` pointing at the kit) still works and is recognised by the installer.

### Option B — plugin

All 72 skills as `/gas:<skill-name>`.

The kit contains a plugin manifest at `.claude-plugin/plugin.json` with the name `gas`. Start Claude Code with the kit as a plugin directory:

```powershell
claude --plugin-dir "<path to the kit folder>"
```

Skills are then available as `/gas:gas-project-audit`, `/gas:gas-app-blueprints`, and so on. The repository also contains `.claude-plugin/marketplace.json`, so anyone with access to it on GitHub can run `/plugin marketplace add kalpeshattarde/google-apps-script-skills` and `/plugin install gas@gas-kit`. Use option A or B, not both, or every skill appears twice.

### The skills

| Skill | Use it to |
|---|---|
| `gas-skill-recipe-guide` | Decide when to use which skill or recipe for any app, template, feature, or runtime obstacle |
| `gas-app-blueprints` | Start a new, branded app from a blueprint with `tools/create-app.mjs` (pages → modules, tables, scopes) |
| `gas-sharable-app-templates` | Create copyable business app templates with 1-click `/copy` links, self-bootstrapping schemas, dynamic ID discovery, and embedded `usersetup.html` visual guides |
| `gas-offline-sync-templates` | Build offline-first app templates: local browser storage mutation queues, connection status pills (Synced / Syncing / Not synced), 30s retry loops, and LockService batch flush |
| `gas-approval-workflow-templates` | Multi-step business approval workflow templates: state machine transitions, one-click email approvals with tamper-proof HMAC tokens, audit history logging, and escalation triggers |
| `gas-business-expense-templates` | Financial expense tracking and tax ledger templates: GST 2.0 multi-slab calculation, CGST/SGST vs IGST deduction from GSTINs, Input Tax Credit (ITC) eligibility analyzer, and vendor memory |
| `gas-doc-merge-templates` | Document and certificate generation templates merging Sheet rows into Google Docs and Slides with dynamic placeholders, batch PDF export, and Drive archiving |
| `gas-booking-calendar-templates` | Self-service appointment scheduling and calendar sync templates with live slot calculation via CalendarApp, buffer times, and Google Meet integration |
| `gas-sales-crm-templates` | Sales CRM and visual pipeline templates with lead intake deduplication, multi-stage deal flow boards, weighted revenue forecasting, and follow-up alerts |
| `gas-company-setup-wizard` | Decouple administrative company profile setup from the everyday app frontend with an isolated in-sheet modal configuration dialog (legal name, tax IDs, banking, brand tokens) |
| `gas-sheet-to-app` | Build an app on an uploaded spreadsheet: profile it, define every column, decide with the owner whether the rows are production or dummy data |
| `gas-data-migration` | Move old sheet data in without losing context: old keys on records, notes, every row archived, dry run with totals, re-runs, rollback |
| `gas-business-app-architect` | Orchestrate a complete business app plan and coordinate existing/specialized skills |
| `gas-business-ai-agent` | Build a permission-aware AI assistant with safe, allowlisted business tools |
| `gas-automated-reporting` | Create scheduled, traceable business reports from deterministic metrics |
| `gas-responsive-app-builder` | Build and verify responsive HTML Service UI across declared device viewports |
| `gas-production-readiness` | Gate releases with test evidence, security, operations and live-verification status |
| `gas-business-data-modeling` | Model entities, validation, ownership, auditing and safe migrations |
| `gas-business-workflow-engine` | Implement business-state transitions, approvals and resumable jobs |
| `gas-app-branding` | Change app/company name, logo, colours, address, tax id, locale and currency; remove hard-coded company details |
| `gas-image-urls` | Pictures: upload a photo (resized in the browser), get a private or public link, show pictures by URL on pages (`UI.image`) |
| `gas-user-accounts` | Add people and roles; choose Google sign-in or app accounts (ID + password, reset codes, temporary passwords) |
| `gas-project-audit` | Inspect an existing project, rank problems, make the smallest safe fix (with `audit-checklist.md`) |
| `gas-project-scaffolding` | Start a project that fits no blueprint: requirements, architecture choice, schema, templates, first deploy |
| `gas-ui-ux-builder` | Build a feature from a mockup or component (visual-first workflow) |
| `gas-visual-component-selector` | Find the right UI pattern and check it works where you need it |
| `gas-html-service` | Sidebars, dialogs, web app pages, templates, `google.script.run` |
| `gas-frontend-quality` | Pages without errors: the HtmlService error catalogue, `tools/page-check.mjs` (every page of an app as each role, 1366 and 390 px) and page errors reported to the app's log |
| `gas-sheets-database` | Sheets as a database: schemas, CRUD, pagination, imports, locks |
| `gas-forms-workflows` | Google Forms, HTML forms, registrations, approvals, uploads |
| `gas-dashboard-builder` | KPIs, charts, filters, aggregation and caching |
| `gas-automation-engine` | Triggers, schedules, long jobs, queues |
| `gas-api-integrations` | HTTP APIs, webhooks, WhatsApp, Razorpay, email, PDFs, AI, MCP |
| `gas-whatsapp-automatechats` | Automate Chats WhatsApp API messaging, WATI migration, broadcast campaigns, delivery tracking, and settling stranded sending rows |
| `gas-whatsapp-openwa` | WhatsApp through an OpenWA gateway you host: the WhatsApp page (chats, replies, number check), safe-sending rules the server enforces, polling instead of webhooks, troubleshooting by session state |
| `gas-festival-greetings` | Festival, holiday, birthday, and periodic calendar greetings with audience segmentation and anti-duplicate dispatch |
| `gas-template-forms` | Dynamic Google Forms generated from WhatsApp/email templates with self-healing repairs and submit triggers |
| `gas-tiered-reminders` | Progressive multi-tier payment, invoice, and renewal reminders with integer-day state machine and webhook reconciliation |
| `gas-auth-security` | Identity, roles, row-level access, secrets, injection |
| `gas-security-review` | Review a project (often AI-written) against the OWASP Top 10:2025: plan/build/review modes, Apps Script checklist, findings with fix and test |
| `gas-performance-quotas` | Slow scripts, timeouts, quota errors |
| `gas-testing-debugging` | Local tests on fakes, the staging sandbox, browser checks, common errors |
| `gas-deployment-maintenance` | clasp, versions, deployments, rollback, ownership |
| `gas-google-sites` | Deploy and embed web apps on modern Google Sites (`ALLOW_EMBED`, `/exec` Embed URL / Full page embed, custom domains, access matching, clickjacking safety) |
| `gas-web-app-access` | One deployment for many people: who has access, "Sorry, unable to open the file", `/dev` links, several Google accounts in one browser, copied projects, the app's ids pinned in Script Properties |
| `gas-clasp` | clasp 3: sign-in, create/clone without overwriting a project, push/pull, logs, run-function, MCP and Claude Code plugin, 2.x names, errors |
| `gas-workspace-addons` | Build a Card Service add-on/side panel inside Gmail, Calendar, Drive, Docs, Sheets or Slides |
| `gas-docs-drive-automation` | Generate Docs/Slides, mail-merge, export PDF, organize Drive files and sharing |
| `gas-gmail-automation` | Send and process email: search threads, labels, drafts, attachments, quota-safe sending |
| `gas-chat-apps` | Build a Google Chat app (bot): messages, slash commands, cards |
| `gas-workspace-admin` | Automate Workspace admin with the Admin SDK: users, groups, org units, usage/audit reports |
| `gas-advanced-services` | Use advanced Google services (REST API wrappers): enabling, batchUpdate, scopes, subset caveats |
| `gas-data-scale` | Data that outgrows a Sheet: BigQuery, Cloud SQL/JDBC, and when to leave Sheets |
| `gas-sheets-power` | Sheets power features: pivots, conditional formats, data validation, developer metadata, onEdit |
| `gas-migration` | Migrate Rhino→V8, adopt clasp/git, replace deprecated services, rebuild onto the kit |
| `gas-deployment-emulator` | Rehearse a deployment on your computer — `/exec` and `/dev`, versions, `google.script.run`, webhooks through Google's redirect, the Execution API, triggers, access rules — then check the real one |
| `gas-reverse-engineering` | Reverse engineer sheets, complex formulas, legacy scripts, or third-party web apps/APIs into clean specs and apps (Understand-Anything & REA) |
| `gas-idea-to-architecture` | Transform raw startup and business ideas into complete Apps Script architectures, data models, UI flows, and execution plans within quotas |
| `gas-portfolio-manager` | Manage, audit, sync, and deploy a multi-app Apps Script portfolio with shared framework modules, manifests, and synthetic demo seeders |
| `gas-cold-email-engine` | High-volume cold email outreach, RFC 2822 email threading (In-Reply-To/References), Hostinger REST API / SMTP gateway bypass for daily quotas, 2-way reply classification with quote stripping, and timezone gating |
| `gas-encrypted-vault` | AES-256 encrypted in-sheet secret and password vaults, PBKDF2 key derivation, Encrypt-then-MAC HMAC-SHA256, granular RBAC, instant session suspension, immutable audit logs with redacted secrets, and automated Google Drive encrypted backups |
| `gas-client-onboarding-and-release` | Client credential governance, 10 golden rules of credential safety, least-privilege file sharing, Script Properties secrets, 4-tier deployment environments (DEV, DEMO, LIVE, TEMPLATE), selective client repository updates, release packaging, and handover checklists |
| `gas-fleet-app-migration` | Migrate standalone Google Apps Script repositories into structured multi-app monorepos without downtime or data leaks, automated provenance tracking, credential scrubbing, and synthetic test fixture replacement |
| `gas-ai-copywriter` | High-converting AI cold copy generation across 12 B2B niches, strict anti-AI linting (no em dashes, DMs < 50 words), dynamic token merging, and daily API budget guards |
| `gas-lead-finder-ingestion` | Multi-source B2B lead ingestion (IndiaMart, Apollo, webhooks, CSV), phone E.164 normalization, deduplication, and suppression gates |
| `gas-qr-attendance` | Dynamic tamper-proof HMAC QR badge generation, native browser camera scanner in HtmlService, real-time attendance ledger, and offline sync |
| `gas-quote-to-invoice` | Reviewed GST inputs, quote approval, invoice snapshots, retry-safe numbering, partial payments, PDF download and receivables aging (Day 6 starter) |
| `gas-codebase-mental-model` | Generate visual mental models, architectural topology diagrams (Mermaid), and entity knowledge graphs for Apps Script projects |
| `gas-blackbox-disassembler` | Disassemble black-box formulas (ARRAYFORMULA/LAMBDA), unknown SaaS webhooks, and monolithic functions into clean V8 code |
| `gas-saas-billing-and-subscriptions` | SaaS subscription lifecycle state machine (TRIAL → ACTIVE → PAST_DUE → SUSPENDED), seat limits, feature entitlements, 7-day grace periods, and payment gateway webhook sync |
| `gas-multitenant-sharding` | Multi-tenant architecture for Google Apps Script: row-level tenant partitioning, physical spreadsheet-per-tenant sharding via DbSharding.gs, automated template provisioning, and cross-tenant rollups |
| `gas-marketing-content-planner` | Marketing content planner: content calendar with statuses (Idea, Draft, Approved, Published), leads-by-source rollup and campaign budget with cost per lead; tracking, not publishing or attribution |

> **Looking for skills by use case?** Browse the complete **[9 Use-Wise Categories Matrix](SKILL-CATEGORIES.md)** (Development, Production, Template with Dummy Data, Sharable Template, Portfolio, Edit Existing, Personal Dev, New Idea, Reverse Engineer).

## Test like a real deployment, without Google

```powershell
node tools/gas-local.mjs serve --project ..\acme-crm                 # dashboard: http://127.0.0.1:8484/__gas/
node tools/gas-local.mjs deploy --project ..\acme-crm --description "v1"
node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec   # after a real deploy
```

The emulator serves your project like an Apps Script deployment: web app URLs for each version and for the saved code, real pages talking to the server, webhooks answered through a one-time redirect, the Execution API, triggers on demand or on a clock, and who-may-open-what from `appsscript.json` — with an execution log, the sheets' data and an outbox on a dashboard. It runs on the kit's in-memory fakes and never contacts Google or anyone else, so it rehearses a deployment but doesn't replace checking the real one ([recipe 33](recipes/33-local-deployment-emulator.md)).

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
node tools/build-standalone.mjs       # dist/gas-kit-standalone.html + dist/gas-app-maker.html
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
| `tests/pages.test.mjs` | All 27 production pages rendered with the real server modules: no script errors, no failed calls, no broken values (`undefined`, `NaN`…), branding and navigation present, no horizontal scroll at 390 px; password sign-in end to end on the Users page |
| `tests/gas-local.test.mjs` | The deployment emulator: event object, one-time redirects, reserved parameters, access and identity per manifest, versions vs saved code, `google.script.run` and `scripts.run` contracts, time limit, fresh globals, triggers, fixtures, generated apps end to end, a page in headless Chrome, `live-check` against it |
| `tests/install-skills.test.mjs` | The skill installer: every agent's folders, links and marked copies, `--check`, never touching folders it did not create, project scope |
| `tests/edge.test.mjs` | The edge-worker relays in `templates/edge/` (signature checks, Slack handshake, server-sent events) |

Results of the latest full run and what still needs a Google account: [VALIDATION-REPORT.md](VALIDATION-REPORT.md).

Not covered by local tests — needs a real Google account and deployment (the emulator rehearses these against documented behaviour, but only a real deployment proves them): real deployments and `/exec` behaviour, trigger execution and quotas, Drive/Calendar/Docs-to-PDF behaviour, provider webhooks and redirect handling, the external CORS pattern, camera/geolocation inside HTML Service, and for app accounts the real hashing speed and browser-storage behaviour inside HTML Service.

## Requirements and limits

- Apps Script V8 runtime (Rhino no longer runs).
- Node.js 22+ for tests, builds, the generator and clasp v3.
- Chrome or Edge for headless browser checks (optional).
- No API keys or real data are needed for anything in this repository; the mockups use generated people with `example.com` addresses and placeholder phone numbers.

Read [research/limitations.md](research/limitations.md) before promising realtime updates, offline use, sign-in with 2-step verification or for many users, signed webhooks or very large sheets.
