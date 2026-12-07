# Skill and Recipe Selection Guide

> **Quick Navigation:**
> - [1. The 8-Stage Development Lifecycle Matrix](#1-the-8-stage-development-lifecycle-matrix)
> - [2. Project Archetype Selector](#2-project-archetype-selector-what-are-you-building)
> - [3. Feature & Capability Lookup](#3-feature--capability-lookup)
> - [4. Problem & Obstacle Diagnostic Map](#4-problem--obstacle-diagnostic-map)
> - [5. Skills-to-Recipes Master Cross-Reference](#5-skills-to-recipes-master-cross-reference)
> - [6. Recipes-to-Skills Directory](#6-recipes-to-skills-directory)

---

## Executive Overview

This kit provides **72 specialized skills** and **50 task recipes**. Choosing the exact right combination prevents over-engineering, avoids Apps Script runtime pitfalls (such as the 6-minute execution limit or multi-account 404 clashes), and ensures enterprise-grade reliability.

### The Core Rule of Thumb

1. **Use a Skill** when you need architectural direction, step-by-step procedures, decision frameworks, or an AI assistant to orchestrate an entire domain (e.g. `gas-business-app-architect`, `gas-sharable-app-templates`, `gas-frontend-quality`).
2. **Use a Recipe** when you need copy-paste tested code patterns, exact function signatures, lock patterns, API configurations, or implementation snippets (e.g. Recipe 09 for concurrency locks, Recipe 10 for batch queues, Recipe 31 for password authentication).

---

## 1. The 8-Stage Development Lifecycle Matrix

Follow this sequential pipeline for any new application or template:

```
[1. Plan & Architect] ➔ [2. Data Modeling] ➔ [3. UI & Screens] ➔ [4. Workflows & Logic]
          ▲                                                                 │
          └───────────────────────────┬─────────────────────────────────────┘
                                      ▼
[5. Integrations & Comms] ➔ [6. Auth & Security] ➔ [7. Testing & Quality] ➔ [8. Deploy & Share]
```

| Stage | What You Are Doing | Primary Skill to Load | Companion Recipe(s) | Primary Templates & Tools |
|---|---|---|---|---|
| **1. Plan & Architect** | Define brief, choose runtime architecture, select blueprint or custom scaffold | `skills/gas-business-app-architect/SKILL.md` (or `skills/gas-app-blueprints/SKILL.md`) | [Recipe 32](recipes/32-new-app-from-blueprint.md) | `tools/create-app.mjs`, `APP-FLOWS.md`, `PROMPT-GUIDE.md` |
| **2. Data Modeling** | Design entity relationships, validations, schema migrations, and sheet intake | `skills/gas-business-data-modeling/SKILL.md` (or `skills/gas-sheet-to-app/SKILL.md`) | [Recipe 01](recipes/01-read-write-sheet-data.md), [02](recipes/02-schema-driven-crud.md), [39](recipes/39-sheet-to-app-and-legacy-migration.md) | `templates/data/Schemas.gs`, `templates/backend/Db.gs`, `tools/sheet-intake.mjs` |
| **3. UI & Screens** | Pick visual components, build responsive pages (mobile 390px, desktop 1366px) | `skills/gas-responsive-app-builder/SKILL.md` (or `skills/gas-ui-ux-builder/SKILL.md`) | [Recipe 04](recipes/04-menus-sidebars-dialogs.md), [05](recipes/05-templated-web-app.md), [06](recipes/06-client-server-calls.md) | `templates/frontend/`, `templates/frontend/UiKit.html`, `mockups/` |
| **4. Workflows & Logic** | Implement state transitions, multi-step approvals, background jobs, and triggers | `skills/gas-business-workflow-engine/SKILL.md` (or `skills/gas-automation-engine/SKILL.md`) | [Recipe 09](recipes/09-locks-concurrency.md), [10](recipes/10-checkpointed-batch-jobs.md), [11](recipes/11-trigger-management.md), [18](recipes/18-job-status-tracking.md) | `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs`, `AppRoutes.gs` |
| **5. Integrations & Comms** | Connect WhatsApp, Razorpay, PDF generation, Email, or Business AI tools | `skills/gas-api-integrations/SKILL.md` (or `skills/gas-business-ai-agent/SKILL.md`) | [Recipe 12](recipes/12-http-retries-pagination.md), [13](recipes/13-webhook-ingestion.md), [15](recipes/15-pdf-reports.md), [16](recipes/16-email-whatsapp-messaging.md), [25](recipes/25-ai-features.md), [38](recipes/38-automatechats-wati-migration.md), [40](recipes/40-whatsapp-openwa-panel.md) | `templates/integrations/`, `AutomateChats.gs`, `OpenWA.gs`, `AiClient.gs`, `Reports.gs` |
| **6. Auth & Security** | Setup Google Accounts, App Accounts (password sign-in), row-level access, OWASP scan | `skills/gas-auth-security/SKILL.md` (or `skills/gas-user-accounts/SKILL.md`) | [Recipe 24](recipes/24-auth-roles-row-security.md), [31](recipes/31-password-sign-in.md) | `templates/backend/Auth.gs`, `templates/modules/Accounts.gs`, `tools/security-scan.mjs` |
| **7. Testing & Quality** | Local unit tests on fakes, page checker across roles/devices, staging sandbox | `skills/gas-frontend-quality/SKILL.md` (or `skills/gas-testing-debugging/SKILL.md`) | [Recipe 20](recipes/20-testing.md), [29](recipes/29-safe-testing-sandbox-edge-cases.md), [33](recipes/33-local-deployment-emulator.md) | `tools/page-check.mjs`, `tools/gas-local.mjs`, `tests/run-all.mjs` |
| **8. Deploy & Share** | Clasp deployment, 1-click `/copy` sharable links, production gating, live checks | `skills/gas-sharable-app-templates/SKILL.md` (or `skills/gas-deployment-maintenance/SKILL.md`) | [Recipe 21](recipes/21-deploy-version-maintain.md), [35](recipes/35-verify-on-your-account.md) | `sharable-app-templates/`, `tools/share-link.mjs`, `tools/live-check.mjs`, `tools/deploy-app.mjs` |

---

## 2. Project Archetype Selector: What Are You Building?

Select your project archetype to get the exact combination of skills and recipes required:

```
                              WHAT ARE YOU BUILDING?
                                        │
    ┌───────────────────┬───────────────┴───────────────┬───────────────────┐
    ▼                   ▼                               ▼                   ▼
[Archetype A]       [Archetype B]                   [Archetype C]       [Archetype D]
Sharable Template   Enterprise Web App              Internal Sheet Tool Customer Portal
(/copy links)       (Staff internal / domain)       (Menu + Sidebar)    (External logins)
```

### Archetype A: Sharable Business App Template (Public 1-Click "Make a copy")
*Goal: Distribute an app to hundreds of people so each person gets their own isolated copy that self-bootstraps without setup errors.*
- **Must-Load Skills:**
  1. `skills/gas-sharable-app-templates/SKILL.md` (Primary architecture)
  2. `skills/gas-responsive-app-builder/SKILL.md` (Mobile & in-sheet modal responsiveness)
  3. `skills/gas-web-app-access/SKILL.md` (Multi-account cookie clash prevention)
- **Specialized Template Add-ons:**
  - For offline use: `skills/gas-offline-sync-templates/SKILL.md` (Local queue + background sync)
  - For approvals: `skills/gas-approval-workflow-templates/SKILL.md` (One-click HMAC email links)
  - For expense tracking: `skills/gas-business-expense-templates/SKILL.md` (GST 2.0 & ITC ledger)
  - For contracts & certificates: `skills/gas-doc-merge-templates/SKILL.md` (Docs & Slides template merge)
  - For bookings & reservations: `skills/gas-booking-calendar-templates/SKILL.md` (CalendarApp slot engine)
  - For sales & CRM pipelines: `skills/gas-sales-crm-templates/SKILL.md` (Deal stages & revenue forecasting)
  - For company setup & branding: `skills/gas-company-setup-wizard/SKILL.md` (Decoupled in-sheet modal setup)
- **Essential Recipes:**
  - [Recipe 04: Menus, sidebars and dialogs](recipes/04-menus-sidebars-dialogs.md) (In-sheet app launcher)
  - [Recipe 05: Templated web app](recipes/05-templated-web-app.md) (Dual modal/standalone rendering)
  - [Recipe 09: Locks and concurrency](recipes/09-locks-concurrency.md) (`LockService` on sequential numbering)
- **Key Files & Tools:** `sharable-app-templates/`, `core/OfflineQueue.html`, `core/ApprovalEngine.gs`, `tools/share-link.mjs`.

### Archetype B: Enterprise / Business Web App (Domain or Company Staff)
*Goal: Scalable, role-gated internal business system (CRM, Inventory, Approvals, HR, Membership).*
- **Must-Load Skills:**
  1. `skills/gas-business-app-architect/SKILL.md` (Master orchestration)
  2. `skills/gas-app-blueprints/SKILL.md` (Scaffolding with `tools/create-app.mjs`)
  3. `skills/gas-business-data-modeling/SKILL.md` (Relational schema design)
  4. `skills/gas-business-workflow-engine/SKILL.md` (Approval chains & resumable jobs)
  5. `skills/gas-production-readiness/SKILL.md` (Pre-flight audit)
- **Essential Recipes:**
  - [Recipe 02: Schema-driven CRUD](recipes/02-schema-driven-crud.md)
  - [Recipe 03: Server-side search, filters, pagination](recipes/03-server-side-pagination-filtering.md)
  - [Recipe 10: Checkpointed batch jobs](recipes/10-checkpointed-batch-jobs.md)
  - [Recipe 30: Company branding](recipes/30-company-branding.md)
  - [Recipe 32: Blueprint generator](recipes/32-new-app-from-blueprint.md)
- **Key Files & Tools:** `templates/backend/`, `templates/modules/`, `tools/create-app.mjs`, `tools/page-check.mjs`.

### Archetype C: Container-Bound Sheet Tool (Menu + Sidebar / Dialog)
*Goal: Productivity add-on attached directly to an existing Google Spreadsheet without a full standalone web page.*
- **Must-Load Skills:**
  1. `skills/gas-sheets-database/SKILL.md`
  2. `skills/gas-html-service/SKILL.md`
  3. `skills/gas-sheets-power/SKILL.md`
- **Essential Recipes:**
  - [Recipe 01: Read and write sheet data efficiently](recipes/01-read-write-sheet-data.md) (Batch range I/O)
  - [Recipe 04: Menus, sidebars and dialogs](recipes/04-menus-sidebars-dialogs.md) (`sheet.selection` binding)
  - [Recipe 07: Validate and sanitize inputs](recipes/07-validate-sanitize-inputs.md)
- **Key Files & Tools:** `templates/frontend/Sidebar.html`, `templates/backend/WebApp.gs`.

### Archetype D: Client / Member Portal (External Users without Google Accounts)
*Goal: Allow clients, contractors, or patients to log in securely with ID & password and see only their records.*
- **Must-Load Skills:**
  1. `skills/gas-user-accounts/SKILL.md` (PBKDF2 salted hash password authentication)
  2. `skills/gas-auth-security/SKILL.md` (Row-level `ownRows` isolation)
  3. `skills/gas-security-review/SKILL.md` (OWASP Top 10 verification)
- **Essential Recipes:**
  - [Recipe 24: Identity, roles, row security, secrets](recipes/24-auth-roles-row-security.md)
  - [Recipe 31: Sign-in with app accounts](recipes/31-password-sign-in.md)
- **Key Files & Tools:** `templates/modules/Accounts.gs`, `templates/frontend/AppShell.html`, `templates/modules/Portal.gs`.

### Archetype E: Autonomous Automation & Background Engine
*Goal: Headless background daemon that ingests webhooks, runs cron schedules, syncs APIs, and dispatches messages.*
- **Must-Load Skills:**
  1. `skills/gas-automation-engine/SKILL.md`
  2. `skills/gas-api-integrations/SKILL.md`
  3. `skills/gas-performance-quotas/SKILL.md`
- **Essential Recipes:**
  - [Recipe 10: Checkpointed batch jobs](recipes/10-checkpointed-batch-jobs.md) (Survives 6-min timeouts)
  - [Recipe 11: Trigger management](recipes/11-trigger-management.md)
  - [Recipe 13: Webhook ingestion](recipes/13-webhook-ingestion.md) (`_Inbox` buffer)
  - [Recipe 14: Idempotency and de-duplication](recipes/14-idempotency-dedup.md)
  - [Recipe 19: Errors and logging](recipes/19-errors-logging.md)
- **Key Files & Tools:** `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs`, `templates/backend/Webhook.gs`.

---

## 3. Feature & Capability Lookup

When you need to add a specific capability to an application or template, consult this direct map:

| Capability Needed | Recommended Skill | Recommended Recipe | Key Code Implementation |
|---|---|---|---|
| **AI Copilot & Tool Calling** | `skills/gas-business-ai-agent/SKILL.md` | [Recipe 25](recipes/25-ai-features.md) | `AiClient.gs`, `AiTools.gs`, `AgentApi.gs` |
| **Approvals & Multi-step Workflow** | `skills/gas-business-workflow-engine/SKILL.md` | [Recipe 10](recipes/10-checkpointed-batch-jobs.md), [27](recipes/27-forms-workflows.md) | `Jobs.gs`, `AppRoutes.gs` |
| **Automate Chats WhatsApp API** | `skills/gas-whatsapp-automatechats/SKILL.md` | [Recipe 38](recipes/38-automatechats-wati-migration.md) | `AutomateChats.gs`, `Campaigns.gs` |
| **Calendar Booking & Scheduling** | `skills/gas-forms-workflows/SKILL.md` | [Recipe 26](recipes/26-calendar-booking.md) | `CalendarSync.gs`, `AppRoutes.gs` |
| **Charts, KPIs & Dashboards** | `skills/gas-dashboard-builder/SKILL.md` | [Recipe 23](recipes/23-charts-dashboards.md) | `mockups/shared/charts.js`, `Analytics.gs` |
| **Company Branding (Logo, Colors)** | `skills/gas-app-branding/SKILL.md` | [Recipe 30](recipes/30-company-branding.md) | `Branding.gs`, `Settings.gs`, `UI.brand` |
| **CSV Import & Large Batches** | `skills/gas-sheets-database/SKILL.md` | [Recipe 22](recipes/22-file-uploads-csv-import.md) | `Db.importRows`, `Utils.toCsv_` |
| **Dynamic Google Forms Generation** | `skills/gas-template-forms/SKILL.md` | [Recipe 27](recipes/27-forms-workflows.md) | `FormsBridge.gs` |
| **Festival & Calendar Greetings** | `skills/gas-festival-greetings/SKILL.md` | [Recipe 10](recipes/10-checkpointed-batch-jobs.md) | `AutomateChats.gs` |
| **Google Sites Web App Embed** | `skills/gas-google-sites/SKILL.md` | [Recipe 05](recipes/05-templated-web-app.md), [21](recipes/21-deploy-version-maintain.md) | `WebApp.gs` (`ALLOW_EMBED`), `Config.gs` |
| **Image & Photo Uploads** | `skills/gas-image-urls/SKILL.md` | [Recipe 36](recipes/36-images-and-photo-urls.md) | `Images.gs`, `UI.prepareImage`, `UI.image` |
| **Legacy Sheet Data Intake** | `skills/gas-sheet-to-app/SKILL.md` | [Recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md) | `tools/sheet-intake.mjs`, `LegacyMigration.gs` |
| **Looker Studio Connector** | `skills/gas-dashboard-builder/SKILL.md` | [Recipe 23](recipes/23-charts-dashboards.md) | `templates/integrations/LookerConnector.gs` |
| **OpenWA Self-Hosted WhatsApp** | `skills/gas-whatsapp-openwa/SKILL.md` | [Recipe 40](recipes/40-whatsapp-openwa-panel.md) | `OpenWA.gs`, `WaPanel.gs`, `PageWhatsApp.html` |
| **PDF Generation & Reports** | `skills/gas-automated-reporting/SKILL.md` | [Recipe 15](recipes/15-pdf-reports.md) | `Reports.gs`, `PdfEngine.gs` |
| **Progressive Payment Reminders** | `skills/gas-tiered-reminders/SKILL.md` | [Recipe 09](recipes/09-locks-concurrency.md), [13](recipes/13-webhook-ingestion.md) | `AutomateChats.gs`, `Payments.gs` |
| **Razorpay / Stripe Payments** | `skills/gas-api-integrations/SKILL.md` | [Recipe 13](recipes/13-webhook-ingestion.md), [14](recipes/14-idempotency-dedup.md) | `Razorpay.gs`, `Stripe.gs`, `Payments.gs` |
| **Responsive Mobile Layout (390px)** | `skills/gas-responsive-app-builder/SKILL.md` | [Recipe 05](recipes/05-templated-web-app.md) | `mockups/shared/ui.css`, `tools/page-check.mjs` |
| **Workspace Add-on (Gmail/Calendar)**| `skills/gas-workspace-addons/SKILL.md` | [Recipe 04](recipes/04-menus-sidebars-dialogs.md) | `templates/integrations/ChatAddOn.gs` |
| **Workspace Studio Steps & Starters**| `skills/gas-workspace-addons/SKILL.md` | [Recipe 34](recipes/34-workspace-studio-steps.md), [37](recipes/37-workspace-studio-starters.md) | `StudioSteps.gs`, `StudioStarters.gs` |

---

## 4. Problem & Obstacle Diagnostic Map

When an app or template behaves unexpectedly or encounters platform errors, use this troubleshooting matrix:

```
SYMPTOM DETECTED ➔ LOOKUP SYMPTOM BELOW ➔ LOAD TARGET SKILL ➔ APPLY RECIPE
```

| Symptom / Error Message | Root Cause | Target Skill to Load | Prescribed Recipe & Fix |
|---|---|---|---|
| **"Sorry, unable to open the file at present" (HTTP 404)** | Multi-login Google account clash (`/u/0/` vs `/u/1/`) or Drive container ACL restriction | `skills/gas-web-app-access/SKILL.md` | **[Recipe 21](recipes/21-deploy-version-maintain.md):** Share spreadsheet as `Anyone with link (View)`; append `?authuser=0`; provide in-sheet modal dialog as primary launcher |
| **"Exceeded maximum execution time"** | Script ran longer than 6 minutes on a single synchronous thread | `skills/gas-performance-quotas/SKILL.md` | **[Recipe 10](recipes/10-checkpointed-batch-jobs.md):** Refactor loop into `Jobs.enqueue` with 4.5-minute time budget and resumable cursor |
| **"Service invoked too many times: UrlFetchApp / MailApp"** | Quota limit hit (e.g. 100/1500 emails/day, 20k/100k HTTP calls) | `skills/gas-performance-quotas/SKILL.md` | **[Recipe 12](recipes/12-http-retries-pagination.md) & [16](recipes/16-email-whatsapp-messaging.md):** Batch requests, implement exponential backoff, rate-limit outgoing queues |
| **Concurrent edits overwrite each other** | Multiple users writing to Google Sheets without concurrency control | `skills/gas-business-data-modeling/SKILL.md` | **[Recipe 09](recipes/09-locks-concurrency.md):** Wrap all mutations in `Db.withLock_` using `LockService.getScriptLock()` |
| **Numbers formatted as `=SUM(...)` or string formula injection** | User input starts with `= + - @` executing arbitrary spreadsheet formulas | `skills/gas-auth-security/SKILL.md` | **[Recipe 07](recipes/07-validate-sanitize-inputs.md):** Prepend single quote `'` via `sanitizeCellValue_` before writing untrusted strings to cells |
| **JavaScript error: `Script error.` or uncaught promise** | Client-side runtime exception in HtmlService iframe | `skills/gas-frontend-quality/SKILL.md` | **[Recipe 06](recipes/06-client-server-calls.md) & [19](recipes/19-errors-logging.md):** Implement `UI.errors`, send trace to `client.error` route, run `tools/page-check.mjs` |
| **Stale properties in copied templates** | Stored template Script ID retained in newly cloned spreadsheet copies | `skills/gas-sharable-app-templates/SKILL.md` | **[Recipe 21](recipes/21-deploy-version-maintain.md):** In `bootConfig_`, compare `SCRIPT_ID` with `ScriptApp.getScriptId()` and purge stale properties |
| **Data outgrowing Google Sheets (> 50,000 rows)** | Sheet slowdown, recalculation lag, cell limit (10M cells) reached | `skills/gas-data-scale/SKILL.md` | **[Recipe 03](recipes/03-server-side-pagination-filtering.md):** Migrate hot transactional rows to BigQuery or Cloud SQL, connect reporting to Looker |

---

## 5. Skills-to-Recipes Master Cross-Reference

Complete mapping of all **72 specialized skills** to their direct companion recipes and kit assets:

| # | Skill Name | Primary Recipe(s) | Main Template Files | Tools & Mockups |
|---|---|---|---|---|
| 1 | `gas-advanced-services` | [Recipe 01](recipes/01-read-write-sheet-data.md) | `templates/backend/Db.gs` | `DOC.advancedServices` |
| 2 | `gas-api-integrations` | [Recipe 12](recipes/12-http-retries-pagination.md), [13](recipes/13-webhook-ingestion.md), [14](recipes/14-idempotency-dedup.md), [28](recipes/28-external-frontend-cors.md) | `templates/backend/Http.gs`, `templates/backend/Webhook.gs` | `templates/integrations/` |
| 3 | `gas-app-blueprints` | [Recipe 32](recipes/32-new-app-from-blueprint.md) | `templates/backend/`, `templates/data/` | `tools/create-app.mjs`, `previews/` |
| 4 | `gas-app-branding` | [Recipe 30](recipes/30-company-branding.md) | `templates/backend/Branding.gs`, `templates/modules/Settings.gs` | `mockups/shared/ui.js` (`UI.brand`) |
| 5 | `gas-auth-security` | [Recipe 24](recipes/24-auth-roles-row-security.md) | `templates/backend/Auth.gs`, `templates/data/Schemas.gs` | `tools/security-scan.mjs` |
| 6 | `gas-automated-reporting` | [Recipe 15](recipes/15-pdf-reports.md) | `templates/modules/Analytics.gs`, `templates/integrations/Reports.gs`, `PdfEngine.gs` | `PageReports.html`, `PageAnalytics.html` |
| 7 | `gas-automation-engine` | [Recipe 10](recipes/10-checkpointed-batch-jobs.md), [11](recipes/11-trigger-management.md), [18](recipes/18-job-status-tracking.md) | `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs` | `PageAutomations.html` |
| 8 | `gas-business-ai-agent` | [Recipe 25](recipes/25-ai-features.md) | `templates/integrations/AiClient.gs`, `AiTools.gs`, `AgentApi.gs` | `PageAiCopilot.html` |
| 9 | `gas-business-app-architect`| [Recipe 32](recipes/32-new-app-from-blueprint.md) | Master multi-module orchestration | `tools/create-app.mjs` |
| 10 | `gas-business-data-modeling`| [Recipe 01](recipes/01-read-write-sheet-data.md), [02](recipes/02-schema-driven-crud.md), [09](recipes/09-locks-concurrency.md) | `templates/data/Schemas.gs`, `templates/backend/Db.gs`, `Migrations.gs` | `tools/sheet-intake.mjs` |
| 11 | `gas-business-workflow-engine`| [Recipe 10](recipes/10-checkpointed-batch-jobs.md), [18](recipes/18-job-status-tracking.md), [27](recipes/27-forms-workflows.md) | `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs`, `AppRoutes.gs` | `PageApprovals.html`, `PageTasks.html` |
| 12 | `gas-chat-apps` | [Recipe 04](recipes/04-menus-sidebars-dialogs.md) | `templates/integrations/ChatAddOn.gs` | `appsscript.json` (Chat blocks) |
| 13 | `gas-clasp` | [Recipe 21](recipes/21-deploy-version-maintain.md) | `.clasp.json`, `.claspignore`, `appsscript.json` | `tools/deploy-app.mjs`, Clasp CLI |
| 14 | `gas-dashboard-builder` | [Recipe 23](recipes/23-charts-dashboards.md) | `templates/modules/Analytics.gs`, `mockups/shared/charts.js` | `PageDashboard.html`, `LookerConnector.gs` |
| 15 | `gas-data-migration` | [Recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md) | `templates/data/LegacyMigration.gs` | `tools/sheet-intake.mjs` |
| 16 | `gas-data-scale` | [Recipe 03](recipes/03-server-side-pagination-filtering.md) | `templates/backend/DbSharding.gs`, BigQuery client | `DOC.bigquery`, `DOC.jdbc` |
| 17 | `gas-deployment-emulator` | [Recipe 33](recipes/33-local-deployment-emulator.md) | `tests/lib/gas-mocks.mjs`, `tools/lib/gas-html.mjs` | `tools/gas-local.mjs` |
| 18 | `gas-deployment-maintenance`| [Recipe 21](recipes/21-deploy-version-maintain.md), [35](recipes/35-verify-on-your-account.md) | Clasp version control & deployment manifests | `tools/live-check.mjs`, `tools/deploy-app.mjs` |
| 19 | `gas-docs-drive-automation` | [Recipe 15](recipes/15-pdf-reports.md), [22](recipes/22-file-uploads-csv-import.md) | `templates/integrations/DriveFiles.gs`, `Reports.gs` | DriveApp, DocumentApp APIs |
| 20 | `gas-festival-greetings` | [Recipe 10](recipes/10-checkpointed-batch-jobs.md) | `templates/integrations/AutomateChats.gs`, `Campaigns.gs` | `PageCampaigns.html` |
| 21 | `gas-forms-workflows` | [Recipe 27](recipes/27-forms-workflows.md) | `templates/modules/Forms.gs`, `templates/integrations/FormsBridge.gs` | `PageRegister.html`, Google Forms |
| 22 | `gas-frontend-quality` | [Recipe 06](recipes/06-client-server-calls.md), [19](recipes/19-errors-logging.md) | `mockups/shared/ui.js` (`UI.errors`), `templates/backend/Log.gs` | `tools/page-check.mjs` |
| 23 | `gas-gmail-automation` | [Recipe 16](recipes/16-email-whatsapp-messaging.md) | `templates/integrations/Messaging.gs`, `GmailSync.gs` | MailApp, GmailApp APIs |
| 24 | `gas-html-service` | [Recipe 04](recipes/04-menus-sidebars-dialogs.md), [05](recipes/05-templated-web-app.md), [06](recipes/06-client-server-calls.md) | `templates/backend/WebApp.gs`, `templates/frontend/` | `mockups/shared/shell.js` |
| 25 | `gas-image-urls` | [Recipe 36](recipes/36-images-and-photo-urls.md) | `templates/modules/Images.gs`, `mockups/shared/ui.js` (`UI.image`) | `PagePhotos.html` |
| 26 | `gas-migration` | [Recipe 21](recipes/21-deploy-version-maintain.md) | V8 compatibility, Rhino replacements | `DOC.v8Migration` |
| 27 | `gas-performance-quotas` | [Recipe 01](recipes/01-read-write-sheet-data.md), [10](recipes/10-checkpointed-batch-jobs.md) | Time budgets, execution quotas | `research/limitations.md` |
| 28 | `gas-production-readiness`| [Recipe 29](recipes/29-safe-testing-sandbox-edge-cases.md), [33](recipes/33-local-deployment-emulator.md), [35](recipes/35-verify-on-your-account.md) | Automated readiness checklist & gatekeeper | `tools/security-scan.mjs`, `tools/page-check.mjs` |
| 29 | `gas-project-audit` | [Recipe 19](recipes/19-errors-logging.md) | Existing codebase health checks | `skills/gas-project-audit/audit-checklist.md` |
| 30 | `gas-project-scaffolding` | [Recipe 01](recipes/01-read-write-sheet-data.md), [02](recipes/02-schema-driven-crud.md), [05](recipes/05-templated-web-app.md) | `templates/backend/Config.gs`, `templates/` | Custom scratch scaffolding |
| 31 | `gas-responsive-app-builder`| [Recipe 05](recipes/05-templated-web-app.md) | `mockups/shared/ui.css`, `templates/frontend/pages/` | Headless Chrome viewport tests (390px/1366px) |
| 32 | `gas-security-review` | [Recipe 24](recipes/24-auth-roles-row-security.md) | OWASP Top 10:2025 assessment checklist | `tools/security-scan.mjs` |
| 33 | `gas-sharable-app-templates`| [Recipe 04](recipes/04-menus-sidebars-dialogs.md), [05](recipes/05-templated-web-app.md), [21](recipes/21-deploy-version-maintain.md) | `sharable-app-templates/core/`, `boilerplate/`, `usersetup.html` | `tools/create-sharable-app.mjs`, `tools/share-link.mjs` |
| 34 | `gas-sheet-to-app` | [Recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md) | Column dictionary & spreadsheet profiler | `tools/sheet-intake.mjs` |
| 35 | `gas-sheets-database` | [Recipe 01](recipes/01-read-write-sheet-data.md), [02](recipes/02-schema-driven-crud.md), [03](recipes/03-server-side-pagination-filtering.md), [07](recipes/07-validate-sanitize-inputs.md), [09](recipes/09-locks-concurrency.md) | `templates/backend/Db.gs`, `templates/data/Schemas.gs` | In-memory sheet fakes |
| 36 | `gas-sheets-power` | [Recipe 01](recipes/01-read-write-sheet-data.md) | `templates/backend/SheetsPower.gs` | Pivot tables, conditional formatting |
| 37 | `gas-template-forms` | [Recipe 27](recipes/27-forms-workflows.md) | `templates/integrations/FormsBridge.gs` | Self-healing question sync |
| 38 | `gas-testing-debugging` | [Recipe 20](recipes/20-testing.md), [29](recipes/29-safe-testing-sandbox-edge-cases.md) | In-memory unit test suite | `tests/run-all.mjs`, `tests/lib/sandbox.mjs` |
| 39 | `gas-tiered-reminders` | [Recipe 09](recipes/09-locks-concurrency.md), [13](recipes/13-webhook-ingestion.md) | `templates/integrations/AutomateChats.gs`, `Payments.gs` | Integer-day state machine |
| 40 | `gas-ui-ux-builder` | [Recipe 05](recipes/05-templated-web-app.md), [06](recipes/06-client-server-calls.md) | Mockup translation to production HTML | `previews/index.html`, `mockups/` |
| 41 | `gas-user-accounts` | [Recipe 31](recipes/31-password-sign-in.md) | `templates/modules/Accounts.gs`, `AppShell.html` | `PageUsers.html`, `UI.signIn` |
| 42 | `gas-visual-component-selector`| [Recipe 05](recipes/05-templated-web-app.md) | Component compatibility matrix (S D W E) | `reference/components.md` |
| 43 | `gas-web-app-access` | [Recipe 21](recipes/21-deploy-version-maintain.md) | Pinning IDs, multi-account URLs | `tools/live-check.mjs` |
| 44 | `gas-whatsapp-automatechats`| [Recipe 38](recipes/38-automatechats-wati-migration.md) | `templates/integrations/AutomateChats.gs` | Template broadcasting & delivery sync |
| 45 | `gas-whatsapp-openwa` | [Recipe 40](recipes/40-whatsapp-openwa-panel.md) | `templates/integrations/OpenWA.gs`, `templates/modules/WaPanel.gs` | `PageWhatsApp.html` |
| 46 | `gas-workspace-addons` | [Recipe 04](recipes/04-menus-sidebars-dialogs.md), [34](recipes/34-workspace-studio-steps.md), [37](recipes/37-workspace-studio-starters.md) | `StudioSteps.gs`, `StudioStarters.gs`, `ChatAddOn.gs` | CardService sidebars |
| 47 | `gas-workspace-admin` | [Recipe 11](recipes/11-trigger-management.md) | Admin SDK Directory & Reports wrappers | `DOC.adminDirectory` |
| 48 | `gas-skill-recipe-guide` | All Recipes [01–40] | Master selection guide and routing decision trees | `SKILL-AND-RECIPE-GUIDE.md` |
| 49 | `gas-offline-sync-templates` | [Recipe 06](recipes/06-client-server-calls.md), [09](recipes/09-locks-concurrency.md) | Dual-storage offline mutation queues and background batch sync | `OfflineQueue.html` |
| 50 | `gas-approval-workflow-templates` | [Recipe 09](recipes/09-locks-concurrency.md), [16](recipes/16-email-whatsapp-messaging.md) | Multi-step approval state machines and HMAC email action links | `ApprovalEngine.gs` |
| 51 | `gas-business-expense-templates` | [Recipe 02](recipes/02-schema-driven-crud.md), [09](recipes/09-locks-concurrency.md) | Expense tracking, GST 2.0 multi-slab math, ITC analyzer | `day-02-expense-tracker/` |
| 52 | `gas-doc-merge-templates` | [Recipe 15](recipes/15-pdf-reports.md), [16](recipes/16-email-whatsapp-messaging.md) | Docs & Slides placeholder merge, PDF conversion, Drive archiving | `DocMergeEngine.gs` |
| 53 | `gas-booking-calendar-templates` | [Recipe 09](recipes/09-locks-concurrency.md), [16](recipes/16-email-whatsapp-messaging.md) | CalendarApp availability slots, Meet links, and reminder triggers | `CalendarBookingEngine.gs` |
| 54 | `gas-sales-crm-templates` | [Recipe 02](recipes/02-schema-driven-crud.md), [09](recipes/09-locks-concurrency.md), [11](recipes/11-trigger-management.md) | Pipeline stage boards, weighted revenue forecasting, follow-up alerts | Contacts / Deals / Interactions |
| 55 | `gas-company-setup-wizard` | [Recipe 04](recipes/04-menus-sidebars-dialogs.md), [30](recipes/30-company-branding.md) | Decoupled in-sheet modal setup dialog for company identity, tax ID, banking, and brand tokens | `CompanySetup.gs`, `CompanySetup.html` |
| 56 | `gas-reverse-engineering` | [Recipe 01](recipes/01-read-write-sheet-data.md), [39](recipes/39-sheet-to-app-and-legacy-migration.md) | Reverse engineer formulas, legacy scripts, or third-party APIs into clean specs (Understand-Anything & REA) | `skills/gas-reverse-engineering/SKILL.md` |
| 57 | `gas-idea-to-architecture` | [Recipe 05](recipes/05-templated-web-app.md), [32](recipes/32-new-app-from-blueprint.md) | Transform raw ideas into full Apps Script architectures, data models, and roadmaps | `skills/gas-idea-to-architecture/SKILL.md` |
| 58 | `gas-portfolio-manager` | [Recipe 21](recipes/21-deploy-version-maintain.md), [33](recipes/33-local-deployment-emulator.md) | Manage, audit, sync, and deploy multi-app portfolios with shared framework modules | `deployment/manifests/apps.json`, `tools/sync-shared.mjs` |
| 59 | `gas-cold-email-engine` | [Recipe 41](recipes/41-high-volume-outreach-and-email-threading.md) | High-volume cold email outreach, RFC 2822 email threading, external REST mail gateways (Hostinger API), quote-stripping reply classification, and timezone gating | `skills/gas-cold-email-engine/` |
| 60 | `gas-encrypted-vault` | [Recipe 42](recipes/42-encrypted-in-sheet-secret-vault.md) | AES-256 encrypted in-sheet secret & password vaults, PBKDF2 key derivation, Encrypt-then-MAC, granular RBAC, immutable audit logging, and Drive backups | `skills/gas-encrypted-vault/` |
| 61 | `gas-client-onboarding-and-release` | [Recipe 21](recipes/21-deploy-version-maintain.md), [35](recipes/35-verify-on-your-account.md) | Client onboarding, credential governance, least privilege, 4-tier deployment environments (DEV, DEMO, LIVE, TEMPLATE), and client handover checklists | `skills/gas-client-onboarding-and-release/` |
| 62 | `gas-fleet-app-migration` | [Recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md) | Migrate standalone Apps Script repositories into structured multi-app monorepos without downtime, provenance tracking, and security/PII sanitization | `skills/gas-fleet-app-migration/` |
| 63 | `gas-ai-copywriter` | [Recipe 25](recipes/25-ai-features.md), [41](recipes/41-high-volume-outreach-and-email-threading.md) | High-converting AI cold copy generation across 12 B2B niches, strict anti-AI linting (no em dashes, DMs < 50 words), and token budget guards | `skills/gas-ai-copywriter/` |
| 64 | `gas-lead-finder-ingestion` | [Recipe 13](recipes/13-webhook-ingestion.md), [14](recipes/14-idempotency-dedup.md) | Multi-source B2B lead ingestion (IndiaMart, Apollo, webhooks, CSV), phone E.164 normalization, deduplication, and suppression gates | `skills/gas-lead-finder-ingestion/` |
| 65 | `gas-qr-attendance` | [Recipe 43](recipes/43-mobile-qr-attendance-check-in.md) | Tamper-proof HMAC QR badge generation, native browser camera scanner in HtmlService, real-time attendance ledger, and offline sync | `skills/gas-qr-attendance/` |
| 66 | `gas-quote-to-invoice` | [Recipe 45](recipes/45-gst-invoicing-quote-to-cash.md) | Reviewed tax inputs, quote approval, invoice snapshots, receipts, PDF download and aging | `skills/gas-quote-to-invoice/` |
| 67 | `gas-codebase-mental-model` | [Recipe 19](recipes/19-errors-logging.md), [33](recipes/33-local-deployment-emulator.md) | Generate visual mental models, architectural topology diagrams (Mermaid), and entity knowledge graphs (inspired by Understand-Anything) | `tools/understand-project.mjs` |
| 68 | `gas-blackbox-disassembler` | [Recipe 13](recipes/13-webhook-ingestion.md), [20](recipes/20-testing.md) | Disassemble black-box formulas (ARRAYFORMULA/LAMBDA), unknown SaaS webhooks, and monolithic functions into clean V8 code (inspired by REA) | `skills/gas-blackbox-disassembler/` |
| 69 | `gas-saas-billing-and-subscriptions` | [Recipe 13](recipes/13-webhook-ingestion.md), [18](recipes/18-job-status-tracking.md) | SaaS subscription lifecycle state machine (TRIAL → ACTIVE → PAST_DUE → SUSPENDED), seat limits, feature entitlements, 7-day grace periods, and payment gateway webhook sync | `skills/gas-saas-billing-and-subscriptions/` |
| 70 | `gas-multitenant-sharding` | [Recipe 02](recipes/02-schema-driven-crud.md), [03](recipes/03-server-side-pagination-filtering.md) | Multi-tenant architecture for Google Apps Script: row-level tenant partitioning, physical spreadsheet-per-tenant sharding via DbSharding.gs, automated template provisioning, and cross-tenant rollups | `templates/backend/DbSharding.gs` |
| 71 | `gas-marketing-content-planner` | [Recipe 23](recipes/23-charts-dashboards.md), [26](recipes/26-calendar-booking.md), [27](recipes/27-forms-workflows.md) | Marketing content planner: content calendar Idea → Draft → Approved → Published, leads-by-source rollup, campaign budget with cost per lead (tracking, not publishing or attribution) | `templates/modules/Campaigns.gs`, `templates/modules/Analytics.gs`, `mockups/calendars/calendar-scheduler.html` |
| 72 | `gas-google-sites` | [Recipe 05](recipes/05-templated-web-app.md), [21](recipes/21-deploy-version-maintain.md) | Deploy and embed Apps Script web apps on modern Google Sites (`ALLOW_EMBED` / `XFrameOptionsMode.ALLOWALL`, Embed URL vs Full page embed, custom domains, access matching, clickjacking safety) | `templates/backend/WebApp.gs`, `templates/backend/Config.gs`, `tools/live-check.mjs` |

---

## 6. Recipes-to-Skills Directory

Direct reverse directory mapping each recipe (01–40) to its primary driving skills:

| Recipe | Name & Focus Area | Primary Driving Skills |
|---|---|---|
| [Recipe 01](recipes/01-read-write-sheet-data.md) | Read and write sheet data efficiently | `gas-sheets-database`, `gas-business-data-modeling`, `gas-performance-quotas` |
| [Recipe 02](recipes/02-schema-driven-crud.md) | Schema-driven CRUD | `gas-sheets-database`, `gas-business-data-modeling` |
| [Recipe 03](recipes/03-server-side-pagination-filtering.md) | Server-side search, filters, pagination | `gas-sheets-database`, `gas-data-scale` |
| [Recipe 04](recipes/04-menus-sidebars-dialogs.md) | Menus, sidebars and dialogs | `gas-html-service`, `gas-sharable-app-templates`, `gas-workspace-addons` |
| [Recipe 05](recipes/05-templated-web-app.md) | Templated web app | `gas-html-service`, `gas-responsive-app-builder`, `gas-ui-ux-builder` |
| [Recipe 06](recipes/06-client-server-calls.md) | Client ↔ server calls (`gasRun`) | `gas-html-service`, `gas-frontend-quality` |
| [Recipe 07](recipes/07-validate-sanitize-inputs.md) | Validate and sanitize inputs | `gas-sheets-database`, `gas-auth-security` |
| [Recipe 08](recipes/08-dates-time-zones.md) | Dates and time zones | `gas-business-data-modeling`, `gas-automation-engine` |
| [Recipe 09](recipes/09-locks-concurrency.md) | Locks and concurrency (`LockService`) | `gas-sheets-database`, `gas-business-workflow-engine`, `gas-tiered-reminders` |
| [Recipe 10](recipes/10-checkpointed-batch-jobs.md) | Checkpointed batch jobs (6-min timeout defense) | `gas-automation-engine`, `gas-business-workflow-engine`, `gas-performance-quotas` |
| [Recipe 11](recipes/11-trigger-management.md) | Trigger management | `gas-automation-engine`, `gas-business-workflow-engine` |
| [Recipe 12](recipes/12-http-retries-pagination.md) | HTTP retries, rate limits, pagination | `gas-api-integrations`, `gas-performance-quotas` |
| [Recipe 13](recipes/13-webhook-ingestion.md) | Webhook ingestion (`_Inbox` queue) | `gas-api-integrations`, `gas-tiered-reminders` |
| [Recipe 14](recipes/14-idempotency-dedup.md) | Idempotency and de-duplication | `gas-api-integrations`, `gas-business-workflow-engine` |
| [Recipe 15](recipes/15-pdf-reports.md) | PDFs and reports (`PdfEngine.gs`) | `gas-automated-reporting`, `gas-docs-drive-automation` |
| [Recipe 16](recipes/16-email-whatsapp-messaging.md) | Email and WhatsApp messaging | `gas-gmail-automation`, `gas-api-integrations` |
| [Recipe 17](recipes/17-search-autocomplete.md) | Search and autocomplete | `gas-ui-ux-builder`, `gas-sheets-database` |
| [Recipe 18](recipes/18-job-status-tracking.md) | Job status, live refresh, notifications | `gas-automation-engine`, `gas-business-workflow-engine` |
| [Recipe 19](recipes/19-errors-logging.md) | Errors and logging (`Log.gs`) | `gas-frontend-quality`, `gas-project-audit` |
| [Recipe 20](recipes/20-testing.md) | Testing on in-memory fakes | `gas-testing-debugging`, `gas-production-readiness` |
| [Recipe 21](recipes/21-deploy-version-maintain.md) | Deploy, version, maintain (clasp & web apps) | `gas-deployment-maintenance`, `gas-clasp`, `gas-web-app-access` |
| [Recipe 22](recipes/22-file-uploads-csv-import.md) | File uploads and CSV import | `gas-sheets-database`, `gas-docs-drive-automation` |
| [Recipe 23](recipes/23-charts-dashboards.md) | Charts and dashboards | `gas-dashboard-builder`, `gas-automated-reporting` |
| [Recipe 24](recipes/24-auth-roles-row-security.md) | Identity, roles, row security, secrets | `gas-auth-security`, `gas-security-review` |
| [Recipe 25](recipes/25-ai-features.md) | AI features and agent tool access | `gas-business-ai-agent`, `gas-api-integrations` |
| [Recipe 26](recipes/26-calendar-booking.md) | Calendar booking | `gas-forms-workflows`, `gas-api-integrations` |
| [Recipe 27](recipes/27-forms-workflows.md) | Forms and workflows | `gas-forms-workflows`, `gas-template-forms` |
| [Recipe 28](recipes/28-external-frontend-cors.md) | External frontends and CORS relays | `gas-api-integrations`, `gas-auth-security` |
| [Recipe 29](recipes/29-safe-testing-sandbox-edge-cases.md) | Safe testing sandbox & chaos engineering | `gas-testing-debugging`, `gas-production-readiness` |
| [Recipe 30](recipes/30-company-branding.md) | Company branding: name, logo, colours | `gas-app-branding`, `gas-app-blueprints` |
| [Recipe 31](recipes/31-password-sign-in.md) | Sign-in with app accounts (PBKDF2) | `gas-user-accounts`, `gas-auth-security` |
| [Recipe 32](recipes/32-new-app-from-blueprint.md) | A new app from a blueprint (`create-app.mjs`) | `gas-app-blueprints`, `gas-business-app-architect` |
| [Recipe 33](recipes/33-local-deployment-emulator.md) | Rehearse deployment locally (`gas-local.mjs`) | `gas-deployment-emulator`, `gas-production-readiness` |
| [Recipe 34](recipes/34-workspace-studio-steps.md) | Actions as Workspace Studio steps | `gas-workspace-addons` |
| [Recipe 35](recipes/35-verify-on-your-account.md) | Check unverified parts on your account | `gas-production-readiness`, `gas-deployment-maintenance` |
| [Recipe 36](recipes/36-images-and-photo-urls.md) | Pictures: upload photo, get link, show by URL | `gas-image-urls`, `gas-docs-drive-automation` |
| [Recipe 37](recipes/37-workspace-studio-starters.md) | Start Workspace Studio flows from your app | `gas-workspace-addons` |
| [Recipe 38](recipes/38-automatechats-wati-migration.md) | Automate Chats WhatsApp & WATI migration | `gas-whatsapp-automatechats`, `gas-festival-greetings` |
| [Recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md) | Sheet intake & legacy migration without data loss | `gas-sheet-to-app`, `gas-data-migration` |
| [Recipe 40](recipes/40-whatsapp-openwa-panel.md) | Self-hosted OpenWA gateway & WhatsApp panel | `gas-whatsapp-openwa` |
| [Recipe 41](recipes/41-high-volume-outreach-and-email-threading.md) | High-volume outreach and RFC 2822 email threading | `gas-cold-email-engine`, `gas-ai-copywriter` |
| [Recipe 42](recipes/42-encrypted-in-sheet-secret-vault.md) | Encrypted in-sheet secret vault (AES-256 + HMAC) | `gas-encrypted-vault`, `gas-auth-security` |
| [Recipe 43](recipes/43-mobile-qr-attendance-check-in.md) | Mobile QR attendance and camera barcode scanner | `gas-qr-attendance`, `gas-forms-workflows` |
| [Recipe 44](recipes/44-coaching-admissions-batch-management.md) | Coaching academy admissions, batches, and fee instalments | `gas-quote-to-invoice`, `gas-ui-ux-builder` |
| [Recipe 45](recipes/45-gst-invoicing-quote-to-cash.md) | Reviewed GST inputs, quote-to-cash, and A/R aging | `gas-quote-to-invoice`, `gas-sharable-app-templates` |
| [Recipe 46](recipes/46-appointment-booking-slot-scheduling.md) | Appointment booking, slot calculation, and double-booking prevention | `gas-sharable-app-templates`, `gas-google-ecosystem` |
| [Recipe 47](recipes/47-clinic-patient-prescription-manager.md) | Clinic patient records, vital signs assessment, and digital prescriptions | `gas-sharable-app-templates`, `gas-forms-workflows` |
| [Recipe 48](recipes/48-property-lead-site-visit-tracker.md) | Property site-visit scheduling, buyer lead pipeline, and token deposits | `gas-sharable-app-templates`, `gas-crm-sales-pipeline` |
| [Recipe 49](recipes/49-helpdesk-sla-ticket-portal.md) | Support ticket triage, SLA deadline tracking, and resolution workflow | `gas-sharable-app-templates`, `gas-forms-workflows` |
| [Recipe 50](recipes/50-viral-sharable-app-distribution.md) | Building and distributing viral 1-click container-bound business apps | `gas-sharable-app-templates`, `gas-production-readiness` |
