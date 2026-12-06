/* localindex runtime — runs the product's real server code (src/Code.gs) inside this page,
 * on the product's own in-memory fakes of the Google services (tests/lib/gas-mocks.mjs),
 * and answers google.script.run from it. Prefills sample data (the app's seedSampleData),
 * signs you in as admin, and keeps your changes in this browser (localStorage).
 *
 * Inlined into <product>/localindex.html by tools/build-localindex.mjs. This is a local
 * preview harness, NOT part of the production app: real email, WhatsApp, payments, PDF
 * rendering, triggers, Google sign-in and quotas are not simulated (see the panel). */
(function () {
  'use strict';
  var C = window.__LOCALINDEX_CONFIG__;
  var STORE = 'localindex:' + C.project + ':data:v1';
  var ROLE_KEY = 'localindex:' + C.project + ':role';
  var PANEL_KEY = 'localindex:' + C.project + ':panel';
  var USERS = { admin: 'admin@example.com', editor: 'editor@example.com', viewer: 'viewer@example.com' };
  var ADMIN_CTX = { email: USERS.admin, role: 'admin' };
  var query = parseQuery(location.search);
  var latency = query.latency !== undefined && isFinite(Number(query.latency)) ? Math.max(0, Number(query.latency)) : C.latencyMs;
  var role = storageGet(ROLE_KEY) || 'admin';
  if (!Object.prototype.hasOwnProperty.call(USERS, role)) role = 'admin';
  var activeEmail = USERS.admin;        // migrations and seeding always run as admin

  var outbox = [];                      // emails the app tried to send (captured, never sent)
  var blocked = [];                     // outgoing HTTP calls (refused)
  var logLines = [];                    // server console output
  var notices = [];                     // runtime warnings shown in the panel
  var stats = { calls: 0, failures: 0, apiErrors: 0 };
  var storageOk = true;
  var denied = false;
  var internals = {};
  var lastTemplate = null;
  var panel = null;                     // { refresh(), toast(msg) } once mounted
  var pendingToasts = [];

  // ------------------------------------------------------------- fake services
  var env = window.__LOCALINDEX_FAKES__.createGasEnvironment({
    timeZone: C.timeZone,
    activeUser: function () { return activeEmail; },
    // The preview's admin plays the owner who deployed the app ("execute as me"), so owner-only
    // set-up functions run for it and not for the editor/viewer roles. Fakes that predate this
    // option ignore it.
    effectiveUser: function () { return USERS.admin; }
  });
  var st = env.state;
  var g = env.globals;
  st.webAppUrl = location.href.split('#')[0].split('?')[0];

  function logLine(level, args) {
    var text = Array.prototype.map.call(args, function (a) {
      if (typeof a === 'string') return a;
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }).join(' ');
    logLines.push({ at: new Date().toISOString(), level: level, text: text.slice(0, 2000) });
    if (logLines.length > 300) logLines.shift();
    if (level === 'warn' || level === 'error') console[level]('[server]', text);
  }
  g.console = {
    log: function () { logLine('log', arguments); }, info: function () { logLine('info', arguments); },
    warn: function () { logLine('warn', arguments); }, error: function () { logLine('error', arguments); }
  };
  g.Logger = { log: function () { logLine('log', arguments); } };

  var fakeSend = g.MailApp.sendEmail;
  g.MailApp.sendEmail = function () {
    fakeSend.apply(null, arguments);    // the fake keeps Apps Script's daily-quota behaviour
    var m = st.mail[st.mail.length - 1] || {};
    var item = {
      at: new Date().toISOString(), to: String(m.to || ''), cc: String(m.cc || ''), bcc: String(m.bcc || ''),
      subject: String(m.subject || ''), name: String(m.name || ''), replyTo: String(m.replyTo || ''),
      htmlBody: String(m.htmlBody || ''), body: String(m.body || ''),
      attachments: (m.attachments || []).map(attachmentOut)
    };
    outbox.unshift(item);
    if (outbox.length > 50) outbox.pop();
    toast('Email captured, not sent: "' + item.subject + '" to ' + item.to);
  };

  st.fetchResponder = function (url, params) {
    var item = { at: new Date().toISOString(), method: String((params && params.method) || 'get').toUpperCase(), url: String(url) };
    blocked.unshift(item);
    if (blocked.length > 50) blocked.pop();
    toast('Blocked outgoing call: ' + item.method + ' ' + hostOf(item.url));
    var msg = 'Local preview: the call to ' + hostOf(item.url) + ' was blocked. In production this request goes to the external service.';
    return internals.AppError ? new internals.AppError('UPSTREAM', msg) : new Error(msg);
  };

  var fakeNewBlob = g.Utilities.newBlob;
  g.Utilities.newBlob = function newBlob(data, type, name) {
    var b = fakeNewBlob(data, type, name);
    b.getAs = function (target) {
      var nm = b.name || name;
      if (target === 'application/pdf') {
        var pdf = g.Utilities.newBlob(placeholderPdf(nm || 'document', typeof data === 'string' ? data : ''), 'application/pdf', nm);
        pdf.convertedFrom = type;
        toast('Placeholder PDF made (Google renders the real PDF in production)');
        return pdf;
      }
      return g.Utilities.newBlob(data, target, nm);
    };
    return b;
  };

  function htmlOutput(content) {
    var o = {
      content: content || '', title: '',
      getContent: function () { return o.content; }, setContent: function (c) { o.content = String(c); return o; },
      append: function (c) { o.content += String(c); return o; },
      setTitle: function (t) { o.title = String(t); return o; }, getTitle: function () { return o.title; },
      addMetaTag: function () { return o; }, setXFrameOptionsMode: function () { return o; }, setFaviconUrl: function () { return o; },
      setSandboxMode: function () { return o; }, setWidth: function () { return o; }, setHeight: function () { return o; }
    };
    return o;
  }
  g.HtmlService = {
    createTemplateFromFile: function (name) {
      if (name !== 'Index') throw new Error('No HTML file named ' + name + ' was found.');
      var t = { evaluate: function () { lastTemplate = t; return htmlOutput(''); } };
      return t;
    },
    createHtmlOutputFromFile: function (name) { throw new Error('No HTML file named ' + name + ' was found.'); },
    createHtmlOutput: function (html) { return htmlOutput(html); },
    XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' },
    SandboxMode: { IFRAME: 'IFRAME', NATIVE: 'NATIVE', EMULATED: 'EMULATED' }
  };

  // ------------------------------------------------------------- server code
  var server;
  try {
    server = window.__LOCALINDEX_SERVER__.apply(null, C.serverParams.map(function (n) { return g[n]; }));
    internals = server.internals || {};
  } catch (e) {
    return fatal('src/Code.gs failed to load in the local preview: ' + (e && e.message), e);
  }

  var saved = null;
  try { saved = JSON.parse(storageGet(STORE) || 'null'); } catch (e) { saved = null; }
  if (saved) {
    try { restore(saved); } catch (e) {
      storageRemove(STORE);
      return fatal('Saved preview data could not be restored (' + (e && e.message) + '). Reload the page to start again with fresh sample data.', e);
    }
  }
  try {
    server.fns.setupDatabase();         // creates missing sheets/columns: the same upgrade path production runs
    if (!saved) {
      seedPreviewUsers();
      if (typeof server.fns.seedSampleData === 'function') server.fns.seedSampleData();
    }
  } catch (e) {
    return fatal('Preparing the preview data failed: ' + (e && e.message), e);
  }
  persist();

  activeEmail = USERS[role];
  if (internals.Auth && typeof internals.Auth.invalidate === 'function') internals.Auth.invalidate();

  // The page's boot data (user, role, branding, navigation) comes from the real doGet.
  var page = null;
  try {
    lastTemplate = null;
    page = server.fns.doGet({ parameter: query, parameters: arraysOf(query), queryString: location.search.replace(/^\?/, ''), contextPath: '', contentLength: -1 });
  } catch (e) {
    return fatal('doGet failed in the local preview: ' + (e && e.message), e);
  }
  if (lastTemplate) {
    document.body.setAttribute('data-boot', String(lastTemplate.bootJson || '{}'));
    if (page && page.title) document.title = page.title;
  } else {
    denied = true;                      // doGet answered with its own page (e.g. "no access" for this role)
    document.addEventListener('DOMContentLoaded', function () { showServerPage(page ? page.getContent() : ''); });
  }

  // ------------------------------------------------------------- google.script
  function noop() {}
  window.google = window.google || {};
  window.google.script = {
    run: makeRunner({}),
    host: {
      close: function () { toast('google.script.host.close(): the dialog would close in production'); },
      setHeight: noop, setWidth: noop, editor: { focus: noop }, origin: location.origin
    },
    url: {
      getLocation: function (cb) {
        setTimeout(function () { cb({ hash: location.hash.replace(/^#/, ''), parameter: query, parameters: arraysOf(query) }); }, 0);
      }
    },
    history: {
      push: function (state, params, hash) { if (hash !== undefined && hash !== null) location.hash = String(hash); },
      replace: function (state, params, hash) { if (hash !== undefined && hash !== null) history.replaceState(null, '', '#' + hash); },
      setChangeHandler: function (fn) {
        window.addEventListener('hashchange', function () {
          fn({ state: null, location: { hash: location.hash.replace(/^#/, ''), parameter: query, parameters: arraysOf(query) } });
        });
      }
    }
  };

  function makeRunner(h) {
    return new Proxy({}, {
      get: function (target, prop) {
        if (prop === 'withSuccessHandler') return function (fn) { return makeRunner(assign(h, { success: fn })); };
        if (prop === 'withFailureHandler') return function (fn) { return makeRunner(assign(h, { failure: fn })); };
        if (prop === 'withUserObject') return function (o) { return makeRunner(assign(h, { user: o })); };
        if (typeof prop !== 'string') return undefined;
        return function () {
          var raw = Array.prototype.slice.call(arguments);
          var args;
          if (prohibitedArg(raw, 0)) args = false;   // false = a prohibited value (see prohibitedArg)
          else { try { args = clone(raw); } catch (e) { args = null; } }
          setTimeout(function () { invoke(prop, args, h); }, latency);   // async, like the real round trip
        };
      }
    });
  }

  function invoke(name, args, h) {
    stats.calls++;
    var fn = server.fns[name];
    var result, error = null;
    if (denied) error = new Error('You do not have access to this page.');
    else if (typeof fn !== 'function') error = new Error('Script function not found: ' + name);
    else if (args === null) error = new Error('Invalid argument: the call could not be serialised.');
    else if (args === false) error = new Error('Invalid argument: google.script.run rejects a Date, function or DOM value, also inside objects and arrays (it fails the same way in production). Send dates as text, e.g. "2026-11-07".');
    else {
      try { result = fn.apply(null, args); } catch (e) { error = e; }
    }
    persist();
    var out;
    if (!error) {
      try { out = result === undefined ? undefined : clone(result); }
      catch (e) { error = new Error('The server returned a value that cannot be sent to the page.'); }
    }
    if (error) {
      stats.failures++;
      var err = new Error(error && error.message ? error.message : String(error));
      if (h.failure) h.failure(err, h.user);
      else console.error('[google.script.run] ' + name + ' failed: ' + err.message);
    } else {
      if (result && result.ok === false) stats.apiErrors++;
      if (h.success) h.success(out, h.user);
    }
    refreshPanel();
  }

  // ------------------------------------------------------------- persistence
  function seedPreviewUsers() {
    ['editor', 'viewer'].forEach(function (r) {
      try { internals.Db.create('Users', { email: USERS[r], role: r, active: true, name: 'Preview ' + r }, ADMIN_CTX); }
      catch (e) { notices.push('Could not add the ' + r + ' preview user: ' + (e && e.message)); }
    });
  }

  function valOut(v) { return v instanceof Date ? { d: isNaN(v.getTime()) ? null : v.toISOString() } : v; }
  function valIn(v) { return v && typeof v === 'object' && 'd' in v ? (v.d === null ? new Date(NaN) : new Date(v.d)) : v; }
  function cellOut(c) { return c.f ? { f: c.f, v: valOut(c.v) } : valOut(c.v); }
  function cellIn(x) {
    if (x && typeof x === 'object' && 'f' in x) return { v: valIn(x.v), f: x.f };
    return { v: valIn(x), f: '' };
  }
  function encode(v) {
    if (v instanceof Date) return { $d: isNaN(v.getTime()) ? null : v.toISOString() };
    if (v instanceof Map) return { $m: Array.from(v.entries()).map(function (e) { return [e[0], encode(e[1])]; }) };
    if (v instanceof Uint8Array) return { $u: Array.from(v) };
    if (Array.isArray(v)) return v.map(encode);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).forEach(function (k) { if (typeof v[k] !== 'function') o[k] = encode(v[k]); });
      return o;
    }
    return typeof v === 'function' ? undefined : v;
  }
  function decode(v) {
    if (Array.isArray(v)) return v.map(decode);
    if (v && typeof v === 'object') {
      if ('$d' in v) return v.$d === null ? new Date(NaN) : new Date(v.$d);
      if ('$m' in v) return new Map(v.$m.map(function (e) { return [e[0], decode(e[1])]; }));
      if ('$u' in v) return Uint8Array.from(v.$u);
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = decode(v[k]); });
      return o;
    }
    return v;
  }
  function snapshot() {
    var logSheet = (internals.APP && internals.APP.LOG_SHEET) || '_Logs';
    var sheets = [];
    st.spreadsheet.sheets.forEach(function (sheet, name) {
      var rows = sheet.rows;
      if (name === logSheet && rows.length > 501) rows = [rows[0]].concat(rows.slice(-500)); // keep the newest 500 log rows
      sheets.push([name, rows.map(function (row) { return row.map(cellOut); })]);
    });
    return {
      v: 1, sheets: sheets, props: Array.from(st.scriptProps.entries()),
      calendar: encode(st.calendarEvents), driveFiles: encode(st.driveFiles), driveFolders: encode(st.driveFolders),
      outbox: outbox, blocked: blocked
    };
  }
  function restore(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.sheets)) throw new Error('unknown format');
    s.sheets.forEach(function (pair) {
      var sheet = st.spreadsheet.insertSheet(pair[0]);
      sheet.rows = pair[1].map(function (row) { return row.map(cellIn); });
    });
    (s.props || []).forEach(function (kv) { st.scriptProps.set(kv[0], kv[1]); });
    if (s.calendar) st.calendarEvents = decode(s.calendar);
    if (s.driveFiles) st.driveFiles = decode(s.driveFiles);
    if (s.driveFolders) st.driveFolders = decode(s.driveFolders);
    outbox = s.outbox || [];
    blocked = s.blocked || [];
  }
  function persist() {
    try {
      localStorage.setItem(STORE, JSON.stringify(snapshot()));
      storageOk = true;
    } catch (e) {
      if (storageOk) notices.push('Could not save preview data in this browser (' + (e && e.name) + '): changes will be lost on reload.');
      storageOk = false;
    }
  }

  // ------------------------------------------------------------- helpers
  function storageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function storageRemove(k) { try { localStorage.removeItem(k); } catch (e) { /* storage disabled */ } }
  function assign(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = b[k]; }); return o; }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  // google.script.run: "Requests fail if you attempt to pass a Date, Function, DOM element besides a
  // form, or other prohibited type, including prohibited types inside objects or arrays"
  // (developers.google.com/apps-script/guides/html/communication). JSON cloning would silently turn
  // a Date into text and hide that, so the preview refuses such calls like production does.
  function prohibitedArg(v, depth) {
    if (v === null || v === undefined) return false;
    if (v instanceof Date || typeof v === 'function') return true;
    if (typeof Node !== 'undefined' && v instanceof Node) return !(depth === 1 && v.nodeName === 'FORM');
    if (typeof v !== 'object' || depth > 20) return false;
    return Object.keys(v).some(function (k) { return prohibitedArg(v[k], depth + 1); });
  }
  function hostOf(url) { try { return new URL(url).host || url; } catch (e) { return String(url).slice(0, 80); } }
  function parseQuery(search) {
    var out = {};
    String(search || '').replace(/^\?/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf('=');
      var k = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, ' '));
      out[k] = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
    });
    return out;
  }
  function arraysOf(q) { var o = {}; Object.keys(q).forEach(function (k) { o[k] = [q[k]]; }); return o; }
  function attachmentOut(blob) {
    var name = (blob && typeof blob.getName === 'function' ? blob.getName() : blob && blob.name) || 'attachment';
    var type = (blob && typeof blob.getContentType === 'function' ? blob.getContentType() : blob && blob.type) || 'application/octet-stream';
    var out = { name: String(name), type: String(type) };
    try {
      var bytes = blob.getBytes();
      out.size = bytes.length;
      if (bytes.length <= 150000) out.base64 = LocalShims.Buffer.from(bytes).toString('base64');
    } catch (e) { /* not readable */ }
    return out;
  }

  /** A one-page PDF that stands in for Apps Script's HTML→PDF conversion (plain text of the document). */
  function placeholderPdf(name, html) {
    var lines = [
      'LOCAL PREVIEW - placeholder PDF for ' + name, '',
      'In production, Apps Script converts the document to a real PDF on Google\'s servers.',
      'This file only stands in for it, so the download and email flows can be tried locally.', '',
      '--- document text ---', ''
    ].concat(textLines(html).slice(0, 40));
    return buildPdf(lines);
  }
  function textLines(html) {
    if (!html) return [];
    var doc = new DOMParser().parseFromString(String(html), 'text/html');   // inert: nothing runs
    Array.prototype.forEach.call(doc.querySelectorAll('style,script,title'), function (n) { n.parentNode.removeChild(n); });
    Array.prototype.forEach.call(doc.querySelectorAll('br'), function (n) { n.parentNode.replaceChild(doc.createTextNode('\n'), n); });
    Array.prototype.forEach.call(doc.querySelectorAll('tr,p,div,h1,h2,h3,h4,li,table'), function (n) { n.appendChild(doc.createTextNode('\n')); });
    Array.prototype.forEach.call(doc.querySelectorAll('td,th'), function (n) { n.appendChild(doc.createTextNode('   ')); });
    var out = [];
    String((doc.body && doc.body.textContent) || '').split('\n').forEach(function (l) {
      var s = l.replace(/\s+/g, ' ').trim();
      while (s.length > 95) { out.push(s.slice(0, 95)); s = s.slice(95); }
      if (s) out.push(s);
    });
    return out;
  }
  function buildPdf(lines) {
    var ascii = function (s) {
      return String(s).replace(/₹/g, 'Rs.').replace(/€/g, 'EUR ').replace(/£/g, 'GBP ').replace(/[–—]/g, '-')
        .replace(/[‘’]/g, '\'').replace(/[“”]/g, '"').replace(/[^\x20-\x7e]/g, '?').replace(/([()\\])/g, '\\$1');
    };
    var text = ['BT', '/F1 10 Tf', '13 TL', '50 800 Td'];
    lines.forEach(function (l, i) { text.push((i ? 'T* ' : '') + '(' + ascii(l) + ') Tj'); });
    text.push('ET');
    var stream = text.join('\n');
    var objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'
    ];
    var pdf = '%PDF-1.4\n';
    var offsets = [];
    objs.forEach(function (o, i) { offsets.push(pdf.length); pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' +
      offsets.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') +
      'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return pdf;
  }

  function fatal(message, err) {
    if (err) console.error('[localindex]', err);
    window.__localindex = { ready: false, error: message };
    var show = function () {
      var box = document.createElement('div');
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;inset:16px auto auto 16px;max-width:640px;z-index:2147483647;background:#7f1d1d;color:#fff;' +
        'padding:14px 18px;border-radius:8px;font:13px/1.5 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)';
      box.textContent = 'Local preview error: ' + message;
      document.body.appendChild(box);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
  }

  function showServerPage(html) {
    Array.prototype.slice.call(document.body.children).forEach(function (n) { if (n.tagName !== 'LOCALINDEX-PANEL') n.style.display = 'none'; });
    var frame = document.createElement('iframe');
    frame.setAttribute('sandbox', '');
    frame.setAttribute('title', 'Server response');
    frame.style.cssText = 'border:0;width:100%;height:60vh;background:#fff';
    frame.srcdoc = html;
    document.body.appendChild(frame);
  }

  // ------------------------------------------------------------- panel
  function toast(msg) {
    if (panel) panel.toast(msg); else pendingToasts.push(msg);
  }
  function refreshPanel() { if (panel) panel.refresh(); }

  function setRole(r) {
    if (!Object.prototype.hasOwnProperty.call(USERS, r)) return;
    storageSet(ROLE_KEY, r);
    location.reload();
  }
  function reset() {
    storageRemove(STORE);
    location.reload();
  }

  function mountPanel() {
    var host = document.createElement('localindex-panel');
    host.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483646';
    var root = host.attachShadow({ mode: 'open' });
    var css = document.createElement('style');
    css.textContent =
      ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '.pill{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid #b45309;background:#fef3c7;color:#78350f;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15)}' +
      '.dot{width:8px;height:8px;border-radius:50%;background:#d97706}' +
      '.card{width:360px;max-height:70vh;overflow:auto;background:#fff;color:#1f2937;border:1px solid #e5e7eb;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.2);font-size:12px;margin-bottom:8px}' +
      '.hd{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#fffbeb;border-bottom:1px solid #fde68a;font-weight:700;color:#78350f}' +
      '.bd{padding:10px 12px;display:flex;flex-direction:column;gap:10px}.muted{color:#6b7280}' +
      '.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}' +
      'button{font:inherit;font-size:12px;padding:4px 10px;border-radius:6px;border:1px solid #d1d5db;background:#fff;cursor:pointer;color:#111827}' +
      'button:hover{background:#f3f4f6}button.on{background:#1f2937;color:#fff;border-color:#1f2937}button.x{border:0;background:transparent;font-size:16px;line-height:1}' +
      'details{border:1px solid #e5e7eb;border-radius:6px}summary{cursor:pointer;padding:6px 8px;font-weight:600}' +
      '.list{max-height:180px;overflow:auto;border-top:1px solid #f3f4f6}' +
      '.item{padding:6px 8px;border-bottom:1px solid #f3f4f6;word-break:break-word}.item:last-child{border-bottom:0}' +
      '.item.click{cursor:pointer}.item.click:hover{background:#f9fafb}' +
      '.lvl-warn{color:#b45309}.lvl-error{color:#b91c1c}.note{background:#fef2f2;color:#991b1b;padding:6px 8px;border-radius:6px}' +
      '.toasts{position:fixed;top:12px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;width:max-content;max-width:min(560px,90vw)}' +
      '.toast{background:#1f2937;color:#fff;padding:8px 12px;border-radius:6px;font-size:12px;box-shadow:0 4px 12px rgba(0,0,0,.25)}' +
      '.modal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '.mbox{background:#fff;border-radius:10px;width:min(760px,100%);max-height:90vh;display:flex;flex-direction:column;overflow:hidden}' +
      '.mbox .hd{background:#f9fafb;color:#111827;border-color:#e5e7eb}.mbox iframe{border:0;width:100%;height:55vh}' +
      '.meta{padding:8px 12px;border-bottom:1px solid #e5e7eb;display:flex;flex-direction:column;gap:2px}a{color:#1d4ed8}';
    root.appendChild(css);

    function el(tag, attrs) {
      var n = document.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) {
        if (k === 'text') n.textContent = attrs[k];
        else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
        else n.setAttribute(k, attrs[k]);
      });
      for (var i = 2; i < arguments.length; i++) {
        var c = arguments[i];
        if (c === null || c === undefined) continue;
        (Array.isArray(c) ? c : [c]).forEach(function (x) { if (x !== null && x !== undefined) n.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      }
      return n;
    }
    function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(); }

    var toasts = el('div', { class: 'toasts' });
    var wrap = el('div');
    root.appendChild(toasts);
    root.appendChild(wrap);
    var open = storageGet(PANEL_KEY) === 'open';
    var expanded = { outbox: false, blocked: false, logs: false };   // survives re-renders
    function section(key, title, list) {
      var d = el('details', expanded[key] ? { open: '' } : null, el('summary', { text: title }), list);
      d.addEventListener('toggle', function () { expanded[key] = d.open; });
      return d;
    }

    function openEmail(m) {
      var frame = el('iframe', { sandbox: '', title: 'Email body' });
      frame.srcdoc = m.htmlBody || ('<pre>' + (m.body || '').replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</pre>');
      var atts = (m.attachments || []).map(function (a) {
        if (!a.base64) return el('span', { text: a.name + ' (' + (a.size || '?') + ' bytes)' });
        return el('a', { href: '#', text: a.name, on: { click: function (e) {
          e.preventDefault();
          var bin = atob(a.base64);
          var u8 = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          var url = URL.createObjectURL(new Blob([u8], { type: a.type }));
          var link = el('a', { href: url, download: a.name });
          root.appendChild(link); link.click(); link.parentNode.removeChild(link);
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        } } });
      });
      var modal = el('div', { class: 'modal', on: { click: function (e) { if (e.target === modal) modal.parentNode.removeChild(modal); } } },
        el('div', { class: 'mbox' },
          el('div', { class: 'hd' }, el('span', { text: m.subject || '(no subject)' }), el('button', { class: 'x', title: 'Close', text: '×', on: { click: function () { modal.parentNode.removeChild(modal); } } })),
          el('div', { class: 'meta' },
            el('div', { text: 'To: ' + m.to + (m.cc ? '  ·  Cc: ' + m.cc : '') + (m.bcc ? '  ·  Bcc: ' + m.bcc : '') }),
            el('div', { class: 'muted', text: 'From name: ' + (m.name || '—') + (m.replyTo ? '  ·  Reply-to: ' + m.replyTo : '') + '  ·  ' + when(m.at) }),
            atts.length ? el('div', null, 'Attachments: ', atts.reduce(function (acc, a, i) { if (i) acc.push(', '); acc.push(a); return acc; }, [])) : null,
            el('div', { class: 'note', text: 'Captured by the local preview. Not sent.' })),
          frame));
      root.appendChild(modal);
    }

    function render() {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
      var pill = el('button', { class: 'pill', title: 'Local preview controls', on: { click: function () { open = !open; storageSet(PANEL_KEY, open ? 'open' : ''); render(); } } },
        el('span', { class: 'dot' }), 'LOCAL PREVIEW · ' + role);
      if (!open) { wrap.appendChild(pill); return; }
      var roles = el('div', { class: 'row' }, 'View as:', Object.keys(USERS).map(function (r) {
        return el('button', { class: r === role ? 'on' : '', 'data-role': r, title: USERS[r], on: { click: function () { if (r !== role) setRole(r); } } }, r);
      }));
      var mails = el('div', { class: 'list' }, outbox.length ? outbox.map(function (m) {
        return el('div', { class: 'item click', title: 'Open', on: { click: function () { openEmail(m); } } },
          el('div', { text: m.subject || '(no subject)' }), el('div', { class: 'muted', text: 'to ' + m.to + ' · ' + when(m.at) + (m.attachments && m.attachments.length ? ' · 📎 ' + m.attachments.length : '') }));
      }) : el('div', { class: 'item muted', text: 'Nothing yet. Emails the app sends land here instead of going out.' }));
      var calls = el('div', { class: 'list' }, blocked.length ? blocked.map(function (b) {
        return el('div', { class: 'item' }, el('div', { text: b.method + ' ' + b.url }), el('div', { class: 'muted', text: when(b.at) }));
      }) : el('div', { class: 'item muted', text: 'None. Calls to WhatsApp, Razorpay and other services are blocked and listed here.' }));
      var logs = el('div', { class: 'list' }, logLines.length ? logLines.slice(-60).reverse().map(function (l) {
        return el('div', { class: 'item lvl-' + l.level, text: l.level.toUpperCase() + ' ' + l.text });
      }) : el('div', { class: 'item muted', text: 'No server log lines in this page load.' }));
      wrap.appendChild(el('div', { class: 'card' },
        el('div', { class: 'hd' }, el('span', { text: 'Local preview: ' + C.appName }), el('button', { class: 'x', title: 'Collapse', text: '×', on: { click: function () { open = false; storageSet(PANEL_KEY, ''); render(); } } })),
        el('div', { class: 'bd' },
          el('div', { class: 'muted', text: 'Your production code (src/Code.gs + src/Index.html) running in this browser on fake Google services, with sample data. Changes are saved in this browser only.' }),
          notices.map(function (n) { return el('div', { class: 'note', text: n }); }),
          el('div', { text: 'Signed in as ' + USERS[role] + ' (' + role + ')' }),
          roles,
          el('div', { class: 'row' },
            el('button', { title: 'Delete the data in this browser and load fresh sample data', on: { click: function () {
              if (confirm('Delete all preview data in this browser and start again with fresh sample data?')) reset();
            } } }, 'Reset sample data')),
          section('outbox', 'Outbox (' + outbox.length + ')', mails),
          section('blocked', 'Blocked network calls (' + blocked.length + ')', calls),
          section('logs', 'Server log (' + logLines.length + ')', logs),
          el('div', { class: 'muted', text: 'Not simulated: real email/WhatsApp/payments, PDF rendering (placeholder only), triggers and schedules, Google sign-in, quotas, several people using it at once. Server calls take ~' + latency + ' ms here. Built from source ' + C.source + '.' }))));
      wrap.appendChild(pill);
    }

    document.body.appendChild(host);
    render();
    panel = {
      refresh: render,
      toast: function (msg) {
        var t = el('div', { class: 'toast', role: 'status', text: msg });
        toasts.appendChild(t);
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4500);
        render();
      }
    };
    pendingToasts.splice(0).forEach(panel.toast);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPanel); else mountPanel();

  window.__localindex = {
    ready: true, project: C.project, source: C.source, role: role, email: USERS[role], stats: stats,
    outbox: function () { return clone(outbox); },
    blocked: function () { return clone(blocked); },
    /** Synchronous server call for devtools/tests, e.g. __localindex.call('api', ['records.list', { table: 'Customers' }]) */
    call: function (name, args) {
      var fn = server.fns[name];
      if (typeof fn !== 'function') throw new Error('Script function not found: ' + name);
      var r = fn.apply(null, clone(args || []));
      persist();
      refreshPanel();
      return clone(r);
    },
    setRole: setRole,
    reset: reset,
    internals: internals,
    services: g,          // the fake Apps Script services the server code is running on
    state: st
  };
})();
