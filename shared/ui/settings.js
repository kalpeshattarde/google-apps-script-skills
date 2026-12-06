/* AKcelerateHQ business settings: a header button, for admins only, that opens the business's own details: the name
   its customers see, address, tax ID, e-mail sender and brand colour. Shared by every kit app. Edit it only here
   (shared/ui/settings.js), then run: npm run shared:sync.

   Server side: the shared Settings module (routes settings.get and settings.save, admin only). It validates every
   value and keeps it in Script Properties; Branding, Messaging and businessName_() read them, so messages, e-mails
   and documents use the new details at once. A page with its own screen for these settings turns the button off
   with the body attribute data-akc-settings="off".
   Other shared panels may add a button to the dialog's header: window.AKC_SETTINGS_LINKS.push({ label, title,
   onClick }) (automations.js does, for phones, where the page header has no room for another button).

   Rules for this file:
   - Never write the less-than character, not even in a comment. The page is an Apps Script template (where it
     opens a scriptlet) and the preview builder looks for tags in the page. Compare with the operands swapped.
   - Text from the server goes in as text or as an input's value, never as markup.
   - Only the fields the admin changed are sent: an untouched default (the app's name from its code, the brand
     colour) is never frozen into a Script Property. */
(function () {
  'use strict';
  if (window.AKC_SETTINGS) return; // one per page

  var HEADERS = ['.top-header', '.app-header', '.topbar', 'header.top', '.top', 'header'];
  var ACTIONS = '.top-right, .header-actions, .top-actions, .header-right';
  var FIELDS = [
    { key: 'businessName', label: 'Business name', hint: 'What your customers see in messages, e-mails and documents.', type: 'text', max: 120, required: true },
    { key: 'appName', label: 'App name', hint: 'The title of these pages and of the spreadsheet menu.', type: 'text', max: 60 },
    { key: 'companyAddress', label: 'Address', type: 'textarea', max: 300 },
    { key: 'taxId', label: 'GSTIN / tax ID', type: 'text', max: 40 },
    { key: 'supportEmail', label: 'Support e-mail', hint: 'Where customers can write to you.', type: 'email' },
    { key: 'senderName', label: 'E-mail sender name', hint: 'The name your e-mails come from.', type: 'text', max: 80 },
    { key: 'replyTo', label: 'Reply-to e-mail', hint: 'Where replies to your e-mails go.', type: 'email' },
    { key: 'brandColor', label: 'Brand colour', hint: 'Reload the page after saving to see it.', type: 'color' }
  ];
  var state = { mounted: false, open: false, loaded: {}, appName: '' };
  var el = {};

  var CSS = [
    '.akc-settings{position:relative;display:inline-flex;align-items:center;margin-left:8px;flex:0 0 auto}',
    '.akc-settings.akc-floating{position:fixed;top:12px;right:64px;z-index:1000;margin:0}',
    '.akc-settings-btn{width:38px;height:38px;border-radius:999px;border:1px solid var(--ak-line,#e3e8f2);background:var(--ak-surface,#fff);' +
      'color:var(--ak-ink,#0b1220);font-size:18px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;' +
      'padding:0;box-shadow:var(--ak-shadow-1,0 1px 2px rgba(16,24,40,.06))}',
    '.akc-settings-btn:hover{border-color:var(--ak-brand-line,#c7d2fe)}',
    '.akc-settings-btn:focus-visible,.akc-settings-dialog :focus-visible{outline:2px solid var(--ak-brand,#4f46e5);outline-offset:2px}',
    '.akc-settings-backdrop{position:fixed;inset:0;z-index:10001;background:rgba(8,12,28,.48);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}',
    '.akc-settings-backdrop[hidden]{display:none}',
    '.akc-settings-dialog{width:min(560px,100%,calc(100vw - 24px));background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);border:1px solid var(--ak-line,#e3e8f2);' +
      'border-radius:var(--ak-radius,16px);box-shadow:var(--ak-shadow-3,0 28px 70px -18px rgba(8,12,28,.45));text-align:left;font-size:14px}',
    '.akc-settings-head{display:flex;align-items:center;gap:8px;padding:16px 20px;border-bottom:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-settings-head h2{flex:1;margin:0;font-size:17px}',
    '.akc-settings-links{display:flex;gap:6px;flex-wrap:wrap}',
    // A page wider than the phone widens this fixed backdrop too: on a phone the dialog keeps to the screen's left edge.
    '@media (max-width:640px){.akc-settings-backdrop{justify-content:flex-start}}',
    '.akc-settings-link{border:1px solid var(--ak-line,#e3e8f2);background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);border-radius:999px;padding:4px 11px;cursor:pointer;font:inherit;font-size:13px}',
    '.akc-settings-x{border:0;background:transparent;color:var(--ak-muted,#64748b);font-size:22px;line-height:1;cursor:pointer;padding:2px 6px}',
    '.akc-settings-body{padding:14px 20px 4px}',
    '.akc-settings-intro{margin:0 0 12px;color:var(--ak-ink-2,#334155)}',
    '.akc-settings-field{margin-bottom:12px}',
    '.akc-settings-field label{display:block;font-weight:600;margin-bottom:4px}',
    '.akc-settings-field label b{color:#e11d48;font-weight:700}',
    '.akc-settings-field input,.akc-settings-field textarea{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--ak-line-strong,#cbd3e3);' +
      'border-radius:10px;background:var(--ak-surface,#fff);color:inherit;font:inherit}',
    '.akc-settings-field textarea{min-height:64px;resize:vertical}',
    '.akc-settings-field input[type="color"]{width:72px;height:38px;padding:3px;cursor:pointer}',
    '.akc-settings-field .akc-hint{margin-top:3px;color:var(--ak-muted,#64748b);font-size:12px}',
    '.akc-settings-field .akc-error{margin-top:3px;color:#e11d48;font-size:12px}',
    '.akc-settings-field .akc-error:empty{display:none}',
    '.akc-settings-field.akc-invalid input,.akc-settings-field.akc-invalid textarea{border-color:#e11d48}',
    '.akc-settings-foot{display:flex;align-items:center;gap:8px;padding:12px 20px 16px;border-top:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-settings-foot span{flex:1;color:var(--ak-muted,#64748b);font-size:13px}',
    '.akc-settings-cancel{border:1px solid var(--ak-line,#e3e8f2);background:transparent;color:inherit;border-radius:999px;padding:7px 14px;cursor:pointer;font:inherit}',
    '.akc-settings-save{border:0;background:var(--ak-brand-strong,#4338ca);color:#fff;border-radius:999px;padding:8px 18px;cursor:pointer;font:inherit;font-weight:600}',
    '.akc-settings-save[disabled]{opacity:.6;cursor:default}'
  ].join('\n');

  /** One server route through the page's google.script.run, as a promise of its data (errors keep their details). */
  function run(action, payload) {
    return new Promise(function (resolve, reject) {
      var r = window.google && window.google.script && window.google.script.run;
      if (!r) { reject(new Error('Not connected to the server.')); return; }
      r.withSuccessHandler(function (res) {
        if (res && res.ok) { resolve(res.data); return; }
        var e = new Error((res && res.error && res.error.message) || 'Something went wrong.');
        e.details = res && res.error && res.error.details;
        reject(e);
      }).withFailureHandler(function (err) {
        reject(err instanceof Error ? err : new Error(String(err && err.message || err)));
      }).api(action, payload || {});
    });
  }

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

  function message(err) {
    return err && err.message ? err.message : '';
  }

  function setStatus(text) {
    el.status.textContent = text || '';
  }

  function setBusy(busy) {
    el.save.disabled = !!busy;
  }

  function clearErrors() {
    FIELDS.forEach(function (f) {
      f.error.textContent = '';
      f.box.classList.remove('akc-invalid');
    });
  }

  function showError(key, text) {
    var f = FIELDS.filter(function (x) { return x.key === key; })[0];
    if (!f) return;
    f.error.textContent = String(text || 'Check this value.');
    f.box.classList.add('akc-invalid');
  }

  /** The values as the form shows them. Until a business name is saved the server answers with the app's own name:
      that is never offered as the business's name. */
  function fill(values, appName) {
    state.loaded = {};
    FIELDS.forEach(function (f) {
      var v = values && values[f.key];
      v = v === null || v === undefined ? '' : String(v);
      if (f.key === 'businessName' && v === appName) v = '';
      if (f.type === 'color') v = /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : '#4f46e5';
      f.input.value = v;
      state.loaded[f.key] = v;
    });
  }

  /** The buttons other shared panels registered (window.AKC_SETTINGS_LINKS), read at each open. */
  function renderLinks() {
    el.links.replaceChildren();
    (window.AKC_SETTINGS_LINKS || []).forEach(function (l) {
      if (!l || typeof l.onClick !== 'function') return;
      var b = node('button', 'akc-settings-link', l.label);
      b.type = 'button';
      if (l.title) b.title = l.title;
      b.addEventListener('click', function () { close(); l.onClick(); });
      el.links.appendChild(b);
    });
  }

  function open() {
    if (!state.mounted || state.open) return;
    state.open = true;
    renderLinks();
    el.backdrop.hidden = false;
    el.btn.setAttribute('aria-expanded', 'true');
    clearErrors();
    setBusy(true);
    setStatus('Loading…');
    run('settings.get').then(function (res) {
      if (!state.open) return;
      state.appName = (res && res.brand && res.brand.appName) || '';
      fill(res && res.values, state.appName);
      setBusy(false);
      setStatus('');
      FIELDS[0].input.focus();
    }, function (err) {
      setStatus('Could not load the settings. ' + message(err));
    });
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    el.backdrop.hidden = true;
    el.btn.setAttribute('aria-expanded', 'false');
    el.btn.focus();
  }

  function save() {
    clearErrors();
    var values = {};
    FIELDS.forEach(function (f) {
      var v = f.type === 'color' ? f.input.value.toLowerCase() : f.input.value.trim();
      if (v !== state.loaded[f.key]) values[f.key] = v;
    });
    var changed = Object.keys(values);
    if (!changed.length) { setStatus('Nothing changed.'); return; }
    if (Object.prototype.hasOwnProperty.call(values, 'businessName') && !values.businessName) {
      showError('businessName', 'Required.');
      setStatus('Please fix the highlighted field.');
      return;
    }
    setBusy(true);
    setStatus('Saving…');
    run('settings.save', { values: values }).then(function (saved) {
      if (values.appName) state.appName = values.appName;
      fill(saved, state.appName || '');
      // The server's answer gives back defaults for empty fields; what the admin typed is what the form keeps.
      changed.forEach(function (k) {
        var f = FIELDS.filter(function (x) { return x.key === k; })[0];
        if (f && f.type !== 'color') { f.input.value = values[k]; state.loaded[k] = values[k]; }
      });
      setBusy(false);
      setStatus(values.brandColor ? 'Saved. Reload the page to see the new colour.' : 'Saved. Messages, e-mails and documents use these details now.');
    }, function (err) {
      setBusy(false);
      if (err && err.details && typeof err.details === 'object') Object.keys(err.details).forEach(function (k) { showError(k, err.details[k]); });
      setStatus(message(err) || 'Not saved.');
    });
  }

  function field(f) {
    var box = node('div', 'akc-settings-field');
    var id = 'akc-settings-' + f.key;
    var label = node('label', '', f.label);
    label.setAttribute('for', id);
    if (f.required) { label.appendChild(document.createTextNode(' ')); label.appendChild(node('b', '', '*')); }
    var input = node(f.type === 'textarea' ? 'textarea' : 'input');
    input.id = id;
    input.name = f.key;
    if (f.type !== 'textarea') input.type = f.type === 'color' ? 'color' : f.type === 'email' ? 'email' : 'text';
    if (f.max) input.maxLength = f.max;
    if (f.required) input.setAttribute('aria-required', 'true');
    if (f.key === 'businessName') input.placeholder = 'Your business name';
    var error = node('div', 'akc-error');
    error.id = id + '-error';
    error.setAttribute('aria-live', 'polite');
    var described = [error.id];
    box.appendChild(label);
    box.appendChild(input);
    if (f.hint) {
      var hint = node('div', 'akc-hint', f.hint);
      hint.id = id + '-hint';
      described.unshift(hint.id);
      box.appendChild(hint);
    }
    box.appendChild(error);
    input.setAttribute('aria-describedby', described.join(' '));
    f.box = box;
    f.input = input;
    f.error = error;
    return box;
  }

  function mount() {
    if (state.mounted) return;
    if (!document.getElementById('akc-settings-style')) {
      var style = node('style', '', CSS);
      style.id = 'akc-settings-style';
      document.head.appendChild(style);
    }
    var host = null;
    for (var i = 0; HEADERS.length > i && !host; i++) host = document.querySelector(HEADERS[i]);
    var wrap = node('div', 'akc-settings' + (host ? '' : ' akc-floating'));
    wrap.id = 'akc-settings-ui'; // not 'akc-settings': that is the id of this script's own block in the page
    el.btn = node('button', 'akc-settings-btn', '⚙');
    el.btn.type = 'button';
    el.btn.title = 'Business settings';
    el.btn.setAttribute('aria-label', 'Business settings');
    el.btn.setAttribute('aria-haspopup', 'dialog');
    el.btn.setAttribute('aria-expanded', 'false');
    wrap.appendChild(el.btn);
    var parent = host ? (host.querySelector(ACTIONS) || host) : document.body;
    var bell = document.getElementById('akc-inbox-ui');
    if (bell && bell.parentNode === parent) parent.insertBefore(wrap, bell);
    else parent.appendChild(wrap);

    el.backdrop = node('div', 'akc-settings-backdrop');
    el.backdrop.hidden = true;
    var dialog = node('form', 'akc-settings-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'akc-settings-title');
    dialog.noValidate = true;
    var head = node('div', 'akc-settings-head');
    var title = node('h2', '', 'Business settings');
    title.id = 'akc-settings-title';
    var x = node('button', 'akc-settings-x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', close);
    el.links = node('div', 'akc-settings-links');
    head.appendChild(title);
    head.appendChild(el.links);
    head.appendChild(x);
    var body = node('div', 'akc-settings-body');
    body.appendChild(node('p', 'akc-settings-intro', 'Your own details: your customers see these in messages, e-mails and documents.'));
    FIELDS.forEach(function (f) { body.appendChild(field(f)); });
    var foot = node('div', 'akc-settings-foot');
    el.status = node('span');
    el.status.setAttribute('aria-live', 'polite');
    var cancel = node('button', 'akc-settings-cancel', 'Close');
    cancel.type = 'button';
    cancel.addEventListener('click', close);
    el.save = node('button', 'akc-settings-save', 'Save');
    el.save.type = 'submit';
    foot.appendChild(el.status);
    foot.appendChild(cancel);
    foot.appendChild(el.save);
    dialog.appendChild(head);
    dialog.appendChild(body);
    dialog.appendChild(foot);
    dialog.addEventListener('submit', function (e) { e.preventDefault(); save(); });
    el.backdrop.appendChild(dialog);
    document.body.appendChild(el.backdrop);

    el.btn.addEventListener('click', open);
    el.backdrop.addEventListener('mousedown', function (e) { if (e.target === el.backdrop) close(); });
    document.addEventListener('keydown', function (e) { if (state.open && e.key === 'Escape') close(); });
    state.mounted = true;
  }

  function start() {
    if (document.body && document.body.getAttribute('data-akc-settings') === 'off') return; // the page has its own screen
    var b = boot();
    var who = b ? Promise.resolve(b.user || null) : run('session.get').then(null, function () { return null; });
    who.then(function (user) { if (user && user.role === 'admin') mount(); });
  }

  window.AKC_SETTINGS = {
    open: open,
    close: close,
    status: function () { return { mounted: state.mounted, open: state.open }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
