# Market patterns: what internal-tool products get right, and how the kit applies it

Purpose: learn interaction patterns from popular internal-tool and spreadsheet-app products so the kit's components feel familiar — without copying any product's design, templates, code or assets. Every component in the kit is original.

**Evidence level.** Product descriptions below are general, long-standing characteristics of each product category, written from public product material and common knowledge. They were **not re-verified feature by feature on 2026-10-17** and vendors change quickly — check the vendor's own site before quoting any of them. Google products linked here are in [sources.md](sources.md).

## 1. Products studied

| Product type | Examples | What they are known for |
|---|---|---|
| No-code app builder on Google data | [AppSheet](https://about.appsheet.com/home/) (Google) | Apps generated from Sheets or databases, mobile and offline use, automations |
| Internal-tool builders | Retool and similar | Drag-and-drop components bound to queries against many data sources; admin panels |
| Spreadsheet-to-app builders | Glide and similar | Turning a spreadsheet into a phone-friendly app quickly |
| Spreadsheet-databases | Airtable and similar | Tables with typed fields, linked records and several views of the same data |
| BI tools | [Looker Studio](https://lookerstudio.google.com/) (Google) | Dashboards over Sheets and other sources, shared reports |
| Automation platforms | Zapier, Make, n8n, Pabbly and similar | Trigger → steps workflows connecting SaaS tools |

## 2. Patterns worth adopting

| Pattern | Why users like it | Kit component(s) | How the kit implements it |
|---|---|---|---|
| **One table, many views** (grid, board, calendar, gallery, form) | The same records answer different questions | `crud-data-table`, `kanban-board`, `appointment-scheduler`, `multi-step-wizard` | All views call the same `records.*` routes over one schema (`Schemas.gs`); views differ only in the page logic |
| **Typed fields with validation** | Fewer bad rows; better inputs (date pickers, selects) | `dynamic-form-builder`, `crud-data-table` | `SCHEMAS[*].fields` types drive both server validation (`Validate.gs`) and client inputs |
| **Saved filters and search everywhere** | People revisit the same slices | `advanced-filter-builder`, `autocomplete-search` | Server-side query object (`filters`, `sort`, `search`) that can be stored as JSON |
| **Inline edit with instant feedback** | Feels like a spreadsheet, safer than one | `inline-edit` mapping, `crud-data-table` | Optimistic update, rollback on error, `expectedUpdatedAt` conflict detection |
| **Bulk actions on selection** | Repetitive admin work becomes one click | `crud-data-table` | `records.bulkUpdate` / `bulkDelete` capped at 500 ids per call |
| **Linked records / lookups** | Relational data without SQL | `mini-crm`, `sales-pipeline` | Join in memory with `Db.indexBy`; foreign key fields in schemas |
| **Role-based visibility** | Different people see different rows and actions | `user-roles-permissions` | Roles in `_Users`, route roles in `Api.gs`, row rules via `ownRows` |
| **Automation as "when X, do Y"** | Owners understand rules without code | `background-job-progress` (automation control center mockup) | Triggers + job queue; rules listed with last run and status |
| **Run history and logs per automation** | Trust: people see what happened | `execution-logs-viewer`, `background-job-progress` | `_Logs` and `_Jobs` sheets exposed through `logs.recent` and `jobs.*` |
| **Empty states that teach** | New users know what to do next | Every mockup | `UI.emptyState(title, text, action)` |
| **Command palette and shortcuts** | Speed for power users | `command-palette` | `UI.shortcut` + palette in `app-shell` mockup |
| **Mobile-first record cards** | Field staff use phones | `crud-data-table` (`.table-stack`) | Tables collapse into labelled cards below 640 px |
| **Approvals with an audit trail** | Accountability | `approval-workflow` | `requests.decide`: no self-approval, rejection note required, readOnly audit fields |
| **Templates/messages with variables** | Consistent communication | `campaign-messaging` | `Messaging.render` with escaped `{{x}}`; WhatsApp approved templates |

## 3. Patterns the kit deliberately does not copy

| Pattern | Why not here |
|---|---|
| Drag-and-drop app builder canvas | That is the product itself; the kit's equivalent is the visual catalog + Claude Code generating code |
| Realtime multi-user cursors / live updates | Not possible in HTML Service (see [limitations.md](limitations.md)); the kit uses polling where freshness matters |
| Offline mode | Not possible in HTML Service; choose AppSheet for that requirement |
| Proprietary visual styles, icon sets, template content | Not ours to copy; the kit has its own design tokens (`mockups/shared/ui.css`) and icons drawn for it |
| Connectors to dozens of SaaS tools | Out of scope; `Http.gs` + the OAuth2 library cover specific APIs when needed, and automation platforms can be called by webhook |

## 4. Community and Google sample patterns

| Source | Pattern | Use in the kit |
|---|---|---|
| [google/clasp](https://github.com/google/clasp) | Local development, git, push/deploy from the command line | Deployment skill and recipe 21 |
| Google's OAuth2 library for Apps Script ([libraries guide](https://developers.google.com/apps-script/guides/libraries)) | Third-party OAuth flows with tokens in Properties | Recommended in `skills/gas-api-integrations/SKILL.md` |
| Apps Script docs: `include()` partials and templates | Split HTML into reusable files | `WebApp.gs` `include`, generated `UiKit.html` |
| Apps Script docs: LockService example with `flush()` before release | Safe concurrent writes | `Db.withLock_` |
| Common community practice: buffer webhooks in a sheet, process on a timer | Fast acknowledgement despite slow scripts | `_Inbox` + `processInbox` |
| Community pattern: `text/plain` POST from external sites | Avoids CORS preflight | Recipe 28 (labelled as community pattern) |

## 5. Choosing between Apps Script and these products

| Situation | Better choice |
|---|---|
| Logic lives in Sheets, Gmail, Calendar, Docs; small team with Google accounts | Apps Script with this kit |
| Mobile/offline CRUD app, little custom logic, budget per user | AppSheet |
| Many data sources (SQL, REST) and many internal admin screens, budget per user | An internal-tool builder |
| Quick phone app over a spreadsheet for a small group | A spreadsheet-to-app builder or AppSheet |
| Read-only dashboards for many viewers | Looker Studio |
| Connecting SaaS tools with simple rules, no custom UI | An automation platform (it can call Apps Script webhooks) |
| Custom UI + Workspace automation + no per-user licence | Apps Script with this kit |

The kit's catalog marks these alternatives in `catalog/integrations.json` (`kind: "alternative"`) so the component selector can recommend them instead of forcing everything into Apps Script.
