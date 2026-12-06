/* ==========================================================================
   App maker — the "New project" wizard, in its own file.
   Used by its own page (previews/app-maker.html, dist/gas-app-maker.html) and
   by the catalog's New project tab (previews/app.js → KitProject.mount).

   The plan comes from previews/planner.js over GAS_CATALOG.planner (facts read
   from the kit's files at build time); tests/planner.test.mjs keeps it equal to
   tools/create-app.mjs. The results are the project prompt (previews/brief.js,
   the same Markdown as create-app --brief and the new project's BRIEF.md), an
   answers file (.json) for create-app --answers, and the create-app commands.
   Several projects are kept in this browser (localStorage); nothing leaves it.
   DOM through UI.h, text through textContent.
   ========================================================================== */
(function (root) {
  'use strict';
  const h = UI.h;
  const STORE = 'pv-projects', LEGACY = 'pv-project', PREFS = 'pv-maker-ui';
  // mode '' = guided (the default); access/executeAs '' = what the sign-in mode implies.
  const DEF = { blueprint: 'starter', pages: null, home: '', name: '', company: '', color: '#0f766e', logo: '', locale: 'en-IN', currency: 'INR', timeZone: 'Asia/Kolkata', supportEmail: '',
    auth: '', access: '', executeAs: '', standalone: false, agent: 'claude-plugin', detail: 'full', mode: '', extras: [], add: [], tables: [], pageSettings: {},
    goal: '', users: '', data: '', rules: '', automations: '', integrations: '', done: '', nonGoals: '', design: '' };
  // The brief's free-text parts (PROMPT-GUIDE.md section 2). All optional: the prompt asks the agent to propose empty ones.
  const BRIEF = [
    ['goal', 'Goal', 'What the app is for and what version 1 must do.', ''],
    ['users', 'Users and where it runs', 'Who uses it, how many, phones or desktops.', 'e.g. 3 staff at the front desk on laptops; about 200 clients on phones'],
    ['data', 'Data', 'Your record types and main columns, rough size.', 'e.g. Clients: name, phone, plan, start date — about 500 now'],
    ['rules', 'Rules', 'Who may see, edit or approve what; business rules.', 'e.g. only managers change prices; no double booking'],
    ['automations', 'Automations', 'Schedules, reactions, messages, documents.', 'e.g. every day at 9 am, remind clients with a payment due in 3 days'],
    ['integrations', 'Integrations', 'Outside services and the accounts you already have.', 'e.g. Razorpay (test keys ready), WhatsApp Cloud API not set up yet'],
    ['done', 'Done when', 'One acceptance check per line.', 'e.g. I can add a booking from my phone'],
    ['nonGoals', 'Out of scope', 'What version 1 will not do, so the agent does not build it.', 'e.g. no invoicing; no mobile app; no reports yet'],
    ['design', 'Look and feel', 'Layout, density, wording, accessibility needs.', 'e.g. big buttons for the warehouse; plain words; works with one hand']
  ];
  // Kit files the plan can add (GAS_CATALOG.planner.addable): plain-language names for the checklist.
  const ADD_INFO = {
    Jobs: ['Server', 'Background jobs', 'Long work in checkpointed chunks that outlast the 6-minute limit.'],
    Triggers: ['Server', 'Trigger installer', 'Declare time and event triggers once; installTriggers() sets them up.'],
    Http: ['Server', 'HTTP client', 'UrlFetchApp with timeouts, retries and back-off for outside APIs.'],
    I18n: ['Server', 'Translations', 'Text in several languages, locale detection, number and currency formats.'],
    Migrations: ['Server', 'Schema migrations', 'Versioned changes and backfills for your sheets.'],
    EventBus: ['Server', 'Event bus', 'In-app events that other parts of the app listen to.'],
    WebhooksOut: ['Server', 'Outbound webhooks', 'Send signed (HMAC) events to other systems, with retries.'],
    DbSharding: ['Server', 'Sharding', 'Spread a large table over several spreadsheets.'],
    SheetsPower: ['Server', 'Sheets power tools', 'Pivot tables, charts and conditional formats from code.'],
    AiClient: ['Integrations', 'AI model client', 'Call Claude or Gemini (Vertex AI) for text tasks.'],
    AiTools: ['Integrations', 'AI tools', 'Let an AI model read and act on allowlisted tables.'],
    CalendarSync: ['Integrations', 'Google Calendar', 'Create events and check for clashes.'],
    DriveFiles: ['Integrations', 'Drive uploads', 'Safe uploads into one Drive folder.'],
    ExcelBridge: ['Integrations', 'Excel files', 'Convert between .xlsx files and Sheets.'],
    FormsBridge: ['Integrations', 'Google Forms', 'Create forms and take in their responses.'],
    GmailSync: ['Integrations', 'Gmail', 'Read and file Gmail threads (for example into tickets).'],
    Messaging: ['Integrations', 'Email + WhatsApp messages', 'Templated messages with daily quota guards.'],
    OAuth2Client: ['Integrations', 'OAuth 2.0 client', 'Sign in to outside APIs, with token refresh.'],
    PdfEngine: ['Integrations', 'PDF from HTML', 'Invoices, receipts and tickets as PDF files.'],
    Razorpay: ['Integrations', 'Razorpay', 'Payment links and payment checks (India).'],
    Reports: ['Integrations', 'Docs template → PDF', 'Fill a Google Docs template and export it.'],
    Shopify: ['Integrations', 'Shopify', 'Orders, stock changes and store webhooks.'],
    Slack: ['Integrations', 'Slack', 'Messages and approval cards in Slack.'],
    Stripe: ['Integrations', 'Stripe', 'Checkout, payments and refunds.'],
    Twilio: ['Integrations', 'Twilio SMS', 'Text messages and delivery status.'],
    WhatsApp: ['Integrations', 'WhatsApp Cloud API', 'Send template messages and receive webhooks.']
  };
  const f_ = function (name, type, more) { return Object.assign({ name: name, type: type }, more || {}); };
  // Starting points for "Your own tables" (each one passes the planner's rules; tests/browser.test.mjs plans them).
  const TABLE_TEMPLATES = [
    { label: 'Work orders', table: { name: 'WorkOrders', page: true, ownRows: 'customerEmail', fields: [f_('title', 'string', { required: true, max: 120 }), f_('customerEmail', 'email'), f_('address', 'string'),
      f_('priority', 'enum', { values: ['Low', 'Normal', 'Urgent'], default: 'Normal' }), f_('status', 'enum', { values: ['New', 'Scheduled', 'In progress', 'Done', 'Cancelled'], default: 'New' }),
      f_('scheduledFor', 'datetime'), f_('technician', 'email'), f_('hours', 'number', { min: 0, max: 24 }), f_('cost', 'money', { min: 0 }), f_('notes', 'text')] } },
    { label: 'Assets', table: { name: 'Assets', page: true, fields: [f_('tag', 'string', { required: true, unique: true, max: 40 }), f_('name', 'string', { required: true }),
      f_('category', 'enum', { values: ['Laptop', 'Phone', 'Monitor', 'Furniture', 'Other'], default: 'Other' }), f_('assignedTo', 'email'), f_('purchased', 'date'), f_('cost', 'money', { min: 0 }),
      f_('condition', 'enum', { values: ['New', 'Good', 'Fair', 'Broken'], default: 'Good' }), f_('notes', 'text')] } },
    { label: 'Vehicles', table: { name: 'Vehicles', page: true, fields: [f_('plate', 'string', { required: true, unique: true, max: 20 }), f_('model', 'string'), f_('seats', 'integer', { min: 1, max: 60 }),
      f_('driver', 'email'), f_('serviceDue', 'date'), f_('status', 'enum', { values: ['Available', 'In use', 'In service'], default: 'Available' })] } },
    { label: 'Students', table: { name: 'Students', page: true, ownRows: 'guardianEmail', fields: [f_('fullName', 'string', { required: true }), f_('className', 'string'), f_('guardianEmail', 'email'),
      f_('guardianPhone', 'phone'), f_('enrolled', 'date'), f_('status', 'enum', { values: ['Active', 'Left'], default: 'Active' })] } },
    { label: 'Projects', table: { name: 'Projects', page: true, fields: [f_('name', 'string', { required: true }), f_('clientEmail', 'email'), f_('owner', 'email'),
      f_('status', 'enum', { values: ['Planned', 'Active', 'On hold', 'Done'], default: 'Planned' }), f_('start', 'date'), f_('due', 'date'), f_('budget', 'money', { min: 0 }), f_('description', 'text')] } },
    { label: 'Suppliers', table: { name: 'Suppliers', page: true, fields: [f_('name', 'string', { required: true, unique: true }), f_('contact', 'string'), f_('email', 'email'), f_('phone', 'phone'),
      f_('website', 'url'), f_('category', 'string'), f_('rating', 'integer', { min: 1, max: 5 }), f_('notes', 'text')] } }
  ];
  const tpl = function (label) { return JSON.parse(JSON.stringify(TABLE_TEMPLATES.filter(function (t) { return t.label === label; })[0].table)); };
  // Whole example projects ("Start from an example"); each becomes a new project in this browser.
  const EXAMPLES = [
    { label: 'Field service: work orders', answers: { blueprint: 'starter', name: 'FixIt Field Service', company: 'FixIt Services Ltd', color: '#c2410c', tables: [tpl('Work orders')],
      pages: ['WorkOrders', 'Customers', 'Notifications', 'Users', 'Settings', 'Logs'], home: 'WorkOrders', pageSettings: { WorkOrders: { section: 'Work' } }, add: ['Messaging'],
      goal: 'Book, assign and close repair jobs. Customers see the status of their own jobs.', users: '2 dispatchers on laptops, 8 technicians on phones, customers on phones.',
      rules: 'Technicians change only the jobs assigned to them; only dispatchers cancel a job.', automations: 'Every morning at 8, email each technician the day\'s jobs.',
      done: 'A dispatcher creates and assigns a job from a laptop\nA technician closes a job from a phone', nonGoals: 'No invoicing or payments in version 1.' } },
    { label: 'Yoga studio: members and instalments', answers: { blueprint: 'services', name: 'Lotus Yoga Studio', company: 'Lotus Wellness LLP', color: '#7c3aed', pageSettings: { Customers: { title: 'Members' } },
      goal: 'Members book classes and pay in instalments; the studio sees what is due.', users: 'The owner and 2 front-desk staff; about 300 members, mostly on phones.',
      automations: 'Remind members 3 days before an instalment is due.', done: 'A member books a class from a phone\nThe owner sees overdue instalments on the dashboard' } },
    { label: 'School: fees for parents', answers: { blueprint: 'portal', name: 'Green Valley School Fees', company: 'Green Valley School', color: '#15803d', auth: 'both', tables: [tpl('Students')],
      pageSettings: { Customers: { title: 'Parents' }, Portal: { title: 'Parent portal' } }, goal: 'Parents see and pay fees for their children; the office tracks what is due.',
      users: 'Office staff with Google accounts; parents without them (app accounts), on phones.', rules: 'Parents see only their own children and payments.' } },
    { label: 'IT asset register', answers: { blueprint: 'inventory', name: 'Asset Register', company: 'Acme Ltd', tables: [tpl('Assets')], pages: ['Assets', 'Inventory', 'Search', 'Users', 'Settings', 'Logs'],
      home: 'Assets', pageSettings: { Inventory: { title: 'Spare parts' } }, goal: 'Know who has which laptop and phone, and keep spare parts counted.',
      done: 'I can find a laptop by its tag from my phone' } }
  ];
  const DEPLOY = {
    access: [['MYSELF', 'Only me'], ['DOMAIN', 'Anyone in my Workspace domain'], ['ANYONE', 'Anyone with a Google account'], ['ANYONE_ANONYMOUS', 'Anyone, even without signing in']],
    executeAs: [['USER_DEPLOYING', 'Me (the owner)'], ['USER_ACCESSING', 'The person using the app']]
  };

  // ------------------------------------------------------------ small helpers
  function copyBtn(getText, label, what, cls) {
    return h('button', { type: 'button', class: 'btn btn-sm ' + (cls || ''), on: { click: function () { UI.copy(getText(), { success: (what || 'Text') + ' copied', label: 'Copy the ' + (what || 'text').toLowerCase() }); } } }, UI.icon('copy'), label);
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
    if (help) input.setAttribute('aria-describedby', id + '-help');
    return h('div', { class: 'field' + (span ? ' span-2' : '') }, h('label', { class: 'label', for: id }, label), input, help ? h('span', { class: 'help', id: id + '-help' }, help) : null);
  };
  const base = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
  const clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  const newId = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  const reduceMotion = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  /** Re-renders `box` and puts the focus back on the control that had it (matched by its data-key). */
  function keepFocus(box, render) {
    const a = document.activeElement;
    const key = a && box.contains(a) ? a.getAttribute('data-key') : null;
    render();
    if (key) { const again = box.querySelector('[data-key="' + key.replace(/"/g, '\\"') + '"]'); if (again && !again.disabled) again.focus(); }
  }

  // ------------------------------------------------------------ projects kept in this browser
  let memory = null; // when localStorage is blocked, projects live for this page only
  function readProjects() {
    let s = UI.storage.get(STORE, null) || memory;
    if (!s || !Array.isArray(s.items) || !s.items.length) {
      const legacy = UI.storage.get(LEGACY, null); // the single project of earlier versions
      s = { current: '', items: [{ id: newId(), data: legacy && typeof legacy === 'object' ? legacy : {} }] };
      s.current = s.items[0].id;
      writeProjects(s);
    }
    if (!s.items.some(function (p) { return p.id === s.current; })) s.current = s.items[0].id;
    return s;
  }
  function writeProjects(s) { memory = s; UI.storage.set(STORE, s); }
  const projectLabel = function (p) { const d = p.data || {}; return (d.name || 'Untitled app') + (d.blueprint ? ' · ' + d.blueprint : ''); };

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
    const P = readProjects();
    const cur = P.items.filter(function (p) { return p.id === P.current; })[0];
    const f = Object.assign(clone(DEF), cur.data || {});
    ['extras', 'tables', 'add'].forEach(function (k) { if (!Array.isArray(f[k])) f[k] = []; });
    if (!f.pageSettings || typeof f.pageSettings !== 'object' || Array.isArray(f.pageSettings)) f.pageSettings = {};
    const prefs = Object.assign({ advanced: false }, UI.storage.get(PREFS, {}));
    const bpOf = function (id) { return D.blueprints.filter(function (b) { return b.id === id; })[0] || D.blueprints[0]; };
    if (!D.blueprints.some(function (b) { return b.id === f.blueprint; })) f.blueprint = DEF.blueprint;
    const projectSel = h('select', { class: 'select pv-project-sel', 'aria-label': 'Project' }); // before save(): the deep link may save first
    const save = function () { cur.data = f; cur.updated = new Date().toISOString(); writeProjects(P); renderProjectSel(); };
    const pageNames = D.pages.map(function (p) { return p.name; });
    const specOf = function (n) { return D.pages.filter(function (p) { return p.name === n; })[0] || null; };
    const ownTable = function (n) { return f.tables.filter(function (t) { return t.page && t.name === n; })[0] || null; };
    const ownPages = function () { return f.tables.filter(function (t) { return t.page && /^[A-Z][A-Za-z0-9]{1,39}$/.test(t.name || '') && pageNames.indexOf(t.name) === -1; }).map(function (t) { return t.name; }); };
    /** The chosen pages in navigation order: kit pages and own tables' pages. */
    const pagesOf = function () {
      const own = ownPages();
      const list = (f.pages || bpOf(f.blueprint).pages).filter(function (n) { return pageNames.indexOf(n) !== -1 || own.indexOf(n) !== -1; });
      return list.concat(own.filter(function (n) { return list.indexOf(n) === -1; }));
    };
    const kitChosen = function () { return pagesOf().filter(function (n) { return pageNames.indexOf(n) !== -1; }); };
    const defaultsOf = function (n) {
      const s = specOf(n), t = ownTable(n);
      if (s) return { title: s.title, section: s.section, icon: s.icon, minRole: s.minRole };
      return { title: KP.humanize(n), section: 'Records', icon: 'list', minRole: (t && t.access && t.access.read) || 'viewer' };
    };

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

    // ---------------------------------------------------------- top bar: projects, examples, files, mode
    function renderProjectSel() {
      UI.mount(projectSel, P.items.map(function (p) { return h('option', { value: p.id, selected: p.id === P.current }, projectLabel(p)); }));
    }
    projectSel.addEventListener('change', function () { P.current = projectSel.value; writeProjects(P); mount(panel, opts); });
    const openProject = function (data, message) {
      const id = newId();
      P.items.push({ id: id, data: data });
      P.current = id;
      writeProjects(P);
      mount(panel, opts);
      if (message) UI.toast(message, { type: 'success' });
    };
    const projectMenu = h('button', { type: 'button', class: 'btn btn-sm', 'aria-haspopup': 'menu', on: { click: function (e) {
      UI.menu(e.currentTarget, [
        { label: 'New project', icon: 'plus', onClick: function () { openProject({}, 'New project'); } },
        { label: 'Duplicate this one', icon: 'copy', onClick: function () { const d = clone(f); d.name = d.name ? d.name + ' (copy)' : ''; openProject(d, 'Duplicated'); } },
        { separator: true },
        { label: 'Delete this project', icon: 'trash', danger: true, onClick: function () {
          UI.confirm({ title: 'Delete "' + (f.name || 'Untitled app') + '"?', message: 'It is removed from this browser. Save the answers first if you want to keep them.', confirmText: 'Delete', danger: true })
            .then(function (yes) {
              if (!yes) return;
              P.items = P.items.filter(function (p) { return p.id !== P.current; });
              if (!P.items.length) P.items.push({ id: newId(), data: {} });
              P.current = P.items[0].id;
              writeProjects(P);
              mount(panel, opts);
            });
        } }
      ]);
    } } }, UI.icon('list'), 'Projects');
    const examplesBtn = h('button', { type: 'button', class: 'btn btn-sm', 'aria-haspopup': 'menu', on: { click: function (e) {
      UI.menu(e.currentTarget, EXAMPLES.map(function (ex) {
        return { label: ex.label, onClick: function () { openProject(Object.assign(clone(DEF), clone(ex.answers)), 'Started a new project from "' + ex.label + '"'); } };
      }));
    } } }, UI.icon('bolt'), 'Start from an example');
    const modeBox = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Options shown' }, [['simple', 'Simple'], ['advanced', 'Advanced']].map(function (m) {
      return h('button', { type: 'button', 'aria-pressed': String((m[0] === 'advanced') === !!prefs.advanced), on: { click: function () { setAdvanced(m[0] === 'advanced'); } } }, m[1]);
    }));
    function setAdvanced(on) {
      prefs.advanced = on;
      UI.storage.set(PREFS, prefs);
      panel.querySelector('.pv-maker').classList.toggle('pv-advanced', on);
      UI.$$('button', modeBox).forEach(function (b, i) { b.setAttribute('aria-pressed', String((i === 1) === on)); });
      renderTables(); // its help line names what Advanced adds
    }

    // ---------------------------------------------------------- step 1: blueprint
    const bpList = h('div', { class: 'pv-bp-list', role: 'radiogroup', 'aria-label': 'Blueprint' });
    function renderBlueprints() {
      UI.mount(bpList, D.blueprints.map(function (b) {
        const input = h('input', { type: 'radio', name: 'pv-bp', value: b.id, checked: b.id === f.blueprint, on: { change: function () {
          f.blueprint = b.id; f.pages = null; f.home = ''; f.auth = ''; f.access = ''; f.executeAs = ''; save();
          applyHash(); // keep the page a component link asked for
          renderBlueprints(); renderPages(); syncAuth(); syncPlaceholders(); update();
        } } });
        return h('label', { class: 'card pv-bp' + (b.id === f.blueprint ? ' is-selected' : '') }, input,
          h('span', null, h('strong', null, b.name), h('span', { class: 'muted small' }, b.summary), h('span', { class: 'small' }, b.pages.length + ' pages · sign-in: ' + b.auth)));
      }));
    }

    // ---------------------------------------------------------- step 2: pages, navigation order, home
    const pagesBox = h('div', { class: 'stack-sm' });
    const pageFilter = h('input', { class: 'input', type: 'search', placeholder: 'Filter pages…', autocomplete: 'off', 'aria-label': 'Filter pages' });
    pageFilter.addEventListener('input', filterPages);
    function filterPages() {
      const q = pageFilter.value.trim().toLowerCase();
      UI.$$('.pv-fieldset', pagesBox).forEach(function (fs) {
        let any = false;
        UI.$$('.check', fs).forEach(function (l) { const show = !q || l.textContent.toLowerCase().indexOf(q) !== -1; l.hidden = !show; any = any || show; });
        fs.hidden = !any;
      });
    }
    const homeSel = h('select', { class: 'select' });
    const orderBox = h('div', { class: 'pv-order', 'aria-live': 'polite' });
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
              f.pages = now; // navigation order: the current one, new pages at the end
              save(); renderOrder(); renderHome(); update();
            } } }), h('span', null, p.title), p.minRole === 'none' ? h('span', { class: 'badge' }, 'public') : null);
          })));
      }), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () {
        f.pages = null; f.home = ''; save(); renderPages(); update();
      } } }, 'Reset to the blueprint\'s pages')));
      filterPages();
      renderOrder();
      renderHome();
    }
    function setPageSetting(name, key, value) {
      const d = defaultsOf(name);
      const s = Object.assign({}, f.pageSettings[name] || {});
      if (!value || value === d[key]) delete s[key]; else s[key] = value;
      if (Object.keys(s).length) f.pageSettings[name] = s; else delete f.pageSettings[name];
      save(); update();
    }
    function movePage(name, by) {
      const list = pagesOf(), i = list.indexOf(name), j = i + by;
      if (i === -1 || j < 0 || j >= list.length) return;
      list.splice(i, 1); list.splice(j, 0, name);
      f.pages = list;
      save();
      keepFocus(orderBox, renderOrder); // focus stays on the button that moved the page
      renderHome(); update();
    }
    function renderOrder() {
      const list = pagesOf(), home = f.home || defaultHome();
      UI.mount(orderBox, list.length ? list.map(function (name, i) {
        const d = defaultsOf(name), s = f.pageSettings[name] || {}, own = !specOf(name);
        const title = h('strong', { class: 'truncate' }, s.title || d.title);
        const iconView = h('span', { class: 'pv-order-icon', 'aria-hidden': 'true' }, UI.icon(s.icon || d.icon || 'list'));
        const iSel = h('select', { class: 'select', 'aria-label': 'Menu icon of ' + name, 'data-key': 'icon-' + name }, (D.icons || []).map(function (ic) { return h('option', { value: ic }, ic === d.icon ? ic + ' (default)' : ic); }));
        iSel.value = s.icon || d.icon || 'list';
        iSel.addEventListener('change', function () { setPageSetting(name, 'icon', iSel.value); UI.mount(iconView, UI.icon(iSel.value)); });
        const tInput = h('input', { class: 'input', type: 'text', maxlength: '40', placeholder: d.title, 'aria-label': 'Title of ' + name, 'data-key': 'title-' + name });
        tInput.value = s.title || '';
        tInput.addEventListener('input', function () { setPageSetting(name, 'title', tInput.value.trim()); UI.mount(title, tInput.value.trim() || d.title); });
        const sInput = h('input', { class: 'input', type: 'text', maxlength: '30', placeholder: d.section, 'aria-label': 'Navigation section of ' + name, 'data-key': 'section-' + name });
        sInput.value = s.section || '';
        sInput.addEventListener('input', function () { setPageSetting(name, 'section', sInput.value.trim()); });
        const roles = KP.ROLES.filter(function (r) { return KP.ROLES.indexOf(r) >= KP.ROLES.indexOf(d.minRole); });
        const rSel = h('select', { class: 'select', 'aria-label': 'Who may open ' + name, 'data-key': 'role-' + name }, roles.map(function (r) { return h('option', { value: r }, r === d.minRole ? r + ' (default)' : r); }));
        rSel.value = s.minRole || d.minRole;
        rSel.addEventListener('change', function () { setPageSetting(name, 'minRole', rSel.value); });
        return h('div', { class: 'card pv-order-row' },
          h('div', { class: 'pv-order-move' },
            h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Move ' + (s.title || d.title) + ' up', disabled: i === 0, 'data-key': 'up-' + name, on: { click: function () { movePage(name, -1); } } }, '↑'),
            h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Move ' + (s.title || d.title) + ' down', disabled: i === list.length - 1, 'data-key': 'down-' + name, on: { click: function () { movePage(name, 1); } } }, '↓')),
          h('div', { class: 'pv-order-name' }, h('span', { class: 'pv-order-title' }, iconView, title), h('span', { class: 'muted small' }, '?page=' + name + (own ? ' · your table' : '') + (name === home ? ' · home' : ''))),
          h('div', { class: 'pv-ps pv-adv' },
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Title in the menu'), tInput),
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Menu section'), sInput),
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Menu icon'), iSel),
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Who may open it'), rSel)));
      }) : h('p', { class: 'muted small', style: { margin: 0 } }, 'No pages chosen yet.'));
    }
    function defaultHome() {
      const chosen = pagesOf(), bp = bpOf(f.blueprint);
      return kitChosen().indexOf(bp.home) !== -1 ? bp.home : chosen[0];
    }
    function renderHome() {
      const chosen = pagesOf();
      if (f.home && chosen.indexOf(f.home) === -1) f.home = '';
      const def = defaultHome();
      UI.mount(homeSel, chosen.map(function (n) { const t = (f.pageSettings[n] || {}).title || defaultsOf(n).title; return h('option', { value: n, selected: n === (f.home || def) }, t + (n === def ? ' (default)' : '')); }));
    }
    homeSel.addEventListener('change', function () { f.home = homeSel.value === defaultHome() ? '' : homeSel.value; save(); renderOrder(); update(); });

    // ---------------------------------------------------------- step 3: your app (+ deployment, advanced)
    const authSel = h('select', { class: 'select' }, [['google', 'Google accounts'], ['password', 'App accounts (ID + password)'], ['both', 'Both']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    const accessSel = h('select', { class: 'select' });
    const execSel = h('select', { class: 'select' });
    function syncAuth() {
      const auth = f.auth || bpOf(f.blueprint).auth;
      authSel.value = auth;
      const defAccess = auth === 'google' ? 'DOMAIN' : 'ANYONE_ANONYMOUS';
      UI.mount(accessSel, DEPLOY.access.map(function (o) { return h('option', { value: o[0] === defAccess ? '' : o[0] }, o[1] + (o[0] === defAccess ? ' (default)' : '')); }));
      accessSel.value = f.access && f.access !== defAccess ? f.access : '';
      UI.mount(execSel, DEPLOY.executeAs.map(function (o) { return h('option', { value: o[0] === 'USER_DEPLOYING' ? '' : o[0] }, o[1] + (o[0] === 'USER_DEPLOYING' ? ' (default)' : '')); }));
      if (auth !== 'google') f.executeAs = ''; // app accounts: the script must run as the owner (kit rule)
      execSel.value = f.executeAs && f.executeAs !== 'USER_DEPLOYING' ? f.executeAs : '';
      execSel.disabled = auth !== 'google';
    }
    authSel.addEventListener('change', function () { f.auth = authSel.value === bpOf(f.blueprint).auth ? '' : authSel.value; f.access = ''; syncAuth(); save(); update(); });
    accessSel.addEventListener('change', function () { f.access = accessSel.value; save(); update(); });
    execSel.addEventListener('change', function () { f.executeAs = execSel.value; save(); update(); });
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
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Spreadsheet'), h('label', { class: 'check' }, standalone, h('span', null, 'Standalone script (not bound to a spreadsheet)')), h('span', { class: 'help' }, 'Then set the Script Property SPREADSHEET_ID.')),
      h('div', { class: 'field pv-adv' }, h('label', { class: 'label', for: 'pj-access' }, 'Who can open the web app'), accessSel, h('span', { class: 'help' }, 'Deployment access in appsscript.json. Password sign-in needs "Anyone, even without signing in". A personal @gmail.com account has no Workspace domain: choose one of the "Anyone" options to avoid "Sorry, unable to open the file".')),
      h('div', { class: 'field pv-adv' }, h('label', { class: 'label', for: 'pj-exec' }, 'The app runs as'), execSel, h('span', { class: 'help' }, '"Me" (USER_DEPLOYING) runs under your account so visitors do not need spreadsheet permissions and avoids multi-login conflicts; "User accessing" asks each visitor to authorize.')));
    accessSel.id = 'pj-access'; execSel.id = 'pj-exec';

    // ---------------------------------------------------------- step 4: own tables
    const tablesBox = h('div', { class: 'stack' });
    const tablesNote = h('div', { 'aria-live': 'polite' });
    /** An own table was renamed: carry its place in the navigation, its page settings, the home page and the links to it. */
    function renameOwn(from, to) {
      if (!from || from === to) return;
      if (f.pages) f.pages = f.pages.map(function (n) { return n === from ? to : n; });
      if (f.pageSettings[from]) { f.pageSettings[to] = f.pageSettings[from]; delete f.pageSettings[from]; }
      if (f.home === from) f.home = to;
      if (to) f.tables.forEach(function (t) { (t.fields || []).forEach(function (x) { if (x.ref === from) x.ref = to; }); });
    }
    const TYPE_NAMES = { ref: 'link to a record', autonumber: 'auto number', image: 'photo' };
    /** Opens the page preview of an own table, from the plan as it stands now. */
    function previewOwn(name) {
      update();
      if (!lastPlan) { UI.toast('Fix the problem shown under the tables (or choose some pages) first, then preview.', { type: 'warning' }); return; }
      if (!lastPlan.nav.some(function (p) { return p.table === name; })) { UI.toast('The ' + name + ' page is not among the app\'s pages: add it under Pages first.', { type: 'warning' }); return; }
      if (!root.KitPreview) { UI.toast('The page preview is not part of this build.', { type: 'danger' }); return; }
      root.KitPreview.open({ plan: lastPlan, table: name, brand: { name: f.name, color: f.color, currency: f.currency, locale: f.locale, logo: f.logo } });
    }
    function dropOwnPage(name) {
      if (f.pages) f.pages = f.pages.filter(function (n) { return n !== name; });
      delete f.pageSettings[name];
      if (f.home === name) f.home = '';
    }
    const LIMIT_TYPES = ['string', 'text', 'number', 'integer', 'money'], DEFAULT_TYPES = ['string', 'text', 'enum', 'boolean', 'number', 'integer', 'money'];
    // Stable keys for field controls, so focus follows a field that moves (nothing is added to the saved answers).
    const fieldKeys = new WeakMap();
    let fieldSeq = 0;
    const keyOf = function (x) { if (!fieldKeys.has(x)) fieldKeys.set(x, ++fieldSeq); return fieldKeys.get(x); };
    function moveField(t, fi, by) {
      const j = fi + by;
      if (j < 0 || j >= t.fields.length) return;
      const x = t.fields.splice(fi, 1)[0];
      t.fields.splice(j, 0, x);
      save(); keepFocus(tablesBox, renderTables); update();
    }
    function renderTables() {
      const roleSel = function (t, k, label) {
        const sel = h('select', { class: 'select', 'aria-label': t.name ? label + ' role for ' + t.name : label + ' role' }, KP.TABLE_ROLES.map(function (r) { return h('option', { value: r }, r); }));
        sel.value = (t.access && t.access[k]) || { read: 'viewer', write: 'editor', delete: 'admin' }[k];
        sel.addEventListener('change', function () { t.access = Object.assign({ read: 'viewer', write: 'editor', delete: 'admin' }, t.access || {}); t.access[k] = sel.value; save(); renderOrder(); update(); });
        return h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, label), sel);
      };
      UI.mount(tablesBox, f.tables.length ? f.tables.map(function (t, ti) {
        t.fields = Array.isArray(t.fields) ? t.fields : [];
        const name = h('input', { class: 'input', type: 'text', autocomplete: 'off', placeholder: 'WorkOrders', maxlength: '40', 'aria-label': 'Table name' });
        name.value = t.name || '';
        name.addEventListener('input', function () { const old = t.name; t.name = name.value.trim(); renameOwn(old, t.name); save(); update(); });
        name.addEventListener('change', function () { renderTables(); renderPages(); });
        const emails = t.fields.filter(function (x) { return x.type === 'email' && x.name; });
        const own = h('select', { class: 'select', 'aria-label': 'Customers see only their own rows' }, h('option', { value: '' }, 'No — by role only'), emails.map(function (x) { return h('option', { value: x.name }, 'Yes, by ' + x.name); }));
        own.value = emails.some(function (x) { return x.name === t.ownRows; }) ? t.ownRows : '';
        own.addEventListener('change', function () { t.ownRows = own.value; if (!t.ownRows) t.ownWrite = false; save(); renderTables(); update(); });
        const ownWrite = h('label', { class: 'check pv-adv' }, h('input', { type: 'checkbox', checked: !!t.ownWrite, disabled: !t.ownRows, on: { change: function (e) { t.ownWrite = e.target.checked; save(); update(); } } }),
          h('span', { class: 'small' }, 'Customers may also add and edit their own rows'));
        // The page's layout (records as a table or as cards): only with a page.
        const layout = h('select', { class: 'select', 'aria-label': 'Page layout of ' + (t.name || 'this table'), disabled: !t.page },
          h('option', { value: 'list' }, 'List (a table)'), h('option', { value: 'cards' }, 'Cards'));
        layout.value = t.view === 'cards' ? 'cards' : 'list';
        layout.addEventListener('change', function () { if (layout.value === 'cards') t.view = 'cards'; else delete t.view; save(); update(); });
        const layoutBox = h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Page layout'), layout);
        // The page as the generated app shows it: previews/preview.js runs the kit's server code with sample rows.
        const previewBtn = h('button', { type: 'button', class: 'btn btn-sm', disabled: !t.page, 'aria-haspopup': 'dialog', on: { click: function () { previewOwn(t.name); } } }, UI.icon('eye'), 'Preview page');
        const pageBox = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!t.page, on: { change: function (e) {
          t.page = e.target.checked;
          if (!t.page) { dropOwnPage(t.name); delete t.view; layout.value = 'list'; }
          layout.disabled = !t.page;
          previewBtn.disabled = !t.page;
          save(); renderPages(); update();
        } } }), h('span', null, h('strong', null, 'Give it a page'), ' ', h('span', { class: 'muted small' }, 'list, search, add, edit and archive rows (the generic records page)')));
        // Sample rows: addSampleRows() (src/SampleRows.gs) fills the empty table with this many, from the field rules.
        const samples = h('input', { class: 'input', type: 'number', min: '0', max: '20', step: '1', inputmode: 'numeric', placeholder: '0',
          'aria-label': 'Sample rows for ' + (t.name || 'this table') + ', 0 to 20' });
        samples.value = t.samples ? String(t.samples) : '';
        samples.addEventListener('input', function () { if (samples.value === '' || samples.value === '0') delete t.samples; else t.samples = samples.value; save(); update(); });
        const samplesBox = h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Sample rows to try it (0–20)'), samples);
        const rows = t.fields.map(function (x, fi) {
          const fname = h('input', { class: 'input', type: 'text', autocomplete: 'off', placeholder: 'fullName', maxlength: '40', 'aria-label': 'Field name' });
          fname.value = x.name || '';
          fname.addEventListener('input', function () { x.name = fname.value.trim(); save(); update(); });
          fname.addEventListener('change', renderTables);
          const type = h('select', { class: 'select', 'aria-label': 'Type of ' + (x.name || 'field') }, KP.FIELD_TYPES.map(function (ty) { return h('option', { value: ty }, TYPE_NAMES[ty] || ty); }));
          type.value = x.type || 'string';
          type.addEventListener('change', function () {
            x.type = type.value;
            if (x.type !== 'ref') delete x.ref;
            if (x.type !== 'autonumber') { delete x.prefix; delete x.digits; }
            if (LIMIT_TYPES.indexOf(x.type) === -1) { delete x.min; delete x.max; }
            if (x.type !== 'string' && x.type !== 'text') { delete x.pattern; delete x.patternMessage; delete x.example; } // formats are for text only
            delete x.default; // a default of another type would not fit
            save(); renderTables(); update();
          });
          // `disabled` while it can't apply — but a box that is ticked stays usable, so loaded answers can be fixed here.
          const flag = function (key, label, disabled) {
            return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!x[key], disabled: !!disabled && !x[key], 'data-key': key + '-' + keyOf(x),
              on: { change: function (e) { x[key] = e.target.checked; save(); if (disabled) keepFocus(tablesBox, renderTables); update(); } } }), h('span', { class: 'small' }, label));
          };
          let values = null;
          if (x.type === 'enum') {
            values = h('input', { class: 'input pv-tb-values', type: 'text', autocomplete: 'off', placeholder: 'Low, Medium, High', 'aria-label': 'Choices for ' + (x.name || 'field') });
            values.value = Array.isArray(x.values) ? x.values.join(', ') : (x.values || '');
            values.addEventListener('input', function () { x.values = values.value; save(); update(); });
            values.addEventListener('change', renderTables); // the default list follows the choices
          } else if (x.type === 'ref') {
            // The record it links to: one of these tables (this one too: a parent record) or a kit table the records pages serve.
            const mine = f.tables.map(function (o) { return o.name; }).filter(Boolean);
            const kit = D.schemaTables.filter(function (n) { return (D.schemaInternal || []).indexOf(n) === -1 && mine.indexOf(n) === -1; });
            const known = !x.ref || mine.indexOf(x.ref) !== -1 || kit.indexOf(x.ref) !== -1;
            values = h('select', { class: 'select pv-tb-values', 'aria-label': 'Table that ' + (x.name || 'the field') + ' links to' }, h('option', { value: '' }, 'Links to…'),
              known ? null : h('option', { value: x.ref }, x.ref + ' (not a table here)'),
              mine.length ? h('optgroup', { label: 'Your tables' }, mine.map(function (n) { return h('option', { value: n }, n); })) : null,
              h('optgroup', { label: 'Kit tables' }, kit.map(function (n) { return h('option', { value: n }, n); })));
            values.value = x.ref || '';
            values.addEventListener('change', function () { if (values.value) x.ref = values.value; else delete x.ref; save(); update(); });
          } else if (x.type === 'autonumber') {
            const pre = h('input', { class: 'input pv-tb-values', type: 'text', autocomplete: 'off', placeholder: 'WO- (prefix)', maxlength: '10', 'aria-label': 'Prefix for ' + (x.name || 'field') });
            pre.value = x.prefix || '';
            pre.addEventListener('input', function () { if (pre.value.trim()) x.prefix = pre.value.trim(); else delete x.prefix; save(); update(); });
            const dig = h('input', { class: 'input', style: { width: '4.5rem' }, type: 'number', min: '1', max: '10', step: '1', placeholder: '4', 'aria-label': 'Digits for ' + (x.name || 'field') });
            dig.value = x.digits ? String(x.digits) : '';
            dig.addEventListener('input', function () { if (dig.value === '' || dig.value === '4') delete x.digits; else x.digits = dig.value; save(); update(); });
            values = h('div', { class: 'row row-sm pv-tb-values', style: { gap: '4px' } }, pre, dig);
          }
          const more = [];
          const num = function (k, label) {
            const el = h('input', { class: 'input', type: 'number', step: 'any', 'aria-label': label + ' of ' + (x.name || 'field') });
            el.value = x[k] === undefined || x[k] === null ? '' : String(x[k]);
            el.addEventListener('input', function () { if (el.value === '') delete x[k]; else x[k] = el.value; save(); update(); });
            return h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, label), el);
          };
          const isText = x.type === 'string' || x.type === 'text';
          const k = keyOf(x);
          const txt = function (key, label, max, wide) {
            const el = h('input', { class: 'input', type: 'text', autocomplete: 'off', maxlength: String(max), 'aria-label': label + ' of ' + (x.name || 'field') });
            el.value = x[key] === undefined || x[key] === null ? '' : String(x[key]);
            el.addEventListener('input', function () { if (el.value.trim() === '') delete x[key]; else x[key] = el.value; save(); update(); });
            return h('label', { class: 'pv-tb-role' + (wide ? ' pv-tb-wide' : '') }, h('span', { class: 'small muted' }, label), el);
          };
          // On/off options; switching one on clears the options it can't be combined with (the engine refuses them).
          const opt = function (key, label, clears) {
            return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!x[key], 'data-key': key + '-' + k, on: { change: function (e) {
              if (e.target.checked) { x[key] = true; (clears || []).forEach(function (c) { delete x[c]; }); } else delete x[key];
              save(); if (clears && e.target.checked) keepFocus(tablesBox, renderTables); update();
            } } }), h('span', { class: 'small' }, label));
          };
          more.push(txt('label', 'Label', 40), txt('help', 'Help line under the input', 120, true),
            opt('list', 'List column'), opt('hidden', 'Hidden (server only)', ['required', 'list', 'readOnly']), x.hidden ? null : opt('readOnly', 'Read-only for pages', ['required']));
          if (isText) more.push(txt('pattern', 'Format (regular expression, whole value)', 200, true), txt('patternMessage', 'Message when the format is wrong', 120, true), txt('example', 'Example (placeholder)', 120));
          if (LIMIT_TYPES.indexOf(x.type) !== -1) more.push(num('min', isText ? 'Min length' : 'Min'), num('max', isText ? 'Max length' : 'Max'));
          if (DEFAULT_TYPES.indexOf(x.type) !== -1) {
            let def;
            if (x.type === 'enum' || x.type === 'boolean') {
              const choices = x.type === 'boolean' ? ['true', 'false'] : (Array.isArray(x.values) ? x.values : String(x.values || '').split(',')).map(function (v) { return String(v).trim(); }).filter(Boolean);
              def = h('select', { class: 'select', 'aria-label': 'Default of ' + (x.name || 'field') }, h('option', { value: '' }, '—'), choices.map(function (c) { return h('option', { value: c }, c); }));
              def.value = x.default === undefined || x.default === null ? '' : String(x.default);
              def.addEventListener('change', function () { if (def.value === '') delete x.default; else x.default = def.value; save(); update(); });
            } else {
              def = h('input', { class: 'input', type: isText ? 'text' : 'number', step: 'any', maxlength: isText ? '200' : null, 'aria-label': 'Default of ' + (x.name || 'field') });
              def.value = x.default === undefined || x.default === null ? '' : String(x.default);
              def.addEventListener('input', function () { if (def.value === '') delete x.default; else x.default = def.value; save(); update(); });
            }
            more.push(h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Default'), def));
          }
          const fieldTitle = x.name || 'field ' + (fi + 1);
          return h('div', { class: 'pv-tb-field' }, fname, type, flag('required', 'Required', x.hidden || x.readOnly || x.type === 'autonumber'), flag('unique', 'Unique', x.type === 'autonumber'), values || h('span', { class: 'pv-tb-gap', 'aria-hidden': 'true' }), // keeps the grid columns
            h('div', { class: 'pv-tb-btns' },
              h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Move ' + fieldTitle + ' up', disabled: fi === 0, 'data-key': 'fup-' + k, on: { click: function () { moveField(t, fi, -1); } } }, '↑'),
              h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Move ' + fieldTitle + ' down', disabled: fi === t.fields.length - 1, 'data-key': 'fdown-' + k, on: { click: function () { moveField(t, fi, 1); } } }, '↓'),
              h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'aria-label': 'Remove field ' + (x.name || fi + 1), on: { click: function () { t.fields.splice(fi, 1); save(); renderTables(); update(); } } }, UI.icon('x'))),
            h('div', { class: 'pv-tb-more pv-adv' }, more));
        });
        return h('section', { class: 'card card-body stack-sm pv-tb', 'aria-label': 'Own table ' + (t.name || ti + 1) },
          h('div', { class: 'row-between' }, h('div', { class: 'field pv-tb-name' }, h('span', { class: 'label' }, 'Table name'), name),
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () { dropOwnPage(t.name); f.tables.splice(ti, 1); save(); renderTables(); renderPages(); update(); } } }, UI.icon('trash'), 'Remove table')),
          h('div', { class: 'row-between pv-tb-pagerow' }, pageBox, previewBtn),
          h('div', { class: 'pv-tb-access' }, roleSel(t, 'read', 'Read'), roleSel(t, 'write', 'Write'), roleSel(t, 'delete', 'Delete'),
            h('label', { class: 'pv-tb-role' }, h('span', { class: 'small muted' }, 'Customers see only their own rows'), own), samplesBox, layoutBox),
          ownWrite,
          h('div', { class: 'stack-sm' }, h('span', { class: 'label' }, 'Fields'), h('span', { class: 'help', style: { margin: 0 } }, 'id, createdAt, updatedAt and archivedAt are added for you. ↑ and ↓ set the order of the form.' + (prefs.advanced ? '' : ' Advanced shows labels, help lines, list columns, hidden and read-only fields, formats, min, max and defaults.')), rows,
            h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () { t.fields.push({ name: '', type: 'string' }); save(); renderTables(); update(); } } }, '+ Add field'))));
      }) : h('p', { class: 'muted small', style: { margin: 0 } }, 'None yet. The blueprint\'s tables cover most apps; add a table for a record type the kit has none for (work orders, vehicles, students…).'),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () {
          f.tables.push({ name: '', page: true, fields: [{ name: 'name', type: 'string', required: true }], access: { read: 'viewer', write: 'editor', delete: 'admin' }, ownRows: '' });
          save(); renderTables(); update();
        } } }, '+ Add a table'),
        h('button', { type: 'button', class: 'btn btn-sm', 'aria-haspopup': 'menu', on: { click: function (e) {
          UI.menu(e.currentTarget, TABLE_TEMPLATES.map(function (tp) {
            return { label: tp.label, onClick: function () {
              if (f.tables.some(function (t) { return t.name === tp.table.name; })) return UI.toast('You already have a table called ' + tp.table.name + '.', { type: 'warning' });
              f.tables.push(clone(tp.table));
              save(); renderTables(); renderPages(); update();
              UI.toast('Added ' + tp.table.name + ' — rename it or change its fields as you like', { type: 'success' });
            } };
          }));
        } } }, '+ From a template…'),
        h('button', { type: 'button', class: 'btn btn-sm', 'aria-haspopup': 'dialog', on: { click: fromSheet } }, '+ From a spreadsheet…')));
    }

    /** "+ From a spreadsheet…": paste a header row and a few rows; KitPlanner.tableFromSheet proposes the table. */
    function fromSheet() {
      const area = h('textarea', { class: 'textarea', id: 'pj-sheet-text', rows: 7, spellcheck: 'false', autofocus: true, placeholder: 'Name\tEmail\tPhone\tPlan\nAsha Rao\tasha@example.com\t+91 00000 10001\tGold' });
      const tname = h('input', { class: 'input', type: 'text', id: 'pj-sheet-name', maxlength: '40', autocomplete: 'off', placeholder: 'Members' });
      const preview = h('div', { class: 'stack-sm', 'aria-live': 'polite' });
      let proposal = null;
      const taken = function () { return D.schemaTables.concat(f.tables.map(function (t) { return t.name; })); };
      const propose = function () {
        proposal = null;
        if (!area.value.trim()) { UI.clear(preview); return; }
        try {
          proposal = KP.tableFromSheet(area.value, tname.value);
          const base = proposal.table.name;
          for (let i = 2; taken().indexOf(proposal.table.name) !== -1; i++) proposal.table.name = base.slice(0, 40 - String(i).length) + i;
          const fl = proposal.table.fields;
          UI.mount(preview,
            h('p', { class: 'small', style: { margin: 0 } }, h('strong', null, proposal.table.name), ' · ' + fl.length + (fl.length === 1 ? ' field' : ' fields') + ', types guessed from ' + proposal.sampled + (proposal.sampled === 1 ? ' row' : ' rows') + '. You can change everything after adding it.'),
            h('ul', { class: 'pv-sheet-fields small' }, fl.map(function (x) {
              return h('li', null, h('code', null, x.name), ' · ' + x.type + (x.values ? ' (' + x.values.join(', ') + ')' : '') + (x.label ? ' · label "' + x.label + '"' : ''));
            })),
            proposal.notes.length ? h('ul', { class: 'small muted' }, proposal.notes.map(function (n) { return h('li', null, n); })) : null);
        } catch (e) {
          UI.mount(preview, h('p', { class: 'error-text', role: 'alert' }, e.message));
        }
      };
      area.addEventListener('input', propose);
      tname.addEventListener('input', propose);
      UI.modal({
        title: 'A table from a spreadsheet', size: 'lg',
        body: h('div', { class: 'stack-sm' },
          h('p', { class: 'muted small', style: { margin: 0 } }, 'In Google Sheets or Excel, select the header row and a few rows, copy, and paste them here (CSV works too). Nothing leaves this browser.'),
          field('pj-sheet-text', 'Header row and a few rows', area, 'The first row becomes the field names; the rows below only help guess the types.'),
          field('pj-sheet-name', 'Table name', tname, 'Optional, for example Members or WorkOrders.'),
          preview),
        actions: [{ label: 'Cancel' }, { label: 'Add table', variant: 'primary', onClick: function (close) {
          if (!proposal) propose();
          if (!proposal) { UI.toast('Paste a header row and a few rows first.', { type: 'warning' }); area.focus(); return; }
          if (f.tables.length >= 10) { UI.toast('You have 10 tables already, the most an app maker project can hold.', { type: 'warning' }); return; }
          f.tables.push(proposal.table);
          save(); renderTables(); renderPages(); update(); close();
          UI.toast('Added ' + proposal.table.name + ' with ' + proposal.table.fields.length + ' fields — check the types', { type: 'success' });
        } }]
      }); // the paste box has autofocus: UI.modal focuses it when the dialog opens
    }

    // ---------------------------------------------------------- step 5: add kit features
    const addBox = h('div', { class: 'stack-sm' });
    function renderAdd() {
      const inPlan = {};
      if (lastPlan) lastPlan.backend.concat(lastPlan.integrations).forEach(function (p) { inPlan[base(p).replace(/\.gs$/, '')] = true; });
      const groups = [['Server', 'Server features'], ['Integrations', 'Integrations']];
      keepFocus(addBox, function () {
        UI.mount(addBox, groups.map(function (g) {
          const names = D.addable.filter(function (n) { return (ADD_INFO[n] || ['Integrations'])[0] === g[0]; });
          return h('fieldset', { class: 'pv-fieldset' }, h('legend', { class: 'label' }, g[1]),
            h('div', { class: 'pv-add-grid' }, names.map(function (n) {
              const info = ADD_INFO[n] || [g[0], n, ''];
              const chosen = f.add.indexOf(n) !== -1, needed = inPlan[n] && !chosen;
              return h('label', { class: 'check pv-add' }, h('input', { type: 'checkbox', value: 'add:' + n, 'data-key': 'add-' + n, checked: chosen || !!needed, disabled: !!needed, on: { change: function (e) {
                f.add = f.add.filter(function (x) { return x !== n; });
                if (e.target.checked) f.add.push(n);
                save(); update();
              } } }), h('span', null, h('strong', null, info[1]), ' ', h('code', { class: 'small' }, n + '.gs'), h('span', { class: 'muted small pv-add-what' }, info[2] + (needed ? ' Included already: your pages need it.' : ''))));
            })));
        }));
      });
    }

    // ---------------------------------------------------------- step 6: describe it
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

    // ---------------------------------------------------------- step 8: the project prompt
    const agentSel = h('select', { class: 'select' }, KB.agents.map(function (a) { return h('option', { value: a.id }, a.label); }));
    agentSel.value = f.agent;
    if (agentSel.value !== f.agent) { f.agent = DEF.agent; agentSel.value = DEF.agent; }
    agentSel.addEventListener('change', function () { f.agent = agentSel.value; save(); update(); });
    const detailSel = h('select', { class: 'select' }, h('option', { value: 'full' }, 'Full (table fields, page rules)'), h('option', { value: 'short' }, 'Short (names only)'));
    detailSel.value = f.detail === 'short' ? 'short' : 'full';
    detailSel.addEventListener('change', function () { f.detail = detailSel.value; save(); update(); });
    const modeSel = h('select', { class: 'select' }, h('option', { value: '' }, 'Guided — stops after each step for my go-ahead'), h('option', { value: 'autonomous' }, 'Autonomous — builds every step, stops only before changes on Google'));
    modeSel.value = f.mode === 'autonomous' ? 'autonomous' : '';
    modeSel.addEventListener('change', function () { f.mode = modeSel.value; save(); update(); });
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
      const o = lastPlan && lastPlan.options;
      return KB.answers(Object.assign({}, f, { pages: pagesOf(), home: f.home || undefined, auth: f.auth || bpOf(f.blueprint).auth,
        tables: o ? o.tables : f.tables, add: o ? o.add : f.add, pageSettings: o ? o.pageSettings : f.pageSettings }));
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
      const next = Object.assign(clone(DEF), clone(a));
      const bp = bpOf(next.blueprint);
      if (next.pages && next.pages.join(',') === bp.pages.join(',')) next.pages = null;
      if (next.auth === bp.auth) next.auth = '';
      if (next.home === bp.home) next.home = '';
      if (next.mode === 'guided') next.mode = '';
      cur.data = next;
      writeProjects(P);
      mount(panel, opts);
      UI.toast('Loaded the answers' + (next.name ? ' for ' + next.name : ''), { type: 'success' });
      return true;
    }
    const loadBtn = h('button', { type: 'button', class: 'btn btn-sm', on: { click: function () { fileIn.click(); } } }, UI.icon('upload'), 'Load answers…');
    const resetBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', on: { click: function () {
      UI.confirm({ title: 'Start over?', message: 'This clears every answer of this project (save them first if you want to keep them). Your other projects stay.', confirmText: 'Start over', danger: true })
        .then(function (yes) { if (yes) { cur.data = {}; writeProjects(P); mount(panel, opts); } });
    } } }, 'Start over');

    // ---------------------------------------------------------- step 7: review; step 9: commands; the step navigator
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
    const navList = h('ol', { class: 'pv-nav-list' });
    const STEPS = [['Blueprint'], ['Pages'], ['Your app'], ['Your own tables'], ['Add kit features'], ['Describe it'], ['What you get'], ['Project prompt'], ['Or create it yourself']];
    function renderNav(status) {
      UI.mount(navList, STEPS.map(function (s, i) {
        const st = status[i] || ['', ''];
        return h('li', null, h('button', { type: 'button', 'data-state': st[0], on: { click: function () { goStep(i + 1); } } },
          h('span', { class: 'n', 'aria-hidden': 'true' }, st[0] === 'done' ? '✓' : st[0] === 'warn' ? '!' : String(i + 1)),
          h('span', { class: 't' }, (i + 1) + '. ' + s[0]),
          h('span', { class: 's' }, st[1] || '')));
      }));
    }
    function goStep(n) {
      const head = document.getElementById('pj-h' + n);
      if (!head) return;
      head.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      head.focus({ preventScroll: true });
    }
    function update() {
      const bad = problems();
      let plan = null, err = '';
      const chosen = pagesOf();
      const auth = f.auth || undefined;
      if (chosen.length) {
        try {
          plan = KP.plan(D, { blueprint: f.blueprint, pages: chosen, home: f.home || undefined, auth: auth, access: f.access || undefined, executeAs: f.executeAs || undefined,
            standalone: f.standalone, tables: f.tables, add: f.add, pageSettings: f.pageSettings });
        } catch (e) { err = e.message; }
      }
      lastPlan = plan;
      const o = plan ? plan.options : null;
      const own = o ? o.tables : [];
      const form = { blueprint: f.blueprint, name: f.name || 'My app', company: f.company, color: f.color, logo: f.logo, locale: f.locale, currency: f.currency, timeZone: f.timeZone,
        supportEmail: f.supportEmail, auth: auth, access: f.access || undefined, executeAs: f.executeAs || undefined, pages: chosen, home: f.home || undefined, standalone: f.standalone,
        tables: f.tables, add: f.add, pageSettings: f.pageSettings };
      const answersFile = o && (own.length || Object.keys(o.pageSettings).length) ? KB.answersName(f.name) : '';
      const cmd = KP.command(D, Object.assign({}, form, { answersFile: answersFile, add: o ? o.add : f.add }));
      UI.mount(cmdBox, '# 1. See the plan without writing anything\n' + cmd + ' --dry-run\n\n# 2. Write the project folder (with BRIEF.md, the project prompt)\n' + cmd);
      cmdNote.textContent = answersFile
        ? 'Your own tables and page settings travel in the answers file: press "Save answers (.json)" and put ' + answersFile + ' in the kit folder first. Then follow the README in the new folder.'
        : 'Then follow BRIEF.md and the README in the new folder: run its tests, clasp push, setupDatabase(), deploy. To try it first on your computer: node tools/gas-local.mjs serve --project <the new folder>.';
      briefText = plan ? KB.markdown(D, plan, Object.assign({}, form, { agent: f.agent, detail: f.detail, extras: f.extras, mode: f.mode || undefined,
        goal: f.goal, users: f.users, data: f.data, rules: f.rules, automations: f.automations, integrations: f.integrations, done: f.done, nonGoals: f.nonGoals, design: f.design })) : '';
      UI.mount(briefBox, briefText || 'Nothing to show yet: fix the problem shown in step 7 (What you get).');
      briefInfo.textContent = briefText ? briefText.split('\n').length + ' lines · ' + KB.fileName(f.name) : '';
      downloadBtn.disabled = !briefText;
      const tableErr = err && /^(Table |Own tables)/.test(err);
      UI.mount(tablesNote, tableErr ? h('div', { class: 'alert alert-danger', role: 'alert' }, h('span', { class: 'alert-icon' }, '!'), h('span', null, err)) : null);
      renderAdd();
      const filled = BRIEF.filter(function (b) { return String(f[b[0]] || '').trim(); }).length;
      renderNav([
        ['done', bpOf(f.blueprint).name],
        [chosen.length ? (err && /^(Page |Unknown page|The home)/.test(err) ? 'warn' : 'done') : 'warn', chosen.length + ' pages'],
        [bad.some(function (b) { return !/page/.test(b); }) ? 'warn' : f.name ? 'done' : '', f.name || 'needs a name'],
        [tableErr ? 'warn' : f.tables.length ? 'done' : '', f.tables.length ? f.tables.length + ' table' + (f.tables.length > 1 ? 's' : '') : 'optional'],
        [err && /^Add:/.test(err) ? 'warn' : f.add.length ? 'done' : '', f.add.length ? f.add.length + ' added' : 'optional'],
        [filled ? 'done' : '', filled + ' of ' + BRIEF.length + ' parts'],
        [plan ? (bad.length ? 'warn' : 'done') : 'warn', plan ? (bad.length ? bad.length + ' to fix' : 'ready') : 'see the problem'],
        [briefText ? 'done' : 'warn', briefText ? briefText.split('\n').length + ' lines' : 'waiting'],
        [plan ? 'done' : '', '']
      ]);
      const notes = [];
      if (bad.length) notes.push(h('div', { class: 'alert alert-warning', role: 'status' }, h('span', { class: 'alert-icon' }, '!'), h('div', null, h('strong', null, 'Before you run it'), h('ul', { class: 'pv-tight' }, bad.map(function (b) { return h('li', null, b); })))));
      if (err) notes.push(h('div', { class: 'alert alert-danger', role: 'alert' }, h('span', { class: 'alert-icon' }, '!'), h('span', null, err)));
      if (!plan) { UI.mount(review, notes); return; }
      const toBuild = own.filter(function (t) { return !t.page; }).map(function (t) { return 'A page for ' + t.name + ' (tick "Give it a page" in step 4, or copy the Customers page)'; }).concat(bpOf(f.blueprint).toBuild || []);
      UI.mount(review, notes,
        h('div', { class: 'pv-stats' }, [['Pages', plan.nav.length], ['Server modules', plan.modules.length], ['Tables', plan.tables.length], ['Google permissions', plan.scopes.length], ['Script Properties', plan.properties.required.length + plan.properties.optional.length], ['Triggers', plan.triggers.length]].map(function (s) {
          return h('div', { class: 'card pv-stat' }, h('strong', null, String(s[1])), h('span', { class: 'muted small' }, s[0]));
        })),
        block('Deployment', 'Web app settings written to appsscript.json.', h('p', { class: 'small', style: { margin: 0 } }, 'Sign-in: ', h('strong', null, o.auth), ' · execute as ', h('code', null, o.executeAs), ' · access ', h('code', null, o.access), ' · home page ', h('strong', null, (plan.nav.filter(function (p) { return p.name === o.home; })[0] || {}).title || o.home), o.standalone ? ' · standalone' : ' · bound to a spreadsheet')),
        block('Navigation', 'The menu in this order (KitPages.gs). Your tables\' pages use the generic records page.', chips(plan.nav.map(function (p) { return p.title + (p.table ? ' ★' : '') + (p.minRole !== (specOf(p.name) || { minRole: p.minRole }).minRole ? ' (' + p.minRole + '+)' : ''); }))),
        block('Server files', 'Copied unchanged from the kit (Config.gs, Schemas.gs and AppRoutes.gs are written for this app).' + (o.add.length ? ' Added on request: ' + o.add.join(', ') + '.' : ''), chips(plan.backend.concat(plan.modules, plan.integrations).map(base), true)),
        block('Spreadsheet tables', 'Created by setupDatabase().' + (own.length ? ' Your own: ' + own.map(function (t) { return t.name; }).join(', ') + '.' : ''), chips(plan.tables)),
        block('Google permissions (OAuth scopes)', 'People are asked to allow exactly these the first time.', chips(plan.scopes.map(function (s) { return s.replace('https://www.googleapis.com/auth/', ''); }), true)),
        block('Script Properties to set', 'Project Settings → Script properties (secrets can also be set in the app\'s Settings → Integrations).',
          h('div', { class: 'stack-sm' }, h('div', null, h('span', { class: 'small' }, 'Needed by included features: '), chips(plan.properties.required, true)), h('div', null, h('span', { class: 'small' }, 'Optional: '), chips(plan.properties.optional, true)))),
        block('Triggers', 'Installed by installTriggers(), run from the account that should own automations.', chips(plan.triggers, true)),
        toBuild.length ? block('Usually still to build', 'Screens the kit has no page for yet — the project prompt lists them for your agent.', h('ul', { class: 'pv-tight' }, toBuild.map(function (t) { return h('li', { class: 'small' }, t); }))) : null);
    }

    const step = function (n, title, body, tools) {
      const head = h('h2', { id: 'pj-h' + n, class: 'pv-step-h', tabindex: '-1' }, n + '. ' + title);
      return h('section', { class: 'card card-body stack-sm pv-step', 'aria-labelledby': 'pj-h' + n }, tools ? h('div', { class: 'row-between' }, head, tools) : head, body);
    };
    UI.mount(panel, h('div', { class: 'stack pv-maker' + (prefs.advanced ? ' pv-advanced' : '') },
      h('div', { class: 'row-between pv-maker-top' },
        h('p', { class: 'pv-section-intro', style: { margin: 0 } }, 'Make a new branded Apps Script app from the kit: choose a blueprint and pages, add your company details and your own tables, and describe what the app must do. The plan is worked out from the kit\'s own files — the same way tools/create-app.mjs does it — so you see the Google permissions and settings before anything is created. You get a project prompt (Markdown) for your AI coding agent, an answers file, and the commands to create the project. Nothing leaves this browser.'),
        h('div', { class: 'row pv-maker-tools' }, opts.fullPage ? h('a', { class: 'btn btn-sm', href: opts.fullPage }, 'Open on its own page') : null,
          opts.catalog ? h('a', { class: 'btn btn-sm btn-ghost', href: opts.catalog }, 'Component catalog') : null, loadBtn, saveAnswers, resetBtn, fileIn)),
      h('div', { class: 'card card-body pv-projbar' },
        h('label', { class: 'pv-projbar-sel' }, h('span', { class: 'small muted' }, 'Project'), projectSel), projectMenu, examplesBtn,
        h('span', { class: 'spacer' }), h('span', { class: 'small muted pv-mode-label' }, 'Options'), modeBox),
      h('div', { class: 'pv-maker-layout' },
        h('nav', { class: 'card pv-nav', 'aria-label': 'Steps' }, navList),
        h('div', { class: 'stack pv-steps-col' },
          step(1, 'Blueprint', bpList),
          step(2, 'Pages', h('div', { class: 'stack-sm' }, pageFilter, pagesBox,
            h('div', { class: 'stack-sm' }, h('span', { class: 'label' }, 'Menu order'),
              h('span', { class: 'help', style: { margin: 0 } }, 'Move pages up or down. ' + 'Advanced: rename a page, put it in another menu section, or let only higher roles open it (its server routes check roles anyway).'), orderBox),
            field('pj-home', 'Home page', homeSel, 'The page the web app opens.'))),
          step(3, 'Your app', details),
          step(4, 'Your own tables', h('div', { class: 'stack-sm' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'Optional. New tables create-app writes into src/Schemas.gs (setupDatabase makes their sheets; the records.* routes serve them with the roles you set). "Give it a page" adds a working page for the table. They travel in the answers file.'), tablesNote, tablesBox)),
          step(5, 'Add kit features', h('div', { class: 'stack-sm' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'Optional. Kit files your pages don\'t need but your app will use: create-app copies them, and their Google permissions and Script Properties join the plan.'), addBox)),
          step(6, 'Describe it', h('div', { class: 'stack-sm' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'All optional. Whatever you leave empty, the prompt asks your agent to propose and check with you.'), describe, extrasBox)),
          step(7, 'What you get', review),
          step(8, 'Project prompt', h('div', { class: 'stack-sm' },
            h('p', { class: 'muted small', style: { margin: 0 } }, 'A build brief for an AI coding agent: your answers, every page with its server actions and rules, the tables and their fields, permissions, settings, the build steps with exact commands, the skills in order and the checks for "done". Paste it into your agent opened in the kit folder. create-app also writes it into the new project as BRIEF.md.'),
            h('div', { class: 'form-grid' }, field('pj-agent', 'Your AI agent', agentSel, 'Sets the first line: how this agent starts a kit skill.'), field('pj-detail', 'Detail', detailSel),
              field('pj-mode', 'How the agent works', modeSel, 'Guided waits for you after each step; autonomous keeps going and stops only before deploying, sending or deleting.', true)),
            briefInfo, briefBox), h('div', { class: 'row' }, copyBtn(function () { return briefText; }, 'Copy prompt', 'Project prompt', 'btn-primary'), downloadBtn)),
          step(9, 'Or create it yourself', h('div', { class: 'stack-sm' }, cmdBox, cmdNote), copyBtn(function () { return cmdBox.textContent; }, 'Copy commands', 'Commands'))))));
    renderProjectSel(); renderBlueprints(); renderPages(); syncAuth(); renderTables(); syncPlaceholders(); update();

    if (panel._kpHash) window.removeEventListener('hashchange', panel._kpHash); // mount() runs again after Load / Start over / switching projects
    panel._kpHash = function () { if (location.hash.indexOf(prefix) === 0) { applyHash(); renderPages(); update(); } };
    window.addEventListener('hashchange', panel._kpHash);
    return { load: load, answers: answersNow, prompt: function () { return briefText; }, plan: function () { return lastPlan; } };
  }

  root.KitProject = { mount: mount, themeButton: themeButton, examples: EXAMPLES, tableTemplates: TABLE_TEMPLATES };

  // The app maker's own page (previews/app-maker.html, dist/gas-app-maker.html)
  if (document.body && document.body.getAttribute('data-page') === 'app-maker') {
    UI.mount(document.getElementById('theme-slot'), themeButton());
    const catalog = document.body.getAttribute('data-catalog') || 'index.html';
    root.KitProjectPage = mount(document.getElementById('maker'), { hashPrefix: '#', catalog: catalog });
  }
})(window);
