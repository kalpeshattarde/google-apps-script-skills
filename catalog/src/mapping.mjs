// UI requirement → implementation mapping. Source for catalog/ui-mapping.json.
// Keep entries factual; anything not verified in official docs is labelled.
import { DOC } from './docs.mjs';

const SHEETS_RW = ['https://www.googleapis.com/auth/spreadsheets.currentonly (bound) or .../auth/spreadsheets (openById)'];
const UI_SCOPE = 'https://www.googleapis.com/auth/script.container.ui (sidebars/dialogs/menus)';

export default [
  {
    id: 'kpi-cards', requirement: 'Dashboard KPI cards with period comparison', category: 'dashboards',
    frontend: 'Stat tiles (value, delta vs named period, sparkline) rendered from one JSON payload.',
    preferred: 'One server route computes every number for the selected range with Db.all() + in-memory aggregation; client renders tiles.',
    alternative: 'Pre-aggregate nightly into a _Summary sheet with a time-driven trigger; the route just reads that sheet. Or Looker Studio for read-only dashboards.',
    whenDifferent: 'Hundreds of thousands of rows or many concurrent viewers: aggregate in BigQuery or a database and keep Apps Script as the UI.',
    services: ['SpreadsheetApp', 'CacheService'], methods: ['Range.getValues()', 'CacheService.getScriptCache().put(key, json, seconds)'],
    signatures: ["api('dashboard.kpis', { from, to }) → { collected, due, overdue, collectedByDay[] }", 'function dashboardKpis_(from, to)'],
    files: ['AppRoutes.gs', 'Db.gs', 'Dashboard.html'], auth: "Route role 'viewer'.", scopes: SHEETS_RW,
    performance: 'One getValues() per table. Cache the result per range for 5–10 min (100 KB per cache value).',
    limitations: 'Never paginate aggregates (Db.query pages); use Db.all(). google.script.run cannot return Date objects.',
    docs: [DOC.spreadsheetApp, DOC.cache, DOC.scriptRun], recipes: ['recipes/23-charts-dashboards.md', 'recipes/01-read-write-sheet-data.md']
  },
  {
    id: 'searchable-table', requirement: 'Searchable, sortable table (small data)', category: 'tables',
    frontend: 'Table with search box, sortable headers (aria-sort), client-side filtering of a loaded dataset.',
    preferred: 'Up to a few thousand rows: load once with records.list (pageSize up to 500) and filter/sort in the browser.',
    alternative: 'Server-side search/sort/paginate (see server-filter-pagination) when data is larger or must stay private per row.',
    whenDifferent: 'Spreadsheet-native filtering (Filter views) may be enough for internal users who live in Sheets.',
    services: ['SpreadsheetApp'], methods: ['Sheet.getDataRange().getValues()'],
    signatures: ["api('records.list', { table, query: { pageSize: 500 } })"], files: ['Api.gs', 'Db.gs', 'Table.html'],
    auth: 'Schema access.read.', scopes: SHEETS_RW,
    performance: 'Keep payloads small (tens of KB). Debounce search input (200–300 ms).',
    limitations: 'Client-side filtering exposes every loaded row to the browser — do not use for data the user should not see.',
    docs: [DOC.range, DOC.communication], recipes: ['recipes/03-server-side-pagination-filtering.md']
  },
  {
    id: 'server-filter-pagination', requirement: 'Large table with server-side filtering and pagination', category: 'tables',
    frontend: 'Search, filter chips, sort headers and pager; each change sends a query object and renders one page.',
    preferred: 'Db.query(table, { search, filters, sort, page, pageSize }) — one read, filter/sort in memory, return one page.',
    alternative: 'TextFinder (Range.createTextFinder) for single-term lookups in very wide sheets; Advanced Sheets API for column subsets.',
    whenDifferent: 'Beyond ~50k rows or complex joins: Cloud SQL via JDBC, BigQuery, or an external database (e.g. Supabase) with Apps Script as glue.',
    services: ['SpreadsheetApp'], methods: ['Range.getValues()', 'Range.createTextFinder()'],
    signatures: ["api('records.list', { table, query: { search, filters: { status: ['Due'], amount: { gte: 5000 } }, sort: { field, dir }, page, pageSize } }) → { rows, total, page, pages }"],
    files: ['Db.gs (query, matches_)', 'Api.gs', 'Search.html'], auth: 'Schema access.read (+ ownRows for row-level).', scopes: SHEETS_RW,
    performance: 'Each call re-reads the table: fine to tens of thousands of rows. Guard against stale responses with a request counter.',
    limitations: 'No indexes; every query is a full scan. Substring search only.',
    docs: [DOC.range, DOC.sheetsGuide, DOC.jdbc, DOC.bigquery], recipes: ['recipes/03-server-side-pagination-filtering.md']
  },
  {
    id: 'submit-form', requirement: 'Submit a form', category: 'forms',
    frontend: 'HTML form with client validation, disabled submit while saving, field-level server errors.',
    preferred: "event.preventDefault(); gasRun('records.create', { table, record: UI.formData(form) }); map VALIDATION details with UI.showFieldErrors.",
    alternative: 'Pass the <form> element itself to google.script.run (must be the only parameter; file inputs arrive as Blobs).',
    whenDifferent: 'Simple surveys with no custom logic: Google Forms + onFormSubmit trigger.',
    services: ['HtmlService', 'SpreadsheetApp', 'LockService'], methods: ['google.script.run.withSuccessHandler().withFailureHandler()', 'Validate.record()'],
    signatures: ["api('records.create', { table, record }) → record | { ok:false, error:{ code:'VALIDATION', details:{ field: message } } }"],
    files: ['Api.gs', 'Validate.gs', 'Db.gs', 'Form.html'], auth: 'Schema access.write.', scopes: SHEETS_RW,
    performance: 'One lock + one write per submit.',
    limitations: 'Client validation is UX only; the server must validate every field. A Date cannot be passed as a parameter — send ISO strings.',
    docs: [DOC.communication, DOC.scriptRun], recipes: ['recipes/06-client-server-calls.md', 'recipes/07-validate-sanitize-inputs.md']
  },
  {
    id: 'save-record', requirement: 'Save a record safely (concurrent users)', category: 'tables',
    frontend: 'Save button with busy state and success/error toast; CONFLICT shows a reload prompt.',
    preferred: 'Db.update(table, id, patch, ctx, { expectedUpdatedAt }) inside LockService.getScriptLock(); writes only changed cells.',
    alternative: 'Document lock (getDocumentLock) for bound scripts if you only need per-document serialization.',
    whenDifferent: 'High write throughput (many writes per second): a database with transactions.',
    services: ['LockService', 'SpreadsheetApp'], methods: ['LockService.getScriptLock().tryLock(ms)', 'SpreadsheetApp.flush()', 'Range.setValues()'],
    signatures: ["api('records.update', { table, id, patch, expectedUpdatedAt })"], files: ['Db.gs', 'Api.gs'],
    auth: 'Schema access.write.', scopes: SHEETS_RW,
    performance: 'Hold the lock for milliseconds; flush before release (documented).',
    limitations: 'Locks coordinate scripts, not people typing in the sheet. tryLock is a no-op when already held — release only from the outermost section (Db.withLock_ is re-entrant).',
    docs: [DOC.lock, DOC.range], recipes: ['recipes/09-locks-concurrency.md']
  },
  {
    id: 'inline-edit', requirement: 'Inline cell editing in a table', category: 'tables',
    frontend: 'Editable cells (input/select) that save on blur/Enter, Escape cancels, optimistic value with rollback.',
    preferred: "Optimistic update + gasRun('records.update', { patch: { field }, expectedUpdatedAt }); rollback on error.",
    alternative: 'Edit in a drawer form for multi-field changes.', whenDifferent: 'Spreadsheet-like bulk editing: let users edit the sheet itself, protected ranges for computed columns.',
    services: ['SpreadsheetApp', 'LockService'], methods: ['Db.update() → writeCells_ (changed cells only)'],
    signatures: ["api('records.update', { table, id, patch: { status: 'Active' }, expectedUpdatedAt })"], files: ['Db.gs', 'Table.html'],
    auth: 'Schema access.write.', scopes: SHEETS_RW, performance: 'One small write per edit.',
    limitations: 'Each edit is a separate execution; do not fire on every keystroke.', docs: [DOC.range], recipes: ['recipes/02-schema-driven-crud.md']
  },
  {
    id: 'delete-record', requirement: 'Delete a record (with confirmation)', category: 'tables',
    frontend: 'Confirm dialog naming the record; optional Undo toast.',
    preferred: 'Soft delete: set archivedAt (Db.remove when the schema has archivedAt). Lists hide archived rows.',
    alternative: 'Hard delete with Sheet.deleteRow inside the lock (row numbers shift — never cache them).',
    whenDifferent: 'Legal retention rules: move rows to an archive spreadsheet with a scheduled job.',
    services: ['SpreadsheetApp', 'LockService'], methods: ['Sheet.deleteRow(row)', 'Db.remove()'],
    signatures: ["api('records.delete', { table, id }) → { id, archived }"], files: ['Db.gs', 'Api.gs'],
    auth: 'Schema access.delete (usually admin).', scopes: SHEETS_RW, performance: 'Soft delete = one small write.',
    limitations: 'Hard deletes are not undoable from the app.', docs: [DOC.sheet], recipes: ['recipes/02-schema-driven-crud.md']
  },
  {
    id: 'bulk-actions', requirement: 'Bulk actions on selected rows', category: 'tables',
    frontend: 'Row checkboxes, select-all-on-page, a bulk bar (N selected · Set status · Delete · Clear).',
    preferred: 'records.bulkUpdate / records.bulkDelete: one lock, one validation, one batched write per contiguous column run.',
    alternative: 'For thousands of rows, start a background job (Jobs.gs) and show progress.',
    whenDifferent: 'Selections across pages of a huge table: send the filter, not the ids, to a job.',
    services: ['SpreadsheetApp', 'LockService'], methods: ['Db.bulkUpdate()', 'Db.updateWhere()', 'Range.getFormulas()'],
    signatures: ["api('records.bulkUpdate', { table, ids: [...], patch })", "api('records.bulkDelete', { table, ids })"],
    files: ['Db.gs', 'Api.gs'], auth: 'Schema access.write/delete.', scopes: SHEETS_RW,
    performance: 'Max 500 ids per call; formulas restored and text re-protected on write.',
    limitations: 'The batch block rewrite can overwrite a human edit made in the same moment in those columns.', docs: [DOC.range], recipes: ['recipes/02-schema-driven-crud.md']
  },
  {
    id: 'csv-import', requirement: 'Import a CSV with column mapping and validation', category: 'forms',
    frontend: 'File picker → parse → map columns → preview with invalid cells highlighted → import → per-row errors.',
    preferred: 'Parse in the browser for preview; send rows in chunks of ≤500 to records.import (server validates each row, rejects duplicates, writes valid rows in one call).',
    alternative: 'Upload the CSV to Drive and parse server-side with Utilities.parseCsv inside a background job.',
    whenDifferent: 'Recurring imports from another system: schedule a pull via UrlFetchApp or use the Sheets API from that system.',
    services: ['SpreadsheetApp', 'Utilities'], methods: ['Utilities.parseCsv(csv)', 'Db.importRows()'],
    signatures: ["api('records.import', { table, rows: [...], offset }) → { created, failed: [{ row, details }] }"],
    files: ['Db.gs', 'Api.gs', 'Uploads.html'], auth: 'Full write access to the table.', scopes: SHEETS_RW,
    performance: 'One write per chunk. Keep each call to a few hundred KB.',
    limitations: 'Validation in the preview is advisory; the server result is authoritative.', docs: [DOC.utilities, DOC.csvInjection], recipes: ['recipes/22-file-uploads-csv-import.md']
  },
  {
    id: 'csv-export', requirement: 'Export / download data as CSV', category: 'tables',
    frontend: 'Export button → file download (Blob + <a download>).',
    preferred: "records.export returns { filename, csv }; client calls UI.download(filename, csv). Cells starting with = + - @ are prefixed with ' (CSV injection).",
    alternative: 'Write a CSV file to Drive (DriveApp.createFile) and return its URL — better for very large exports via a job.',
    whenDifferent: 'Users who need the data in Sheets: share a filtered view or copy to a new spreadsheet.',
    services: ['SpreadsheetApp', 'DriveApp'], methods: ['toCsv_()', 'DriveApp.createFile(name, content, MimeType.CSV)'],
    signatures: ["api('records.export', { table, query }) → { filename, csv, truncated }"], files: ['Db.gs (toCsv_)', 'Api.gs'],
    auth: "Route role 'viewer' + schema read.", scopes: SHEETS_RW, performance: 'Capped at 500 rows per call in this kit.',
    limitations: 'Downloads work in HTML Service (sandbox allows downloads). Excel needs a UTF-8 BOM for non-ASCII text (UI.download adds it).',
    docs: [DOC.htmlRestrictions, DOC.csvInjection], recipes: ['recipes/22-file-uploads-csv-import.md']
  },
  {
    id: 'sidebar-in-sheets', requirement: 'Sidebar inside Google Sheets / Docs', category: 'layout',
    frontend: 'Single-column UI designed for ~300 px; Close button calls google.script.host.close().',
    preferred: "SpreadsheetApp.getUi().showSidebar(HtmlService.createTemplateFromFile('Sidebar').evaluate().setTitle(title))",
    alternative: 'A Workspace add-on (Card Service) when you need Gmail/Calendar/Drive or mobile support.',
    whenDifferent: 'Wide tables or dashboards: use a modal dialog or web app instead.',
    services: ['HtmlService', 'SpreadsheetApp.getUi()'], methods: ['Ui.showSidebar(html)', 'google.script.host.close()', 'google.script.host.editor.focus()'],
    signatures: ['function showSidebar()', "api('sheet.selection') → { row, record }"], files: ['WebApp.gs (showSidebar)', 'Sidebar.html'],
    auth: 'Runs as the user who opened it.', scopes: [UI_SCOPE],
    performance: 'Sidebars do not pause the server script; calls are async.',
    limitations: 'Width fixed by Google (≈300 px in practice; setWidth is documented for dialogs only). Desktop editors only. No selection-change events — poll or refresh.',
    docs: [DOC.dialogs, DOC.host], recipes: ['recipes/04-menus-sidebars-dialogs.md']
  },
  {
    id: 'dialog-in-sheets', requirement: 'Modal / modeless dialog in Sheets', category: 'layout',
    frontend: 'Larger HTML UI (forms, wizards, previews) with its own close button.',
    preferred: 'Ui.showModalDialog(html.setWidth(w).setHeight(h), title); the dialog closes itself with google.script.host.close().',
    alternative: 'Ui.showModelessDialog for a non-blocking panel; Ui.alert/prompt for simple yes/no or one input (these pause the server script).',
    whenDifferent: 'Full applications: a web app.', services: ['HtmlService'], methods: ['Ui.showModalDialog()', 'HtmlOutput.setWidth()/setHeight()', 'google.script.host.setWidth()/setHeight()'],
    signatures: ['function showDialog()'], files: ['WebApp.gs (showDialog)', 'Dialog.html'], auth: 'Runs as the user.', scopes: [UI_SCOPE],
    performance: 'Same as sidebars.', limitations: 'Only the user or the dialog itself can close it.', docs: [DOC.dialogs, DOC.host], recipes: ['recipes/04-menus-sidebars-dialogs.md']
  },
  {
    id: 'custom-menu', requirement: 'Custom menu in the spreadsheet', category: 'layout',
    frontend: 'Native Sheets menu (no HTML).',
    preferred: 'function onOpen() { SpreadsheetApp.getUi().createMenu(name).addItem(label, fnName).addToUi(); }',
    alternative: 'Drawings/images with assigned scripts for one-click buttons on a sheet.',
    whenDifferent: 'Users outside the spreadsheet: web app.', services: ['SpreadsheetApp.getUi()'], methods: ['Ui.createMenu()', 'Menu.addItem()', 'Menu.addSeparator()', 'Menu.addSubMenu()'],
    signatures: ['function onOpen(e)'], files: ['WebApp.gs (onOpen)'], auth: 'onOpen is a simple trigger: no services that need authorization.', scopes: [UI_SCOPE],
    performance: 'Simple triggers run at most 30 s.', limitations: 'Menu functions must be top-level (public) functions. onOpen does not run for view-only users.', docs: [DOC.menus, DOC.triggers], recipes: ['recipes/04-menus-sidebars-dialogs.md']
  },
  {
    id: 'web-app-page', requirement: 'Standalone web app page', category: 'layout',
    frontend: 'Full-page app (shell, navigation, views) served by doGet.',
    preferred: "doGet(e) → HtmlService.createTemplateFromFile('Index').evaluate().addMetaTag('viewport','width=device-width, initial-scale=1')",
    alternative: 'A static frontend hosted elsewhere calling the web app as a JSON API (see external-frontend).',
    whenDifferent: 'Public, SEO or high-traffic sites: a real web host; Apps Script is not a CDN.',
    services: ['HtmlService', 'ContentService'], methods: ['HtmlService.createTemplateFromFile()', 'HtmlOutput.addMetaTag()', 'HtmlOutput.setXFrameOptionsMode()'],
    signatures: ['function doGet(e)', 'function include(filename)'], files: ['WebApp.gs', 'Index.html', 'UiKit.html'],
    auth: "Deployment: Execute as Me | User accessing; Access: Only me | Domain | Anyone with Google account | Anyone.", scopes: ['Depends on the services you call'],
    performance: 'Template code runs before any HTML is sent: keep it light, load data async.',
    limitations: 'Meta tags in HTML files are ignored (use addMetaTag). Every code change needs a new deployment version to reach /exec. Parameters c and sid are reserved.',
    docs: [DOC.webApps, DOC.htmlTemplates, DOC.htmlBest], recipes: ['recipes/05-templated-web-app.md', 'recipes/21-deploy-version-maintain.md']
  },
  {
    id: 'spa-navigation', requirement: 'Multi-page navigation inside one HTML app', category: 'layout',
    frontend: 'Client-side router, breadcrumbs, tabs-as-routes, Back/Forward support.',
    preferred: 'Web apps: google.script.history.push/replace + setChangeHandler and google.script.url.getLocation.',
    alternative: 'Sidebars/dialogs: keep the current view in memory (history APIs are not intended there).',
    whenDifferent: 'Separate pages per role: PAGES map in doGet with ?page=.', services: ['HtmlService'], methods: ['google.script.history.push()', 'google.script.history.setChangeHandler()', 'google.script.url.getLocation()'],
    signatures: ['doGet(e): e.parameter.page → allowlisted template'], files: ['Index.html', 'Router.html'], auth: '—', scopes: [],
    performance: 'Render the view first, then fetch its data.', limitations: 'Your page runs in an iframe — window.location is not the address bar. History APIs are not recommended for apps embedded in Google Sites.',
    docs: [DOC.historyApi, DOC.urlApi], recipes: ['recipes/05-templated-web-app.md']
  },
  {
    id: 'scheduled-automation', requirement: 'Scheduled automation (daily/hourly job)', category: 'automation',
    frontend: 'Status panel: schedule, last run, next run window, Reinstall button.',
    preferred: 'Declare TRIGGER_SPECS and install idempotently with Triggers.installAll() (deletes this account’s triggers for those handlers, recreates them).',
    alternative: 'One dispatcher trigger every N minutes that reads a _Schedules table (avoids the 20-trigger cap).',
    whenDifferent: 'Exact-second scheduling or high frequency: Cloud Scheduler + Cloud Run.',
    services: ['ScriptApp'], methods: ['ScriptApp.newTrigger(fn).timeBased().everyMinutes(n|1,5,10,15,30)', '.atHour(h).everyDays(1)', '.inTimezone(tz)', 'ScriptApp.getProjectTriggers()', 'ScriptApp.deleteTrigger(t)'],
    signatures: ["api('triggers.list')", "api('triggers.install')", 'function installTriggers()'], files: ['Triggers.gs'], auth: "Route role 'admin'. Triggers run as their creator.", scopes: ['https://www.googleapis.com/auth/script.scriptapp'],
    performance: 'Trigger runtime quota: 90 min/day consumer, 6 h/day Workspace.',
    limitations: 'atHour runs at a randomized minute within the hour (consistent day to day). 20 triggers per user per script. Other accounts’ triggers are invisible to you.',
    docs: [DOC.installable, DOC.clockTrigger, DOC.quotas], recipes: ['recipes/11-trigger-management.md']
  },
  {
    id: 'long-running-task', requirement: 'Long-running task (beyond 6 minutes)', category: 'automation',
    frontend: 'Start button, progress bar, status message, Cancel.',
    preferred: 'Jobs.gs: enqueue a job; a recurring trigger claims it with a short lock + lease, runs bounded chunks until a time budget, checkpoints, resumes next run.',
    alternative: 'Split work by natural partitions (one sheet per run) when progress tracking is not needed.',
    whenDifferent: 'CPU-heavy or very long processing: Cloud Run job / Cloud Functions triggered by Apps Script.',
    services: ['ScriptApp', 'LockService', 'PropertiesService', 'SpreadsheetApp'], methods: ['ScriptApp.newTrigger().timeBased().after(ms) (minimum delay, not exact)', 'LockService.getScriptLock().tryLock()'],
    signatures: ["api('jobs.start', { type, params })", 'const APP_JOB_HANDLERS = { myJob: { init(params), step(job, params) → { cursor, processed, done } } }'],
    files: ['Jobs.gs', 'Triggers.gs'], auth: "Route role 'editor'; only clientCanStart job types.", scopes: ['https://www.googleapis.com/auth/script.scriptapp'],
    performance: 'Script runtime: 6 min per execution (all accounts). Keep each step well under a minute.',
    limitations: 'Do NOT hold the script lock for minutes (it blocks every other writer). A crash between work and checkpoint repeats a chunk — make steps idempotent.',
    docs: [DOC.quotas, DOC.clockTrigger, DOC.lock], recipes: ['recipes/10-checkpointed-batch-jobs.md']
  },
  {
    id: 'job-status', requirement: 'Background job status & progress UI', category: 'automation',
    frontend: 'Progress bar (indeterminate while QUEUED), processed/total, message, Cancel, history list.',
    preferred: 'Poll jobs.get every 1.5–5 s with back-off while the tab is visible; stop at DONE/FAILED/CANCELLED.',
    alternative: 'Email/notification when done for very long jobs instead of polling.', whenDifferent: 'Real-time progress for many users: external backend with websockets.',
    services: ['SpreadsheetApp'], methods: ['Jobs.get()', 'Jobs.list()', 'Jobs.cancel()'],
    signatures: ["api('jobs.get', { id }) → { status, processed, total, percent, message }"], files: ['Jobs.gs', 'Ops.html'],
    auth: "Route role 'viewer'.", scopes: SHEETS_RW, performance: 'Each poll is an execution; back off and pause in hidden tabs.',
    limitations: 'QUEUED can last up to a minute or more (trigger start latency).', docs: [DOC.mdnVisibility], recipes: ['recipes/18-job-status-tracking.md']
  },
  {
    id: 'external-api-data', requirement: 'Show data from an external API', category: 'integrations',
    frontend: 'Loading state, error with retry, last-updated time.',
    preferred: 'Fetch server-side with Http.request (retries 429/5xx with back-off, never retries 4xx), cache the result in CacheService.',
    alternative: 'A scheduled job copies the API data into a sheet; the UI reads the sheet (fast, quota-friendly).',
    whenDifferent: 'APIs needing streaming, websockets or client certificates: an external backend.',
    services: ['UrlFetchApp', 'CacheService', 'PropertiesService'], methods: ['UrlFetchApp.fetch(url, { muteHttpExceptions: true })', 'UrlFetchApp.fetchAll(requests)'],
    signatures: ['Http.request(url, { method, headers, payload, idempotent })', 'Http.json(url, options)', 'Http.paginate(fetchPage, { deadline })'],
    files: ['Http.gs', 'Config.gs (getSecret_)'], auth: 'API keys in Script Properties only.', scopes: ['https://www.googleapis.com/auth/script.external_request'],
    performance: 'URL Fetch calls: 20,000/day consumer, 100,000/day Workspace; 50 MB per response.',
    limitations: 'Never call external APIs from the browser with your secret key. Response size 50 MB; URL length 2 KB.', docs: [DOC.urlFetch, DOC.quotas], recipes: ['recipes/12-http-retries-pagination.md']
  },
  {
    id: 'charts', requirement: 'Charts (line, bar, donut, scatter, funnel)', category: 'dashboards',
    frontend: 'Charts with legends, tooltips, table view; colors from tokens.',
    preferred: 'Aggregate in .gs; render with the dependency-free charts.js (UiKit) inside HTML Service.',
    alternative: 'Google Charts loaded from gstatic.com (cannot be self-hosted per its terms) or native Sheets charts via sheet.newChart().',
    whenDifferent: 'Self-serve BI: Looker Studio connected to the sheet.',
    services: ['HtmlService', 'SpreadsheetApp'], methods: ['Sheet.newChart().setChartType(Charts.ChartType.LINE).addRange(range).build()', 'Sheet.insertChart(chart)'],
    signatures: ["api('analytics.summary', { days }) → { weekly: [...], methods: [...] }"], files: ['UiKit.html (charts.js)', 'Dashboard.html'],
    auth: '—', scopes: [], performance: 'Send dozens of points, not thousands of rows.',
    limitations: 'Google Charts needs network access to gstatic.com; its FAQ says chart data in HTTP requests may be logged temporarily.', docs: [DOC.charts, DOC.chartsFaq, DOC.embeddedChart], recipes: ['recipes/23-charts-dashboards.md']
  },
  {
    id: 'file-upload', requirement: 'Upload a file', category: 'forms',
    frontend: 'Drag-and-drop zone + file picker, per-file progress and errors, retry.',
    preferred: 'FileReader.readAsDataURL → send base64 to files.upload → server checks type, extension, magic bytes, size → DriveApp folder.createFile(Utilities.newBlob(...)).',
    alternative: 'Pass a <form> containing <input type=file> to google.script.run (arrives as Blob); Google Picker upload view for large files.',
    whenDifferent: 'Large media or many files: resumable uploads directly to Drive/Cloud Storage from a backend-issued, narrowly scoped token.',
    services: ['DriveApp', 'Utilities'], methods: ['Utilities.base64Decode()', 'Utilities.newBlob(bytes, mime, name)', 'Folder.createFile(blob)', 'File.setTrashed(true)'],
    signatures: ["api('files.upload', { name, mimeType, base64 }) → { id, name, url }"], files: ['DriveFiles.gs', 'AppRoutes.gs', 'Uploads.html'],
    auth: "Route role 'editor'.", scopes: ['https://www.googleapis.com/auth/drive (or drive.file)'],
    performance: 'Base64 adds ~33%. The maximum google.script.run payload is not documented — test your largest file.',
    limitations: 'Exposing ScriptApp.getOAuthToken() to the browser hands it ALL the script’s scopes — avoid.', docs: [DOC.driveApp, DOC.communication, DOC.mdnFileReader], recipes: ['recipes/22-file-uploads-csv-import.md']
  },
  {
    id: 'pdf-generation', requirement: 'Generate a PDF (invoice, receipt, certificate)', category: 'integrations',
    frontend: 'Preview + “Download PDF” / “Email PDF”.',
    preferred: 'Copy a Google Docs template, replace {{placeholders}} literally, saveAndClose(), file.getAs(MimeType.PDF), save to a folder (Reports.gs).',
    alternative: 'Sheets range → PDF through the export URL with an OAuth header (widely used, not a documented API).',
    whenDifferent: 'Pixel-perfect or very high volume: an HTML-to-PDF service.',
    services: ['DriveApp', 'DocumentApp'], methods: ['File.makeCopy(name, folder)', 'Body.findText()', 'Text.insertText()', 'Document.saveAndClose()', 'File.getAs(MimeType.PDF)'],
    signatures: ['Reports.pdfFromDocTemplate(templateId, folderId, fileName, values) → { pdfId, url }'], files: ['Reports.gs'],
    auth: 'Runs as the executing account (owner for "Execute as me").', scopes: ['https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/drive'],
    performance: 'A few seconds per PDF; batch in a job.', limitations: 'Documents created per day: 250 consumer / 1,500 Workspace.', docs: [DOC.documentApp, DOC.driveApp, DOC.quotas], recipes: ['recipes/15-pdf-reports.md']
  },
  {
    id: 'send-email', requirement: 'Send an email', category: 'integrations',
    frontend: 'Send button with result; quota warning when low.',
    preferred: 'MailApp.sendEmail({ to, subject, htmlBody, body }) with escaped template values and a recipient-quota guard.',
    alternative: 'GmailApp when you must read/label/draft (needs the restricted https://mail.google.com/ scope).',
    whenDifferent: 'Marketing volume: a transactional email provider (via UrlFetchApp).',
    services: ['MailApp'], methods: ['MailApp.sendEmail(message)', 'MailApp.getRemainingDailyQuota()'],
    signatures: ['Messaging.sendEmail(to, subject, html, opts)', 'Messaging.render(template, data)'], files: ['Messaging.gs'],
    auth: 'Sends from the executing account.', scopes: ['https://www.googleapis.com/auth/script.send_mail'],
    performance: 'Recipients/day: 100 consumer, 1,500 Workspace; 50 recipients per message.', limitations: 'Body max 200 KB consumer / 400 KB Workspace.', docs: [DOC.mailApp, DOC.quotas], recipes: ['recipes/16-email-whatsapp-messaging.md']
  },
  {
    id: 'send-whatsapp', requirement: 'Send WhatsApp messages', category: 'integrations',
    frontend: 'Template picker, variable mapping, preview, result “accepted”.',
    preferred: 'WhatsApp Cloud API template messages via UrlFetchApp (WhatsApp.gs), phone normalized to E.164 digits; statuses from the webhook.',
    alternative: 'A messaging provider/BSP API with its own rate limiting.',
    whenDifferent: 'Large campaigns with strict throughput: a dedicated messaging platform or backend worker.',
    services: ['UrlFetchApp', 'PropertiesService'], methods: ['UrlFetchApp.fetch(graphUrl, { method: "post", headers: { Authorization } })'],
    signatures: ['WhatsApp.sendTemplate(to, templateName, languageCode, bodyParams, options) → messageId'], files: ['WhatsApp.gs', 'Webhook.gs'],
    auth: 'Token in Script Properties (WABA_TOKEN).', scopes: ['https://www.googleapis.com/auth/script.external_request'],
    performance: 'Counts against URL Fetch quota; send in job batches.', limitations: 'Templates required outside the 24-hour window; 200 = accepted, not delivered. Pin a Graph API version (v25.0 available until 2028-07-29).',
    docs: [DOC.whatsappCloud, DOC.graphVersions], recipes: ['recipes/16-email-whatsapp-messaging.md']
  },
  {
    id: 'receive-webhook', requirement: 'Receive webhooks (Meta, Razorpay, Stripe, n8n…)', category: 'integrations',
    frontend: 'Ops view of the inbox (received, duplicate, failed, retried).',
    preferred: 'doPost: check ?key= against Script Properties, de-duplicate (cache + durable check), append to _Inbox, return JSON fast; processInbox() trigger handles events.',
    alternative: 'Verify signatures in a small proxy (Cloud Run / Worker) that forwards to Apps Script.',
    whenDifferent: 'Providers that require header signatures, non-200 status codes or very high volume.',
    services: ['ContentService', 'CacheService', 'LockService', 'SpreadsheetApp'], methods: ['ContentService.createTextOutput(json).setMimeType(JSON)', 'e.postData.contents', 'e.parameter'],
    signatures: ['function doPost(e)', 'function processInbox()', 'getWebhookSources_() / getInboxHandlers_()'], files: ['Webhook.gs', 'Triggers.gs'],
    auth: 'Secret key in the URL (headers are not available to doPost).', scopes: ['Web app deployment (Anyone) + spreadsheets'],
    performance: '"Execute as me": every request counts against the owner’s 30 simultaneous executions.',
    limitations: 'No request headers, no custom status codes, responses arrive via 302 redirect to script.googleusercontent.com.', docs: [DOC.webApps, DOC.content], recipes: ['recipes/13-webhook-ingestion.md', 'recipes/14-idempotency-dedup.md']
  },
  {
    id: 'payment-collection', requirement: 'Collect a payment (link or checkout)', category: 'integrations',
    frontend: '“Pay now” button opening the gateway page (target=_blank); status updates after verification.',
    preferred: 'Razorpay payment link with reference_id = your row id; mark Paid only after the webhook AND an API fetch confirm status + amount.',
    alternative: 'Standard Checkout: server creates the order; verify HMAC(order_id|payment_id) server-side with the key secret.',
    whenDifferent: 'Subscriptions, refunds at scale, PCI scope: a payments backend.',
    services: ['UrlFetchApp', 'Utilities'], methods: ['Utilities.computeHmacSha256Signature(value, key)', 'UrlFetchApp.fetch'],
    signatures: ['Razorpay.createPaymentLink({ amount, referenceId, … })', 'Razorpay.verifyCheckoutSignature(orderId, paymentId, signature)', 'Razorpay.settlePayment_(rowId, paymentId)'],
    files: ['Razorpay.gs', 'Webhook.gs'], auth: 'Key id/secret in Script Properties.', scopes: ['https://www.googleapis.com/auth/script.external_request'],
    performance: 'Amounts in paise (₹500 → 50000).', limitations: 'Webhook signature header unreadable in Apps Script → re-verify via API.', docs: [DOC.razorpayLinks, DOC.razorpayCheckout], recipes: ['recipes/13-webhook-ingestion.md']
  },
  {
    id: 'calendar-booking', requirement: 'Calendar availability & booking', category: 'business',
    frontend: 'Month view, day agenda, slot buttons, booking form, conflict message.',
    preferred: 'Slots from working hours minus CalendarApp events minus booked rows; re-check inside the lock, create the event, then the row (delete the event if the row fails).',
    alternative: 'Advanced Calendar service Freebusy.query for many calendars; Google Calendar appointment schedules when no custom logic is needed.',
    whenDifferent: 'Public booking at scale or payments-before-booking: a dedicated booking system.',
    services: ['CalendarApp', 'LockService', 'Utilities'], methods: ['CalendarApp.getCalendarById().getEvents(start, end)', 'Calendar.createEvent(title, start, end, { guests, sendInvites })', 'Utilities.parseDate(text, tz, pattern)'],
    signatures: ["api('appointments.availability', { date, service })", "api('appointments.book', { date, service, start, customerName })", "api('appointments.range', { from, to })"],
    files: ['AppRoutes.gs', 'Schemas.gs (Appointments)'], auth: 'Customers via ownRows; staff via roles.', scopes: ['https://www.googleapis.com/auth/calendar'],
    performance: 'Calendar events created: 5,000/day consumer, 10,000/day Workspace.', limitations: 'Build slots from wall-clock strings in the project time zone (DST-safe).', docs: [DOC.calendarApp, DOC.calendarAdvanced], recipes: ['recipes/26-calendar-booking.md']
  },
  {
    id: 'google-form-processing', requirement: 'Process Google Form submissions', category: 'forms',
    frontend: 'Native Google Form (no HTML).',
    preferred: 'Installable onFormSubmit trigger on the linked spreadsheet; read e.namedValues / e.values; validate; act (email, row update).',
    alternative: 'Form-bound script with FormApp onFormSubmit and e.response.getItemResponses().',
    whenDifferent: 'Custom logic in the form itself (conditional pricing, live validation): an HTML Service form.',
    services: ['FormApp', 'ScriptApp', 'SpreadsheetApp'], methods: ["ScriptApp.newTrigger(fn).forSpreadsheet(ss).onFormSubmit().create()", 'e.namedValues', 'FormApp.openById().getResponses()'],
    signatures: ['function onFormSubmitInstalled(e)'], files: ['Triggers.gs', 'FormWorkflows.gs'], auth: 'Runs as the trigger creator.', scopes: ['https://www.googleapis.com/auth/forms.currentonly or forms', 'script.scriptapp'],
    performance: 'One execution per submission.', limitations: 'Script-made submissions do not fire triggers. Forms service can publish forms and control responders (setPublished, 2025).', docs: [DOC.formApp, DOC.events, DOC.installable], recipes: ['recipes/27-forms-workflows.md']
  },
  {
    id: 'approval-workflow', requirement: 'Approval workflow', category: 'business',
    frontend: 'Inbox, request detail with timeline, Approve/Reject with note.',
    preferred: 'Status fields readOnly to clients; a decide route validates role, blocks self-approval and double decisions inside the lock, notifies by email.',
    alternative: 'Approve-by-email: a signed link opening a doGet confirmation page (never act on GET without a confirm click).',
    whenDifferent: 'Multi-level approvals with SLAs and audit requirements: a workflow engine (e.g. AppSheet Automation, n8n).',
    services: ['LockService', 'MailApp', 'Session'], methods: ['Db.setFields() (trusted write)', 'MailApp.sendEmail()'],
    signatures: ["api('requests.submit', { record })", "api('requests.decide', { id, decision, note })", "api('requests.list', { view })"], files: ['AppRoutes.gs', 'Schemas.gs (Requests)'],
    auth: 'Approvers need the editor role; requesters see own rows.', scopes: SHEETS_RW.concat(['https://www.googleapis.com/auth/script.send_mail']),
    performance: 'One lock per decision.', limitations: 'Identity must be reliable (see user-identity-roles).', docs: [DOC.lock, DOC.mailApp, DOC.session], recipes: ['recipes/27-forms-workflows.md']
  },
  {
    id: 'user-identity-roles', requirement: 'Know who the user is; role-based access', category: 'security',
    frontend: 'Signed-in user chip; hide actions the role cannot use (server still enforces).',
    preferred: 'Session.getActiveUser().getEmail() on the server → role from _Users (cached 5 min) → Auth.require(ctx, role) per route.',
    alternative: 'Deploy as "User accessing" for reliable identity of external users (each authorizes the app).',
    whenDifferent: 'Non-Google users or passwordless login: an identity provider (Firebase Auth, Auth0…) + external backend, or a carefully built magic-link flow.',
    services: ['Session', 'CacheService', 'SpreadsheetApp'], methods: ['Session.getActiveUser().getEmail()', 'Session.getEffectiveUser()'],
    signatures: ['Auth.context() → { email, role }', 'Auth.require(ctx, role)', 'Auth.atLeast(userRole, requiredRole)'], files: ['Auth.gs', 'Api.gs'],
    auth: '—', scopes: ['https://www.googleapis.com/auth/userinfo.email'],
    performance: 'Role lookup cached in CacheService.',
    limitations: 'Email is blank in simple triggers, custom functions and "Execute as me" web apps for most visitors outside your Workspace domain.', docs: [DOC.session, DOC.webApps], recipes: ['recipes/24-auth-roles-row-security.md']
  },
  {
    id: 'row-level-security', requirement: 'Users see only their own records (portal)', category: 'security',
    frontend: 'Customer portal lists only the caller’s rows.',
    preferred: "Schema access.ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] } — Db filters by the server-side identity.",
    alternative: 'Per-customer spreadsheets shared individually (simple, but hard to aggregate).', whenDifferent: 'Strict multi-tenant isolation: a database with row-level security.',
    services: ['Session', 'SpreadsheetApp'], methods: ['Db.access_()', 'Db.visible_()'],
    signatures: ["api('records.list', { table: 'Payments' }) // returns only own rows for customers"], files: ['Db.gs', 'Schemas.gs'],
    auth: 'Identity must be reliable.', scopes: SHEETS_RW, performance: 'Filter happens after one table read.',
    limitations: 'Anyone with edit access to the spreadsheet can see all rows — share the sheet narrowly.', docs: [DOC.session], recipes: ['recipes/24-auth-roles-row-security.md']
  },
  {
    id: 'app-settings', requirement: 'Admin settings & API keys', category: 'security',
    frontend: 'Settings form; secret fields are write-only (Replace/Test, never displayed).',
    preferred: 'Secrets in Script Properties via an admin-only setSecret route with an allowlist of names; non-secret settings in a settings table.',
    alternative: 'Google Cloud Secret Manager via UrlFetchApp (needs a GCP project) for regulated environments.',
    whenDifferent: 'Secrets that must be hidden from script editors: keep them in an external service — Script Properties are visible to project editors.',
    services: ['PropertiesService'], methods: ['PropertiesService.getScriptProperties().setProperty(key, value)', 'getProperty(key)'],
    signatures: ["api('settings.get') → { values, secrets: { NAME: { set, updatedAt } } }", "api('settings.setSecret', { name, value })"], files: ['Settings.gs', 'Config.gs'],
    auth: "Route role 'admin'.", scopes: [], performance: 'Properties: 9 KB per value, 500 KB per store; reads count toward a daily quota.',
    limitations: 'Never return secret values to the client or logs.', docs: [DOC.properties, DOC.quotas], recipes: ['recipes/24-auth-roles-row-security.md']
  },
  {
    id: 'user-preferences', requirement: 'Per-user preferences', category: 'security',
    frontend: 'Toggles (notifications, theme, saved views).',
    preferred: 'A preferences table keyed by the server-side email (works in every deployment type — kit: NotificationPrefs in Schemas.gs); localStorage for purely cosmetic choices.',
    alternative: 'PropertiesService.getUserProperties() when the code runs as the user (bound sidebars, "Execute as: User accessing" web apps).', whenDifferent: '—',
    services: ['SpreadsheetApp (via Db)', 'PropertiesService'], methods: ['Db.get / Db.setFields on a table keyed by email', 'getUserProperties().setProperty()'], signatures: ["api('notifications.prefs.save', { prefs })"], files: ['Notifications.gs', 'Schemas.gs'],
    auth: 'Per user automatically.', scopes: [], performance: '9 KB per value.', limitations: 'User properties are per user per script; "Execute as me" web apps store them for the OWNER, not the visitor.',
    docs: [DOC.properties], recipes: ['recipes/24-auth-roles-row-security.md']
  },
  {
    id: 'in-app-notifications', requirement: 'In-app notifications (bell, inbox)', category: 'interactions',
    frontend: 'Bell with count, inbox grouped by day, mark read.',
    preferred: 'A _Notifications table (recipient, title, body, link, readAt); notify_() helper called by other routes; list filtered by server identity.',
    alternative: 'Email/WhatsApp only when the app is rarely open.', whenDifferent: 'Push notifications to phones: Firebase Cloud Messaging via a backend.',
    services: ['SpreadsheetApp', 'Session'], methods: ['Db.create()', 'Db.query()'], signatures: ["api('notifications.list', { show })", "api('notifications.markRead', { ids | all })"], files: ['Notifications.gs'],
    auth: 'Own rows only.', scopes: SHEETS_RW, performance: 'Prune read notifications regularly.', limitations: 'No push; counts refresh on navigation or polling.', docs: [DOC.session], recipes: ['recipes/18-job-status-tracking.md']
  },
  {
    id: 'live-refresh', requirement: 'Live refresh / near-real-time updates', category: 'interactions',
    frontend: 'Auto-refresh toggle, last-updated time, highlight of new rows.',
    preferred: 'Polling with back-off (15–60 s) only while document.visibilityState is visible.',
    alternative: 'Manual refresh button + refresh on tab focus.', whenDifferent: 'True real-time (chat, live boards): websockets/SSE from an external backend (e.g. Firebase, Supabase Realtime).',
    services: ['HtmlService'], methods: ['document.addEventListener("visibilitychange")'], signatures: ["api('logs.recent', { limit })"], files: ['Logs.html'],
    auth: '—', scopes: [], performance: 'Each poll is an execution (30 simultaneous executions per user).', limitations: 'Apps Script cannot push to the browser.', docs: [DOC.mdnVisibility, DOC.quotas], recipes: ['recipes/18-job-status-tracking.md']
  },
  {
    id: 'audit-log', requirement: 'Audit log & error monitoring', category: 'automation',
    frontend: 'Log viewer with level/category filters and details.',
    preferred: 'Log.gs: console.* (Executions page / Cloud Logging) + capped _Logs sheet with redaction; flush once per request.',
    alternative: 'Cloud Logging only (needs a standard Cloud project for full access).', whenDifferent: 'Compliance-grade audit trails: write-once storage (BigQuery, external log store).',
    services: ['console', 'SpreadsheetApp'], methods: ['console.log/console.error', 'Sheet.appendRow()'], signatures: ['Log.info/warn/error(category, message, details)', "api('logs.recent', { limit, level })"],
    files: ['Log.gs'], auth: "Logs route role 'admin'.", scopes: SHEETS_RW, performance: 'Prune only past cap + slack.', limitations: 'Execution log in the editor is short-lived.', docs: [DOC.logging], recipes: ['recipes/19-errors-logging.md']
  },
  {
    id: 'search-autocomplete', requirement: 'Search suggestions / autocomplete', category: 'interactions',
    frontend: 'Combobox with listbox, arrow keys, Enter, Esc, aria-activedescendant.',
    preferred: 'Debounced (200 ms) records.list with pageSize 6; drop stale responses.',
    alternative: 'Preload a small list (cities, products) once and filter client-side.', whenDifferent: 'Fuzzy/full-text search over large data: a search service.',
    services: ['SpreadsheetApp'], methods: ['Db.query({ search, pageSize: 6 })'], signatures: ["api('records.list', { table, query: { search: term, pageSize: 6 } })"], files: ['Search.html'],
    auth: 'Schema read.', scopes: SHEETS_RW, performance: 'Each keystroke burst = one execution after debounce.', limitations: 'Substring matching only.', docs: [DOC.apgCombobox], recipes: ['recipes/17-search-autocomplete.md']
  },
  {
    id: 'drag-drop-reorder', requirement: 'Drag-and-drop reorder / move between columns', category: 'interactions',
    frontend: 'Draggable cards, drop indicators, keyboard alternative (menu / Alt+Arrow).',
    preferred: 'Fractional position = midpoint of neighbours → one row write per move (tasks.move).',
    alternative: 'Up/Down buttons that swap positions (two writes).', whenDifferent: 'Collaborative boards with many simultaneous users: real-time backend.',
    services: ['SpreadsheetApp', 'LockService'], methods: ['Db.update()'], signatures: ["api('tasks.move', { id, status, position, expectedUpdatedAt })"], files: ['AppRoutes.gs', 'Board.html'],
    auth: 'Schema write.', scopes: SHEETS_RW, performance: 'One small write per move.', limitations: 'HTML5 DnD is unreliable on touch screens — always provide the menu path.', docs: [DOC.mdnDnd], recipes: ['recipes/02-schema-driven-crud.md']
  },
  {
    id: 'optimistic-update', requirement: 'Optimistic UI with rollback', category: 'interactions',
    frontend: 'Change shows instantly; on failure it reverts with a message (and aria-live announcement).',
    preferred: 'Keep a copy of the old value; apply locally; call the route; restore on reject; on CONFLICT reload.',
    alternative: 'Pessimistic: disable control until the server confirms (simpler, slower).', whenDifferent: '—',
    services: ['HtmlService'], methods: ['gasRun().catch(rollback)'], signatures: ['—'], files: ['UiKit.html'], auth: '—', scopes: [],
    performance: 'Feels instant despite 300–1500 ms server latency.', limitations: 'Do not use optimism for money movements.', docs: [DOC.communication], recipes: ['recipes/06-client-server-calls.md']
  },
  {
    id: 'embed-in-site', requirement: 'Embed the app in Google Sites or another website', category: 'layout',
    frontend: 'App inside an iframe.',
    preferred: 'Google Sites: Insert → Embed URL with the /exec URL.',
    alternative: 'Other sites: HtmlOutput.setXFrameOptionsMode(ALLOWALL) — then add your own clickjacking protection.',
    whenDifferent: 'Branded public sites: host the frontend yourself and call the web app as an API.',
    services: ['HtmlService'], methods: ['HtmlOutput.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)'], signatures: ['renderPage_()'], files: ['WebApp.gs'],
    auth: 'Viewers may need to authorize.', scopes: [], performance: '—', limitations: 'History APIs are not recommended inside Sites embeds. Third-party cookie policies can break sign-in inside iframes.', docs: [DOC.webApps], recipes: ['recipes/05-templated-web-app.md']
  },
  {
    id: 'external-frontend', requirement: 'External frontend (static site) calling Apps Script', category: 'integrations',
    frontend: 'Your own HTML/JS site using fetch() to the web app.',
    preferred: 'POST with Content-Type text/plain (a CORS "simple request", no preflight) and parse JSON from the response; auth with a key or signed token in the body.',
    alternative: 'An HTML form POST (no JS) or JSONP for read-only public data (ContentService guide warns to keep JSONP read-only).',
    whenDifferent: 'Anything needing headers, custom status codes, sessions or high traffic: a real backend (Cloud Run, Supabase Edge Functions).',
    services: ['ContentService'], methods: ['doPost(e) → e.postData.contents', 'ContentService.createTextOutput(json).setMimeType(JSON)'],
    signatures: ["fetch(execUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })"], files: ['Webhook.gs / AgentApi.gs'],
    auth: 'No cookies/headers: use a key or short-lived signed token in the body.', scopes: ['Web app deployment'],
    performance: '302 redirect adds latency; fetch follows it.', limitations: 'No OPTIONS preflight support (no doOptions), so JSON content-type requests fail from browsers. Community-verified pattern — test with your deployment.', docs: [DOC.content, DOC.webApps], recipes: ['recipes/28-external-frontend-cors.md']
  },
  {
    id: 'ai-text', requirement: 'AI features (classify, extract, draft)', category: 'integrations',
    frontend: 'Button or background job; show model output as a suggestion, never auto-send.',
    preferred: 'Anthropic Messages API via UrlFetchApp (AiClient.gs) with structured outputs (output_config.format json_schema) and refusal handling.',
    alternative: 'Gemini via the Vertex AI advanced service (GA 2026-01-12; needs a Cloud project with billing).',
    whenDifferent: 'Long generations or streaming UIs: an external backend (Apps Script cannot stream and stops at 6 minutes).',
    services: ['UrlFetchApp', 'VertexAI (advanced)'], methods: ['UrlFetchApp.fetch("https://api.anthropic.com/v1/messages")', 'VertexAI.Endpoints.generateContent(payload, model)'],
    signatures: ['Ai.classify(text, labels)', 'Ai.json(prompt, schema)', 'Ai.generate(prompt, opts)', 'Ai.gemini(prompt)'], files: ['AiClient.gs'],
    auth: 'ANTHROPIC_API_KEY / GCP project in Script Properties.', scopes: ['https://www.googleapis.com/auth/script.external_request', 'cloud-platform (Vertex)'],
    performance: 'Run bulk AI work as a job (one record per step).', limitations: 'Treat output as untrusted input; validate before writing or sending.', docs: [DOC.vertexAi, DOC.urlFetch], recipes: ['recipes/25-ai-features.md']
  },
  {
    id: 'ai-agent-access', requirement: 'Let AI agents read/write app data', category: 'integrations',
    frontend: 'None (machine interface).',
    preferred: 'AgentApi.gs JSON-RPC endpoint with an API key, allowlisted tables/methods/jobs, rate limit; the stdio MCP bridge (mcp-bridge/server.mjs) exposes it to MCP clients like Claude Code.',
    alternative: 'Apps Script API scripts.run (needs a standard GCP project and OAuth).', whenDifferent: 'Multi-user agent platforms: a proper backend with per-user auth.',
    services: ['ContentService', 'CacheService'], methods: ['doPost(e)', 'CacheService (rate limit)'], signatures: ["POST ?source=agent { method: 'records.list', params, apiKey }"], files: ['AgentApi.gs', 'mcp-bridge/server.mjs'],
    auth: 'AGENT_API_KEY + AGENT_ROLE; schema access still applies.', scopes: ['Web app deployment'], performance: 'Rate limited per minute.',
    limitations: 'Not an MCP server by itself (no headers/status codes); never expose arbitrary function execution.', docs: [DOC.mcp, DOC.executionApi], recipes: ['recipes/25-ai-features.md']
  },
  {
    id: 'docs-slides-generation', requirement: 'Generate Docs/Slides from data', category: 'integrations',
    frontend: 'Generate button + link to the new file.',
    preferred: 'Copy a template (DriveApp makeCopy) and replace placeholders (DocumentApp / SlidesApp replaceAllText).',
    alternative: 'Advanced Docs/Slides services batchUpdate for complex layouts.', whenDifferent: '—',
    services: ['DriveApp', 'DocumentApp', 'SlidesApp'], methods: ['File.makeCopy()', 'Presentation.replaceAllText(find, replace)', 'Body.findText()'],
    signatures: ['Reports.pdfFromDocTemplate(...)'], files: ['Reports.gs'], auth: 'Executing account owns the copies.', scopes: ['documents', 'presentations', 'drive'],
    performance: 'Batch in jobs.', limitations: 'Presentations/Docs created per day quotas.', docs: [DOC.slidesApp, DOC.documentApp, DOC.quotas], recipes: ['recipes/15-pdf-reports.md']
  },
  {
    id: 'drive-folders-sharing', requirement: 'Per-client Drive folders & sharing', category: 'integrations',
    frontend: 'Create folder / share buttons with confirmation.',
    preferred: 'DriveApp.getFolderById(parent).createFolder(name); folder.addViewer(email) only after confirmation; store folder ids in the sheet.',
    alternative: 'Shared drives with group-based access (fewer per-file permissions).', whenDifferent: '—',
    services: ['DriveApp'], methods: ['Folder.createFolder(name)', 'Folder.addViewer(email)', 'Folder.addEditor(email)'], signatures: ['DriveFiles.createClientFolder_(clientId)'], files: ['DriveFiles.gs'],
    auth: 'Sharing sends notifications from the executing account.', scopes: ['https://www.googleapis.com/auth/drive'], performance: '—', limitations: 'Sharing is outward-facing — log every share.', docs: [DOC.driveApp], recipes: ['recipes/22-file-uploads-csv-import.md']
  },
  {
    id: 'time-zone-display', requirement: 'Correct dates and time zones', category: 'forms',
    frontend: 'Show times in the business time zone and say which.',
    preferred: 'Set "timeZone" in appsscript.json; parse inputs with Utilities.parseDate(text, Session.getScriptTimeZone(), pattern); send ISO strings to the client.',
    alternative: 'Store UTC ISO strings in text columns when users span many zones; format per user in the browser.', whenDifferent: '—',
    services: ['Session', 'Utilities'], methods: ['Session.getScriptTimeZone()', 'Utilities.formatDate(date, tz, pattern)', 'Utilities.parseDate(text, tz, pattern)'],
    signatures: ['parseDateInput_(text)', 'formatDate_(date, pattern, tz)'], files: ['Utils.gs'], auth: '—', scopes: [],
    performance: '—', limitations: 'Spreadsheet and script time zones can differ — a frequent bug source (Session docs). new Date("yyyy-MM-dd") is UTC midnight.', docs: [DOC.session, DOC.utilities, DOC.manifest], recipes: ['recipes/08-dates-time-zones.md']
  },
  {
    id: 'print-layout', requirement: 'Print-friendly views', category: 'tables',
    frontend: '@media print hides navigation and controls; one-click Print.', preferred: 'window.print() with print CSS (UiKit includes print rules).',
    alternative: 'Generate a PDF (pdf-generation).', whenDifferent: '—', services: ['HtmlService'], methods: ['window.print()'], signatures: ['—'], files: ['UiKit.html'],
    auth: '—', scopes: [], performance: '—', limitations: 'Printing from a sidebar is awkward — open a dialog or web app tab.', docs: [DOC.html], recipes: ['recipes/15-pdf-reports.md']
  },
  {
    id: 'public-form-spam', requirement: 'Public form protection (spam/abuse)', category: 'security',
    frontend: 'Hidden honeypot field; clear errors; no CAPTCHA by default.',
    preferred: 'Honeypot + per-email throttle (CacheService) + full server validation + unique constraints.',
    alternative: 'Google Forms (Google handles abuse) when custom logic is not needed.', whenDifferent: 'Targeted abuse: put a proxy with bot protection in front.',
    services: ['CacheService'], methods: ['CacheService.getScriptCache().get/put(key, n, 3600)'], signatures: ["api('registrations.submit', { data })"], files: ['AppRoutes.gs (submitRegistration_)'],
    auth: "role 'none' (public) — validate everything.", scopes: SHEETS_RW, performance: '—', limitations: 'No IP address is available to Apps Script; throttle by email/session values.', docs: [DOC.cache, DOC.webApps], recipes: ['recipes/07-validate-sanitize-inputs.md']
  },
  {
    id: 'large-data', requirement: 'Large datasets (50k+ rows)', category: 'performance',
    frontend: 'Server pagination, pre-aggregated dashboards, background exports.',
    preferred: 'Pre-aggregate on a schedule; archive old rows to another spreadsheet; paginate everything.',
    alternative: 'Advanced Sheets API values.batchGet for column subsets.', whenDifferent: 'Hundreds of thousands of rows or concurrent writers: BigQuery / Cloud SQL (JDBC) / external DB; keep Apps Script for workflows.',
    services: ['SpreadsheetApp', 'Sheets (advanced)', 'BigQuery (advanced)', 'Jdbc'], methods: ['Sheets.Spreadsheets.Values.batchGet()'], signatures: ['—'], files: ['Db.gs'],
    auth: '—', scopes: SHEETS_RW, performance: 'Google support: up to 20 million cells or 100 MB per spreadsheet; the Apps Script Sheets guide suggests alternatives as you approach 10 million cells.',
    limitations: 'Performance degrades well before hard limits.', docs: [DOC.sheetsLimits, DOC.sheetsGuide, DOC.bigquery, DOC.jdbc], recipes: ['recipes/01-read-write-sheet-data.md']
  },
  {
    id: 'offline-mode', requirement: 'Offline mode / installable PWA', category: 'limits',
    frontend: 'Works without network; installable icon.', preferred: 'Not supported in HTML Service (sandboxed iframe on a Google domain; you cannot register your own service worker for the app origin).',
    alternative: 'AppSheet (has offline support) or a self-hosted PWA that syncs with Apps Script when online.', whenDifferent: 'Field work without connectivity: AppSheet or a native/PWA app.',
    services: [], methods: [], signatures: ['—'], files: [], auth: '—', scopes: [], performance: '—',
    limitations: 'Unverified edge cases aside, treat offline as unavailable for Apps Script web apps.', docs: [DOC.htmlRestrictions, DOC.appsheet], recipes: []
  },
  {
    id: 'realtime-push', requirement: 'Real-time push (websockets, live collaboration)', category: 'limits',
    frontend: 'Instant updates across users.', preferred: 'Not available: Apps Script has no websockets/SSE and cannot push to the browser.',
    alternative: 'Polling with back-off (live-refresh) for "near real time".', whenDifferent: 'Use Firebase/Supabase Realtime or another backend for live features.',
    services: [], methods: [], signatures: ['—'], files: [], auth: '—', scopes: [], performance: 'Polling costs executions.', limitations: '—', docs: [DOC.quotas], recipes: ['recipes/18-job-status-tracking.md']
  }
];
