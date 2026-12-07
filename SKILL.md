---
name: google-apps-script
description: Master guide for Google Apps Script work (Sheets automations, sidebars/dialogs, web apps, triggers, webhooks, WhatsApp/email, payments, dashboards, branded apps from blueprints, user accounts and sign-in). Routes to specialized gas-* skills, a visual UI catalog, tested templates and recipes. Use for any Apps Script, clasp, appsscript.json or HtmlService task.
---

# Google Apps Script kit — master skill

Kit root: this skill's own folder — the `google-apps-script-skills` repo, or `google-apps-script/` in an installed skill pack ([AGENT-SETUP.md](AGENT-SETUP.md)); paths below are relative to it. Facts below were verified against official docs on **2026-10-17** (Apps Script release notes re-checked **2026-10-21**); quotas and APIs change — re-check `research/sources.md` links for anything critical.

## Route the task

| The user wants to… | Load | Then use |
|---|---|---|
| Work on an existing Apps Script project (fix, extend, review) | `skills/gas-project-audit/SKILL.md` | `skills/gas-project-audit/audit-checklist.md` |
| Decide which skill or recipe to use for any app, template, feature or runtime obstacle | `skills/gas-skill-recipe-guide/SKILL.md` | `SKILL-AND-RECIPE-GUIDE.md`, decision matrix |
| Plan a complete business application across modules and specialist skills | `skills/gas-business-app-architect/SKILL.md` | blueprint generator + specialist skills |
| Add a governed AI assistant or business tool-using agent | `skills/gas-business-ai-agent/SKILL.md` | `AiClient.gs`, `AiTools.gs`, `AgentApi.gs`, recipe 25 |
| Generate and deliver scheduled business reports | `skills/gas-automated-reporting/SKILL.md` | `Analytics.gs`, `PdfEngine.gs`, `Jobs.gs`, reporting recipes |
| Make an app responsive across phones, tablets, laptops and desktops | `skills/gas-responsive-app-builder/SKILL.md` | shared UI, production pages, screenshot/browser tooling |
| Review whether an app is ready for a pilot or production | `skills/gas-production-readiness/SKILL.md` | tests, security scan, emulator and live-check |
| Design business entities, relationships and safe schema migrations | `skills/gas-business-data-modeling/SKILL.md` | `Schemas.gs`, `Db.gs`, migration recipes |
| Implement approvals, state transitions and reliable business workflows | `skills/gas-business-workflow-engine/SKILL.md` | `Jobs.gs`, `Triggers.gs`, feature modules |
| A new app for a common purpose (CRM, bookings, inventory, approvals, client portal) or a general branded app | `skills/gas-app-blueprints/SKILL.md` | `tools/create-app.mjs`, recipe 32 |
| Create shareable business app templates with 1-click "Make a copy" links and guide files | `skills/gas-sharable-app-templates/SKILL.md` | template generator, copy links, `usersetup.html`, recipe 50 |
| Build offline-first app templates with local queues, connection status pills and background batch sync | `skills/gas-offline-sync-templates/SKILL.md` | `OfflineQueue.html`, recipes 06, 09 |
| Multi-step business approval workflow templates with tamper-proof HMAC email action links and audit trail | `skills/gas-approval-workflow-templates/SKILL.md` | `ApprovalEngine.gs`, recipes 09, 16 |
| Business expense tracking and tax ledger templates with GST 2.0 multi-slab math, ITC analyzer and vendor memory | `skills/gas-business-expense-templates/SKILL.md` | Day 02 example, recipes 02, 09 |
| Document and certificate generation templates merging Sheet rows into Google Docs and Slides with batch PDF export | `skills/gas-doc-merge-templates/SKILL.md` | `DocMergeEngine.gs`, recipes 15, 16 |
| Self-service appointment scheduling and calendar sync templates with live slot calculation and Meet links | `skills/gas-booking-calendar-templates/SKILL.md` | `CalendarBookingEngine.gs`, recipes 09, 16 |
| Sales CRM and visual pipeline templates with lead deduplication, stage forecasting, and follow-up alerts | `skills/gas-sales-crm-templates/SKILL.md` | recipes 02, 09, 11 |
| Decouple administrative company profile setup from the everyday app frontend with an isolated in-sheet modal configuration dialog | `skills/gas-company-setup-wizard/SKILL.md` | `CompanySetup.gs`, `CompanySetup.html`, recipe 30 |
| An app built on an uploaded spreadsheet (.xlsx/.csv): define every column, decide production vs dummy data | `skills/gas-sheet-to-app/SKILL.md` | `tools/sheet-intake.mjs`, recipe 39 |
| Move old or production sheet data into an app without losing context (old keys, notes, archive, rollback) | `skills/gas-data-migration/SKILL.md` | `templates/data/LegacyMigration.gs`, recipe 39 |
| Start a new project that fits no blueprint | `skills/gas-project-scaffolding/SKILL.md` | `templates/` |
| Build a feature from a picture/mockup/"something like X" | `skills/gas-ui-ux-builder/SKILL.md` | `previews/index.html`, `catalog/components.json` |
| Choose which UI pattern fits a need | `skills/gas-visual-component-selector/SKILL.md` | `reference/components.md` |
| Sidebars, dialogs, web app pages, templates, google.script.run | `skills/gas-html-service/SKILL.md` | recipes 04–06 |
| A page shows errors; check every page before a release (each role, phone width); page errors in the app's log | `skills/gas-frontend-quality/SKILL.md` | `tools/page-check.mjs`, `UI.errors` |
| Sheets as a database, CRUD, schemas, imports | `skills/gas-sheets-database/SKILL.md` | recipes 01–03, 09, 22 |
| Google Forms, HTML forms, approvals, registrations | `skills/gas-forms-workflows/SKILL.md` | recipe 27 |
| KPIs, charts, analytics | `skills/gas-dashboard-builder/SKILL.md` | recipe 23 |
| Triggers, schedules, long jobs, queues | `skills/gas-automation-engine/SKILL.md` | recipes 10, 11, 18 |
| External APIs, webhooks, WhatsApp, Razorpay, AI, MCP | `skills/gas-api-integrations/SKILL.md` | recipes 12–16, 25, 28 |
| Automate Chats WhatsApp messaging, WATI migration, broadcast campaigns, delivery tracking | `skills/gas-whatsapp-automatechats/SKILL.md` | `AutomateChats.gs`, recipe 38 |
| WhatsApp through a self-hosted OpenWA gateway: read and answer chats from the app, ban-risk rules, polling | `skills/gas-whatsapp-openwa/SKILL.md` | `OpenWA.gs`, `WaPanel.gs`, page `WhatsApp`, recipe 40 |
| Festival, holiday, anniversary, and recurring calendar greetings with audience segmentation | `skills/gas-festival-greetings/SKILL.md` | `AutomateChats.gs`, recipe 10 |
| Dynamic Google Forms generated from WhatsApp/email templates with self-healing repairs | `skills/gas-template-forms/SKILL.md` | recipe 27 |
| Progressive multi-tier payment and overdue reminders with integer-day state machine | `skills/gas-tiered-reminders/SKILL.md` | `AutomateChats.gs`, recipes 09, 13 |
| Company name, logo, colours, currency/locale; remove hard-coded company details | `skills/gas-app-branding/SKILL.md` | recipe 30 |
| Pictures: upload a photo and get a link, product photos, avatars, picture fields shown by URL | `skills/gas-image-urls/SKILL.md` | recipe 36 |
| Add users, roles, login with ID + password, portals for people without Google accounts | `skills/gas-user-accounts/SKILL.md` | recipes 24, 31 |
| Identity, roles, secrets, XSS/injection, scopes | `skills/gas-auth-security/SKILL.md` | recipe 24 |
| Security review of a project (often AI-written) against the OWASP Top 10:2025, with findings, fixes and tests | `skills/gas-security-review/SKILL.md` | `owasp-2025-checklist.md`, `tools/security-scan.mjs` |
| Slow scripts, quota errors, "exceeded maximum execution time" | `skills/gas-performance-quotas/SKILL.md` | `research/limitations.md` |
| Tests, debugging, error messages | `skills/gas-testing-debugging/SKILL.md` | recipe 20, `tests/` |
| clasp, deployments, versions, rollback, ownership | `skills/gas-deployment-maintenance/SKILL.md` | recipe 21 |
| People cannot open the web app ("Sorry, unable to open the file"), one deployment for many people, several Google accounts in one browser, /exec vs /dev links, copied projects | `skills/gas-web-app-access/SKILL.md` | recipe 21, `tools/live-check.mjs` |
| clasp 3 itself: install and sign-in, create/clone safely, push/pull, logs, run-function, MCP and the Claude Code plugin, 2.x names, errors | `skills/gas-clasp/SKILL.md` | `DOC.clasp`, recipe 21 |
| Try the app like a real deployment without Google (/exec vs /dev, webhooks and redirects, access rules, Execution API, triggers), or check a live deployment | `skills/gas-deployment-emulator/SKILL.md` | `tools/gas-local.mjs`, `tools/live-check.mjs`, recipe 33 |
| Deploy and embed an Apps Script web app on Google Sites (`ALLOW_EMBED` / `XFrameOptionsMode.ALLOWALL`, Embed URL vs Full page embed, custom domains, deprecated Sites API note) | `skills/gas-google-sites/SKILL.md` | `WebApp.gs`, `Config.gs`, `tools/live-check.mjs`, recipe 21 |
| A side panel/add-on inside Gmail, Calendar, Drive, Docs, Sheets or Slides (Card Service) | `skills/gas-workspace-addons/SKILL.md` | `DOC.addonsOverview`, `DOC.cardService` |
| Generate Docs/Slides, mail-merge, export PDF, organize Drive files and sharing | `skills/gas-docs-drive-automation/SKILL.md` | recipes 15, 22 |
| Send/process email, search threads, labels, drafts, attachments | `skills/gas-gmail-automation/SKILL.md` | recipe 16 |
| A chatbot/assistant inside Google Chat (messages, slash commands, cards) | `skills/gas-chat-apps/SKILL.md` | `DOC.chatAppsScript` |
| Manage Workspace users/groups/org units, or usage/audit reports (Admin SDK) | `skills/gas-workspace-admin/SKILL.md` | `DOC.adminDirectory`, `DOC.adminReports` |
| Use an advanced Google service (Sheets/Drive/Docs/Calendar/BigQuery… REST API wrappers) | `skills/gas-advanced-services/SKILL.md` | `DOC.advancedServices` |
| Data outgrowing a Sheet: BigQuery, Cloud SQL/JDBC, when to leave Sheets | `skills/gas-data-scale/SKILL.md` | `DOC.bigquery`, `DOC.jdbc` |
| Sheets power features: pivots, conditional formats, data validation, developer metadata, onEdit | `skills/gas-sheets-power/SKILL.md` | `DOC.sheetsAdvanced`, `DOC.developerMetadata` |
| Migrate Rhino→V8, adopt clasp/git, replace deprecated services, rebuild onto the kit | `skills/gas-migration/SKILL.md` | `DOC.v8Migration`, recipe 21 |
| Workspace Studio steps (template, recipe 34) and starters (template, recipe 37), smart-chip link previews (template), Looker Studio connectors (template: `gas-dashboard-builder`) | `skills/gas-workspace-addons/SKILL.md` (add-on surfaces) | `research/google-ecosystem-review.md`, `DOC.workspaceStudio`, `DOC.studioBuildStarter`, `DOC.linkPreviews`, `DOC.lookerConnectors` |
| Reverse engineer any Google Sheet, complex formulas, legacy script, or third-party web app/API into clean specs and apps (Understand-Anything & REA) | `skills/gas-reverse-engineering/SKILL.md` | `tools/sheet-intake.mjs`, `templates/backend/` |
| Transform a new raw business/startup idea into a full Apps Script architecture, data model, and execution roadmap | `skills/gas-idea-to-architecture/SKILL.md` | `tools/create-app.mjs`, `templates/backend/Config.gs` |
| Manage, audit, sync, and deploy a multi-app Apps Script portfolio with shared framework modules, manifests, and client templates | `skills/gas-portfolio-manager/SKILL.md` | `deployment/manifests/apps.json`, `tools/sync-shared.mjs` |
| High-volume cold email outreach, RFC 2822 email threading, external REST mail gateways (Hostinger API), quote-stripping reply classification, and timezone gating | `skills/gas-cold-email-engine/SKILL.md` | `skills/gas-cold-email-engine/` |
| AES-256 encrypted in-sheet secret & password vaults, PBKDF2 key derivation, Encrypt-then-MAC, granular RBAC, immutable audit logging, and Drive backups | `skills/gas-encrypted-vault/SKILL.md` | `skills/gas-encrypted-vault/` |
| Client onboarding, credential governance, least privilege, 4-tier deployment environments (DEV, DEMO, LIVE, TEMPLATE), and client handover checklists | `skills/gas-client-onboarding-and-release/SKILL.md` | `skills/gas-client-onboarding-and-release/` |
| Migrate standalone Apps Script repositories into structured multi-app monorepos without downtime, provenance tracking, and security/PII sanitization | `skills/gas-fleet-app-migration/SKILL.md` | `skills/gas-fleet-app-migration/` |
| High-converting AI cold copy generation across 12 B2B niches, strict anti-AI linting (no em dashes, DMs < 50 words), and token budget guards | `skills/gas-ai-copywriter/SKILL.md` | `skills/gas-ai-copywriter/` |
| Multi-source B2B lead ingestion (IndiaMart, Apollo, webhooks, CSV), phone E.164 normalization, deduplication, and suppression gates | `skills/gas-lead-finder-ingestion/SKILL.md` | `skills/gas-lead-finder-ingestion/` |
| Tamper-proof HMAC QR badge generation, native browser camera scanner in HtmlService, real-time attendance ledger, and offline sync | `skills/gas-qr-attendance/SKILL.md` | `skills/gas-qr-attendance/` |
| 1-click quote conversion, Indian GST 2.0 multi-slab tax math (CGST/SGST/IGST), export LUT bills, itemized Drive PDFs, and A/R aging buckets | `skills/gas-quote-to-invoice/SKILL.md` | `skills/gas-quote-to-invoice/` |
| Generate visual mental models, architectural topology diagrams (Mermaid), and entity knowledge graphs (inspired by Understand-Anything) | `skills/gas-codebase-mental-model/SKILL.md` | `tools/understand-project.mjs` |
| Disassemble black-box formulas (ARRAYFORMULA/LAMBDA), unknown SaaS webhooks, and monolithic functions into clean V8 code (inspired by REA) | `skills/gas-blackbox-disassembler/SKILL.md` | `skills/gas-blackbox-disassembler/` |
| SaaS subscription lifecycle state machine (TRIAL → ACTIVE → PAST_DUE → SUSPENDED), seat limits, feature entitlements, 7-day grace periods, and payment gateway webhook sync | `skills/gas-saas-billing-and-subscriptions/SKILL.md` | `skills/gas-saas-billing-and-subscriptions/` |
| Multi-tenant architecture for Google Apps Script: row-level tenant partitioning, physical spreadsheet-per-tenant sharding via DbSharding.gs, automated template provisioning, and cross-tenant rollups | `skills/gas-multitenant-sharding/SKILL.md` | `templates/backend/DbSharding.gs` |
| Marketing content planner: a content calendar with statuses (Idea → Draft → Approved → Published), a leads-by-source rollup and campaign budget with cost per lead; tracking, not publishing or attribution | `skills/gas-marketing-content-planner/SKILL.md` | `templates/modules/Campaigns.gs`, `templates/modules/Analytics.gs`, recipes 23, 26, 27 |
| Pick a skill by what you are doing (the nine use-wise categories: development, production, template with dummy data, sharable template, portfolio, edit an existing project, development for myself, new idea, reverse engineer), or open the same list as buttons inside Google Sheets | `SKILL-CATEGORIES.md` (generated from `catalog/src/skills.mjs`) | Skills Command Center: `templates/sharable-app-templates/core/SkillPanel.gs` + `SkillPanel.html` (menu → sidebar or dialog), mockup `mockups/navigation/skills-panel.html`, data `catalog/skills.json`, `reference/skills.md` |
| Which kinds of app the kit builds, and the step-by-step flow for each (frontend, code, skills) | — | `APP-FLOWS.md` |

Load a row's skill by reading its file. Where the agent has the skills installed, they can also be called by name — e.g. Claude Code `/gas-project-audit` (plugin: `/gas:gas-project-audit`), Codex `$gas-project-audit`; Antigravity, Gemini CLI, Cursor and Copilot pick a skill from its description ([AGENT-SETUP.md](AGENT-SETUP.md)).

## Non-negotiable platform rules

1. **V8 only.** Rhino stopped running after 2026-01-31. All `.gs` files share one global scope and load in file order: no top-level code that reads another file's constants (`class A extends B`, `const X = Y.z`) — resolve at call time.
2. **Batch I/O.** One `getValues()` per table; write only changed cells (`setValues` on runs). Never `getValue/setValue` in loops. Restore formulas when rewriting blocks.
3. **Short locks.** `LockService.getScriptLock().tryLock()` around read-modify-write, `SpreadsheetApp.flush()` before release, never hold it for minutes (use leases). `tryLock` is a no-op when already held — nested code must not release early.
4. **google.script.run contract.** Only primitives, plain objects/arrays (and a lone `<form>`) cross the boundary — **Date objects fail**; return ISO strings. Functions ending in `_` are private; every other top-level function is callable from any page. Route through one `api(action, payload)` with roles.
5. **Escape everything.** Render data with `textContent`; `<?= ?>` escapes, `<?!= ?>` does not. Strings starting with `= + - @` become formulas in Sheets — store them as text.
6. **Secrets** in Script Properties (write-only from UIs), never in code or logs.
7. **Time zone** from `appsscript.json`; parse inputs with `Utilities.parseDate(text, Session.getScriptTimeZone(), pattern)`.
8. **Web apps:** every code change needs a **new version on the existing deployment** (same `/exec` URL). `doPost` cannot read headers or set status codes; responses go through a 302 redirect.
9. **Identity:** `Session.getActiveUser().getEmail()` is blank in simple triggers, custom functions and most "Execute as me" visitors outside your domain.
10. **Limits that shape designs:** 6 min per execution; 30 s simple triggers/custom functions; 20 triggers/user/script; 30 simultaneous executions per user; MailApp 100 (consumer)/1,500 (Workspace) recipients/day; UrlFetch 20k/100k per day; Properties 9 KB/value; Cache 100 KB/value, ≤6 h.
11. **Know when to leave Apps Script:** realtime push, offline/PWA, logins that need 2-step verification/SSO or serve many users (small portals: app accounts in `templates/modules/Accounts.gs`), header-signed webhooks, heavy traffic or >~50k-row hot tables → see `research/limitations.md`.

## Resource map

| Path | What |
|---|---|
| `templates/backend/` | Tested modules: Config, Utils, Branding, Validate, Auth, Log, Db, Http, Api, Jobs, Triggers, Webhook, WebApp, appsscript.json; optional extras: Migrations, EventBus + WebhooksOut (outbound signed webhooks), DbSharding, I18n, SheetsPower |
| `templates/data/` | `Schemas.gs` (example tables + `setupDatabase`), `AppRoutes.gs` (approvals, booking, kanban, KPIs, registration, uploads, AI copilot) |
| `templates/modules/` | Feature modules = the server side of the mockups: Ops, Payments, People, Settings, Notifications, Portal, Inventory, Analytics, Campaigns, Forms, Helpdesk, HR, Events, Accounts (app sign-in) (routes, jobs, triggers; table in `templates/README.md`) |
| `templates/integrations/` | WhatsApp, Razorpay, Stripe, Shopify, Slack, Twilio, Messaging, Reports and PdfEngine (PDF), DriveFiles, GmailSync, CalendarSync, FormsBridge, ExcelBridge, OAuth2Client, AiClient (Claude/Gemini), AiTools, AgentApi, `mcp-bridge/`; add-on surfaces: StudioSteps, StudioStarters, ChatAddOn, LinkPreviews, LookerConnector |
| `templates/edge/` | Edge relays outside Apps Script: signed-webhook verifier (`worker.js`), server-sent-events relay (`sse-relay.js`) |
| `templates/frontend/` | `Index.html`, `Sidebar.html`, `App.html`, `AppShell.html` (navigation, branding, sign-in gate), generated `UiKit.html` (design system + gasRun + charts + UI.brand + UI.signIn), `pages/` (27 production pages + `KitPages.gs`) |
| `catalog/*.json` | Components, UI→Apps Script mapping, capabilities, integrations (generated from `catalog/src`) |
| `reference/*.md` | Same catalogs as readable Markdown |
| `previews/index.html` | Visual component browser (open in a browser) |
| `dist/gas-kit-standalone.html` | The same browser + all mockups + docs in one offline file (`node tools/build-standalone.mjs`) |
| `mockups/**` | 45 standalone mockups with mock server and implementation notes |
| `recipes/` | 50 task recipes |
| `SKILL-AND-RECIPE-GUIDE.md` | Decision matrix and stage-by-stage guide: when to use which skill or recipe |
| `tools/` | `create-app.mjs` (new branded app from a blueprint), `gas-local.mjs` (local deployment emulator), `live-check.mjs` (check a real deployment), `install-skills.mjs` (these skills for any AI agent), `deploy-app.mjs` (clasp wizard), `sandbox.mjs` (staging and fault-injection CLI), `security-scan.mjs`, `understand-project.mjs` (source graph, offline dashboard, snapshot comparison), catalog/bundle builds, screenshots |
| `APP-FLOWS.md` | Every kind of app the kit builds, with the frontend, code and skill steps for each |
| `AGENT-SETUP.md` | Installing and calling these skills in Claude Code, Codex, Antigravity, Gemini CLI, Cursor, Copilot |
| `research/` | Sources, compatibility, limitations, audit of the original playbook, market patterns |
| `tests/` | Node tests on fakes + headless browser tests (`node tests/run-all.mjs`) |
| `PROJECT-STRUCTURE.md` | Layout for the user's app projects (kit vs project folders, `src/` + clasp, module choice per app type, project `CLAUDE.md` template, rebuilding an existing project) |
| `PROMPT-GUIDE.md` | The app brief structure and prompts per stage and app type — use it to ask the user for missing information |

Always inspect the user's project before adding kit code; adapt names and patterns to what exists.
