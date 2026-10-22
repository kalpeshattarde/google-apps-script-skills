/* ==========================================================================
   App maker — the "New project" wizard, in its own file.
   Used by its own page (previews/app-maker.html, dist/gas-app-maker.html) and
   by the catalog's New project tab (previews/app.js → KitProject.mount).

   The plan comes from previews/planner.js over GAS_CATALOG.planner (facts read
   from the kit's files at build time); tests/planner.test.mjs keeps it equal to
   tools/create-app.mjs. The results are the project prompt (previews/brief.js,
   the same Markdown as create-app --brief and the new project's BRIEF.md), an
   answers file (.json) for create-app --answers, and the create-app commands.
   Nothing leaves the browser. DOM through UI.h, text through textContent.
   ========================================================================== */
(function (root) {
  'use strict';
  const h = UI.h;
  const STORE = 'pv-project';
  const DEF = { blueprint: 'starter', pages: null, home: '', name: '', company: '', color: '#0f766e', logo: '', locale: 'en-IN', currency: 'INR', timeZone: 'Asia/Kolkata', supportEmail: '', auth: '', standalone: false,
    agent: 'claude-plugin', detail: 'full', extras: [], tables: [], goal: '', users: '', data: '', rules: '', automations: '', integrations: '', done: '' };
  // The brief's free-text parts (PROMPT-GUIDE.md section 2). All optional: the prompt asks the agent to propose empty ones.
  const BRIEF = [
    ['goal', 'Goal', 'What the app is for and what version 1 must do.', ''],
    ['users', 'Users and where it runs', 'Who uses it, how many, phones or desktops.', 'e.g. 3 staff at the front desk on laptops; about 200 clients on phones'],
    ['data', 'Data', 'Your record types and main columns, rough size.', 'e.g. Clients: name, phone, plan, start date — about 500 now'],
    ['rules', 'Rules', 'Who may see, edit or approve what; business rules.', 'e.g. only managers change prices; no double booking'],
    ['automations', 'Automations', 'Schedules, reactions, messages, documents.', 'e.g. every day at 9 am, remind clients with a payment due in 3 days'],
    ['integrations', 'Integrations', 'Outside services and the accounts you already have.', 'e.g. Razorpay (test keys ready), WhatsApp Cloud API not set up yet'],
    ['done', 'Done when', 'One acceptance check per line.', 'e.g. I can add a booking from my phone']
  ];

  // ------------------------------------------------------------ small helpers
  function copyText(text, what) {
    const done = function () { UI.toast((what || 'Text') + ' copied to the clipboard', { type: 'success' }); };
    const fallback = function () {
      const ta = h('textarea', { style: { position: 'fixed', top: '-1000px', opacity: '0' } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else UI.toast('Copy blocked by the browser — select the text and press Ctrl+C.', { type: 'warning' });
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function copyBtn(getText, label, what, cls) {
    return h('button', { type: 'button', class: 'btn btn-sm ' + (cls || ''), on: { click: function () { copyText(getText(), what); } } }, UI.icon('copy'), label);
  }
  function themeButton() {
    const btn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Change theme' });
    const label = function () { UI.mount(btn, UI.icon(UI.theme.effective() === 'dark' ? 'moon' : 'sun'), h('span', null, 'Theme: ' + UI.theme.get())); };
    btn.addEventListener('click', function () { UI.theme.cycle(); label(); });
    document.addEventListener('themechange', label);
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', label);
    label();
    return btn;
  }
  const field = function (id, label, input, help, span) {
    input.id = id;
    return h('div', { class: 'field' + (span ? ' span-2' : '') }, h('label', { class: 'label', for: id }, label), input, help ? h('span', { class: 'help', id: id + '-help' }, help) : null);
  };
  const base = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
  const clone = function (x) { return JSON.parse(JSON.stringify(x)); };

  /**
   * Renders the wizard into `panel`.
   * opts.hashPrefix  '#project/' in the catalog (deep link #project/<Page>), '#' on the own page (#<Page>)
   * opts.fullPage    link to the app maker's own page (shown in the catalog), or null
   * opts.catalog     link back to the catalog (shown on the own page), or null
   */
  function mount(panel, opts) {
    opts = opts || {};
    const KP = root.KitPlanner, KB = root.KitBrief, D = root.GAS_CATALOG && root.GAS_CATALOG.planner;
    if (!KP || !KB || !D) { UI.mount(panel, UI.emptyState('Planner data missing', 'Run node tools/build-catalog.mjs in the kit folder, then reload.')); return; }
    const prefix = opts.hashPrefix || '#project/';
    const f = Object.assign({}, DEF, UI.storage.get(STORE, {}));
    ['extras', 'tables'].forEach(function (k) { if (!Array.isArray(f[k])) f[k] = []; });
    const bpOf = function (id) { return D.blueprints.filter(function (b) { return b.id === id; })[0] || D.blueprints[0]; };
    if (!D.blueprints.some(function (b) { return b.id === f.blueprint; })) f.blueprint = DEF.blueprint;
    const save = function () { UI.storage.set(STORE, f); };
    const pageNames = D.pages.map(function (p) { return p.name; });
    const pagesOf = function () { return (f.pages || bpOf(f.blueprint).pages).filter(function (n) { return pageNames.indexOf(n) !== -1; }); };

    // <prefix><Page> (e.g. from a component's "Start a project with this page"): make sure that page is in the plan.
    function applyHash() {
      if (location.hash.indexOf(prefix) !== 0) return;
      const want = decodeURIComponent(location.hash.slice(prefix.length).split('/')[0]);
      if (want && pageNames.indexOf(want) !== -1 && pagesOf().indexOf(want) === -1) { f.pages = pagesOf().concat([want]); save(); }
    }
    applyHash();

    const text = function (key, attrs) {
      const el = h('input', Object.assign({ class: 'input', type: 'text', autocomplete: 'off' }, attrs || {}));
      el.value = f[key] || '';
      el.addEventListener('input', function () { f[key] = el.value.trim(); save(); update(); });
      return el;
    };

    // Step 1: blueprint
    const bpList = h('div', { class: 'pv-bp-list', role: 'radiogroup', 'aria-label': 'Blueprint' });
    function renderBlueprints() {
      UI.mount(bpList, D.blueprints.map(function (b) {
        const input = h('input', { type: 'radio', name: 'pv-bp', value: b.id, checked: b.id === f.blueprint, on: { change: function () {
          f.blueprint = b.id; f.pages = null; f.home = ''; f.auth = ''; save();
          applyHash(); // keep the page a component link asked for
          renderBlueprints(); renderPages(); syncAuth(); syncPlaceholders(); update();
        } } });
        return h('label', { class: 'card pv-bp' + (b.id === f.blueprint ? ' is-selected' : '') }, input,
          h('span', null, h('strong', null, b.name), h('span', { class: 'muted small' }, b.summary), h('span', { class: 'small' }, b.pages.length + ' pages · sign-in: ' + b.auth)));
      }));
    }

    // Step 2: pages and home page
    const pagesBox = h('div', { class: 'stack-sm' });
    const homeSel = h('select', { class: 'select' });
    function renderPages() {
      const chosen = pagesOf();
      const sections = [];
      D.pages.forEach(function (p) { if (sections.indexOf(p.section) === -1) sections.push(p.section); });
      UI.mount(pagesBox, sections.map(function (sec) {
        return h('fieldset', { class: 'pv-fieldset' }, h('legend', { class: 'label' }, sec),
          h('div', { class: 'pv-checks' }, D.pages.filter(function (p) { return p.section === sec; }).map(function (p) {
            return h('label', { class: 'check' }, h('input', { type: 'checkbox', value: p.name, checked: chosen.indexOf(p.name) !== -1, on: { change: function (e) {
              const now = pagesOf().filter(function (n) { return n !== p.name; });
              if (e.target.checked) now.push(p.name);
              f.pages = now; // navigation order: the blueprint's, new pages at the end
              save(); renderHome(); update();
            } } }), h('span', null, p.title), p.minRole === 'none' ? h('span', { class: 'badge' }, 'public') : null);
          })));
      }), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () { f.pages = null; f.home = ''; save(); renderPages(); update(); } } }, 'Reset to the blueprint\'s pages')));
      renderHome();
    }
    function renderHome() {
      const chosen = pagesOf(), bp = bpOf(f.blueprint);
      if (f.home && chosen.indexOf(f.home) === -1) f.home = '';
      const def = chosen.indexOf(bp.home) !== -1 ? bp.home : chosen[0];
      UI.mount(homeSel, chosen.map(function (n) { return h('option', { value: n, selected: n === (f.home || def) }, n + (n === def ? ' (default)' : '')); }));
    }
    homeSel.addEventListener('change', function () { f.home = homeSel.value; save(); update(); });

    // Step 3: details
    const authSel = h('select', { class: 'select' }, [['google', 'Google accounts'], ['password', 'App accounts (ID + password)'], ['both', 'Both']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    function syncAuth() { authSel.value = f.auth || bpOf(f.blueprint).auth; }
    authSel.addEventListener('change', function () { f.auth = authSel.value === bpOf(f.blueprint).auth ? '' : authSel.value; save(); update(); });
    const color = h('input', { class: 'input pv-color', type: 'color' });
    color.value = /^#[0-9a-fA-F]{6}$/.test(f.color) ? f.color : DEF.color;
    color.addEventListener('input', function () { f.color = color.value; save(); update(); });
    const standalone = h('input', { type: 'checkbox', checked: !!f.standalone, on: { change: function (e) { f.standalone = e.target.checked; save(); update(); } } });
    const details = h('div', { class: 'form-grid' },
      field('pj-name', 'App name *', text('name', { placeholder: 'Acme CRM', maxlength: '60', required: true }), 'What people see in the header and tab title.'),
      field('pj-company', 'Company', text('company', { placeholder: 'Acme Ltd', maxlength: '120' }), 'On invoices, receipts and emails.'),
      field('pj-color', 'Brand colour', color, 'Readable shades are derived for light and dark themes.'),
      field('pj-logo', 'Logo URL', text('logo', { placeholder: 'https://…/logo.png', type: 'url' }), 'Optional. No link? Leave it empty: upload any photo later in Settings → Branding (it is resized to fit), or add the Images page to get a link for any picture.'),
      field('pj-locale', 'Locale', text('locale', { placeholder: 'en-IN' }), 'Number and date format, e.g. en-US, fr-FR.'),
      field('pj-currency', 'Currency', text('currency', { placeholder: 'INR', maxlength: '3' }), 'ISO 4217 code.'),
      field('pj-tz', 'Time zone', text('timeZone', { placeholder: 'Asia/Kolkata' }), 'IANA name for appsscript.json.'),
      field('pj-support', 'Support email', text('supportEmail', { placeholder: 'help@example.com', type: 'email' }), 'Optional; shown to users.'),
      field('pj-auth', 'How people sign in', authSel, 'App accounts let people without Google accounts sign in (the web app then runs as you, for anyone).'),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Spreadsheet'), h('label', { class: 'check' }, standalone, h('span', null, 'Standalone script (not bound to a spreadsheet)')), h('span', { class: 'help' }, 'Then set the Script Property SPREADSHEET_ID.')));

    // Step 4: own tables — new SCHEMAS entries create-app writes (rules: customTables in planner.js)
    const tablesBox = h('div', { class: 'stack' });
    const tablesNote = h('div', { 'aria-live': 'polite' });
    function renderTables() {
      const roleSel = function (t, k, label) {
        const sel = h('select', { class: 'select', 'aria-label': t.name ? label + ' role for ' + t.name : label + ' role' }, KP.TABLE_ROLES.map(function (r) { return h('option', { value: r }, r); }));
        sel.value = (t.access && t.access[k]) || { read: 'viewer', write: 'editor', delete: 'admin' }[k];
        sel.addEventListener('change', function () { t.access = Object.assign({ read: 'viewer', write: 'editor', delete: 'admin' }, t.access || {}); t.access[k] = sel.value; save(); update(); });
        return h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, label), sel);
      };
      UI.mount(tablesBox, f.tables.length ? f.tables.map(function (t, ti) {
        t.fields = Array.isArray(t.fields) ? t.fields : [];
        const name = h('input', { class: 'input', type: 'text', autocomplete: 'off', placeholder: 'WorkOrders', maxlength: '40', 'aria-label': 'Table name' });
        name.value = t.name || '';
        name.addEventListener('input', function () { t.name = name.value.trim(); save(); update(); });
        name.addEventListener('change', renderTables);
        const emails = t.fields.filter(function (x) { return x.type === 'email' && x.name; });
        const own = h('select', { class: 'select', 'aria-label': 'Customers see only their own rows' }, h('option', { value: '' }, 'No — by role only'), emails.map(function (x) { return h('option', { value: x.name }, 'Yes, by ' + x.name); }));
        own.value = emails.some(function (x) { return x.name === t.ownRows; }) ? t.ownRows : '';
        own.addEventListener('change', function () { t.ownRows = own.value; save(); update(); });
        const rows = t.fields.map(function (x, fi) {
          const fname = h('input', { class: 'input', type: 'text', autocomplete: 'off', placeholder: 'fullName', maxlength: '40', 'aria-label': 'Field name' });
          fname.value = x.name || '';
          fname.addEventListener('input', function () { x.name = fname.value.trim(); save(); update(); });
          fname.addEventListener('change', renderTables);
          const type = h('select', { class: 'select', 'aria-label': 'Type of ' + (x.name || 'field') }, KP.FIELD_TYPES.map(function (ty) { return h('option', { value: ty }, ty); }));
          type.value = x.type || 'string';
          type.addEventListener('change', function () { x.type = type.value; save(); renderTables(); update(); });
          const flag = function (k, label) {
            return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!x[k], on: { change: function (e) { x[k] = e.target.checked; save(); update(); } } }), h('span', { class: 'small' }, label));
          };
          let values = null;
          if (x.type === 'enum') {
            values = h('input', { class: 'input pv-tb-values', type: 'text', autocomplete: 'off', placeholder: 'Low, Medium, High', 'aria-label': 'Choices for ' + (x.name || 'field') });
            values.value = Array.isArray(x.values) ? x.values.join(', ') : (x.values || '');
            values.addEventListener('input', function () { x.values = values.value; save(); update(); });
          }
          return h('div', { class: 'pv-tb-field' }, fname, type, flag('required', 'Required'), flag('unique', 'Unique'), values || h('span', { class: 'pv-tb-gap', 'aria-hidden': 'true' }), // keeps the grid columns
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': 'Remove field ' + (x.name || fi + 1), on: { click: function () { t.fields.splice(fi, 1); save(); renderTables(); update(); } } }, UI.icon('x')));
        });
        return h('section', { class: 'card card-body stack-sm pv-tb', 'aria-label': 'Own table ' + (t.name || ti + 1) },
          h('div', { class: 'row-between' }, h('div', { class: 'field pv-tb-name' }, h('span', { class: 'label' }, 'Table name'), name),
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () { f.tables.splice(ti, 1); save(); renderTables(); update(); } } }, UI.icon('trash'), 'Remove table')),
          h('div', { class: 'pv-tb-access' }, roleSel(t, 'read', 'Read'), roleSel(t, 'write', 'Write'), roleSel(t, 'delete', 'Delete'),
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Customers see only their own rows'), own)),
          h('div', { class: 'stack-sm' }, h('span', { class: 'label' }, 'Fields'), h('span', { class: 'help', style: { margin: 0 } }, 'id, createdAt, updatedAt and archivedAt are added for you.'), rows,
            h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () { t.fields.push({ name: '', type: 'string' }); save(); renderTables(); update(); } } }, '+ Add field'))));
      }) : h('p', { class: 'muted small', style: { margin: 0 } }, 'None yet. The blueprint\'s tables cover most apps; add a table for a record type the kit has none for (work orders, vehicles, students…).'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () {
        f.tables.push({ name: '', fields: [{ name: 'name', type: 'string', required: true }], access: { read: 'viewer', write: 'editor', delete: 'admin' }, ownRows: '' });
        save(); renderTables(); update();
      } } }, '+ Add a table')));
    }

    // Step 5: describe it
    const areas = {};
    const describe = h('div', { class: 'form-grid' }, BRIEF.map(function (b) {
      const el = h('textarea', { class: 'textarea', rows: 2, maxlength: '2000', placeholder: b[3] });
      el.value = f[b[0]] || '';
      el.addEventListener('input', function () { f[b[0]] = el.value; save(); update(); });
      areas[b[0]] = el;
      return field('pj-b-' + b[0], b[1], el, b[2], b[0] === 'goal' || b[0] === 'done');
    }));
    function syncPlaceholders() { areas.goal.placeholder = 'Blueprint default: ' + bpOf(f.blueprint).summary; }
    const extrasBox = h('fieldset', { class: 'pv-fieldset' }, h('legend', { class: 'label' }, 'Also plan (kit templates beside the pages)'),
      h('div', { class: 'stack-sm' }, KB.extras.map(function (x) {
        return h('label', { class: 'check' }, h('input', { type: 'checkbox', value: x.id, checked: f.extras.indexOf(x.id) !== -1, on: { change: function (e) {
          f.extras = f.extras.filter(function (id) { return id !== x.id; });
          if (e.target.checked) f.extras.push(x.id);
          save(); update();
        } } }), h('span', null, h('strong', null, x.label), ' ', h('span', { class: 'muted small' }, x.what)));
      })));

    // Step 7: the project prompt
    const agentSel = h('select', { class: 'select' }, KB.agents.map(function (a) { return h('option', { value: a.id }, a.label); }));
    agentSel.value = f.agent;
    if (agentSel.value !== f.agent) { f.agent = DEF.agent; agentSel.value = DEF.agent; }
    agentSel.addEventListener('change', function () { f.agent = agentSel.value; save(); update(); });
    const detailSel = h('select', { class: 'select' }, h('option', { value: 'full' }, 'Full (table fields, page rules)'), h('option', { value: 'short' }, 'Short (names only)'));
    detailSel.value = f.detail === 'short' ? 'short' : 'full';
    detailSel.addEventListener('change', function () { f.detail = detailSel.value; save(); update(); });
    const briefBox = h('pre', { class: 'code-block pv-brief', tabindex: '0', 'aria-label': 'Project prompt (Markdown)' });
    const briefInfo = h('span', { class: 'muted small', 'aria-live': 'polite' });
    let briefText = '', lastPlan = null;
    const downloadBtn = h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () {
      if (!briefText) return;
      UI.download(KB.fileName(f.name), briefText, 'text/markdown;charset=utf-8');
      UI.toast('Saved ' + KB.fileName(f.name), { type: 'success' });
    } } }, UI.icon('download'), 'Download .md');

    // Answers: save the choices as JSON (create-app --answers), load them (or a prompt .md) back
    function answersNow() {
      return KB.answers(Object.assign({}, f, { pages: pagesOf(), home: f.home || undefined, auth: f.auth || bpOf(f.blueprint).auth,
        tables: lastPlan ? lastPlan.options.tables : f.tables }));
    }
    const saveAnswers = h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () {
      UI.download(KB.answersName(f.name), JSON.stringify(answersNow(), null, 2) + '\n', 'application/json;charset=utf-8');
      UI.toast('Saved ' + KB.answersName(f.name) + ' — put it in the kit folder for create-app --answers', { type: 'success' });
    } } }, UI.icon('download'), 'Save answers (.json)');
    const fileIn = h('input', { type: 'file', accept: '.json,.md,application/json,text/markdown', hidden: true, 'aria-label': 'Answers file' });
    fileIn.addEventListener('change', function () {
      const file = fileIn.files && fileIn.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onerror = function () { UI.toast('Could not read the file.', { type: 'danger' }); };
      reader.onload = function () { load(String(reader.result)); fileIn.value = ''; };
      reader.readAsText(file);
    });
    function load(textOrObject) {
      let a;
      try {
        a = KB.readAnswers(textOrObject);
        if (a.blueprint && !D.blueprints.some(function (b) { return b.id === a.blueprint; })) throw new Error('Answers: unknown blueprint "' + a.blueprint + '".');
      } catch (e) { UI.toast(e.message, { type: 'danger' }); return false; }
      const next = Object.assign({}, DEF, clone(a));
      const bp = bpOf(next.blueprint);
      if (next.pages && next.pages.join(',') === bp.pages.join(',')) next.pages = null;
      if (next.auth === bp.auth) next.auth = '';
      if (next.home === bp.home) next.home = '';
      UI.storage.set(STORE, next);
      mount(panel, opts);
      UI.toast('Loaded the answers' + (next.name ? ' for ' + next.name : ''), { type: 'success' });
      return true;
    }
    const loadBtn = h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () { fileIn.click(); } } }, UI.icon('upload'), 'Load answers…');
    const resetBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () {
      UI.confirm({ title: 'Start over?', message: 'This clears every answer in the app maker (save them first if you want to keep them).', confirmText: 'Start over', danger: true })
        .then(function (yes) { if (yes) { UI.storage.set(STORE, clone(DEF)); mount(panel, opts); } });
    } } }, 'Start over');

    // Step 6: review; step 8: commands
    const review = h('div', { class: 'stack' });
    const cmdBox = h('pre', { class: 'code-block pv-cmd', 'aria-live': 'polite' });
    const cmdNote = h('p', { class: 'muted small', style: { margin: 0 } });
    const problems = function () {
      const out = [];
      if (!f.name) out.push('Give the app a name.');
      else if (f.name.length > 60 || /[<>]/.test(f.name)) out.push('App name: at most 60 characters, no < or >.');
      if (f.logo && !/^https:\/\/[^\s"'<>]+$/i.test(f.logo)) out.push('Logo: an https:// image URL.');
      if (f.locale && !/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/.test(f.locale)) out.push('Locale: a tag such as en-IN, en-US or fr-FR.');
      if (f.currency && !/^[A-Z]{3}$/.test(f.currency)) out.push('Currency: three capital letters, e.g. INR, USD, EUR.');
      if (f.timeZone) { try { new Intl.DateTimeFormat('en', { timeZone: f.timeZone }); } catch (e) { out.push('Time zone: an IANA name such as Asia/Kolkata.'); } }
      if (f.supportEmail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(f.supportEmail)) out.push('Support email: a valid address.');
      if (!pagesOf().length) out.push('Choose at least one page.');
      return out;
    };
    const chips = function (list, mono) { return list.length ? h('div', { class: 'pv-chips' }, list.map(function (x) { return h(mono ? 'code' : 'span', { class: 'pv-chip' }, x); })) : h('span', { class: 'muted small' }, 'None'); };
    const block = function (title, help, body) { return h('section', { class: 'pv-review-block' }, h('h3', null, title), help ? h('p', { class: 'muted small' }, help) : null, body); };
    function update() {
      const bad = problems();
      let plan = null, err = '';
      const chosen = pagesOf();
      if (chosen.length) {
        try { plan = KP.plan(D, { blueprint: f.blueprint, pages: chosen, home: f.home || undefined, auth: f.auth || undefined, standalone: f.standalone, tables: f.tables }); }
        catch (e) { err = e.message; }
      }
      lastPlan = plan;
      const own = plan ? plan.options.tables : [];
      const form = { blueprint: f.blueprint, name: f.name || 'My app', company: f.company, color: f.color, logo: f.logo, locale: f.locale, currency: f.currency, timeZone: f.timeZone,
        supportEmail: f.supportEmail, auth: f.auth || undefined, pages: chosen, home: f.home || undefined, standalone: f.standalone, tables: f.tables };
      const answersFile = own.length ? KB.answersName(f.name) : '';
      const cmd = KP.command(D, Object.assign({}, form, { answersFile: answersFile }));
      UI.mount(cmdBox, '# 1. See the plan without writing anything\n' + cmd + ' --dry-run\n\n# 2. Write the project folder (with BRIEF.md, the project prompt)\n' + cmd);
      cmdNote.textContent = answersFile
        ? 'Your own tables travel in the answers file: press "Save answers (.json)" and put ' + answersFile + ' in the kit folder first. Then follow the README in the new folder.'
        : 'Then follow BRIEF.md and the README in the new folder: run its tests, clasp push, setupDatabase(), deploy. To try it first on your computer: node tools/gas-local.mjs serve --project <the new folder>.';
      briefText = plan ? KB.markdown(D, plan, Object.assign({}, form, { agent: f.agent, detail: f.detail, extras: f.extras,
        goal: f.goal, users: f.users, data: f.data, rules: f.rules, automations: f.automations, integrations: f.integrations, done: f.done })) : '';
      UI.mount(briefBox, briefText || 'Nothing to show yet: fix the problem shown in step 6 (What you get).');
      briefInfo.textContent = briefText ? briefText.split('\n').length + ' lines · ' + KB.fileName(f.name) : '';
      downloadBtn.disabled = !briefText;
      UI.mount(tablesNote, err && /^(Table |Own tables)/.test(err) ? h('div', { class: 'alert alert-danger', role: 'alert' }, h('span', { class: 'alert-icon' }, '!'), h('span', null, err)) : null);
      const notes = [];
      if (bad.length) notes.push(h('div', { class: 'alert alert-warning', role: 'status' }, h('span', { class: 'alert-icon' }, '!'), h('div', null, h('strong', null, 'Before you run it'), h('ul', { class: 'pv-tight' }, bad.map(function (b) { return h('li', null, b); })))));
      if (err) notes.push(h('div', { class: 'alert alert-danger', role: 'alert' }, h('span', { class: 'alert-icon' }, '!'), h('span', null, err)));
      if (!plan) { UI.mount(review, notes); return; }
      const o = plan.options;
      const toBuild = own.map(function (t) { return 'A page for ' + t.name + ' (copy the Customers page; the records.* routes already serve the table)'; }).concat(bpOf(f.blueprint).toBuild || []);
      UI.mount(review, notes,
        h('div', { class: 'pv-stats' }, [['Pages', o.pages.length], ['Server modules', plan.modules.length], ['Tables', plan.tables.length], ['Google permissions', plan.scopes.length], ['Script Properties', plan.properties.required.length + plan.properties.optional.length], ['Triggers', plan.triggers.length]].map(function (s) {
          return h('div', { class: 'card pv-stat' }, h('strong', null, String(s[1])), h('span', { class: 'muted small' }, s[0]));
        })),
        block('Deployment', 'Web app settings written to appsscript.json.', h('p', { class: 'small', style: { margin: 0 } }, 'Sign-in: ', h('strong', null, o.auth), ' · execute as ', h('code', null, o.executeAs), ' · access ', h('code', null, o.access), ' · home page ', h('strong', null, o.home), o.standalone ? ' · standalone' : ' · bound to a spreadsheet')),
        block('Server files', 'Copied unchanged from the kit (Config.gs, Schemas.gs and AppRoutes.gs are written for this app).', chips(plan.backend.concat(plan.modules, plan.integrations).map(base), true)),
        block('Spreadsheet tables', 'Created by setupDatabase().' + (own.length ? ' Your own: ' + own.map(function (t) { return t.name; }).join(', ') + '.' : ''), chips(plan.tables)),
        block('Google permissions (OAuth scopes)', 'People are asked to allow exactly these the first time.', chips(plan.scopes.map(function (s) { return s.replace('https://www.googleapis.com/auth/', ''); }), true)),
        block('Script Properties to set', 'Project Settings → Script properties (secrets can also be set in the app\'s Settings → Integrations).',
          h('div', { class: 'stack-sm' }, h('div', null, h('span', { class: 'small' }, 'Needed by included features: '), chips(plan.properties.required, true)), h('div', null, h('span', { class: 'small' }, 'Optional: '), chips(plan.properties.optional, true)))),
        block('Triggers', 'Installed by installTriggers(), run from the account that should own automations.', chips(plan.triggers, true)),
        toBuild.length ? block('Usually still to build', 'Screens the kit has no page for yet — the project prompt lists them for your agent.', h('ul', { class: 'pv-tight' }, toBuild.map(function (t) { return h('li', { class: 'small' }, t); }))) : null);
    }

    const step = function (n, title, body, tools) {
      return h('section', { class: 'card card-body stack-sm', 'aria-labelledby': 'pj-h' + n },
        tools ? h('div', { class: 'row-between' }, h('h2', { id: 'pj-h' + n, class: 'pv-step-h' }, n + '. ' + title), tools) : h('h2', { id: 'pj-h' + n, class: 'pv-step-h' }, n + '. ' + title), body);
    };
    UI.mount(panel, h('div', { class: 'stack pv-maker' },
      h('div', { class: 'row-between pv-maker-top' },
        h('p', { class: 'pv-section-intro', style: { margin: 0 } }, 'Make a new branded Apps Script app from the kit: choose a blueprint and pages, add your company details and your own tables, and describe what the app must do. The plan is worked out from the kit\'s own files — the same way tools/create-app.mjs does it — so you see the Google permissions and settings before anything is created. You get a project prompt (Markdown) for your AI coding agent, an answers file, and the commands to create the project. Nothing leaves this browser.'),
        h('div', { class: 'row pv-maker-tools' }, opts.fullPage ? h('a', { class: 'btn btn-sm', href: opts.fullPage }, 'Open on its own page') : null,
          opts.catalog ? h('a', { class: 'btn btn-sm btn-ghost', href: opts.catalog }, 'Component catalog') : null, loadBtn, saveAnswers, resetBtn, fileIn)),
      step(1, 'Blueprint', bpList),
      step(2, 'Pages', h('div', { class: 'stack-sm' }, pagesBox, field('pj-home', 'Home page', homeSel, 'The page the web app opens.'))),
      step(3, 'Your app', details),
      step(4, 'Your own tables', h('div', { class: 'stack-sm' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'Optional. New tables create-app writes into src/Schemas.gs (setupDatabase makes their sheets; the records.* routes serve them with the roles you set). They travel in the answers file.'), tablesNote, tablesBox)),
      step(5, 'Describe it', h('div', { class: 'stack-sm' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'All optional. Whatever you leave empty, the prompt asks your agent to propose and check with you.'), describe, extrasBox)),
      step(6, 'What you get', review),
      step(7, 'Project prompt', h('div', { class: 'stack-sm' },
        h('p', { class: 'muted small', style: { margin: 0 } }, 'A build brief for an AI coding agent: your answers, every page with its server actions and rules, the tables and their fields, permissions, settings, the build steps with exact commands, the skills in order and the checks for "done". Paste it into your agent opened in the kit folder. create-app also writes it into the new project as BRIEF.md.'),
        h('div', { class: 'form-grid' }, field('pj-agent', 'Your AI agent', agentSel, 'Sets the first line: how this agent starts a kit skill.'), field('pj-detail', 'Detail', detailSel)),
        briefInfo, briefBox), h('div', { class: 'row' }, copyBtn(function () { return briefText; }, 'Copy prompt', 'Project prompt', 'btn-primary'), downloadBtn)),
      step(8, 'Or create it yourself', h('div', { class: 'stack-sm' }, cmdBox, cmdNote), copyBtn(function () { return cmdBox.textContent; }, 'Copy commands', 'Commands'))));
    renderBlueprints(); renderPages(); syncAuth(); renderTables(); syncPlaceholders(); update();

    if (panel._kpHash) window.removeEventListener('hashchange', panel._kpHash); // mount() runs again after Load / Start over
    panel._kpHash = function () { if (location.hash.indexOf(prefix) === 0) { applyHash(); renderPages(); update(); } };
    window.addEventListener('hashchange', panel._kpHash);
    return { load: load, answers: answersNow, prompt: function () { return briefText; } };
  }

  root.KitProject = { mount: mount, themeButton: themeButton };

  // The app maker's own page (previews/app-maker.html, dist/gas-app-maker.html)
  if (document.body && document.body.getAttribute('data-page') === 'app-maker') {
    UI.mount(document.getElementById('theme-slot'), themeButton());
    const catalog = document.body.getAttribute('data-catalog') || 'index.html';
    root.KitProjectPage = mount(document.getElementById('maker'), { hashPrefix: '#', catalog: catalog });
  }
})(window);
