/* ==========================================================================
   Project prompt for the browser's "New project" wizard (and create-app --brief).
   Turns the wizard's choices, the plan from previews/planner.js and the facts in
   GAS_CATALOG.planner (tools/lib/planner-data.mjs) into one Markdown file an AI
   coding agent can build the app from: the eight-part brief of PROMPT-GUIDE.md,
   the plan worked out from the kit's files, the build stages of APP-FLOWS.md
   with exact commands, the skills in order, working rules and acceptance checks.
   Every fact in the output comes from the kit; parts the person left blank are
   marked for the agent to propose. Classic script (no modules) so it works from
   file:// and in a Node VM (tools/lib/brief.mjs). Tests: tests/brief.test.mjs.
   ========================================================================== */
(function (root) {
  'use strict';
  const SCOPE = 'https://www.googleapis.com/auth/';
  const base = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
  const code = function (x) { return '`' + x + '`'; };
  const codes = function (list) { return list.length ? list.map(code).join(', ') : 'none'; };
  const cell = function (s) { return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); };
  const has = function (list, re) { return list.some(function (f) { return re.test(f); }); };

  // How each agent starts a skill (PROMPT-GUIDE.md section 2, AGENT-SETUP.md).
  const AGENTS = [
    ['claude-plugin', 'Claude Code (kit as a plugin)', function (s) { return '/gas:' + s; }],
    ['claude', 'Claude Code (skills installed)', function (s) { return '/' + s; }],
    ['codex', 'Codex', function (s) { return '$' + s; }],
    ['antigravity', 'Antigravity', null],
    ['gemini', 'Gemini CLI', null],
    ['cursor', 'Cursor', null],
    ['copilot', 'GitHub Copilot', null],
    ['other', 'Another assistant (no skills)', function () { return 'Read SKILL.md in the Google Apps Script kit folder first: it routes to the right skill file for each step below.'; }]
  ];
  function firstLine(agent, skill) {
    const a = AGENTS.filter(function (x) { return x[0] === agent; })[0] || AGENTS[0];
    return a[2] ? a[2](skill) : 'Use the ' + skill + ' skill.';
  }
  const skillRef = function (agent, s) { return agent === 'other' ? code('skills/' + s + '/SKILL.md') : code(s); };

  // Kit templates that sit beside the pages; the generator does not copy them, the agent adds them.
  const EXTRAS = [
    { id: 'chat', label: 'Google Chat app', what: 'Commands and cards in Google Chat that call the same routes as the pages, as the person in Chat (their role in Users & roles).',
      files: ['templates/integrations/ChatAddOn.gs'], skill: 'gas-chat-apps', guide: 'skills/gas-chat-apps/SKILL.md', check: 'Who commands run as, and the slash-command text (recipe 35)' },
    { id: 'studio', label: 'Workspace Studio steps', what: '"Add a record" and "Find a record" steps for no-code flows in Google Workspace Studio.',
      files: ['templates/integrations/StudioSteps.gs', 'templates/studio/manifest-fragment.json'], skill: 'gas-workspace-addons', guide: 'recipes/34-workspace-studio-steps.md', check: 'The manifest path and who a step runs as (recipe 35)' },
    { id: 'starter', label: 'Workspace Studio starter', what: 'A record added in the app starts people\'s own Studio flows, read with the flow owner\'s role; checked about once an hour (an add-on\'s time-driven trigger runs at most hourly).',
      files: ['templates/integrations/StudioStarters.gs', 'templates/studio/starter-manifest-fragment.json'], skill: 'gas-workspace-addons', guide: 'recipes/37-workspace-studio-starters.md', check: 'Whether the lifecycle function runs as the person and may create the hourly trigger (recipe 37)' },
    { id: 'links', label: 'Link previews (smart chips)', what: 'A pasted link to a record shows a card in Docs, Sheets and Slides, read with the person\'s role.',
      files: ['templates/integrations/LinkPreviews.gs', 'templates/link-previews/manifest-fragment.json'], skill: 'gas-workspace-addons', guide: 'skills/gas-workspace-addons/SKILL.md', check: 'Whether script.google.com link patterns are accepted (recipe 35)' },
    { id: 'looker', label: 'Looker Studio connector', what: 'Read-only reports for many viewers over the app\'s tables, with the same roles and row rules.',
      files: ['templates/integrations/LookerConnector.gs', 'templates/looker/manifest-fragment.json'], skill: 'gas-dashboard-builder', guide: 'skills/gas-dashboard-builder/SKILL.md', check: 'Whose identity getData runs as, for owner\'s and viewer\'s credentials (recipe 35)' },
    { id: 'sheets', label: 'Sheet formulas and macros', what: 'Custom functions and macros for people who work in the bound spreadsheet itself.',
      files: ['templates/sheets/CustomFunctions.gs', 'templates/sheets/Macros.gs', 'templates/sheets/manifest-fragment.json'], skill: 'gas-sheets-power', guide: 'skills/gas-sheets-power/SKILL.md', check: 'What a cell shows on an error, and the macro menu (recipe 35)' },
    { id: 'agent', label: 'AI agent access (MCP)', what: 'An allowlisted JSON-RPC endpoint plus a local MCP bridge, so an AI agent can read and add records with a key.',
      files: ['templates/integrations/AgentApi.gs', 'templates/integrations/mcp-bridge/server.mjs'], skill: 'gas-api-integrations', guide: 'recipes/25-ai-features.md', check: 'The /exec endpoint with a test key (live-check)' }
  ];

  const AUTH_TEXT = {
    google: 'Google accounts. Everyone who uses the app has one the app can see; roles come from the Users page.',
    password: 'App accounts only (login ID + password, `templates/modules/Accounts.gs`). The Google account is ignored; roles come from the Users page.',
    both: 'Google accounts or app accounts (login ID + password, `templates/modules/Accounts.gs`) for people without one; roles come from the Users page.'
  };
  const ROLE_TEXT = { none: 'anyone (public)', customer: 'customers (own rows) and up', viewer: 'viewers and up', editor: 'editors and up', admin: 'admins only' };

  function fieldRules(f) {
    const r = [];
    if (f.required) r.push('required');
    if (f.unique) r.push('unique');
    if (f.values) r.push('one of: ' + f.values.join(', '));
    if (f.ref) r.push('links to a ' + f.ref + ' record (holds its id)');
    if (f.type === 'autonumber') r.push('auto-numbered by the server' + (f.prefix ? ' (' + f.prefix + '…)' : ''));
    if (f.type === 'image') r.push('photo (app-image reference or URL)');
    const chars = f.type === 'string' || f.type === 'text' ? ' characters' : '';
    if (f.min !== undefined) r.push('at least ' + f.min + chars);
    if (f.max !== undefined) r.push('at most ' + f.max + chars);
    if (f.default !== undefined) r.push('default ' + JSON.stringify(f.default));
    if (f.pattern) r.push('format (the whole value) ' + JSON.stringify(f.pattern) + (f.patternMessage ? ', message ' + JSON.stringify(f.patternMessage) : ''));
    if (f.example) r.push('example ' + JSON.stringify(f.example));
    if (f.label) r.push('label ' + JSON.stringify(f.label));
    if (f.help) r.push('help ' + JSON.stringify(f.help));
    if (f.list) r.push('list column');
    if (f.auto) r.push('set by the server on ' + f.auto);
    if (f.readOnly) r.push('read-only for pages');
    if (f.hidden) r.push('never sent to pages');
    if (f.computed) r.push('computed');
    return r.join('; ');
  }

  /** The skills for this plan, in the order APP-FLOWS.md gives for a new app of a common type. */
  function skillOrder(plan, extras) {
    const files = plan.backend.concat(plan.modules, plan.integrations);
    const pages = plan.options.pages;
    const out = ['gas-app-blueprints', 'gas-app-branding', 'gas-user-accounts', 'gas-ui-ux-builder', 'gas-sheets-database'];
    if (has(files, /\/(Jobs|Triggers)\.gs$/)) out.push('gas-automation-engine');
    if (has(files, /\/(Webhook|Http)\.gs$/)) out.push('gas-api-integrations');
    if (has(files, /\/(Reports|PdfEngine)\.gs$/)) out.push('gas-docs-drive-automation');
    if (pages.indexOf('Dashboard') !== -1 || pages.indexOf('Analytics') !== -1) out.push('gas-dashboard-builder');
    if (has(files, /\/AiTools\.gs$/)) out.push('gas-business-ai-agent');
    extras.forEach(function (x) { if (out.indexOf(x.skill) === -1) out.push(x.skill); });
    return out.concat(['gas-auth-security', 'gas-testing-debugging', 'gas-deployment-emulator', 'gas-deployment-maintenance']);
  }

  function section(title, given, fallback, facts) {
    const lines = ['## ' + title, ''];
    const text = String(given || '').trim();
    lines.push(text ? text : '_Not given._ ' + fallback);
    if (facts && facts.length) { lines.push('', 'From the plan:', ''); facts.forEach(function (f) { lines.push('- ' + f); }); }
    lines.push('');
    return lines;
  }

  /**
   * The project prompt as Markdown.
   * form: the wizard's fields (blueprint, name, company, …, auth, pages, home, standalone, out)
   *       plus agent, goal, users, data, rules, automations, integrations, done, extras[], detail ('full'|'short').
   * opts: { date: 'YYYY-MM-DD' } (default: today).
   */
  function markdown(D, plan, form, opts) {
    const KP = root.KitPlanner;
    const f = form || {};
    opts = opts || {};
    const o = plan.options, bp = o.blueprint;
    const agent = f.agent || 'claude-plugin';
    const full = f.detail !== 'short';
    const date = opts.date || new Date().toISOString().slice(0, 10);
    const inProject = !!opts.inProject; // BRIEF.md written by create-app into the new project
    const kit = opts.kitDir || '<kit folder>';
    const name = f.name || 'My app';
    const out = f.out || '../' + KP.slug(name);
    const own = o.tables;
    const answersFile = own.length || Object.keys(o.pageSettings || {}).length ? KP.slug(name) + '-answers.json' : '';
    const cmd = KP.command(D, Object.assign({}, f, { name: name, out: out, answersFile: answersFile, add: o.add }));
    const extras = EXTRAS.filter(function (x) { return (f.extras || []).indexOf(x.id) !== -1; });
    const specs = o.pages.map(function (n) { return D.pages.filter(function (p) { return p.name === n; })[0]; });
    const specOf = function (n) { return D.pages.filter(function (p) { return p.name === n; })[0] || null; };
    const nav = plan.nav; // every page in navigation order, with page settings applied and own tables' pages
    const titleOf = function (n) { const x = nav.filter(function (p) { return p.name === n; })[0]; return x ? x.title : n; };
    const autonomous = f.mode === 'autonomous';
    const files = plan.backend.concat(plan.modules, plan.integrations);
    const uses = function (re) { return has(files, re); };
    const skills = skillOrder(plan, extras);
    const S = D.schemas || {};
    const appTables = plan.tables.filter(function (t) { return S[t] && S[t].sheet.charAt(0) !== '_'; });
    const kitTables = plan.tables.filter(function (t) { return S[t] && S[t].sheet.charAt(0) === '_'; });
    const renames = Object.keys(bp.rename || {}).filter(function (t) { return plan.tables.indexOf(t) !== -1; });
    const tool = function (t) { return inProject ? 'node "' + kit + '/tools/' + t + '"' : 'node tools/' + t; };
    const L = [];
    const push = function () { for (let i = 0; i < arguments.length; i++) L.push(arguments[i]); };

    push(firstLine(agent, 'gas-app-blueprints'), '');
    push('# ' + name + ' — project brief and build prompt', '');
    if (inProject) {
      push('> Written by `create-app` on ' + date + ' with this project (blueprint `' + bp.id + '`, ' + bp.name + '). This is the brief for the app: read it before every change and keep it current.',
        '> Sections 1–8 are the brief; "The plan" is what was generated — trust it over guesses. Where a part says _Not given_, propose it and ask me before building.',
        '> Paths that start with `templates/`, `recipes/`, `skills/`, `mockups/` or `research/` are in the kit folder: `' + kit + '`.', '');
    } else {
      push('> Made on ' + date + ' by the Google Apps Script kit\'s app maker (blueprint `' + bp.id + '`, ' + bp.name + ').',
        '> Give this whole file to your AI coding agent, opened in the kit folder. Sections 1–8 are the brief; "The plan" is worked out from the kit\'s own files — trust it over guesses.',
        '> Where a part says _Not given_, propose it and ask me before building. Save this file in the new project as `BRIEF.md` and keep it current.', '');
    }
    push(autonomous
      ? '> Working mode: **autonomous** — build the steps one after another without waiting for me, and stop only before anything that changes Google (deploy, triggers, sharing), sends messages, deletes data or adds permissions. Report each finished step in a short paragraph.'
      : '> Working mode: **guided** — after each step, show me what changed and wait for my go-ahead before the next one.', '');

    // ------------------------------------------------------------- the brief
    push.apply(null, section('1. Goal', f.goal,
      'Start from the blueprint: ' + bp.summary + ' Write version 1\'s goal in two sentences and confirm it with me.',
      [name + (f.company ? ' for ' + f.company : '') + ' — blueprint ' + bp.name + '.', 'Home page: ' + titleOf(o.home) + ' (`?page=' + o.home + '`).']));

    const pub = nav.filter(function (s) { return s.minRole === 'none'; }).map(function (s) { return s.name; });
    const cust = nav.filter(function (s) { return s.minRole === 'customer'; }).map(function (s) { return s.name; });
    push.apply(null, section('2. Users and where it runs', f.users,
      'Say who uses it (staff, clients, public), roughly how many, and whether on phones or desktops.',
      ['Sign-in: ' + AUTH_TEXT[o.auth],
        'Web app: execute as `' + o.executeAs + '`, access `' + o.access + '` (`src/appsscript.json`). ' + (o.standalone ? 'Standalone script: the data spreadsheet is the Script Property `SPREADSHEET_ID`.' : 'Bound to a Google Sheet that holds the data.'),
        'Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Each page has a minimum role (section 4).']
        .concat(pub.length ? ['Public pages (no sign-in): ' + pub.join(', ') + '.'] : [])
        .concat(cust.length ? ['Pages for customers: ' + cust.join(', ') + ' — they see only rows that carry their email.'] : [])
        .concat(['Every page must work at 390 px wide (phones) and 1366 px, in light and dark themes.'])));

    push('## 3. Data', '');
    push(String(f.data || '').trim() || '_Not given._ Name your main record types and their columns, and the size now and in a year; or ask the agent to adapt the tables below.', '');
    if (renames.length) push('Rename hint from the blueprint: ' + renames.map(function (t) { return code(t) + ' → ' + bp.rename[t]; }).join('; ') + '.', '');
    push('Tables `setupDatabase()` creates (one sheet each; definitions in `src/Schemas.gs`): ' + codes(appTables) + '. Internal tables the kit\'s modules manage (sheet names start with `_`; keep their columns): ' + codes(kitTables) + '.', '');
    if (full) {
      appTables.forEach(function (t) {
        const s = S[t];
        const acc = s.access ? 'read ' + s.access.read + ' · write ' + s.access.write + ' · delete ' + s.access.delete : 'kit default';
        push('### ' + t, '', 'Access: ' + acc + (s.ownRows ? ' · ' + s.ownRows.role + 's see only rows where `' + s.ownRows.field + '` is their email (' + s.ownRows.ops.join(', ') + ')' : '') + '. Key: `' + s.key + '`.', '');
        push('| Field | Type | Rules |', '|---|---|---|');
        s.fields.forEach(function (x) { push('| `' + x.name + '` | ' + x.type + ' | ' + cell(fieldRules(x) || '—') + ' |'); });
        push('');
      });
    }
    if (own.length) {
      push('Your own tables — `create-app` writes them into `src/Schemas.gs` with `id`, `createdAt`, `updatedAt` and `archivedAt` (soft delete), and `setupDatabase()` creates their sheets: ' + codes(own.map(function (t) { return t.name; })) + '.', '');
      own.forEach(function (t) {
        push('### ' + t.name + ' (your own table)', '', 'Access: read ' + t.access.read + ' · write ' + t.access.write + ' · delete ' + t.access.delete +
          (t.ownRows ? ' · customers see only rows where `' + t.ownRows + '` is their email (' + (t.ownWrite ? 'read and write: they add and edit their own' : 'read') + ')' : '') + '. Key: `id`.' +
          (t.page ? ' Page: ' + titleOf(t.name) + ' (`?page=' + t.name + '`, `src/RecordsPage.html`' + (t.view === 'cards' ? ', records as cards: `view: \'cards\'` in its `KIT_PAGES` entry' : '') + ').' : '') +
          (t.samples ? ' Sample rows: ' + t.samples + ' (`addSampleRows()` in `src/SampleRows.gs` fills the empty table from the field rules).' : ''), '');
        if (full) {
          push('| Field | Type | Rules |', '|---|---|---|');
          t.fields.forEach(function (x) { push('| `' + x.name + '` | ' + x.type + ' | ' + cell(fieldRules(x) || '—') + ' |'); });
          push('');
        } else {
          push('Fields: ' + t.fields.map(function (x) { return code(x.name) + ' ' + x.type + (x.ref ? ' → ' + x.ref : ''); }).join(', ') + '.', '');
        }
      });
      const links = [];
      own.forEach(function (t) { t.fields.forEach(function (x) { if (x.ref) links.push(code(t.name + '.' + x.name) + ' → ' + x.ref); }); });
      if (links.length) push('Links between tables: ' + links.join(', ') + '. A link holds the id of the other record; `Db` refuses one to a missing or archived record (VALIDATION on that field), and `records.options` gives pages the records by name (the table\'s `name` or `title` field) for pickers and list columns.', '');
    }

    push('## 4. Screens', '');
    push('| Page | Opens with | Who | What it does |', '|---|---|---|---|');
    nav.forEach(function (p) {
      const s = specOf(p.name);
      const what = p.table ? 'List, search, add, edit and archive ' + p.table + ' rows: the generic records page, built from the table\'s schema.' : (s.summary || '—');
      push('| ' + p.title + (p.name === o.home ? ' (home)' : '') + (s && p.title !== s.title ? ' (kit page ' + s.title + ')' : '') + ' | `?page=' + p.name + '` | ' + ROLE_TEXT[p.minRole] + ' | ' + cell(what) + ' |');
    });
    push('');
    const changed = nav.filter(function (p) { const s = specOf(p.name); return s && (p.section !== s.section || p.minRole !== s.minRole); });
    if (changed.length) {
      push('Page settings (written to `src/KitPages.gs`): ' + changed.map(function (p) {
        const s = specOf(p.name);
        return p.title + ' — ' + [p.section !== s.section ? 'navigation section ' + p.section : null, p.minRole !== s.minRole ? 'only ' + ROLE_TEXT[p.minRole] : null].filter(Boolean).join(', ');
      }).join('; ') + '. A page\'s minimum role only hides it; every route checks roles again.', '');
    }
    if (full) {
      nav.filter(function (p) { return p.table; }).forEach(function (p) {
        push('### ' + p.title + ' (your table ' + p.table + ')', '');
        push('- Page: `src/RecordsPage.html` (kit `templates/frontend/RecordsPage.html`) with `table: \'' + p.table + '\'` in its `KIT_PAGES` entry. It reads the fields with `records.schema`, so it follows changes to `src/Schemas.gs`.');
        push('- Server actions: ' + codes(['records.schema', 'records.list', 'records.create', 'records.update', 'records.delete', 'records.export']));
        push('- To customize it (columns, filters, a detail view), copy it to its own file and point the `KIT_PAGES` entry at that file.', '');
      });
      specs.forEach(function (s) {
        push('### ' + s.title, '');
        push('- Mockup (try it in the catalog): `' + s.mockup + '`' + (s.catalogId ? ' · component `' + s.catalogId + '`' : '') + ' · production page `templates/frontend/pages/Page' + s.name + '.html`');
        push('- Server actions: ' + codes(s.actions));
        (s.production || []).forEach(function (p) { push('- Production rule: ' + p); });
        (s.limits || []).forEach(function (p) { push('- Limit: ' + p); });
        push('');
      });
    }
    const toBuild = own.filter(function (t) { return !t.page; }).map(function (t) {
      return 'A page for ' + t.name + ' (or give it the generic records page: "page" in the app maker): copy the Customers page (`templates/frontend/pages/PageCustomers.html`, mockup `mockups/tables/crud-data-table.html`) and its `KIT_PAGES` entry; the `records.*` routes already serve the table, so only the columns, form fields and filters change.';
    }).concat(bp.toBuild || []);
    if (toBuild.length) {
      push('Still to build (the kit has no page for these yet):', '');
      toBuild.forEach(function (t) { push('- ' + t); });
      push('');
    }
    if (extras.length) {
      push('Beyond the pages (kit templates to add):', '');
      extras.forEach(function (x) { push('- ' + x.label + ': ' + x.what); });
      push('');
    }

    push.apply(null, section('5. Rules', f.rules,
      'List who may see, edit or approve what, required fields and formats, and business rules ("no double booking", "can\'t approve your own request").',
      ['Already enforced by the kit: a role on every server route, table access and row rules in `src/Schemas.gs`, validation from the field types' +
        (own.some(function (t) { return t.fields.some(function (x) { return x.min !== undefined || x.max !== undefined || x.default !== undefined; }); }) ? ' and your min, max and default values' : '') +
        (own.some(function (t) { return t.fields.some(function (x) { return x.pattern; }); }) ? ' and formats' : '') +
        ', writes under a lock, text starting with = + - @ stored as text (no formula injection).']));

    const auto = [];
    if (plan.triggers.length) auto.push('Triggers installed by `installTriggers()`: ' + codes(plan.triggers) + ' — run it once from the account that should own them (they run as that account).');
    if (uses(/\/Jobs\.gs$/)) auto.push('Long work runs as checkpointed background jobs (`Jobs.gs`, 6-minute limit per run).');
    if (uses(/\/Messaging\.gs$/)) auto.push('Email goes through `Messaging.gs` with a daily quota guard (MailApp: 100 recipients a day on consumer accounts, 1,500 on Workspace).');
    push.apply(null, section('6. Automations', f.automations,
      'List schedules (daily 9 am …), reactions (on form submit, on payment), messages and documents to send.', auto));

    const integ = plan.integrations.map(base).filter(function (x) { return x !== 'Messaging.gs'; });
    const ifacts = [];
    if (integ.length) ifacts.push('Included: ' + codes(integ) + '.');
    if ((o.add || []).length) ifacts.push('Added on request (beyond what the pages need): ' + codes(o.add.map(function (n) { return n + '.gs'; })) + '. How each one is used is in its file header.');
    if (uses(/\/Webhook\.gs$/)) ifacts.push('Inbound webhooks (`Webhook.gs`): a secret key in the URL, buffered in `_Inbox`, de-duplicated; money events are re-checked with the provider\'s API. Apps Script cannot read request headers, so header signatures cannot be verified.');
    if (plan.properties.required.length) ifacts.push('Secrets and settings these features read (Script Properties): ' + codes(plan.properties.required) + '.');
    push.apply(null, section('7. Integrations', f.integrations,
      'Name the outside services (WhatsApp Cloud API, Razorpay, Stripe, a CRM, an AI model) and which accounts already exist.', ifacts));

    push.apply(null, section('8. Constraints and done', f.done,
      'Say what must be true to accept version 1 (for example "I can add a booking from my phone and the client gets an email").',
      ['Branding: ' + [f.company ? 'company ' + f.company : null, 'colour ' + (f.color || '#0f766e'), 'locale ' + (f.locale || 'en-IN'), 'currency ' + (f.currency || 'INR'), 'time zone ' + (f.timeZone || 'Asia/Kolkata'), f.supportEmail ? 'support ' + f.supportEmail : null].filter(Boolean).join(', ') + '. Never write these into pages or emails: they come from Settings → Branding.',
        'No new paid services, no secrets in code, nothing sent to real people while testing.']));
    push.apply(null, section('9. Out of scope', f.nonGoals, 'Anything not asked for above is out of scope for version 1: ask before adding features, pages or services.'));
    push.apply(null, section('10. Look and feel', f.design, 'Use the kit\'s design system (`UiKit.html`: cards, tables, forms, charts), the brand colour from Settings → Branding, light and dark themes, phone and desktop layouts.'));

    // ------------------------------------------------------------- the plan
    push('## The plan (worked out from the kit)', '');
    push('| | |', '|---|---|',
      '| Pages (navigation order) | ' + nav.map(function (p) { return p.name + (p.table ? ' (your table)' : ''); }).join(', ') + ' |',
      '| Server modules | ' + cell(plan.modules.map(base).join(', ') || '—') + ' |',
      '| Integrations | ' + cell(plan.integrations.map(base).join(', ') || '—') + ' |',
      '| Core backend | ' + cell(plan.backend.map(base).join(', ')) + ' |',
      '| Added kit files | ' + ((o.add || []).length ? o.add.join(', ') : '—') + ' |',
      '| AppRoutes routes | ' + cell(plan.appRouteKeys.map(code).join(', ') || '—') + ' |',
      '| Tables | ' + plan.tables.join(', ') + ' |',
      '| OAuth scopes | ' + plan.scopes.map(function (s) { return code(s.replace(SCOPE, '')); }).join(', ') + ' |',
      '| Script Properties | required: ' + codes(plan.properties.required) + '; optional: ' + codes(plan.properties.optional) + ' |',
      '| Triggers | ' + codes(plan.triggers) + ' |',
      '| Web app | execute as `' + o.executeAs + '`, access `' + o.access + '`' + (o.standalone ? ', standalone' : ', bound to a spreadsheet') + ' |',
      '| Server actions the pages call | ' + plan.actions.length + ' (each has a route; `node --test` in the new project checks they load) |', '');

    // ------------------------------------------------------------- build steps
    push('## Build it, step by step', '', (inProject ? 'Commands run in this project folder; kit tools are called by their path in the kit.' : 'Commands run from the kit folder unless they say `cd`.') +
      (autonomous ? ' Go through the steps without waiting for me; stop and ask only before a step that changes Google (deploy, triggers, sharing), sends messages or deletes data.'
        : ' After each step, report and wait for my go-ahead; always stop before a step that changes Google (deploy, triggers, sharing) and tell me what you are about to do.'), '');
    const steps = [
      inProject
        ? ['Done: `create-app` generated this project on ' + date + ' (`app.json` records the choices). Review `src/appsscript.json`: every scope must be explainable to the users.']
        : ['Generate the project. ' + (answersFile ? 'First save the JSON block under "Answers" at the end of this file as `' + answersFile + '` in the kit folder: it carries your own tables. ' : '') +
          'Review the dry run first — every scope must be explainable to the users.', ['# from the kit folder', cmd + ' --dry-run', cmd]],
      inProject
        ? ['Run the generated tests (no Google account needed).', ['node --test "tests/*.test.mjs"']]
        : ['Check that `' + out + '/BRIEF.md` exists (create-app writes this brief there; if it is missing, save this file there), then run the generated tests (no Google account needed).', ['cd "' + out + '"', 'node --test "tests/*.test.mjs"']],
      ['Brand and people: check `src/Config.gs` (APP block), Settings → Branding, the Users page' + (o.auth !== 'google' ? ', and app accounts as in kit recipe 31 (give yourself an app password before switching sign-in)' : '') + '. Skills: ' + skillRef(agent, 'gas-app-branding') + ', ' + skillRef(agent, 'gas-user-accounts') + '.'],
      ['Data: adapt `src/Schemas.gs` to section 3 (types, required, unique, access, ownRows). Keep the kit tables. Skill: ' + skillRef(agent, 'gas-sheets-database') + '.'],
      ['Screens: adapt the pages to sections 4–5, then build "Still to build" one screen at a time from the catalog (mockup → route → page). Every `gasRun` action needs a route in `src/AppRoutes.gs` or a module; loading, empty, error and success states at 390 px. Skill: ' + skillRef(agent, 'gas-ui-ux-builder') + '.'],
      ['Automations and integrations from sections 6–7: jobs bounded and idempotent, triggers installed once, webhooks keyed and buffered. Skills: ' + skillRef(agent, 'gas-automation-engine') + (uses(/\/(Webhook|Http)\.gs$/) ? ', ' + skillRef(agent, 'gas-api-integrations') : '') + '.'],
      ['Security review with the checklist of ' + skillRef(agent, 'gas-auth-security') + ': roles per route, row rules, secrets, scopes, injection. No critical finding left open.'],
      ['Tests: add a test for each new route (happy path, FORBIDDEN for a lower role, VALIDATION for bad input) and run them all. Skill: ' + skillRef(agent, 'gas-testing-debugging') + '.', ['node --test "tests/*.test.mjs"']],
      ['Rehearse the deployment locally: pages as /exec and /dev, each role, webhooks through the redirect, triggers. Report results as "emulated". Skill: ' + skillRef(agent, 'gas-deployment-emulator') + '.', [tool('gas-local.mjs') + ' serve --project ' + (inProject ? '.' : '"' + out + '"'), '# dashboard: http://127.0.0.1:8484/__gas/']],
      ['Deploy (ask me first): follow the ' + (inProject ? '' : 'new ') + 'README — clasp push, run setupDatabase, ' + (own.some(function (t) { return t.samples; }) ? 'addSampleRows (to try it with sample rows), ' : '') + (plan.triggers.length ? 'installTriggers, ' : '') + 'Deploy → Web app; later releases are a new version on the same deployment. Then check it from outside and share the /exec URL (never /dev). Skills: ' + skillRef(agent, 'gas-deployment-maintenance') + ', ' + skillRef(agent, 'gas-web-app-access') + ' (who has access; "Sorry, unable to open the file").', [tool('live-check.mjs') + ' --url <your /exec URL>' + (pub.length ? ' --page ' + pub[0] : '')]]
    ];
    steps.forEach(function (s, i) {
      const pad = '          '.slice(0, String(i + 1).length + 2); // list-item continuation indent
      push((i + 1) + '. ' + s[0]);
      if (s[1]) push('', pad + '```bash', s[1].map(function (c) { return pad + c; }).join('\n'), pad + '```');
    });
    push('');
    if (extras.length) {
      push('Extras you asked for (after step 8; each has its own guide and tests in the kit):', '');
      extras.forEach(function (x) { push('- **' + x.label + '** — copy ' + codes(x.files) + ' into `src/` (merge any manifest fragment into `src/appsscript.json`), follow `' + x.guide + '`. Skill: ' + skillRef(agent, x.skill) + '.'); });
      push('');
    }
    if ((bp.prompts || []).length) {
      push('Good follow-up prompts for this kind of app:', '');
      bp.prompts.forEach(function (p) { push('- "' + p + '"'); });
      push('');
    }

    push('## Skills, in order', '', skills.map(function (s) { return skillRef(agent, s); }).join(' → '), '');

    push('## How to work', '',
      '1. Inspect before editing: `src/appsscript.json`, every `.gs` and `.html` file, `app.json`. Reuse what exists; keep working behaviour; smallest change that works.',
      autonomous
        ? '2. Before writing code for a step, write down a short plan for it (screens and states, routes and roles, sheet columns, triggers, scopes, Script Properties, Apps Script limits with the alternative), then build it; ask me only when my answer would change the plan.'
        : '2. Before writing code, give me a short plan for the step: screens and states, server routes and roles, sheet columns, triggers, scopes, Script Properties, and anything Apps Script can\'t do well here (with the alternative).',
      '3. Server actions are routes `{ role, handler }` in `APP_ROUTES` (`src/AppRoutes.gs`) or a module — never new public functions; no top-level code that reads another file\'s globals.',
      '4. Validate on the server; writes inside `Db.withLock_`; throw `AppError` with the kit\'s codes; return ISO date strings, never `Date` objects.',
      '5. Pages: build the DOM with `UI.h`, text with `textContent` (no `innerHTML` with data); every call through `gasRun` with loading, empty, error and success states; buttons disabled while busy.',
      '6. Secrets only in Script Properties (`getSecret_`); list every new Script Property and OAuth scope in the README.',
      '7. Say which tests you ran and what you could not test. Never report something as working on Google that only ran on the fakes or the emulator.',
      '8. Finish each step with: files changed, Script Properties to set, triggers to install and from which account, deployment steps, rollback, open questions.',
      'Ask before anything that sends messages, changes sharing, deletes data or needs broad Google permissions.', '');

    push('## Done when', '');
    String(f.done || '').split(/\r?\n/).map(function (x) { return x.replace(/^\s*[-*]\s*/, '').trim(); }).filter(Boolean).forEach(function (x) { push('- [ ] ' + x); });
    push('- [ ] The generated tests and every new test pass (`node --test "tests/*.test.mjs"`).',
      '- [ ] Each page in section 4 works for its role, and is refused to lower roles, in the local rehearsal.',
      '- [ ] Pages checked at 390 px and 1366 px, light and dark: no horizontal scroll, no console errors.',
      '- [ ] No company name, currency, colour or secret written into code, pages or emails.',
      '- [ ] README lists Script Properties, triggers and their owner account, the deployment id and the rollback version.',
      '- [ ] Web app opens without "Sorry, unable to open the file" when multiple accounts are logged in: deployed as "Execute as: Me" with "Who has access: Anyone" (or domain), clean /exec URL shared (no /u/N/), and setupDatabase() or syncAppIds() run once.',
      '- [ ] After the real deploy: `live-check` passes and a person with each role has tried the main flow.', '');

    push('## Limits and checks on a real account', '');
    push('- Each execution stops after 6 minutes; simultaneous executions are limited (30 per user).',
      '- Google Sheets as the database: each request reads the whole table — comfortable to tens of thousands of rows (kit heuristic, not a Google limit); archive or move hot tables beyond that.',
      '- No push to the browser (no websockets): pages refresh or poll gently while visible.',
      full ? '- Each page\'s own limits are listed under it in section 4.' : '- Each page\'s limits: the mockup\'s implementation notes in the catalog.',
      '- Details and when to move a piece out of Apps Script: kit `research/limitations.md`.');
    push('', 'Not verified by the kit (check on your account, kit recipe 35, and record the result):', '');
    push('- Deployments, `/exec` and `/dev`, execute-as and access, and what `Session.getActiveUser()` returns for each kind of visitor.');
    if (plan.triggers.length) push('- Triggers firing on Google, trigger ownership and daily runtime quotas.');
    if (o.auth !== 'google') push('- App accounts: hashing time (`measurePasswordHashing`), how the browser isolates the session token, `google.script.run` for anonymous visitors.');
    if (uses(/\/Webhook\.gs$/)) push('- How each webhook provider handles the web app\'s redirect (test with a test key).');
    if (uses(/\/(AiClient|AiTools)\.gs$/)) push('- Live AI calls (the kit tested request building and response handling with fake responses).');
    extras.forEach(function (x) { push('- ' + x.label + ': ' + x.check + '.'); });
    push('');

    push('## Answers', '', 'The choices behind this file. Load it (this .md or the JSON) in the app maker to change them, or save the JSON as an answers file for `create-app --answers`' +
      (answersFile ? ' (step 1: `' + answersFile + '`)' : '') + '.', '');
    push('```json', JSON.stringify(answers(Object.assign({}, f, { name: name, pages: o.nav, home: o.home, auth: o.auth, tables: own, add: o.add, pageSettings: o.pageSettings })), null, 2), '```', '');
    return L.join('\n');
  }

  // ------------------------------------------------------------- answers files
  // One format for the wizard's Save/Load and create-app --answers: the choices, nothing derived.
  const FORMAT = 'gas-app-maker/1';
  const TEXT_KEYS = ['blueprint', 'name', 'company', 'color', 'logo', 'locale', 'currency', 'timeZone', 'supportEmail', 'auth', 'access', 'executeAs', 'home', 'agent', 'detail', 'mode',
    'goal', 'users', 'data', 'rules', 'automations', 'integrations', 'done', 'nonGoals', 'design'];

  /** The answers object for a form (empty values left out). */
  function answers(f) {
    const a = { format: FORMAT };
    TEXT_KEYS.forEach(function (k) { if (typeof f[k] === 'string' && f[k].trim()) a[k] = f[k]; });
    if (f.pages && f.pages.length) a.pages = f.pages.slice();
    if (f.standalone) a.standalone = true;
    if (f.extras && f.extras.length) a.extras = f.extras.slice();
    if (f.add && f.add.length) a.add = f.add.slice();
    if (f.pageSettings && Object.keys(f.pageSettings).length) a.pageSettings = JSON.parse(JSON.stringify(f.pageSettings));
    if (f.tables && f.tables.length) {
      a.tables = f.tables.map(function (t) { // only what was chosen: no false flags, no empty values
        const x = { name: t.name, fields: (t.fields || []).map(function (d) {
          const y = { name: d.name, type: d.type };
          if (d.required) y.required = true;
          if (d.unique) y.unique = true;
          if (d.type === 'enum' && d.values && d.values.length) y.values = Array.isArray(d.values) ? d.values.slice() : d.values;
          if (d.type === 'ref' && d.ref) y.ref = d.ref;
          if (d.type === 'autonumber') {
            if (d.prefix) y.prefix = d.prefix;
            if (d.digits && d.digits !== 4) y.digits = Number(d.digits);
          }
          ['min', 'max', 'default', 'label', 'help', 'pattern', 'patternMessage', 'example'].forEach(function (k) { if (d[k] !== undefined && d[k] !== null && d[k] !== '') y[k] = d[k]; });
          ['list', 'hidden', 'readOnly'].forEach(function (k) { if (d[k]) y[k] = true; });
          return y;
        }) };
        if (t.access) x.access = { read: t.access.read, write: t.access.write, delete: t.access.delete };
        if (t.ownRows) x.ownRows = t.ownRows;
        if (t.ownWrite) x.ownWrite = true;
        if (t.page) x.page = true;
        if (t.view && t.view !== 'list') x.view = t.view;
        const n = t.samples; // the wizard's input gives text: keep a number as a number
        if (n !== undefined && n !== null && n !== '' && n !== false && n !== 0 && n !== '0') x.samples = typeof n === 'string' && n.trim() !== '' && isFinite(Number(n)) ? Number(n) : n;
        return x;
      });
    }
    return a;
  }

  /**
   * Reads answers from JSON text, an object, or a project prompt (.md) with its "## Answers" block.
   * Checks types and known ids; the plan (planner.js) checks the rest, own tables included.
   */
  function readAnswers(input) {
    let text = typeof input === 'string' ? input : JSON.stringify(input);
    const at = text.replace(/\r\n/g, '\n').lastIndexOf('\n## Answers\n'); // the last one: the prompt writes it at the end
    if (at !== -1) {
      const block = /```json\n([\s\S]*?)\n```/.exec(text.replace(/\r\n/g, '\n').slice(at));
      if (block) text = block[1];
    }
    let a;
    try { a = JSON.parse(text); } catch (e) { throw new Error('Answers: not JSON, and not a project prompt with an "Answers" block.'); }
    if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('Answers: a JSON object.');
    if (a.format !== undefined && a.format !== FORMAT) throw new Error('Answers: unknown format "' + a.format + '" (this kit reads ' + FORMAT + ').');
    const out = {};
    TEXT_KEYS.forEach(function (k) {
      if (a[k] === undefined || a[k] === null) return;
      if (typeof a[k] !== 'string') throw new Error('Answers: ' + k + ' must be text.');
      if (a[k].length > 4000) throw new Error('Answers: ' + k + ' is longer than 4000 characters.');
      out[k] = a[k];
    });
    ['pages', 'extras', 'add'].forEach(function (k) {
      if (a[k] === undefined || a[k] === null) return;
      if (!Array.isArray(a[k]) || a[k].some(function (x) { return typeof x !== 'string'; })) throw new Error('Answers: ' + k + ' must be a list of names.');
      out[k] = a[k].slice();
    });
    if (a.standalone !== undefined) {
      if (typeof a.standalone !== 'boolean') throw new Error('Answers: standalone must be true or false.');
      out.standalone = a.standalone;
    }
    if (out.agent && !AGENTS.some(function (x) { return x[0] === out.agent; })) throw new Error('Answers: unknown agent "' + out.agent + '".');
    if (out.detail && out.detail !== 'full' && out.detail !== 'short') throw new Error('Answers: detail is full or short.');
    if (out.mode && out.mode !== 'guided' && out.mode !== 'autonomous') throw new Error('Answers: mode is guided or autonomous.');
    if (a.pageSettings !== undefined && a.pageSettings !== null) {
      const ps = a.pageSettings;
      const ok = typeof ps === 'object' && !Array.isArray(ps) && Object.keys(ps).every(function (k) {
        const s = ps[k];
        return s && typeof s === 'object' && !Array.isArray(s) && Object.keys(s).every(function (x) { return ['title', 'section', 'icon', 'minRole'].indexOf(x) !== -1 && typeof s[x] === 'string'; });
      });
      if (!ok) throw new Error('Answers: pageSettings is { Page: { title, section, icon, minRole } } with text values.');
      out.pageSettings = JSON.parse(JSON.stringify(ps));
    }
    const unknown = (out.extras || []).filter(function (id) { return !EXTRAS.some(function (x) { return x.id === id; }); });
    if (unknown.length) throw new Error('Answers: unknown extras ' + unknown.join(', ') + '.');
    if (a.tables !== undefined && a.tables !== null) {
      if (!Array.isArray(a.tables)) throw new Error('Answers: tables must be a list.');
      out.tables = JSON.parse(JSON.stringify(a.tables));
    }
    return out;
  }

  /** File names for the downloads: <app-slug>-brief.md, <app-slug>-answers.json */
  function fileName(name) { return root.KitPlanner.slug(name || 'my-app') + '-brief.md'; }
  function answersName(name) { return root.KitPlanner.slug(name || 'my-app') + '-answers.json'; }

  root.KitBrief = {
    markdown: markdown, fileName: fileName, answersName: answersName, skillOrder: skillOrder, answers: answers, readAnswers: readAnswers, FORMAT: FORMAT,
    agents: AGENTS.map(function (a) { return { id: a[0], label: a[1] }; }),
    extras: EXTRAS.map(function (x) { return { id: x.id, label: x.label, what: x.what }; })
  };
})(typeof window !== 'undefined' ? window : globalThis);
