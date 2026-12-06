# Apps Script capability reference

Generated from `catalog/src/capabilities.mjs` (verified 2026-10-17).

## <a id="spreadsheet-app"></a>SpreadsheetApp (Sheets)

*built-in* — Read/write cells, ranges, sheets, formatting, validation, charts and protection in Google Sheets.

**When to use:** Your database is a spreadsheet; you build tools inside Sheets.

**Main methods**
- `SpreadsheetApp.getActiveSpreadsheet() / openById(id)`
- `Sheet.getRange(r, c, rows, cols).getValues() / setValues(2D)`
- `Sheet.getDataRange()`
- `Sheet.getLastRow() / getLastColumn()`
- `Sheet.appendRow(values)`
- `Range.getFormulas() / setNumberFormat("@")`
- `Range.setDataValidation(rule)`
- `Range.createTextFinder(text)`
- `SpreadsheetApp.flush()`

**Patterns**
- Read whole tables with one getValues(); write with one setValues()
- Write only changed cells to keep formulas (Db.update)
- Plain-text format (@) for ids/phones
- Prefix untrusted text starting with = + - @ with an apostrophe

**Limitations**
- getActiveSpreadsheet() returns null in standalone scripts
- appendRow interprets strings starting with = as formulas
- Spreadsheets: up to 20 million cells or 100 MB (Google support page); slow long before that
- Script edits do not fire onEdit

**Scopes:** `https://www.googleapis.com/auth/spreadsheets.currentonly`, `https://www.googleapis.com/auth/spreadsheets`

```javascript
function readTable_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Customers');
  const values = sheet.getDataRange().getValues();   // one call
  const [headers, ...rows] = values;
  return rows.map(r => Object.fromEntries(headers.map((h, i) => [h, r[i]])));
}
```

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) · [Sheet](https://developers.google.com/apps-script/reference/spreadsheet/sheet) · [Apps Script best practices](https://developers.google.com/apps-script/guides/support/best-practices) · [Files you can store in Google Drive (Sheets limits)](https://support.google.com/drive/answer/37603)

## <a id="sheets-advanced"></a>Advanced Sheets service (Sheets API)

*advanced* — The Sheets REST API from Apps Script: batchUpdate requests, values.batchGet, filters, tables.

**When to use:** Bulk formatting/structure changes in one request, reading column subsets, features SpreadsheetApp lacks.

**Main methods**
- `Sheets.Spreadsheets.Values.batchGet(id, { ranges })`
- `Sheets.Spreadsheets.batchUpdate({ requests }, id)`
- `Sheets.Spreadsheets.Values.batchUpdate(...)`

**Patterns**
- Combine many formatting requests into one batchUpdate
- Read only needed columns from wide sheets

**Limitations**
- Enable the advanced service in the editor
- Request shapes follow the REST API (verbose)

**Scopes:** `https://www.googleapis.com/auth/spreadsheets`

```javascript
const res = Sheets.Spreadsheets.Values.batchGet(SPREADSHEET_ID, { ranges: ['Customers!A2:A', 'Customers!E2:E'] });
const [ids, statuses] = res.valueRanges.map(v => v.values || []);
```

**Docs:** [Advanced Sheets service](https://developers.google.com/apps-script/advanced/sheets)

## <a id="html-service"></a>HtmlService (sidebars, dialogs, web apps)

*built-in* — Serves HTML/CSS/JS UIs inside the editors (sidebars, dialogs) or as web apps; templates with scriptlets.

**When to use:** Any custom UI.

**Main methods**
- `HtmlService.createTemplateFromFile(name).evaluate()`
- `HtmlService.createHtmlOutputFromFile(name).getContent()`
- `HtmlOutput.setTitle() / addMetaTag() / setXFrameOptionsMode()`
- `HtmlOutput.setWidth()/setHeight() (dialogs only)`

**Patterns**
- Separate Styles/Scripts via include()
- Load data asynchronously after the page renders
- <?= ?> escapes output; <?!= ?> does not — never force-print user data
- Load external JS/CSS only over HTTPS

**Limitations**
- Only IFRAME sandbox mode remains; setSandboxMode() has no effect
- Top navigation needs target=_top/_blank and a user gesture
- Meta tags in files are ignored (use addMetaTag; allowed: viewport, mobile-web-app-capable, apple-mobile-web-app-capable, google-site-verification)

**Scopes:** `https://www.googleapis.com/auth/script.container.ui (editor UIs)`

```javascript
function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('My app')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function include(file) { return HtmlService.createHtmlOutputFromFile(file).getContent(); }
```

**Docs:** [HTML Service overview](https://developers.google.com/apps-script/guides/html) · [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices) · [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions) · [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates)

## <a id="google-script-run"></a>google.script.run (client → server)

*client* — Asynchronous calls from HTML pages to top-level server functions, with success/failure handlers.

**When to use:** Every data operation from HtmlService pages.

**Main methods**
- `google.script.run.withSuccessHandler(fn).withFailureHandler(fn).serverFn(args)`
- `withUserObject(obj)`

**Patterns**
- Wrap in a Promise (gasRun) and route through one api(action, payload) function
- Return { ok, data | error } envelopes for structured errors
- Guard against out-of-order responses with a request counter

**Limitations**
- Legal values: primitives, plain objects/arrays, a <form> as the only parameter. Date, Function, DOM (except form) fail — even nested
- Functions ending in _ are private (not callable); every other top-level function IS callable by any page user
- Calls may complete in any order

**Scopes:** `Same as the server functions called`

```javascript
function gasRun(action, payload) {
  return new Promise((resolve, reject) => google.script.run
    .withSuccessHandler(res => res.ok ? resolve(res.data) : reject(res.error))
    .withFailureHandler(err => reject({ code: 'NETWORK', message: err.message }))
    .api(action, payload));
}
```

**Docs:** [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run) · [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

## <a id="google-script-host-url-history"></a>google.script.host / url / history

*client* — Client APIs: close/resize dialogs, focus the editor (host); read URL parameters and manage history in web apps (url, history).

**When to use:** Dialog/sidebar control; web app routing and deep links.

**Main methods**
- `google.script.host.close()`
- `google.script.host.editor.focus()`
- `google.script.host.setWidth/setHeight (dialogs)`
- `google.script.url.getLocation(cb)`
- `google.script.history.push/replace/setChangeHandler`

**Patterns**
- Router abstraction falling back to location.hash outside Apps Script

**Limitations**
- url/history are for web apps, not sidebars/dialogs
- History APIs are not recommended in Google Sites embeds

**Scopes:** —

```javascript
google.script.url.getLocation(loc => render(loc.hash || 'home'));
google.script.history.setChangeHandler(e => render(e.location.hash));
```

**Docs:** [google.script.host reference](https://developers.google.com/apps-script/guides/html/reference/host) · [google.script.url reference](https://developers.google.com/apps-script/guides/html/reference/url) · [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history)

## <a id="web-apps"></a>Web apps (doGet / doPost)

*platform* — Publish a script as an HTTPS endpoint returning HTML (HtmlService) or text/JSON (ContentService).

**When to use:** Portals, standalone tools, webhooks, simple JSON APIs.

**Main methods**
- `function doGet(e) / doPost(e)`
- `e.parameter / e.parameters / e.pathInfo / e.postData.contents`
- `Deploy → New deployment → Web app (Execute as, Who has access)`

**Patterns**
- One doGet router (pages, health, webhook verification)
- New VERSION on the same deployment keeps the /exec URL
- Test with the /dev URL (editors only, latest code)

**Limitations**
- No request headers in e; cannot set HTTP status codes
- Content Service responses arrive via 302 to script.googleusercontent.com
- Reserved parameters: c, sid
- 30 simultaneous executions per user; 1,000 per script

**Scopes:** `Depends on code; anonymous access requires "Execute as me"`

```javascript
function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}');
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [Content Service (JSON/text output)](https://developers.google.com/apps-script/guides/content) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="content-service"></a>ContentService

*built-in* — Return plain text, JSON, CSV, ICS, RSS… from doGet/doPost.

**When to use:** APIs, webhooks, feeds, downloads.

**Main methods**
- `ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON)`
- `TextOutput.downloadAsFile(name)`

**Patterns**
- Keep JSONP read-only and non-sensitive (official guidance)

**Limitations**
- 302 redirect: clients must follow redirects (curl -L)

**Scopes:** —

```javascript
return ContentService.createTextOutput(csv).setMimeType(ContentService.MimeType.CSV).downloadAsFile('export.csv');
```

**Docs:** [Content Service (JSON/text output)](https://developers.google.com/apps-script/guides/content)

## <a id="triggers"></a>Triggers (simple & installable) — ScriptApp

*built-in* — Run functions on open/edit/change/form submit/calendar events or on a schedule.

**When to use:** Automation without a user present.

**Main methods**
- `onOpen(e), onEdit(e), onSelectionChange(e), onInstall(e) (simple)`
- `ScriptApp.newTrigger(fn).timeBased().everyMinutes(1|5|10|15|30)`
- `.everyHours(n) / .everyDays(n).atHour(h) / .onWeekDay(day) / .after(ms) / .at(date)`
- `.forSpreadsheet(ss).onEdit() / onChange() / onFormSubmit()`
- `ScriptApp.getProjectTriggers() / deleteTrigger(t)`

**Patterns**
- Declare triggers in code; install idempotently from one service account
- One dispatcher trigger instead of one trigger per schedule
- Leases + checkpoints for long work

**Limitations**
- Simple triggers: 30 s, no services needing authorization, not for read-only users
- Installable triggers run as their creator; other accounts cannot see them
- 20 triggers per user per script
- Trigger runtime: 90 min/day consumer, 6 h/day Workspace
- Time-driven times are randomized within the hour; after(ms) is a minimum

**Scopes:** `https://www.googleapis.com/auth/script.scriptapp`

```javascript
function installTriggers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'nightly').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('nightly').timeBased().everyDays(1).atHour(2).create();
}
```

**Docs:** [Simple triggers](https://developers.google.com/apps-script/guides/triggers) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) · [Event objects](https://developers.google.com/apps-script/guides/triggers/events) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="lock-service"></a>LockService

*built-in* — Mutual exclusion between concurrent executions (script, user or document scope).

**When to use:** Every read-modify-write on shared data.

**Main methods**
- `LockService.getScriptLock() / getUserLock() / getDocumentLock()`
- `lock.tryLock(ms) → boolean`
- `lock.waitLock(ms) (throws)`
- `lock.releaseLock()`
- `lock.hasLock()`

**Patterns**
- Hold for milliseconds; flush before release
- Re-entrant wrapper so nested helpers do not release early
- Leases (Properties + short lock) for minute-long work

**Limitations**
- tryLock is a no-op if already held; releaseLock then ends the outer section
- getDocumentLock() returns null outside a container
- Does not stop humans editing the sheet

**Scopes:** —

```javascript
const lock = LockService.getScriptLock();
if (!lock.tryLock(20000)) throw new Error('Busy');
try { /* read, modify, write */ SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
```

**Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

## <a id="properties-service"></a>PropertiesService

*built-in* — Key-value storage per script, per user, or per document (strings).

**When to use:** Secrets, settings, cursors, small per-user preferences.

**Main methods**
- `PropertiesService.getScriptProperties() / getUserProperties() / getDocumentProperties()`
- `getProperty(k) / setProperty(k, v) / deleteProperty(k) / getProperties()`

**Patterns**
- Secrets in Script Properties, never in code
- Leases and job flags

**Limitations**
- 9 KB per value; 500 KB per store
- Read/write quota: 50,000/day consumer, 500,000/day Workspace
- Visible to project editors
- getProperty returns a copy (no live view)

**Scopes:** —

```javascript
const key = PropertiesService.getScriptProperties().getProperty('API_KEY');
if (!key) throw new Error('Set API_KEY in Project Settings → Script properties');
```

**Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="cache-service"></a>CacheService

*built-in* — Short-lived key-value cache (script, user, document).

**When to use:** Caching expensive reads, de-duplication fast path, rate limiting.

**Main methods**
- `CacheService.getScriptCache().get(k) / put(k, v, seconds) / remove(k)`
- `getAll(keys) / putAll(obj, seconds)`

**Patterns**
- Cache aggregates per filter combination
- Never rely on it for correctness — it can evict early

**Limitations**
- Key ≤ 250 chars; value ≤ 100 KB; expiry ≤ 21,600 s (6 h); default 600 s
- Expiration is only a suggestion; ~1,000 items cap

**Scopes:** —

```javascript
const cache = CacheService.getScriptCache();
const hit = cache.get('kpis:30d');
if (hit) return JSON.parse(hit);
const data = computeKpis_();
cache.put('kpis:30d', JSON.stringify(data), 600);
```

**Docs:** [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache)

## <a id="url-fetch"></a>UrlFetchApp (HTTP)

*built-in* — HTTP(S) requests to external APIs.

**When to use:** Integrations: payments, messaging, AI, CRMs, webhooks out.

**Main methods**
- `UrlFetchApp.fetch(url, { method, headers, payload, contentType, muteHttpExceptions })`
- `UrlFetchApp.fetchAll(requests)`
- `HTTPResponse.getResponseCode() / getContentText() / getAllHeaders()`

**Patterns**
- muteHttpExceptions: true and branch on status
- Retry 429/5xx with back-off; never retry 4xx; honour Retry-After
- Do not retry non-idempotent POSTs on 5xx

**Limitations**
- 20,000 calls/day consumer, 100,000 Workspace
- 50 MB response/POST; 2 KB URL; 100 headers; 8 KB header size
- Blocking: counts toward the 6-minute execution limit

**Scopes:** `https://www.googleapis.com/auth/script.external_request`

```javascript
const res = UrlFetchApp.fetch('https://api.example.com/items', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
const data = JSON.parse(res.getContentText());
```

**Docs:** [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="utilities"></a>Utilities

*built-in* — Dates, encoding, hashing/HMAC, UUIDs, CSV, blobs, sleep.

**When to use:** Formatting dates in a time zone, signatures, base64, ids.

**Main methods**
- `Utilities.formatDate(date, tz, pattern)`
- `Utilities.parseDate(text, tz, pattern)`
- `Utilities.computeHmacSha256Signature(value, key)`
- `Utilities.computeDigest(alg, value)`
- `Utilities.base64Encode/Decode`
- `Utilities.getUuid()`
- `Utilities.parseCsv(csv)`
- `Utilities.newBlob(data, type, name)`
- `Utilities.sleep(ms)`

**Patterns**
- Signed bytes → hex with (b & 0xff)
- Parse input dates in the project time zone

**Limitations**
- sleep counts toward runtime

**Scopes:** —

```javascript
const hex = Utilities.computeHmacSha256Signature(orderId + '|' + paymentId, secret)
  .map(b => ((b & 0xff) + 0x100).toString(16).slice(1)).join('');
```

**Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities)

## <a id="session"></a>Session (identity & time zone)

*built-in* — Active/effective user and the script time zone.

**When to use:** Authorization decisions, audit, date handling.

**Main methods**
- `Session.getActiveUser().getEmail()`
- `Session.getEffectiveUser().getEmail()`
- `Session.getScriptTimeZone()`

**Patterns**
- Map email → role server-side; cache roles

**Limitations**
- Email blank in simple triggers, custom functions, and "Execute as me" web apps (unless same Workspace domain)
- Spreadsheet and script time zones can differ

**Scopes:** `https://www.googleapis.com/auth/userinfo.email`

```javascript
const email = Session.getActiveUser().getEmail(); // may be ''
const tz = Session.getScriptTimeZone();
```

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

## <a id="mail-gmail"></a>MailApp & GmailApp

*built-in* — Send email (MailApp) or fully work with Gmail threads, labels, drafts (GmailApp).

**When to use:** Notifications, receipts, reminders (MailApp); inbox automation (GmailApp).

**Main methods**
- `MailApp.sendEmail({ to, subject, htmlBody, body, name, replyTo, attachments })`
- `MailApp.getRemainingDailyQuota()`
- `GmailApp.search(query) / createDraft() / getUserLabelByName()`

**Patterns**
- Escape template values
- Quota guard per recipient count
- Prefer MailApp for sending (narrow scope)

**Limitations**
- Recipients/day: 100 consumer, 1,500 Workspace; 50 per message
- Body 200 KB consumer / 400 KB Workspace; attachments 25 MB total
- GmailApp needs the restricted https://mail.google.com/ scope

**Scopes:** `https://www.googleapis.com/auth/script.send_mail`, `https://mail.google.com/ (GmailApp)`

```javascript
if (MailApp.getRemainingDailyQuota() < 5) throw new Error('Email quota low');
MailApp.sendEmail({ to, subject: 'Receipt', htmlBody: '<p>Thanks, ' + escapeHtml_(name) + '</p>' });
```

**Docs:** [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [GmailApp](https://developers.google.com/apps-script/reference/gmail/gmail-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="drive"></a>DriveApp & Advanced Drive

*built-in* — Files, folders, permissions, conversions in Google Drive.

**When to use:** Uploads, generated documents, per-client folders, exports.

**Main methods**
- `DriveApp.getFolderById(id).createFile(blob)`
- `DriveApp.getFileById(id).makeCopy(name, folder)`
- `File.getAs(MimeType.PDF)`
- `Folder.addViewer(email) / addEditor(email)`
- `File.setTrashed(true)`

**Patterns**
- Work inside one app folder; store file ids
- Use drive.file scope if the app only touches files it created

**Limitations**
- Sharing notifies people (outward-facing)
- Files converted per day quota

**Scopes:** `https://www.googleapis.com/auth/drive`, `https://www.googleapis.com/auth/drive.file`

```javascript
const folder = DriveApp.getFolderById(FOLDER_ID);
const file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', 'contract.pdf'));
return file.getId();
```

**Docs:** [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [Advanced Drive service](https://developers.google.com/apps-script/advanced/drive)

## <a id="docs-slides"></a>DocumentApp & SlidesApp

*built-in* — Create and edit Google Docs and Slides; template-based generation.

**When to use:** Invoices, certificates, proposals, reports.

**Main methods**
- `DocumentApp.openById(id).getBody()`
- `Body.findText(pattern) / replaceText(regex, text)`
- `Document.saveAndClose()`
- `SlidesApp.openById(id).replaceAllText(find, replace)`

**Patterns**
- Copy a template, fill placeholders, export PDF, trash the copy

**Limitations**
- Docs/Presentations created per day: 250 consumer, 1,500 Workspace
- replaceText uses regular expressions — escape or insert literally

**Scopes:** `https://www.googleapis.com/auth/documents`, `https://www.googleapis.com/auth/presentations`

```javascript
const copy = DriveApp.getFileById(TEMPLATE_ID).makeCopy('Invoice 123');
const doc = DocumentApp.openById(copy.getId());
doc.getBody().replaceText('\\{\\{name\\}\\}', 'Asha');
doc.saveAndClose();
const pdf = copy.getAs(MimeType.PDF);
```

**Docs:** [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) · [SlidesApp](https://developers.google.com/apps-script/reference/slides/slides-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="calendar"></a>CalendarApp & Advanced Calendar

*built-in* — Read/create events, guests, reminders; free/busy via the advanced service.

**When to use:** Bookings, reminders, syncing schedules with sheets.

**Main methods**
- `CalendarApp.getCalendarById(id) / getDefaultCalendar()`
- `Calendar.getEvents(start, end)`
- `Calendar.createEvent(title, start, end, { description, guests, sendInvites })`
- `Calendar.Freebusy.query(...) (advanced)`

**Patterns**
- Re-check availability inside a lock before creating
- Never expose other events’ titles to clients

**Limitations**
- Events created/day: 5,000 consumer, 10,000 Workspace

**Scopes:** `https://www.googleapis.com/auth/calendar`

```javascript
const cal = CalendarApp.getDefaultCalendar();
const busy = cal.getEvents(start, end).length > 0;
if (!busy) cal.createEvent('Follow-up — Asha', start, end, { guests: 'asha@example.com', sendInvites: true });
```

**Docs:** [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) · [Advanced Calendar service](https://developers.google.com/apps-script/advanced/calendar) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="forms"></a>FormApp (Google Forms)

*built-in* — Create/edit forms, read responses, react to submissions.

**When to use:** Surveys and intake with Google’s form UI.

**Main methods**
- `FormApp.create(title) / openById(id)`
- `form.addTextItem() / addListItem().setChoiceValues([...])`
- `form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId)`
- `form.getResponses()`
- `form.setPublished(bool) (2025)`

**Patterns**
- Installable onFormSubmit on the linked spreadsheet
- Validate e.namedValues before acting

**Limitations**
- Script-created submissions do not fire triggers

**Scopes:** `https://www.googleapis.com/auth/forms`, `https://www.googleapis.com/auth/forms.currentonly`

```javascript
function onFormSubmitInstalled(e) {
  const email = (e.namedValues['Email'] || [''])[0].trim();
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) return;
  MailApp.sendEmail(email, 'Thanks!', 'We received your response.');
}
```

**Docs:** [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) · [Event objects](https://developers.google.com/apps-script/guides/triggers/events)

## <a id="logging"></a>Logging (console, Logger, Cloud Logging)

*built-in* — Execution logs in the editor/Executions page and Cloud Logging.

**When to use:** Debugging and monitoring.

**Main methods**
- `console.log/info/warn/error(objOrText)`
- `Logger.log()`

**Patterns**
- Structured console.log({ ... }) objects
- A capped sheet for in-app log viewing
- Redact secrets

**Limitations**
- Execution log is short-lived; Cloud Logging needs a standard Cloud project for full access

**Scopes:** —

```javascript
console.error({ category: 'api', action, requestId, error: err.message });
```

**Docs:** [Logging](https://developers.google.com/apps-script/guides/logging)

## <a id="scopes-manifest"></a>Manifest, scopes & granular consent

*platform* — appsscript.json declares runtime, time zone, scopes, web app settings, advanced services.

**When to use:** Every project: lock down scopes and time zone.

**Main methods**
- `"runtimeVersion": "V8"`
- `"timeZone": "Asia/Kolkata"`
- `"oauthScopes": [...]`
- `"webapp": { "executeAs", "access" }`
- `ScriptApp.requireScopes(authMode, scopes) / requireAllScopes / getAuthorizationInfo()`

**Patterns**
- Narrowest scopes (spreadsheets.currentonly, drive.file, script.send_mail)
- Handle partial consent: check getAuthorizationInfo before scope-dependent flows

**Limitations**
- Granular consent (GA 2025-01-08): users may grant only some scopes
- Sensitive/restricted scopes need verification for public apps

**Scopes:** —

```javascript
{
  "timeZone": "Asia/Kolkata",
  "runtimeVersion": "V8",
  "oauthScopes": ["https://www.googleapis.com/auth/spreadsheets.currentonly", "https://www.googleapis.com/auth/script.send_mail"]
}
```

**Docs:** [Manifest (appsscript.json)](https://developers.google.com/apps-script/manifest) · [Authorization scopes & granular consent](https://developers.google.com/apps-script/concepts/scopes) · [Apps Script release notes](https://developers.google.com/apps-script/release-notes)

## <a id="v8-runtime"></a>V8 runtime

*platform* — Modern JavaScript (let/const, classes, arrow functions, destructuring, async/await syntax) for Apps Script.

**When to use:** Always — Rhino was deprecated (2025-02-20) and scripts on it stopped running after 2026-01-31.

**Main methods**
- `"runtimeVersion": "V8"`

**Patterns**
- No ES modules: all .gs files share one global scope
- Avoid top-level code that depends on other files (load order)

**Limitations**
- No import/export, setTimeout/setInterval, fetch, URL, TextEncoder
- No private (#x) or static class fields
- All I/O is blocking

**Scopes:** —

```javascript
// Top level: declarations only. No work, no cross-file references at load time.
const APP = Object.freeze({ NAME: 'App' });
function main() { /* safe to use other files here */ }
```

**Docs:** [V8 runtime](https://developers.google.com/apps-script/guides/v8-runtime) · [Apps Script release notes](https://developers.google.com/apps-script/release-notes)

## <a id="card-service"></a>Workspace add-ons (Card Service)

*platform* — Cross-app add-ons for Gmail, Calendar, Drive, Docs, Sheets, Slides, Chat, Meet with card-based UI.

**When to use:** Context in Gmail/Calendar, mobile Gmail support, publishing to many users.

**Main methods**
- `CardService.newCardBuilder()`
- `CardService.newTextInput() / newButtonSet()`
- `Homepage and contextual triggers in the manifest`

**Patterns**
- Editor add-ons (HTML) for rich in-editor tools; Workspace add-ons (cards) for cross-app

**Limitations**
- Cards are widget-based (no custom HTML/CSS)
- Add-on runtime 30 s per execution

**Scopes:** `Per host app`

```javascript
function onHomepage() {
  return CardService.newCardBuilder()
    .addSection(CardService.newCardSection().addWidget(CardService.newTextParagraph().setText('Hello')))
    .build();
}
```

**Docs:** [Card Service (Workspace add-ons)](https://developers.google.com/apps-script/reference/card-service) · [Google Workspace add-on types](https://developers.google.com/workspace/add-ons/concepts/types)

## <a id="google-charts"></a>Google Charts (client library)

*client* — Interactive charts loaded from gstatic.com inside HTML Service.

**When to use:** Many chart types without writing chart code.

**Main methods**
- `google.charts.load('current', { packages: ['corechart'] })`
- `google.visualization.arrayToDataTable(rows)`
- `new google.visualization.LineChart(el).draw(data, options)`

**Patterns**
- Prepare data arrays in .gs; draw in the page

**Limitations**
- Must load from Google’s servers (terms forbid self-hosting)
- Chart data in HTTP requests may be kept in temporary logs up to two weeks (FAQ)

**Scopes:** —

```javascript
<script src="https://www.gstatic.com/charts/loader.js"></script>
<script>google.charts.load('current', { packages: ['corechart'] });</script>
```

**Docs:** [Google Charts](https://developers.google.com/chart) · [Google Charts FAQ (hosting, data)](https://developers.google.com/chart/interactive/faq)

## <a id="vertex-ai"></a>Vertex AI advanced service (Gemini)

*advanced* — Call Vertex AI models (e.g. Gemini) from Apps Script (GA 2026-01-12).

**When to use:** AI inside Google Cloud billing/governance.

**Main methods**
- `VertexAI.Endpoints.generateContent(payload, modelResourcePath)`

**Patterns**
- Model path: projects/{id}/locations/{region}/publishers/google/models/{model}

**Limitations**
- Needs a Google Cloud project with billing and the API enabled

**Scopes:** `https://www.googleapis.com/auth/cloud-platform`

```javascript
const res = VertexAI.Endpoints.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] },
  `projects/${PROJECT}/locations/us-central1/publishers/google/models/gemini-2.5-flash`);
```

**Docs:** [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai)

## <a id="jdbc-bigquery"></a>JDBC (Cloud SQL) & BigQuery

*advanced* — Connect to external relational databases (Jdbc) or query BigQuery from Apps Script.

**When to use:** Data too large or too concurrent for Sheets.

**Main methods**
- `Jdbc.getCloudSqlConnection(url, user, pass)`
- `conn.prepareStatement(sql).executeQuery()`
- `BigQuery.Jobs.query({ query, useLegacySql: false }, projectId)`

**Patterns**
- Parameterized statements only
- Keep Apps Script as the workflow/UI layer

**Limitations**
- JDBC connections: 10,000/day consumer, 50,000 Workspace; failed: 100 / 500

**Scopes:** `https://www.googleapis.com/auth/script.external_request`, `https://www.googleapis.com/auth/bigquery`

```javascript
const stmt = conn.prepareStatement('SELECT id, name FROM customers WHERE city = ?');
stmt.setString(1, city);
const rs = stmt.executeQuery();
```

**Docs:** [JDBC (Cloud SQL, MySQL…)](https://developers.google.com/apps-script/guides/jdbc) · [BigQuery advanced service](https://developers.google.com/apps-script/advanced/bigquery) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

## <a id="people-api"></a>People API (contacts)

*advanced* — Google Contacts via the People API advanced service. ContactsApp is deprecated.

**When to use:** Reading/creating Google contacts.

**Main methods**
- `People.People.Connections.list("people/me", { personFields })`
- `People.People.createContact(person)`

**Patterns**
- Migrate any ContactsApp code

**Limitations**
- ContactsApp: "Deprecated. Instead, use the People API advanced service."

**Scopes:** `https://www.googleapis.com/auth/contacts`

```javascript
const res = People.People.Connections.list('people/me', { personFields: 'names,emailAddresses' });
```

**Docs:** [People API advanced service](https://developers.google.com/apps-script/advanced/people) · [ContactsApp (deprecated)](https://developers.google.com/apps-script/reference/contacts/contacts-app)

## <a id="libraries"></a>Libraries

*tooling* — Share code between projects by script id and version.

**When to use:** Common utilities across many client projects.

**Main methods**
- `Editor → Libraries → add by script id`
- `Call as LibraryIdentifier.fn()`

**Patterns**
- Pin a version (not HEAD) in production
- Library functions are not exposed to google.script.run (official)

**Limitations**
- Slower startup than local code; versioning discipline required

**Scopes:** —

```javascript
// After adding the library with identifier KitLib:
const rows = KitLib.readTable(sheetId, 'Customers');
```

**Docs:** [Libraries](https://developers.google.com/apps-script/guides/libraries) · [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

## <a id="clasp"></a>clasp (local development)

*tooling* — Command-line tool to develop Apps Script locally with git (v3 requires Node 22+).

**When to use:** Version control, code review, editing with Claude Code.

**Main methods**
- `clasp login`
- `clasp clone-script <id> / create-script`
- `clasp pull / push (--watch)`
- `clasp create-version / create-deployment / update-deployment`
- `clasp tail-logs`

**Patterns**
- Keep templates in git; push to the project; deploy a new version

**Limitations**
- clasp v3 no longer transpiles TypeScript (bundle first)
- Some commands were renamed (e.g. open → open-script)

**Scopes:** `Apps Script API must be enabled for your account`

```javascript
npm install -g @google/clasp
clasp login
clasp clone-script <scriptId>
clasp push
```

**Docs:** [google/clasp on GitHub](https://github.com/google/clasp) · [clasp guide](https://developers.google.com/apps-script/guides/clasp)

## <a id="apps-script-api"></a>Apps Script API (scripts.run, projects)

*tooling* — Manage projects and execute functions remotely (Execution API).

**When to use:** CI/CD, remote execution from other systems.

**Main methods**
- `scripts.run (POST https://script.googleapis.com/v1/scripts/{id}:run)`
- `projects.updateContent`
- `projects.versions.create`

**Patterns**
- Prefer a web app JSON API for simple integrations

**Limitations**
- scripts.run needs a standard Cloud project and OAuth with the script’s scopes

**Scopes:** `OAuth with the script scopes`

```javascript
POST https://script.googleapis.com/v1/scripts/{scriptId}:run
{ "function": "syncNow", "parameters": [] }
```

**Docs:** [Apps Script API: execute functions](https://developers.google.com/apps-script/api/how-tos/execute)

## <a id="custom-functions"></a>Custom functions in Sheets

*built-in* — Functions you call from cells like =MYFUNC(A2).

**When to use:** Pure calculations on cell values.

**Main methods**
- `function DOUBLE(input) { return input * 2; }`

**Patterns**
- Accept ranges (2D arrays) to compute many cells in one call

**Limitations**
- 30 s per execution
- No services that need authorization (and no user email)
- Recalculation is not under your control

**Scopes:** —

```javascript
/** @customfunction */
function GST(amount, rate) { return Math.round(amount * (rate || 0.18) * 100) / 100; }
```

**Docs:** [Custom functions in Sheets](https://developers.google.com/apps-script/guides/sheets/functions) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

