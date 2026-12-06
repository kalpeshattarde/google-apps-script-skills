/* AKcelerateHQ in-app inbox: a bell in the page header with the signed-in person's notifications.
   Shared by every kit app. Edit it only here (shared/ui/inbox.js), then run: npm run shared:sync.

   Server side: the shared Notifications module. Routes notifications.list and notifications.markRead (role
   "customer" and up; everyone only ever sees their own rows). Daily digests, follow-up reminders and every
   NotificationsModule.notify() call land here, as well as in e-mail.

   Rules for this file:
   - Never write the less-than character, not even in a comment. The page is an Apps Script template (where it
     opens a scriptlet) and the preview builder looks for tags in the page. Compare with the operands swapped.
   - Text from the server goes in with textContent only, never as markup.
   - It mounts itself (a page needs no markup for it) and stays hidden for a visitor without a role. */
(function () {
  'use strict';
  if (window.AKC_INBOX) return; // one inbox per page

  var POLL_MS = 5 * 60 * 1000;
  var HEADERS = ['.top-header', '.app-header', '.topbar', 'header.top', '.top', 'header'];
  var ACTIONS = '.top-right, .header-actions, .top-actions, .header-right';
  var state = { show: 'unread', items: [], unread: 0, open: false, mounted: false, loading: false, view: 'list', prefs: null };
  var el = {};
  /** The events a person can choose channels for (NotificationsModule.EVENTS on the server). WhatsApp is not offered:
      the server stores that preference but does not send by WhatsApp. */
  var EVENT_LABELS = {
    followup: 'Follow-ups and daily digests', approval: 'Approvals needed', booking: 'New bookings',
    payment: 'Payments received', lowStock: 'Low stock', jobFailed: 'Background job failures'
  };
  var CHANNELS = [['inapp', 'In app'], ['email', 'E-mail']];

  var CSS = [
    '.akc-inbox{position:relative;display:inline-flex;align-items:center;margin-left:8px;flex:0 0 auto}',
    '.akc-inbox.akc-floating{position:fixed;top:12px;right:16px;z-index:1000;margin:0}',
    '.akc-inbox-btn{position:relative;width:38px;height:38px;border-radius:999px;border:1px solid var(--ak-line,#e3e8f2);' +
      'background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);font-size:18px;line-height:1;cursor:pointer;' +
      'display:inline-flex;align-items:center;justify-content:center;padding:0;box-shadow:var(--ak-shadow-1,0 1px 2px rgba(16,24,40,.06))}',
    '.akc-inbox-btn:hover{border-color:var(--ak-brand-line,#c7d2fe)}',
    '.akc-inbox-btn:focus-visible,.akc-inbox-panel button:focus-visible{outline:2px solid var(--ak-brand,#4f46e5);outline-offset:2px}',
    '.akc-inbox-badge{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;' +
      'background:#e11d48;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center;box-sizing:border-box}',
    '.akc-inbox-badge[hidden]{display:none}',
    // Fixed and attached to the body (not the header): a header's stacking context would let later page content
    // (KPI tiles with their own stacking) paint over the panel. open() places it under the bell.
    '.akc-inbox-panel{position:fixed;top:64px;right:12px;width:min(380px,calc(100vw - 24px));max-height:min(70vh,560px);' +
      'display:flex;flex-direction:column;background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);' +
      'border:1px solid var(--ak-line,#e3e8f2);border-radius:var(--ak-radius,16px);overflow:hidden;z-index:10000;text-align:left;' +
      'box-shadow:var(--ak-shadow-3,0 28px 70px -18px rgba(8,12,28,.45));font-size:14px}',
    '.akc-inbox-panel[hidden]{display:none}',
    '.akc-inbox-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-inbox-head strong{flex:1;font-size:15px}',
    '.akc-inbox-seg{display:inline-flex;border:1px solid var(--ak-line,#e3e8f2);border-radius:999px;overflow:hidden}',
    '.akc-inbox-seg button{border:0;background:transparent;color:inherit;padding:4px 10px;font-size:12px;cursor:pointer}',
    '.akc-inbox-seg button[aria-pressed="true"]{background:var(--ak-brand-soft,#eef2ff);color:var(--ak-brand-strong,#4338ca);font-weight:600}',
    '.akc-inbox-all{border:0;background:transparent;color:var(--ak-brand-strong,#4338ca);font-size:12px;cursor:pointer;padding:4px 2px}',
    '.akc-inbox-all[disabled]{opacity:.45;cursor:default}',
    '.akc-inbox-list{overflow:auto;flex:1}',
    '.akc-inbox-item{display:grid;grid-template-columns:10px minmax(0,1fr);gap:10px;width:100%;padding:12px 14px;border:0;' +
      'border-bottom:1px solid var(--ak-line,#e3e8f2);background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit}',
    '.akc-inbox-item:hover{background:var(--ak-surface-2,#f7f8fc)}',
    '.akc-inbox-item.akc-unread{background:var(--ak-brand-soft,#eef2ff)}',
    '.akc-inbox-dot{width:8px;height:8px;margin-top:6px;border-radius:999px;background:var(--ak-brand,#4f46e5)}',
    '.akc-inbox-item:not(.akc-unread) .akc-inbox-dot{visibility:hidden}',
    '.akc-inbox-title{font-weight:600}',
    '.akc-inbox-body{margin-top:2px;color:var(--ak-ink-2,#334155);white-space:pre-line;max-height:12em;overflow:auto;font-size:13px}',
    '.akc-inbox-time{margin-top:4px;color:var(--ak-muted,#64748b);font-size:12px}',
    '.akc-inbox-note{padding:22px 16px;text-align:center;color:var(--ak-muted,#64748b)}',
    '.akc-inbox-note button{margin-left:6px;border:0;background:transparent;color:var(--ak-brand-strong,#4338ca);cursor:pointer;font:inherit;text-decoration:underline}',
    '.akc-inbox-gear{border:0;background:transparent;color:var(--ak-muted,#64748b);font-size:16px;cursor:pointer;padding:2px 4px;line-height:1}',
    '.akc-inbox-gear[aria-pressed="true"]{color:var(--ak-brand-strong,#4338ca)}',
    '.akc-inbox-prefs{padding:10px 14px 14px}',
    '.akc-inbox-prefs table{width:100%;border-collapse:collapse;font-size:13px}',
    '.akc-inbox-prefs th,.akc-inbox-prefs td{padding:7px 4px;border-bottom:1px solid var(--ak-line,#e3e8f2);text-align:left}',
    '.akc-inbox-prefs th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--ak-muted,#64748b)}',
    '.akc-inbox-prefs .akc-c{text-align:center;width:64px}',
    '.akc-inbox-prefs input{width:16px;height:16px;accent-color:var(--ak-brand,#4f46e5);cursor:pointer}',
    '.akc-inbox-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end;padding-top:12px}',
    '.akc-inbox-actions span{flex:1;color:var(--ak-muted,#64748b);font-size:12px}',
    '.akc-inbox-back{border:1px solid var(--ak-line,#e3e8f2);background:transparent;color:inherit;border-radius:999px;padding:5px 12px;cursor:pointer;font:inherit;font-size:13px}',
    '.akc-inbox-save{border:0;background:var(--ak-brand-strong,#4338ca);color:#fff;border-radius:999px;padding:6px 14px;cursor:pointer;font:inherit;font-size:13px;font-weight:600}',
    '.akc-inbox-save[disabled]{opacity:.6;cursor:default}',
    '@media (prefers-reduced-motion:no-preference){.akc-inbox-panel{animation:akcInboxIn .14s ease-out}}',
    '@keyframes akcInboxIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}'
  ].join('\n');

  /** One server route through the page's google.script.run, as a promise of its data. */
  function run(action, payload) {
    return new Promise(function (resolve, reject) {
      var r = window.google && window.google.script && window.google.script.run;
      if (!r) { reject(new Error('Not connected to the server.')); return; }
      r.withSuccessHandler(function (res) {
        if (res && res.ok) resolve(res.data);
        else reject(new Error((res && res.error && res.error.message) || 'Something went wrong.'));
      }).withFailureHandler(function (err) {
        reject(err instanceof Error ? err : new Error(String(err && err.message || err)));
      }).api(action, payload || {});
    });
  }

  /** The page's boot data (body data-boot), or null when the page has none. */
  function boot() {
    try {
      var raw = document.body && document.body.getAttribute('data-boot');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function ago(at) {
    var t = new Date(at).getTime();
    if (!isFinite(t)) return '';
    var s = Math.round((Date.now() - t) / 1000);
    if (60 > s) return 'just now';
    var m = Math.round(s / 60);
    if (60 > m) return m + ' min ago';
    var h = Math.round(m / 60);
    if (24 > h) return h + ' h ago';
    var d = Math.round(h / 24);
    if (2 > d) return 'yesterday';
    if (7 > d) return d + ' days ago';
    return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }

  function setUnread(n) {
    state.unread = Math.max(0, n || 0);
    if (!el.badge) return;
    el.badge.textContent = state.unread > 99 ? '99+' : String(state.unread);
    el.badge.hidden = state.unread === 0;
    el.btn.setAttribute('aria-label', state.unread ? 'Notifications, ' + state.unread + ' unread' : 'Notifications');
    if (el.all) el.all.disabled = state.unread === 0;
  }

  /** Follows a stored link: '#view' opens that view through the page's own navigation, https:// a new tab. */
  function follow(link) {
    var s = String(link || '');
    if (!s) return;
    if (s.charAt(0) === '#') {
      var name = s.slice(1);
      var safe = window.CSS && window.CSS.escape ? window.CSS.escape(name) : name.replace(/[^A-Za-z0-9_-]/g, '');
      var nav = safe && document.querySelector('[data-view="' + safe + '"], [data-page="' + safe + '"], [data-tab="' + safe + '"]');
      if (nav && typeof nav.click === 'function') nav.click();
      else window.location.hash = s;
      return;
    }
    if (/^https:\/\//i.test(s)) { window.open(s, '_blank', 'noopener'); return; }
    var b = boot();
    if (s.charAt(0) === '?' && b && b.baseUrl) window.open(b.baseUrl + s, '_top');
  }

  function note(text, retry) {
    var n = node('div', 'akc-inbox-note', text);
    if (retry) {
      var again = node('button', '', 'Try again');
      again.type = 'button';
      again.addEventListener('click', retry);
      n.appendChild(again);
    }
    el.list.replaceChildren(n);
  }

  function message(err) {
    return err && err.message ? err.message : '';
  }

  function setView(view) {
    state.view = view;
    if (el.gear) el.gear.setAttribute('aria-pressed', String(view === 'prefs'));
  }

  /** Delivery preferences: which events reach this person in the app and by e-mail. */
  function showPrefs() {
    setView('prefs');
    note('Loading…');
    run('notifications.prefs.get').then(function (prefs) {
      if (state.view !== 'prefs') return;
      state.prefs = prefs || {};
      renderPrefs('');
    }, function (err) {
      if (state.view === 'prefs') note('Could not load your preferences. ' + message(err), showPrefs);
    });
  }

  function renderPrefs(status) {
    var box = node('div', 'akc-inbox-prefs');
    var table = node('table');
    var head = node('tr');
    head.appendChild(node('th', '', 'Notify me about'));
    CHANNELS.forEach(function (c) { head.appendChild(node('th', 'akc-c', c[1])); });
    var thead = node('thead');
    thead.appendChild(head);
    table.appendChild(thead);
    var body = node('tbody');
    Object.keys(state.prefs).forEach(function (ev) {
      var label = EVENT_LABELS[ev] || ev;
      var tr = node('tr');
      tr.appendChild(node('td', '', label));
      CHANNELS.forEach(function (c) {
        var td = node('td', 'akc-c');
        var cb = node('input');
        cb.type = 'checkbox';
        cb.checked = !!(state.prefs[ev] && state.prefs[ev][c[0]]);
        cb.setAttribute('data-ev', ev);
        cb.setAttribute('data-ch', c[0]);
        cb.setAttribute('aria-label', label + ': ' + c[1]);
        td.appendChild(cb);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    box.appendChild(table);
    var actions = node('div', 'akc-inbox-actions');
    actions.appendChild(node('span', '', status || 'E-mails go to the address you sign in with.'));
    var back = node('button', 'akc-inbox-back', 'Back');
    back.type = 'button';
    back.addEventListener('click', load);
    var save = node('button', 'akc-inbox-save', 'Save');
    save.type = 'button';
    save.addEventListener('click', function () { savePrefs(save); });
    actions.appendChild(back);
    actions.appendChild(save);
    box.appendChild(actions);
    el.list.replaceChildren(box);
  }

  function savePrefs(button) {
    // The server stores every event and channel from what it is sent (a missing one means "off"), so send the whole
    // set as loaded, with only the ticked boxes changed: the WhatsApp choice is kept as it was.
    var next = JSON.parse(JSON.stringify(state.prefs || {}));
    el.list.querySelectorAll('input[data-ev]').forEach(function (cb) {
      var ev = cb.getAttribute('data-ev');
      next[ev] = next[ev] || {};
      next[ev][cb.getAttribute('data-ch')] = cb.checked;
    });
    button.disabled = true;
    run('notifications.prefs.save', { prefs: next }).then(function (saved) {
      state.prefs = saved || next;
      if (state.view === 'prefs') renderPrefs('Saved.');
    }, function (err) {
      button.disabled = false;
      if (state.view === 'prefs') renderPrefs('Not saved: ' + message(err));
    });
  }

  function render() {
    var shown = state.show === 'unread' ? state.items.filter(function (n) { return !n.readAt; }) : state.items;
    if (!shown.length) {
      note(state.show === 'unread' ? 'You are all caught up.' : 'No notifications yet.');
      return;
    }
    el.list.replaceChildren.apply(el.list, shown.map(function (n) {
      var item = node('button', 'akc-inbox-item' + (n.readAt ? '' : ' akc-unread'));
      item.type = 'button';
      var text = node('div');
      text.appendChild(node('div', 'akc-inbox-title', n.title || 'Notification'));
      if (n.body) text.appendChild(node('div', 'akc-inbox-body', n.body));
      text.appendChild(node('div', 'akc-inbox-time', ago(n.at)));
      item.appendChild(node('span', 'akc-inbox-dot'));
      item.appendChild(text);
      item.addEventListener('click', function () { openItem(n); });
      return item;
    }));
  }

  function load() {
    setView('list');
    if (state.loading) return;
    state.loading = true;
    if (!state.items.length) note('Loading…');
    run('notifications.list', { show: state.show }).then(function (list) {
      state.loading = false;
      state.items = list || [];
      if (state.show === 'unread') setUnread(state.items.length);
      if (state.view === 'list') render();
    }, function (err) {
      state.loading = false;
      if (state.view === 'list') note('Could not load notifications. ' + message(err), load);
    });
  }

  function openItem(n) {
    var unread = !n.readAt;
    if (unread) {
      n.readAt = new Date().toISOString();
      setUnread(state.unread - 1);
      render();
      run('notifications.markRead', { ids: [n.id] }).then(function (res) {
        if (res && typeof res.unread === 'number') setUnread(res.unread);
      }, function () { refreshCount(); });
    }
    if (n.link) { close(); follow(n.link); }
  }

  function markAll() {
    el.all.disabled = true;
    run('notifications.markRead', { all: true }).then(function () {
      state.items.forEach(function (n) { if (!n.readAt) n.readAt = new Date().toISOString(); });
      setUnread(0);
      if (state.view === 'list') render();
    }, function (err) {
      el.all.disabled = false;
      setView('list');
      note('Could not mark them as read. ' + message(err), markAll);
    });
  }

  /** Puts the panel just under the bell, its right edge in line with the bell's, inside the window. */
  function place() {
    var r = el.btn.getBoundingClientRect();
    el.panel.style.top = Math.round(r.bottom + 8) + 'px';
    el.panel.style.right = Math.max(12, Math.round(window.innerWidth - r.right)) + 'px';
  }

  function open() {
    if (!state.mounted || state.open) return;
    state.open = true;
    place();
    el.panel.hidden = false;
    el.btn.setAttribute('aria-expanded', 'true');
    load();
    el.panel.focus();
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    el.panel.hidden = true;
    el.btn.setAttribute('aria-expanded', 'false');
  }

  function setShow(show) {
    state.show = show;
    el.seg.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-show') === show)); });
    state.items = [];
    load();
  }

  function refreshCount() {
    if (!state.mounted || state.open || document.visibilityState === 'hidden') return;
    run('notifications.list', { show: 'unread' }).then(function (list) { setUnread((list || []).length); }, function () {});
  }

  function mount() {
    if (state.mounted) return;
    if (!document.getElementById('akc-inbox-style')) {
      var style = node('style', '', CSS);
      style.id = 'akc-inbox-style';
      document.head.appendChild(style);
    }
    var host = null;
    for (var i = 0; HEADERS.length > i && !host; i++) host = document.querySelector(HEADERS[i]);
    var wrap = node('div', 'akc-inbox' + (host ? '' : ' akc-floating'));
    wrap.id = 'akc-inbox-ui'; // not 'akc-inbox': that is the id of this script's own block in the page

    el.btn = node('button', 'akc-inbox-btn', '🔔');
    el.btn.type = 'button';
    el.btn.setAttribute('aria-haspopup', 'dialog');
    el.btn.setAttribute('aria-expanded', 'false');
    el.btn.setAttribute('aria-controls', 'akc-inbox-panel');
    el.badge = node('span', 'akc-inbox-badge');
    el.badge.setAttribute('aria-hidden', 'true');
    el.btn.appendChild(el.badge);

    el.panel = node('div', 'akc-inbox-panel');
    el.panel.id = 'akc-inbox-panel';
    el.panel.hidden = true;
    el.panel.tabIndex = -1;
    el.panel.setAttribute('role', 'dialog');
    el.panel.setAttribute('aria-label', 'Notifications');
    var head = node('div', 'akc-inbox-head');
    head.appendChild(node('strong', '', 'Notifications'));
    var seg = node('div', 'akc-inbox-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Show');
    el.seg = [['unread', 'Unread'], ['all', 'All']].map(function (pair) {
      var b = node('button', '', pair[1]);
      b.type = 'button';
      b.setAttribute('data-show', pair[0]);
      b.setAttribute('aria-pressed', String(pair[0] === state.show));
      b.addEventListener('click', function () { setShow(pair[0]); });
      seg.appendChild(b);
      return b;
    });
    head.appendChild(seg);
    el.all = node('button', 'akc-inbox-all', 'Mark all read');
    el.all.type = 'button';
    el.all.addEventListener('click', markAll);
    head.appendChild(el.all);
    el.gear = node('button', 'akc-inbox-gear', '⚙');
    el.gear.type = 'button';
    el.gear.setAttribute('aria-label', 'Notification preferences');
    el.gear.setAttribute('aria-pressed', 'false');
    el.gear.addEventListener('click', function () { if (state.view === 'prefs') load(); else showPrefs(); });
    head.appendChild(el.gear);
    el.list = node('div', 'akc-inbox-list');
    el.list.setAttribute('aria-live', 'polite');
    el.panel.appendChild(head);
    el.panel.appendChild(el.list);

    wrap.appendChild(el.btn);
    (host ? (host.querySelector(ACTIONS) || host) : document.body).appendChild(wrap);
    document.body.appendChild(el.panel);

    el.btn.addEventListener('click', function () { if (state.open) close(); else open(); });
    document.addEventListener('mousedown', function (e) {
      if (state.open && !wrap.contains(e.target) && !el.panel.contains(e.target)) close();
    });
    window.addEventListener('resize', function () { if (state.open) place(); });
    window.addEventListener('scroll', function () { if (state.open) place(); }, true);
    document.addEventListener('keydown', function (e) {
      if (state.open && e.key === 'Escape') { close(); el.btn.focus(); }
    });
    document.addEventListener('visibilitychange', refreshCount);
    setInterval(refreshCount, POLL_MS);
    state.mounted = true;
  }

  function start() {
    var b = boot();
    // Who is signed in: the boot data, or session.get on a page without it (that route never fails, so a visitor
    // without a role costs one quiet call instead of a refused one).
    var who = b ? Promise.resolve(b.user || null) : run('session.get').then(null, function () { return null; });
    who.then(function (user) {
      if (!user || !user.role || user.role === 'none') return; // not signed in with a role
      run('notifications.list', { show: 'unread' }).then(function (list) {
        mount();
        state.items = list || [];
        setUnread(state.items.length);
      }, function () { /* no inbox for this visitor: the app has no Notifications module */ });
    });
  }

  window.AKC_INBOX = {
    open: open,
    close: close,
    refresh: refreshCount,
    status: function () { return { mounted: state.mounted, open: state.open, unread: state.unread }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
