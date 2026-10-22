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
    const pages = (o.pages && o.pages.length ? o.pages : bp.pages).slice();
    const unknown = pages.filter(function (n) { return !D.pages.some(function (p) { return p.name === n; }); });
    if (unknown.length) throw new Error('Unknown page(s): ' + unknown.join(', '));
    const home = o.home || (pages.indexOf(bp.home) !== -1 ? bp.home : pages[0]);
    if (pages.indexOf(home) === -1) throw new Error('The home page must be one of the chosen pages.');
    return { blueprint: bp, auth: auth, executeAs: executeAs, access: access, pages: pages, home: home, standalone: !!o.standalone, tables: customTables(D, o.tables) };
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
        return x;
      });
      const a = t.access || {};
      const access = { read: a.read || 'viewer', write: a.write || 'editor', delete: a.delete || 'admin' };
      ['read', 'write', 'delete'].forEach(function (k) { if (TABLE_ROLES.indexOf(access[k]) === -1) fail(where + ': the ' + k + ' role is one of ' + TABLE_ROLES.join(', ') + '.'); });
      const ownRows = String(t.ownRows || '');
      if (ownRows && !out.some(function (f) { return f.name === ownRows && f.type === 'email'; })) fail(where + ': "customers see only their own rows" needs an email field of this table.');
      return { name: name, fields: out, access: access, ownRows: ownRows };
    });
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
    const integrations = D.integrations.filter(function (f) { return needed.has(base(f)) || arIntegrations.has(f); });
    for (let j = 0; j < integrations.length; j++) { // integrations another one's header "Needs:" (AiTools.gs → AiClient.gs)
      D.files[integrations[j]].needs.forEach(function (n) { const f = D.integrations.find(function (x) { return base(x) === n; }); if (f && integrations.indexOf(f) === -1) integrations.push(f); });
    }
    integrations.sort(function (a, b) { return D.integrations.indexOf(a) - D.integrations.indexOf(b); });
    const useJobs = needed.has('Jobs.gs') || modules.some(function (m) { return D.files[m].jobs; }) || o.pages.indexOf('Automations') !== -1 ||
      sorted(actions).some(function (a) { return a.indexOf('jobs.') === 0; });
    const useTriggers = useJobs || modules.some(function (m) { return D.files[m].triggers; });
    const optional = {
      'templates/backend/Http.gs': needed.has('Http.gs') || integrations.some(function (f) { return D.files[f].http; }),
      'templates/backend/Jobs.gs': useJobs,
      'templates/backend/Triggers.gs': useTriggers,
      'templates/backend/Webhook.gs': integrations.some(function (f) { return /WhatsApp|Razorpay/.test(f); })
    };
    const backend = D.backend.filter(function (f) { return D.core.indexOf(f) !== -1 || optional[f]; });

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
      options: o, actions: sorted(actions), modules: modules, integrations: integrations, backend: backend, appRouteKeys: appRouteKeys,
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
    add('answers', f.answersFile); // own tables travel in the answers file (no flag for them)
    add('out', f.out || '../' + slug(f.name || 'my-app'));
    return args.join(' ');
  }

  /** Same folder name rule as slug() in tools/lib/create-app.mjs. */
  function slug(name) { return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-app'; }

  root.KitPlanner = { plan: plan, options: options, command: command, slug: slug, customTables: customTables, FIELD_TYPES: FIELD_TYPES, TABLE_ROLES: TABLE_ROLES };
})(typeof window !== 'undefined' ? window : globalThis);
