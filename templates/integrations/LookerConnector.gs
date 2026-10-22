/**
 * LookerConnector.gs — a Looker Studio community connector over this app's tables.
 *
 * In Looker Studio: Create → Data source → this connector's deployment → pick a table. Reports then
 * read that table through this file, with the app role of the person the connector runs as (below).
 * The manifest part is templates/looker/manifest-fragment.json.
 *
 * Documented (Looker Studio connector guides, checked 2026-10-22 — research/sources.md):
 *  - Callbacks getAuthType, getConfig, getSchema, getData; with KEY auth also setCredentials
 *    (request.key, kept in PropertiesService.getUserProperties() as "dscc.key"; answers
 *    { errorCode: 'NONE' | 'INVALID_CREDENTIALS' }), isAuthValid and resetAuth.
 *  - The reference shows every response as builder code and as plain JSON (its "Legacy" tab, not
 *    marked deprecated). This file returns the JSON, so the one code path is the tested one.
 *  - A field: name (letters, digits, underscores), label, dataType STRING | NUMBER | BOOLEAN,
 *    semantics.conceptType DIMENSION | METRIC and semantics.semanticType (TEXT, NUMBER, BOOLEAN,
 *    YEAR_MONTH_DAY "20170317", YEAR_MONTH_DAY_SECOND "20170314031545"); set a semanticType on every
 *    field, since one disables automatic detection. getData answers { schema: the requested fields in
 *    the requested order, rows: [{ values }], filtersApplied }.
 *  - Errors people see: DataStudioApp.createCommunityConnector().newUserError().setText().throwException().
 *  - With the owner's credentials the data source owner is the effective user; with the viewer's
 *    credentials (manifest forceViewersCredentials), each report viewer.
 * Identity: rows come from Db.all(table, Auth.context()) — the ACTIVE user's role, row rules and
 * hidden-field stripping, the same as records.list. Not Session.getEffectiveUser(): these functions
 * are public, a web-app page can call them through google.script.run, and in a web app that runs as
 * the developer the effective user is the developer. Unverified (needs a real data source): that
 * Session.getActiveUser() names the effective user inside Looker Studio. If it is empty, the
 * connector answers "no access" — it fails closed, never open.
 * Not done: dimensionsFilters (filtersApplied: false); currency formatting (money is NUMBER — set the
 * currency in Looker Studio's field editor). Unverified: empty cells are sent as '' (the pages don't
 * say how to send a missing value).
 *
 * Needs: core backend.
 * Script Properties: SPREADSHEET_ID (unless APP.SPREADSHEET_ID is set — there is no container here);
 * optional LOOKER_API_KEY (people enter it once in Looker Studio; it is kept in their user properties).
 */
const LOOKER_TABLES = ['Customers', 'Members', 'Payments', 'Tasks', 'Orders', 'Events'];
const LOOKER_METRIC_TYPES = ['number', 'integer', 'money'];

// ------------------------------------------------------------ connector callbacks (public: Looker Studio calls them)
/** NONE, or KEY when the LOOKER_API_KEY Script Property is set. */
function getAuthType() {
  return getSetting_('LOOKER_API_KEY', '') ? { type: 'KEY' } : { type: 'NONE' };
}

/** KEY auth: keep the key only if it matches LOOKER_API_KEY. */
function setCredentials(request) {
  const expected = getSetting_('LOOKER_API_KEY', '');
  const key = String((request && request.key) || '');
  if (!expected || !safeEqual_(key, expected)) return { errorCode: 'INVALID_CREDENTIALS' };
  PropertiesService.getUserProperties().setProperty('dscc.key', key);
  return { errorCode: 'NONE' };
}

function isAuthValid() {
  const expected = getSetting_('LOOKER_API_KEY', '');
  if (!expected) return true;
  return safeEqual_(String(PropertiesService.getUserProperties().getProperty('dscc.key') || ''), expected);
}

function resetAuth() {
  PropertiesService.getUserProperties().deleteProperty('dscc.key');
}

/** One choice: which table this data source reads. */
function getConfig(request) {
  return {
    configParams: [{
      type: 'SELECT_SINGLE',
      name: 'table',
      displayName: 'Table',
      helpText: 'Which table of ' + appName_() + ' this data source reads.',
      options: lookerTables_().map(function (t) { return { label: t, value: t }; })
    }]
  };
}

function getSchema(request) {
  return { schema: lookerFields_(lookerTable_(request)) };
}

function getData(request) {
  const table = lookerTable_(request);
  const byName = {};
  lookerFields_(table).forEach(function (f) { byName[f.name] = f; });
  const names = ((request && request.fields) || []).map(function (f) { return String((f && f.name) || ''); });
  if (!names.length) lookerFail_('Choose at least one field.');
  names.forEach(function (n) {
    // Hidden fields are not in byName, so asking for one fails like any unknown field.
    if (!Object.prototype.hasOwnProperty.call(byName, n)) lookerFail_('This field is not available: ' + n.replace(/[^\w]/g, '').slice(0, 64));
  });
  const types = SCHEMAS[table].fields;
  const rows = lookerRead_(table).map(function (r) {
    return { values: names.map(function (n) { return lookerValue_(r[n], types[n].type); }) };
  });
  return { schema: names.map(function (n) { return byName[n]; }), rows: rows, filtersApplied: false };
}

// ------------------------------------------------------------ helpers
/** LOOKER_TABLES that exist in SCHEMAS; internal tables (leading "_") never. */
function lookerTables_() {
  return LOOKER_TABLES.filter(function (n) {
    return String(n).charAt(0) !== '_' && typeof SCHEMAS !== 'undefined' && Object.prototype.hasOwnProperty.call(SCHEMAS, n);
  });
}

function lookerTable_(request) {
  if (!isAuthValid()) lookerFail_('The connector key is missing or wrong. Edit the connection and enter it again.');
  const table = String(((request && request.configParams) || {}).table || '');
  if (lookerTables_().indexOf(table) === -1) lookerFail_('This table is not available to Looker Studio.');
  return table;
}

/** Every row the active user may read (role, row rules), without hidden fields. */
function lookerRead_(table) {
  try {
    return Db.all(table, Auth.context());
  } catch (err) {
    const code = err && err.code;
    if (code === 'FORBIDDEN' || code === 'UNAUTHENTICATED') {
      lookerFail_('You don\'t have access to ' + table + ' in ' + appName_() + '. Ask an admin to add you.');
    }
    Log.error('looker', 'getData failed for ' + table, err);
    lookerFail_('The data could not be read right now. Try again later.', String((err && err.message) || err));
  }
}

/** Field list for a table: visible fields only, each with a dataType and a semanticType. */
function lookerFields_(table) {
  const fields = SCHEMAS[table].fields;
  return Object.keys(fields).filter(function (n) { return !fields[n].hidden && /^\w+$/.test(n); }).map(function (n) {
    const type = fields[n].type;
    const metric = LOOKER_METRIC_TYPES.indexOf(type) !== -1;
    const semanticType = type === 'date' ? 'YEAR_MONTH_DAY' : type === 'datetime' ? 'YEAR_MONTH_DAY_SECOND'
      : metric ? 'NUMBER' : type === 'boolean' ? 'BOOLEAN' : 'TEXT';
    return {
      name: n,
      label: fields[n].label || lookerLabel_(n),
      dataType: metric ? 'NUMBER' : type === 'boolean' ? 'BOOLEAN' : 'STRING',
      semantics: { conceptType: metric ? 'METRIC' : 'DIMENSION', semanticType: semanticType }
    };
  });
}

/** Row values in the documented formats; dates in the script's time zone (Db returns ISO strings). */
function lookerValue_(v, type) {
  if (v === null || v === undefined || v === '') return '';
  if (LOOKER_METRIC_TYPES.indexOf(type) !== -1) { const n = Number(v); return isFinite(n) ? n : ''; }
  if (type === 'boolean') return v === true || v === 'true';
  if (type === 'date' || type === 'datetime') {
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? '' : formatDate_(d, type === 'date' ? 'yyyyMMdd' : 'yyyyMMddHHmmss');
  }
  return String(v);
}

/** customerName → "Customer name". */
function lookerLabel_(name) {
  const words = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Stops with a message Looker Studio shows to the person (details only for admins). */
function lookerFail_(text, debugText) {
  const error = DataStudioApp.createCommunityConnector().newUserError().setText(text);
  if (debugText) error.setDebugText(debugText);
  error.throwException();
}
