/**
 * Db.gs — schema-driven tables on Google Sheets (replaces the original "SheetsDB").
 *
 * Design rules (each fixes a problem in the original module):
 *  - Reads: one getValues() per table per execution (memoized until a write).
 *  - Single-record updates write ONLY the changed cells, so formulas, rich
 *    text and other columns are never touched.
 *  - Batch updates write only the changed column runs and restore formulas.
 *  - Untrusted strings are stored as text (no formula injection).
 *  - Every read-modify-write runs inside LockService.getScriptLock(), and
 *    SpreadsheetApp.flush() runs before the lock is released.
 *  - Row numbers are never sent to the client; records are addressed by key.
 *
 * Locks only coordinate script executions. A person typing in the sheet at
 * the same moment is not blocked — keep human-edited columns out of tables
 * that scripts write in bulk, or protect those ranges.
 *
 * Depends on: Config.gs (getSpreadsheet_), Utils.gs, Validate.gs, Auth.gs (rank),
 *             templates/data/Schemas.gs (SCHEMAS).
 */
const DB_LOCK_TIMEOUT_MS = 20000;

const Db = {
  cache_: {},

  // ---------------------------------------------------------------- reads

  /** Returns every visible record (archived and blank rows excluded). */
  all: function (name, ctx) {
    const data = this.rows_(name);
    const mode = this.access_(data.t, 'read', ctx);
    return this.visible_(data.t, data.records, ctx, mode, false).map(r => this.toClient_(data.t, r));
  },

  /**
   * Server-side search, filter, sort and pagination.
   * @param {string} name table name in SCHEMAS
   * @param {{search?:string, filters?:Object, sort?:{field:string,dir:string},
   *          page?:number, pageSize?:number, includeArchived?:boolean}} q
   * @param {Object=} ctx Auth context; omit for trusted server-side calls
   * @return {{rows:Object[], total:number, page:number, pageSize:number, pages:number}}
   */
  query: function (name, q, ctx) {
    q = q || {};
    const data = this.rows_(name);
    const t = data.t;
    const mode = this.access_(t, 'read', ctx);
    let rows = this.visible_(t, data.records, ctx, mode, !!q.includeArchived);

    const term = String(q.search || '').trim().toLowerCase();
    if (term) {
      const fields = (t.schema.searchable || Object.keys(t.schema.fields)).filter(f => !t.schema.fields[f].hidden);
      rows = rows.filter(r => fields.some(f => this.searchText_(r[f]).indexOf(term) !== -1));
    }

    const filters = q.filters || {};
    Object.keys(filters).forEach(f => {
      const field = t.schema.fields[f];
      if (!field || field.hidden) throw new AppError('VALIDATION', 'Unknown filter field "' + f + '".');
      rows = rows.filter(r => this.matches_(r[f], filters[f], field));
    });

    if (q.sort && q.sort.field) {
      const sf = t.schema.fields[q.sort.field];
      if (!sf || sf.hidden) throw new AppError('VALIDATION', 'Unknown sort field "' + q.sort.field + '".');
      const dir = q.sort.dir === 'desc' ? -1 : 1;
      rows = rows.slice().sort((a, b) => this.compare_(a[q.sort.field], b[q.sort.field], dir));
    }

    const total = rows.length;
    const pageSize = Math.min(Math.max(parseInt(q.pageSize, 10) || 25, 1), 500);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(parseInt(q.page, 10) || 1, 1), pages);
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);
    return { rows: slice.map(r => this.toClient_(t, r)), total: total, page: page, pageSize: pageSize, pages: pages };
  },

  /** Returns one record by key, or null. */
  get: function (name, id, ctx) {
    const data = this.rows_(name);
    const mode = this.access_(data.t, 'read', ctx);
    const rec = this.visible_(data.t, data.records, ctx, mode, true)
      .find(r => String(r[data.t.key]) === String(id));
    return rec ? this.toClient_(data.t, rec) : null;
  },

  /** Returns { keyValue: record } for joins and lookups (server-side use). */
  indexBy: function (name, field) {
    const data = this.rows_(name);
    const out = {};
    data.records.forEach(r => {
      if (!this.isBlank_(data.t, r) && r[field] !== '' && r[field] !== null) out[String(r[field])] = r;
    });
    return out;
  },

  // --------------------------------------------------------------- writes

  /** Validates and appends one record. Returns the stored record. */
  create: function (name, input, ctx) {
    return this.createMany(name, [input], ctx)[0];
  },

  /** Validates and appends many records with one setValues() call. */
  createMany: function (name, inputs, ctx) {
    if (!inputs || !inputs.length) return [];
    const t = this.table_(name);
    const mode = this.access_(t, 'write', ctx);
    const now = new Date();
    const records = inputs.map(input => {
      const clean = Validate.record(t.schema, input, { mode: 'create' });
      Object.keys(t.schema.fields).forEach(f => {
        const field = t.schema.fields[f];
        if (field.type === 'id' && !clean[f]) clean[f] = Utilities.getUuid();
        if (field.auto === 'create' || field.auto === 'update') clean[f] = now;
      });
      if (mode === 'own') clean[t.schema.access.ownRows.field] = ctx.email;
      return clean;
    });

    return this.withLock_(() => {
      this.invalidate_(name);
      this.assertUnique_(t, records, null);
      const start = t.sheet.getLastRow() + 1;
      const rows = records.map((r, i) => t.headers.map(h => {
        const field = t.schema.fields[h];
        if (!field) return '';
        if (field.computed) return field.formula ? field.formula.replace(/\{row\}/g, String(start + i)) : '';
        return this.toCell_(field, r[h]);
      }));
      t.sheet.getRange(start, 1, rows.length, t.headers.length).setValues(rows);
      this.invalidate_(name);
      this.afterWrite_(t);
      return records.map(r => this.toClient_(t, r));
    });
  },

  /**
   * Updates one record, writing only the changed cells.
   * @param {Object=} opts { expectedUpdatedAt: ISO string } enables optimistic
   *   concurrency: throws CONFLICT if someone saved the record after the
   *   client loaded it.
   */
  update: function (name, id, patch, ctx, opts) {
    const t = this.table_(name);
    const mode = this.access_(t, 'write', ctx);
    const clean = Validate.record(t.schema, patch, { mode: 'update' });
    if (mode === 'own') delete clean[t.schema.access.ownRows.field];

    return this.withLock_(() => {
      this.invalidate_(name);
      const data = this.rows_(name);
      const current = this.visible_(t, data.records, ctx, mode, true).find(r => String(r[t.key]) === String(id));
      if (!current) throw new AppError('NOT_FOUND', 'Record not found.');

      if (opts && opts.expectedUpdatedAt && t.schema.fields.updatedAt) {
        const stored = current.updatedAt instanceof Date ? current.updatedAt.toISOString() : String(current.updatedAt || '');
        if (stored !== String(opts.expectedUpdatedAt)) {
          throw new AppError('CONFLICT', 'Someone else changed this record. Reload it and try again.', { current: this.toClient_(t, current) });
        }
      }

      const changes = {};
      Object.keys(clean).forEach(f => { if (!this.same_(current[f], clean[f])) changes[f] = clean[f]; });
      if (!Object.keys(changes).length) return this.toClient_(t, current);

      this.assertUnique_(t, [Object.assign({}, current, changes)], current[t.key]);
      const now = new Date();
      Object.keys(t.schema.fields).forEach(f => { if (t.schema.fields[f].auto === 'update') changes[f] = now; });

      this.writeCells_(t, current._row, changes);
      this.invalidate_(name);
      this.afterWrite_(t);
      return this.toClient_(t, Object.assign({}, current, changes));
    });
  },

  /**
   * Applies the same validated patch to many records (bulk actions in the
   * UI) with one lock and one batched write. Max 500 ids per call.
   * @return {{updated: number, ids: string[]}}
   */
  bulkUpdate: function (name, ids, patch, ctx) {
    const t = this.table_(name);
    const mode = this.access_(t, 'write', ctx);
    const list = this.idList_(ids);
    const clean = Validate.record(t.schema, patch, { mode: 'update' });
    if (mode === 'own') delete clean[t.schema.access.ownRows.field];
    if (!Object.keys(clean).length) throw new AppError('VALIDATION', 'Nothing to update.');
    const allowed = this.allowedKeys_(t, list, ctx, mode);
    const updated = [];
    this.updateWhere(name, r => {
      if (!allowed[String(r[t.key])]) return false;
      Object.assign(r, clean);
      updated.push(String(r[t.key]));
    });
    return { updated: updated.length, ids: updated };
  },

  /** Deletes (or archives) many records with one lock. Max 500 ids per call. */
  bulkRemove: function (name, ids, ctx) {
    const t = this.table_(name);
    const mode = this.access_(t, 'delete', ctx);
    const list = this.idList_(ids);
    const allowed = this.allowedKeys_(t, list, ctx, mode);
    if (t.schema.fields.archivedAt) {
      const now = new Date();
      const done = [];
      this.updateWhere(name, r => {
        if (!allowed[String(r[t.key])] || r.archivedAt) return false;
        r.archivedAt = now;
        done.push(String(r[t.key]));
      });
      return { removed: done.length, archived: true, ids: done };
    }
    return this.withLock_(() => {
      const rows = this.rows_(name).records.filter(r => allowed[String(r[t.key])]).map(r => r._row).sort((a, b) => b - a);
      rows.forEach(row => t.sheet.deleteRow(row)); // bottom-up so earlier row numbers stay valid
      this.invalidate_(name);
      this.afterWrite_(t);
      return { removed: rows.length, archived: false };
    });
  },

  /**
   * CSV-style import: validates every row independently, rejects duplicates
   * (within the batch and against the sheet) and writes all valid rows with
   * one setValues(). Max 500 rows per call; send larger files in chunks or
   * as a background job.
   * @param {number=} offset index of rows[0] in the original file (for row numbers in errors)
   * @return {{created: number, failed: Array<{row: number, details: Object}>}}
   */
  importRows: function (name, rows, ctx, offset) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw new AppError('VALIDATION', 'Send 1–500 rows per call.');
    const t = this.table_(name);
    if (this.access_(t, 'write', ctx) !== 'all') throw new AppError('FORBIDDEN', 'Import needs full write access.');
    const base = Number(offset) || 0;
    const failed = [];
    const valid = [];
    rows.forEach((r, i) => {
      try {
        valid.push({ row: base + i + 2, rec: Validate.record(t.schema, r, { mode: 'create' }) });
      } catch (e) {
        if (e.code !== 'VALIDATION') throw e;
        failed.push({ row: base + i + 2, details: e.details || { _: e.message } });
      }
    });
    return this.withLock_(() => {
      const uniqueFields = Object.keys(t.schema.fields).filter(f => t.schema.fields[f].unique);
      const seen = {};
      uniqueFields.forEach(f => {
        seen[f] = {};
        this.rows_(name).records.forEach(r => { if (!this.isBlank_(t, r) && r[f] !== '' && r[f] !== null) seen[f][String(r[f]).toLowerCase()] = true; });
      });
      const keep = [];
      valid.forEach(v => {
        const d = {};
        uniqueFields.forEach(f => {
          const val = v.rec[f];
          if (val === '' || val === null || val === undefined) return;
          const k = String(val).toLowerCase();
          if (seen[f][k]) d[f] = 'Already exists.';
          else seen[f][k] = true;
        });
        if (Object.keys(d).length) failed.push({ row: v.row, details: d });
        else keep.push(v.rec);
      });
      const created = keep.length ? this.createMany(name, keep, ctx) : [];
      failed.sort((a, b) => a.row - b.row);
      return { created: created.length, failed: failed };
    });
  },

  idList_: function (ids) {
    if (!Array.isArray(ids) || !ids.length) throw new AppError('VALIDATION', 'Select at least one record.');
    if (ids.length > 500) throw new AppError('VALIDATION', 'At most 500 records per bulk action.');
    return ids.map(String);
  },

  /** Keys from `list` the caller may touch (row-level rules applied). */
  allowedKeys_: function (t, list, ctx, mode) {
    const wanted = {};
    list.forEach(k => { wanted[k] = true; });
    const out = {};
    this.visible_(t, this.rows_(t.name).records, ctx, mode, false).forEach(r => {
      if (wanted[String(r[t.key])]) out[String(r[t.key])] = true;
    });
    return out;
  },

  /**
   * Trusted server-side write that bypasses client validation (use for
   * readOnly fields such as approval decisions, verified payment status,
   * calendar event ids). Values are still stored as text-safe cells.
   * Never pass client input straight into this.
   */
  setFields: function (name, id, changes) {
    const t = this.table_(name);
    Object.keys(changes).forEach(f => {
      const fd = t.schema.fields[f];
      if (!fd || fd.computed || fd.type === 'id') throw new AppError('VALIDATION', 'Field "' + f + '" cannot be set.');
    });
    return this.withLock_(() => {
      this.invalidate_(name);
      const current = this.rows_(name).records.find(r => !this.isBlank_(t, r) && String(r[t.key]) === String(id));
      if (!current) throw new AppError('NOT_FOUND', 'Record not found.');
      const all = Object.assign({}, changes);
      const now = new Date();
      Object.keys(t.schema.fields).forEach(f => { if (t.schema.fields[f].auto === 'update') all[f] = now; });
      this.writeCells_(t, current._row, all);
      this.invalidate_(name);
      this.afterWrite_(t);
      return this.toClient_(t, Object.assign({}, current, all));
    });
  },

  /**
   * Deletes a record. Tables with an `archivedAt` field are soft-deleted
   * (recommended: keeps history and avoids shifting row numbers).
   */
  remove: function (name, id, ctx) {
    const t = this.table_(name);
    const mode = this.access_(t, 'delete', ctx);
    return this.withLock_(() => {
      this.invalidate_(name);
      const data = this.rows_(name);
      const current = this.visible_(t, data.records, ctx, mode, false).find(r => String(r[t.key]) === String(id));
      if (!current) throw new AppError('NOT_FOUND', 'Record not found.');
      if (t.schema.fields.archivedAt) {
        const changes = { archivedAt: new Date() };
        if (t.schema.fields.updatedAt) changes.updatedAt = changes.archivedAt;
        this.writeCells_(t, current._row, changes);
      } else {
        t.sheet.deleteRow(current._row);
      }
      this.invalidate_(name);
      this.afterWrite_(t);
      return { id: current[t.key], archived: !!t.schema.fields.archivedAt };
    });
  },

  /**
   * Trusted server-side batch update. `mutate(record)` edits the record in
   * place; return false to skip it. Writes one block per contiguous run of
   * changed columns, restoring formulas and re-protecting text values.
   * @return {number} count of changed records
   */
  updateWhere: function (name, mutate) {
    return this.withLock_(() => {
      this.invalidate_(name);
      const data = this.rows_(name);
      const t = data.t;
      const writable = Object.keys(t.schema.fields).filter(f => {
        const fd = t.schema.fields[f];
        return !fd.computed && fd.type !== 'id';
      });
      const now = new Date();
      const changed = [];

      data.records.forEach(r => {
        if (this.isBlank_(t, r)) return;
        const copy = Object.assign({}, r);
        if (mutate(copy) === false) return;
        const changes = {};
        writable.forEach(f => { if (!this.same_(r[f], copy[f])) changes[f] = copy[f]; });
        if (!Object.keys(changes).length) return;
        Object.keys(t.schema.fields).forEach(f => { if (t.schema.fields[f].auto === 'update') changes[f] = now; });
        changed.push({ row: r._row, changes: changes });
      });
      if (!changed.length) return 0;

      const minRow = changed.reduce((m, c) => Math.min(m, c.row), Infinity);
      const maxRow = changed.reduce((m, c) => Math.max(m, c.row), 0);
      const colSet = {};
      changed.forEach(c => Object.keys(c.changes).forEach(f => { colSet[t.col[f]] = true; }));
      const cols = Object.keys(colSet).map(Number).sort((a, b) => a - b);

      this.runs_(cols).forEach(run => {
        const range = t.sheet.getRange(minRow, run[0] + 1, maxRow - minRow + 1, run.length);
        const values = range.getValues();
        const formulas = range.getFormulas();
        for (let r = 0; r < values.length; r++) {
          for (let c = 0; c < run.length; c++) {
            values[r][c] = formulas[r][c] ? formulas[r][c] : sanitizeCellValue_(values[r][c]);
          }
        }
        changed.forEach(ch => {
          run.forEach((colIndex, c) => {
            const f = t.headers[colIndex];
            if (Object.prototype.hasOwnProperty.call(ch.changes, f)) {
              values[ch.row - minRow][c] = this.toCell_(t.schema.fields[f], ch.changes[f]);
            }
          });
        });
        range.setValues(values);
      });
      this.invalidate_(name);
      this.afterWrite_(t);
      return changed.length;
    });
  },

  /**
   * Runs fn while holding the script lock; flushes before releasing.
   * Throws BUSY instead of waiting forever.
   */
  withLock_: function (fn) {
    // Re-entrant: a nested call (e.g. Db.create inside a booking critical
    // section) must not release the outer lock. Inside withLock_, never call
    // LockService directly — its releaseLock() would end the outer section.
    if (this.lockDepth_ > 0) {
      this.lockDepth_++;
      try { return fn(); } finally { this.lockDepth_--; }
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(DB_LOCK_TIMEOUT_MS)) {
      throw new AppError('BUSY', 'The database is busy. Please try again in a moment.');
    }
    this.lockDepth_ = 1;
    this.cache_ = {}; // reads inside a critical section must see data written before the lock was granted
    try {
      const result = fn();
      SpreadsheetApp.flush();
      return result;
    } finally {
      this.lockDepth_ = 0;
      lock.releaseLock();
    }
  },
  lockDepth_: 0,

  /**
   * Next value of a named counter, e.g. invoice numbers ("INV-000123").
   * Call it INSIDE Db.withLock_ so two executions never get the same number.
   */
  nextNumber_: function (key, prefix, width) {
    const props = PropertiesService.getScriptProperties();
    const next = (parseInt(props.getProperty('SEQ_' + key) || '0', 10) || 0) + 1;
    props.setProperty('SEQ_' + key, String(next));
    return (prefix || '') + String(next).padStart(width || 6, '0');
  },

  // ------------------------------------------------------------ internals

  table_: function (name) {
    if (!Object.prototype.hasOwnProperty.call(SCHEMAS, name)) {
      throw new AppError('NOT_FOUND', 'Unknown table "' + name + '".');
    }
    let t = this.read_(name);
    // The code is newer than the spreadsheet (a sheet or a column it needs is not there, e.g. right after an
    // update): add what is missing once in this execution (WebApp.gs autoSetupRepair_), then look again.
    if (t.problem && typeof autoSetupRepair_ === 'function' && autoSetupRepair_(t.problem)) t = this.read_(name);
    if (t.problem) throw new AppError('CONFIG', t.problem);
    return t;
  },

  /** The table's sheet and header map, or { problem } when the sheet or one of its columns is not there. */
  read_: function (name) {
    const schema = SCHEMAS[name];
    const sheetName = schema.sheet || name;
    const sheet = getSpreadsheet_().getSheetByName(sheetName);
    if (!sheet) return { problem: 'Sheet "' + sheetName + '" not found. Run setupDatabase() first.' };
    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const col = {};
    headers.forEach((h, i) => {
      if (!h) return;
      if (col[h] !== undefined) throw new AppError('CONFIG', 'Duplicate header "' + h + '" in sheet "' + sheetName + '".');
      col[h] = i;
    });
    const missing = Object.keys(schema.fields).filter(f => col[f] === undefined);
    if (missing.length) return { problem: 'Column "' + missing[0] + '" is missing in sheet "' + sheetName + '". Run setupDatabase().' };
    return { name: name, schema: schema, sheet: sheet, headers: headers, col: col, key: schema.key || 'id' };
  },

  /**
   * Brings the spreadsheet up to SCHEMAS by adding only what is missing: a sheet (with its header row), and the
   * columns a sheet lacks (at the end of its header row). It never removes, renames, reorders or rewrites a column
   * and never touches a data row, so it is safe on sheets full of data. A column it adds gets the format and the
   * validation of its field type (text ids and phones, dates, money, enum lists, checkboxes), as setupDatabase_
   * gives them; columns already there keep theirs. A sheet with rows but no header row is left alone (reported).
   * Used by the automatic setup (WebApp.gs autoSetup_). @return {string[]} what it changed.
   */
  ensureSchema_: function () {
    const ss = getSpreadsheet_();
    const changes = [];
    Object.keys(SCHEMAS).forEach(name => {
      const schema = SCHEMAS[name];
      const sheetName = schema.sheet || name;
      const fields = Object.keys(schema.fields);
      let sheet = ss.getSheetByName(sheetName);
      const created = !sheet;
      if (created) sheet = ss.insertSheet(sheetName);
      const lastCol = sheet.getLastColumn();
      const headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
      if (!headers.some(Boolean) && sheet.getLastRow() > 1) {
        changes.push(sheetName + ': has rows but no header row, left alone');
        return;
      }
      const missing = fields.filter(f => headers.indexOf(f) === -1);
      if (!missing.length) return;
      const start = headers.some(Boolean) ? headers.length + 1 : 1;
      sheet.getRange(1, start, 1, missing.length).setValues([missing]).setFontWeight('bold');
      sheet.setFrozenRows(1);
      missing.forEach((f, i) => this.formatColumn_(sheet, start + i, f, schema.fields[f]));
      changes.push(created ? 'created sheet ' + sheetName : sheetName + ': added ' + missing.join(', '));
    });
    if (typeof LOG_HEADERS !== 'undefined') ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
    // Jobs.gs and Webhook.gs are optional modules: their sheets only when they are in the project.
    if (typeof JOBS_HEADERS !== 'undefined') ensureSheet_(APP.JOBS_SHEET, JOBS_HEADERS);
    if (typeof INBOX_HEADERS !== 'undefined') ensureSheet_(APP.INBOX_SHEET, INBOX_HEADERS);
    this.cache_ = {};
    return changes;
  },

  /** The kit's format and validation for a column of a field type (as in setupDatabase_), on its data rows. */
  formatColumn_: function (sheet, col, name, field) {
    const range = sheet.getRange(2, col, Math.max(sheet.getMaxRows() - 1, 1), 1);
    if (field.type === 'id' || field.type === 'phone' || (field.type === 'string' && /sku|invoice|reference|Id$/i.test(name))) {
      range.setNumberFormat('@'); // kept as text: no scientific notation, no lost leading zeros
    } else if (field.type === 'date') {
      range.setNumberFormat('yyyy-mm-dd');
    } else if (field.type === 'datetime') {
      range.setNumberFormat('yyyy-mm-dd hh:mm');
    } else if (field.type === 'money') {
      range.setNumberFormat('#,##0.00');
    }
    if (field.type === 'enum' && field.values) {
      range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(field.values, true).setAllowInvalid(false).build());
    } else if (field.type === 'boolean') {
      range.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    }
  },

  rows_: function (name) {
    if (this.cache_[name]) return this.cache_[name];
    const t = this.table_(name);
    const lastRow = t.sheet.getLastRow();
    const values = lastRow > 1 ? t.sheet.getRange(2, 1, lastRow - 1, t.headers.length).getValues() : [];
    const fields = Object.keys(t.schema.fields);
    const records = values.map((row, i) => {
      const rec = { _row: i + 2 };
      fields.forEach(f => { rec[f] = row[t.col[f]]; });
      return rec;
    });
    this.cache_[name] = { t: t, records: records };
    return this.cache_[name];
  },

  invalidate_: function (name) {
    delete this.cache_[name];
  },

  /** Optional schema hook, e.g. Users → Auth.invalidate(). */
  afterWrite_: function (t) {
    if (typeof t.schema.afterWrite === 'function') t.schema.afterWrite();
  },

  /**
   * Returns 'all' (full access), 'own' (row-level: only rows whose
   * access.ownRows.field equals the user's email) or throws FORBIDDEN.
   * No ctx = trusted server-side call = 'all'.
   */
  access_: function (t, op, ctx) {
    if (!ctx) return 'all';
    const access = t.schema.access || {};
    const needed = access[op] || 'admin';
    if (Auth.atLeast(ctx.role, needed)) return 'all';
    const own = access.ownRows;
    if (own && (own.ops || ['read']).indexOf(op) !== -1 && ctx.email && Auth.atLeast(ctx.role, own.role)) return 'own';
    throw new AppError('FORBIDDEN', 'You do not have permission to ' + op + ' ' + t.name + '.');
  },

  visible_: function (t, records, ctx, mode, includeArchived) {
    return records.filter(r => {
      if (this.isBlank_(t, r)) return false;
      if (!includeArchived && t.schema.fields.archivedAt && r.archivedAt) return false;
      if (mode === 'own') {
        return String(r[t.schema.access.ownRows.field] || '').toLowerCase() === String(ctx.email).toLowerCase();
      }
      return true;
    });
  },

  isBlank_: function (t, r) {
    return Object.keys(t.schema.fields).every(f => r[f] === '' || r[f] === null || r[f] === undefined);
  },

  toClient_: function (t, r) {
    const out = {};
    Object.keys(t.schema.fields).forEach(f => {
      const field = t.schema.fields[f];
      if (field.hidden) return;
      let v = r[f] === undefined ? null : r[f];
      // A date-only field goes out as its calendar day in the project time zone ("2026-11-17"). As an instant it
      // read "2026-11-16T18:30:00.000Z" in India: pages showed that as is, or cut it to the day before.
      if (field.type === 'date' && v instanceof Date && !isNaN(v.getTime())) v = formatDate_(v, 'yyyy-MM-dd');
      out[f] = v;
    });
    return toClientSafe_(out);
  },

  toCell_: function (field, v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string' && !(field && field.allowFormula)) return sanitizeCellValue_(v);
    return v;
  },

  writeCells_: function (t, row, changes) {
    const cols = Object.keys(changes).map(f => t.col[f]).sort((a, b) => a - b);
    this.runs_(cols).forEach(run => {
      const values = run.map(c => this.toCell_(t.schema.fields[t.headers[c]], changes[t.headers[c]]));
      t.sheet.getRange(row, run[0] + 1, 1, run.length).setValues([values]);
    });
  },

  /** Groups sorted column indexes into contiguous runs: [1,2,5] → [[1,2],[5]]. */
  runs_: function (cols) {
    const runs = [];
    cols.forEach(c => {
      const last = runs[runs.length - 1];
      if (last && c === last[last.length - 1] + 1) last.push(c);
      else runs.push([c]);
    });
    return runs;
  },

  assertUnique_: function (t, candidates, ignoreKey) {
    const uniqueFields = Object.keys(t.schema.fields).filter(f => t.schema.fields[f].unique);
    if (!uniqueFields.length) return;
    const existing = this.rows_(t.name).records.filter(r => !this.isBlank_(t, r) && String(r[t.key]) !== String(ignoreKey));
    const errors = {};
    uniqueFields.forEach(f => {
      const seen = {};
      existing.forEach(r => { if (r[f] !== '' && r[f] !== null) seen[String(r[f]).toLowerCase()] = true; });
      candidates.forEach(c => {
        const v = c[f];
        if (v === '' || v === null || v === undefined) return;
        const k = String(v).toLowerCase();
        if (seen[k]) errors[f] = 'Already exists.';
        seen[k] = true;
      });
    });
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Duplicate value.', errors);
  },

  same_: function (a, b) {
    if (a instanceof Date || b instanceof Date) {
      const ta = a instanceof Date ? a.getTime() : (a === '' || a === null ? null : new Date(a).getTime());
      const tb = b instanceof Date ? b.getTime() : (b === '' || b === null ? null : new Date(b).getTime());
      return ta === tb;
    }
    const na = a === null || a === undefined ? '' : a;
    const nb = b === null || b === undefined ? '' : b;
    return String(na) === String(nb);
  },

  searchText_: function (v) {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return formatDate_(v, 'yyyy-MM-dd');
    return String(v).toLowerCase();
  },

  /** Filter conditions: value, [values], or { eq, ne, gt, gte, lt, lte, contains }. */
  matches_: function (value, cond, field) {
    const isDate = field.type === 'date' || field.type === 'datetime';
    const norm = v => {
      if (v === null || v === undefined || v === '') return null;
      if (isDate) {
        const d = v instanceof Date ? v : (parseDateInput_(String(v)) || new Date(v));
        return isNaN(d.getTime()) ? null : d.getTime();
      }
      if (typeof v === 'number' || field.type === 'number' || field.type === 'integer' || field.type === 'money') {
        const n = Number(v);
        return isFinite(n) ? n : null;
      }
      if (typeof v === 'boolean' || field.type === 'boolean') return v === true || v === 'true';
      return String(v).toLowerCase();
    };
    const left = norm(value);
    if (Array.isArray(cond)) return cond.map(norm).indexOf(left) !== -1;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('eq' in cond && left !== norm(cond.eq)) return false;
      if ('ne' in cond && left === norm(cond.ne)) return false;
      if ('gt' in cond && !(left !== null && left > norm(cond.gt))) return false;
      if ('gte' in cond && !(left !== null && left >= norm(cond.gte))) return false;
      if ('lt' in cond && !(left !== null && left < norm(cond.lt))) return false;
      if ('lte' in cond && !(left !== null && left <= norm(cond.lte))) return false;
      if ('contains' in cond && String(left === null ? '' : left).indexOf(String(cond.contains).toLowerCase()) === -1) return false;
      return true;
    }
    return left === norm(cond);
  },

  compare_: function (a, b, dir) {
    const empty = v => v === null || v === undefined || v === '';
    if (empty(a) && empty(b)) return 0;
    if (empty(a)) return 1; // empties last in both directions
    if (empty(b)) return -1;
    let r;
    if (a instanceof Date && b instanceof Date) r = a.getTime() - b.getTime();
    else if (typeof a === 'number' && typeof b === 'number') r = a - b;
    else r = String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    return r * dir;
  }
};

/**
 * Builds CSV text. Cells that start with = + - @ are prefixed with an
 * apostrophe so spreadsheet apps opening the file do not run them as formulas.
 */
function toCsv_(headers, rows) {
  const cell = v => {
    let s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // numbers like -5 stay numeric
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [headers.map(cell).join(',')].concat(rows.map(r => headers.map(h => cell(r[h])).join(','))).join('\r\n');
}
