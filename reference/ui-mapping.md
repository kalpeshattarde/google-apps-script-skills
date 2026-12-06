# UI → Apps Script implementation mapping

Generated from `catalog/src/mapping.mjs` (verified 2026-10-17). 51 requirements.
Files marked ✓ exist in `templates/`; others are suggested names.

| UI or requirement | Frontend implementation | Apps Script implementation |
|---|---|---|
| [Dashboard KPI cards with period comparison](#kpi-cards) | Stat tiles (value, delta vs named period, sparkline) rendered from one JSON payload. | One server route computes every number for the selected range with Db.all() + in-memory aggregation; client renders tiles. |
| [Searchable, sortable table (small data)](#searchable-table) | Table with search box, sortable headers (aria-sort), client-side filtering of a loaded dataset. | Up to a few thousand rows: load once with records.list (pageSize up to 500) and filter/sort in the browser. |
| [Large table with server-side filtering and pagination](#server-filter-pagination) | Search, filter chips, sort headers and pager; each change sends a query object and renders one page. | Db.query(table, { search, filters, sort, page, pageSize }) — one read, filter/sort in memory, return one page. |
| [Submit a form](#submit-form) | HTML form with client validation, disabled submit while saving, field-level server errors. | event.preventDefault(); gasRun('records.create', { table, record: UI.formData(form) }); map VALIDATION details with UI.showFieldErrors. |
| [Save a record safely (concurrent users)](#save-record) | Save button with busy state and success/error toast; CONFLICT shows a reload prompt. | Db.update(table, id, patch, ctx, { expectedUpdatedAt }) inside LockService.getScriptLock(); writes only changed cells. |
| [Inline cell editing in a table](#inline-edit) | Editable cells (input/select) that save on blur/Enter, Escape cancels, optimistic value with rollback. | Optimistic update + gasRun('records.update', { patch: { field }, expectedUpdatedAt }); rollback on error. |
| [Delete a record (with confirmation)](#delete-record) | Confirm dialog naming the record; optional Undo toast. | Soft delete: set archivedAt (Db.remove when the schema has archivedAt). Lists hide archived rows. |
| [Bulk actions on selected rows](#bulk-actions) | Row checkboxes, select-all-on-page, a bulk bar (N selected · Set status · Delete · Clear). | records.bulkUpdate / records.bulkDelete: one lock, one validation, one batched write per contiguous column run. |
| [Import a CSV with column mapping and validation](#csv-import) | File picker → parse → map columns → preview with invalid cells highlighted → import → per-row errors. | Parse in the browser for preview; send rows in chunks of ≤500 to records.import (server validates each row, rejects duplicates, writes valid rows in one call). |
| [Export / download data as CSV](#csv-export) | Export button → file download (Blob + <a download>). | records.export returns { filename, csv }; client calls UI.download(filename, csv). Cells starting with = + - @ are prefixed with ' (CSV injection). |
| [Sidebar inside Google Sheets / Docs](#sidebar-in-sheets) | Single-column UI designed for ~300 px; Close button calls google.script.host.close(). | SpreadsheetApp.getUi().showSidebar(HtmlService.createTemplateFromFile('Sidebar').evaluate().setTitle(title)) |
| [Modal / modeless dialog in Sheets](#dialog-in-sheets) | Larger HTML UI (forms, wizards, previews) with its own close button. | Ui.showModalDialog(html.setWidth(w).setHeight(h), title); the dialog closes itself with google.script.host.close(). |
| [Custom menu in the spreadsheet](#custom-menu) | Native Sheets menu (no HTML). | function onOpen() { SpreadsheetApp.getUi().createMenu(name).addItem(label, fnName).addToUi(); } |
| [Standalone web app page](#web-app-page) | Full-page app (shell, navigation, views) served by doGet. | doGet(e) → HtmlService.createTemplateFromFile('Index').evaluate().addMetaTag('viewport','width=device-width, initial-scale=1') |
| [Multi-page navigation inside one HTML app](#spa-navigation) | Client-side router, breadcrumbs, tabs-as-routes, Back/Forward support. | Web apps: google.script.history.push/replace + setChangeHandler and google.script.url.getLocation. |
| [Scheduled automation (daily/hourly job)](#scheduled-automation) | Status panel: schedule, last run, next run window, Reinstall button. | Declare TRIGGER_SPECS and install idempotently with Triggers.installAll() (deletes this account’s triggers for those handlers, recreates them). |
| [Long-running task (beyond 6 minutes)](#long-running-task) | Start button, progress bar, status message, Cancel. | Jobs.gs: enqueue a job; a recurring trigger claims it with a short lock + lease, runs bounded chunks until a time budget, checkpoints, resumes next run. |
| [Background job status & progress UI](#job-status) | Progress bar (indeterminate while QUEUED), processed/total, message, Cancel, history list. | Poll jobs.get every 1.5–5 s with back-off while the tab is visible; stop at DONE/FAILED/CANCELLED. |
| [Show data from an external API](#external-api-data) | Loading state, error with retry, last-updated time. | Fetch server-side with Http.request (retries 429/5xx with back-off, never retries 4xx), cache the result in CacheService. |
| [Charts (line, bar, donut, scatter, funnel)](#charts) | Charts with legends, tooltips, table view; colors from tokens. | Aggregate in .gs; render with the dependency-free charts.js (UiKit) inside HTML Service. |
| [Upload a file](#file-upload) | Drag-and-drop zone + file picker, per-file progress and errors, retry. | FileReader.readAsDataURL → send base64 to files.upload → server checks type, extension, magic bytes, size → DriveApp folder.createFile(Utilities.newBlob(...)). |
| [Generate a PDF (invoice, receipt, certificate)](#pdf-generation) | Preview + “Download PDF” / “Email PDF”. | Copy a Google Docs template, replace {{placeholders}} literally, saveAndClose(), file.getAs(MimeType.PDF), save to a folder (Reports.gs). |
| [Send an email](#send-email) | Send button with result; quota warning when low. | MailApp.sendEmail({ to, subject, htmlBody, body }) with escaped template values and a recipient-quota guard. |
| [Send WhatsApp messages](#send-whatsapp) | Template picker, variable mapping, preview, result “accepted”. | WhatsApp Cloud API template messages via UrlFetchApp (WhatsApp.gs), phone normalized to E.164 digits; statuses from the webhook. |
| [Receive webhooks (Meta, Razorpay, Stripe, n8n…)](#receive-webhook) | Ops view of the inbox (received, duplicate, failed, retried). | doPost: check ?key= against Script Properties, de-duplicate (cache + durable check), append to _Inbox, return JSON fast; processInbox() trigger handles events. |
| [Collect a payment (link or checkout)](#payment-collection) | “Pay now” button opening the gateway page (target=_blank); status updates after verification. | Razorpay payment link with reference_id = your row id; mark Paid only after the webhook AND an API fetch confirm status + amount. |
| [Calendar availability & booking](#calendar-booking) | Month view, day agenda, slot buttons, booking form, conflict message. | Slots from working hours minus CalendarApp events minus booked rows; re-check inside the lock, create the event, then the row (delete the event if the row fails). |
| [Process Google Form submissions](#google-form-processing) | Native Google Form (no HTML). | Installable onFormSubmit trigger on the linked spreadsheet; read e.namedValues / e.values; validate; act (email, row update). |
| [Approval workflow](#approval-workflow) | Inbox, request detail with timeline, Approve/Reject with note. | Status fields readOnly to clients; a decide route validates role, blocks self-approval and double decisions inside the lock, notifies by email. |
| [Know who the user is; role-based access](#user-identity-roles) | Signed-in user chip; hide actions the role cannot use (server still enforces). | Session.getActiveUser().getEmail() on the server → role from _Users (cached 5 min) → Auth.require(ctx, role) per route. |
| [Users see only their own records (portal)](#row-level-security) | Customer portal lists only the caller’s rows. | Schema access.ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] } — Db filters by the server-side identity. |
| [Admin settings & API keys](#app-settings) | Settings form; secret fields are write-only (Replace/Test, never displayed). | Secrets in Script Properties via an admin-only setSecret route with an allowlist of names; non-secret settings in a settings table. |
| [Per-user preferences](#user-preferences) | Toggles (notifications, theme, saved views). | A preferences table keyed by the server-side email (works in every deployment type — kit: NotificationPrefs in Schemas.gs); localStorage for purely cosmetic choices. |
| [In-app notifications (bell, inbox)](#in-app-notifications) | Bell with count, inbox grouped by day, mark read. | A _Notifications table (recipient, title, body, link, readAt); notify_() helper called by other routes; list filtered by server identity. |
| [Live refresh / near-real-time updates](#live-refresh) | Auto-refresh toggle, last-updated time, highlight of new rows. | Polling with back-off (15–60 s) only while document.visibilityState is visible. |
| [Audit log & error monitoring](#audit-log) | Log viewer with level/category filters and details. | Log.gs: console.* (Executions page / Cloud Logging) + capped _Logs sheet with redaction; flush once per request. |
| [Search suggestions / autocomplete](#search-autocomplete) | Combobox with listbox, arrow keys, Enter, Esc, aria-activedescendant. | Debounced (200 ms) records.list with pageSize 6; drop stale responses. |
| [Drag-and-drop reorder / move between columns](#drag-drop-reorder) | Draggable cards, drop indicators, keyboard alternative (menu / Alt+Arrow). | Fractional position = midpoint of neighbours → one row write per move (tasks.move). |
| [Optimistic UI with rollback](#optimistic-update) | Change shows instantly; on failure it reverts with a message (and aria-live announcement). | Keep a copy of the old value; apply locally; call the route; restore on reject; on CONFLICT reload. |
| [Embed the app in Google Sites or another website](#embed-in-site) | App inside an iframe. | Google Sites: Insert → Embed URL with the /exec URL. |
| [External frontend (static site) calling Apps Script](#external-frontend) | Your own HTML/JS site using fetch() to the web app. | POST with Content-Type text/plain (a CORS "simple request", no preflight) and parse JSON from the response; auth with a key or signed token in the body. |
| [AI features (classify, extract, draft)](#ai-text) | Button or background job; show model output as a suggestion, never auto-send. | Anthropic Messages API via UrlFetchApp (AiClient.gs) with structured outputs (output_config.format json_schema) and refusal handling. |
| [Let AI agents read/write app data](#ai-agent-access) | None (machine interface). | AgentApi.gs JSON-RPC endpoint with an API key, allowlisted tables/methods/jobs, rate limit; the stdio MCP bridge (mcp-bridge/server.mjs) exposes it to MCP clients like Claude Code. |
| [Generate Docs/Slides from data](#docs-slides-generation) | Generate button + link to the new file. | Copy a template (DriveApp makeCopy) and replace placeholders (DocumentApp / SlidesApp replaceAllText). |
| [Per-client Drive folders & sharing](#drive-folders-sharing) | Create folder / share buttons with confirmation. | DriveApp.getFolderById(parent).createFolder(name); folder.addViewer(email) only after confirmation; store folder ids in the sheet. |
| [Correct dates and time zones](#time-zone-display) | Show times in the business time zone and say which. | Set "timeZone" in appsscript.json; parse inputs with Utilities.parseDate(text, Session.getScriptTimeZone(), pattern); send ISO strings to the client. |
| [Print-friendly views](#print-layout) | @media print hides navigation and controls; one-click Print. | window.print() with print CSS (UiKit includes print rules). |
| [Public form protection (spam/abuse)](#public-form-spam) | Hidden honeypot field; clear errors; no CAPTCHA by default. | Honeypot + per-email throttle (CacheService) + full server validation + unique constraints. |
| [Large datasets (50k+ rows)](#large-data) | Server pagination, pre-aggregated dashboards, background exports. | Pre-aggregate on a schedule; archive old rows to another spreadsheet; paginate everything. |
| [Offline mode / installable PWA](#offline-mode) | Works without network; installable icon. | Not supported in HTML Service (sandboxed iframe on a Google domain; you cannot register your own service worker for the app origin). |
| [Real-time push (websockets, live collaboration)](#realtime-push) | Instant updates across users. | Not available: Apps Script has no websockets/SSE and cannot push to the browser. |

## <a id="kpi-cards"></a>Dashboard KPI cards with period comparison

- **Frontend:** Stat tiles (value, delta vs named period, sparkline) rendered from one JSON payload.
- **Preferred:** One server route computes every number for the selected range with Db.all() + in-memory aggregation; client renders tiles.
- **Alternative:** Pre-aggregate nightly into a _Summary sheet with a time-driven trigger; the route just reads that sheet. Or Looker Studio for read-only dashboards.
- **When a different architecture is needed:** Hundreds of thousands of rows or many concurrent viewers: aggregate in BigQuery or a database and keep Apps Script as the UI.
- **Services:** SpreadsheetApp, CacheService
- **Methods:** `Range.getValues()`, `CacheService.getScriptCache().put(key, json, seconds)`
- **Signatures:** `api('dashboard.kpis', { from, to }) → { collected, due, overdue, collectedByDay[] }`; `function dashboardKpis_(from, to)`
- **Files:** `AppRoutes.gs` ✓, `Db.gs` ✓, `Dashboard.html`
- **Auth:** Route role 'viewer'.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** One getValues() per table. Cache the result per range for 5–10 min (100 KB per cache value).
- **Limitations:** Never paginate aggregates (Db.query pages); use Db.all(). google.script.run cannot return Date objects.
- **Components:** [cards-grid-layout](components.md#cards-grid-layout), [kpi-cards](components.md#kpi-cards), [trend-comparison](components.md#trend-comparison), [goal-progress](components.md#goal-progress), [date-range-filter-dashboard](components.md#date-range-filter-dashboard), [sales-pipeline](components.md#sales-pipeline)
- **Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md), [01-read-write-sheet-data.md](../recipes/01-read-write-sheet-data.md)
- **Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache) · [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run)

## <a id="searchable-table"></a>Searchable, sortable table (small data)

- **Frontend:** Table with search box, sortable headers (aria-sort), client-side filtering of a loaded dataset.
- **Preferred:** Up to a few thousand rows: load once with records.list (pageSize up to 500) and filter/sort in the browser.
- **Alternative:** Server-side search/sort/paginate (see server-filter-pagination) when data is larger or must stay private per row.
- **When a different architecture is needed:** Spreadsheet-native filtering (Filter views) may be enough for internal users who live in Sheets.
- **Services:** SpreadsheetApp
- **Methods:** `Sheet.getDataRange().getValues()`
- **Signatures:** `api('records.list', { table, query: { pageSize: 500 } })`
- **Files:** `Api.gs` ✓, `Db.gs` ✓, `Table.html`
- **Auth:** Schema access.read.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Keep payloads small (tens of KB). Debounce search input (200–300 ms).
- **Limitations:** Client-side filtering exposes every loaded row to the browser — do not use for data the user should not see.
- **Components:** [searchable-sortable-table](components.md#searchable-sortable-table), [record-detail-drawer](components.md#record-detail-drawer), [helpdesk-ticketing](components.md#helpdesk-ticketing), [clinic-patient-manager](components.md#clinic-patient-manager), [property-lead-tracker](components.md#property-lead-tracker), [helpdesk-sla-portal](components.md#helpdesk-sla-portal)
- **Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)
- **Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) · [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

## <a id="server-filter-pagination"></a>Large table with server-side filtering and pagination

- **Frontend:** Search, filter chips, sort headers and pager; each change sends a query object and renders one page.
- **Preferred:** Db.query(table, { search, filters, sort, page, pageSize }) — one read, filter/sort in memory, return one page.
- **Alternative:** TextFinder (Range.createTextFinder) for single-term lookups in very wide sheets; Advanced Sheets API for column subsets.
- **When a different architecture is needed:** Beyond ~50k rows or complex joins: Cloud SQL via JDBC, BigQuery, or an external database (e.g. Supabase) with Apps Script as glue.
- **Services:** SpreadsheetApp
- **Methods:** `Range.getValues()`, `Range.createTextFinder()`
- **Signatures:** `api('records.list', { table, query: { search, filters: { status: ['Due'], amount: { gte: 5000 } }, sort: { field, dir }, page, pageSize } }) → { rows, total, page, pages }`
- **Files:** `Db.gs (query, matches_)` ✓, `Api.gs` ✓, `Search.html`
- **Auth:** Schema access.read (+ ownRows for row-level).
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Each call re-reads the table: fine to tens of thousands of rows. Guard against stale responses with a request counter.
- **Limitations:** No indexes; every query is a full scan. Substring search only.
- **Components:** [crud-data-table](components.md#crud-data-table), [searchable-sortable-table](components.md#searchable-sortable-table), [pagination-row-selection](components.md#pagination-row-selection), [advanced-filter-builder](components.md#advanced-filter-builder), [server-side-pagination](components.md#server-side-pagination), [records-page](components.md#records-page), [drill-down-detail](components.md#drill-down-detail), [mini-crm](components.md#mini-crm), [task-project-management](components.md#task-project-management)
- **Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)
- **Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) · [Extending Google Sheets](https://developers.google.com/apps-script/guides/sheets) · [JDBC (Cloud SQL, MySQL…)](https://developers.google.com/apps-script/guides/jdbc) · [BigQuery advanced service](https://developers.google.com/apps-script/advanced/bigquery)

## <a id="submit-form"></a>Submit a form

- **Frontend:** HTML form with client validation, disabled submit while saving, field-level server errors.
- **Preferred:** event.preventDefault(); gasRun('records.create', { table, record: UI.formData(form) }); map VALIDATION details with UI.showFieldErrors.
- **Alternative:** Pass the <form> element itself to google.script.run (must be the only parameter; file inputs arrive as Blobs).
- **When a different architecture is needed:** Simple surveys with no custom logic: Google Forms + onFormSubmit trigger.
- **Services:** HtmlService, SpreadsheetApp, LockService
- **Methods:** `google.script.run.withSuccessHandler().withFailureHandler()`, `Validate.record()`
- **Signatures:** `api('records.create', { table, record }) → record | { ok:false, error:{ code:'VALIDATION', details:{ field: message } } }`
- **Files:** `Api.gs` ✓, `Validate.gs` ✓, `Db.gs` ✓, `Form.html`
- **Auth:** Schema access.write.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** One lock + one write per submit.
- **Limitations:** Client validation is UX only; the server must validate every field. A Date cannot be passed as a parameter — send ISO strings.
- **Components:** [simple-validated-form](components.md#simple-validated-form), [multi-step-wizard](components.md#multi-step-wizard), [conditional-fields](components.md#conditional-fields), [repeatable-field-groups](components.md#repeatable-field-groups), [review-confirmation](components.md#review-confirmation), [dynamic-form-builder](components.md#dynamic-form-builder), [event-checkin](components.md#event-checkin), [booking-registration](components.md#booking-registration), [rich-text-editor](components.md#rich-text-editor), [qr-attendance-kiosk](components.md#qr-attendance-kiosk), [coaching-academy-portal](components.md#coaching-academy-portal), [invoice-quote-to-cash](components.md#invoice-quote-to-cash), [appointment-booking](components.md#appointment-booking), [clinic-patient-manager](components.md#clinic-patient-manager), [property-lead-tracker](components.md#property-lead-tracker), [helpdesk-sla-portal](components.md#helpdesk-sla-portal)
- **Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md), [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)
- **Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication) · [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run)

## <a id="save-record"></a>Save a record safely (concurrent users)

- **Frontend:** Save button with busy state and success/error toast; CONFLICT shows a reload prompt.
- **Preferred:** Db.update(table, id, patch, ctx, { expectedUpdatedAt }) inside LockService.getScriptLock(); writes only changed cells.
- **Alternative:** Document lock (getDocumentLock) for bound scripts if you only need per-document serialization.
- **When a different architecture is needed:** High write throughput (many writes per second): a database with transactions.
- **Services:** LockService, SpreadsheetApp
- **Methods:** `LockService.getScriptLock().tryLock(ms)`, `SpreadsheetApp.flush()`, `Range.setValues()`
- **Signatures:** `api('records.update', { table, id, patch, expectedUpdatedAt })`
- **Files:** `Db.gs` ✓, `Api.gs` ✓
- **Auth:** Schema access.write.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Hold the lock for milliseconds; flush before release (documented).
- **Limitations:** Locks coordinate scripts, not people typing in the sheet. tryLock is a no-op when already held — release only from the outermost section (Db.withLock_ is re-entrant).
- **Components:** [crud-data-table](components.md#crud-data-table), [records-page](components.md#records-page), [mini-crm](components.md#mini-crm), [inventory-orders](components.md#inventory-orders), [coaching-academy-portal](components.md#coaching-academy-portal), [invoice-quote-to-cash](components.md#invoice-quote-to-cash), [clinic-patient-manager](components.md#clinic-patient-manager), [property-lead-tracker](components.md#property-lead-tracker), [helpdesk-sla-portal](components.md#helpdesk-sla-portal)
- **Recipes:** [09-locks-concurrency.md](../recipes/09-locks-concurrency.md)
- **Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

## <a id="inline-edit"></a>Inline cell editing in a table

- **Frontend:** Editable cells (input/select) that save on blur/Enter, Escape cancels, optimistic value with rollback.
- **Preferred:** Optimistic update + gasRun('records.update', { patch: { field }, expectedUpdatedAt }); rollback on error.
- **Alternative:** Edit in a drawer form for multi-field changes.
- **When a different architecture is needed:** Spreadsheet-like bulk editing: let users edit the sheet itself, protected ranges for computed columns.
- **Services:** SpreadsheetApp, LockService
- **Methods:** `Db.update() → writeCells_ (changed cells only)`
- **Signatures:** `api('records.update', { table, id, patch: { status: 'Active' }, expectedUpdatedAt })`
- **Files:** `Db.gs` ✓, `Table.html`
- **Auth:** Schema access.write.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** One small write per edit.
- **Limitations:** Each edit is a separate execution; do not fire on every keystroke.
- **Components:** [crud-data-table](components.md#crud-data-table), [inline-editing](components.md#inline-editing)
- **Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)
- **Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

## <a id="delete-record"></a>Delete a record (with confirmation)

- **Frontend:** Confirm dialog naming the record; optional Undo toast.
- **Preferred:** Soft delete: set archivedAt (Db.remove when the schema has archivedAt). Lists hide archived rows.
- **Alternative:** Hard delete with Sheet.deleteRow inside the lock (row numbers shift — never cache them).
- **When a different architecture is needed:** Legal retention rules: move rows to an archive spreadsheet with a scheduled job.
- **Services:** SpreadsheetApp, LockService
- **Methods:** `Sheet.deleteRow(row)`, `Db.remove()`
- **Signatures:** `api('records.delete', { table, id }) → { id, archived }`
- **Files:** `Db.gs` ✓, `Api.gs` ✓
- **Auth:** Schema access.delete (usually admin).
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Soft delete = one small write.
- **Limitations:** Hard deletes are not undoable from the app.
- **Components:** [crud-data-table](components.md#crud-data-table), [records-page](components.md#records-page), [confirm-dialog](components.md#confirm-dialog)
- **Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)
- **Docs:** [Sheet](https://developers.google.com/apps-script/reference/spreadsheet/sheet)

## <a id="bulk-actions"></a>Bulk actions on selected rows

- **Frontend:** Row checkboxes, select-all-on-page, a bulk bar (N selected · Set status · Delete · Clear).
- **Preferred:** records.bulkUpdate / records.bulkDelete: one lock, one validation, one batched write per contiguous column run.
- **Alternative:** For thousands of rows, start a background job (Jobs.gs) and show progress.
- **When a different architecture is needed:** Selections across pages of a huge table: send the filter, not the ids, to a job.
- **Services:** SpreadsheetApp, LockService
- **Methods:** `Db.bulkUpdate()`, `Db.updateWhere()`, `Range.getFormulas()`
- **Signatures:** `api('records.bulkUpdate', { table, ids: [...], patch })`; `api('records.bulkDelete', { table, ids })`
- **Files:** `Db.gs` ✓, `Api.gs` ✓
- **Auth:** Schema access.write/delete.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Max 500 ids per call; formulas restored and text re-protected on write.
- **Limitations:** The batch block rewrite can overwrite a human edit made in the same moment in those columns.
- **Components:** [crud-data-table](components.md#crud-data-table), [pagination-row-selection](components.md#pagination-row-selection), [bulk-actions](components.md#bulk-actions)
- **Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)
- **Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

## <a id="csv-import"></a>Import a CSV with column mapping and validation

- **Frontend:** File picker → parse → map columns → preview with invalid cells highlighted → import → per-row errors.
- **Preferred:** Parse in the browser for preview; send rows in chunks of ≤500 to records.import (server validates each row, rejects duplicates, writes valid rows in one call).
- **Alternative:** Upload the CSV to Drive and parse server-side with Utilities.parseCsv inside a background job.
- **When a different architecture is needed:** Recurring imports from another system: schedule a pull via UrlFetchApp or use the Sheets API from that system.
- **Services:** SpreadsheetApp, Utilities
- **Methods:** `Utilities.parseCsv(csv)`, `Db.importRows()`
- **Signatures:** `api('records.import', { table, rows: [...], offset }) → { created, failed: [{ row, details }] }`
- **Files:** `Db.gs` ✓, `Api.gs` ✓, `Uploads.html`
- **Auth:** Full write access to the table.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** One write per chunk. Keep each call to a few hundred KB.
- **Limitations:** Validation in the preview is advisory; the server result is authoritative.
- **Components:** [csv-import-export](components.md#csv-import-export)
- **Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)
- **Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [OWASP: CSV injection](https://owasp.org/www-community/attacks/CSV_Injection)

## <a id="csv-export"></a>Export / download data as CSV

- **Frontend:** Export button → file download (Blob + <a download>).
- **Preferred:** records.export returns { filename, csv }; client calls UI.download(filename, csv). Cells starting with = + - @ are prefixed with ' (CSV injection).
- **Alternative:** Write a CSV file to Drive (DriveApp.createFile) and return its URL — better for very large exports via a job.
- **When a different architecture is needed:** Users who need the data in Sheets: share a filtered view or copy to a new spreadsheet.
- **Services:** SpreadsheetApp, DriveApp
- **Methods:** `toCsv_()`, `DriveApp.createFile(name, content, MimeType.CSV)`
- **Signatures:** `api('records.export', { table, query }) → { filename, csv, truncated }`
- **Files:** `Db.gs (toCsv_)` ✓, `Api.gs` ✓
- **Auth:** Route role 'viewer' + schema read.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Capped at 500 rows per call in this kit.
- **Limitations:** Downloads work in HTML Service (sandbox allows downloads). Excel needs a UTF-8 BOM for non-ASCII text (UI.download adds it).
- **Components:** [crud-data-table](components.md#crud-data-table), [csv-import-export](components.md#csv-import-export), [records-page](components.md#records-page), [dashboard-export-refresh](components.md#dashboard-export-refresh), [report-builder](components.md#report-builder)
- **Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)
- **Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions) · [OWASP: CSV injection](https://owasp.org/www-community/attacks/CSV_Injection)

## <a id="sidebar-in-sheets"></a>Sidebar inside Google Sheets / Docs

- **Frontend:** Single-column UI designed for ~300 px; Close button calls google.script.host.close().
- **Preferred:** SpreadsheetApp.getUi().showSidebar(HtmlService.createTemplateFromFile('Sidebar').evaluate().setTitle(title))
- **Alternative:** A Workspace add-on (Card Service) when you need Gmail/Calendar/Drive or mobile support.
- **When a different architecture is needed:** Wide tables or dashboards: use a modal dialog or web app instead.
- **Services:** HtmlService, SpreadsheetApp.getUi()
- **Methods:** `Ui.showSidebar(html)`, `google.script.host.close()`, `google.script.host.editor.focus()`
- **Signatures:** `function showSidebar()`; `api('sheet.selection') → { row, record }`
- **Files:** `WebApp.gs (showSidebar)` ✓, `Sidebar.html` ✓
- **Auth:** Runs as the user who opened it.
- **Scopes:** `https://www.googleapis.com/auth/script.container.ui (sidebars/dialogs/menus)`
- **Performance & quotas:** Sidebars do not pause the server script; calls are async.
- **Limitations:** Width fixed by Google (≈300 px in practice; setWidth is documented for dialogs only). Desktop editors only. No selection-change events — poll or refresh.
- **Components:** [sheets-sidebar](components.md#sheets-sidebar), [skills-panel](components.md#skills-panel)
- **Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)
- **Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [google.script.host reference](https://developers.google.com/apps-script/guides/html/reference/host)

## <a id="dialog-in-sheets"></a>Modal / modeless dialog in Sheets

- **Frontend:** Larger HTML UI (forms, wizards, previews) with its own close button.
- **Preferred:** Ui.showModalDialog(html.setWidth(w).setHeight(h), title); the dialog closes itself with google.script.host.close().
- **Alternative:** Ui.showModelessDialog for a non-blocking panel; Ui.alert/prompt for simple yes/no or one input (these pause the server script).
- **When a different architecture is needed:** Full applications: a web app.
- **Services:** HtmlService
- **Methods:** `Ui.showModalDialog()`, `HtmlOutput.setWidth()/setHeight()`, `google.script.host.setWidth()/setHeight()`
- **Signatures:** `function showDialog()`
- **Files:** `WebApp.gs (showDialog)` ✓, `Dialog.html`
- **Auth:** Runs as the user.
- **Scopes:** `https://www.googleapis.com/auth/script.container.ui (sidebars/dialogs/menus)`
- **Performance & quotas:** Same as sidebars.
- **Limitations:** Only the user or the dialog itself can close it.
- **Components:** [skills-panel](components.md#skills-panel), [sheets-modal-dialog](components.md#sheets-modal-dialog), [native-alert-prompt-toast](components.md#native-alert-prompt-toast)
- **Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)
- **Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [google.script.host reference](https://developers.google.com/apps-script/guides/html/reference/host)

## <a id="custom-menu"></a>Custom menu in the spreadsheet

- **Frontend:** Native Sheets menu (no HTML).
- **Preferred:** function onOpen() { SpreadsheetApp.getUi().createMenu(name).addItem(label, fnName).addToUi(); }
- **Alternative:** Drawings/images with assigned scripts for one-click buttons on a sheet.
- **When a different architecture is needed:** Users outside the spreadsheet: web app.
- **Services:** SpreadsheetApp.getUi()
- **Methods:** `Ui.createMenu()`, `Menu.addItem()`, `Menu.addSeparator()`, `Menu.addSubMenu()`
- **Signatures:** `function onOpen(e)`
- **Files:** `WebApp.gs (onOpen)` ✓
- **Auth:** onOpen is a simple trigger: no services that need authorization.
- **Scopes:** `https://www.googleapis.com/auth/script.container.ui (sidebars/dialogs/menus)`
- **Performance & quotas:** Simple triggers run at most 30 s.
- **Limitations:** Menu functions must be top-level (public) functions. onOpen does not run for view-only users.
- **Components:** [sheets-sidebar](components.md#sheets-sidebar), [custom-menu](components.md#custom-menu)
- **Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)
- **Docs:** [Custom menus](https://developers.google.com/apps-script/guides/menus) · [Simple triggers](https://developers.google.com/apps-script/guides/triggers)

## <a id="web-app-page"></a>Standalone web app page

- **Frontend:** Full-page app (shell, navigation, views) served by doGet.
- **Preferred:** doGet(e) → HtmlService.createTemplateFromFile('Index').evaluate().addMetaTag('viewport','width=device-width, initial-scale=1')
- **Alternative:** A static frontend hosted elsewhere calling the web app as a JSON API (see external-frontend).
- **When a different architecture is needed:** Public, SEO or high-traffic sites: a real web host; Apps Script is not a CDN.
- **Services:** HtmlService, ContentService
- **Methods:** `HtmlService.createTemplateFromFile()`, `HtmlOutput.addMetaTag()`, `HtmlOutput.setXFrameOptionsMode()`
- **Signatures:** `function doGet(e)`; `function include(filename)`
- **Files:** `WebApp.gs` ✓, `Index.html` ✓, `UiKit.html` ✓
- **Auth:** Deployment: Execute as Me | User accessing; Access: Only me | Domain | Anyone with Google account | Anyone.
- **Scopes:** `Depends on the services you call`
- **Performance & quotas:** Template code runs before any HTML is sent: keep it light, load data async.
- **Limitations:** Meta tags in HTML files are ignored (use addMetaTag). Every code change needs a new deployment version to reach /exec. Parameters c and sid are reserved.
- **Components:** [app-shell](components.md#app-shell), [mobile-navigation](components.md#mobile-navigation), [role-navigation](components.md#role-navigation), [responsive-breakpoints](components.md#responsive-breakpoints)
- **Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md), [21-deploy-version-maintain.md](../recipes/21-deploy-version-maintain.md)
- **Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates) · [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices)

## <a id="spa-navigation"></a>Multi-page navigation inside one HTML app

- **Frontend:** Client-side router, breadcrumbs, tabs-as-routes, Back/Forward support.
- **Preferred:** Web apps: google.script.history.push/replace + setChangeHandler and google.script.url.getLocation.
- **Alternative:** Sidebars/dialogs: keep the current view in memory (history APIs are not intended there).
- **When a different architecture is needed:** Separate pages per role: PAGES map in doGet with ?page=.
- **Services:** HtmlService
- **Methods:** `google.script.history.push()`, `google.script.history.setChangeHandler()`, `google.script.url.getLocation()`
- **Signatures:** `doGet(e): e.parameter.page → allowlisted template`
- **Files:** `Index.html` ✓, `Router.html`
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** Render the view first, then fetch its data.
- **Limitations:** Your page runs in an iframe — window.location is not the address bar. History APIs are not recommended for apps embedded in Google Sites.
- **Components:** [app-shell](components.md#app-shell), [collapsible-side-nav](components.md#collapsible-side-nav), [tabs-subnav](components.md#tabs-subnav), [breadcrumbs](components.md#breadcrumbs), [spa-hash-router](components.md#spa-hash-router), [command-palette](components.md#command-palette)
- **Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)
- **Docs:** [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history) · [google.script.url reference](https://developers.google.com/apps-script/guides/html/reference/url)

## <a id="scheduled-automation"></a>Scheduled automation (daily/hourly job)

- **Frontend:** Status panel: schedule, last run, next run window, Reinstall button.
- **Preferred:** Declare TRIGGER_SPECS and install idempotently with Triggers.installAll() (deletes this account’s triggers for those handlers, recreates them).
- **Alternative:** One dispatcher trigger every N minutes that reads a _Schedules table (avoids the 20-trigger cap).
- **When a different architecture is needed:** Exact-second scheduling or high frequency: Cloud Scheduler + Cloud Run.
- **Services:** ScriptApp
- **Methods:** `ScriptApp.newTrigger(fn).timeBased().everyMinutes(n|1,5,10,15,30)`, `.atHour(h).everyDays(1)`, `.inTimezone(tz)`, `ScriptApp.getProjectTriggers()`, `ScriptApp.deleteTrigger(t)`
- **Signatures:** `api('triggers.list')`; `api('triggers.install')`; `function installTriggers()`
- **Files:** `Triggers.gs` ✓
- **Auth:** Route role 'admin'. Triggers run as their creator.
- **Scopes:** `https://www.googleapis.com/auth/script.scriptapp`
- **Performance & quotas:** Trigger runtime quota: 90 min/day consumer, 6 h/day Workspace.
- **Limitations:** atHour runs at a randomized minute within the hour (consistent day to day). 20 triggers per user per script. Other accounts’ triggers are invisible to you.
- **Components:** [task-project-management](components.md#task-project-management), [report-builder](components.md#report-builder), [background-job-progress](components.md#background-job-progress)
- **Recipes:** [11-trigger-management.md](../recipes/11-trigger-management.md)
- **Docs:** [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="long-running-task"></a>Long-running task (beyond 6 minutes)

- **Frontend:** Start button, progress bar, status message, Cancel.
- **Preferred:** Jobs.gs: enqueue a job; a recurring trigger claims it with a short lock + lease, runs bounded chunks until a time budget, checkpoints, resumes next run.
- **Alternative:** Split work by natural partitions (one sheet per run) when progress tracking is not needed.
- **When a different architecture is needed:** CPU-heavy or very long processing: Cloud Run job / Cloud Functions triggered by Apps Script.
- **Services:** ScriptApp, LockService, PropertiesService, SpreadsheetApp
- **Methods:** `ScriptApp.newTrigger().timeBased().after(ms) (minimum delay, not exact)`, `LockService.getScriptLock().tryLock()`
- **Signatures:** `api('jobs.start', { type, params })`; `const APP_JOB_HANDLERS = { myJob: { init(params), step(job, params) → { cursor, processed, done } } }`
- **Files:** `Jobs.gs` ✓, `Triggers.gs` ✓
- **Auth:** Route role 'editor'; only clientCanStart job types.
- **Scopes:** `https://www.googleapis.com/auth/script.scriptapp`
- **Performance & quotas:** Script runtime: 6 min per execution (all accounts). Keep each step well under a minute.
- **Limitations:** Do NOT hold the script lock for minutes (it blocks every other writer). A crash between work and checkpoint repeats a chunk — make steps idempotent.
- **Components:** [payment-installment-tracker](components.md#payment-installment-tracker), [campaign-messaging](components.md#campaign-messaging), [background-job-progress](components.md#background-job-progress), [cold-email-engine](components.md#cold-email-engine)
- **Recipes:** [10-checkpointed-batch-jobs.md](../recipes/10-checkpointed-batch-jobs.md)
- **Docs:** [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas) · [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

## <a id="job-status"></a>Background job status & progress UI

- **Frontend:** Progress bar (indeterminate while QUEUED), processed/total, message, Cancel, history list.
- **Preferred:** Poll jobs.get every 1.5–5 s with back-off while the tab is visible; stop at DONE/FAILED/CANCELLED.
- **Alternative:** Email/notification when done for very long jobs instead of polling.
- **When a different architecture is needed:** Real-time progress for many users: external backend with websockets.
- **Services:** SpreadsheetApp
- **Methods:** `Jobs.get()`, `Jobs.list()`, `Jobs.cancel()`
- **Signatures:** `api('jobs.get', { id }) → { status, processed, total, percent, message }`
- **Files:** `Jobs.gs` ✓, `Ops.html`
- **Auth:** Route role 'viewer'.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Each poll is an execution; back off and pause in hidden tabs.
- **Limitations:** QUEUED can last up to a minute or more (trigger start latency).
- **Components:** [goal-progress](components.md#goal-progress), [campaign-messaging](components.md#campaign-messaging), [background-job-progress](components.md#background-job-progress), [cold-email-engine](components.md#cold-email-engine)
- **Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)
- **Docs:** [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

## <a id="external-api-data"></a>Show data from an external API

- **Frontend:** Loading state, error with retry, last-updated time.
- **Preferred:** Fetch server-side with Http.request (retries 429/5xx with back-off, never retries 4xx), cache the result in CacheService.
- **Alternative:** A scheduled job copies the API data into a sheet; the UI reads the sheet (fast, quota-friendly).
- **When a different architecture is needed:** APIs needing streaming, websockets or client certificates: an external backend.
- **Services:** UrlFetchApp, CacheService, PropertiesService
- **Methods:** `UrlFetchApp.fetch(url, { muteHttpExceptions: true })`, `UrlFetchApp.fetchAll(requests)`
- **Signatures:** `Http.request(url, { method, headers, payload, idempotent })`; `Http.json(url, options)`; `Http.paginate(fetchPage, { deadline })`
- **Files:** `Http.gs` ✓, `Config.gs (getSecret_)` ✓
- **Auth:** API keys in Script Properties only.
- **Scopes:** `https://www.googleapis.com/auth/script.external_request`
- **Performance & quotas:** URL Fetch calls: 20,000/day consumer, 100,000/day Workspace; 50 MB per response.
- **Limitations:** Never call external APIs from the browser with your secret key. Response size 50 MB; URL length 2 KB.
- **Components:** [maps-location](components.md#maps-location)
- **Recipes:** [12-http-retries-pagination.md](../recipes/12-http-retries-pagination.md)
- **Docs:** [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="charts"></a>Charts (line, bar, donut, scatter, funnel)

- **Frontend:** Charts with legends, tooltips, table view; colors from tokens.
- **Preferred:** Aggregate in .gs; render with the dependency-free charts.js (UiKit) inside HTML Service.
- **Alternative:** Google Charts loaded from gstatic.com (cannot be self-hosted per its terms) or native Sheets charts via sheet.newChart().
- **When a different architecture is needed:** Self-serve BI: Looker Studio connected to the sheet.
- **Services:** HtmlService, SpreadsheetApp
- **Methods:** `Sheet.newChart().setChartType(Charts.ChartType.LINE).addRange(range).build()`, `Sheet.insertChart(chart)`
- **Signatures:** `api('analytics.summary', { days }) → { weekly: [...], methods: [...] }`
- **Files:** `UiKit.html (charts.js)` ✓, `Dashboard.html`
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** Send dozens of points, not thousands of rows.
- **Limitations:** Google Charts needs network access to gstatic.com; its FAQ says chart data in HTTP requests may be logged temporarily.
- **Components:** [line-area-charts](components.md#line-area-charts), [bar-column-charts](components.md#bar-column-charts), [donut-pie-charts](components.md#donut-pie-charts), [scatter-charts](components.md#scatter-charts), [funnel-chart](components.md#funnel-chart), [date-range-filter-dashboard](components.md#date-range-filter-dashboard), [drill-down-detail](components.md#drill-down-detail), [native-sheets-charts](components.md#native-sheets-charts), [looker-studio-embed](components.md#looker-studio-embed), [mini-crm](components.md#mini-crm), [report-builder](components.md#report-builder)
- **Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)
- **Docs:** [Google Charts](https://developers.google.com/chart) · [Google Charts FAQ (hosting, data)](https://developers.google.com/chart/interactive/faq) · [EmbeddedChartBuilder (native Sheets charts)](https://developers.google.com/apps-script/reference/spreadsheet/embedded-chart-builder)

## <a id="file-upload"></a>Upload a file

- **Frontend:** Drag-and-drop zone + file picker, per-file progress and errors, retry.
- **Preferred:** FileReader.readAsDataURL → send base64 to files.upload → server checks type, extension, magic bytes, size → DriveApp folder.createFile(Utilities.newBlob(...)).
- **Alternative:** Pass a <form> containing <input type=file> to google.script.run (arrives as Blob); Google Picker upload view for large files.
- **When a different architecture is needed:** Large media or many files: resumable uploads directly to Drive/Cloud Storage from a backend-issued, narrowly scoped token.
- **Services:** DriveApp, Utilities
- **Methods:** `Utilities.base64Decode()`, `Utilities.newBlob(bytes, mime, name)`, `Folder.createFile(blob)`, `File.setTrashed(true)`
- **Signatures:** `api('files.upload', { name, mimeType, base64 }) → { id, name, url }`
- **Files:** `DriveFiles.gs` ✓, `AppRoutes.gs` ✓, `Uploads.html`
- **Auth:** Route role 'editor'.
- **Scopes:** `https://www.googleapis.com/auth/drive (or drive.file)`
- **Performance & quotas:** Base64 adds ~33%. The maximum google.script.run payload is not documented — test your largest file.
- **Limitations:** Exposing ScriptApp.getOAuthToken() to the browser hands it ALL the script’s scopes — avoid.
- **Components:** [file-upload-dropzone](components.md#file-upload-dropzone), [image-library](components.md#image-library), [camera-qr-scanner](components.md#camera-qr-scanner), [large-file-upload](components.md#large-file-upload)
- **Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)
- **Docs:** [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication) · [MDN: FileReader](https://developer.mozilla.org/en-US/docs/Web/API/FileReader)

## <a id="pdf-generation"></a>Generate a PDF (invoice, receipt, certificate)

- **Frontend:** Preview + “Download PDF” / “Email PDF”.
- **Preferred:** Copy a Google Docs template, replace {{placeholders}} literally, saveAndClose(), file.getAs(MimeType.PDF), save to a folder (Reports.gs).
- **Alternative:** Sheets range → PDF through the export URL with an OAuth header (widely used, not a documented API).
- **When a different architecture is needed:** Pixel-perfect or very high volume: an HTML-to-PDF service.
- **Services:** DriveApp, DocumentApp
- **Methods:** `File.makeCopy(name, folder)`, `Body.findText()`, `Text.insertText()`, `Document.saveAndClose()`, `File.getAs(MimeType.PDF)`
- **Signatures:** `Reports.pdfFromDocTemplate(templateId, folderId, fileName, values) → { pdfId, url }`
- **Files:** `Reports.gs` ✓
- **Auth:** Runs as the executing account (owner for "Execute as me").
- **Scopes:** `https://www.googleapis.com/auth/documents`, `https://www.googleapis.com/auth/drive`
- **Performance & quotas:** A few seconds per PDF; batch in a job.
- **Limitations:** Documents created per day: 250 consumer / 1,500 Workspace.
- **Components:** [invoice-receipt](components.md#invoice-receipt), [event-checkin](components.md#event-checkin), [invoice-quote-to-cash](components.md#invoice-quote-to-cash)
- **Recipes:** [15-pdf-reports.md](../recipes/15-pdf-reports.md)
- **Docs:** [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) · [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="send-email"></a>Send an email

- **Frontend:** Send button with result; quota warning when low.
- **Preferred:** MailApp.sendEmail({ to, subject, htmlBody, body }) with escaped template values and a recipient-quota guard.
- **Alternative:** GmailApp when you must read/label/draft (needs the restricted https://mail.google.com/ scope).
- **When a different architecture is needed:** Marketing volume: a transactional email provider (via UrlFetchApp).
- **Services:** MailApp
- **Methods:** `MailApp.sendEmail(message)`, `MailApp.getRemainingDailyQuota()`
- **Signatures:** `Messaging.sendEmail(to, subject, html, opts)`; `Messaging.render(template, data)`
- **Files:** `Messaging.gs` ✓
- **Auth:** Sends from the executing account.
- **Scopes:** `https://www.googleapis.com/auth/script.send_mail`
- **Performance & quotas:** Recipients/day: 100 consumer, 1,500 Workspace; 50 recipients per message.
- **Limitations:** Body max 200 KB consumer / 400 KB Workspace.
- **Components:** [campaign-messaging](components.md#campaign-messaging), [cold-email-engine](components.md#cold-email-engine)
- **Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md)
- **Docs:** [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="send-whatsapp"></a>Send WhatsApp messages

- **Frontend:** Template picker, variable mapping, preview, result “accepted”.
- **Preferred:** WhatsApp Cloud API template messages via UrlFetchApp (WhatsApp.gs), phone normalized to E.164 digits; statuses from the webhook.
- **Alternative:** A messaging provider/BSP API with its own rate limiting.
- **When a different architecture is needed:** Large campaigns with strict throughput: a dedicated messaging platform or backend worker.
- **Services:** UrlFetchApp, PropertiesService
- **Methods:** `UrlFetchApp.fetch(graphUrl, { method: "post", headers: { Authorization } })`
- **Signatures:** `WhatsApp.sendTemplate(to, templateName, languageCode, bodyParams, options) → messageId`
- **Files:** `WhatsApp.gs` ✓, `Webhook.gs` ✓
- **Auth:** Token in Script Properties (WABA_TOKEN).
- **Scopes:** `https://www.googleapis.com/auth/script.external_request`
- **Performance & quotas:** Counts against URL Fetch quota; send in job batches.
- **Limitations:** Templates required outside the 24-hour window; 200 = accepted, not delivered. Pin a Graph API version (v25.0 available until 2028-07-29).
- **Components:** [payment-installment-tracker](components.md#payment-installment-tracker), [whatsapp-panel](components.md#whatsapp-panel), [campaign-messaging](components.md#campaign-messaging), [native-mobile-push](components.md#native-mobile-push)
- **Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md)
- **Docs:** [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) · [Meta Graph API versions](https://developers.facebook.com/docs/graph-api/changelog/versions)

## <a id="receive-webhook"></a>Receive webhooks (Meta, Razorpay, Stripe, n8n…)

- **Frontend:** Ops view of the inbox (received, duplicate, failed, retried).
- **Preferred:** doPost: check ?key= against Script Properties, de-duplicate (cache + durable check), append to _Inbox, return JSON fast; processInbox() trigger handles events.
- **Alternative:** Verify signatures in a small proxy (Cloud Run / Worker) that forwards to Apps Script.
- **When a different architecture is needed:** Providers that require header signatures, non-200 status codes or very high volume.
- **Services:** ContentService, CacheService, LockService, SpreadsheetApp
- **Methods:** `ContentService.createTextOutput(json).setMimeType(JSON)`, `e.postData.contents`, `e.parameter`
- **Signatures:** `function doPost(e)`; `function processInbox()`; `getWebhookSources_() / getInboxHandlers_()`
- **Files:** `Webhook.gs` ✓, `Triggers.gs` ✓
- **Auth:** Secret key in the URL (headers are not available to doPost).
- **Scopes:** `Web app deployment (Anyone) + spreadsheets`
- **Performance & quotas:** "Execute as me": every request counts against the owner’s 30 simultaneous executions.
- **Limitations:** No request headers, no custom status codes, responses arrive via 302 redirect to script.googleusercontent.com.
- **Components:** —
- **Recipes:** [13-webhook-ingestion.md](../recipes/13-webhook-ingestion.md), [14-idempotency-dedup.md](../recipes/14-idempotency-dedup.md)
- **Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [Content Service (JSON/text output)](https://developers.google.com/apps-script/guides/content)

## <a id="payment-collection"></a>Collect a payment (link or checkout)

- **Frontend:** “Pay now” button opening the gateway page (target=_blank); status updates after verification.
- **Preferred:** Razorpay payment link with reference_id = your row id; mark Paid only after the webhook AND an API fetch confirm status + amount.
- **Alternative:** Standard Checkout: server creates the order; verify HMAC(order_id|payment_id) server-side with the key secret.
- **When a different architecture is needed:** Subscriptions, refunds at scale, PCI scope: a payments backend.
- **Services:** UrlFetchApp, Utilities
- **Methods:** `Utilities.computeHmacSha256Signature(value, key)`, `UrlFetchApp.fetch`
- **Signatures:** `Razorpay.createPaymentLink({ amount, referenceId, … })`; `Razorpay.verifyCheckoutSignature(orderId, paymentId, signature)`; `Razorpay.settlePayment_(rowId, paymentId)`
- **Files:** `Razorpay.gs` ✓, `Webhook.gs` ✓
- **Auth:** Key id/secret in Script Properties.
- **Scopes:** `https://www.googleapis.com/auth/script.external_request`
- **Performance & quotas:** Amounts in paise (₹500 → 50000).
- **Limitations:** Webhook signature header unreadable in Apps Script → re-verify via API.
- **Components:** [customer-portal](components.md#customer-portal), [payment-installment-tracker](components.md#payment-installment-tracker)
- **Recipes:** [13-webhook-ingestion.md](../recipes/13-webhook-ingestion.md)
- **Docs:** [Razorpay payment links API](https://razorpay.com/docs/payments/payment-links/apis/) · [Razorpay Standard Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/)

## <a id="calendar-booking"></a>Calendar availability & booking

- **Frontend:** Month view, day agenda, slot buttons, booking form, conflict message.
- **Preferred:** Slots from working hours minus CalendarApp events minus booked rows; re-check inside the lock, create the event, then the row (delete the event if the row fails).
- **Alternative:** Advanced Calendar service Freebusy.query for many calendars; Google Calendar appointment schedules when no custom logic is needed.
- **When a different architecture is needed:** Public booking at scale or payments-before-booking: a dedicated booking system.
- **Services:** CalendarApp, LockService, Utilities
- **Methods:** `CalendarApp.getCalendarById().getEvents(start, end)`, `Calendar.createEvent(title, start, end, { guests, sendInvites })`, `Utilities.parseDate(text, tz, pattern)`
- **Signatures:** `api('appointments.availability', { date, service })`; `api('appointments.book', { date, service, start, customerName })`; `api('appointments.range', { from, to })`
- **Files:** `AppRoutes.gs` ✓, `Schemas.gs (Appointments)` ✓
- **Auth:** Customers via ownRows; staff via roles.
- **Scopes:** `https://www.googleapis.com/auth/calendar`
- **Performance & quotas:** Calendar events created: 5,000/day consumer, 10,000/day Workspace.
- **Limitations:** Build slots from wall-clock strings in the project time zone (DST-safe).
- **Components:** [appointment-scheduler](components.md#appointment-scheduler), [appointment-booking](components.md#appointment-booking)
- **Recipes:** [26-calendar-booking.md](../recipes/26-calendar-booking.md)
- **Docs:** [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) · [Advanced Calendar service](https://developers.google.com/apps-script/advanced/calendar)

## <a id="google-form-processing"></a>Process Google Form submissions

- **Frontend:** Native Google Form (no HTML).
- **Preferred:** Installable onFormSubmit trigger on the linked spreadsheet; read e.namedValues / e.values; validate; act (email, row update).
- **Alternative:** Form-bound script with FormApp onFormSubmit and e.response.getItemResponses().
- **When a different architecture is needed:** Custom logic in the form itself (conditional pricing, live validation): an HTML Service form.
- **Services:** FormApp, ScriptApp, SpreadsheetApp
- **Methods:** `ScriptApp.newTrigger(fn).forSpreadsheet(ss).onFormSubmit().create()`, `e.namedValues`, `FormApp.openById().getResponses()`
- **Signatures:** `function onFormSubmitInstalled(e)`
- **Files:** `Triggers.gs` ✓, `FormWorkflows.gs`
- **Auth:** Runs as the trigger creator.
- **Scopes:** `https://www.googleapis.com/auth/forms.currentonly or forms`, `script.scriptapp`
- **Performance & quotas:** One execution per submission.
- **Limitations:** Script-made submissions do not fire triggers. Forms service can publish forms and control responders (setPublished, 2025).
- **Components:** [dynamic-form-builder](components.md#dynamic-form-builder), [google-forms-integration](components.md#google-forms-integration)
- **Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)
- **Docs:** [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) · [Event objects](https://developers.google.com/apps-script/guides/triggers/events) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)

## <a id="approval-workflow"></a>Approval workflow

- **Frontend:** Inbox, request detail with timeline, Approve/Reject with note.
- **Preferred:** Status fields readOnly to clients; a decide route validates role, blocks self-approval and double decisions inside the lock, notifies by email.
- **Alternative:** Approve-by-email: a signed link opening a doGet confirmation page (never act on GET without a confirm click).
- **When a different architecture is needed:** Multi-level approvals with SLAs and audit requirements: a workflow engine (e.g. AppSheet Automation, n8n).
- **Services:** LockService, MailApp, Session
- **Methods:** `Db.setFields() (trusted write)`, `MailApp.sendEmail()`
- **Signatures:** `api('requests.submit', { record })`; `api('requests.decide', { id, decision, note })`; `api('requests.list', { view })`
- **Files:** `AppRoutes.gs` ✓, `Schemas.gs (Requests)` ✓
- **Auth:** Approvers need the editor role; requesters see own rows.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`, `https://www.googleapis.com/auth/script.send_mail`
- **Performance & quotas:** One lock per decision.
- **Limitations:** Identity must be reliable (see user-identity-roles).
- **Components:** [approval-workflow](components.md#approval-workflow), [helpdesk-ticketing](components.md#helpdesk-ticketing), [hr-portal](components.md#hr-portal)
- **Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)
- **Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

## <a id="user-identity-roles"></a>Know who the user is; role-based access

- **Frontend:** Signed-in user chip; hide actions the role cannot use (server still enforces).
- **Preferred:** Session.getActiveUser().getEmail() on the server → role from _Users (cached 5 min) → Auth.require(ctx, role) per route.
- **Alternative:** Deploy as "User accessing" for reliable identity of external users (each authorizes the app).
- **When a different architecture is needed:** Non-Google users or passwordless login: an identity provider (Firebase Auth, Auth0…) + external backend, or a carefully built magic-link flow.
- **Services:** Session, CacheService, SpreadsheetApp
- **Methods:** `Session.getActiveUser().getEmail()`, `Session.getEffectiveUser()`
- **Signatures:** `Auth.context() → { email, role }`; `Auth.require(ctx, role)`; `Auth.atLeast(userRole, requiredRole)`
- **Files:** `Auth.gs` ✓, `Api.gs` ✓
- **Auth:** —
- **Scopes:** `https://www.googleapis.com/auth/userinfo.email`
- **Performance & quotas:** Role lookup cached in CacheService.
- **Limitations:** Email is blank in simple triggers, custom functions and "Execute as me" web apps for most visitors outside your Workspace domain.
- **Components:** [role-navigation](components.md#role-navigation), [customer-portal](components.md#customer-portal), [employee-attendance](components.md#employee-attendance), [approval-workflow](components.md#approval-workflow), [hr-portal](components.md#hr-portal), [user-roles-permissions](components.md#user-roles-permissions), [custom-auth-login](components.md#custom-auth-login)
- **Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)
- **Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

## <a id="row-level-security"></a>Users see only their own records (portal)

- **Frontend:** Customer portal lists only the caller’s rows.
- **Preferred:** Schema access.ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] } — Db filters by the server-side identity.
- **Alternative:** Per-customer spreadsheets shared individually (simple, but hard to aggregate).
- **When a different architecture is needed:** Strict multi-tenant isolation: a database with row-level security.
- **Services:** Session, SpreadsheetApp
- **Methods:** `Db.access_()`, `Db.visible_()`
- **Signatures:** `api('records.list', { table: 'Payments' }) // returns only own rows for customers`
- **Files:** `Db.gs` ✓, `Schemas.gs` ✓
- **Auth:** Identity must be reliable.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Filter happens after one table read.
- **Limitations:** Anyone with edit access to the spreadsheet can see all rows — share the sheet narrowly.
- **Components:** [customer-portal](components.md#customer-portal), [user-roles-permissions](components.md#user-roles-permissions), [encrypted-vault](components.md#encrypted-vault)
- **Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)
- **Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

## <a id="app-settings"></a>Admin settings & API keys

- **Frontend:** Settings form; secret fields are write-only (Replace/Test, never displayed).
- **Preferred:** Secrets in Script Properties via an admin-only setSecret route with an allowlist of names; non-secret settings in a settings table.
- **Alternative:** Google Cloud Secret Manager via UrlFetchApp (needs a GCP project) for regulated environments.
- **When a different architecture is needed:** Secrets that must be hidden from script editors: keep them in an external service — Script Properties are visible to project editors.
- **Services:** PropertiesService
- **Methods:** `PropertiesService.getScriptProperties().setProperty(key, value)`, `getProperty(key)`
- **Signatures:** `api('settings.get') → { values, secrets: { NAME: { set, updatedAt } } }`; `api('settings.setSecret', { name, value })`
- **Files:** `Settings.gs` ✓, `Config.gs` ✓
- **Auth:** Route role 'admin'.
- **Scopes:** —
- **Performance & quotas:** Properties: 9 KB per value, 500 KB per store; reads count toward a daily quota.
- **Limitations:** Never return secret values to the client or logs.
- **Components:** [admin-control-panel](components.md#admin-control-panel), [company-branding](components.md#company-branding), [encrypted-vault](components.md#encrypted-vault)
- **Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)
- **Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="user-preferences"></a>Per-user preferences

- **Frontend:** Toggles (notifications, theme, saved views).
- **Preferred:** A preferences table keyed by the server-side email (works in every deployment type — kit: NotificationPrefs in Schemas.gs); localStorage for purely cosmetic choices.
- **Alternative:** PropertiesService.getUserProperties() when the code runs as the user (bound sidebars, "Execute as: User accessing" web apps).
- **When a different architecture is needed:** —
- **Services:** SpreadsheetApp (via Db), PropertiesService
- **Methods:** `Db.get / Db.setFields on a table keyed by email`, `getUserProperties().setProperty()`
- **Signatures:** `api('notifications.prefs.save', { prefs })`
- **Files:** `Notifications.gs` ✓, `Schemas.gs` ✓
- **Auth:** Per user automatically.
- **Scopes:** —
- **Performance & quotas:** 9 KB per value.
- **Limitations:** User properties are per user per script; "Execute as me" web apps store them for the OWNER, not the visitor.
- **Components:** [column-visibility-saved-views](components.md#column-visibility-saved-views), [draft-autosave](components.md#draft-autosave), [notification-center](components.md#notification-center)
- **Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)
- **Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties)

## <a id="in-app-notifications"></a>In-app notifications (bell, inbox)

- **Frontend:** Bell with count, inbox grouped by day, mark read.
- **Preferred:** A _Notifications table (recipient, title, body, link, readAt); notify_() helper called by other routes; list filtered by server identity.
- **Alternative:** Email/WhatsApp only when the app is rarely open.
- **When a different architecture is needed:** Push notifications to phones: Firebase Cloud Messaging via a backend.
- **Services:** SpreadsheetApp, Session
- **Methods:** `Db.create()`, `Db.query()`
- **Signatures:** `api('notifications.list', { show })`; `api('notifications.markRead', { ids | all })`
- **Files:** `Notifications.gs` ✓
- **Auth:** Own rows only.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Prune read notifications regularly.
- **Limitations:** No push; counts refresh on navigation or polling.
- **Components:** [toasts-banners-alerts](components.md#toasts-banners-alerts), [notification-center](components.md#notification-center)
- **Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)
- **Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

## <a id="live-refresh"></a>Live refresh / near-real-time updates

- **Frontend:** Auto-refresh toggle, last-updated time, highlight of new rows.
- **Preferred:** Polling with back-off (15–60 s) only while document.visibilityState is visible.
- **Alternative:** Manual refresh button + refresh on tab focus.
- **When a different architecture is needed:** True real-time (chat, live boards): websockets/SSE from an external backend (e.g. Firebase, Supabase Realtime).
- **Services:** HtmlService
- **Methods:** `document.addEventListener("visibilitychange")`
- **Signatures:** `api('logs.recent', { limit })`
- **Files:** `Logs.html`
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** Each poll is an execution (30 simultaneous executions per user).
- **Limitations:** Apps Script cannot push to the browser.
- **Components:** [dashboard-export-refresh](components.md#dashboard-export-refresh), [execution-logs-viewer](components.md#execution-logs-viewer), [polling-live-refresh](components.md#polling-live-refresh), [realtime-websocket-push](components.md#realtime-websocket-push)
- **Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)
- **Docs:** [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="audit-log"></a>Audit log & error monitoring

- **Frontend:** Log viewer with level/category filters and details.
- **Preferred:** Log.gs: console.* (Executions page / Cloud Logging) + capped _Logs sheet with redaction; flush once per request.
- **Alternative:** Cloud Logging only (needs a standard Cloud project for full access).
- **When a different architecture is needed:** Compliance-grade audit trails: write-once storage (BigQuery, external log store).
- **Services:** console, SpreadsheetApp
- **Methods:** `console.log/console.error`, `Sheet.appendRow()`
- **Signatures:** `Log.info/warn/error(category, message, details)`; `api('logs.recent', { limit, level })`
- **Files:** `Log.gs` ✓
- **Auth:** Logs route role 'admin'.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Prune only past cap + slack.
- **Limitations:** Execution log in the editor is short-lived.
- **Components:** [activity-feed](components.md#activity-feed), [inventory-orders](components.md#inventory-orders), [execution-logs-viewer](components.md#execution-logs-viewer)
- **Recipes:** [19-errors-logging.md](../recipes/19-errors-logging.md)
- **Docs:** [Logging](https://developers.google.com/apps-script/guides/logging)

## <a id="search-autocomplete"></a>Search suggestions / autocomplete

- **Frontend:** Combobox with listbox, arrow keys, Enter, Esc, aria-activedescendant.
- **Preferred:** Debounced (200 ms) records.list with pageSize 6; drop stale responses.
- **Alternative:** Preload a small list (cities, products) once and filter client-side.
- **When a different architecture is needed:** Fuzzy/full-text search over large data: a search service.
- **Services:** SpreadsheetApp
- **Methods:** `Db.query({ search, pageSize: 6 })`
- **Signatures:** `api('records.list', { table, query: { search: term, pageSize: 6 } })`
- **Files:** `Search.html`
- **Auth:** Schema read.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Each keystroke burst = one execution after debounce.
- **Limitations:** Substring matching only.
- **Components:** [searchable-select](components.md#searchable-select), [autocomplete-search](components.md#autocomplete-search)
- **Recipes:** [17-search-autocomplete.md](../recipes/17-search-autocomplete.md)
- **Docs:** [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

## <a id="drag-drop-reorder"></a>Drag-and-drop reorder / move between columns

- **Frontend:** Draggable cards, drop indicators, keyboard alternative (menu / Alt+Arrow).
- **Preferred:** Fractional position = midpoint of neighbours → one row write per move (tasks.move).
- **Alternative:** Up/Down buttons that swap positions (two writes).
- **When a different architecture is needed:** Collaborative boards with many simultaneous users: real-time backend.
- **Services:** SpreadsheetApp, LockService
- **Methods:** `Db.update()`
- **Signatures:** `api('tasks.move', { id, status, position, expectedUpdatedAt })`
- **Files:** `AppRoutes.gs` ✓, `Board.html`
- **Auth:** Schema write.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** One small write per move.
- **Limitations:** HTML5 DnD is unreliable on touch screens — always provide the menu path.
- **Components:** [sales-pipeline](components.md#sales-pipeline), [kanban-board](components.md#kanban-board), [drag-and-drop](components.md#drag-and-drop)
- **Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)
- **Docs:** [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API)

## <a id="optimistic-update"></a>Optimistic UI with rollback

- **Frontend:** Change shows instantly; on failure it reverts with a message (and aria-live announcement).
- **Preferred:** Keep a copy of the old value; apply locally; call the route; restore on reject; on CONFLICT reload.
- **Alternative:** Pessimistic: disable control until the server confirms (simpler, slower).
- **When a different architecture is needed:** —
- **Services:** HtmlService
- **Methods:** `gasRun().catch(rollback)`
- **Signatures:** `—`
- **Files:** `UiKit.html` ✓
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** Feels instant despite 300–1500 ms server latency.
- **Limitations:** Do not use optimism for money movements.
- **Components:** [ui-states](components.md#ui-states), [inline-editing](components.md#inline-editing), [kanban-board](components.md#kanban-board), [optimistic-ui](components.md#optimistic-ui)
- **Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md)
- **Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

## <a id="embed-in-site"></a>Embed the app in Google Sites or another website

- **Frontend:** App inside an iframe.
- **Preferred:** Google Sites: Insert → Embed URL with the /exec URL.
- **Alternative:** Other sites: HtmlOutput.setXFrameOptionsMode(ALLOWALL) — then add your own clickjacking protection.
- **When a different architecture is needed:** Branded public sites: host the frontend yourself and call the web app as an API.
- **Services:** HtmlService
- **Methods:** `HtmlOutput.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)`
- **Signatures:** `renderPage_()`
- **Files:** `WebApp.gs` ✓
- **Auth:** Viewers may need to authorize.
- **Scopes:** —
- **Performance & quotas:** —
- **Limitations:** History APIs are not recommended inside Sites embeds. Third-party cookie policies can break sign-in inside iframes.
- **Components:** —
- **Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)
- **Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

## <a id="external-frontend"></a>External frontend (static site) calling Apps Script

- **Frontend:** Your own HTML/JS site using fetch() to the web app.
- **Preferred:** POST with Content-Type text/plain (a CORS "simple request", no preflight) and parse JSON from the response; auth with a key or signed token in the body.
- **Alternative:** An HTML form POST (no JS) or JSONP for read-only public data (ContentService guide warns to keep JSONP read-only).
- **When a different architecture is needed:** Anything needing headers, custom status codes, sessions or high traffic: a real backend (Cloud Run, Supabase Edge Functions).
- **Services:** ContentService
- **Methods:** `doPost(e) → e.postData.contents`, `ContentService.createTextOutput(json).setMimeType(JSON)`
- **Signatures:** `fetch(execUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })`
- **Files:** `Webhook.gs / AgentApi.gs` ✓
- **Auth:** No cookies/headers: use a key or short-lived signed token in the body.
- **Scopes:** `Web app deployment`
- **Performance & quotas:** 302 redirect adds latency; fetch follows it.
- **Limitations:** No OPTIONS preflight support (no doOptions), so JSON content-type requests fail from browsers. Community-verified pattern — test with your deployment.
- **Components:** [custom-auth-login](components.md#custom-auth-login)
- **Recipes:** [28-external-frontend-cors.md](../recipes/28-external-frontend-cors.md)
- **Docs:** [Content Service (JSON/text output)](https://developers.google.com/apps-script/guides/content) · [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

## <a id="ai-text"></a>AI features (classify, extract, draft)

- **Frontend:** Button or background job; show model output as a suggestion, never auto-send.
- **Preferred:** Anthropic Messages API via UrlFetchApp (AiClient.gs) with structured outputs (output_config.format json_schema) and refusal handling.
- **Alternative:** Gemini via the Vertex AI advanced service (GA 2026-01-12; needs a Cloud project with billing).
- **When a different architecture is needed:** Long generations or streaming UIs: an external backend (Apps Script cannot stream and stops at 6 minutes).
- **Services:** UrlFetchApp, VertexAI (advanced)
- **Methods:** `UrlFetchApp.fetch("https://api.anthropic.com/v1/messages")`, `VertexAI.Endpoints.generateContent(payload, model)`
- **Signatures:** `Ai.classify(text, labels)`; `Ai.json(prompt, schema)`; `Ai.generate(prompt, opts)`; `Ai.gemini(prompt)`
- **Files:** `AiClient.gs` ✓
- **Auth:** ANTHROPIC_API_KEY / GCP project in Script Properties.
- **Scopes:** `https://www.googleapis.com/auth/script.external_request`, `cloud-platform (Vertex)`
- **Performance & quotas:** Run bulk AI work as a job (one record per step).
- **Limitations:** Treat output as untrusted input; validate before writing or sending.
- **Components:** [ai-copilot](components.md#ai-copilot)
- **Recipes:** [25-ai-features.md](../recipes/25-ai-features.md)
- **Docs:** [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai) · [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app)

## <a id="ai-agent-access"></a>Let AI agents read/write app data

- **Frontend:** None (machine interface).
- **Preferred:** AgentApi.gs JSON-RPC endpoint with an API key, allowlisted tables/methods/jobs, rate limit; the stdio MCP bridge (mcp-bridge/server.mjs) exposes it to MCP clients like Claude Code.
- **Alternative:** Apps Script API scripts.run (needs a standard GCP project and OAuth).
- **When a different architecture is needed:** Multi-user agent platforms: a proper backend with per-user auth.
- **Services:** ContentService, CacheService
- **Methods:** `doPost(e)`, `CacheService (rate limit)`
- **Signatures:** `POST ?source=agent { method: 'records.list', params, apiKey }`
- **Files:** `AgentApi.gs` ✓, `mcp-bridge/server.mjs`
- **Auth:** AGENT_API_KEY + AGENT_ROLE; schema access still applies.
- **Scopes:** `Web app deployment`
- **Performance & quotas:** Rate limited per minute.
- **Limitations:** Not an MCP server by itself (no headers/status codes); never expose arbitrary function execution.
- **Components:** [ai-copilot](components.md#ai-copilot)
- **Recipes:** [25-ai-features.md](../recipes/25-ai-features.md)
- **Docs:** [Model Context Protocol](https://modelcontextprotocol.io) · [Apps Script API: execute functions](https://developers.google.com/apps-script/api/how-tos/execute)

## <a id="docs-slides-generation"></a>Generate Docs/Slides from data

- **Frontend:** Generate button + link to the new file.
- **Preferred:** Copy a template (DriveApp makeCopy) and replace placeholders (DocumentApp / SlidesApp replaceAllText).
- **Alternative:** Advanced Docs/Slides services batchUpdate for complex layouts.
- **When a different architecture is needed:** —
- **Services:** DriveApp, DocumentApp, SlidesApp
- **Methods:** `File.makeCopy()`, `Presentation.replaceAllText(find, replace)`, `Body.findText()`
- **Signatures:** `Reports.pdfFromDocTemplate(...)`
- **Files:** `Reports.gs` ✓
- **Auth:** Executing account owns the copies.
- **Scopes:** `documents`, `presentations`, `drive`
- **Performance & quotas:** Batch in jobs.
- **Limitations:** Presentations/Docs created per day quotas.
- **Components:** —
- **Recipes:** [15-pdf-reports.md](../recipes/15-pdf-reports.md)
- **Docs:** [SlidesApp](https://developers.google.com/apps-script/reference/slides/slides-app) · [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="drive-folders-sharing"></a>Per-client Drive folders & sharing

- **Frontend:** Create folder / share buttons with confirmation.
- **Preferred:** DriveApp.getFolderById(parent).createFolder(name); folder.addViewer(email) only after confirmation; store folder ids in the sheet.
- **Alternative:** Shared drives with group-based access (fewer per-file permissions).
- **When a different architecture is needed:** —
- **Services:** DriveApp
- **Methods:** `Folder.createFolder(name)`, `Folder.addViewer(email)`, `Folder.addEditor(email)`
- **Signatures:** `DriveFiles.createClientFolder_(clientId)`
- **Files:** `DriveFiles.gs` ✓
- **Auth:** Sharing sends notifications from the executing account.
- **Scopes:** `https://www.googleapis.com/auth/drive`
- **Performance & quotas:** —
- **Limitations:** Sharing is outward-facing — log every share.
- **Components:** —
- **Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)
- **Docs:** [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app)

## <a id="time-zone-display"></a>Correct dates and time zones

- **Frontend:** Show times in the business time zone and say which.
- **Preferred:** Set "timeZone" in appsscript.json; parse inputs with Utilities.parseDate(text, Session.getScriptTimeZone(), pattern); send ISO strings to the client.
- **Alternative:** Store UTC ISO strings in text columns when users span many zones; format per user in the browser.
- **When a different architecture is needed:** —
- **Services:** Session, Utilities
- **Methods:** `Session.getScriptTimeZone()`, `Utilities.formatDate(date, tz, pattern)`, `Utilities.parseDate(text, tz, pattern)`
- **Signatures:** `parseDateInput_(text)`; `formatDate_(date, pattern, tz)`
- **Files:** `Utils.gs` ✓
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** —
- **Limitations:** Spreadsheet and script time zones can differ — a frequent bug source (Session docs). new Date("yyyy-MM-dd") is UTC midnight.
- **Components:** [date-time-inputs](components.md#date-time-inputs), [appointment-scheduler](components.md#appointment-scheduler), [appointment-booking](components.md#appointment-booking)
- **Recipes:** [08-dates-time-zones.md](../recipes/08-dates-time-zones.md)
- **Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [Manifest (appsscript.json)](https://developers.google.com/apps-script/manifest)

## <a id="print-layout"></a>Print-friendly views

- **Frontend:** @media print hides navigation and controls; one-click Print.
- **Preferred:** window.print() with print CSS (UiKit includes print rules).
- **Alternative:** Generate a PDF (pdf-generation).
- **When a different architecture is needed:** —
- **Services:** HtmlService
- **Methods:** `window.print()`
- **Signatures:** `—`
- **Files:** `UiKit.html` ✓
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** —
- **Limitations:** Printing from a sidebar is awkward — open a dialog or web app tab.
- **Components:** [print-layout](components.md#print-layout), [invoice-receipt](components.md#invoice-receipt)
- **Recipes:** [15-pdf-reports.md](../recipes/15-pdf-reports.md)
- **Docs:** [HTML Service overview](https://developers.google.com/apps-script/guides/html)

## <a id="public-form-spam"></a>Public form protection (spam/abuse)

- **Frontend:** Hidden honeypot field; clear errors; no CAPTCHA by default.
- **Preferred:** Honeypot + per-email throttle (CacheService) + full server validation + unique constraints.
- **Alternative:** Google Forms (Google handles abuse) when custom logic is not needed.
- **When a different architecture is needed:** Targeted abuse: put a proxy with bot protection in front.
- **Services:** CacheService
- **Methods:** `CacheService.getScriptCache().get/put(key, n, 3600)`
- **Signatures:** `api('registrations.submit', { data })`
- **Files:** `AppRoutes.gs (submitRegistration_)` ✓
- **Auth:** role 'none' (public) — validate everything.
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** —
- **Limitations:** No IP address is available to Apps Script; throttle by email/session values.
- **Components:** [multi-step-wizard](components.md#multi-step-wizard), [booking-registration](components.md#booking-registration)
- **Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)
- **Docs:** [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache) · [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

## <a id="large-data"></a>Large datasets (50k+ rows)

- **Frontend:** Server pagination, pre-aggregated dashboards, background exports.
- **Preferred:** Pre-aggregate on a schedule; archive old rows to another spreadsheet; paginate everything.
- **Alternative:** Advanced Sheets API values.batchGet for column subsets.
- **When a different architecture is needed:** Hundreds of thousands of rows or concurrent writers: BigQuery / Cloud SQL (JDBC) / external DB; keep Apps Script for workflows.
- **Services:** SpreadsheetApp, Sheets (advanced), BigQuery (advanced), Jdbc
- **Methods:** `Sheets.Spreadsheets.Values.batchGet()`
- **Signatures:** `—`
- **Files:** `Db.gs` ✓
- **Auth:** —
- **Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)`
- **Performance & quotas:** Google support: up to 20 million cells or 100 MB per spreadsheet; the Apps Script Sheets guide suggests alternatives as you approach 10 million cells.
- **Limitations:** Performance degrades well before hard limits.
- **Components:** [server-side-pagination](components.md#server-side-pagination), [looker-studio-embed](components.md#looker-studio-embed)
- **Recipes:** [01-read-write-sheet-data.md](../recipes/01-read-write-sheet-data.md)
- **Docs:** [Files you can store in Google Drive (Sheets limits)](https://support.google.com/drive/answer/37603) · [Extending Google Sheets](https://developers.google.com/apps-script/guides/sheets) · [BigQuery advanced service](https://developers.google.com/apps-script/advanced/bigquery) · [JDBC (Cloud SQL, MySQL…)](https://developers.google.com/apps-script/guides/jdbc)

## <a id="offline-mode"></a>Offline mode / installable PWA

- **Frontend:** Works without network; installable icon.
- **Preferred:** Not supported in HTML Service (sandboxed iframe on a Google domain; you cannot register your own service worker for the app origin).
- **Alternative:** AppSheet (has offline support) or a self-hosted PWA that syncs with Apps Script when online.
- **When a different architecture is needed:** Field work without connectivity: AppSheet or a native/PWA app.
- **Services:** —
- **Methods:** —
- **Signatures:** `—`
- **Files:** —
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** —
- **Limitations:** Unverified edge cases aside, treat offline as unavailable for Apps Script web apps.
- **Components:** [offline-pwa](components.md#offline-pwa), [qr-attendance-kiosk](components.md#qr-attendance-kiosk)
- **Recipes:** —
- **Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions) · [AppSheet](https://about.appsheet.com/home/)

## <a id="realtime-push"></a>Real-time push (websockets, live collaboration)

- **Frontend:** Instant updates across users.
- **Preferred:** Not available: Apps Script has no websockets/SSE and cannot push to the browser.
- **Alternative:** Polling with back-off (live-refresh) for "near real time".
- **When a different architecture is needed:** Use Firebase/Supabase Realtime or another backend for live features.
- **Services:** —
- **Methods:** —
- **Signatures:** `—`
- **Files:** —
- **Auth:** —
- **Scopes:** —
- **Performance & quotas:** Polling costs executions.
- **Limitations:** —
- **Components:** [realtime-websocket-push](components.md#realtime-websocket-push)
- **Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)
- **Docs:** [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

