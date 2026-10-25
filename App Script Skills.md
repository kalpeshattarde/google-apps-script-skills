# Google Apps Script Developer Playbook (v2)

A portable, single-file guide for building and fixing Google Apps Script projects — for people and for AI coding agents (paste it into any agent's context). Version 2 corrects the original playbook (kept unchanged in `backup/App Script Skills.original.md`); every change is explained in `research/audit-original.md`.

- **Verified against official documentation on 2026-10-17.** Quotas and APIs change: check the [quotas page](https://developers.google.com/apps-script/guides/services/quotas) and [release notes](https://developers.google.com/apps-script/release-notes) before relying on a number.
- **The code here is compact and self-contained** so the file works on its own. Every JavaScript block was run against the kit's in-memory Apps Script fakes on 2026-10-17, loaded in reverse order to prove the blocks don't depend on file order (the HTML snippet was reviewed, not executed). Running on fakes is not the same as running in Apps Script: test in your own project too. Fuller implementations live in the kit's `templates/` folder, named under each module.
- **Defaults are examples.** Time zone, country code and currency are configuration; change them for your region.

> **Use either these modules or the kit's `templates/` in a project — not both.** They define the same global names (22 of them, e.g. `doGet`, `doPost`, `api`, `include`, `installTriggers`, `getSpreadsheet_`, `normalizePhone_`). All Apps Script files share one global scope: a second top-level `const` with the same name (`TRIGGER_SPECS`, `HTTP_RETRYABLE`, `INBOX_HEADERS`, `AGENT_TABLES`) stops the **whole project** with "Identifier '…' has already been declared", and a duplicate `function` silently uses whichever file loads last. To move from these modules to the templates, replace them module by module and delete the old definitions.

## Contents

1. [Platform rules](#1-platform-rules)
2. [Architecture skeletons](#2-architecture-skeletons)
3. [Production modules](#3-production-modules)
4. [Problem and solution tables](#4-problem-and-solution-tables)
5. [Utility suite](#5-utility-suite)
6. [Production checklist](#6-production-checklist)
7. [Going further](#7-going-further)

---

## 1. Platform rules

1. **V8 only.** The Rhino runtime stopped running scripts after 2026-01-31. Set `"runtimeVersion": "V8"`.
2. **One global scope, evaluated in file order.** All `.gs` files share globals. Top-level code must not read another file's constants (`class A extends B`, `const X = Y.z`, `REGISTRY.x = …`) — resolve at call time instead.
3. **Batch I/O.** Read a table with one `getValues()`, work in memory, write back only what changed. Never `getValue`/`setValue` inside a loop over rows. Never rewrite a whole range you only partly changed — it replaces formulas with values and overwrites other people's edits.
4. **Short locks.** `LockService.getScriptLock().tryLock(ms)` around read-modify-write; `SpreadsheetApp.flush()` before `releaseLock()`; never hold a lock for minutes (use a lease). `tryLock` returns true without re-locking when the lock is already held, so nested code must not release it early.
5. **`google.script.run` contract.** Only primitives, plain objects and arrays (and a single `<form>`) cross the boundary. **`Date` objects fail**, even nested — return ISO strings. Functions ending in `_` are private; every other top-level function can be called from any page of the project.
6. **Escape everything.** Render data with `textContent`. In templates `<?= ?>` escapes and `<?!= ?>` does not — use the raw form only for your own `include()` partials. Strings starting with `=`, `+`, `-` or `@` become formulas in Sheets: store them as text.
7. **Secrets in Script Properties**, never in code, HTML or logs.
8. **Time zone from the manifest** (`appsscript.json` `timeZone`). Parse user dates with `Utilities.parseDate(text, Session.getScriptTimeZone(), pattern)`; `new Date('2026-10-17')` is UTC midnight.
9. **Web apps:** every code change needs a **new version on the existing deployment** (same `/exec` URL). `doPost(e)` cannot read request headers or set status codes; ContentService replies are delivered through a redirect.
10. **Identity:** `Session.getActiveUser().getEmail()` can be blank (simple triggers, custom functions, many "Execute as me" visitors). Decide authorization on the server from that identity, never from data the client sends.
11. **Limits that shape design:** 6 min per execution; 30 s for simple triggers and custom functions; 20 triggers per user per script; 30 simultaneous executions per user; MailApp 100 (consumer) / 1,500 (Workspace) recipients per day; URL Fetch 20,000 / 100,000 calls per day; Properties 9 KB per value and 500 KB per store; Cache 100 KB per value, up to 6 hours, evictable.

---

## 2. Architecture skeletons

Pick the shape that matches the job. File names are suggestions; what matters is one responsibility per file and no top-level cross-file references.

### Skeleton A: Scheduled and long-running work

```
appsscript.json   V8, timeZone, explicit oauthScopes
Config.gs         settings + getSecret_()
Utils.gs          helpers (section 5), leases
Jobs.gs           job state, chunked steps, checkpoints      (Module 1)
Triggers.gs       declarative, idempotent trigger install    (Module 7)
Log.gs            buffered, redacted logging                 (Module 8)
```

### Skeleton B: Webhook receiver and JSON gateway

```
Webhook.gs        doGet (verification, health) + doPost (key check → inbox)   (Module 3)
Inbox.gs          processInbox() on a timer, de-duplication, handlers
Http.gs           outbound API calls with safe retries                         (Module 4)
```
Header signatures (HMAC) **cannot** be verified in `doPost`. Authenticate with a secret key in the URL and re-fetch money or security events from the provider's API before acting.

### Skeleton C: Sidebar, dialog or web app

```
WebApp.gs         doGet, include(), onOpen menu, showSidebar/showDialog
Api.gs            the only public server function: api(action, payload)       (Module 5)
Index.html        page shell (+ Sidebar.html for Sheets)
Ui.html           styles + client helpers (gasRun), included once
```

### Skeleton D: Sheets as a database

```
Schemas.gs        tables, fields, types, access rules
Data.gs           read/insert/update by key under a lock                       (Module 2)
Api.gs            routes per action with roles
```

### Skeleton E: AI agents and external tools

```
Agent.gs          allowlisted actions over allowlisted tables                  (Module 9)
(+ an MCP server outside Apps Script that calls the web app)
```

---

## 3. Production modules

### Module 1 Background jobs past the 6-minute limit

**Problem.** Executions stop at 6 minutes. Long loops die half-way; retries repeat side effects; continuation triggers pile up.

**Approach.** One recurring trigger (every 5 minutes) is the backbone. A job is started explicitly, runs in bounded chunks under a **lease** (not a lock), saves a checkpoint after each chunk, and stops before the budget runs out. Each row is marked done in the same chunk it is processed, so a crash repeats at most one chunk of *unmarked* work.

```javascript
const SYNC_JOB = { NAME: 'syncRows', SHEET: 'Data', STATUS_COL: 5, CHUNK: 200, BUDGET_MS: 4.5 * 60 * 1000, LEASE_MS: 7 * 60 * 1000 };

/** Start (or restart) the job; the recurring trigger picks it up. */
function startSyncJob() {
  PropertiesService.getScriptProperties().setProperty('CURSOR_' + SYNC_JOB.NAME, '2');
}

/** Time-driven trigger handler (every 5 minutes). Does nothing when no job is pending. */
function runSyncJob() {
  const props = PropertiesService.getScriptProperties();
  const key = 'CURSOR_' + SYNC_JOB.NAME;
  if (!props.getProperty(key)) return;                         // no job pending
  if (!acquireLease_(SYNC_JOB.NAME, SYNC_JOB.LEASE_MS)) return; // another run is active
  const deadline = Date.now() + SYNC_JOB.BUDGET_MS;
  try {
    const sheet = getSpreadsheet_().getSheetByName(SYNC_JOB.SHEET);
    let cursor = Number(props.getProperty(key));
    while (Date.now() < deadline) {
      const last = sheet.getLastRow();
      if (cursor > last) { props.deleteProperty(key); return; }  // finished
      const n = Math.min(SYNC_JOB.CHUNK, last - cursor + 1);
      processChunk_(sheet, cursor, n);
      cursor += n;
      props.setProperty(key, String(cursor));                    // checkpoint
    }
  } finally {
    releaseLease_(SYNC_JOB.NAME);
  }
}

/** One bounded chunk. Writes only the status column this job owns. */
function processChunk_(sheet, startRow, n) {
  const col = SYNC_JOB.STATUS_COL;
  const rows = sheet.getRange(startRow, 1, n, col).getValues();
  const status = rows.map(r => [r[col - 1]]);
  rows.forEach((r, i) => {
    if (r[col - 1] === 'DONE') return;   // handled by an earlier run
    // … work for this row (calculation, lookup) …
    status[i][0] = 'DONE';
  });
  sheet.getRange(startRow, col, n, 1).setValues(status);
}
```

For **side effects** (emails, WhatsApp, payments), record completion per item immediately after each send — or keep chunks very small — because a crash between the send and the status write would repeat it.

**Kit implementation:** `templates/backend/Jobs.gs` — a `_Jobs` sheet with many job types, progress for the UI, retries with back-off, cancel, and a one-off "kick" trigger for faster starts. Project job types go in an `APP_JOB_HANDLERS` object in any file.

### Module 2 Sheets data access that keeps formulas

**Problem.** Per-cell calls are slow; whole-range writes destroy formulas and concurrent edits; raw strings become formulas; cached row numbers go stale when people sort.

**Approach.** Read whole tables as objects keyed by header; locate rows by key **inside** the lock; write only the changed cells; sanitize text.

```javascript
/** Reads a sheet into { headers, rows } where each row has _row (sheet row number). */
function readTable_(sheet) {
  const values = sheet.getDataRange().getValues();
  const headers = (values.shift() || []).map(h => String(h).trim());
  const rows = values.map((r, i) => headers.reduce((o, h, c) => { o[h] = r[c]; return o; }, { _row: i + 2 }));
  return { headers: headers, rows: rows };
}

/** Appends a record by header name. Unknown keys are ignored; text is formula-safe. */
function insertRecord_(sheet, record) {
  withScriptLock_(() => {
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    sheet.appendRow(headers.map(h => (record[h] === undefined ? '' : sanitizeCellValue_(record[h]))));
  });
}

/** Updates fields of the row whose keyField equals key. Writes only the changed cells. */
function updateByKey_(sheet, keyField, key, changes) {
  return withScriptLock_(() => {
    const t = readTable_(sheet);                                        // re-read inside the lock
    const rec = t.rows.find(r => String(r[keyField]) === String(key));
    if (!rec) throw new Error('NOT_FOUND: ' + key);
    Object.keys(changes).forEach(field => {
      const col = t.headers.indexOf(field) + 1;
      if (col < 1) throw new Error('Unknown field: ' + field);
      if (rec[field] !== changes[field]) sheet.getRange(rec._row, col).setValue(sanitizeCellValue_(changes[field]));
    });
    return rec._row;
  });
}

/** Runs fn under the script lock; flushes writes before releasing. */
function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('BUSY: another update is running, try again');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}
```

Bulk changes to many rows: build the new values for **one column you own** and write that column once (as `processChunk_` does), or write contiguous runs of changed cells. Format id and phone columns as plain text (`range.setNumberFormat('@')`).

`withScriptLock_` is not re-entrant: don't call one locked function from inside another. **Kit implementation:** `templates/backend/Db.gs` + `Schemas.gs` — schema validation, access rules and row-level security, re-entrant locking, optimistic concurrency, soft delete, bulk operations, CSV import/export, formula restore.

### Module 3 Webhook receiver

**Problem.** Providers retry, send duplicates, and can't be verified by header; scripts can be slow to start; locking inside `doPost` and rejecting when busy loses events.

**Approach.** Authenticate with a URL key (fail closed), store every event in an `_Inbox` sheet immediately, de-duplicate, and process on a timer.

```javascript
const INBOX_HEADERS = ['receivedAt', 'eventId', 'payload', 'status'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p['hub.mode'] === 'subscribe') {                                  // Meta (WhatsApp) verification
    const ok = safeEqual_(p['hub.verify_token'], getProperty_('WEBHOOK_VERIFY_TOKEN'));
    return ContentService.createTextOutput(ok ? String(p['hub.challenge'] || '') : 'forbidden');
  }
  return json_({ ok: true, time: new Date().toISOString() });
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const expected = getProperty_('WEBHOOK_KEY');
  if (!expected || !safeEqual_(p.key, expected)) return json_({ ok: false, error: 'unauthorized' }); // fail closed
  const raw = (e.postData && e.postData.contents) || '';
  if (raw.length > 45000) return json_({ ok: false, error: 'too_large' });  // a cell holds 50,000 characters
  const body = safeJsonParse_(raw, null);
  if (!body) return json_({ ok: false, error: 'invalid_json' });
  const eventId = String(body.id || body.event_id || bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw)));
  const cache = CacheService.getScriptCache();
  const cacheKey = 'evt_' + eventId.slice(0, 200);
  if (cache.get(cacheKey)) return json_({ ok: true, duplicate: true });  // fast path only; cache can evict
  cache.put(cacheKey, '1', 21600);
  getOrCreateSheet_('_Inbox', INBOX_HEADERS).appendRow([new Date(), eventId, raw, 'NEW']); // never drop an event
  return json_({ ok: true });
}

/** Time-driven trigger (every 5 minutes). Durable de-duplication + one write for statuses. */
function processInbox() {
  if (!acquireLease_('inbox', 7 * 60 * 1000)) return;
  try {
    const sheet = getOrCreateSheet_('_Inbox', INBOX_HEADERS);
    const last = sheet.getLastRow();
    if (last < 2) return;
    const rows = sheet.getRange(2, 1, last - 1, 4).getValues();
    const status = rows.map(r => [r[3]]);
    const seen = {};
    rows.forEach(r => { if (r[3] === 'DONE') seen[r[1]] = true; });
    const deadline = Date.now() + 4 * 60 * 1000;
    for (let i = 0; i < rows.length && Date.now() < deadline; i++) {
      if (status[i][0] !== 'NEW' && status[i][0] !== 'RETRY') continue;
      if (seen[rows[i][1]]) { status[i][0] = 'DUPLICATE'; continue; }
      try {
        handleEvent_(JSON.parse(rows[i][2]));
        status[i][0] = 'DONE';
        seen[rows[i][1]] = true;
      } catch (err) {
        status[i][0] = 'RETRY';
        console.error('inbox', rows[i][1], err.message);
      }
    }
    sheet.getRange(2, 4, status.length, 1).setValues(status);
  } finally {
    releaseLease_('inbox');
  }
}

/** Your business logic. For payments: re-fetch the payment from the provider's API before marking paid. */
function handleEvent_(event) {
  // e.g. switch (event.type) { … }
}
```

Deploy as web app (Execute as: Me, Who has access: Anyone) and give the provider `…/exec?key=<WEBHOOK_KEY>`. The URL key can leak through logs; rotate it if it does. **Kit implementation:** `templates/backend/Webhook.gs` — multiple sources, attempts and `FAILED` after a limit, `IGNORED` events, retention; `templates/integrations/WhatsApp.gs` and `Razorpay.gs` for provider handlers.

### Module 4 HTTP client with safe retries

**Problem.** Rate limits and transient errors need retries, but retrying 4xx wastes quota and retrying a POST can charge or message twice.

**Approach.** Retry only retryable statuses; honour `Retry-After`; retry non-idempotent requests only on 429 (the request was rejected, not processed).

```javascript
const HTTP_RETRYABLE = [408, 429, 500, 502, 503, 504];

function fetchJson_(url, options) {
  const o = options || {};
  const method = String(o.method || 'get').toLowerCase();
  const idempotent = o.idempotent !== undefined ? o.idempotent : ['get', 'put', 'delete', 'head'].indexOf(method) !== -1;
  const maxAttempts = o.maxAttempts || 4;
  const params = { method: method, headers: o.headers || {}, muteHttpExceptions: true };
  if (o.payload !== undefined) { params.payload = JSON.stringify(o.payload); params.contentType = 'application/json'; }
  for (let attempt = 1; ; attempt++) {
    const res = UrlFetchApp.fetch(url, params);
    const code = res.getResponseCode();
    if (code >= 200 && code < 300) return safeJsonParse_(res.getContentText(), null);
    const retry = HTTP_RETRYABLE.indexOf(code) !== -1 && (idempotent || code === 429) && attempt < maxAttempts;
    if (!retry) throw new Error('HTTP ' + code + ' from ' + url.split('?')[0] + ': ' + res.getContentText().slice(0, 300));
    const headers = res.getAllHeaders();
    const retryAfter = Number(headers['Retry-After'] || headers['retry-after'] || 0);
    const backoff = 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
    Utilities.sleep(Math.min(retryAfter > 0 ? retryAfter * 1000 : backoff, 20000));
  }
}
```

Use `UrlFetchApp.fetchAll(requests)` for independent parallel calls (it does not retry). Put tokens in headers from Script Properties; never log them. **Kit implementation:** `templates/backend/Http.gs` — network-error retries, total sleep cap, pagination helper, errors without request headers.

### Module 5 HTML Service with one server entry point

**Problem.** Every public function is callable from any page; errors vanish without a failure handler; `Date` results arrive as `null`; sidebars ignore `setWidth`.

**Approach.** One public `api(action, payload)` with a route table, roles checked on the server, client-safe results, and a promise wrapper on the client.

```javascript
const ROLES = ['none', 'viewer', 'editor', 'admin'];

const ROUTES = {
  'session.get': { role: 'none', handler: (p, user) => ({ email: user.email, role: user.role }) },
  'tasks.list': { role: 'viewer', handler: (p) => readTable_(getSpreadsheet_().getSheetByName('Tasks')).rows.slice(0, 200) }
};

/** The only server function pages call: google.script.run.api(action, payload). */
function api(action, payload) {
  const requestId = Utilities.getUuid().slice(0, 8);
  try {
    const route = Object.prototype.hasOwnProperty.call(ROUTES, action) ? ROUTES[action] : null;
    if (!route) return { ok: false, error: { code: 'NOT_FOUND', message: 'Unknown action.' }, requestId: requestId };
    const user = currentUser_();
    if (!hasRole_(user, route.role)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Not allowed.' }, requestId: requestId };
    return { ok: true, data: toClientSafe_(route.handler(payload || {}, user)), requestId: requestId };
  } catch (err) {
    console.error(requestId, action, err && err.stack);
    return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong (ref ' + requestId + ').' }, requestId: requestId };
  }
}

/** Identity from the server session; roles from a Script Property such as {"a@example.com":"admin"}. */
function currentUser_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  const roles = safeJsonParse_(getProperty_('USER_ROLES') || '{}', {});
  return { email: email, role: email && roles[email] ? roles[email] : 'none' };
}

function hasRole_(user, needed) {
  const need = ROLES.indexOf(needed);
  if (need === -1) throw new Error('Unknown role in route: ' + needed);   // fail closed on typos
  return ROLES.indexOf(user.role) >= need;
}

function doGetPage_(e) {  // call from your doGet for page requests
  const t = HtmlService.createTemplateFromFile('Index');
  t.bootJson = JSON.stringify({ page: (e && e.parameter && e.parameter.page) || 'home' });
  return t.evaluate().setTitle('My app').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(file) { return HtmlService.createHtmlOutputFromFile(file).getContent(); }

function showSidebar() {  // sidebar width is fixed by Google (about 300 px): design a single column
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('Sidebar').setTitle('My tool'));
}
```

Client side (in an included HTML file), with the template printing `bootJson` through the escaping `<?= ?>` tag into `<body data-boot="…">`:

```html
<script>
  function gasRun(action, payload) {
    return new Promise(function (resolve, reject) {
      google.script.run
        .withSuccessHandler(function (res) {
          if (res && res.ok) resolve(res.data);
          else reject((res && res.error) || { code: 'INTERNAL', message: 'Empty response (a Date in the result?)' });
        })
        .withFailureHandler(function (err) { reject({ code: 'NETWORK', message: err.message }); })
        .api(action, payload || {});
    });
  }
  // Render with textContent, disable the button while waiting, show errors:
  // button.disabled = true;
  // gasRun('tasks.list').then(renderRows).catch(e => showError(e.message)).finally(() => { button.disabled = false; });
</script>
```

Links that leave the page need `target="_top"` or `_blank` (`<base target="_top">`). Meta tags written in HTML files are ignored — use `addMetaTag`. **Kit implementation:** `templates/backend/Api.gs`, `Auth.gs` (roles from a `_Users` sheet), `WebApp.gs`, `templates/frontend/` (generated `UiKit.html` with a design system, `gasRun`, charts).

### Module 6 Messaging: WhatsApp and email

**Problem.** Phone formats vary; sends fail silently on quota; retries resend; HTML emails built from data are injectable; "accepted" is mistaken for "delivered".

```javascript
/** Sends an approved WhatsApp template. Returns the message id. 200 = accepted, not delivered. */
function sendWhatsAppTemplate_(to, templateName, languageCode, bodyParams) {
  const version = getProperty_('GRAPH_API_VERSION') || 'v25.0';  // Meta retires versions on a schedule
  const phone = normalizePhone_(to, '91', 10);                    // your country code and national length
  if (!phone) throw new Error('VALIDATION: invalid phone number');
  const components = bodyParams && bodyParams.length
    ? [{ type: 'body', parameters: bodyParams.map(v => ({ type: 'text', text: String(v) })) }] : [];
  const res = UrlFetchApp.fetch('https://graph.facebook.com/' + version + '/' + getProperty_('WABA_PHONE_ID') + '/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + getProperty_('WABA_TOKEN') },
    payload: JSON.stringify({ messaging_product: 'whatsapp', to: phone, type: 'template',
      template: { name: templateName, language: { code: languageCode }, components: components } })
  });
  // No automatic retry: a 5xx after Meta accepted the message would send it twice.
  if (res.getResponseCode() !== 200) throw new Error('UPSTREAM: WhatsApp ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
  return JSON.parse(res.getContentText()).messages[0].id;
}

/** HTML email with escaped data and a recipient-quota check. Scope: script.send_mail. */
function sendEmail_(to, subject, template, data) {
  const recipients = String(to).split(',').filter(s => s.trim()).length;
  if (MailApp.getRemainingDailyQuota() < recipients) throw new Error('RATE_LIMIT: daily email recipient quota reached');
  const html = template.replace(/\{\{(\w+)\}\}/g, (m, k) => escapeHtml_(data[k]));
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: html });
}

/** WhatsApp first, email as fallback. Reports which channel accepted the message. */
function notify_(contact, msg) {
  if (contact.phone) {
    try {
      return { channel: 'WHATSAPP', status: 'accepted', id: sendWhatsAppTemplate_(contact.phone, msg.template, msg.lang, msg.params) };
    } catch (err) {
      console.warn('WhatsApp failed, falling back to email:', err.message);
    }
  }
  if (contact.email) {
    sendEmail_(contact.email, msg.subject, msg.html, msg.data || {});
    return { channel: 'EMAIL', status: 'accepted' };
  }
  throw new Error('VALIDATION: no reachable channel');
}
```

Outside WhatsApp's 24-hour customer-service window only approved templates can be sent. Record delivery statuses from the status webhook (Module 3). **Kit implementation:** `templates/integrations/WhatsApp.gs`, `Messaging.gs`.

### Module 7 Idempotent trigger installation

**Problem.** Re-running installers duplicates triggers (20 per user per script); triggers created by a colleague are invisible to you and die with their access; invalid intervals fail.

```javascript
const TRIGGER_SPECS = [
  { fn: 'runSyncJob', everyMinutes: 5 },
  { fn: 'processInbox', everyMinutes: 5 },
  { fn: 'dailyReport', atHour: 7 }   // runs at some time within that hour, in the script time zone
];

/** Run from the account that should own the automations (ideally a shared account). Safe to re-run. */
function installTriggers() {
  TRIGGER_SPECS.forEach(s => {
    if (s.everyMinutes && [1, 5, 10, 15, 30].indexOf(s.everyMinutes) === -1) throw new Error('everyMinutes must be 1, 5, 10, 15 or 30: ' + s.fn);
  });
  const wanted = TRIGGER_SPECS.map(s => s.fn);
  ScriptApp.getProjectTriggers()                       // only the current user's triggers are returned
    .filter(t => wanted.indexOf(t.getHandlerFunction()) !== -1)
    .forEach(t => ScriptApp.deleteTrigger(t));
  TRIGGER_SPECS.forEach(s => {
    const b = ScriptApp.newTrigger(s.fn).timeBased();
    if (s.everyMinutes) b.everyMinutes(s.everyMinutes).create();
    else b.atHour(s.atHour).everyDays(1).create();
  });
}
```

Simple triggers (`onOpen`, `onEdit`) can't use services that need authorization — create an installable trigger for that. Changes made by scripts don't fire `onEdit`. **Kit implementation:** `templates/backend/Triggers.gs`.

### Module 8 Logging without bloat or leaks

**Problem.** One sheet write per log line is slow; logs collect emails, tokens and personal data; log sheets grow forever.

```javascript
const AppLog = {
  entries: [],
  SECRET_KEYS: /token|secret|password|passwd|authorization|api[-_]?key|signature|cookie/i,
  write(level, area, message, details) {
    const safe = details === undefined ? '' : JSON.stringify(details, (k, v) => (k && this.SECRET_KEYS.test(k) ? '[redacted]' : v));
    (level === 'ERROR' ? console.error : level === 'WARN' ? console.warn : console.log)(area, message, safe);
    this.entries.push([new Date(), level, area, message, safe.slice(0, 2000)]);
  },
  info(area, message, details) { this.write('INFO', area, message, details); },
  warn(area, message, details) { this.write('WARN', area, message, details); },
  error(area, message, details) { this.write('ERROR', area, message, details); },
  /** Call once per execution, e.g. in a finally block. */
  flush() {
    if (!this.entries.length) return;
    const sheet = getOrCreateSheet_('_Logs', ['time', 'level', 'area', 'message', 'details']);
    this.entries.forEach(r => sheet.appendRow(r.map(sanitizeCellValue_)));
    this.entries = [];
    const extra = sheet.getLastRow() - 1 - 5000;
    if (extra > 500) sheet.deleteRows(2, extra);   // prune in batches, keep the newest 5,000
  }
};
```

`console` output also appears in the Executions page (and Cloud Logging with a standard Cloud project). Don't log user emails unless you need them. **Kit implementation:** `templates/backend/Log.gs`.

### Module 9 Agent access with allowlists

**Problem.** A generic "call any function" or "read any sheet" endpoint gives an API key holder the whole project.

```javascript
/** Readable fields per table. Nothing else is exposed. */
const AGENT_TABLES = { Tasks: ['title', 'status', 'due'], Customers: ['name', 'status'] };

/** Call from doPost when e.parameter.source === 'agent'. body = { apiKey, method, params }. */
function handleAgent_(body) {
  const key = getProperty_('AGENT_API_KEY');
  if (!key || !safeEqual_(body && body.apiKey, key)) return { error: 'unauthorized' };
  const p = body.params || {};
  if (!Object.prototype.hasOwnProperty.call(AGENT_TABLES, p.table)) return { error: 'unknown_table' };
  if (body.method === 'records.list') {
    const fields = AGENT_TABLES[p.table];
    const limit = Math.min(Math.max(Number(p.limit) || 50, 1), 200);
    const rows = readTable_(getSpreadsheet_().getSheetByName(p.table)).rows.slice(0, limit);
    return { rows: rows.map(r => fields.reduce((o, f) => { o[f] = r[f]; return o; }, {})) };
  }
  return { error: 'unknown_method' };   // no generic function calls
}
```

Writes from agents go through the same validation as the UI. Long work: return a job id and let the agent poll. The Model Context Protocol is a JSON-RPC protocol (`initialize`, `tools/list`, `tools/call`); run an MCP server outside Apps Script that calls this endpoint. **Kit implementation:** `templates/integrations/AgentApi.gs` (role, rate limit, jobs) and `templates/integrations/mcp-bridge/server.mjs`.

---

## 4. Problem and solution tables

### 4.1 Execution limits and automation

| Problem | Root cause | Solution |
|---|---|---|
| "Exceeded maximum execution time" | 6-minute limit | Chunked job with checkpoints and a lease (Module 1); estimate runtime before building |
| Data corrupted by parallel runs | Concurrent read-modify-write | Short script lock around each write, `flush()` before release; leases for long work |
| Lock timeouts everywhere | A lock held for minutes | Keep critical sections to milliseconds; never call APIs or sleep under a lock |
| "Too many triggers" | Installer creates duplicates; 20 per user per script | Idempotent installer (Module 7); one worker trigger + a queue |
| Automation stopped after someone left | Triggers run as their creator | Install from a shared account; document owners |
| Slow script on small data | Per-cell calls | One `getValues()`; write changed cells or one owned column |
| `onEdit` can't send email | Simple triggers can't use authorized services | Installable edit trigger |
| Trigger at the wrong hour | Script time zone not set | `timeZone` in `appsscript.json`; `atHour` runs within the hour |
| Properties "Argument too large" | Values over 9 KB (store 500 KB) | Keep cursors and small settings in Properties; data in sheets or Drive |

### 4.2 HTML Service and UI

| Problem | Root cause | Solution |
|---|---|---|
| Nothing happens on click | No failure handler; server threw | Always `withFailureHandler`; the `api()` envelope returns errors as data |
| Success handler gets `null` | `Date` in the return value | Return ISO strings (`toClientSafe_`) |
| "Script function not found" | Private (`_`) name, not saved/pushed, or old deployment version | Route through `api()`; push; new version |
| Form submit reloads the sidebar | Default form submission | `event.preventDefault()` or `type="button"` |
| External CSS/JS doesn't load | HTTP URL or blocked CDN | HTTPS with pinned versions, or inline the file in a partial |
| Link opens inside the frame or not at all | IFRAME sandbox | `target="_top"` / `_blank` |
| Tiny page on phones | Meta viewport in the file is ignored | `addMetaTag('viewport', …)` |
| Stored XSS | `innerHTML` or `<?!= ?>` with data | `textContent`; `<?= ?>` for values |
| Upload fails or is slow | Payload size not documented; base64 adds a third | Cap size (a few MB), check type; Google Picker or a backend for large files |

### 4.3 Webhooks and web apps

| Problem | Root cause | Solution |
|---|---|---|
| Meta verification fails | No `hub.challenge` echo | `doGet` compares `hub.verify_token` and returns the challenge as text |
| Provider retries or reports failures | Slow start-up; redirect handling; no status codes | Acknowledge fast, buffer, process on a timer; test each provider |
| Duplicate processing | Retries and replays | Cache fast path + durable de-duplication in the inbox |
| Can't verify signature header | `doPost` has no headers | URL key + re-fetch from the provider API, or a relay that verifies |
| Changes not live at `/exec` | Deployment still on an old version | Manage deployments → Edit → New version (same URL) |
| Browser `fetch` fails with CORS | No preflight support | `text/plain` POST from the site (community pattern; test it) or a proxy; `no-cors` makes the response unreadable |
| Multi-account browser redirects to `/u/1/` with "Sorry, unable to open the file at present" | Google routes multi-account requests through Drive container ACL check against Account 0 | 1) Set Sheet & folder to `ANYONE_WITH_LINK (VIEW)`; 2) Append `?authuser=0` to URL; 3) Provide in-sheet panel via `showModalDialog`; 4) Side-effect-free `doGet` |

### 4.4 External APIs and data formats

| Problem | Root cause | Solution |
|---|---|---|
| 429 Too Many Requests | Provider rate limit | Back-off with `Retry-After` (Module 4); spread work across runs |
| Duplicate charge or message | Retried POST after a 5xx | Retry POSTs only on 429; idempotency keys |
| WhatsApp "invalid parameter" for numbers | Trunk zero, `+`, spaces | `normalizePhone_` (section 5) |
| Ids shown as `1.23E+15` | Numeric cell for long ids | Plain-text format (`@`) before writing, or store as text |
| Razorpay charges 1/100 of the amount | Amounts are in paise | `Math.round(rupees * 100)` |
| Daily URL Fetch quota hit | Full syncs, polling | Incremental cursors, caching, `fetchAll` |

### 4.5 AI agents

| Problem | Root cause | Solution |
|---|---|---|
| Agent can do anything with the key | Generic function or table access | Allowlisted methods, tables and fields (Module 9) |
| Agent times out on long work | Work exceeds the client's wait | Return a job id; poll for status |
| Invalid data from agents | No server validation | Same schema validation as the UI |
| Model output written blindly | Treating output as trusted | Structured output with a schema; validate before writing |

### 4.6 Security and identity

| Problem | Root cause | Solution |
|---|---|---|
| Users see others' data | Filtering in the browser | Server-side role and row filters from `Session` |
| Blank user email | Deployment type (execute as me, outside the domain) | "Execute as user accessing" + Google sign-in, or tokens you issue |
| Secrets in code or logs | Convenience | Script Properties; log redaction |
| Formula injection | Strings starting with `= + - @` | `sanitizeCellValue_` |
| Over-broad permissions prompt | Inferred scopes | Explicit narrow `oauthScopes`; check optional scopes with `ScriptApp.requireScopes` |

---

## 5. Utility suite

Self-contained helpers used by the modules above. The kit's `templates/backend/Utils.gs` has the same functions with configuration defaults.

```javascript
/** Spreadsheet from the SPREADSHEET_ID property, or the bound spreadsheet. */
function getSpreadsheet_() {
  const id = getProperty_('SPREADSHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function getProperty_(name) {
  return PropertiesService.getScriptProperties().getProperty(name);
}

/** Returns a sheet, creating it with a bold frozen header row when missing. */
function getOrCreateSheet_(name, headers) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

/** JSON response for doGet/doPost (status is always 200; put errors in the body). */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Makes a value safe for google.script.run: Dates → ISO strings, unsupported values → null. */
function toClientSafe_(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.toISOString();
  const t = typeof value;
  if (t === 'string' || t === 'boolean') return value;
  if (t === 'number') return isFinite(value) ? value : null;
  if (t === 'function' || t === 'symbol' || t === 'bigint') return null;
  if (Array.isArray(value)) return value.map(toClientSafe_);
  const out = {};
  Object.keys(value).forEach(function (k) { out[k] = toClientSafe_(value[k]); });
  return out;
}

/**
 * E.164 digits without '+', e.g. "919876543210"; '' when impossible.
 * Order matters: trust '+'/'00', strip trunk zeros, THEN add the country code.
 */
function normalizePhone_(raw, countryCode, nationalLength) {
  if (raw === null || raw === undefined) return '';
  const cc = String(countryCode || '').replace(/\D/g, '');
  const text = String(raw).trim();
  let digits = text.replace(/\D/g, '');
  if (!digits) return '';
  if (text.charAt(0) === '+') {
    // already international
  } else if (digits.indexOf('00') === 0) {
    digits = digits.slice(2);                 // international dialing prefix
  } else {
    digits = digits.replace(/^0+/, '');       // national trunk prefix
    if (cc && digits.length === nationalLength) digits = cc + digits;
  }
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

/** Stores text that starts with = + - @ as plain text (leading apostrophe is not displayed). */
function sanitizeCellValue_(value) {
  if (typeof value !== 'string') return value;
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function escapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function safeJsonParse_(text, fallback) {
  try { return JSON.parse(text); } catch (e) { return fallback === undefined ? null : fallback; }
}

/** Compares secrets without returning early on the first difference. */
function safeEqual_(a, b) {
  const x = String(a === null || a === undefined ? '' : a);
  const y = String(b === null || b === undefined ? '' : b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

/** Signed bytes from Utilities.computeDigest → lowercase hex. */
function bytesToHex_(bytes) {
  return bytes.map(function (b) { return ((b & 0xff) + 0x100).toString(16).slice(1); }).join('');
}

/** "2026-10-17" or "2026-10-17T09:30" from an HTML input → Date in the script time zone. */
function parseDateInput_(text) {
  const s = String(text || '').trim();
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? "yyyy-MM-dd'T'HH:mm" : /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'yyyy-MM-dd' : null;
  if (!pattern) return null;
  const d = Utilities.parseDate(s, Session.getScriptTimeZone(), pattern);
  return isNaN(d.getTime()) ? null : d;
}

/** Lease: "one runner at a time" without holding the script lock for minutes. */
function acquireLease_(name, ttlMs) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return false;
  try {
    const props = PropertiesService.getScriptProperties();
    if (Number(props.getProperty('LEASE_' + name) || 0) > Date.now()) return false;
    props.setProperty('LEASE_' + name, String(Date.now() + ttlMs));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function releaseLease_(name) {
  PropertiesService.getScriptProperties().deleteProperty('LEASE_' + name);
}
```

---

## 6. Production checklist

**Manifest and runtime**
- [ ] `"runtimeVersion": "V8"`; `timeZone` set to the business time zone.
- [ ] `oauthScopes` explicit and narrow (`spreadsheets.currentonly`, `drive.file`, `script.send_mail`, `script.external_request` …).
- [ ] Web app `executeAs` / `access` match the identity model.

**Code structure**
- [ ] No top-level code that reads another file's globals; registries resolved at call time.
- [ ] Private helpers end with `_`; one public `api()` for pages.
- [ ] No `getValue`/`setValue` in loops; no whole-range rewrites of partly changed data.

**Data and concurrency**
- [ ] Writes under a short lock with `flush()` before release; leases for long work.
- [ ] Rows located by key at write time; ids and phones stored as text.
- [ ] Untrusted text sanitized for formulas; inputs validated on the server.

**UI**
- [ ] Every `google.script.run` has a failure handler; buttons disabled while busy.
- [ ] Data rendered with `textContent`; `<?!= ?>` only for your own partials.
- [ ] No `Date` objects returned to the client.
- [ ] Loading, empty, error and success states; works at 300 px (sidebar) and 390 px (phone).

**Automation and integrations**
- [ ] Jobs chunked and checkpointed; side effects idempotent.
- [ ] Triggers installed idempotently from a shared owner account.
- [ ] Webhooks: URL key (fail closed), always buffered, de-duplicated, money events re-fetched.
- [ ] HTTP retries only for retryable statuses; POSTs not blindly retried.
- [ ] Phone numbers normalized in the right order; WhatsApp API version configurable.
- [ ] Email recipient quota checked; email HTML escaped.

**Security and operations**
- [ ] Secrets only in Script Properties; nothing sensitive in logs.
- [ ] Authorization from the server-side identity; row-level rules on the server.
- [ ] Logs capped and pruned; errors logged and rethrown in triggers.
- [ ] Tests for the logic you changed; smoke test after deploy.
- [ ] Releases = new version on the existing deployment; rollback = previous version; README lists Script Properties, triggers and owners, deployment id.

---

## 7. Going further

With the full kit (this file's folder). Remember: the templates replace the modules above; don't keep both in one project.

| Need | Where |
|---|---|
| Choose a UI visually | `previews/index.html` |
| Tested modules | `templates/backend`, `templates/data`, `templates/integrations`, `templates/frontend` |
| Step-by-step tasks | `recipes/` (28 recipes) |
| Claude Code skills | `SKILL.md` and `skills/` |
| Why each change from version 1 | `research/audit-original.md` |
| Limits and when to use another platform | `research/limitations.md` |
| Sources and verification status | `research/sources.md` |
