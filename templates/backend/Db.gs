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
 * Script Properties it writes: AUTONUMBER_<Table>_<field> — the last number given to an
 *             `autonumber` field (assignNumbers_), so a deleted row's number is not given again.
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

  /**
   * Validates and appends many records with one setValues() call.
   * @param {Object=} opts { trusted: true } — server code only (a migration): read-only fields and
   *   given autonumbers are taken from the inputs (Validate.record). Never pass client input with it.
   */
  createMany: function (name, inputs, ctx, opts) {
    if (!inputs || !inputs.length) return [];
    const t = this.table_(name);
    const mode = this.access_(t, 'write', ctx);
    const now = new Date();
    const trusted = !!(opts && opts.trusted);
    const records = inputs.map(input => {
      const clean = Validate.record(t.schema, input, { mode: 'create', trusted: trusted });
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
      this.checkRefs_(t, records);
      this.assignNumbers_(t, records); // last: a refused batch takes no numbers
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
      this.checkRefs_(t, [changes]);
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
    this.checkRefs_(t, [clean]);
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
        Object.assign(d, this.refErrors_(t, v.rec));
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
   * What a generic page needs to show and edit a table (templates/frontend/RecordsPage.html): its
   * fields with the rules Validate.gs applies — hidden fields left out, server-set ones read-only —
   * and what this person may do. Throws FORBIDDEN without read access.
   * @return {{table:string, key:string, fields:Object[], searchable:string[], scope:'all'|'own', canWrite:boolean, canDelete:boolean, archives:boolean}}
   */
  describe: function (name, ctx) {
    const t = this.table_(name);
    const scope = this.access_(t, 'read', ctx);
    const can = (op) => { try { this.access_(t, op, ctx); return true; } catch (e) { if (e && e.code === 'FORBIDDEN') return false; throw e; } };
    const fields = Object.keys(t.schema.fields).filter(f => !t.schema.fields[f].hidden).map(f => {
      const d = t.schema.fields[f], x = { name: f, type: d.type };
      if (d.required) x.required = true;
      if (d.unique) x.unique = true;
      if (d.readOnly || d.auto || d.computed || d.formula || d.type === 'id' || d.type === 'autonumber') x.readOnly = true;
      if (d.values) x.values = d.values.slice();
      if (typeof d.min === 'number') x.min = d.min;
      if (typeof d.max === 'number') x.max = d.max;
      if (d.default !== undefined && typeof d.default !== 'function') x.default = d.default;
      // Presentation only (the app maker writes them; Validate.gs ignores them): label, help line, placeholder, list column.
      ['label', 'help', 'example'].forEach(k => { if (typeof d[k] === 'string' && d[k]) x[k] = d[k]; });
      if (d.list) x.list = true;
      if (d.type === 'ref' && d.ref) x.ref = d.ref;
      return x;
    });
    return { table: name, key: t.key, title: this.titleField_(t), fields: fields, searchable: (t.schema.searchable || []).slice(), scope: scope,
      canWrite: can('write'), canDelete: can('delete'), archives: !!t.schema.fields.archivedAt };
  },

  /**
   * Records of a table as { id, label } for a picker, or to show a link by name (records.options).
   * The label is the table's title field (titleField_). p.ids: just these records (at most 200);
   * otherwise p.search filters the labels and at most p.limit (default 50, at most 200) come back, sorted.
   * Read access and row rules apply as for records.list.
   * @return {{title:string, items:Array<{id:string, label:string}>, more:boolean}}
   */
  options: function (name, p, ctx) {
    const t = this.table_(name);
    const mode = this.access_(t, 'read', ctx);
    const title = this.titleField_(t);
    const label = (r) => { const v = r[title]; return v === null || v === undefined || v === '' ? String(r[t.key]) : String(v instanceof Date ? v.toISOString() : v); };
    const rows = this.visible_(t, this.rows_(name).records, ctx, mode, false);
    const q = p || {};
    let list, more = false;
    if (Array.isArray(q.ids)) {
      const want = {};
      q.ids.slice(0, 200).forEach(id => { want[String(id)] = true; });
      list = rows.filter(r => want[String(r[t.key])]);
    } else {
      const term = String(q.search || '').trim().toLowerCase();
      const limit = Math.max(1, Math.min(200, Math.floor(Number(q.limit)) || 50));
      list = (term ? rows.filter(r => label(r).toLowerCase().indexOf(term) !== -1) : rows.slice()).sort((a, b) => label(a).localeCompare(label(b)));
      more = list.length > limit;
      list = list.slice(0, limit);
    }
    return { title: title, items: list.map(r => ({ id: String(r[t.key]), label: label(r).slice(0, 120) })), more: more };
  },

  /**
   * The field that names a record (pickers, links): schema.title, else a `name` or `title` field,
   * else the first visible string field, else the key.
   */
  titleField_: function (t) {
    const f = t.schema.fields;
    const text = Object.keys(f).filter(n => f[n].type === 'string' && !f[n].hidden);
    if (t.schema.title && f[t.schema.title] && !f[t.schema.title].hidden) return t.schema.title;
    return text.filter(n => n === 'name' || n === 'title')[0] || text[0] || t.key;
  },

  /**
   * A `ref` field holds the key of a record of another table (field.ref). It must name a record that
   * exists and isn't archived. Checked as the server: whether this person may read that table is the
   * page's business; the link itself must not dangle.
   * @return {Object} field → message, for the ref fields of `rec` that don't
   */
  refErrors_: function (t, rec) {
    const errors = {};
    Object.keys(t.schema.fields).forEach(f => {
      const d = t.schema.fields[f], v = rec[f];
      if (d.type !== 'ref' || v === undefined || v === null || v === '') return;
      if (!this.refKeys_(d.ref)[String(v)]) errors[f] = 'Choose an existing ' + d.ref + ' record.';
    });
    return errors;
  },

  /** Keys of the records of `name` a link may point at (not archived). */
  refKeys_: function (name) {
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SCHEMAS, name)) throw new AppError('CONFIG', 'A link field points at an unknown table "' + name + '".');
    const t = this.table_(name), keys = {};
    this.visible_(t, this.rows_(name).records, null, 'all', false).forEach(r => { keys[String(r[t.key])] = true; });
    return keys;
  },

  /**
   * Numbers for `autonumber` fields: prefix + the number padded to `digits` (default 4), e.g. WO-0042,
   * given under the lock. Each is one more than the highest of the numbers in the sheet (any row,
   * archived too) and the Script Property AUTONUMBER_<Table>_<field>, the last one given, so a deleted
   * row's number is not given again. A number longer than `digits` just grows (WO-10000).
   * A record that already has a number (a trusted create: a migration keeping old numbers) keeps it;
   * it must not be taken, and the next numbers continue after the highest one.
   */
  assignNumbers_: function (t, records) {
    Object.keys(t.schema.fields).filter(f => t.schema.fields[f].type === 'autonumber').forEach(f => {
      const d = t.schema.fields[f];
      const prefix = String(d.prefix || '');
      const digits = Math.max(1, Math.min(10, Math.floor(Number(d.digits)) || 4));
      const key = 'AUTONUMBER_' + t.name + '_' + f;
      const props = PropertiesService.getScriptProperties();
      let last = Math.max(0, Math.floor(Number(props.getProperty(key))) || 0);
      const text = (v) => String(v === null || v === undefined ? '' : v);
      const numberOf = (s) => (s && s.indexOf(prefix) === 0 && /^\d+$/.test(s.slice(prefix.length)) ? Number(s.slice(prefix.length)) : 0);
      const taken = {};
      this.rows_(t.name).records.forEach(r => {
        const s = text(r[f]);
        if (s) taken[s.toLowerCase()] = true;
        if (numberOf(s) > last) last = numberOf(s);
      });
      records.filter(r => text(r[f])).forEach(r => {
        const s = text(r[f]);
        if (taken[s.toLowerCase()]) throw new AppError('VALIDATION', 'Duplicate value.', { [f]: 'Already exists.' });
        taken[s.toLowerCase()] = true;
        if (numberOf(s) > last) last = numberOf(s);
      });
      records.filter(r => !text(r[f])).forEach(r => { last += 1; r[f] = prefix + String(last).padStart(digits, '0'); });
      props.setProperty(key, String(last));
    });
  },

  /** Throws VALIDATION (with field details) when a record links to a missing or archived record. */
  checkRefs_: function (t, records) {
    const errors = {};
    records.forEach(r => Object.assign(errors, this.refErrors_(t, r)));
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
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
    const schema = SCHEMAS[name];
    const sheetName = schema.sheet || name;
    const sheet = getSpreadsheet_().getSheetByName(sheetName);
    if (!sheet) throw new AppError('CONFIG', 'Sheet "' + sheetName + '" not found. Run setupDatabase() first.');
    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const col = {};
    headers.forEach((h, i) => {
      if (!h) return;
      if (col[h] !== undefined) throw new AppError('CONFIG', 'Duplicate header "' + h + '" in sheet "' + sheetName + '".');
      col[h] = i;
    });
    Object.keys(schema.fields).forEach(f => {
      if (col[f] === undefined) throw new AppError('CONFIG', 'Column "' + f + '" is missing in sheet "' + sheetName + '". Run setupDatabase().');
    });
    return { name: name, schema: schema, sheet: sheet, headers: headers, col: col, key: schema.key || 'id' };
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
      if (!t.schema.fields[f].hidden) out[f] = r[f] === undefined ? null : r[f];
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
