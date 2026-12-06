---
name: gas-skill-recipe-guide
description: Decide which Google Apps Script skill and recipe to use for any app, template, feature, or obstacle. Provides a comprehensive decision matrix, stage-by-stage selection trees, and cross-reference mapping across all 48 kit skills and 40 recipes.
---

# Google Apps Script Kit — Skill & Recipe Navigator

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from here. Paths below are relative to the kit root. For the full multi-dimensional directory, see [SKILL-AND-RECIPE-GUIDE.md](../../SKILL-AND-RECIPE-GUIDE.md).

Use this skill whenever you or the user need to decide which skill, recipe, template, or tool to use for building an application, designing a sharable template, adding a feature, or resolving a runtime error.

---

## 1. Quick Route: Where Are You in the Build Lifecycle?

Follow this sequential pipeline for any end-to-end project:

| Phase | Your Objective | Load This Skill | Apply This Recipe |
|---|---|---|---|
| **1. Planning & Architecture** | Brief, select blueprint or custom architecture | the `gas-business-app-architect` skill (or `gas-app-blueprints`) | [Recipe 32](../../recipes/32-new-app-from-blueprint.md) |
| **2. Data Modeling & Intake** | Relational schemas, locks, column profiling | the `gas-business-data-modeling` skill (or `gas-sheet-to-app`) | [Recipe 01](../../recipes/01-read-write-sheet-data.md), [Recipe 02](../../recipes/02-schema-driven-crud.md), [Recipe 39](../../recipes/39-sheet-to-app-and-legacy-migration.md) |
| **3. UI & Responsive Design** | Mobile (390px) & desktop HTML Service pages | the `gas-responsive-app-builder` skill (or `gas-ui-ux-builder`) | [Recipe 04](../../recipes/04-menus-sidebars-dialogs.md), [Recipe 05](../../recipes/05-templated-web-app.md), [Recipe 06](../../recipes/06-client-server-calls.md) |
| **4. Workflows & State Machine**| Approval transitions, resumable batch jobs | the `gas-business-workflow-engine` skill (or `gas-automation-engine`) | [Recipe 09](../../recipes/09-locks-concurrency.md), [Recipe 10](../../recipes/10-checkpointed-batch-jobs.md), [Recipe 18](../../recipes/18-job-status-tracking.md) |
| **5. Integrations & Comms** | WhatsApp, Payments, PDFs, AI Assistants | the `gas-api-integrations` skill (or `gas-business-ai-agent`) | [Recipe 12](../../recipes/12-http-retries-pagination.md), [Recipe 13](../../recipes/13-webhook-ingestion.md), [Recipe 15](../../recipes/15-pdf-reports.md), [Recipe 25](../../recipes/25-ai-features.md), [Recipe 38](../../recipes/38-automatechats-wati-migration.md), [Recipe 40](../../recipes/40-whatsapp-openwa-panel.md) |
| **6. Auth & Access Security** | Google accounts, app accounts (passwords), roles | the `gas-auth-security` skill (or `gas-user-accounts`) | [Recipe 24](../../recipes/24-auth-roles-row-security.md), [Recipe 31](../../recipes/31-password-sign-in.md) |
| **7. Quality & Verification** | Pre-flight check, local unit tests, page-check | the `gas-frontend-quality` skill (or `gas-testing-debugging`) | [Recipe 20](../../recipes/20-testing.md), [Recipe 29](../../recipes/29-safe-testing-sandbox-edge-cases.md), [Recipe 33](../../recipes/33-local-deployment-emulator.md) |
| **8. Deploy & Distribution** | 1-click `/copy` templates, Clasp releases | the `gas-sharable-app-templates` skill (or `gas-deployment-maintenance`) | [Recipe 21](../../recipes/21-deploy-version-maintain.md), [Recipe 35](../../recipes/35-verify-on-your-account.md) |

---

## 2. Decision Tree by App Archetype

```
                         WHAT ARE YOU BUILDING?
                                    │
    ┌────────────────┬──────────────┴──────────────┬────────────────┐
    ▼                ▼                             ▼                ▼
Sharable        Enterprise Web App            Internal Sheet   External Client
Template        (Staff / Domain)              Tool (Sidebar)   Portal (Passwords)
    │                │                             │                │
    ▼                ▼                             ▼                ▼
gas-sharable-   gas-business-app-architect     gas-sheets-      gas-user-accounts
app-templates   + gas-app-blueprints           database         + gas-auth-security
(Recipe 04/21)  (Recipe 02/10/32)              (Recipe 01/04)   (Recipe 24/31)
```

### 1. Sharable Business App Template (Public 1-Click "Make a copy")
- **Use when:** Creating an app for hundreds of external users to copy into their own Google Drive (`/copy` link) with zero manual script setup.
- **Load Skills:** the `gas-sharable-app-templates` skill, the `gas-responsive-app-builder` skill, the `gas-web-app-access` skill.
- **Apply Recipes:** [Recipe 04](../../recipes/04-menus-sidebars-dialogs.md), [Recipe 05](../../recipes/05-templated-web-app.md), [Recipe 21](../../recipes/21-deploy-version-maintain.md).
- **Core Assets:** `sharable-app-templates/boilerplate/`, `sharable-app-templates/core/AppBootstrapper.gs`, `sharable-app-templates/core/SessionGuard.gs`, `sharable-app-templates/boilerplate/usersetup.html`, `sharable-app-templates/tools/share-link.mjs`.

### 2. Enterprise / Business Web App
- **Use when:** Building an internal operations system (CRM, Inventory, Approvals, HR, Membership) with role-gated pages.
- **Load Skills:** the `gas-business-app-architect` skill, the `gas-app-blueprints` skill, the `gas-business-data-modeling` skill, the `gas-business-workflow-engine` skill, the `gas-production-readiness` skill.
- **Apply Recipes:** [Recipe 02](../../recipes/02-schema-driven-crud.md), [Recipe 03](../../recipes/03-server-side-pagination-filtering.md), [Recipe 10](../../recipes/10-checkpointed-batch-jobs.md), [Recipe 30](../../recipes/30-company-branding.md), [Recipe 32](../../recipes/32-new-app-from-blueprint.md).
- **Core Assets:** `tools/create-app.mjs`, `templates/backend/`, `templates/modules/`, `tools/page-check.mjs`.

### 3. Container-Bound Sheet Tool (Menu + Sidebar or Dialog)
- **Use when:** Augmenting a spreadsheet with interactive side panels, cell validation, or custom automation menus.
- **Load Skills:** the `gas-sheets-database` skill, the `gas-html-service` skill, the `gas-sheets-power` skill.
- **Apply Recipes:** [Recipe 01](../../recipes/01-read-write-sheet-data.md), [Recipe 04](../../recipes/04-menus-sidebars-dialogs.md), [Recipe 07](../../recipes/07-validate-sanitize-inputs.md).
- **Core Assets:** `templates/frontend/Sidebar.html`, `templates/backend/WebApp.gs`.

### 4. Client / Member Portal (External Logins without Google Accounts)
- **Use when:** Customers, patients, or members need to log in with an ID + password and view only their records.
- **Load Skills:** the `gas-user-accounts` skill, the `gas-auth-security` skill, the `gas-security-review` skill.
- **Apply Recipes:** [Recipe 24](../../recipes/24-auth-roles-row-security.md), [Recipe 31](../../recipes/31-password-sign-in.md).
- **Core Assets:** `templates/modules/Accounts.gs`, `templates/modules/Portal.gs`, `templates/frontend/AppShell.html`.

### 5. Headless Automation & Webhook Ingestion Engine
- **Use when:** Processing incoming webhooks, syncing scheduled API jobs, or sending timed notifications.
- **Load Skills:** the `gas-automation-engine` skill, the `gas-api-integrations` skill, the `gas-performance-quotas` skill.
- **Apply Recipes:** [Recipe 10](../../recipes/10-checkpointed-batch-jobs.md), [Recipe 11](../../recipes/11-trigger-management.md), [Recipe 13](../../recipes/13-webhook-ingestion.md), [Recipe 14](../../recipes/14-idempotency-dedup.md).
- **Core Assets:** `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs`, `templates/backend/Webhook.gs`.

---

## 3. Feature Selection Checklist

When adding a single specific feature to an existing project:

- [ ] **AI Assistant / Copilot:** Use the `gas-business-ai-agent` skill + [Recipe 25](../../recipes/25-ai-features.md) (`templates/integrations/AiClient.gs`, `templates/integrations/AiTools.gs`, `templates/integrations/AgentApi.gs`).
- [ ] **WhatsApp Messaging (Official Cloud API / Automate Chats):** Use the `gas-whatsapp-automatechats` skill + [Recipe 38](../../recipes/38-automatechats-wati-migration.md) (`templates/integrations/AutomateChats.gs`).
- [ ] **WhatsApp Messaging (Self-Hosted OpenWA Gateway):** Use the `gas-whatsapp-openwa` skill + [Recipe 40](../../recipes/40-whatsapp-openwa-panel.md) (`templates/integrations/OpenWA.gs`, `templates/modules/WaPanel.gs`).
- [ ] **Payment Reminders with Grace Period:** Use the `gas-tiered-reminders` skill + [Recipe 09](../../recipes/09-locks-concurrency.md), [Recipe 13](../../recipes/13-webhook-ingestion.md).
- [ ] **Dynamic PDF Generation:** Use the `gas-automated-reporting` skill + [Recipe 15](../../recipes/15-pdf-reports.md) (`templates/integrations/Reports.gs`, `templates/integrations/PdfEngine.gs`).
- [ ] **Image Upload & Thumbnails:** Use the `gas-image-urls` skill + [Recipe 36](../../recipes/36-images-and-photo-urls.md) (`templates/modules/Images.gs`, `mockups/shared/ui.js`).
- [ ] **Spreadsheet Data Migration:** Use the `gas-sheet-to-app` skill + [Recipe 39](../../recipes/39-sheet-to-app-and-legacy-migration.md) (`tools/sheet-intake.mjs`, `templates/data/LegacyMigration.gs`).
- [ ] **Workspace Add-on (Gmail/Calendar Card):** Use the `gas-workspace-addons` skill + [Recipe 04](../../recipes/04-menus-sidebars-dialogs.md), [Recipe 34](../../recipes/34-workspace-studio-steps.md).

---

## 4. Error Diagnostics & Remediation Matrix

| If You Encounter This Error | Root Cause | Load This Skill | Fix with This Recipe |
|---|---|---|---|
| **HTTP 404 "Sorry, unable to open the file at present"** | Multi-login session clash (`/u/0/` vs `/u/1/`) | the `gas-web-app-access` skill | [Recipe 21](../../recipes/21-deploy-version-maintain.md): Set Sheet ACL to Anyone with link (View), append `?authuser=0`, offer in-sheet modal dialog |
| **"Exceeded maximum execution time" (> 6 min)** | Monolithic synchronous execution | the `gas-performance-quotas` skill | [Recipe 10](../../recipes/10-checkpointed-batch-jobs.md): Break loop into `Jobs.enqueue` with checkpoint cursor |
| **"Service invoked too many times"** | Quota limit exceeded (UrlFetch or MailApp) | the `gas-performance-quotas` skill | [Recipe 12](../../recipes/12-http-retries-pagination.md) & [Recipe 16](../../recipes/16-email-whatsapp-messaging.md): Implement exponential backoff |
| **Concurrent overwrites / race conditions** | Missing row-level synchronization | the `gas-business-data-modeling` skill | [Recipe 09](../../recipes/09-locks-concurrency.md): Wrap writes in `Db.withLock_` using `LockService.getScriptLock()` |
| **Formula injection / cells executing formulas** | Input starts with `= + - @` | the `gas-auth-security` skill | [Recipe 07](../../recipes/07-validate-sanitize-inputs.md): Prepend `'` with `sanitizeCellValue_` |
| **Uncaught runtime iframe error** | Unhandled client JS exception | the `gas-frontend-quality` skill | [Recipe 06](../../recipes/06-client-server-calls.md) & [Recipe 19](../../recipes/19-errors-logging.md): Use `UI.errors` and run `tools/page-check.mjs` |

---

## 5. Verification Checklist Before Marking "Done"

Before releasing any app or template, confirm that:
1. `node tools/page-check.mjs --project <dir> --as owner,editor,viewer` exits with 0 (no script errors, no sideways scroll at 390px).
2. All database mutations use `Db.withLock_` or `LockService` ([Recipe 09](../../recipes/09-locks-concurrency.md)).
3. All long-running batch loops are checkpointed through `Jobs.gs` ([Recipe 10](../../recipes/10-checkpointed-batch-jobs.md)).
4. All untrusted inputs pass through `sanitizeCellValue_` ([Recipe 07](../../recipes/07-validate-sanitize-inputs.md)).
5. For sharable templates: copy reset is implemented in `bootConfig_` comparing `SCRIPT_ID` ([Recipe 21](../../recipes/21-deploy-version-maintain.md)).

