// Apps Script capability reference. Source for catalog/capabilities.json.
// type: built-in | advanced | client | platform | tooling
import { DOC } from './docs.mjs';

export default [
  {
    id: 'spreadsheet-app', name: 'SpreadsheetApp (Sheets)', type: 'built-in',
    what: 'Read/write cells, ranges, sheets, formatting, validation, charts and protection in Google Sheets.',
    whenToUse: 'Your database is a spreadsheet; you build tools inside Sheets.',
    mainMethods: ['SpreadsheetApp.getActiveSpreadsheet() / openById(id)', 'Sheet.getRange(r, c, rows, cols).getValues() / setValues(2D)', 'Sheet.getDataRange()', 'Sheet.getLastRow() / getLastColumn()', 'Sheet.appendRow(values)', 'Range.getFormulas() / setNumberFormat("@")', 'Range.setDataValidation(rule)', 'Range.createTextFinder(text)', 'SpreadsheetApp.flush()'],
    patterns: ['Read whole tables with one getValues(); write with one setValues()', 'Write only changed cells to keep formulas (Db.update)', 'Plain-text format (@) for ids/phones', 'Prefix untrusted text starting with = + - @ with an apostrophe'],
    limitations: ['getActiveSpreadsheet() returns null in standalone scripts', 'appendRow interprets strings starting with = as formulas', 'Spreadsheets: up to 20 million cells or 100 MB (Google support page); slow long before that', 'Script edits do not fire onEdit'],
    scopes: ['https://www.googleapis.com/auth/spreadsheets.currentonly', 'https://www.googleapis.com/auth/spreadsheets'],
    example: "function readTable_() {\n  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Customers');\n  const values = sheet.getDataRange().getValues();   // one call\n  const [headers, ...rows] = values;\n  return rows.map(r => Object.fromEntries(headers.map((h, i) => [h, r[i]])));\n}",
    docs: [DOC.spreadsheetApp, DOC.range, DOC.sheet, DOC.bestPractices, DOC.sheetsLimits]
  },
  {
    id: 'sheets-advanced', name: 'Advanced Sheets service (Sheets API)', type: 'advanced',
    what: 'The Sheets REST API from Apps Script: batchUpdate requests, values.batchGet, filters, tables.',
    whenToUse: 'Bulk formatting/structure changes in one request, reading column subsets, features SpreadsheetApp lacks.',
    mainMethods: ['Sheets.Spreadsheets.Values.batchGet(id, { ranges })', 'Sheets.Spreadsheets.batchUpdate({ requests }, id)', 'Sheets.Spreadsheets.Values.batchUpdate(...)'],
    patterns: ['Combine many formatting requests into one batchUpdate', 'Read only needed columns from wide sheets'],
    limitations: ['Enable the advanced service in the editor', 'Request shapes follow the REST API (verbose)'],
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    example: "const res = Sheets.Spreadsheets.Values.batchGet(SPREADSHEET_ID, { ranges: ['Customers!A2:A', 'Customers!E2:E'] });\nconst [ids, statuses] = res.valueRanges.map(v => v.values || []);",
    docs: [DOC.sheetsAdvanced]
  },
  {
    id: 'html-service', name: 'HtmlService (sidebars, dialogs, web apps)', type: 'built-in',
    what: 'Serves HTML/CSS/JS UIs inside the editors (sidebars, dialogs) or as web apps; templates with scriptlets.',
    whenToUse: 'Any custom UI.',
    mainMethods: ['HtmlService.createTemplateFromFile(name).evaluate()', 'HtmlService.createHtmlOutputFromFile(name).getContent()', 'HtmlOutput.setTitle() / addMetaTag() / setXFrameOptionsMode()', 'HtmlOutput.setWidth()/setHeight() (dialogs only)'],
    patterns: ['Separate Styles/Scripts via include()', 'Load data asynchronously after the page renders', '<?= ?> escapes output; <?!= ?> does not — never force-print user data', 'Load external JS/CSS only over HTTPS'],
    limitations: ['Only IFRAME sandbox mode remains; setSandboxMode() has no effect', 'Top navigation needs target=_top/_blank and a user gesture', 'Meta tags in files are ignored (use addMetaTag; allowed: viewport, mobile-web-app-capable, apple-mobile-web-app-capable, google-site-verification)'],
    scopes: ['https://www.googleapis.com/auth/script.container.ui (editor UIs)'],
    example: "function doGet() {\n  return HtmlService.createTemplateFromFile('Index').evaluate()\n    .setTitle('My app')\n    .addMetaTag('viewport', 'width=device-width, initial-scale=1');\n}\nfunction include(file) { return HtmlService.createHtmlOutputFromFile(file).getContent(); }",
    docs: [DOC.html, DOC.htmlBest, DOC.htmlRestrictions, DOC.htmlTemplates]
  },
  {
    id: 'google-script-run', name: 'google.script.run (client → server)', type: 'client',
    what: 'Asynchronous calls from HTML pages to top-level server functions, with success/failure handlers.',
    whenToUse: 'Every data operation from HtmlService pages.',
    mainMethods: ['google.script.run.withSuccessHandler(fn).withFailureHandler(fn).serverFn(args)', 'withUserObject(obj)'],
    patterns: ['Wrap in a Promise (gasRun) and route through one api(action, payload) function', 'Return { ok, data | error } envelopes for structured errors', 'Guard against out-of-order responses with a request counter'],
    limitations: ['Legal values: primitives, plain objects/arrays, a <form> as the only parameter. Date, Function, DOM (except form) fail — even nested', 'Functions ending in _ are private (not callable); every other top-level function IS callable by any page user', 'Calls may complete in any order'],
    scopes: ['Same as the server functions called'],
    example: "function gasRun(action, payload) {\n  return new Promise((resolve, reject) => google.script.run\n    .withSuccessHandler(res => res.ok ? resolve(res.data) : reject(res.error))\n    .withFailureHandler(err => reject({ code: 'NETWORK', message: err.message }))\n    .api(action, payload));\n}",
    docs: [DOC.scriptRun, DOC.communication]
  },
  {
    id: 'google-script-host-url-history', name: 'google.script.host / url / history', type: 'client',
    what: 'Client APIs: close/resize dialogs, focus the editor (host); read URL parameters and manage history in web apps (url, history).',
    whenToUse: 'Dialog/sidebar control; web app routing and deep links.',
    mainMethods: ['google.script.host.close()', 'google.script.host.editor.focus()', 'google.script.host.setWidth/setHeight (dialogs)', 'google.script.url.getLocation(cb)', 'google.script.history.push/replace/setChangeHandler'],
    patterns: ['Router abstraction falling back to location.hash outside Apps Script'],
    limitations: ['url/history are for web apps, not sidebars/dialogs', 'History APIs are not recommended in Google Sites embeds'],
    scopes: [], example: "google.script.url.getLocation(loc => render(loc.hash || 'home'));\ngoogle.script.history.setChangeHandler(e => render(e.location.hash));",
    docs: [DOC.host, DOC.urlApi, DOC.historyApi]
  },
  {
    id: 'web-apps', name: 'Web apps (doGet / doPost)', type: 'platform',
    what: 'Publish a script as an HTTPS endpoint returning HTML (HtmlService) or text/JSON (ContentService).',
    whenToUse: 'Portals, standalone tools, webhooks, simple JSON APIs.',
    mainMethods: ['function doGet(e) / doPost(e)', 'e.parameter / e.parameters / e.pathInfo / e.postData.contents', 'Deploy → New deployment → Web app (Execute as, Who has access)'],
    patterns: ['One doGet router (pages, health, webhook verification)', 'New VERSION on the same deployment keeps the /exec URL', 'Test with the /dev URL (editors only, latest code)'],
    limitations: ['No request headers in e; cannot set HTTP status codes', 'Content Service responses arrive via 302 to script.googleusercontent.com', 'Reserved parameters: c, sid', '30 simultaneous executions per user; 1,000 per script'],
    scopes: ['Depends on code; anonymous access requires "Execute as me"'],
    example: "function doPost(e) {\n  const body = JSON.parse(e.postData.contents || '{}');\n  return ContentService.createTextOutput(JSON.stringify({ ok: true }))\n    .setMimeType(ContentService.MimeType.JSON);\n}",
    docs: [DOC.webApps, DOC.content, DOC.quotas]
  },
  {
    id: 'content-service', name: 'ContentService', type: 'built-in',
    what: 'Return plain text, JSON, CSV, ICS, RSS… from doGet/doPost.',
    whenToUse: 'APIs, webhooks, feeds, downloads.',
    mainMethods: ['ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON)', 'TextOutput.downloadAsFile(name)'],
    patterns: ['Keep JSONP read-only and non-sensitive (official guidance)'], limitations: ['302 redirect: clients must follow redirects (curl -L)'],
    scopes: [], example: "return ContentService.createTextOutput(csv).setMimeType(ContentService.MimeType.CSV).downloadAsFile('export.csv');",
    docs: [DOC.content]
  },
  {
    id: 'triggers', name: 'Triggers (simple & installable) — ScriptApp', type: 'built-in',
    what: 'Run functions on open/edit/change/form submit/calendar events or on a schedule.',
    whenToUse: 'Automation without a user present.',
    mainMethods: ['onOpen(e), onEdit(e), onSelectionChange(e), onInstall(e) (simple)', 'ScriptApp.newTrigger(fn).timeBased().everyMinutes(1|5|10|15|30)', '.everyHours(n) / .everyDays(n).atHour(h) / .onWeekDay(day) / .after(ms) / .at(date)', '.forSpreadsheet(ss).onEdit() / onChange() / onFormSubmit()', 'ScriptApp.getProjectTriggers() / deleteTrigger(t)'],
    patterns: ['Declare triggers in code; install idempotently from one service account', 'One dispatcher trigger instead of one trigger per schedule', 'Leases + checkpoints for long work'],
    limitations: ['Simple triggers: 30 s, no services needing authorization, not for read-only users', 'Installable triggers run as their creator; other accounts cannot see them', '20 triggers per user per script', 'Trigger runtime: 90 min/day consumer, 6 h/day Workspace', 'Time-driven times are randomized within the hour; after(ms) is a minimum'],
    scopes: ['https://www.googleapis.com/auth/script.scriptapp'],
    example: "function installTriggers() {\n  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'nightly').forEach(t => ScriptApp.deleteTrigger(t));\n  ScriptApp.newTrigger('nightly').timeBased().everyDays(1).atHour(2).create();\n}",
    docs: [DOC.triggers, DOC.installable, DOC.clockTrigger, DOC.events, DOC.quotas]
  },
  {
    id: 'lock-service', name: 'LockService', type: 'built-in',
    what: 'Mutual exclusion between concurrent executions (script, user or document scope).',
    whenToUse: 'Every read-modify-write on shared data.',
    mainMethods: ['LockService.getScriptLock() / getUserLock() / getDocumentLock()', 'lock.tryLock(ms) → boolean', 'lock.waitLock(ms) (throws)', 'lock.releaseLock()', 'lock.hasLock()'],
    patterns: ['Hold for milliseconds; flush before release', 'Re-entrant wrapper so nested helpers do not release early', 'Leases (Properties + short lock) for minute-long work'],
    limitations: ['tryLock is a no-op if already held; releaseLock then ends the outer section', 'getDocumentLock() returns null outside a container', 'Does not stop humans editing the sheet'],
    scopes: [], example: "const lock = LockService.getScriptLock();\nif (!lock.tryLock(20000)) throw new Error('Busy');\ntry { /* read, modify, write */ SpreadsheetApp.flush(); } finally { lock.releaseLock(); }",
    docs: [DOC.lock]
  },
  {
    id: 'properties-service', name: 'PropertiesService', type: 'built-in',
    what: 'Key-value storage per script, per user, or per document (strings).',
    whenToUse: 'Secrets, settings, cursors, small per-user preferences.',
    mainMethods: ['PropertiesService.getScriptProperties() / getUserProperties() / getDocumentProperties()', 'getProperty(k) / setProperty(k, v) / deleteProperty(k) / getProperties()'],
    patterns: ['Secrets in Script Properties, never in code', 'Leases and job flags'],
    limitations: ['9 KB per value; 500 KB per store', 'Read/write quota: 50,000/day consumer, 500,000/day Workspace', 'Visible to project editors', 'getProperty returns a copy (no live view)'],
    scopes: [], example: "const key = PropertiesService.getScriptProperties().getProperty('API_KEY');\nif (!key) throw new Error('Set API_KEY in Project Settings → Script properties');",
    docs: [DOC.properties, DOC.quotas]
  },
  {
    id: 'cache-service', name: 'CacheService', type: 'built-in',
    what: 'Short-lived key-value cache (script, user, document).',
    whenToUse: 'Caching expensive reads, de-duplication fast path, rate limiting.',
    mainMethods: ['CacheService.getScriptCache().get(k) / put(k, v, seconds) / remove(k)', 'getAll(keys) / putAll(obj, seconds)'],
    patterns: ['Cache aggregates per filter combination', 'Never rely on it for correctness — it can evict early'],
    limitations: ['Key ≤ 250 chars; value ≤ 100 KB; expiry ≤ 21,600 s (6 h); default 600 s', 'Expiration is only a suggestion; ~1,000 items cap'],
    scopes: [], example: "const cache = CacheService.getScriptCache();\nconst hit = cache.get('kpis:30d');\nif (hit) return JSON.parse(hit);\nconst data = computeKpis_();\ncache.put('kpis:30d', JSON.stringify(data), 600);",
    docs: [DOC.cache]
  },
  {
    id: 'url-fetch', name: 'UrlFetchApp (HTTP)', type: 'built-in',
    what: 'HTTP(S) requests to external APIs.',
    whenToUse: 'Integrations: payments, messaging, AI, CRMs, webhooks out.',
    mainMethods: ['UrlFetchApp.fetch(url, { method, headers, payload, contentType, muteHttpExceptions })', 'UrlFetchApp.fetchAll(requests)', 'HTTPResponse.getResponseCode() / getContentText() / getAllHeaders()'],
    patterns: ['muteHttpExceptions: true and branch on status', 'Retry 429/5xx with back-off; never retry 4xx; honour Retry-After', 'Do not retry non-idempotent POSTs on 5xx'],
    limitations: ['20,000 calls/day consumer, 100,000 Workspace', '50 MB response/POST; 2 KB URL; 100 headers; 8 KB header size', 'Blocking: counts toward the 6-minute execution limit'],
    scopes: ['https://www.googleapis.com/auth/script.external_request'],
    example: "const res = UrlFetchApp.fetch('https://api.example.com/items', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });\nif (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());\nconst data = JSON.parse(res.getContentText());",
    docs: [DOC.urlFetch, DOC.quotas]
  },
  {
    id: 'utilities', name: 'Utilities', type: 'built-in',
    what: 'Dates, encoding, hashing/HMAC, UUIDs, CSV, blobs, sleep.',
    whenToUse: 'Formatting dates in a time zone, signatures, base64, ids.',
    mainMethods: ['Utilities.formatDate(date, tz, pattern)', 'Utilities.parseDate(text, tz, pattern)', 'Utilities.computeHmacSha256Signature(value, key)', 'Utilities.computeDigest(alg, value)', 'Utilities.base64Encode/Decode', 'Utilities.getUuid()', 'Utilities.parseCsv(csv)', 'Utilities.newBlob(data, type, name)', 'Utilities.sleep(ms)'],
    patterns: ['Signed bytes → hex with (b & 0xff)', 'Parse input dates in the project time zone'], limitations: ['sleep counts toward runtime'],
    scopes: [], example: "const hex = Utilities.computeHmacSha256Signature(orderId + '|' + paymentId, secret)\n  .map(b => ((b & 0xff) + 0x100).toString(16).slice(1)).join('');",
    docs: [DOC.utilities]
  },
  {
    id: 'session', name: 'Session (identity & time zone)', type: 'built-in',
    what: 'Active/effective user and the script time zone.',
    whenToUse: 'Authorization decisions, audit, date handling.',
    mainMethods: ['Session.getActiveUser().getEmail()', 'Session.getEffectiveUser().getEmail()', 'Session.getScriptTimeZone()'],
    patterns: ['Map email → role server-side; cache roles'],
    limitations: ['Email blank in simple triggers, custom functions, and "Execute as me" web apps (unless same Workspace domain)', 'Spreadsheet and script time zones can differ'],
    scopes: ['https://www.googleapis.com/auth/userinfo.email'], example: "const email = Session.getActiveUser().getEmail(); // may be ''\nconst tz = Session.getScriptTimeZone();",
    docs: [DOC.session]
  },
  {
    id: 'mail-gmail', name: 'MailApp & GmailApp', type: 'built-in',
    what: 'Send email (MailApp) or fully work with Gmail threads, labels, drafts (GmailApp).',
    whenToUse: 'Notifications, receipts, reminders (MailApp); inbox automation (GmailApp).',
    mainMethods: ['MailApp.sendEmail({ to, subject, htmlBody, body, name, replyTo, attachments })', 'MailApp.getRemainingDailyQuota()', 'GmailApp.search(query) / createDraft() / getUserLabelByName()'],
    patterns: ['Escape template values', 'Quota guard per recipient count', 'Prefer MailApp for sending (narrow scope)'],
    limitations: ['Recipients/day: 100 consumer, 1,500 Workspace; 50 per message', 'Body 200 KB consumer / 400 KB Workspace; attachments 25 MB total', 'GmailApp needs the restricted https://mail.google.com/ scope'],
    scopes: ['https://www.googleapis.com/auth/script.send_mail', 'https://mail.google.com/ (GmailApp)'],
    example: "if (MailApp.getRemainingDailyQuota() < 5) throw new Error('Email quota low');\nMailApp.sendEmail({ to, subject: 'Receipt', htmlBody: '<p>Thanks, ' + escapeHtml_(name) + '</p>' });",
    docs: [DOC.mailApp, DOC.gmailApp, DOC.quotas]
  },
  {
    id: 'drive', name: 'DriveApp & Advanced Drive', type: 'built-in',
    what: 'Files, folders, permissions, conversions in Google Drive.',
    whenToUse: 'Uploads, generated documents, per-client folders, exports.',
    mainMethods: ['DriveApp.getFolderById(id).createFile(blob)', 'DriveApp.getFileById(id).makeCopy(name, folder)', 'File.getAs(MimeType.PDF)', 'Folder.addViewer(email) / addEditor(email)', 'File.setTrashed(true)'],
    patterns: ['Work inside one app folder; store file ids', 'Use drive.file scope if the app only touches files it created'],
    limitations: ['Sharing notifies people (outward-facing)', 'Files converted per day quota'],
    scopes: ['https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/drive.file'],
    example: "const folder = DriveApp.getFolderById(FOLDER_ID);\nconst file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', 'contract.pdf'));\nreturn file.getId();",
    docs: [DOC.driveApp, DOC.driveAdvanced]
  },
  {
    id: 'docs-slides', name: 'DocumentApp & SlidesApp', type: 'built-in',
    what: 'Create and edit Google Docs and Slides; template-based generation.',
    whenToUse: 'Invoices, certificates, proposals, reports.',
    mainMethods: ['DocumentApp.openById(id).getBody()', 'Body.findText(pattern) / replaceText(regex, text)', 'Document.saveAndClose()', 'SlidesApp.openById(id).replaceAllText(find, replace)'],
    patterns: ['Copy a template, fill placeholders, export PDF, trash the copy'],
    limitations: ['Docs/Presentations created per day: 250 consumer, 1,500 Workspace', 'replaceText uses regular expressions — escape or insert literally'],
    scopes: ['https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/presentations'],
    example: "const copy = DriveApp.getFileById(TEMPLATE_ID).makeCopy('Invoice 123');\nconst doc = DocumentApp.openById(copy.getId());\ndoc.getBody().replaceText('\\\\{\\\\{name\\\\}\\\\}', 'Asha');\ndoc.saveAndClose();\nconst pdf = copy.getAs(MimeType.PDF);",
    docs: [DOC.documentApp, DOC.slidesApp, DOC.quotas]
  },
  {
    id: 'calendar', name: 'CalendarApp & Advanced Calendar', type: 'built-in',
    what: 'Read/create events, guests, reminders; free/busy via the advanced service.',
    whenToUse: 'Bookings, reminders, syncing schedules with sheets.',
    mainMethods: ['CalendarApp.getCalendarById(id) / getDefaultCalendar()', 'Calendar.getEvents(start, end)', 'Calendar.createEvent(title, start, end, { description, guests, sendInvites })', 'Calendar.Freebusy.query(...) (advanced)'],
    patterns: ['Re-check availability inside a lock before creating', 'Never expose other events’ titles to clients'],
    limitations: ['Events created/day: 5,000 consumer, 10,000 Workspace'],
    scopes: ['https://www.googleapis.com/auth/calendar'],
    example: "const cal = CalendarApp.getDefaultCalendar();\nconst busy = cal.getEvents(start, end).length > 0;\nif (!busy) cal.createEvent('Follow-up — Asha', start, end, { guests: 'asha@example.com', sendInvites: true });",
    docs: [DOC.calendarApp, DOC.calendarAdvanced, DOC.quotas]
  },
  {
    id: 'forms', name: 'FormApp (Google Forms)', type: 'built-in',
    what: 'Create/edit forms, read responses, react to submissions.',
    whenToUse: 'Surveys and intake with Google’s form UI.',
    mainMethods: ['FormApp.create(title) / openById(id)', 'form.addTextItem() / addListItem().setChoiceValues([...])', 'form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId)', 'form.getResponses()', 'form.setPublished(bool) (2025)'],
    patterns: ['Installable onFormSubmit on the linked spreadsheet', 'Validate e.namedValues before acting'],
    limitations: ['Script-created submissions do not fire triggers'],
    scopes: ['https://www.googleapis.com/auth/forms', 'https://www.googleapis.com/auth/forms.currentonly'],
    example: "function onFormSubmitInstalled(e) {\n  const email = (e.namedValues['Email'] || [''])[0].trim();\n  if (!/^[^@\\s]+@[^@\\s]+$/.test(email)) return;\n  MailApp.sendEmail(email, 'Thanks!', 'We received your response.');\n}",
    docs: [DOC.formApp, DOC.events]
  },
  {
    id: 'logging', name: 'Logging (console, Logger, Cloud Logging)', type: 'built-in',
    what: 'Execution logs in the editor/Executions page and Cloud Logging.',
    whenToUse: 'Debugging and monitoring.',
    mainMethods: ['console.log/info/warn/error(objOrText)', 'Logger.log()'],
    patterns: ['Structured console.log({ ... }) objects', 'A capped sheet for in-app log viewing', 'Redact secrets'],
    limitations: ['Execution log is short-lived; Cloud Logging needs a standard Cloud project for full access'],
    scopes: [], example: "console.error({ category: 'api', action, requestId, error: err.message });",
    docs: [DOC.logging]
  },
  {
    id: 'scopes-manifest', name: 'Manifest, scopes & granular consent', type: 'platform',
    what: 'appsscript.json declares runtime, time zone, scopes, web app settings, advanced services.',
    whenToUse: 'Every project: lock down scopes and time zone.',
    mainMethods: ['"runtimeVersion": "V8"', '"timeZone": "Asia/Kolkata"', '"oauthScopes": [...]', '"webapp": { "executeAs", "access" }', 'ScriptApp.requireScopes(authMode, scopes) / requireAllScopes / getAuthorizationInfo()'],
    patterns: ['Narrowest scopes (spreadsheets.currentonly, drive.file, script.send_mail)', 'Handle partial consent: check getAuthorizationInfo before scope-dependent flows'],
    limitations: ['Granular consent (GA 2025-01-08): users may grant only some scopes', 'Sensitive/restricted scopes need verification for public apps'],
    scopes: [], example: "{\n  \"timeZone\": \"Asia/Kolkata\",\n  \"runtimeVersion\": \"V8\",\n  \"oauthScopes\": [\"https://www.googleapis.com/auth/spreadsheets.currentonly\", \"https://www.googleapis.com/auth/script.send_mail\"]\n}",
    docs: [DOC.manifest, DOC.scopes, DOC.releaseNotes]
  },
  {
    id: 'v8-runtime', name: 'V8 runtime', type: 'platform',
    what: 'Modern JavaScript (let/const, classes, arrow functions, destructuring, async/await syntax) for Apps Script.',
    whenToUse: 'Always — Rhino was deprecated (2025-02-20) and scripts on it stopped running after 2026-01-31.',
    mainMethods: ['"runtimeVersion": "V8"'],
    patterns: ['No ES modules: all .gs files share one global scope', 'Avoid top-level code that depends on other files (load order)'],
    limitations: ['No import/export, setTimeout/setInterval, fetch, URL, TextEncoder', 'No private (#x) or static class fields', 'All I/O is blocking'],
    scopes: [], example: "// Top level: declarations only. No work, no cross-file references at load time.\nconst APP = Object.freeze({ NAME: 'App' });\nfunction main() { /* safe to use other files here */ }",
    docs: [DOC.v8, DOC.releaseNotes]
  },
  {
    id: 'card-service', name: 'Workspace add-ons (Card Service)', type: 'platform',
    what: 'Cross-app add-ons for Gmail, Calendar, Drive, Docs, Sheets, Slides, Chat, Meet with card-based UI.',
    whenToUse: 'Context in Gmail/Calendar, mobile Gmail support, publishing to many users.',
    mainMethods: ['CardService.newCardBuilder()', 'CardService.newTextInput() / newButtonSet()', 'Homepage and contextual triggers in the manifest'],
    patterns: ['Editor add-ons (HTML) for rich in-editor tools; Workspace add-ons (cards) for cross-app'],
    limitations: ['Cards are widget-based (no custom HTML/CSS)', 'Add-on runtime 30 s per execution'],
    scopes: ['Per host app'], example: "function onHomepage() {\n  return CardService.newCardBuilder()\n    .addSection(CardService.newCardSection().addWidget(CardService.newTextParagraph().setText('Hello')))\n    .build();\n}",
    docs: [DOC.cardService, DOC.addonTypes]
  },
  {
    id: 'google-charts', name: 'Google Charts (client library)', type: 'client',
    what: 'Interactive charts loaded from gstatic.com inside HTML Service.',
    whenToUse: 'Many chart types without writing chart code.',
    mainMethods: ["google.charts.load('current', { packages: ['corechart'] })", 'google.visualization.arrayToDataTable(rows)', 'new google.visualization.LineChart(el).draw(data, options)'],
    patterns: ['Prepare data arrays in .gs; draw in the page'],
    limitations: ['Must load from Google’s servers (terms forbid self-hosting)', 'Chart data in HTTP requests may be kept in temporary logs up to two weeks (FAQ)'],
    scopes: [], example: "<script src=\"https://www.gstatic.com/charts/loader.js\"></script>\n<script>google.charts.load('current', { packages: ['corechart'] });</script>",
    docs: [DOC.charts, DOC.chartsFaq]
  },
  {
    id: 'vertex-ai', name: 'Vertex AI advanced service (Gemini)', type: 'advanced',
    what: 'Call Vertex AI models (e.g. Gemini) from Apps Script (GA 2026-01-12).',
    whenToUse: 'AI inside Google Cloud billing/governance.',
    mainMethods: ['VertexAI.Endpoints.generateContent(payload, modelResourcePath)'],
    patterns: ['Model path: projects/{id}/locations/{region}/publishers/google/models/{model}'],
    limitations: ['Needs a Google Cloud project with billing and the API enabled'],
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    example: "const res = VertexAI.Endpoints.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] },\n  `projects/${PROJECT}/locations/us-central1/publishers/google/models/gemini-2.5-flash`);",
    docs: [DOC.vertexAi]
  },
  {
    id: 'jdbc-bigquery', name: 'JDBC (Cloud SQL) & BigQuery', type: 'advanced',
    what: 'Connect to external relational databases (Jdbc) or query BigQuery from Apps Script.',
    whenToUse: 'Data too large or too concurrent for Sheets.',
    mainMethods: ['Jdbc.getCloudSqlConnection(url, user, pass)', 'conn.prepareStatement(sql).executeQuery()', 'BigQuery.Jobs.query({ query, useLegacySql: false }, projectId)'],
    patterns: ['Parameterized statements only', 'Keep Apps Script as the workflow/UI layer'],
    limitations: ['JDBC connections: 10,000/day consumer, 50,000 Workspace; failed: 100 / 500'],
    scopes: ['https://www.googleapis.com/auth/script.external_request', 'https://www.googleapis.com/auth/bigquery'],
    example: "const stmt = conn.prepareStatement('SELECT id, name FROM customers WHERE city = ?');\nstmt.setString(1, city);\nconst rs = stmt.executeQuery();",
    docs: [DOC.jdbc, DOC.bigquery, DOC.quotas]
  },
  {
    id: 'people-api', name: 'People API (contacts)', type: 'advanced',
    what: 'Google Contacts via the People API advanced service. ContactsApp is deprecated.',
    whenToUse: 'Reading/creating Google contacts.',
    mainMethods: ['People.People.Connections.list("people/me", { personFields })', 'People.People.createContact(person)'],
    patterns: ['Migrate any ContactsApp code'], limitations: ['ContactsApp: "Deprecated. Instead, use the People API advanced service."'],
    scopes: ['https://www.googleapis.com/auth/contacts'], example: "const res = People.People.Connections.list('people/me', { personFields: 'names,emailAddresses' });",
    docs: [DOC.people, DOC.contactsDeprecated]
  },
  {
    id: 'libraries', name: 'Libraries', type: 'tooling',
    what: 'Share code between projects by script id and version.',
    whenToUse: 'Common utilities across many client projects.',
    mainMethods: ['Editor → Libraries → add by script id', 'Call as LibraryIdentifier.fn()'],
    patterns: ['Pin a version (not HEAD) in production', 'Library functions are not exposed to google.script.run (official)'],
    limitations: ['Slower startup than local code; versioning discipline required'], scopes: [],
    example: "// After adding the library with identifier KitLib:\nconst rows = KitLib.readTable(sheetId, 'Customers');",
    docs: [DOC.libraries, DOC.communication]
  },
  {
    id: 'clasp', name: 'clasp (local development)', type: 'tooling',
    what: 'Command-line tool to develop Apps Script locally with git (v3 requires Node 22+).',
    whenToUse: 'Version control, code review, editing with Claude Code.',
    mainMethods: ['clasp login', 'clasp clone-script <id> / create-script', 'clasp pull / push (--watch)', 'clasp create-version / create-deployment / update-deployment', 'clasp tail-logs'],
    patterns: ['Keep templates in git; push to the project; deploy a new version'],
    limitations: ['clasp v3 no longer transpiles TypeScript (bundle first)', 'Some commands were renamed (e.g. open → open-script)'],
    scopes: ['Apps Script API must be enabled for your account'], example: "npm install -g @google/clasp\nclasp login\nclasp clone-script <scriptId>\nclasp push",
    docs: [DOC.clasp, DOC.claspGuide]
  },
  {
    id: 'apps-script-api', name: 'Apps Script API (scripts.run, projects)', type: 'tooling',
    what: 'Manage projects and execute functions remotely (Execution API).',
    whenToUse: 'CI/CD, remote execution from other systems.',
    mainMethods: ['scripts.run (POST https://script.googleapis.com/v1/scripts/{id}:run)', 'projects.updateContent', 'projects.versions.create'],
    patterns: ['Prefer a web app JSON API for simple integrations'],
    limitations: ['scripts.run needs a standard Cloud project and OAuth with the script’s scopes'], scopes: ['OAuth with the script scopes'],
    example: "POST https://script.googleapis.com/v1/scripts/{scriptId}:run\n{ \"function\": \"syncNow\", \"parameters\": [] }",
    docs: [DOC.executionApi]
  },
  {
    id: 'custom-functions', name: 'Custom functions in Sheets', type: 'built-in',
    what: 'Functions you call from cells like =MYFUNC(A2).',
    whenToUse: 'Pure calculations on cell values.',
    mainMethods: ['function DOUBLE(input) { return input * 2; }'],
    patterns: ['Accept ranges (2D arrays) to compute many cells in one call'],
    limitations: ['30 s per execution', 'No services that need authorization (and no user email)', 'Recalculation is not under your control'], scopes: [],
    example: "/** @customfunction */\nfunction GST(amount, rate) { return Math.round(amount * (rate || 0.18) * 100) / 100; }",
    docs: [DOC.customFunctions, DOC.quotas]
  }
];
