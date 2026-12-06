/* Password Locker local preview runtime. Inlined into apps/password-locker/localindex.html by
 * apps/password-locker/tools/build-localindex.mjs; not part of the production app.
 *
 * Behaves like the live web app:
 *  - The real server: every src/*.gs file runs in a fresh execution for each call (fresh globals, as
 *    in a live request) on the shared Google fakes (tests/lib/gas-fakes.js), with Google Sheets' rules.
 *  - The real page: doGet() renders src/Index.html on every load and the page runs in an iframe, as
 *    Apps Script serves it; google.script.run calls go to the server with a short delay.
 *  - First open = a fresh install: setup runs as the script owner, who is the first super admin.
 *  - The bar: which Google account "Continue with Google" uses, the spreadsheet menu (built by onOpen),
 *    the spreadsheet itself (click a cell to type into it), mail that would have been sent, Drive files
 *    and triggers, the server log, demo people and credentials, reset.
 *  - Data is kept in this browser (localStorage). Nothing leaves it: no email is sent.
 */
(function () {
  'use strict';
  var C = window.__PL_CONFIG__;
  var FILES = window.__PL_FILES__;
  var Fakes = window.PassLockerGasFakes;
  var KEY = C.storageKey;
  var ACCOUNT_KEY = KEY + ':account';
  var VIEW_KEY = KEY + ':view';
  var NO_EMAIL = '__no_email__';
  var STRANGER = 'someone@example.com';
  var DEMO_PEOPLE = [
    { email: 'hr.admin@example.com', fullName: 'Hana Rao', role: 'DEPT_ADMIN', dept: 'DEPT-HR' },
    { email: 'tech.admin@example.com', fullName: 'Tariq Ahmed', role: 'DEPT_ADMIN', dept: 'DEPT-TECH' },
    { email: 'member@example.com', fullName: 'Mira Shah', role: 'DEPT_MEMBER', dept: 'DEPT-MGMT' },
    { email: 'auditor@example.com', fullName: 'Arjun Iyer', role: 'AUDITOR', dept: 'DEPT-MGMT' },
    { email: 'viewer@example.com', fullName: 'Vera Costa', role: 'VIEWER', dept: 'DEPT-SUPP' }
  ];

  var query = {};
  location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
    if (!kv) return;
    var i = kv.indexOf('=');
    query[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1));
  });
  var latency = query.latency !== undefined && isFinite(Number(query.latency)) ? Math.max(0, Number(query.latency)) : C.latencyMs;

  var api = window.__localindex = {
    ready: false,
    stats: { calls: 0, failures: 0, apiErrors: 0, renders: 0 },
    logs: [],
    answers: [],        // tests: queued answers for spreadsheet prompts (instead of window.prompt)
    alerts: [],         // tests: spreadsheet alerts shown while autoConfirm is on
    autoConfirm: false  // tests: answer Yes/OK to spreadsheet confirmations without a browser dialog
  };

  function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function storageRemove(k) { try { window.localStorage.removeItem(k); } catch (e) {} }

  var state = null;
  try { state = JSON.parse(storageGet(KEY) || 'null'); } catch (e) { state = null; }
  if (state && state.version !== 1) state = null;
  var freshInstall = !state;
  if (!state) state = Fakes.emptyState({ spreadsheetId: 'LOCAL-PREVIEW-SPREADSHEET', spreadsheetName: C.appName + ' (local preview)' });

  var activeUser = '';
  var server = null;
  var fakes = Fakes.createGasFakes({
    state: state,
    crypto: window.LocalShims.crypto,
    timeZone: C.timeZone,
    bound: true,
    webAppUrl: location.href.split('#')[0].split('?')[0],
    activeUser: function () { return activeUser; },
    effectiveUser: function () { return C.owner; },
    files: FILES,
    templateGlobals: function () { return { include: server.fns.include }; },
    ui: { prompt: uiPrompt, alert: uiAlert, dialog: uiDialog },
    onMail: function (m) { toast('Email captured, not sent: "' + m.subject + '" to ' + m.to); },
    onLog: function (level, text) { pushLog(level, text); },
    onTrigger: function (t) { toast('Trigger added: ' + describeTrigger(t)); }
  });

  // ------------------------------------------------------------------ server executions

  function newExecution() {
    server = window.__PL_SERVER__.apply(null, C.services.map(function (n) { return fakes.globals[n]; }));
    return server;
  }

  /** One execution of a top-level server function. how: { as: Google account email, ui: run as a menu item } */
  function execute(fn, args, how) {
    var h = how || {};
    activeUser = h.as || '';
    var s = newExecution();
    var f = s.fns[fn];
    if (typeof f !== 'function') throw new Error('Script function not found: ' + fn);
    var run = function () { return f.apply(null, args || []); };
    try {
      return h.ui ? fakes.withUi(run) : run();
    } finally {
      save();
      refreshBar();
    }
  }

  function googleEmail() {
    var a = currentAccount();
    return a === NO_EMAIL ? '' : a;
  }

  /** What google.script.run calls from the page: public functions only, copied like Apps Script copies them. */
  api.invoke = function (fn, args) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        api.stats.calls++;
        if (/_$/.test(String(fn))) {
          api.stats.failures++;
          reject(new Error('Script function not found: ' + fn));
          return;
        }
        try {
          var res = execute(fn, JSON.parse(JSON.stringify(args || [])), { as: googleEmail() });
          var out = res === undefined ? undefined : JSON.parse(JSON.stringify(res));
          if (out && out.success === false && out.error === 'API_ERROR') api.stats.apiErrors++;
          resolve(out);
        } catch (e) {
          api.stats.failures++;
          pushLog('error', fn + ': ' + (e && e.message ? e.message : e));
          reject(new Error(e && e.message ? e.message : String(e)));
        }
      }, latency);
    });
  };

  api.execute = function (fn, args, how) {
    var res = execute(fn, args, how);
    return res === undefined ? undefined : JSON.parse(JSON.stringify(res));
  };

  // ------------------------------------------------------------------ persistence

  function save() {
    if (storageSet(KEY, JSON.stringify(state))) return;
    // Over the browser's storage limit: keep the data, drop old file and attachment contents
    state.drive.files.forEach(function (f, i) { if (i < state.drive.files.length - 3) f.base64 = ''; });
    state.mail.forEach(function (m, i) { if (i > 5) m.attachments.forEach(function (a) { a.base64 = ''; }); });
    if (!storageSet(KEY, JSON.stringify(state))) toast('This browser refused to save the preview data (storage full).', true);
  }

  // ------------------------------------------------------------------ the page in an iframe

  var STUB = '<script>(function () {' +
    'var host = window.parent && window.parent.__localindex;' +
    'function runner(h) { return new Proxy({}, { get: function (t, prop) {' +
    '  if (prop === "withSuccessHandler") return function (fn) { return runner(Object.assign({}, h, { ok: fn })); };' +
    '  if (prop === "withFailureHandler") return function (fn) { return runner(Object.assign({}, h, { fail: fn })); };' +
    '  if (prop === "withUserObject") return function (u) { return runner(Object.assign({}, h, { user: u })); };' +
    '  return function () { var args = Array.prototype.slice.call(arguments);' +
    '    host.invoke(prop, args).then(function (r) { if (h.ok) h.ok(r, h.user); }, function (e) { if (h.fail) h.fail(e, h.user); }); };' +
    '} }); }' +
    'window.google = { script: { run: runner({}), host: { close: function () {}, setHeight: function () {}, editor: { focus: function () {} } },' +
    '  url: { getLocation: function (cb) { cb({ hash: "", parameter: {}, parameters: {} }); } } } };' +
    '})();<' + '/script>';

  var frame;

  function renderApp() {
    var out = execute('doGet', [{ parameter: {}, parameters: {}, queryString: '' }], { as: googleEmail() });
    var html = String(out.getContent()).replace(/<head[^>]*>/i, function (m) { return m + STUB; });
    api.ready = false;
    frame.onload = function () { api.ready = true; };
    frame.srcdoc = html;
    api.stats.renders++;
    document.title = (out.getTitle() || C.appName) + ' · local preview';
  }

  // ------------------------------------------------------------------ spreadsheet UI (menu items)

  function uiPrompt(title, message) {
    if (api.answers.length) return api.answers.shift();
    return window.prompt(title + (message ? '\n\n' + message : ''), '');
  }
  function uiAlert(title, message, buttons) {
    var asks = buttons === 'YES_NO' || buttons === 'YES_NO_CANCEL' || buttons === 'OK_CANCEL';
    if (api.autoConfirm) {
      api.alerts.push({ title: title, message: message });
      return true;
    }
    var text = (title ? title + '\n\n' : '') + message;
    if (asks) return window.confirm(text);
    window.alert(text);
    return true;
  }
  // A spreadsheet dialog: its page runs scripts and can call the server, as in Google Sheets.
  function uiDialog(html, title, width, height) {
    var box = byId('lp-modal');
    var panel = box.querySelector('.lp-modal-box');
    panel.style.width = 'min(' + (width || 440) + 'px, calc(100vw - 32px))';
    byId('lp-modal-title').textContent = title || 'Dialog';
    var f = byId('lp-modal-frame');
    f.style.height = 'min(' + (height || 200) + 'px, calc(100vh - 120px))';
    var page = String(html);
    f.srcdoc = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, function (m) { return m + STUB; }) : STUB + page;
    box.hidden = false;
  }

  api.runMenu = function (fn) {
    try {
      execute(fn, [], { ui: true, as: C.owner });
      toast('Ran spreadsheet menu item: ' + fn);
    } catch (e) {
      pushLog('error', fn + ': ' + e.message);
      toast(fn + ' failed: ' + e.message, true);
    }
  };

  // ------------------------------------------------------------------ demo data and reset

  api.addDemo = function () {
    var s = newExecution();
    activeUser = '';
    var I = s.internals;
    try {
      var creds = I.CredentialService.seedSyntheticCredentials();
      var active = I.Database.query('_Departments', function (d) { return String(d.isActive) === 'true'; });
      var activeIds = active.map(function (d) { return d.deptId; });
      var hash = I.CryptoService.hashPassword(C.demoPassword);
      var now = new Date().toISOString();
      var added = 0;
      DEMO_PEOPLE.forEach(function (p, i) {
        if (I.Database.query('_Users', function (u) { return String(u.email).toLowerCase() === p.email; }).length) return;
        I.Database.insert('_Users', {
          userId: 'USER-DEMO-' + (i + 1), email: p.email, fullName: p.fullName,
          departmentId: activeIds.indexOf(p.dept) !== -1 ? p.dept : (activeIds[0] || p.dept),
          role: p.role, status: 'ACTIVE', authMode: 'both', passwordHash: hash, lastLoginAt: '', createdAt: now, updatedAt: now
        });
        added++;
      });
      toast('Demo data: ' + added + ' people (password ' + C.demoPassword + ')' +
        (creds.seeded ? ' and ' + creds.credentialsCount + ' demo credentials.' : '. Demo credentials skipped: the vault is not empty.'));
    } finally {
      save();
      refreshBar();
    }
  };

  api.reset = function (skipConfirm) {
    if (!skipConfirm && !window.confirm('Start again from a fresh install? Everything in this preview is deleted.')) return;
    storageRemove(KEY);
    try { frame.contentWindow.sessionStorage.removeItem('pl_session'); } catch (e) {}
    location.reload();
  };

  api.setAccount = function (email) {
    storageSet(ACCOUNT_KEY, email);
    refreshBar();
  };
  api.reloadApp = renderApp;
  api.state = function () { return state; };
  api.frame = function () { return frame.contentWindow; };

  // ------------------------------------------------------------------ the bar

  function byId(id) { return document.getElementById(id); }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function toast(message, isError) {
    var box = byId('lp-toasts');
    if (!box) return;
    var t = el('div', { class: 'lp-toast' + (isError ? ' error' : ''), text: message });
    box.appendChild(t);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, isError ? 7000 : 4500);
  }
  function pushLog(level, text) {
    api.logs.push({ at: new Date().toISOString(), level: level, text: String(text).slice(0, 4000) });
    if (api.logs.length > 300) api.logs.shift();
    if (level === 'error') console.error('[server]', text);
  }
  function describeTrigger(t) {
    if (t.type === 'CLOCK') return t.handler + ' every day at ' + (t.atHour < 10 ? '0' : '') + t.atHour + ':00';
    if (t.type === 'ON_OPEN') return t.handler + ' when the spreadsheet opens';
    return t.handler + ' (' + t.type + ')';
  }

  function sheetRows(name) {
    var d = state.spreadsheet.sheets.filter(function (s) { return s.name === name; })[0];
    return d ? d.rows.map(function (r) { return r.map(fakes.readCell); }) : [];
  }
  function rosterEmails() {
    var rows = sheetRows('_Users');
    if (!rows.length) return [];
    var col = rows[0].indexOf('email');
    return rows.slice(1).map(function (r) { return String(r[col] || '').toLowerCase(); }).filter(Boolean);
  }
  function currentAccount() {
    var saved = storageGet(ACCOUNT_KEY);
    return saved === null ? C.owner : saved;
  }

  function buildBar() {
    var accountSelect = el('select', { id: 'lp-account', title: 'The Google account Session.getActiveUser() reports when you press Continue with Google' });
    accountSelect.addEventListener('change', function () { api.setAccount(accountSelect.value); });
    var menuList = el('div', { class: 'lp-menu-list', id: 'lp-menu-list', hidden: '' });
    var menuBtn = el('button', { class: 'lp-btn', id: 'lp-menu-btn', type: 'button', text: '🔒 Sheet menu ▾' });
    menuBtn.addEventListener('click', function (e) { e.stopPropagation(); menuList.hidden = !menuList.hidden; });
    document.addEventListener('click', function () { menuList.hidden = true; });
    var tabBtn = function (id, label) {
      var b = el('button', { class: 'lp-btn', type: 'button', id: 'lp-open-' + id }, [label, el('span', { class: 'lp-count', id: 'lp-count-' + id })]);
      b.addEventListener('click', function () { openDrawer(id); });
      return b;
    };
    var viewBtn = el('button', { class: 'lp-btn', type: 'button', id: 'lp-view' });
    viewBtn.addEventListener('click', function () {
      storageSet(VIEW_KEY, storageGet(VIEW_KEY) === 'phone' ? 'desktop' : 'phone');
      applyView();
    });
    var bar = el('div', { id: 'lp-bar' }, [
      el('span', { class: 'lp-badge', text: 'LOCAL PREVIEW' }),
      el('span', { class: 'lp-title', text: C.appName }),
      el('span', { class: 'lp-sub', text: 'Real server code on fake Google services · nothing leaves this browser' }),
      el('label', {}, ['Sign in as', accountSelect]),
      el('button', { class: 'lp-btn', type: 'button', title: 'Load the web app again, like refreshing the page', on: { click: function () { renderApp(); } } }, ['↻ Reload app']),
      el('span', { class: 'lp-menu' }, [menuBtn, menuList]),
      tabBtn('sheet', '▦ Sheet'),
      tabBtn('mail', '✉ Mail'),
      tabBtn('drive', '☁ Drive'),
      tabBtn('log', '≡ Log'),
      el('button', { class: 'lp-btn', type: 'button', id: 'lp-demo', title: 'Adds 5 people (one per role) and 16 demo credentials', on: { click: function () { api.addDemo(); } } }, ['+ Demo']),
      el('button', { class: 'lp-btn', type: 'button', id: 'lp-reset', on: { click: function () { api.reset(false); } } }, ['Reset']),
      viewBtn
    ]);
    document.body.appendChild(bar);

    var stage = el('div', { id: 'lp-stage' });
    frame = el('iframe', {
      id: 'lp-app', title: C.appName + ' (local preview)', allow: 'clipboard-read; clipboard-write',
      sandbox: 'allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-top-navigation-by-user-activation'
    });
    stage.appendChild(frame);
    document.body.appendChild(stage);

    var drawer = el('div', { id: 'lp-drawer', hidden: '' }, [
      el('div', { class: 'lp-drawer-head' }, [
        el('button', { class: 'lp-tab', 'data-tab': 'sheet', type: 'button', text: 'Sheet' }),
        el('button', { class: 'lp-tab', 'data-tab': 'mail', type: 'button', text: 'Mail' }),
        el('button', { class: 'lp-tab', 'data-tab': 'drive', type: 'button', text: 'Drive & triggers' }),
        el('button', { class: 'lp-tab', 'data-tab': 'log', type: 'button', text: 'Log' }),
        el('button', { class: 'lp-close', type: 'button', title: 'Close', text: '×', on: { click: function () { byId('lp-drawer').hidden = true; } } })
      ]),
      el('div', { class: 'lp-drawer-body', id: 'lp-drawer-body' })
    ]);
    drawer.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { openDrawer(b.getAttribute('data-tab')); }); });
    document.body.appendChild(drawer);

    document.body.appendChild(el('div', { id: 'lp-modal', hidden: '' }, [
      el('div', { class: 'lp-modal-box' }, [
        el('div', { class: 'lp-modal-head' }, [el('span', { id: 'lp-modal-title' }),
          el('button', { type: 'button', text: '×', on: { click: function () { byId('lp-modal').hidden = true; } } })]),
        el('iframe', { id: 'lp-modal-frame', allow: 'clipboard-read; clipboard-write', sandbox: 'allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox' })
      ])
    ]));
    document.body.appendChild(el('div', { id: 'lp-toasts', role: 'status' }));
    applyView();
    // The bar wraps on narrow windows: keep the app and drawers just below it
    var sync = function () { document.documentElement.style.setProperty('--lp-bar-h', bar.offsetHeight + 'px'); };
    sync();
    window.addEventListener('resize', sync);
    if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
  }

  function applyView() {
    var phone = storageGet(VIEW_KEY) === 'phone';
    byId('lp-stage').classList.toggle('phone', phone);
    byId('lp-view').textContent = phone ? '📱 Phone' : '🖥 Desktop';
  }

  var drawerTab = 'sheet';
  var sheetTab = '';

  function refreshBar() {
    var select = byId('lp-account');
    if (!select) return;
    var current = currentAccount();
    var options = [[C.owner, C.owner + ' (script owner)']];
    rosterEmails().forEach(function (e) { if (e !== C.owner) options.push([e, e]); });
    options.push([STRANGER, STRANGER + ' (not on the roster)']);
    options.push([NO_EMAIL, 'No email (Google did not share it)']);
    if (!options.some(function (o) { return o[0] === current; })) options.push([current, current]);
    select.textContent = '';
    options.forEach(function (o) {
      var opt = el('option', { value: o[0], text: o[1] });
      if (o[0] === current) opt.selected = true;
      select.appendChild(opt);
    });

    var list = byId('lp-menu-list');
    list.textContent = '';
    var menu = state.menu || { name: 'Spreadsheet menu', items: [] };
    list.appendChild(el('div', { class: 'lp-menu-head', text: menu.name + ' (runs as ' + C.owner + ')' }));
    menu.items.forEach(function (item) {
      if (item.separator) { list.appendChild(el('hr')); return; }
      list.appendChild(el('button', { type: 'button', 'data-fn': item.fn, text: item.label, on: { click: function () { list.hidden = true; api.runMenu(item.fn); } } }));
    });

    byId('lp-count-mail').textContent = state.mail.length ? String(state.mail.length) : '';
    byId('lp-count-drive').textContent = state.drive.files.filter(function (f) { return !f.trashed; }).length || '';
    var errors = api.logs.filter(function (l) { return l.level === 'error'; }).length;
    byId('lp-count-log').textContent = errors ? String(errors) : '';
    if (!byId('lp-drawer').hidden) renderDrawer();
  }

  function openDrawer(tab) {
    drawerTab = tab;
    byId('lp-drawer').hidden = false;
    renderDrawer();
  }

  function renderDrawer() {
    document.querySelectorAll('#lp-drawer [data-tab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === drawerTab); });
    var body = byId('lp-drawer-body');
    body.textContent = '';
    if (drawerTab === 'sheet') renderSheet(body);
    else if (drawerTab === 'mail') renderMail(body);
    else if (drawerTab === 'drive') renderDrive(body);
    else renderLog(body);
  }

  function renderSheet(body) {
    var names = state.spreadsheet.sheets.map(function (s) { return s.name; });
    if (names.indexOf(sheetTab) === -1) sheetTab = names.indexOf('_Users') !== -1 ? '_Users' : names[0];
    body.appendChild(el('p', { class: 'lp-note', text: state.spreadsheet.name + ': the app\'s database, exactly as the server wrote it. ' +
      'Click a cell to type into it as a person would (Google Sheets\' rules apply; start with \' to keep text as typed).' }));
    var tabs = el('div', { class: 'lp-sheets' });
    names.forEach(function (n) {
      tabs.appendChild(el('button', { type: 'button', class: n === sheetTab ? 'on' : '', text: n, on: { click: function () { sheetTab = n; renderDrawer(); } } }));
    });
    body.appendChild(tabs);
    var d = state.spreadsheet.sheets.filter(function (s) { return s.name === sheetTab; })[0];
    var width = d.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    if (!d.rows.length) { body.appendChild(el('div', { class: 'lp-empty', text: 'This sheet is empty.' })); return; }
    var table = el('table', { class: 'lp-grid' });
    var head = el('tr', {}, [el('th', { text: '' })]);
    for (var c = 0; c < width; c++) head.appendChild(el('th', { text: columnLetters(c + 1) }));
    table.appendChild(head);
    d.rows.slice(0, 500).forEach(function (row, r) {
      var tr = el('tr', { class: r < d.frozen ? 'frozen' : '' }, [el('th', { text: String(r + 1) })]);
      for (var c2 = 0; c2 < width; c2++) {
        var raw = row[c2];
        var value = fakes.readCell(raw);
        var cls = raw && typeof raw === 'object' ? 'formula' : typeof value === 'number' ? 'num' : typeof value === 'boolean' ? 'bool' : '';
        var text = typeof value === 'boolean' ? String(value).toUpperCase() : String(value);
        var td = el('td', { class: cls, title: raw && typeof raw === 'object' ? raw.f : text, text: text.length > 120 ? text.slice(0, 120) + '…' : text });
        td.addEventListener('click', editCell.bind(null, d.name, r + 1, c2 + 1, raw && typeof raw === 'object' ? raw.f : text));
        tr.appendChild(td);
      }
      table.appendChild(tr);
    });
    body.appendChild(table);
    if (d.rows.length > 500) body.appendChild(el('p', { class: 'lp-note', text: 'Showing the first 500 of ' + d.rows.length + ' rows.' }));
  }

  function columnLetters(n) {
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function editCell(sheetName, row, col, current) {
    var typed = window.prompt('Type into ' + sheetName + '!' + columnLetters(col) + row + ':', current);
    if (typed === null) return;
    fakes.typeIntoCell(sheetName, row, col, typed);
    save();
    renderDrawer();
    toast('Cell changed. The app sees it on its next request.');
  }

  function download(name, mime, base64) {
    return el('a', { href: 'data:' + (mime || 'application/octet-stream') + ';base64,' + base64, download: name, text: name });
  }

  function renderMail(body) {
    body.appendChild(el('p', { class: 'lp-note', text: 'Email the app sent. Captured here; nothing is delivered.' }));
    if (!state.mail.length) { body.appendChild(el('div', { class: 'lp-empty', text: 'No email yet. Backups (Profile & backups → Back up now) send one.' })); return; }
    var list = el('div', { class: 'lp-list' });
    state.mail.forEach(function (m) {
      var item = el('div', { class: 'lp-item' }, [
        el('h4', { text: m.subject }),
        el('div', { class: 'lp-meta', text: 'To ' + m.to + (m.name ? ' · from "' + m.name + '"' : '') + ' · ' + new Date(m.at).toLocaleString() })
      ]);
      if (m.attachments.length) {
        var row = el('div', { class: 'lp-row lp-meta' }, ['Attachments: ']);
        m.attachments.forEach(function (a) { row.appendChild(a.base64 ? download(a.name, a.mimeType, a.base64) : el('span', { text: a.name + ' (not kept)' })); });
        item.appendChild(row);
      }
      var view = el('iframe', { sandbox: '', title: 'Email body' });
      view.srcdoc = m.htmlBody || '<pre>' + String(m.body).replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; }) + '</pre>';
      item.appendChild(view);
      list.appendChild(item);
    });
    body.appendChild(list);
  }

  function renderDrive(body) {
    body.appendChild(el('h3', { class: 'lp-h', text: 'Drive' }));
    var files = state.drive.files.filter(function (f) { return !f.trashed; });
    if (!files.length) body.appendChild(el('div', { class: 'lp-empty', text: 'No files yet. A backup saves a ZIP here.' }));
    state.drive.folders.forEach(function (folder) {
      var inFolder = files.filter(function (f) { return f.folderId === folder.id; });
      var item = el('div', { class: 'lp-item' }, [el('h4', { text: '📁 ' + folder.name }), el('div', { class: 'lp-meta', text: inFolder.length + ' file(s)' })]);
      inFolder.slice().reverse().forEach(function (f) {
        item.appendChild(el('div', { class: 'lp-row lp-meta' }, [f.base64 ? download(f.name, f.mimeType, f.base64) : el('span', { text: f.name }),
          ' · ' + Math.round(f.size / 102.4) / 10 + ' KB · ' + new Date(f.createdAt).toLocaleString()]));
      });
      body.appendChild(item);
    });
    body.appendChild(el('h3', { class: 'lp-h', text: 'Triggers' }));
    if (!state.triggers.length) body.appendChild(el('div', { class: 'lp-empty', text: 'No triggers. Turning on daily backups adds one.' }));
    var list = el('div', { class: 'lp-list' });
    state.triggers.forEach(function (t) {
      var run = t.type === 'CLOCK'
        ? el('button', { class: 'lp-small-btn', type: 'button', text: 'Fire now', on: { click: function () {
          try {
            var res = execute(t.handler, [], { as: C.owner });
            toast(t.handler + ': ' + (res && (res.message || res.reason || res.status) || 'done'));
          } catch (e) { toast(t.handler + ' failed: ' + e.message, true); }
        } } })
        : null;
      list.appendChild(el('div', { class: 'lp-item lp-row' }, [el('span', { text: describeTrigger(t) }), run]));
    });
    body.appendChild(list);
    body.appendChild(el('p', { class: 'lp-note', text: 'Triggers do not fire on their own here; use Fire now.' }));
  }

  function renderLog(body) {
    body.appendChild(el('p', { class: 'lp-note', text: 'Server console output (Logger and console), newest last.' }));
    if (!api.logs.length) { body.appendChild(el('div', { class: 'lp-empty', text: 'Nothing logged yet.' })); return; }
    var box = el('div', { class: 'lp-log' });
    api.logs.slice(-200).forEach(function (l) { box.appendChild(el('div', { class: l.level, text: l.at.slice(11, 19) + '  ' + l.level.toUpperCase() + '  ' + l.text })); });
    body.appendChild(box);
  }

  function fatal(message, err) {
    if (err) console.error(err);
    document.body.appendChild(el('div', { id: 'lp-fatal', text: 'The local preview could not start.\n\n' + message +
      '\n\nUse Reset in the bar, or clear this site\'s data, to start again.' }));
  }

  // ------------------------------------------------------------------ start

  buildBar();
  try {
    if (freshInstall) {
      // A fresh install: the script owner runs setup once, as in the Apps Script editor
      execute('autoSetup', [], { as: C.owner });
      toast('Fresh install: setup ran as ' + C.owner + ', the first super admin. Press Continue with Google to sign in.');
    }
    execute('onOpen', [], { ui: true, as: C.owner }); // opening the spreadsheet builds its menu
    renderApp();
  } catch (e) {
    fatal(e && e.message ? e.message : String(e), e);
  }
})();
