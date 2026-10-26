/**
 * LegacyMigration.gs — moves the rows of an old spreadsheet into this app's tables without losing
 * their context.
 *
 * What is kept:
 *  - Every source row, with all of its columns as the old sheet displayed them, in the internal sheet
 *    _LegacyRows: table, old key, sheet row, status (migrated, rejected, rolled back), the problems found
 *    and the id of the new record. Rejected rows are kept there too, so no row is dropped.
 *  - On each new record, its old key in a read-only field (the plan's `legacyField`, e.g. legacyId =
 *    "M-0017", or "row 17" when the old sheet has no key column), so people can still search by it.
 *  - Old numbers of autonumber fields (Db.createMany's trusted option); new numbers continue after them.
 *  - In a notes field (`notesField`): the columns marked `use: 'note'` ("Remarks: …") and every value
 *    that could not be converted and was left empty, with the reason.
 *
 * The plan, LEGACY_PLAN, lives in LegacyPlan.gs, written by tools/sheet-intake.mjs from the column
 * dictionary (skills/gas-data-migration). `sheet-intake dry-run` and the kit's tests run this same file,
 * so values convert the same way on your computer and in Apps Script.
 *
 * Run from the Apps Script editor as an admin of the app, after setupDatabase():
 *   legacyDryRun()    reads the source and logs what would happen; writes nothing
 *   legacyMigrate()   migrates for up to about 4.5 minutes (executions stop at 6); run it again until the
 *                     log says "done" — rows already migrated are skipped, so a second run is safe
 *   legacyStatus()    rows per table and status, from _LegacyRows
 *   legacyRollback()  deletes the records of LEGACY_PLAN.run that nobody changed and nothing links to, and
 *                     marks their rows "rolled back"; the others stay and are listed
 *
 * Script Properties: LEGACY_SOURCE_ID — the id of the old spreadsheet (a copy made for the migration;
 * this file only reads it).
 * Needs: core backend (Auth, Db, Log, Validate).
 */

const LEGACY_ROWS_SHEET = '_LegacyRows';
const LEGACY_ROWS_HEADERS = ['table', 'legacyId', 'sourceRow', 'status', 'recordId', 'run', 'raw', 'issues', 'updatedAt'];
const LEGACY_CONFIG = {
  BUDGET_MS: 4.5 * 60 * 1000, // stop starting new chunks after this (6-minute execution limit)
  CHUNK: 200,                  // rows per write
  ISSUES_IN_REPORT: 100,       // per table
  CELL_MAX: 30000              // characters per cell: the Sheets REPT help names a 32,000-character limit
};
const LEGACY_DATE_DEFAULTS = ['yyyy-MM-dd', "yyyy-MM-dd'T'HH:mm", 'yyyy-MM-dd HH:mm', "yyyy-MM-dd'T'HH:mm:ss", 'yyyy-MM-dd HH:mm:ss'];
const LEGACY_STEPS = ['collapse', 'upper', 'lower', 'title', 'digits'];

/** Logs what a migration would do, writing nothing. Admin only (any public function can be called from a page). */
function legacyDryRun() {
  Auth.require(Auth.context(), 'admin');
  LegacyMigration.plan_(); // a plan problem first: it is the one to fix before the source matters
  return LegacyMigration.finish_(LegacyMigration.run_(LegacyMigration.source_(), { write: false }));
}

/** Migrates for up to LEGACY_CONFIG.BUDGET_MS; run again until the result says done. Admin only. */
function legacyMigrate() {
  Auth.require(Auth.context(), 'admin');
  LegacyMigration.plan_();
  return LegacyMigration.finish_(LegacyMigration.run_(LegacyMigration.source_(), { write: true }));
}

/** Rows per table and status in _LegacyRows. Admin only. */
function legacyStatus() {
  Auth.require(Auth.context(), 'admin');
  const out = LegacyMigration.status_();
  console.log(JSON.stringify(out, null, 2));
  return out;
}

/** Undoes LEGACY_PLAN.run where that is safe (see the header). Admin only. */
function legacyRollback() {
  Auth.require(Auth.context(), 'admin');
  const out = LegacyMigration.rollback_();
  Log.info('migration', 'legacyRollback finished', { run: out.run, deleted: out.deleted, kept: out.kept.length });
  Log.flush();
  console.log(JSON.stringify(out, null, 2));
  return out;
}

const LegacyMigration = {
  // ------------------------------------------------------------ values

  MONTHS: ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],

  /** Column labels for a header row: the text, "Column F" when empty, "Notes #2" for the second "Notes". */
  headerLabels_: function (cells) {
    const seen = {};
    return (cells || []).map(function (c, i) {
      let label = String(c === null || c === undefined ? '' : c).replace(/\s+/g, ' ').trim();
      if (!label) label = 'Column ' + LegacyMigration.columnLetter_(i + 1);
      const k = label.toLowerCase();
      seen[k] = (seen[k] || 0) + 1;
      return seen[k] > 1 ? label + ' #' + seen[k] : label;
    });
  },

  columnLetter_: function (n) {
    let s = '';
    for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
  },

  /** A date format (yyyy, yy, MMM, MM, M, dd, d, HH, H, hh, h, mm, ss, a; 'quoted' text) as a regular expression. */
  dateRegex_: function (format) {
    const TOKENS = ['yyyy', 'yy', 'MMMM', 'MMM', 'MM', 'M', 'dd', 'd', 'HH', 'H', 'hh', 'h', 'mm', 'ss', 'a'];
    const PART = { yyyy: '(\\d{4})', yy: '(\\d{2})', MMMM: '([A-Za-z]{3,9})\\.?', MMM: '([A-Za-z]{3,9})\\.?', MM: '(\\d{1,2})', M: '(\\d{1,2})',
      dd: '(\\d{1,2})', d: '(\\d{1,2})', HH: '(\\d{1,2})', H: '(\\d{1,2})', hh: '(\\d{1,2})', h: '(\\d{1,2})', mm: '(\\d{2})', ss: '(\\d{2})', a: '([AaPp]\\.?[Mm]\\.?)' };
    const f = String(format || '');
    const keys = [];
    let src = '^';
    for (let i = 0; i < f.length;) {
      if (f[i] === "'") {
        const j = f.indexOf("'", i + 1);
        if (j === -1) throw new AppError('CONFIG', 'Date format "' + f + '": a quote is not closed.');
        src += f.slice(i + 1, j).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        i = j + 1;
        continue;
      }
      const tok = TOKENS.find(function (t) { return f.startsWith(t, i); });
      if (tok) { src += PART[tok]; keys.push(tok); i += tok.length; continue; }
      if (/[A-Za-z]/.test(f[i])) throw new AppError('CONFIG', 'Date format "' + f + '": unknown letter "' + f[i] + '" (use yyyy, yy, MMM, MM, dd, HH, hh, mm, ss, a).');
      src += /\s/.test(f[i]) ? '\\s+' : f[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i++;
    }
    const has = function (list) { return keys.some(function (k) { return list.indexOf(k) !== -1; }); };
    if (!has(['yyyy', 'yy']) || !has(['MMMM', 'MMM', 'MM', 'M']) || !has(['dd', 'd'])) throw new AppError('CONFIG', 'Date format "' + f + '" needs a year, a month and a day.');
    if (has(['a']) !== has(['hh', 'h'])) throw new AppError('CONFIG', 'Date format "' + f + '": use hh with a (2:30 PM), or HH alone (14:30).');
    return { re: new RegExp(src + '$', 'i'), keys: keys };
  },

  /**
   * The parts of a date written in `format`, or null when it doesn't match or isn't a real date
   * (31/02 is refused, not rolled into March). Two-digit years: 00–69 → 2000s, 70–99 → 1900s.
   */
  dateParts_: function (text, format) {
    const r = this.dateRegex_(format);
    const m = r.re.exec(String(text === null || text === undefined ? '' : text).trim());
    if (!m) return null;
    const p = { y: 0, mo: 0, d: 0, h: 0, mi: 0, s: 0, time: false };
    let ampm = '';
    for (let i = 0; i < r.keys.length; i++) {
      const k = r.keys[i], v = m[i + 1];
      if (k === 'yyyy') p.y = Number(v);
      else if (k === 'yy') p.y = Number(v) + (Number(v) < 70 ? 2000 : 1900);
      else if (k === 'MMMM' || k === 'MMM') {
        const w = v.toLowerCase();
        const n = this.MONTHS.findIndex(function (name) { return w.length >= 3 && name.indexOf(w) === 0; });
        if (n === -1) return null;
        p.mo = n + 1;
      } else if (k === 'MM' || k === 'M') p.mo = Number(v);
      else if (k === 'dd' || k === 'd') p.d = Number(v);
      else if (k === 'HH' || k === 'H' || k === 'hh' || k === 'h') { p.h = Number(v); p.time = true; }
      else if (k === 'mm') p.mi = Number(v);
      else if (k === 'ss') p.s = Number(v);
      else if (k === 'a') ampm = v.charAt(0).toLowerCase();
    }
    if (ampm) {
      if (p.h < 1 || p.h > 12) return null;
      p.h = (p.h % 12) + (ampm === 'p' ? 12 : 0);
    }
    const days = new Date(Date.UTC(p.y, p.mo, 0)).getUTCDate();
    if (p.mo < 1 || p.mo > 12 || p.d < 1 || p.d > days || p.h > 23 || p.mi > 59 || p.s > 59) return null;
    return p;
  },

  /** `text` as the value Validate reads for a date or datetime field ("2021-03-05", "2021-03-05T14:30"), or null. */
  date_: function (text, formats, type) {
    const list = formats && formats.length ? formats : LEGACY_DATE_DEFAULTS;
    const pad = function (n) { return String(n).padStart(2, '0'); };
    for (let i = 0; i < list.length; i++) {
      const p = this.dateParts_(text, list[i]);
      if (!p) continue;
      const day = String(p.y).padStart(4, '0') + '-' + pad(p.mo) + '-' + pad(p.d);
      return type === 'datetime' ? day + 'T' + pad(p.h) + ':' + pad(p.mi) : day;
    }
    return null;
  },

  /**
   * A number from text such as "₹ 1,23,456.50", "(1,200)", "1.234,56" (decimal ','), "12%" (→ 12);
   * NaN when it isn't one. Grouping must be real thousands (1,234,567) or Indian (12,34,567) groups,
   * so "1,5" with decimal "." is refused instead of read as 15.
   */
  number_: function (text, decimal) {
    const CUR = '(₹|\\$|€|£|¥|rs\\.?|inr|usd|eur|gbp)';
    let s = String(text === null || text === undefined ? '' : text).replace(/[\s ]/g, '');
    let sign = 1;
    if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
    s = s.replace(new RegExp('^([-+]?)' + CUR, 'i'), '$1').replace(new RegExp('(' + CUR + '|%)$', 'i'), '');
    const exp = /e[-+]?\d+$/i.exec(s);
    if (exp) s = s.slice(0, -exp[0].length);
    const dec = decimal === ',' ? ',' : '.', grp = dec === ',' ? '.' : ',';
    const parts = s.split(dec);
    if (parts.length > 2 || (parts.length === 2 && !/^\d*$/.test(parts[1]))) return NaN;
    const lead = /^[-+]?/.exec(parts[0])[0];
    let int = parts[0].slice(lead.length);
    if (int.indexOf(grp) !== -1) {
      const grouped = grp === ',' ? /^\d{1,3}(,\d{3})+$/.test(int) || /^\d{1,2}(,\d{2})*,\d{3}$/.test(int) : /^\d{1,3}(\.\d{3})+$/.test(int);
      if (!grouped) return NaN;
      int = int.split(grp).join('');
    }
    const plain = lead + int + (parts.length === 2 ? '.' + parts[1] : '') + (exp ? exp[0] : '');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(plain)) return NaN;
    return sign * Number(plain);
  },

  /** true / false from yes, y, true, 1, x, ✓, on / no, n, false, 0, off; null for anything else. */
  boolean_: function (text) {
    const t = String(text === null || text === undefined ? '' : text).trim().toLowerCase();
    if (['yes', 'y', 'true', 't', '1', 'x', '✓', '✔', 'on'].indexOf(t) !== -1) return true;
    if (['no', 'n', 'false', 'f', '0', 'off'].indexOf(t) !== -1) return false;
    return null;
  },

  steps_: function (s, steps) {
    (steps || []).forEach(function (step) {
      if (step === 'collapse') s = s.replace(/\s+/g, ' ');
      else if (step === 'upper') s = s.toUpperCase();
      else if (step === 'lower') s = s.toLowerCase();
      else if (step === 'title') s = s.toLowerCase().replace(/(^|[\s'(-])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
      else if (step === 'digits') s = s.replace(/\D/g, '');
    });
    return s;
  },

  /**
   * One cell → the value for its field: { value } | { empty: true } | { error }. Text types use what the
   * old sheet displayed; numbers, dates and checkboxes use the cell's value when Sheets has one.
   */
  convert_: function (spec, field, value, display, lookup) {
    let s = this.steps_(String(display === null || display === undefined ? '' : display).trim(), spec.steps);
    let mapped = false;
    if (spec.map) {
      const keys = Object.keys(spec.map);
      const hit = keys.find(function (k) { return k.trim().toLowerCase() === s.toLowerCase(); });
      if (hit !== undefined) { s = String(spec.map[hit]); mapped = true; }
      else if (s !== '' && spec.unmapped === 'error') return { error: 'No mapping for "' + s + '".' };
    }
    if (s === '' && (mapped || value === '' || value === null || value === undefined)) return { empty: true };
    const type = field.type || 'string';
    if (type === 'number' || type === 'integer' || type === 'money') {
      if (!mapped && typeof value === 'number') return { value: value };
      const n = this.number_(s, spec.decimal);
      return isNaN(n) ? { error: 'Not a number.' } : { value: n };
    }
    if (type === 'date' || type === 'datetime') {
      if (!mapped && value instanceof Date) return { value: value };
      const d = this.date_(s, spec.dates, type);
      return d ? { value: d } : { error: 'Not a date written as ' + (spec.dates && spec.dates.length ? spec.dates : LEGACY_DATE_DEFAULTS.slice(0, 1)).join(' or ') + '.' };
    }
    if (type === 'boolean') {
      if (!mapped && typeof value === 'boolean') return { value: value };
      const b = this.boolean_(s);
      return b === null ? { error: 'Not a yes/no value.' } : { value: b };
    }
    if (type === 'enum') {
      const choice = (field.values || []).find(function (v) { return String(v).toLowerCase() === s.toLowerCase(); });
      return { value: choice === undefined ? s : choice };
    }
    if (type === 'ref' && spec.lookup) {
      const id = lookup(spec.lookup, s);
      return id === undefined ? { error: 'No ' + spec.lookup.table + ' record with ' + spec.lookup.by + ' "' + s + '".' } : { value: id };
    }
    return { value: s };
  },

  // ------------------------------------------------------------ the plan

  /** LEGACY_PLAN, checked against SCHEMAS. Throws CONFIG listing every problem. */
  plan_: function () {
    const p = typeof LEGACY_PLAN !== 'undefined' ? LEGACY_PLAN : null;
    if (!p || !Array.isArray(p.tables) || !p.tables.length) throw new AppError('CONFIG', 'LEGACY_PLAN is missing: add LegacyPlan.gs (node tools/sheet-intake.mjs install).');
    const problems = [];
    if (typeof p.run !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ._:-]{0,39}$/.test(p.run)) problems.push('run: a label of up to 40 letters, digits, spaces and . _ : -.');
    const done = [];
    p.tables.forEach(function (tp, i) {
      const where = 'Table ' + (tp && tp.table ? tp.table : i + 1);
      const schema = tp && Object.prototype.hasOwnProperty.call(SCHEMAS, tp.table) ? SCHEMAS[tp.table] : null;
      if (!schema || schema.internal) { problems.push(where + ': not a table in SCHEMAS.'); return; }
      if (done.indexOf(tp.table) !== -1) problems.push(where + ': listed twice.');
      const fields = schema.fields;
      if (typeof tp.sheet !== 'string' || !tp.sheet) problems.push(where + ': sheet is the name of the old sheet.');
      if (!(Number(tp.headerRow) >= 1 && Number(tp.headerRow) % 1 === 0)) problems.push(where + ': headerRow is a row number.');
      const lf = fields[tp.legacyField];
      if (!lf || (lf.type !== 'string' && lf.type !== 'text')) problems.push(where + ': legacyField names a text field of the table (it holds the old key).');
      if (tp.notesField && (!fields[tp.notesField] || ['string', 'text'].indexOf(fields[tp.notesField].type) === -1)) problems.push(where + ': notesField names a text field of the table.');
      if (!Array.isArray(tp.columns) || !tp.columns.length) { problems.push(where + ': no columns.'); return; }
      const sources = [], targets = [];
      tp.columns.forEach(function (c) {
        const cw = where + ', column "' + (c && c.source) + '"';
        if (!c || typeof c.source !== 'string' || !c.source) { problems.push(where + ': a column without its source label.'); return; }
        if (sources.indexOf(c.source.toLowerCase()) !== -1) problems.push(cw + ': listed twice.');
        sources.push(c.source.toLowerCase());
        if (['field', 'note', 'archive'].indexOf(c.use) === -1) problems.push(cw + ': use is field, note or archive.');
        if (c.use === 'note' && !tp.notesField) problems.push(cw + ': a note column needs the table\'s notesField.');
        if (tp.keyColumn && c.source === tp.keyColumn && c.use === 'note') problems.push(cw + ': the key column can\'t be only a note.');
        if (c.use !== 'field') return;
        const f = fields[c.field];
        if (!f || f.type === 'id' || f.auto || f.computed) { problems.push(cw + ': field "' + c.field + '" is not a field it can fill.'); return; }
        if (c.field === tp.legacyField) problems.push(cw + ': the legacyField is filled by the migration, not by a column.');
        if (targets.indexOf(c.field) !== -1) problems.push(cw + ': field ' + c.field + ' is filled by two columns.');
        targets.push(c.field);
        (c.steps || []).forEach(function (s) { if (LEGACY_STEPS.indexOf(s) === -1) problems.push(cw + ': unknown step "' + s + '" (' + LEGACY_STEPS.join(', ') + ').'); });
        if (c.map !== undefined && (typeof c.map !== 'object' || Array.isArray(c.map) || Object.keys(c.map).some(function (k) { return typeof c.map[k] !== 'string'; }))) problems.push(cw + ': map is { "old value": "new value" }.');
        if (c.unmapped !== undefined && ['keep', 'error'].indexOf(c.unmapped) === -1) problems.push(cw + ': unmapped is keep or error.');
        if (c.onError !== undefined && ['reject', 'blank'].indexOf(c.onError) === -1) problems.push(cw + ': onError is reject or blank.');
        if (c.onError === 'blank' && !tp.notesField) problems.push(cw + ': onError blank keeps the old value in the notesField — set one, or use reject.');
        if (c.decimal !== undefined && ['.', ','].indexOf(c.decimal) === -1) problems.push(cw + ': decimal is "." or ",".');
        (c.dates || []).forEach(function (fmt) { try { LegacyMigration.dateRegex_(fmt); } catch (e) { problems.push(cw + ': ' + e.message); } });
        if (c.lookup) {
          const lk = c.lookup, target = lk && Object.prototype.hasOwnProperty.call(SCHEMAS, lk.table) ? SCHEMAS[lk.table] : null;
          if (f.type !== 'ref') problems.push(cw + ': a lookup is for link (ref) fields.');
          else if (!target || lk.table !== f.ref) problems.push(cw + ': lookup.table must be ' + f.ref + ', the table the field links to.');
          else if (!target.fields[lk.by]) problems.push(cw + ': lookup.by is a field of ' + lk.table + '.');
          if (lk && lk.table === tp.table) problems.push(cw + ': a link to the same table can\'t be looked up while it is migrated — keep the old value as a note.');
          const later = p.tables.findIndex(function (x) { return x && x.table === (lk && lk.table); });
          if (later > i) problems.push(cw + ': ' + lk.table + ' is migrated after ' + tp.table + ' — put it first.');
        }
      });
      if (tp.keyColumn && sources.indexOf(String(tp.keyColumn).toLowerCase()) === -1) problems.push(where + ': keyColumn "' + tp.keyColumn + '" is not one of its columns.');
      done.push(tp.table);
    });
    if (problems.length) throw new AppError('CONFIG', 'LEGACY_PLAN: ' + problems.join(' '), { problems: problems });
    return p;
  },

  /** The old spreadsheet, from the Script Property LEGACY_SOURCE_ID. */
  source_: function () {
    const id = getSecret_('LEGACY_SOURCE_ID');
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {
      throw new AppError('CONFIG', 'Could not open the spreadsheet in LEGACY_SOURCE_ID (' + e.message + '). The account running this needs to be able to open it.');
    }
  },

  /** One table's rows from the source: header labels checked against the plan. */
  read_: function (source, tp) {
    const sheet = source.getSheetByName(tp.sheet);
    if (!sheet) throw new AppError('CONFIG', 'The old spreadsheet has no sheet "' + tp.sheet + '".');
    const first = Number(tp.headerRow);
    const lastRow = sheet.getLastRow(), lastCol = Math.max(sheet.getLastColumn(), 1);
    if (lastRow < first) throw new AppError('CONFIG', 'Sheet "' + tp.sheet + '" has no header in row ' + first + '.');
    const range = sheet.getRange(first, 1, lastRow - first + 1, lastCol);
    const values = range.getValues(), displays = range.getDisplayValues();
    const labels = this.headerLabels_(displays[0]);
    const index = {};
    labels.forEach(function (l, i) { index[l.toLowerCase()] = i; });
    const missing = tp.columns.filter(function (c) { return index[c.source.toLowerCase()] === undefined; }).map(function (c) { return c.source; });
    const known = tp.columns.map(function (c) { return c.source.toLowerCase(); });
    const extra = labels.filter(function (l, i) {
      return known.indexOf(l.toLowerCase()) === -1 && displays.some(function (row) { return String(row[i]).trim() !== ''; });
    });
    if (missing.length || extra.length) {
      throw new AppError('CONFIG', 'Sheet "' + tp.sheet + '" does not match the plan' +
        (missing.length ? '; missing columns: ' + missing.join(', ') : '') + (extra.length ? '; columns the plan does not list: ' + extra.join(', ') : '') +
        '. Was it changed after it was profiled? Profile it again (sheet-intake profile) or fix the dictionary.');
    }
    return {
      labels: labels, values: values.slice(1), displays: displays.slice(1), firstRow: first + 1,
      cols: tp.columns.map(function (c) { return { spec: c, index: index[c.source.toLowerCase()], label: labels[index[c.source.toLowerCase()]] }; })
    };
  },

  // ------------------------------------------------------------ rows

  /**
   * One source row → { legacyId, record, raw, issues, reject } (null for an empty row).
   * `lookup(spec.lookup, value)` gives the id a link points at.
   */
  mapRow_: function (tp, schema, src, r, lookup) {
    const values = src.values[r], displays = src.displays[r], sheetRow = src.firstRow + r;
    const raw = {};
    src.labels.forEach(function (l, i) { const s = String(displays[i] === null || displays[i] === undefined ? '' : displays[i]); if (s.trim() !== '') raw[l] = s; });
    if (!Object.keys(raw).length) return null;
    const issues = [], notes = [], record = {};
    let reject = false;
    const key = tp.keyColumn ? src.cols.find(function (c) { return c.spec.source === tp.keyColumn; }) : null;
    let legacyId = key ? String(displays[key.index]).trim().slice(0, 200) : '';
    if (key && !legacyId) issues.push({ row: sheetRow, column: key.label, value: '', problem: 'No old key: the row number is used.', action: 'noted' });
    if (!legacyId) legacyId = 'row ' + sheetRow;
    src.cols.forEach(function (c) {
      const spec = c.spec, display = String(displays[c.index] === null || displays[c.index] === undefined ? '' : displays[c.index]).trim();
      if (spec.use === 'archive') return;
      if (spec.use === 'note') { if (display) notes.push(c.label + ': ' + display); return; }
      const field = schema.fields[spec.field];
      const conv = LegacyMigration.convert_(spec, field, values[c.index], display, lookup);
      if (conv.empty) return; // left out: Validate.record gives the default, or "Required."
      let error = conv.error;
      if (!error) {
        const check = field.type === 'autonumber' ? { value: conv.value } : Validate.value(field, conv.value);
        if (check.error) error = check.error; else record[spec.field] = check.value;
      }
      if (!error) return;
      const blank = spec.onError === 'blank';
      issues.push({ row: sheetRow, column: c.label, value: display, problem: error, action: blank ? 'left empty' : 'rejected' });
      if (blank) notes.push(c.label + ' (not converted: ' + error.replace(/\.$/, '') + '): ' + display);
      else reject = true;
    });
    if (tp.notesField && notes.length) {
      const nf = schema.fields[tp.notesField];
      const max = nf.max || (nf.type === 'text' ? 5000 : 500);
      let text = (record[tp.notesField] ? record[tp.notesField] + '\n' : '') + notes.join('\n');
      if (text.length > max) {
        text = text.slice(0, max - 1) + '…';
        issues.push({ row: sheetRow, column: tp.notesField, value: '', problem: 'Notes cut to ' + max + ' characters; the whole row is in _LegacyRows.', action: 'noted' });
      }
      record[tp.notesField] = text;
    }
    record[tp.legacyField] = legacyId;
    try {
      Validate.record(schema, record, { mode: 'create', trusted: true });
    } catch (e) {
      if (e.code !== 'VALIDATION') throw e;
      const labelOf = function (f) { const c = src.cols.find(function (x) { return x.spec.field === f; }); return c ? c.label : f; };
      Object.keys(e.details || {}).forEach(function (f) {
        if (issues.some(function (x) { return x.column === labelOf(f) && x.action === 'rejected'; })) return;
        issues.push({ row: sheetRow, column: labelOf(f), value: '', problem: e.details[f], action: 'rejected' });
      });
      reject = true;
    }
    return { sheetRow: sheetRow, legacyId: legacyId, record: record, raw: raw, issues: issues, reject: reject };
  },

  // ------------------------------------------------------------ runs

  /**
   * Reads every planned table from `source` and maps its rows; with write: true, creates the records
   * (trusted, under the lock, LEGACY_CONFIG.CHUNK at a time) and records each row in _LegacyRows.
   * @param {{getSheetByName: function}} source the old spreadsheet
   * @param {{write: boolean, budgetMs: (number|undefined)}} opts
   */
  run_: function (source, opts) {
    const started = Date.now();
    const budget = opts.budgetMs === undefined ? LEGACY_CONFIG.BUDGET_MS : opts.budgetMs;
    const write = !!opts.write;
    const plan = this.plan_();
    const report = { run: plan.run, dryRun: !write, done: true, tables: [] };
    const planned = {}; // dry run: links to records this run would create
    let newIds = 0;
    const cache = {};
    const lookup = function (lk, value) {
      const k = lk.table + '\u0001' + lk.by;
      if (!cache[k]) cache[k] = LegacyMigration.lookupMap_(lk.table, lk.by);
      const v = String(value).trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(cache[k], v)) return cache[k][v];
      return planned[k] && Object.prototype.hasOwnProperty.call(planned[k], v) ? planned[k][v] : undefined;
    };
    const lookupsOf = {}; // table → the fields other tables look its records up by
    plan.tables.forEach(function (tp) { tp.columns.forEach(function (c) { if (c.lookup) (lookupsOf[c.lookup.table] = lookupsOf[c.lookup.table] || []).push(c.lookup.by); }); });
    const archive = write ? this.archive_() : null;

    for (let ti = 0; ti < plan.tables.length; ti++) {
      const tp = plan.tables[ti];
      const schema = SCHEMAS[tp.table];
      const src = this.read_(source, tp);
      const t = Db.table_(tp.table);
      const out = { table: tp.table, sheet: tp.sheet, rows: 0, blank: 0, migrated: 0, already: 0, rejected: 0, notReached: 0, issues: [], columns: {}, totals: {} };
      report.tables.push(out);
      src.cols.forEach(function (c) { out.columns[c.label] = { use: c.spec.use, field: c.spec.field || '', converted: 0, leftEmpty: 0, rejected: 0 }; });
      // Sums of number columns, to compare with the old sheet's totals: source = migrated + already + rejected.
      // Whole-number columns named like ids or codes (ID, Member No) are not summed: their total means nothing.
      const summed = src.cols.filter(function (c) {
        const type = c.spec.use === 'field' ? schema.fields[c.spec.field].type : '';
        return type === 'money' || type === 'number' || (type === 'integer' && !/(^|[\s_.-])(id|no|num|number|code|ref|key)\.?$/i.test(c.label));
      });
      summed.forEach(function (c) { out.totals[c.spec.field] = { source: 0, migrated: 0, already: 0, rejected: 0 }; });
      const addTotals = function (r, bucket) {
        summed.forEach(function (c) {
          const v = src.values[r][c.index];
          const n = typeof v === 'number' ? v : LegacyMigration.number_(src.displays[r][c.index], c.spec.decimal);
          if (isNaN(n)) return;
          out.totals[c.spec.field].source += n;
          out.totals[c.spec.field][bucket] += n;
        });
      };
      const linkChecked = Object.keys(schema.fields).filter(function (f) {
        return schema.fields[f].type === 'ref' && !src.cols.some(function (c) { return c.spec.field === f && c.spec.lookup; });
      });

      // What the table holds already: old keys (a second run skips those rows) and unique values.
      const existing = Db.rows_(tp.table).records.filter(function (x) { return !Db.isBlank_(t, x); });
      const migrated = {};
      existing.forEach(function (x) { const k = String(x[tp.legacyField] || '').toLowerCase(); if (k) migrated[k] = x[t.key]; });
      const uniques = Object.keys(schema.fields).filter(function (f) { return schema.fields[f].unique || schema.fields[f].type === 'autonumber'; });
      const seen = {};
      uniques.forEach(function (f) { seen[f] = {}; existing.forEach(function (x) { if (x[f] !== '' && x[f] !== null && x[f] !== undefined) seen[f][String(x[f]).toLowerCase()] = true; }); });
      const keyRows = {};
      let batch = [];

      const flush = function () {
        if (!batch.length) return;
        if (write) {
          Db.withLock_(function () {
            const ok = batch.filter(function (m) { return !m.reject && !m.already; });
            const made = ok.length ? Db.createMany(tp.table, ok.map(function (m) { return m.record; }), null, { trusted: true }) : [];
            made.forEach(function (rec, i) { ok[i].recordId = rec[t.key]; });
            LegacyMigration.archiveWrite_(archive, batch.map(function (m) {
              return { table: tp.table, legacyId: m.legacyId, sourceRow: m.sheetRow, status: m.reject ? 'rejected' : 'migrated', recordId: m.recordId || '', run: plan.run, raw: m.raw, issues: m.issues };
            }));
          });
          Object.keys(cache).forEach(function (k) { if (k.indexOf(tp.table + '\u0001') === 0) delete cache[k]; });
        }
        batch = [];
      };

      for (let r = 0; r < src.values.length; r++) {
        if (write && batch.length >= LEGACY_CONFIG.CHUNK) {
          flush();
          if (Date.now() - started > budget) { out.notReached = src.values.length - r; report.done = false; break; }
        }
        const m = this.mapRow_(tp, schema, src, r, lookup);
        if (!m) { out.blank++; continue; }
        out.rows++;
        let k = m.legacyId.toLowerCase();
        if (keyRows[k]) {
          // Same old key twice: this row is rejected and kept under its own entry, so the first one's stays.
          m.reject = true;
          m.issues.push({ row: m.sheetRow, column: tp.keyColumn || '', value: m.legacyId, problem: 'The old key is also on row ' + keyRows[k] + '.', action: 'rejected' });
          m.legacyId = m.legacyId + ' (row ' + m.sheetRow + ')';
          k = m.legacyId.toLowerCase();
        } else {
          keyRows[k] = m.sheetRow;
          if (migrated[k] !== undefined) {
            out.already++;
            addTotals(r, 'already');
            // A record without its _LegacyRows entry (a run stopped between the two writes): record it now.
            const entry = archive && archive.index[tp.table + '\u0001' + k];
            if (write && (!entry || entry.status !== 'migrated')) { m.reject = false; m.issues = []; m.already = true; m.recordId = migrated[k]; batch.push(m); }
            continue;
          }
        }
        if (!m.reject) {
          uniques.forEach(function (f) {
            const v = m.record[f];
            if (v === '' || v === null || v === undefined) return;
            const was = seen[f][String(v).toLowerCase()];
            if (!was) return;
            const c = src.cols.find(function (x) { return x.spec.field === f; });
            m.reject = true;
            m.issues.push({ row: m.sheetRow, column: c ? c.label : f, value: String(v), problem: was === true ? 'Already in the app.' : 'Same as row ' + was + '.', action: 'rejected' });
          });
          const bad = Db.refErrors_(t, linkChecked.reduce(function (o, f) { if (m.record[f] !== undefined) o[f] = m.record[f]; return o; }, {}));
          Object.keys(bad).forEach(function (f) {
            const c = src.cols.find(function (x) { return x.spec.field === f; });
            m.reject = true;
            m.issues.push({ row: m.sheetRow, column: c ? c.label : f, value: String(m.record[f]), problem: bad[f], action: 'rejected' });
          });
        }
        m.issues.forEach(function (x) {
          const col = out.columns[x.column];
          if (col && x.action === 'left empty') col.leftEmpty++;
          if (col && x.action === 'rejected') col.rejected++;
          if (out.issues.length < LEGACY_CONFIG.ISSUES_IN_REPORT) out.issues.push(x);
        });
        addTotals(r, m.reject ? 'rejected' : 'migrated');
        if (m.reject) out.rejected++;
        else {
          out.migrated++;
          src.cols.forEach(function (c) { if (c.spec.use === 'field' && m.record[c.spec.field] !== undefined) out.columns[c.label].converted++; });
          uniques.forEach(function (f) { const v = m.record[f]; if (v !== '' && v !== null && v !== undefined) seen[f][String(v).toLowerCase()] = m.sheetRow; });
          (lookupsOf[tp.table] || []).forEach(function (by) {
            const pk = tp.table + '\u0001' + by;
            const v = m.record[by];
            if (v !== undefined && v !== null && v !== '') (planned[pk] = planned[pk] || {})[String(v).toLowerCase()] = 'new' + (++newIds);
          });
        }
        if (write) {
          // A row rejected the same way last time needs no write; skipping it lets a stopped run move on.
          const before = m.reject && archive.index[tp.table + '\u0001' + k];
          if (!(before && before.status === 'rejected' && String(before.issues) === JSON.stringify(m.issues))) batch.push(m);
        }
      }
      flush();
      Object.keys(out.totals).forEach(function (f) { Object.keys(out.totals[f]).forEach(function (b) { out.totals[f][b] = Math.round(out.totals[f][b] * 100) / 100; }); });
      if (!report.done) {
        for (let rest = ti + 1; rest < plan.tables.length; rest++) report.tables.push({ table: plan.tables[rest].table, sheet: plan.tables[rest].sheet, notReached: 'all' });
        break;
      }
    }
    report.message = (write ? (report.done ? 'Done.' : 'Stopped to stay inside the time limit: run legacyMigrate() again to continue.') : 'Dry run: nothing was written.');
    return report;
  },

  /** value (lower case) → record key, for the records of `table` that are not archived. */
  lookupMap_: function (table, by) {
    const t = Db.table_(table), map = {};
    Db.rows_(table).records.forEach(function (x) {
      if (Db.isBlank_(t, x) || x.archivedAt) return;
      const v = x[by];
      if (v !== '' && v !== null && v !== undefined) map[String(v).toLowerCase()] = x[t.key];
    });
    return map;
  },

  /** Logs the report as text (the editor shows console output) and to _Logs; returns it. */
  finish_: function (report) {
    console.log(this.summary_(report));
    Log.info('migration', report.dryRun ? 'legacyDryRun' : 'legacyMigrate', { run: report.run, done: report.done,
      tables: report.tables.map(function (t) { return [t.table, t.migrated, t.already, t.rejected].join(' '); }) });
    Log.flush();
    return report;
  },

  /** The report as lines of text. */
  summary_: function (report) {
    const lines = [(report.dryRun ? 'Dry run' : 'Migration') + ' "' + report.run + '": ' + report.message];
    report.tables.forEach(function (t) {
      if (t.notReached === 'all') { lines.push(t.table + ' (sheet "' + t.sheet + '"): not reached yet.'); return; }
      lines.push(t.table + ' (sheet "' + t.sheet + '"): ' + t.rows + ' rows — ' + (report.dryRun ? 'would migrate ' : 'migrated ') + t.migrated +
        ', already there ' + t.already + ', rejected ' + t.rejected + (t.blank ? ', empty rows skipped ' + t.blank : '') + (t.notReached ? ', not reached ' + t.notReached : '') + '.');
      Object.keys(t.totals).forEach(function (f) {
        const x = t.totals[f];
        lines.push('  total ' + f + ': source ' + x.source + ' = ' + (report.dryRun ? 'would migrate ' : 'migrated ') + x.migrated + ' + already there ' + x.already + ' + rejected ' + x.rejected);
      });
      t.issues.forEach(function (x) { lines.push('  row ' + x.row + ', ' + x.column + (x.value ? ' "' + x.value + '"' : '') + ': ' + x.problem + ' → ' + x.action); });
      if (t.rejected + t.issues.length > t.issues.length && t.issues.length >= LEGACY_CONFIG.ISSUES_IN_REPORT) lines.push('  … more in _LegacyRows (status rejected).');
    });
    return lines.join('\n');
  },

  // ------------------------------------------------------------ _LegacyRows

  /** The archive sheet and an index { 'table\u0001legacyid': entry }. */
  archive_: function () {
    const sheet = ensureSheet_(LEGACY_ROWS_SHEET, LEGACY_ROWS_HEADERS);
    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
    if (headers.slice(0, LEGACY_ROWS_HEADERS.length).join(',') !== LEGACY_ROWS_HEADERS.join(',')) {
      throw new AppError('CONFIG', 'Sheet ' + LEGACY_ROWS_SHEET + ' has other columns than ' + LEGACY_ROWS_HEADERS.join(', ') + '.');
    }
    const last = sheet.getLastRow();
    const rows = last > 1 ? sheet.getRange(2, 1, last - 1, LEGACY_ROWS_HEADERS.length).getValues() : [];
    const index = {}, entries = [];
    rows.forEach(function (row, i) {
      const e = { _row: i + 2 };
      LEGACY_ROWS_HEADERS.forEach(function (h, c) { e[h] = row[c]; });
      e.table = String(e.table); e.legacyId = String(e.legacyId); e.status = String(e.status); e.recordId = String(e.recordId); e.run = String(e.run);
      entries.push(e);
      index[e.table + '\u0001' + e.legacyId.toLowerCase()] = e;
    });
    return { sheet: sheet, entries: entries, index: index };
  },

  /** Adds or updates _LegacyRows entries (one per table and old key). Call inside Db.withLock_. */
  archiveWrite_: function (archive, list) {
    const now = new Date();
    const cell = function (v) { return typeof v === 'string' ? sanitizeCellValue_(v) : v; };
    const json = function (v) {
      const s = JSON.stringify(v);
      return s.length <= LEGACY_CONFIG.CELL_MAX ? s : JSON.stringify({ cut: true, text: s.slice(0, LEGACY_CONFIG.CELL_MAX - 40) });
    };
    const toRow = function (e) {
      return [e.table, e.legacyId, e.sourceRow, e.status, e.recordId, e.run, json(e.raw), json(e.issues || []), now].map(cell);
    };
    const add = [];
    list.forEach(function (e) {
      const k = e.table + '\u0001' + String(e.legacyId).toLowerCase();
      const old = archive.index[k];
      if (old && old._row) {
        archive.sheet.getRange(old._row, 1, 1, LEGACY_ROWS_HEADERS.length).setValues([toRow(e)]);
        Object.assign(old, e);
      } else {
        const entry = Object.assign({}, e);
        archive.index[k] = entry;
        archive.entries.push(entry);
        add.push(entry);
      }
    });
    if (!add.length) return;
    const start = archive.sheet.getLastRow() + 1;
    archive.sheet.getRange(start, 1, add.length, LEGACY_ROWS_HEADERS.length).setValues(add.map(toRow));
    add.forEach(function (e, i) { e._row = start + i; });
  },

  status_: function () {
    const sheet = getSpreadsheet_().getSheetByName(LEGACY_ROWS_SHEET);
    const out = { sheet: LEGACY_ROWS_SHEET, tables: {} };
    if (!sheet) return out;
    this.archive_().entries.forEach(function (e) {
      const t = out.tables[e.table] = out.tables[e.table] || {};
      t[e.status] = (t[e.status] || 0) + 1;
    });
    return out;
  },

  /**
   * Deletes the records LEGACY_PLAN.run created, children first. A record stays when someone changed it
   * after the migration (updatedAt ≠ createdAt) or another record links to it.
   */
  rollback_: function () {
    const plan = this.plan_();
    return Db.withLock_(function () {
      const archive = LegacyMigration.archive_();
      const out = { run: plan.run, deleted: 0, kept: [] };
      plan.tables.slice().reverse().forEach(function (tp) {
        const t = Db.table_(tp.table);
        const records = Db.rows_(tp.table).records;
        const byId = {};
        records.forEach(function (x) { if (!Db.isBlank_(t, x)) byId[String(x[t.key])] = x; });
        const entries = archive.entries.filter(function (e) { return e.table === tp.table && e.status === 'migrated' && e.run === plan.run; });
        const candidates = {};
        entries.forEach(function (e) { if (byId[e.recordId]) candidates[e.recordId] = true; });
        const linked = LegacyMigration.linkedIds_(tp.table, candidates);
        const del = [], done = [];
        entries.forEach(function (e) {
          const x = byId[e.recordId];
          const changed = x && t.schema.fields.updatedAt && t.schema.fields.createdAt && !Db.same_(x.updatedAt, x.createdAt);
          if (x && changed) out.kept.push({ table: tp.table, legacyId: e.legacyId, recordId: e.recordId, why: 'changed after the migration' });
          else if (x && linked[e.recordId]) out.kept.push({ table: tp.table, legacyId: e.legacyId, recordId: e.recordId, why: 'other records link to it' });
          else { if (x) del.push(x._row); done.push(e); }
        });
        del.sort(function (a, b) { return b - a; });
        for (let i = 0; i < del.length;) { // bottom-up, one call per run of adjacent rows
          let j = i;
          while (j + 1 < del.length && del[j + 1] === del[j] - 1) j++;
          t.sheet.deleteRows(del[j], j - i + 1);
          i = j + 1;
        }
        Db.invalidate_(tp.table);
        out.deleted += del.length;
        LegacyMigration.archiveWrite_(archive, done.map(function (e) {
          return { table: e.table, legacyId: e.legacyId, sourceRow: e.sourceRow, status: 'rolled back', recordId: e.recordId, run: e.run,
            raw: safeJsonParse_(e.raw, {}), issues: safeJsonParse_(e.issues, []) };
        }));
      });
      return out;
    });
  },

  /** Ids of `table` records that a link field of any table points at (ignoring links from `candidates`). */
  linkedIds_: function (table, candidates) {
    const linked = {};
    Object.keys(SCHEMAS).forEach(function (name) {
      const s = SCHEMAS[name];
      const refs = Object.keys(s.fields).filter(function (f) { return s.fields[f].type === 'ref' && s.fields[f].ref === table; });
      if (!refs.length || !getSpreadsheet_().getSheetByName(s.sheet || name)) return;
      const t = Db.table_(name);
      Db.rows_(name).records.forEach(function (x) {
        if (Db.isBlank_(t, x) || (name === table && candidates[String(x[t.key])])) return;
        refs.forEach(function (f) { if (x[f]) linked[String(x[f])] = true; });
      });
    });
    return linked;
  }
};
