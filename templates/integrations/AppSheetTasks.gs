/**
 * AppSheetTasks.gs — functions an AppSheet automation can call ("Call a script" task) to add, change
 * or find this app's records, with the app's own validation, roles and log.
 *
 * In AppSheet: Automation → bot → step "Call a script" → Apps Script Project: this project →
 * Function Name: appsheetAddRecord → Function Parameters, for example
 *   table   "Customers"
 *   fields  LIST("name", "email", "city")
 *   values  LIST([Name], [Email], [City])
 * Turn on Return Value to use the result in later steps: [StepName].[ok], [StepName].[id],
 * [StepName].[error]; appsheetFindRecord adds [StepName].[found] and [StepName].[record.name].
 * Recipe 35.
 *
 * Documented (AppSheet help, checked 2026-10-22 — research/sources.md):
 *  - Only standalone projects. AppSheet always runs the HEAD deployment (the latest saved code:
 *    saving this project changes live automations). The script runs as the AppSheet app owner.
 *  - Arguments: Yes/No → boolean, Number/Decimal → number, Date/DateTime → ISO 8601 string,
 *    List/EnumList → array, other types → string.
 *  - A returned object becomes columns ([StepName].[Key], nested [StepName].[a.b]); arrays must hold
 *    one type. Apps Script tasks need the AppSheet Core plan or higher.
 *  - The Function Name list is filled from the project's functions, so every public one is offered.
 * Not stated: what AppSheet does when the script throws. These functions don't throw for expected
 * problems; they return { ok: false, error } so a bot can branch on [StepName].[ok].
 * Unverified: the time zone of AppSheet's ISO dates (no offset is sent) — read here in the project's
 * time zone, seconds dropped; Session.getActiveUser() inside an AppSheet call.
 *
 * Who acts: every call goes through api() as the ACTIVE USER (Auth.context()). Inside AppSheet that
 * should be the app owner — give the owner a role in Users & roles, and limit what AppSheet may do
 * with APPSHEET_TABLES. If no user is identified, nothing is written. These functions are public, so
 * a web-app page could call them through google.script.run; they then act with that visitor's own
 * role, exactly like records.create.
 *
 * Needs: core backend.
 * Script Properties: SPREADSHEET_ID (unless APP.SPREADSHEET_ID is set — AppSheet needs a standalone
 * project, which has no container spreadsheet).
 */
const APPSHEET_TABLES = {
  // table → what AppSheet may do there. Resolved at call time; tables missing from SCHEMAS are skipped.
  Customers: { add: true, update: true, find: true },
  Tasks: { add: true, update: true, find: true }
};
const APPSHEET_MAX_FIELDS = 50;

// ------------------------------------------------------------ functions AppSheet calls (public)
/**
 * Adds a record. fields and values are AppSheet lists of the same length.
 * @return {{ok:boolean, id:string, error:string}}
 */
function appsheetAddRecord(table, fields, values) {
  return appsheetRun_('add', table, function (t) {
    const res = api('records.create', { table: t, record: appsheetRecord_(t, fields, values) });
    return res.ok ? appsheetResult_(true, res.data.id, '') : appsheetProblem_(res.error);
  });
}

/**
 * Changes fields of one record.
 * @return {{ok:boolean, id:string, error:string}}
 */
function appsheetUpdateRecord(table, id, fields, values) {
  return appsheetRun_('update', table, function (t) {
    const recordId = appsheetId_(id);
    const res = api('records.update', { table: t, id: recordId, patch: appsheetRecord_(t, fields, values) });
    return res.ok ? appsheetResult_(true, recordId, '') : appsheetProblem_(res.error);
  });
}

/**
 * The first record whose field equals value (case-insensitive for text).
 * @return {{ok:boolean, found:boolean, id:string, record:Object, error:string}}
 */
function appsheetFindRecord(table, field, value) {
  const out = appsheetRun_('find', table, function (t) {
    const name = appsheetField_(t, field);
    const res = api('records.list', { table: t, query: { filters: appsheetFilter_(name, value), pageSize: 1 } });
    if (!res.ok) return appsheetProblem_(res.error);
    const row = (res.data.rows || [])[0] || null;
    const found = appsheetResult_(true, row ? row.id : '', '');
    found.found = !!row;
    found.record = row || {};
    return found;
  });
  if (!('found' in out)) { out.found = false; out.record = {}; }
  return out;
}

// ------------------------------------------------------------ helpers
/** Table and permission check, then fn; expected problems become { ok: false, error }. */
function appsheetRun_(op, table, fn) {
  const t = String(table === null || table === undefined ? '' : table).trim();
  const rule = Object.prototype.hasOwnProperty.call(APPSHEET_TABLES, t) ? APPSHEET_TABLES[t] : null;
  if (!rule || !rule[op] || typeof SCHEMAS === 'undefined' || !SCHEMAS[t]) {
    return appsheetResult_(false, '', 'AppSheet may not ' + op + ' records in "' + appsheetClean_(t) + '". Allowed: ' + appsheetTables_(op).join(', ') + '.');
  }
  try {
    return fn(t);
  } catch (err) {
    if (err && err.code === 'VALIDATION') return appsheetResult_(false, '', String(err.message));
    Log.error('appsheet', op + ' in ' + t + ' failed', err);
    return appsheetResult_(false, '', 'The task failed inside ' + appName_() + '. Details are in its log.');
  }
}

function appsheetResult_(ok, id, error) {
  return { ok: !!ok, id: String(id || ''), error: String(error || '') };
}

/** A refusal from api(): say why, never internals. */
function appsheetProblem_(error) {
  const code = error && error.code;
  if (code === 'FORBIDDEN' || code === 'UNAUTHENTICATED') {
    return appsheetResult_(false, '', 'The AppSheet app owner has no permission for this in ' + appName_() + ' (Users & roles).');
  }
  if (code === 'VALIDATION' || code === 'NOT_FOUND' || code === 'CONFLICT' || code === 'BUSY') {
    const details = error.details && typeof error.details === 'object'
      ? Object.keys(error.details).map(function (k) { return k + ': ' + error.details[k]; }).join('; ') : '';
    return appsheetResult_(false, '', String(error.message) + (details ? ' ' + details : ''));
  }
  return appsheetResult_(false, '', 'The task failed inside ' + appName_() + (error && error.requestId ? ' (request ' + error.requestId + ')' : '') + '.');
}

function appsheetTables_(op) {
  return Object.keys(APPSHEET_TABLES).filter(function (t) { return APPSHEET_TABLES[t][op] && typeof SCHEMAS !== 'undefined' && SCHEMAS[t]; });
}

/** fields + values (AppSheet lists) → { field: value } with checked names and AppSheet dates converted. */
function appsheetRecord_(table, fields, values) {
  if (!Array.isArray(fields) || !Array.isArray(values) || fields.length !== values.length || !fields.length) {
    throw new AppError('VALIDATION', 'fields and values must be lists of the same length, for example LIST("name", "email") and LIST([Name], [Email]).');
  }
  if (fields.length > APPSHEET_MAX_FIELDS) throw new AppError('VALIDATION', 'At most ' + APPSHEET_MAX_FIELDS + ' fields per call.');
  const record = {};
  fields.forEach(function (f, i) {
    const name = appsheetField_(table, f);
    const def = SCHEMAS[table].fields[name];
    if (def.type === 'id' || def.readOnly || def.auto || def.hidden) throw new AppError('VALIDATION', 'Field "' + name + '" can\'t be set from AppSheet.');
    if (Object.prototype.hasOwnProperty.call(record, name)) throw new AppError('VALIDATION', 'Field "' + name + '" is listed twice.');
    record[name] = appsheetValue_(values[i], def.type);
  });
  return record;
}

/** A schema field by name (case-insensitive); unknown names are an error, not silently dropped. */
function appsheetField_(table, field) {
  const typed = String(field === null || field === undefined ? '' : field).trim();
  const fields = SCHEMAS[table].fields;
  const names = Object.keys(fields).filter(function (n) { return !fields[n].hidden; });
  const hit = names.filter(function (n) { return n.toLowerCase() === typed.toLowerCase(); })[0];
  if (!hit) throw new AppError('VALIDATION', 'Unknown field "' + appsheetClean_(typed) + '" for ' + table + '. Fields: ' + names.join(', ') + '.');
  return hit;
}

/** AppSheet sends Date/DateTime as ISO strings without an offset; read them in the project time zone. */
function appsheetValue_(v, type) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(String).join(', '); // an EnumList into a text field
  const s = String(v).trim();
  if (type === 'date') { const m = /^(\d{4}-\d{2}-\d{2})(T[\d:.]*)?$/.exec(s); if (m) return m[1]; }
  if (type === 'datetime') { const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2}(\.\d+)?)?$/.exec(s); if (m) return m[1]; }
  return v;
}

function appsheetFilter_(name, value) {
  const filters = {};
  filters[name] = value === null || value === undefined ? '' : value;
  return filters;
}

function appsheetId_(id) {
  const s = String(id === null || id === undefined ? '' : id).trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(s)) throw new AppError('VALIDATION', 'Give the record id (the "id" column of the app).');
  return s;
}

function appsheetClean_(value) {
  return String(value).replace(/[\u0000-\u001f<>]/g, '').slice(0, 64);
}
