/* ==========================================================================
   Project planner for the browser's "New project" wizard.
   Rebuilds what tools/create-app.mjs planApp() works out — modules, backend
   files, integrations, tables, OAuth scopes, Script Properties, triggers —
   from the facts in GAS_CATALOG.planner (tools/lib/planner-data.mjs), since
   the browser cannot read the kit's .gs files. Keep each step in the same
   order as planApp(); tests/planner.test.mjs fails if the results differ.
   Classic script (no modules) so it works from file:// and in a Node VM.
   ========================================================================== */
(function (root) {
  'use strict';
  const ACCESS = ['MYSELF', 'DOMAIN', 'ANYONE', 'ANYONE_ANONYMOUS'];
  const AUTH = ['google', 'password', 'both'];
  const base = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
  const sorted = function (set) { return Array.from(set).sort(); };

  function blueprintOf(D, id) {
    const bp = D.blueprints.find(function (b) { return b.id === (id || 'starter'); });
    if (!bp) throw new Error('Unknown blueprint "' + id + '". Blueprints: ' + D.blueprints.map(function (b) { return b.id; }).join(', '));
    return bp;
  }

  /** Same defaults and rules as normalize() for the options that change the plan. */
  function options(D, o) {
    const bp = blueprintOf(D, o.blueprint);
    const auth = o.auth || bp.auth;
    if (AUTH.indexOf(auth) === -1) throw new Error('Sign-in: google, password or both.');
    // App accounts need the script to run as the owner (the visitor may have no Google account) — kit rule.
    const executeAs = auth === 'google' ? (o.executeAs || 'USER_DEPLOYING') : 'USER_DEPLOYING';
    const access = o.access || (auth === 'google' ? 'DOMAIN' : 'ANYONE_ANONYMOUS');
    if (ACCESS.indexOf(access) === -1) throw new Error('Access: ' + ACCESS.join(', ') + '.');
    if (auth === 'password' && access !== 'ANYONE_ANONYMOUS') throw new Error('Password sign-in: people without a Google account can only open an ANYONE_ANONYMOUS web app.');
    const tables = customTables(D, o.tables);
    // `pages` is the navigation order. It may name own tables' pages; those not named go last.
    const ownPages = tables.filter(function (t) { return t.page; }).map(function (t) { return t.name; });
    const isKit = function (n) { return D.pages.some(function (p) { return p.name === n; }); };
    const asked = [];
    (o.pages && o.pages.length ? o.pages : bp.pages).forEach(function (n) { n = String(n); if (asked.indexOf(n) === -1) asked.push(n); });
    const unknown = asked.filter(function (n) { return !isKit(n) && ownPages.indexOf(n) === -1; });
    if (unknown.length) throw new Error('Unknown page(s): ' + unknown.join(', '));
    const pages = asked.filter(isKit); // kit pages: they decide files, routes and scopes
    const nav = asked.concat(ownPages.filter(function (n) { return asked.indexOf(n) === -1; }));
    const home = o.home || (pages.indexOf(bp.home) !== -1 ? bp.home : nav[0]);
    if (nav.indexOf(home) === -1) throw new Error('The home page must be one of the chosen pages.');
    const add = normalizeAdd(D, o.add);
    const pageSettings = normalizePageSettings(o.pageSettings, nav, pageDefaults(D, tables));
    return { blueprint: bp, auth: auth, executeAs: executeAs, access: access, pages: pages, nav: nav, home: home, standalone: !!o.standalone, tables: tables, add: add, pageSettings: pageSettings };
  }

  // --add and page settings: the same rules and messages as normalizeAdd() / normalizePageSettings() in tools/lib/create-app.mjs.
  function normalizeAdd(D, list) {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) fail('Add: a list of kit file names, e.g. I18n, Stripe.');
    const names = list.map(function (n) { return String(n).trim().replace(/\.gs$/, ''); }).filter(Boolean);
    const unknown = names.filter(function (n) { return D.addable.indexOf(n) === -1; });
    if (unknown.length) fail('Add: unknown ' + unknown.join(', ') + '. Kit files you can add: ' + D.addable.join(', ') + '.');
    return D.addable.filter(function (n) { return names.indexOf(n) !== -1; });
  }

  const ROLES = ['none', 'customer', 'viewer', 'editor', 'admin']; // APP.ROLES in Config.gs, lowest first
  const TEXT_RE = /[\u0000-\u001f<>]/;

  /** A table name as a page title: WorkOrders → Work orders. */
  function humanize(name) {
    return String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ').map(function (w, i) { return i ? w.toLowerCase() : w; }).join(' ');
  }

  function pageDefaults(D, tables) {
    const out = {};
    D.pages.forEach(function (s) { out[s.name] = { title: s.title, section: s.section, icon: s.icon, minRole: s.minRole }; });
    tables.filter(function (t) { return t.page; }).forEach(function (t) { out[t.name] = { title: humanize(t.name), section: 'Records', icon: 'list', minRole: t.access.read, table: t.name }; });
    return out;
  }

  function normalizePageSettings(ps, nav, defaults) {
    if (ps === undefined || ps === null) return {};
    if (typeof ps !== 'object' || Array.isArray(ps)) fail('Page settings: an object with a key per page name.');
    const out = {};
    nav.filter(function (name) { return Object.prototype.hasOwnProperty.call(ps, name); }).forEach(function (name) {
      const s = ps[name] || {}, d = defaults[name], where = 'Page ' + name, x = {};
      if (typeof s !== 'object') fail(where + ': settings are an object { title, section, minRole }.');
      const title = String(s.title === undefined || s.title === null ? '' : s.title).trim();
      if (title && (title.length > 40 || TEXT_RE.test(title))) fail(where + ': a title of at most 40 characters, no < or >.');
      if (title && title !== d.title) x.title = title;
      const section = String(s.section === undefined || s.section === null ? '' : s.section).trim();
      if (section && (section.length > 30 || TEXT_RE.test(section))) fail(where + ': a navigation section of at most 30 characters, no < or >.');
      if (section && section !== d.section) x.section = section;
      const role = String(s.minRole || '');
      if (role && ROLES.indexOf(role) === -1) fail(where + ': the minimum role is one of ' + ROLES.join(', ') + '.');
      if (role && ROLES.indexOf(role) < ROLES.indexOf(d.minRole)) fail(where + ': at least ' + d.minRole + ' — its server routes need that role; a page can only be made stricter.');
      if (role && role !== d.minRole) x.minRole = role;
      if (Object.keys(x).length) out[name] = x;
    });
    return out;
  }

  /** Every page in navigation order with its settings applied (navPages() in tools/lib/create-app.mjs). */
  function navPages(D, o) {
    const d = pageDefaults(D, o.tables);
    return o.nav.map(function (name) {
      const x = Object.assign({ name: name }, d[name], o.pageSettings[name] || {});
      if (x.table) x.file = 'RecordsPage';
      return x;
    });
  }

  // Own tables: the same rules and messages as normalizeTables() in tools/lib/create-app.mjs.
  const FIELD_TYPES = ['string', 'text', 'email', 'phone', 'url', 'number', 'integer', 'money', 'boolean', 'date', 'datetime', 'enum'];
  const AUTO_FIELDS = ['id', 'createdAt', 'updatedAt', 'archivedAt'];
  const TABLE_ROLES = ['customer', 'viewer', 'editor', 'admin'];
  const fail = function (msg) { throw new Error(msg); };
  function customTables(D, list) {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) fail('Own tables: a list of tables.');
    if (list.length > 10) fail('Own tables: at most 10.');
    const seen = [];
    return list.map(function (t, i) {
      t = t || {};
      const name = String(t.name || '').trim();
      const where = 'Table ' + (name || i + 1);
      if (!/^[A-Z][A-Za-z0-9]{1,39}$/.test(name)) fail(where + ': a name like Members or WorkOrders (letters and digits, starting with a capital).');
      if (D.schemaTables.indexOf(name) !== -1) fail(where + ': the kit already has a table with this name. Choose another name, or describe changes to the kit table in Data.');
      if (seen.indexOf(name) !== -1) fail(where + ': the name is used twice.');
      seen.push(name);
      const fields = Array.isArray(t.fields) ? t.fields : [];
      if (!fields.length) fail(where + ': add at least one field.');
      if (fields.length > 40) fail(where + ': at most 40 fields.');
      const names = [];
      const out = fields.map(function (f, j) {
        f = f || {};
        const fname = String(f.name || '').trim();
        const fw = where + ', field ' + (fname || j + 1);
        if (!/^[a-z][A-Za-z0-9]{0,39}$/.test(fname)) fail(fw + ': a name like fullName or dueDate (letters and digits, starting lower-case).');
        if (AUTO_FIELDS.indexOf(fname) !== -1) fail(fw + ': added automatically, leave it out.');
        if (names.indexOf(fname) !== -1) fail(fw + ': the name is used twice.');
        names.push(fname);
        const type = String(f.type || 'string');
        if (FIELD_TYPES.indexOf(type) === -1) fail(fw + ': the type is one of ' + FIELD_TYPES.join(', ') + '.');
        const x = { name: fname, type: type, required: !!f.required, unique: !!f.unique };
        if (type === 'enum') {
          const values = (Array.isArray(f.values) ? f.values : String(f.values || '').split(',')).map(function (v) { return String(v).trim(); }).filter(Boolean);
          if (!values.length || values.length > 30) fail(fw + ': give 1 to 30 choices, separated by commas.');
          if (values.some(function (v) { return v.length > 60 || /[\u0000-\u001f]/.test(v); })) fail(fw + ': each choice at most 60 characters.');
          if (values.some(function (v, k) { return values.indexOf(v) !== k; })) fail(fw + ': a choice is listed twice.');
          x.values = values;
        }
        fieldLimits(f, x, fw);
        return x;
      });
      const a = t.access || {};
      const access = { read: a.read || 'viewer', write: a.write || 'editor', delete: a.delete || 'admin' };
      ['read', 'write', 'delete'].forEach(function (k) { if (TABLE_ROLES.indexOf(access[k]) === -1) fail(where + ': the ' + k + ' role is one of ' + TABLE_ROLES.join(', ') + '.'); });
      const ownRows = String(t.ownRows || '');
      if (ownRows && !out.some(function (f) { return f.name === ownRows && f.type === 'email'; })) fail(where + ': "customers see only their own rows" needs an email field of this table.');
      const ownWrite = !!t.ownWrite;
      if (ownWrite && !ownRows) fail(where + ': "customers add and edit their own rows" needs "customers see only their own rows".');
      const page = !!t.page;
      if (page && D.pages.some(function (p) { return p.name === name; })) fail(where + ': the kit has a page with this name; choose another table name or leave out its page.');
      return { name: name, fields: out, access: access, ownRows: ownRows, ownWrite: ownWrite, page: page };
    });
  }

  const LENGTH_TYPES = ['string', 'text'], NUMBER_TYPES = ['number', 'integer', 'money'];
  const DEFAULT_TYPES = ['string', 'text', 'enum', 'boolean', 'number', 'integer', 'money'];
  const blank = function (v) { return v === undefined || v === null || v === ''; };

  /** fieldLimits() of tools/lib/create-app.mjs: min/max (length of text, size of numbers) and a default value. */
  function fieldLimits(f, x, fw) {
    ['min', 'max'].forEach(function (k) {
      if (blank(f[k])) return;
      if (LENGTH_TYPES.indexOf(x.type) === -1 && NUMBER_TYPES.indexOf(x.type) === -1) fail(fw + ': min and max apply to text and number fields only.');
      const n = Number(f[k]);
      if (!isFinite(n)) fail(fw + ': ' + k + ' must be a number.');
      if (LENGTH_TYPES.indexOf(x.type) !== -1 && (!Number.isInteger(n) || n < 0 || n > 50000)) fail(fw + ': ' + k + ' is a length from 0 to 50000 characters.');
      x[k] = n;
    });
    if (x.min !== undefined && x.max !== undefined && x.min > x.max) fail(fw + ': min is larger than max.');
    if (blank(f.default)) return;
    if (DEFAULT_TYPES.indexOf(x.type) === -1) fail(fw + ': a default value is for text, number, choice and yes/no fields only.');
    let v = f.default;
    if (x.type === 'boolean') {
      if (v !== true && v !== false && v !== 'true' && v !== 'false') fail(fw + ': the default is true or false.');
      v = v === true || v === 'true';
    } else if (NUMBER_TYPES.indexOf(x.type) !== -1) {
      v = Number(v);
      if (!isFinite(v) || (x.type === 'integer' && !Number.isInteger(v))) fail(fw + ': the default must be ' + (x.type === 'integer' ? 'a whole number.' : 'a number.'));
      if ((x.min !== undefined && v < x.min) || (x.max !== undefined && v > x.max)) fail(fw + ': the default is outside min and max.');
    } else {
      v = String(v);
      if (v.length > 200 || /[\u0000-\u001f]/.test(v)) fail(fw + ': the default is at most 200 characters on one line.');
      if (x.type === 'enum' && x.values.indexOf(v) === -1) fail(fw + ': the default must be one of the choices.');
      if ((x.min !== undefined && v.length < x.min) || (x.max !== undefined && v.length > x.max)) fail(fw + ': the default is outside min and max.');
    }
    x.default = v;
  }

  /** The plan for one set of options (see planApp in tools/lib/create-app.mjs). */
  function plan(D, input) {
    const o = options(D, input || {});
    const specs = o.pages.map(function (n) { return D.pages.find(function (p) { return p.name === n; }); });
    const owners = D.owners;

    const actions = new Set(D.sidebarActions);
    specs.forEach(function (s) { s.actions.forEach(function (a) { actions.add(a); }); });
    const unowned = sorted(actions).filter(function (a) { return !owners[a] && D.mockOnly.indexOf(a) === -1; });
    if (unowned.length) throw new Error('No server route for: ' + unowned.join(', '));

    const ownerFiles = new Set(sorted(actions).map(function (a) { return owners[a]; }).filter(Boolean));
    const modules = D.modules.filter(function (f) { return ownerFiles.has(f) || (o.auth !== 'google' && /\/Accounts\.gs$/.test(f)); });
    for (let i = 0; i < modules.length; i++) { // modules another module needs (Accounts.gs → People.gs)
      D.files[modules[i]].needs.forEach(function (n) { const f = D.modules.find(function (x) { return base(x) === n; }); if (f && modules.indexOf(f) === -1) modules.push(f); });
    }
    modules.sort(function (a, b) { return D.modules.indexOf(a) - D.modules.indexOf(b); });
    const appRouteKeys = sorted(actions).filter(function (a) { return owners[a] === D.appRoutesFile; });
    const ar = [D.appRoutesBase].concat(appRouteKeys.map(function (k) { return D.appRoutes[k]; }));
    const arIntegrations = new Set();
    ar.forEach(function (r) { r.integrations.forEach(function (f) { arIntegrations.add(f); }); });

    const needed = new Set();
    modules.forEach(function (m) { D.files[m].needs.forEach(function (n) { needed.add(n); }); });
    o.blueprint.integrations.forEach(function (n) { needed.add(n + '.gs'); });
    o.add.forEach(function (n) { needed.add(n + '.gs'); }); // --add: integrations, Jobs, Http (Triggers and the libraries below)
    const integrations = D.integrations.filter(function (f) { return needed.has(base(f)) || arIntegrations.has(f); });
    for (let j = 0; j < integrations.length; j++) { // integrations another one's header "Needs:" (AiTools.gs → AiClient.gs)
      D.files[integrations[j]].needs.forEach(function (n) { const f = D.integrations.find(function (x) { return base(x) === n; }); if (f && integrations.indexOf(f) === -1) integrations.push(f); });
    }
    integrations.sort(function (a, b) { return D.integrations.indexOf(a) - D.integrations.indexOf(b); });
    const useJobs = needed.has('Jobs.gs') || modules.some(function (m) { return D.files[m].jobs; }) || o.pages.indexOf('Automations') !== -1 ||
      sorted(actions).some(function (a) { return a.indexOf('jobs.') === 0; });
    const useTriggers = useJobs || needed.has('Triggers.gs') || modules.some(function (m) { return D.files[m].triggers; });
    const optional = {
      'templates/backend/Http.gs': needed.has('Http.gs') || integrations.some(function (f) { return D.files[f].http; }),
      'templates/backend/Jobs.gs': useJobs,
      'templates/backend/Triggers.gs': useTriggers,
      'templates/backend/Webhook.gs': integrations.some(function (f) { return /WhatsApp|Razorpay/.test(f); })
    };
    const backend = D.backend.filter(function (f) { return D.core.indexOf(f) !== -1 || optional[f]; })
      .concat(D.optionalBackend.filter(function (f) { return needed.has(base(f)); })); // libraries asked for with --add

    const want = new Set(['Users']);
    modules.forEach(function (m) { D.files[m].tables.forEach(function (t) { want.add(t); }); });
    ar.forEach(function (r) { r.tables.forEach(function (t) { want.add(t); }); });
    specs.forEach(function (s) { s.tables.forEach(function (t) { want.add(t); }); });
    o.blueprint.tables.forEach(function (t) { want.add(t); });
    const tables = D.schemaTables.filter(function (t) { return want.has(t); })
      .concat(o.tables.map(function (t) { return t.name; })); // own tables last

    const files = backend.concat(modules, integrations);
    let scopes = [];
    const addScope = function (s) { if (scopes.indexOf(s) === -1) scopes.push(s); };
    files.forEach(function (f) { D.files[f].scopes.forEach(addScope); });
    ar.forEach(function (r) { r.scopes.forEach(addScope); });
    // planApp collects scopes in the kit's SCOPES order, then sorts by it; do the same.
    const order = D.scopeOrder;
    const rank = function (s) { return order.indexOf(s.replace('/spreadsheets', '/spreadsheets.currentonly')); };
    scopes.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    if (o.standalone) scopes = scopes.map(function (s) { return /\/spreadsheets\.currentonly$/.test(s) ? 'https://www.googleapis.com/auth/spreadsheets' : s; });
    scopes.sort(function (a, b) { return rank(a) - rank(b); });

    const secrets = new Set(), settings = new Set();
    files.map(function (f) { return D.files[f]; }).concat(ar).forEach(function (x) {
      x.secrets.forEach(function (p) { secrets.add(p); });
      x.settings.forEach(function (p) { settings.add(p); });
    });
    const required = sorted(secrets);
    const optionalProps = sorted(settings).filter(function (p) { return p.indexOf('SETTING_') !== 0 && required.indexOf(p) === -1; });
    if (o.standalone && required.indexOf('SPREADSHEET_ID') === -1) optionalProps.unshift('SPREADSHEET_ID');
    const triggers = new Set();
    modules.forEach(function (m) { D.files[m].handlers.forEach(function (t) { triggers.add(t); }); });

    return {
      options: o, nav: navPages(D, o), actions: sorted(actions), modules: modules, integrations: integrations, backend: backend, appRouteKeys: appRouteKeys,
      tables: tables, scopes: scopes, properties: { required: required, optional: optionalProps }, triggers: sorted(triggers)
    };
  }

  /** Shell-quotes a value for the create-app command (POSIX shells and PowerShell both accept "…"). */
  function quote(v) { return /^[\w.,:/#@+-]+$/.test(v) ? v : '"' + String(v).replace(/(["\\$`])/g, '\\$1') + '"'; }

  /** The `node tools/create-app.mjs …` command for these choices; only non-default flags are added. */
  function command(D, f) {
    const bp = blueprintOf(D, f.blueprint);
    const args = ['node', 'tools/create-app.mjs', '--blueprint', bp.id, '--name', quote(f.name || 'My app')];
    const add = function (flag, v) { if (v) args.push('--' + flag, quote(v)); };
    add('company', f.company);
    if (f.color && f.color.toLowerCase() !== '#0f766e') add('color', f.color);
    add('logo', f.logo);
    if (f.locale && f.locale !== 'en-IN') add('locale', f.locale);
    if (f.currency && f.currency !== 'INR') add('currency', f.currency);
    if (f.timeZone && f.timeZone !== 'Asia/Kolkata') add('timezone', f.timeZone);
    add('support-email', f.supportEmail);
    if (f.auth && f.auth !== bp.auth) add('auth', f.auth);
    add('access', f.access); // set only by create-app --brief; the wizard keeps the defaults
    add('execute-as', f.executeAs);
    if (f.pages && f.pages.join(',') !== bp.pages.join(',')) add('pages', f.pages.join(','));
    if (f.home && f.home !== (f.pages && f.pages.indexOf(bp.home) === -1 ? (f.pages || bp.pages)[0] : bp.home)) add('home', f.home);
    if (f.standalone) args.push('--standalone');
    if (f.add && f.add.length) add('add', f.add.join(','));
    add('answers', f.answersFile); // own tables and page settings travel in the answers file (no flags for them)
    add('out', f.out || '../' + slug(f.name || 'my-app'));
    return args.join(' ');
  }

  /** Same folder name rule as slug() in tools/lib/create-app.mjs. */
  function slug(name) { return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-app'; }

  root.KitPlanner = { plan: plan, options: options, command: command, slug: slug, customTables: customTables, humanize: humanize,
    FIELD_TYPES: FIELD_TYPES, TABLE_ROLES: TABLE_ROLES, ROLES: ROLES };
})(typeof window !== 'undefined' ? window : globalThis);
