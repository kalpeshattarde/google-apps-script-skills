// Plans and writes a new Apps Script project from a blueprint (tools/lib/blueprints.mjs).
// Used by tools/create-app.mjs (CLI) and tests/create-app.test.mjs.
//
// What gets copied is derived from the chosen pages, not listed by hand:
//   page → server actions it calls (mockup PAGE LOGIC) → files that own those routes
//   → tables those files use → integrations they call → OAuth scopes the copied code needs.
// Kit files are copied unchanged except Config.gs (APP name, branding, sign-in mode, home page),
// Schemas.gs and AppRoutes.gs (cut down to what the pages use) and KitPages.gs (only these pages).
import fs from 'node:fs';
import path from 'node:path';
import { PAGE_SPECS, buildRegistry } from './pages.mjs';
import { BLUEPRINTS, blueprint } from './blueprints.mjs';
import * as G from './kit-graph.mjs';

export const CORE = ['Config', 'Utils', 'Branding', 'Validate', 'Auth', 'Log', 'Db', 'Api', 'WebApp'].map(n => 'templates/backend/' + n + '.gs');
export const MOCK_ONLY = ['projects.list']; // demo data of the app-shell mockup (tests/modules.test.mjs)
export const SIDEBAR_ACTIONS = ['sheet.selection', 'records.update']; // templates/frontend/Sidebar.html
const ACCESS = ['MYSELF', 'DOMAIN', 'ANYONE', 'ANYONE_ANONYMOUS'];
const LOCALE_RE = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/;

export { BLUEPRINTS };

function fail(msg) { throw new Error(msg); }
function jsString(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n') + "'"; }
const base = (p) => path.basename(p);

/** Checks and completes the options; throws with a readable message. */
export function normalize(o) {
  const bp = blueprint(o.blueprint || 'starter');
  const name = String(o.name || '').trim();
  if (!name) fail('--name is required (the app name people see).');
  if (name.length > 60 || /[\u0000-\u001f<>]/.test(name)) fail('--name: at most 60 characters, no < > or control characters.');
  const company = String(o.company || '').trim();
  if (company.length > 120 || /[\u0000-\u001f<>]/.test(company)) fail('--company: at most 120 characters, no < > or control characters.');
  const color = o.color || '#0f766e';
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) fail('--color: use #rrggbb, for example #1d4ed8.');
  const logo = o.logo || '';
  if (logo && !/^https:\/\/[^\s"'<>]+$/i.test(logo)) fail('--logo: an https:// image URL (or upload a logo later in Settings → Branding).');
  const locale = o.locale || 'en-IN';
  if (!LOCALE_RE.test(locale)) fail('--locale: a language tag such as en-IN, en-US or fr-FR.');
  const currency = o.currency || 'INR';
  if (!/^[A-Z]{3}$/.test(currency)) fail('--currency: a 3-letter ISO 4217 code such as INR, USD or EUR.');
  const timeZone = o.timeZone || 'Asia/Kolkata';
  try { new Intl.DateTimeFormat('en', { timeZone }); } catch (e) { fail('--timezone: an IANA time zone such as Asia/Kolkata or America/New_York.'); }
  const supportEmail = o.supportEmail || '';
  if (supportEmail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(supportEmail)) fail('--support-email: a valid email address.');
  const auth = o.auth || bp.auth;
  if (!['google', 'password', 'both'].includes(auth)) fail('--auth: google, password or both.');
  // App accounts need the script to run as the owner (the visitor may have no Google account) — kit rule.
  const executeAs = auth === 'google' ? (o.executeAs || 'USER_DEPLOYING') : 'USER_DEPLOYING';
  if (!['USER_DEPLOYING', 'USER_ACCESSING'].includes(executeAs)) fail('--execute-as: USER_DEPLOYING or USER_ACCESSING.');
  const access = o.access || (auth === 'google' ? 'DOMAIN' : 'ANYONE_ANONYMOUS');
  if (!ACCESS.includes(access)) fail('--access: ' + ACCESS.join(', ') + '.');
  if (auth === 'password' && access !== 'ANYONE_ANONYMOUS') fail('--auth password: people without a Google account can only open an ANYONE_ANONYMOUS web app.');
  const kit = G.schemasSubset([]);
  const tables = normalizeTables(o.tables, kit.all, kit.internal);
  // `pages` is the navigation order. It may name own tables' pages; those not named go last.
  const ownPages = tables.filter(t => t.page).map(t => t.name);
  const asked = [...new Set((o.pages && o.pages.length ? o.pages : bp.pages).map(String))];
  const unknown = asked.filter(n => !PAGE_SPECS.some(s => s.name === n) && !ownPages.includes(n));
  if (unknown.length) fail('Unknown page(s): ' + unknown.join(', ') + '. Pages: ' + PAGE_SPECS.map(s => s.name).join(', '));
  const pages = asked.filter(n => PAGE_SPECS.some(s => s.name === n)); // kit pages: they decide files, routes and scopes
  const nav = asked.concat(ownPages.filter(n => !asked.includes(n)));
  const home = o.home || (pages.includes(bp.home) ? bp.home : nav[0]);
  if (!nav.includes(home)) fail('--home must be one of the pages: ' + nav.join(', '));
  const add = normalizeAdd(o.add);
  const pageSettings = normalizePageSettings(o.pageSettings, nav, pageDefaults(tables), G.UI_ICONS);
  return { blueprint: bp, name, company, color, logo, locale, currency, timeZone, supportEmail, auth, executeAs, access, pages, nav, home, standalone: !!o.standalone, tables, add, pageSettings };
}

// Kit files a project can add on top of what its pages need (--add, or `add` in an answers file):
// the optional backend libraries, the job and trigger engine, and the integrations — except the
// files of the app maker's "extras" (Chat, Studio, link previews, Looker, agent access), which need a
// manifest change and are planned in the project prompt instead. previews/planner.js keeps the same list.
export const EXTRAS_FILES = ['AgentApi', 'ChatAddOn', 'LinkPreviews', 'LookerConnector', 'StudioStarters', 'StudioSteps'];
export const ADDABLE = [...G.OPTIONAL_BACKEND, 'templates/backend/Jobs.gs', 'templates/backend/Triggers.gs', 'templates/backend/Http.gs']
  .map(f => base(f).replace(/\.gs$/, '')).sort()
  .concat(G.INTEGRATIONS.map(f => base(f).replace(/\.gs$/, '')).filter(n => !EXTRAS_FILES.includes(n)));

/** Checks the names of kit files to add; returns them in the kit's order, without duplicates. */
export function normalizeAdd(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) fail('Add: a list of kit file names, e.g. I18n, Stripe.');
  const names = list.map(n => String(n).trim().replace(/\.gs$/, '')).filter(Boolean);
  const unknown = names.filter(n => !ADDABLE.includes(n));
  if (unknown.length) fail('Add: unknown ' + unknown.join(', ') + '. Kit files you can add: ' + ADDABLE.join(', ') + '.');
  return ADDABLE.filter(n => names.includes(n));
}

export const ROLES = ['none', 'customer', 'viewer', 'editor', 'admin']; // APP.ROLES in Config.gs, lowest first
const TEXT_RE = /[\u0000-\u001f<>]/;

/** A table name as a page title: WorkOrders → Work orders. */
export function humanize(name) {
  const words = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ');
  return words.map((w, i) => (i ? w.toLowerCase() : w)).join(' ');
}

/** Title, section, icon and minimum role of every page before page settings: the kit page's, or an own table's. */
function pageDefaults(tables) {
  const out = {};
  PAGE_SPECS.forEach(s => { out[s.name] = { title: s.title, section: s.section, icon: s.icon, minRole: s.minRole }; });
  tables.filter(t => t.page).forEach(t => {
    out[t.name] = Object.assign({ title: humanize(t.name), section: 'Records', icon: 'list', minRole: t.access.read, table: t.name }, t.view ? { view: t.view } : {});
  });
  return out;
}

/**
 * Per-page changes { Page: { title?, section?, icon?, minRole? } } for chosen pages; settings of pages
 * that are not chosen are dropped, and so is anything equal to the default. The icon is one of the UI
 * kit's (`icons`). The minimum role can only be raised: the page's routes check roles on the server,
 * so a lower one would show a page that fails.
 */
export function normalizePageSettings(ps, nav, defaults, icons) {
  if (ps === undefined || ps === null) return {};
  if (typeof ps !== 'object' || Array.isArray(ps)) fail('Page settings: an object with a key per page name.');
  const out = {};
  nav.filter(name => Object.prototype.hasOwnProperty.call(ps, name)).forEach(name => {
    const s = ps[name] || {}, d = defaults[name], where = 'Page ' + name, x = {};
    if (typeof s !== 'object') fail(where + ': settings are an object { title, section, icon, minRole }.');
    const title = String(s.title === undefined || s.title === null ? '' : s.title).trim();
    if (title && (title.length > 40 || TEXT_RE.test(title))) fail(where + ': a title of at most 40 characters, no < or >.');
    if (title && title !== d.title) x.title = title;
    const section = String(s.section === undefined || s.section === null ? '' : s.section).trim();
    if (section && (section.length > 30 || TEXT_RE.test(section))) fail(where + ': a navigation section of at most 30 characters, no < or >.');
    if (section && section !== d.section) x.section = section;
    const icon = String(s.icon || '');
    if (icon && !icons.includes(icon)) fail(where + ': the icon is one of ' + icons.join(', ') + '.');
    if (icon && icon !== d.icon) x.icon = icon;
    const role = String(s.minRole || '');
    if (role && !ROLES.includes(role)) fail(where + ': the minimum role is one of ' + ROLES.join(', ') + '.');
    if (role && ROLES.indexOf(role) < ROLES.indexOf(d.minRole)) fail(where + ': at least ' + d.minRole + ' — its server routes need that role; a page can only be made stricter.');
    if (role && role !== d.minRole) x.minRole = role;
    if (Object.keys(x).length) out[name] = x;
  });
  return out;
}

/** Every page in navigation order with its settings applied: what KitPages.gs, the README and the prompt show. */
export function navPages(o) {
  const d = pageDefaults(o.tables);
  return o.nav.map(name => {
    const x = Object.assign({ name }, d[name], o.pageSettings[name] || {});
    if (x.table) x.file = 'RecordsPage';
    return x;
  });
}

// Own tables (the app maker's "Your own tables", or `tables` in an answers file): new SCHEMAS entries
// for record types the kit has no table for. previews/planner.js customTables() applies the same
// rules with the same messages (tests/planner.test.mjs compares them).
export const FIELD_TYPES = ['string', 'text', 'email', 'phone', 'url', 'number', 'integer', 'money', 'boolean', 'date', 'datetime', 'enum', 'ref', 'autonumber', 'image'];
const AUTO_FIELDS = ['id', 'createdAt', 'updatedAt', 'archivedAt']; // every own table gets these
const TABLE_ROLES = ['customer', 'viewer', 'editor', 'admin'];

/**
 * Checks own tables; returns [{ name, fields: [{ name, type, required, unique, values?, ref?, … }], access, ownRows, ownWrite, page }].
 * A `ref` field links to another own table (or this one) or to a kit table the records.* routes serve.
 */
export function normalizeTables(list, kitTables, internalTables = []) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) fail('Own tables: a list of tables.');
  if (list.length > 10) fail('Own tables: at most 10.');
  const seen = [];
  const ownNames = list.map(t => String((t && t.name) || '').trim());
  const linkable = (n) => ownNames.includes(n) || (kitTables.includes(n) && !internalTables.includes(n));
  return list.map((t, i) => {
    t = t || {};
    const name = String(t.name || '').trim();
    const where = 'Table ' + (name || i + 1);
    if (!/^[A-Z][A-Za-z0-9]{1,39}$/.test(name)) fail(where + ': a name like Members or WorkOrders (letters and digits, starting with a capital).');
    if (kitTables.includes(name)) fail(where + ': the kit already has a table with this name. Choose another name, or describe changes to the kit table in Data.');
    if (seen.includes(name)) fail(where + ': the name is used twice.');
    seen.push(name);
    const fields = Array.isArray(t.fields) ? t.fields : [];
    if (!fields.length) fail(where + ': add at least one field.');
    if (fields.length > 40) fail(where + ': at most 40 fields.');
    const names = [];
    const out = fields.map((f, j) => {
      f = f || {};
      const fname = String(f.name || '').trim();
      const fw = where + ', field ' + (fname || j + 1);
      if (!/^[a-z][A-Za-z0-9]{0,39}$/.test(fname)) fail(fw + ': a name like fullName or dueDate (letters and digits, starting lower-case).');
      if (AUTO_FIELDS.includes(fname)) fail(fw + ': added automatically, leave it out.');
      if (names.includes(fname)) fail(fw + ': the name is used twice.');
      names.push(fname);
      const type = String(f.type || 'string');
      if (!FIELD_TYPES.includes(type)) fail(fw + ': the type is one of ' + FIELD_TYPES.join(', ') + '.');
      const x = { name: fname, type, required: !!f.required, unique: !!f.unique };
      if (type === 'enum') {
        const values = (Array.isArray(f.values) ? f.values : String(f.values || '').split(',')).map(v => String(v).trim()).filter(Boolean);
        if (!values.length || values.length > 30) fail(fw + ': give 1 to 30 choices, separated by commas.');
        if (values.some(v => v.length > 60 || /[\u0000-\u001f]/.test(v))) fail(fw + ': each choice at most 60 characters.');
        if (new Set(values).size !== values.length) fail(fw + ': a choice is listed twice.');
        x.values = values;
      }
      if (type === 'ref') {
        const target = String(f.ref || '').trim();
        if (!target) fail(fw + ': choose the table it links to.');
        if (!linkable(target)) fail(fw + ': it can link to one of your tables or a kit table such as Customers, not "' + target + '".');
        if (target === name && x.required) fail(fw + ': a link to the same table can\'t be required — the first record has nothing to link to.');
        x.ref = target;
      }
      if (type === 'autonumber') {
        delete x.required;
        delete x.unique;
        const prefix = blank(f.prefix) ? '' : String(f.prefix).trim();
        if (prefix.length > 10 || TEXT_RE.test(prefix)) fail(fw + ': prefix is at most 10 characters, no < or >.');
        if (prefix) x.prefix = prefix;
        if (!blank(f.digits)) {
          const digits = Number(f.digits);
          if (!Number.isInteger(digits) || digits < 1 || digits > 10) fail(fw + ': digits is a whole number from 1 to 10.');
          if (digits !== 4) x.digits = digits;
        }
      }
      fieldLimits(f, x, fw);
      fieldExtras(f, x, fw);
      return x;
    });
    if (out.filter(f => f.list).length > MAX_LIST) fail(where + ': at most ' + MAX_LIST + ' fields as list columns.');
    const a = t.access || {};
    const access = { read: a.read || 'viewer', write: a.write || 'editor', delete: a.delete || 'admin' };
    ['read', 'write', 'delete'].forEach(k => { if (!TABLE_ROLES.includes(access[k])) fail(where + ': the ' + k + ' role is one of ' + TABLE_ROLES.join(', ') + '.'); });
    const ownRows = String(t.ownRows || '');
    if (ownRows && !out.some(f => f.name === ownRows && f.type === 'email')) fail(where + ': "customers see only their own rows" needs an email field of this table.');
    if (ownRows && out.some(f => f.name === ownRows && f.readOnly)) fail(where + ': the field customers are matched on (' + ownRows + ') can\'t be hidden or read-only.');
    const ownWrite = !!t.ownWrite;
    if (ownWrite && !ownRows) fail(where + ': "customers add and edit their own rows" needs "customers see only their own rows".');
    const page = !!t.page;
    if (page && PAGE_SPECS.some(s => s.name === name)) fail(where + ': the kit has a page with this name; choose another table name or leave out its page.');
    // Sample rows: addSampleRows() (src/SampleRows.gs) fills the empty table with this many rows.
    const samples = blank(t.samples) || t.samples === false ? 0 : t.samples === true ? NaN : Number(t.samples);
    if (samples !== 0 && !(Number.isInteger(samples) && samples >= 1 && samples <= 20)) fail(where + ': sample rows are a whole number from 1 to 20.');
    // The page's layout: a table (list, the default) or cards (RecordsPage reads boot.view).
    const view = blank(t.view) ? 'list' : String(t.view);
    if (view !== 'list' && view !== 'cards') fail(where + ': the page layout is list or cards.');
    if (view === 'cards' && !page) fail(where + ': cards are a layout of its page — give the table a page, or keep the list layout.');
    const x = { name, fields: out, access, ownRows, ownWrite, page };
    if (samples) x.samples = samples;
    if (view === 'cards') x.view = view;
    return x;
  });
}

const LENGTH_TYPES = ['string', 'text'], NUMBER_TYPES = ['number', 'integer', 'money'];
const DEFAULT_TYPES = ['string', 'text', 'enum', 'boolean', 'number', 'integer', 'money'];
const blank = (v) => v === undefined || v === null || v === '';

/** Optional field rules Validate.gs understands: min/max (length of text, size of numbers) and a default value. */
function fieldLimits(f, x, fw) {
  ['min', 'max'].forEach(k => {
    if (blank(f[k])) return;
    if (!LENGTH_TYPES.includes(x.type) && !NUMBER_TYPES.includes(x.type)) fail(fw + ': min and max apply to text and number fields only.');
    const n = Number(f[k]);
    if (!isFinite(n)) fail(fw + ': ' + k + ' must be a number.');
    if (LENGTH_TYPES.includes(x.type) && (!Number.isInteger(n) || n < 0 || n > 50000)) fail(fw + ': ' + k + ' is a length from 0 to 50000 characters.');
    x[k] = n;
  });
  if (x.min !== undefined && x.max !== undefined && x.min > x.max) fail(fw + ': min is larger than max.');
  if (blank(f.default)) return;
  if (!DEFAULT_TYPES.includes(x.type)) fail(fw + ': a default value is for text, number, choice and yes/no fields only.');
  let v = f.default;
  if (x.type === 'boolean') {
    if (v !== true && v !== false && v !== 'true' && v !== 'false') fail(fw + ': the default is true or false.');
    v = v === true || v === 'true';
  } else if (NUMBER_TYPES.includes(x.type)) {
    v = Number(v);
    if (!isFinite(v) || (x.type === 'integer' && !Number.isInteger(v))) fail(fw + ': the default must be ' + (x.type === 'integer' ? 'a whole number.' : 'a number.'));
    if ((x.min !== undefined && v < x.min) || (x.max !== undefined && v > x.max)) fail(fw + ': the default is outside min and max.');
  } else {
    v = String(v);
    if (v.length > 200 || /[\u0000-\u001f]/.test(v)) fail(fw + ': the default is at most 200 characters on one line.');
    if (x.type === 'enum' && !x.values.includes(v)) fail(fw + ': the default must be one of the choices.');
    if ((x.min !== undefined && v.length < x.min) || (x.max !== undefined && v.length > x.max)) fail(fw + ': the default is outside min and max.');
  }
  x.default = v;
}

const PATTERN_TYPES = ['string', 'text'];
const MAX_LIST = 6;
/** A format as Validate.gs applies it: the whole value must match (written into Schemas.gs the same way). */
const wholeMatch = (p) => new RegExp('^(?:' + p + ')$');

/**
 * Optional presentation and access flags: label, help line, list column, hidden (server only: never
 * sent to pages, never set by them — like the kit's calendarEventId), read-only, a format with its
 * message, and an example (the input's placeholder; the generated test's value).
 */
function fieldExtras(f, x, fw) {
  const text = (k, max, what) => {
    const v = blank(f[k]) ? '' : String(f[k]).trim();
    if (!v) return;
    if (v.length > max || TEXT_RE.test(v)) fail(fw + ': ' + what + ' is at most ' + max + ' characters, no < or >.');
    x[k] = v;
  };
  text('label', 40, 'the label');
  text('help', 120, 'the help text');
  if (f.list) x.list = true;
  if (f.hidden) x.hidden = true;
  if (f.hidden || f.readOnly) x.readOnly = true;
  if (x.readOnly && x.required) fail(fw + ': ' + (x.hidden ? 'a hidden' : 'a read-only') + ' field is set by the server only, so it can\'t be required — give it a default instead.');
  if (x.hidden && x.list) fail(fw + ': a hidden field can\'t be a list column.');
  const p = blank(f.pattern) ? '' : String(f.pattern);
  if (p) {
    if (!PATTERN_TYPES.includes(x.type)) fail(fw + ': a format is for string and text fields only.');
    if (p.length > 200 || /[\u0000-\u001f]/.test(p)) fail(fw + ': the format is at most 200 characters on one line.');
    try { wholeMatch(p); } catch (e) { fail(fw + ': the format is not a valid regular expression.'); }
    x.pattern = p;
  }
  text('patternMessage', 120, 'the format message');
  if (x.patternMessage && !x.pattern) fail(fw + ': a format message needs a format.');
  if (x.pattern && typeof x.default === 'string' && !wholeMatch(x.pattern).test(x.default)) fail(fw + ': the default doesn\'t match the format.');
  const ex = blank(f.example) ? '' : String(f.example).trim();
  if (ex) {
    if (!PATTERN_TYPES.includes(x.type)) fail(fw + ': an example is for string and text fields only.');
    if (ex.length > 120 || /[\u0000-\u001f]/.test(ex)) fail(fw + ': the example is at most 120 characters on one line.');
    if ((x.min !== undefined && ex.length < x.min) || (x.max !== undefined && ex.length > x.max)) fail(fw + ': the example is outside min and max.');
    if (x.pattern && !wholeMatch(x.pattern).test(ex)) fail(fw + ': the example doesn\'t match the format.');
    x.example = ex;
  }
  if (x.pattern && x.required && x.default === undefined && x.example === undefined) fail(fw + ': a required field with a format needs an example that matches it (or a default).');
}

/** The SCHEMAS entry for one own table (same shape as the kit's tables in Schemas.gs). previews/planner.js has the same function (the page preview). */
export function ownTableCode(t) {
  const field = (f) => {
    const parts = ["type: '" + f.type + "'"];
    if (f.prefix) parts.push('prefix: ' + jsString(f.prefix));
    if (f.digits !== undefined) parts.push('digits: ' + f.digits);
    if (f.required) parts.push('required: true');
    if (f.unique) parts.push('unique: true');
    if (f.values) parts.push('values: [' + f.values.map(jsString).join(', ') + ']');
    if (f.ref) parts.push('ref: ' + jsString(f.ref));
    if (f.min !== undefined) parts.push('min: ' + f.min);
    if (f.max !== undefined) parts.push('max: ' + f.max);
    if (f.default !== undefined) parts.push('default: ' + (typeof f.default === 'string' ? jsString(f.default) : String(f.default)));
    if (f.hidden) parts.push('hidden: true');
    if (f.readOnly) parts.push('readOnly: true');
    // Built from an escaped string, never a regex literal: the format is the app maker's text.
    if (f.pattern) parts.push('pattern: new RegExp(' + jsString('^(?:' + f.pattern + ')$') + ')');
    if (f.patternMessage) parts.push('patternMessage: ' + jsString(f.patternMessage));
    if (f.label) parts.push('label: ' + jsString(f.label));
    if (f.help) parts.push('help: ' + jsString(f.help));
    if (f.example) parts.push('example: ' + jsString(f.example));
    if (f.list) parts.push('list: true');
    return '      ' + f.name + ': { ' + parts.join(', ') + ' },';
  };
  const searchable = t.fields.filter(f => ['string', 'text', 'email', 'phone', 'enum', 'autonumber'].includes(f.type)).map(f => "'" + f.name + "'");
  return [
    '  // Your own table, added with the app maker (tools/create-app.mjs). Field flags: see Validate.gs.',
    '  ' + t.name + ': {',
    "    key: 'id',",
    "    access: { read: '" + t.access.read + "', write: '" + t.access.write + "', delete: '" + t.access.delete + "'" +
      (t.ownRows ? ", ownRows: { field: '" + t.ownRows + "', role: 'customer', ops: [" + (t.ownWrite ? "'read', 'write'" : "'read'") + '] }' : '') + ' },',
    ...(searchable.length ? ['    searchable: [' + searchable.join(', ') + '],'] : []),
    '    fields: {',
    "      id: { type: 'id' },",
    ...t.fields.map(field),
    "      createdAt: { type: 'datetime', auto: 'create' },",
    "      updatedAt: { type: 'datetime', auto: 'update' },",
    "      archivedAt: { type: 'datetime', readOnly: true }",
    '    }',
    '  },'
  ].join('\n');
}

/** Works out every file, table, scope and property the app needs. Pure: reads the kit only. */
export function planApp(options) {
  const o = normalize(options);
  const specs = o.pages.map(n => PAGE_SPECS.find(s => s.name === n));
  const owners = G.routeOwners();

  const actions = new Set(SIDEBAR_ACTIONS);
  specs.forEach(s => G.pageActions(s).forEach(a => actions.add(a)));
  if (o.tables.some(t => (t.fields || []).some(f => f.type === 'image'))) {
    actions.add('images.upload');
    actions.add('images.get');
  }
  const unowned = [...actions].filter(a => !owners[a] && !MOCK_ONLY.includes(a));
  if (unowned.length) fail('No server route for: ' + unowned.join(', '));

  const ownerFiles = new Set([...actions].map(a => owners[a]).filter(Boolean));
  const modules = G.MODULES.filter(f => ownerFiles.has(f) || (o.auth !== 'google' && f.endsWith('/Accounts.gs')));
  for (let i = 0; i < modules.length; i++) { // modules another module needs (Accounts.gs → People.gs)
    G.needs(modules[i]).forEach(n => { const f = G.MODULES.find(x => base(x) === n); if (f && !modules.includes(f)) modules.push(f); });
  }
  modules.sort((a, b) => G.MODULES.indexOf(a) - G.MODULES.indexOf(b));
  const appRouteKeys = [...actions].filter(a => owners[a] === G.APP_ROUTES_FILE).sort();
  const ar = G.appRoutesSubset(appRouteKeys);

  // Integrations: what the modules' headers say they need ("Needs: … WhatsApp.gs"), what the blueprint
  // asks for (e.g. Messaging for email), and what the copied routes call (files.* → DriveFiles).
  // Optional uses (typeof-guarded) do not pull a file in on their own.
  const needed = new Set();
  modules.forEach(m => G.needs(m).forEach(n => needed.add(n)));
  (o.blueprint.integrations || []).forEach(n => needed.add(n + '.gs'));
  o.add.forEach(n => needed.add(n + '.gs')); // --add: integrations, Jobs, Http (Triggers and the libraries below)
  const integrations = G.INTEGRATIONS.filter(f => needed.has(base(f)) || ar.integrations.includes(f));
  for (let i = 0; i < integrations.length; i++) { // integrations another one's header "Needs:" (AiTools.gs → AiClient.gs)
    G.needs(integrations[i]).forEach(n => { const f = G.INTEGRATIONS.find(x => base(x) === n); if (f && !integrations.includes(f)) integrations.push(f); });
  }
  integrations.sort((a, b) => G.INTEGRATIONS.indexOf(a) - G.INTEGRATIONS.indexOf(b));
  const integrationSrc = integrations.map(G.read).join('\n');
  const moduleSrc = modules.map(G.read).join('\n');
  const useJobs = needed.has('Jobs.gs') || /^\s+jobs:\s*\{/m.test(moduleSrc) || o.pages.includes('Automations') || [...actions].some(a => a.startsWith('jobs.'));
  const useTriggers = useJobs || needed.has('Triggers.gs') || /^\s+triggers:\s*\[/m.test(moduleSrc);
  const optional = {
    'templates/backend/Http.gs': needed.has('Http.gs') || /\bHttp\.\w+\(/.test(integrationSrc),
    'templates/backend/Jobs.gs': useJobs,
    'templates/backend/Triggers.gs': useTriggers,
    'templates/backend/Webhook.gs': integrations.some(f => /WhatsApp|Razorpay/.test(f))
  };
  const backend = G.BACKEND.filter(f => CORE.includes(f) || optional[f])
    .concat(G.OPTIONAL_BACKEND.filter(f => needed.has(base(f)))); // libraries asked for with --add

  const schemaNames = G.schemasSubset([]).all;
  const want = new Set(['Users']);
  modules.forEach(m => { G.moduleTables(m).forEach(t => want.add(t)); G.dbTables(m).forEach(t => want.add(t)); });
  ar.tables.forEach(t => want.add(t));
  specs.forEach(s => G.pageTables(s).forEach(t => want.add(t)));
  (o.blueprint.tables || []).forEach(t => want.add(t));
  o.tables.forEach(t => t.fields.forEach(f => { if (f.ref) want.add(f.ref); })); // kit tables an own table links to
  const tables = schemaNames.filter(t => want.has(t)) // schema order; drops non-table names (e.g. numbering keys)
    .concat(o.tables.map(t => t.name)); // own tables last

  let scopes = G.scopesFor([...backend, ...modules, ...integrations]);
  ar.scopes.forEach(s => { if (!scopes.includes(s)) scopes.push(s); });
  if (o.standalone) scopes = scopes.map(s => (s.endsWith('/spreadsheets.currentonly') ? 'https://www.googleapis.com/auth/spreadsheets' : s));
  const order = G.SCOPES.map(([, s]) => s);
  scopes.sort((a, b) => order.indexOf(a.replace('/spreadsheets', '/spreadsheets.currentonly')) - order.indexOf(b.replace('/spreadsheets', '/spreadsheets.currentonly')));

  const code = [...backend, ...modules, ...integrations].map(G.read).join('\n') + '\n' + ar.code;
  const required = [...new Set([...code.matchAll(/getSecret_\('([A-Z][A-Z0-9_]*)'\)/g)].map(m => m[1]))].sort();
  const optionalProps = [...new Set([...code.matchAll(/getSetting_\('([A-Z][A-Z0-9_]*)'\s*[,)]/g)].map(m => m[1]))]
    .filter(p => !p.startsWith('SETTING_') && !required.includes(p)).sort();
  if (o.standalone && !required.includes('SPREADSHEET_ID')) optionalProps.unshift('SPREADSHEET_ID');
  const triggers = [...new Set([...modules.map(G.read).join('\n').matchAll(/handler:\s*'(\w+)'/g)].map(m => m[1]))].sort();

  return { options: o, specs, nav: navPages(o), actions: [...actions].sort(), modules, integrations, backend, appRouteKeys, appRoutesCode: ar.code, tables, scopes, properties: { required, optional: optionalProps }, triggers };
}

/** Config.gs with this app's APP values (the lines are the kit defaults; a test keeps them in sync). */
function configFor(o) {
  let s = G.read('templates/backend/Config.gs');
  const set = (re, value, what) => {
    if (!re.test(s)) fail('Config.gs changed: cannot set ' + what + ' (update tools/lib/create-app.mjs).');
    s = s.replace(re, (m, lead) => lead + value);
  };
  set(/^(  NAME: )'[^']*'/m, jsString(o.name), 'APP.NAME');
  set(/^(    COMPANY_NAME: )'[^']*'/m, jsString(o.company), 'APP.BRAND.COMPANY_NAME');
  set(/^(    COLOR: )'[^']*'/m, jsString(o.color), 'APP.BRAND.COLOR');
  set(/^(    LOGO_URL: )'[^']*'/m, jsString(o.logo), 'APP.BRAND.LOGO_URL');
  set(/^(    LOCALE: )'[^']*'/m, jsString(o.locale), 'APP.BRAND.LOCALE');
  set(/^(    CURRENCY: )'[^']*'/m, jsString(o.currency), 'APP.BRAND.CURRENCY');
  set(/^(    SUPPORT_EMAIL: )'[^']*'/m, jsString(o.supportEmail), 'APP.BRAND.SUPPORT_EMAIL');
  set(/^(  AUTH_MODE: )'[^']*'/m, jsString(o.auth), 'APP.AUTH_MODE');
  set(/^(  HOME_PAGE: )'[^']*'/m, jsString(o.home), 'APP.HOME_PAGE');
  return s;
}

function manifest(plan) {
  const o = plan.options;
  return JSON.stringify({
    timeZone: o.timeZone,
    runtimeVersion: 'V8',
    exceptionLogging: 'STACKDRIVER',
    dependencies: {},
    oauthScopes: plan.scopes,
    webapp: { executeAs: o.executeAs, access: o.access }
  }, null, 2) + '\n';
}

const table = (rows) => ['| | |', '|---|---|', ...rows.map(r => '| ' + r[0] + ' | ' + r[1] + ' |')].join('\n');
const code = (list) => list.map(p => '`' + p + '`').join(', ');

function setupSteps(plan) {
  const o = plan.options;
  const steps = [
    'Install clasp 3 (Node.js 22 or later) and sign in: `npm install -g @google/clasp`, then `clasp login`. Turn on the Apps Script API at script.google.com/home/usersettings.',
    // clasp create-script pulls the new project's appsscript.json and Code.gs into its folder, replacing files of the
    // same name (clasp 3.4.1 source), so it must not run where src/appsscript.json already is.
    'Create the Apps Script project bound to a new spreadsheet **in an empty folder next to this one** — `clasp create-script` writes its own `appsscript.json` and `Code.gs` where it runs, which would replace `src/appsscript.json` (time zone, permissions, web app settings):\n' +
      '   `mkdir ../' + slug(o.name) + '-script`, then `cd ../' + slug(o.name) + '-script`, then `clasp create-script --type sheets --title "' + o.name.replace(/"/g, '') + '"`\n' +
      '   Copy `.clasp.json.example` to `.clasp.json` here and paste the `scriptId` from `../' + slug(o.name) + '-script/.clasp.json` (then delete that folder). For an existing project, paste its script id instead.' +
      (o.standalone ? '\n   This app is standalone: set the Script Property `SPREADSHEET_ID` to the spreadsheet that holds the data.' : ''),
    '`clasp push`, open the project in the Apps Script editor (script.google.com) and run **setupDatabase** (or **autoSetupAllAtOnce**) once: it creates the sheets, makes you the first admin and auto-fetches and pins the spreadsheet and script IDs in Script Properties (`SPREADSHEET_ID`, `SCRIPT_ID`, `APP_SCRIPT_ID`). Approve the permissions it asks for.'
  ];
  const samples = o.tables.filter(x => x.samples);
  if (samples.length) {
    steps.push('To try the app with sample rows, run **addSampleRows** once (`src/SampleRows.gs`): ' + samples.map(x => x.name + ' ' + x.samples).join(', ') +
      '. It fills only tables that are still empty, and a required link to a kit table needs one record there first. Delete the file when you no longer need it.');
  }
  if (plan.backend.some(f => f.endsWith('/Triggers.gs'))) {
    steps.push('Run **installTriggers** once, from the account that should own the automations' + (plan.triggers.length ? ' (' + plan.triggers.join(', ') + ')' : '') + '.');
  }
  const who = { MYSELF: 'only you', DOMAIN: 'anyone in your Google Workspace domain', ANYONE: 'anyone signed in to a Google account', ANYONE_ANONYMOUS: 'anyone, even without signing in' }[o.access];
  steps.push('**Deploy → New deployment → Web app**: execute as ' + (o.executeAs === 'USER_ACCESSING' ? 'the user accessing the app' : 'Me') + ', who has access: ' + who +
    ' (`src/appsscript.json`: ' + o.executeAs + ', ' + o.access + ').' +
    (o.access === 'DOMAIN' ? ' A personal @gmail.com account has no domain: choose "Anyone" (people then sign in with app accounts) or "Anyone with Google account" instead.' : '') +
    ' For every later change: Manage deployments → Edit → Version: New (the /exec URL stays the same).');
  steps.push('Share the **/exec** URL — never /dev, which only editors can open, and without `/u/N/` account indexes — and open it once yourself (that keeps it in `WEB_APP_URL` for links in emails). Check it in a private window as someone who is not the owner. People who see "Sorry, unable to open the file" are signed in to several Google accounts in that browser, or "Who has access" leaves them out (kit skill `gas-web-app-access`).');
  steps.push('Open the web app → **Settings → Branding**: check the name, upload your logo, pick your colour, add the company address and tax number.');
  steps.push(plan.properties.required.length
    ? 'Script Properties the included features read (Project Settings → Script properties, or Settings → Integrations for secrets): ' + code(plan.properties.required) +
      '. Optional: ' + (code(plan.properties.optional) || '—') + '.'
    : 'Optional Script Properties: ' + (code(plan.properties.optional) || 'none') + '.');
  return steps;
}

function readme(plan, kitDir, date) {
  const o = plan.options;
  const bp = o.blueprint;
  const pageList = plan.nav.map(s => s.name + (s.name === o.home ? ' (home)' : '') + (s.minRole === 'none' ? ' (public)' : '') + (s.table ? ' (your table)' : '')).join(', ');
  const signIn = {
    google: 'People sign in with their **Google account**. Add each person on the **Users** page with a role.',
    password: 'People sign in with an **app account** (email or username + password). Add each person on **Users**, choose "App password" and give them the temporary password; they choose their own at first sign-in.',
    both: 'People sign in with their **Google account** or an **app account** (email or username + password). Staff with Google accounts need nothing more; for others choose "App password" on **Users**.'
  }[o.auth];
  return `# ${o.name}

Generated on ${date} from the Google Apps Script kit (\`tools/create-app.mjs\`), blueprint **${bp.name}**:
${bp.summary}

${table([
    ['Pages', pageList + ' — open one with the web app URL + `?page=Name`'],
    ['Server modules', plan.modules.map(base).join(', ') || '—'],
    ['Your routes', '`src/AppRoutes.gs` — ' + (plan.appRouteKeys.length ? 'the kit routes these pages use: ' + plan.appRouteKeys.map(k => '`' + k + '`').join(', ') : 'none yet')],
    ['Tables (sheets)', plan.tables.join(', ') + ' — created by `setupDatabase()`'],
    ['Integrations', plan.integrations.map(base).join(', ') || '—'],
    ['Sign-in', o.auth + ' (APP.AUTH_MODE in `src/Config.gs`; the Script Property AUTH_MODE overrides it)'],
    ['Web app', 'execute as ' + o.executeAs + ', access ' + o.access + ' (`src/appsscript.json`)'],
    ['OAuth scopes', plan.scopes.map(s => '`' + s.replace('https://www.googleapis.com/auth/', '') + '`').join(', ')]
  ])}

## Set up (once)

${setupSteps(plan).map((s, i) => (i + 1) + '. ' + s).join('\n')}

## Name, logo and colours

Change them any time in the app: **Settings → Branding** (stored in Script Properties). The defaults are \`APP.NAME\` and \`APP.BRAND\` in \`src/Config.gs\`. Colours are adjusted automatically so text stays readable (4.5:1) in light and dark themes.

## People and sign-in

${signIn}
Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Removing a person's access: switch **Active** off on Users.
${o.auth !== 'google' ? `
App accounts (\`src/Accounts.gs\`):
- **Before anything else**, while still signed in with Google, give yourself an app password on Users (you will be asked to change it), and only then rely on password sign-in — in \`password\` mode the Google account is ignored.
- Run **measurePasswordHashing** once in the editor and set the Script Property \`AUTH_PBKDF2_ITERATIONS\` it suggests (Apps Script has no bcrypt/Argon2; see the header of Accounts.gs).
- Password reset sends an 8-digit code by email (MailApp daily quota). Turn it off with \`AUTH_ALLOW_RESET = false\`.
` : ''}
## Next steps

${[...(bp.toBuild || []).map(t => '- To build: ' + t), ...(bp.prompts || []).map(t => '- Ask your AI assistant: "' + t + '"')].join('\n') || '- Add your own tables to `src/Schemas.gs` and pages from the kit catalog.'}

Kit used to generate this app: \`${kitDir}\` (catalog: \`previews/index.html\`, skills: \`skills/\`).

## Tests

\`node --test "tests/*.test.mjs"\` runs \`tests/app.test.mjs\` against your \`src/\` files on in-memory fakes of the Google services — no Google account needed. Node.js 22+.

Try it like a deployment, still without Google: \`node "${kitDir}/tools/gas-local.mjs" serve --project .\` serves the pages, webhooks and triggers locally (kit recipe 33). After a real deploy: \`node "${kitDir}/tools/live-check.mjs" --url <your /exec URL>\`.
`;
}

// AGENTS.md is read by Codex, Copilot, Cursor and others (Gemini CLI via context.fileName or a GEMINI.md
// import); CLAUDE.md points Claude Code at the same file, so the rules live in one place.
function agentsMd(plan, kitDir) {
  return `# ${plan.options.name} — instructions for AI coding agents

Google Apps Script project generated from the kit at \`${kitDir}\` (blueprint ${plan.options.blueprint.id}; choices in \`app.json\`).
Code to push lives in \`src/\`; tests in \`tests/\` (\`node --test "tests/*.test.mjs"\`).
\`BRIEF.md\` (written by create-app, when present) is the brief for this app: what it must do, its plan and the build steps. Read it before any change; ask about parts marked _Not given_; keep it current.
Use the kit's skills (\`google-apps-script\`, \`gas-app-blueprints\`, \`gas-ui-ux-builder\`, \`gas-user-accounts\`, \`gas-app-branding\`) and its templates and recipes instead of inventing patterns.
Install them for your agent once: \`node "${kitDir}/tools/install-skills.mjs" --agent <claude|codex|antigravity|gemini|cursor|copilot|all>\` (kit file AGENT-SETUP.md). Without skills support, read \`${kitDir}/SKILL.md\` first; it routes to the right skill file.

Rules
- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Server actions are routes in \`APP_ROUTES\` (src/AppRoutes.gs); tables in \`SCHEMAS\` (src/Schemas.gs). No new public functions, no top-level cross-file references.
- Kit files in src/ (everything except Config.gs's APP block, Schemas.gs, AppRoutes.gs) are not edited unless noted in README.md.
- Company name, logo and colours come from Settings → Branding (Branding.gs); never hard-code them in pages or emails.
- No secrets in code. New Script Properties and scopes must be listed in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.
- After changes: run the tests, then list what to deploy (new version on the existing deployment) and how to roll back.
`;
}

function claudeMd(plan) {
  return `# ${plan.options.name} — instructions for Claude

Read [AGENTS.md](AGENTS.md) before any change: it holds this project's rules for every AI agent, and the kit's skills to use.
`;
}

// A sample value per field type that Validate.gs accepts (placeholder data only: example.com,
// an unassigned +91 00000 number like MockData's).
const SAMPLE = { string: 'Sample', text: 'Sample text', email: 'sample@example.com', phone: '+91 00000 10001', url: 'https://example.com/a',
  number: 1.5, integer: 2, money: 10.25, boolean: true, date: '2026-01-15', datetime: '2026-01-15T10:30', image: 'app-image:sample' };

function ownTablesTest(plan) {
  const own = plan.options.tables;
  if (!own.length) return '';
  const sample = (f) => { // within the field's own rules
    if (f.default !== undefined) return f.default;
    if (f.example !== undefined) return f.example;
    if (f.type === 'enum') return f.values[0];
    if (f.type === 'ref') return 'sample-' + f.ref; // a row the test seeds in the linked table
    let v = SAMPLE[f.type];
    if (typeof v === 'number') { if (f.min !== undefined && v < f.min) v = f.min; if (f.max !== undefined && v > f.max) v = f.max; }
    if (typeof v === 'string' && ['string', 'text'].includes(f.type)) { if (f.min && v.length < f.min) v = v.padEnd(f.min, 'x'); if (f.max !== undefined && v.length > f.max) v = v.slice(0, f.max); }
    return v;
  };
  // A page can't set hidden or read-only fields; a format with no example or default has no known valid value
  // (such a field is never required — normalizeTables refuses that).
  const settable = (f) => !f.readOnly && f.type !== 'autonumber' && !(f.pattern && f.default === undefined && f.example === undefined);
  const rows = own.map(t => [t.name, Object.fromEntries(t.fields.filter(settable).map(f => [f.name, sample(f)]))]);
  const targets = [...new Set(own.flatMap(t => t.fields.filter(f => f.ref && settable(f)).map(f => f.ref)))];
  return `const OWN_TABLES = ${JSON.stringify(rows)};
const LINK_TARGETS = ${JSON.stringify(targets)}; // tables a link field points at: each gets one row to point at

test('your own tables: setupDatabase makes their sheets; an admin adds and lists a row', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  for (const target of LINK_TARGETS) {
    run('(function (name) { var t = Db.table_(name); t.sheet.appendRow(t.headers.map(function (h) { return h === t.key ? "sample-" + name : ""; })); Db.invalidate_(name); })(' + JSON.stringify(target) + ')');
  }
  for (const [table, row] of OWN_TABLES) {
    assert.ok(state.spreadsheet.getSheetByName(table), table + ' sheet');
    const created = run('api(' + JSON.stringify('records.create') + ', ' + JSON.stringify({ table, record: row }) + ')');
    assert.equal(created.ok, true, table + ': ' + JSON.stringify(created.error));
    const list = run('api(' + JSON.stringify('records.list') + ', ' + JSON.stringify({ table }) + ')');
    assert.equal(list.ok, true, table);
    assert.equal(list.data.rows.length, LINK_TARGETS.includes(table) ? 2 : 1, table);
    const schema = run('api(' + JSON.stringify('records.schema') + ', ' + JSON.stringify({ table }) + ')');
    assert.equal(schema.ok, true, table + ' schema');
    assert.deepEqual(schema.data.fields.map(f => f.name).filter(n => n in row), Object.keys(row), table + ': the page sees every field');
  }
});

`;
}

// addSampleRows() in the generated project: each table gets its rows (fewer only where a required unique
// field has few values: choices, yes/no, a format's example, a capped number, a one-to-one link), once.
function sampleRowsTest(plan) {
  const own = plan.options.tables.filter(t => t.samples);
  if (!own.length) return '';
  const few = (f) => f.required && f.unique && !f.readOnly && (['enum', 'boolean', 'ref'].includes(f.type) || f.pattern || (NUMBER_TYPES.includes(f.type) && f.max !== undefined));
  // A required photo: sample rows can't make a picture, so addSampleRows skips the table and says why.
  const photo = (t) => t.fields.some(f => f.type === 'image' && f.required && !f.readOnly);
  const rows = own.map(t => [t.name, t.samples, !t.fields.some(few), photo(t)]);
  // Linked tables addSampleRows doesn't fill get one row to point at (in a real app: a record someone added).
  const seed = [...new Set(own.flatMap(t => t.fields.filter(f => f.ref && !f.readOnly && f.ref !== t.name && !own.some(x => x.name === f.ref)).map(f => f.ref)))];
  return `const SAMPLES = ${JSON.stringify(rows)}; // [table, rows asked for, all of them expected, has a required photo]
const SAMPLE_SEED = ${JSON.stringify(seed)};

test('sample rows: addSampleRows fills the empty tables with valid rows, once', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  for (const target of SAMPLE_SEED) {
    run('(function (name) { var t = Db.table_(name); t.sheet.appendRow(t.headers.map(function (h) { return h === t.key ? "sample-" + name : ""; })); Db.invalidate_(name); })(' + JSON.stringify(target) + ')');
  }
  const res = JSON.parse(JSON.stringify(run('addSampleRows()')));
  for (const [table, n, all, photo] of SAMPLES) {
    if (photo) { assert.match(res.skipped[table] || '', /needs a real picture/, table + ': sample rows make up no pictures'); continue; }
    if (all) assert.equal(res.added[table], n, table + ': ' + res.skipped[table]);
    else assert.ok(res.added[table] >= 1, table + ': ' + res.skipped[table]);
    assert.equal(run('Db.all(' + JSON.stringify(table) + ').length'), res.added[table], table);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(run('addSampleRows()'))).added, {}, 'a second run adds nothing');
});

`;
}

function appTest(plan) {
  const files = ['src/' + 'Config.gs'].concat(plan.backend.filter(f => !f.endsWith('Config.gs')).concat(plan.modules, plan.integrations).map(f => 'src/' + base(f)), ['src/Schemas.gs', 'src/AppRoutes.gs', 'src/KitPages.gs'], plan.options.tables.some(t => t.samples) ? ['src/SampleRows.gs'] : []);
  const pages = plan.nav.map(p => [p.name, p.file || 'Page' + p.name]);
  const homeFile = (plan.nav.find(p => p.name === plan.options.home) || {}).file || 'Page' + plan.options.home;
  return `// Smoke tests for this app on in-memory fakes of the Google services (tests/lib, copied from the kit).
// Run: node --test "tests/*.test.mjs"   (Node.js 22+, no Google account needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ${JSON.stringify(files, null, 2).replace(/\n/g, '\n')};
const PAGES = ${JSON.stringify(pages)};

test('all files load in any order (no top-level cross-file references)', () => {
  assert.doesNotThrow(() => loadGs([...FILES].reverse()));
});

test('setupDatabase creates the sheets and makes the first user admin', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  assert.equal(run("Auth.roleFor('owner@example.com')"), 'admin');
  assert.equal(run("api('session.get').data.appName"), ${JSON.stringify(plan.options.name)});
});

test('every page opens for an admin, with this app\\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(PAGES.map(p => p[1]));
  for (const [page, file] of PAGES) {
    const out = run('doGet({ parameter: { page: ' + JSON.stringify(page) + ' } })');
    assert.equal(state.lastTemplate.name, file, page);
    const boot = JSON.parse(state.lastTemplate.bootJson);
    assert.equal(boot.brand.appName, ${JSON.stringify(plan.options.name)});
    assert.ok(String(out.title).endsWith(${JSON.stringify(plan.options.name)}), page + ' title');
    if (file === 'RecordsPage') assert.equal(boot.table, page, page + ': the records page gets its table');
  }
  run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, ${JSON.stringify(homeFile)}, 'home page');
});

${ownTablesTest(plan)}${sampleRowsTest(plan)}test('people not in _Users get no data', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  user = 'stranger@example.com';
  const res = run("api('records.list', { table: 'Users' })");
  assert.equal(res.ok, false);
});
`;
}

/** The kit's SampleRows.gs with SAMPLE_ROWS set to the own tables' sample counts. */
function sampleRowsCode(tables) {
  const src = G.read('templates/data/SampleRows.gs');
  const marker = 'const SAMPLE_ROWS = {};';
  if (src.split(marker).length !== 2) throw new Error('templates/data/SampleRows.gs: expected one ' + marker);
  const counts = 'const SAMPLE_ROWS = {\n' + tables.map(x => '  ' + x.name + ': ' + x.samples).join(',\n') + '\n};';
  return src.split(marker).join(counts);
}

/** Every file of the new project: [{ to, content } | { to, from }]. */
export function projectFiles(plan, { kitDir = G.ROOT, date = new Date().toISOString().slice(0, 10) } = {}) {
  const o = plan.options;
  const out = [];
  const copy = (from, to) => out.push({ to, from });
  const write = (to, content) => out.push({ to, content });

  write('src/appsscript.json', manifest(plan));
  write('src/Config.gs', configFor(o));
  plan.backend.filter(f => !f.endsWith('/Config.gs')).forEach(f => copy(f, 'src/' + base(f)));
  plan.modules.forEach(f => copy(f, 'src/' + base(f)));
  plan.integrations.forEach(f => copy(f, 'src/' + base(f)));
  const own = o.tables.map(t => t.name);
  write('src/Schemas.gs', G.schemasSubset(plan.tables.filter(t => !own.includes(t)), o.tables.map(ownTableCode)).code);
  if (o.tables.some(t => t.samples)) write('src/SampleRows.gs', sampleRowsCode(o.tables.filter(t => t.samples)));
  const arNote = '// Generated subset of the kit\'s AppRoutes.gs for this app (tools/create-app.mjs): routes ' +
    (plan.appRouteKeys.join(', ') || '(none yet)') + '. Add your own routes to APP_ROUTES.\n';
  write('src/AppRoutes.gs', arNote + plan.appRoutesCode);
  write('src/KitPages.gs', buildRegistry(plan.nav, 'tools/create-app.mjs for ' + o.name.replace(/\*\//g, '')));
  ['UiKit.html', 'AppShell.html', 'Sidebar.html'].forEach(f => copy('templates/frontend/' + f, 'src/' + f));
  plan.specs.forEach(s => copy('templates/frontend/pages/Page' + s.name + '.html', 'src/Page' + s.name + '.html'));
  if (plan.nav.some(p => p.table)) copy('templates/frontend/RecordsPage.html', 'src/RecordsPage.html'); // own tables' pages

  write('README.md', readme(plan, kitDir, date));
  write('AGENTS.md', agentsMd(plan, kitDir));
  write('CLAUDE.md', claudeMd(plan));
  write('.clasp.json.example', JSON.stringify({ scriptId: 'PASTE_YOUR_SCRIPT_ID', rootDir: 'src' }, null, 2) + '\n');
  // Project-scope skill links (tools/install-skills.mjs --scope project) point at one computer's kit folder.
  const skillLinks = ['.agents/skills', '.claude/skills'].flatMap(d => [d + '/google-apps-script/', d + '/gas-*/']);
  write('.gitignore', ['node_modules/', '.clasp.json', '*.log', '.DS_Store', ...skillLinks].join('\n') + '\n');
  write('app.json', JSON.stringify({
    generatedBy: 'google-apps-script-skills tools/create-app.mjs', date,
    blueprint: o.blueprint.id, name: o.name, company: o.company, color: o.color, logo: o.logo, locale: o.locale, currency: o.currency,
    timeZone: o.timeZone, auth: o.auth, executeAs: o.executeAs, access: o.access, home: o.home, pages: o.nav, standalone: o.standalone,
    modules: plan.modules.map(base), integrations: plan.integrations.map(base), tables: plan.tables, scopes: plan.scopes, ownTables: o.tables,
    added: o.add, pageSettings: o.pageSettings
  }, null, 2) + '\n');
  copy('tests/lib/gas-mocks.mjs', 'tests/lib/gas-mocks.mjs');
  copy('tests/lib/load-gs.mjs', 'tests/lib/load-gs.mjs');
  write('tests/app.test.mjs', appTest(plan));
  return out;
}

/**
 * Writes the project. Refuses a folder that already has files unless `force` (then it only
 * overwrites the files it generates — it never deletes anything).
 * @return {string[]} written paths, relative to outDir
 */
export function writeApp(plan, outDir, { force = false, kitDir, date } = {}) {
  const dir = path.resolve(outDir);
  const kit = path.resolve(G.ROOT);
  if (dir === kit || dir.startsWith(kit + path.sep)) fail('Write the app outside the kit folder (for example ../' + slug(plan.options.name) + ').');
  if (fs.existsSync(dir) && fs.readdirSync(dir).length && !force) fail(dir + ' is not empty. Choose a new folder, or pass --force to overwrite the generated files.');
  const files = projectFiles(plan, { kitDir: kitDir || kit, date });
  for (const f of files) {
    const target = path.join(dir, f.to);
    if (!target.startsWith(dir + path.sep)) fail('Refusing to write outside ' + dir + ': ' + f.to);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (f.from) {
      const source = path.join(kit, f.from);
      if (!fs.existsSync(source)) fail('Missing kit file ' + f.from + ' (run node tools/build-catalog.mjs first).');
      fs.copyFileSync(source, target);
    } else {
      fs.writeFileSync(target, f.content, 'utf8');
    }
  }
  return files.map(f => f.to);
}

export function slug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-app';
}
