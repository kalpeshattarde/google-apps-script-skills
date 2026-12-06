/**
 * SampleRows.gs — sample rows for empty tables, so a new app has something to show and to try.
 *
 * Which tables, and how many rows each: SAMPLE_ROWS below ({ WorkOrders: 5 }); create-app fills it
 * from the app maker's "sample rows" option. The values come from each field's rules in SCHEMAS at
 * run time — choices in turn, numbers within min and max, text within its length, a field's example
 * (or default) where it has a format, links to existing records of the linked table — and are written
 * through Db like any other row, so they pass the same validation. Placeholder data only: example.com
 * emails and +91 00000 phone numbers. Photos stay empty (no picture exists to point at); a table with a
 * required photo gets no sample rows.
 *
 * Run addSampleRows() once from the Apps Script editor, as an admin, after setupDatabase(). It fills
 * only tables that have no rows yet (archived ones count), so a second run adds nothing and real data
 * never gets mixed with samples. Delete this file when you no longer need it.
 *
 * Needs: core backend (Auth, Db, Log).
 */

/** Table → number of sample rows (1–20). */
const SAMPLE_ROWS = {};

/**
 * Adds sample rows to the tables in SAMPLE_ROWS that are still empty. Admin only: it writes data, and
 * any public function can be called from a page with google.script.run.
 * @return {{added: Object<string, number>, skipped: Object<string, string>}} what it did, per table
 */
function addSampleRows() {
  const ctx = Auth.context();
  Auth.require(ctx, 'admin');
  const out = { added: {}, skipped: {} };
  sampleRowsOrder_(SAMPLE_ROWS).forEach(name => {
    try {
      const why = sampleRowsSkip_(name, SAMPLE_ROWS[name]);
      if (why) { out.skipped[name] = why; return; }
      const made = sampleRowsFor_(name, SAMPLE_ROWS[name], ctx);
      if (made.error) { out.skipped[name] = made.error; return; }
      Db.createMany(name, made.rows, ctx);
      out.added[name] = made.rows.length;
      if (made.note) out.skipped[name] = made.note;
    } catch (e) {
      out.skipped[name] = e.message + (e.details ? ' ' + JSON.stringify(e.details) : '');
    }
  });
  Log.info('setup', 'addSampleRows finished', out);
  Log.flush();
  return out;
}

/** Why a table gets no sample rows, or '' when it can. */
function sampleRowsSkip_(name, count) {
  if (!Object.prototype.hasOwnProperty.call(SCHEMAS, name)) return 'there is no such table in SCHEMAS';
  if (SCHEMAS[name].internal) return 'it is an internal table';
  if (!(Number(count) >= 1 && Number(count) <= 20 && Number(count) % 1 === 0)) return 'the count is a whole number from 1 to 20';
  if (Db.rows_(name).records.length) return 'it has rows already';
  return '';
}

/** Tables in an order where the ones a link points at come first (a cycle keeps the given order). */
function sampleRowsOrder_(counts) {
  const names = Object.keys(counts || {});
  const targets = (n) => {
    const s = Object.prototype.hasOwnProperty.call(SCHEMAS, n) ? SCHEMAS[n] : null;
    if (!s) return [];
    return Object.keys(s.fields).map(f => s.fields[f]).filter(f => f.type === 'ref' && f.ref !== n && names.indexOf(f.ref) !== -1).map(f => f.ref);
  };
  const done = [];
  let left = names.slice();
  while (left.length) {
    const ready = left.filter(n => targets(n).every(t => done.indexOf(t) !== -1));
    const next = ready.length ? ready : [left[0]];
    next.forEach(n => done.push(n));
    left = left.filter(n => next.indexOf(n) === -1);
  }
  return done;
}

/**
 * The rows for one table, from its fields' rules. A unique field that runs out of distinct values
 * (choices, an example) stops the rows there if it is required, else is left out of the later rows.
 * @return {{rows: Object[], note?: string, error?: string}}
 */
function sampleRowsFor_(name, count, ctx) {
  const schema = SCHEMAS[name];
  const fields = Object.keys(schema.fields).filter(f => {
    const d = schema.fields[f];
    return f !== schema.key && d.type !== 'id' && d.type !== 'autonumber' && d.type !== 'json' && !d.auto && !d.computed && !d.readOnly && !d.hidden;
  });
  const keys = {}; // linked table → keys of its records (this table's own are none yet)
  fields.forEach(f => {
    const d = schema.fields[f];
    if (d.type !== 'ref' || keys[d.ref]) return;
    keys[d.ref] = d.ref === name ? [] : Db.options(d.ref, { limit: 200 }, ctx).items.map(it => it.id);
  });
  const missing = fields.filter(f => schema.fields[f].type === 'ref' && schema.fields[f].required && !keys[schema.fields[f].ref].length)[0];
  if (missing) return { rows: [], error: 'add a ' + schema.fields[missing].ref + ' record first (' + missing + ' links to one)' };
  const photo = fields.filter(f => schema.fields[f].type === 'image' && schema.fields[f].required)[0];
  if (photo) return { rows: [], error: photo + ' needs a real picture, which sample rows can\'t make: add these rows by hand' };
  const used = {};
  const rows = [];
  const titleField = Db.titleField_({ schema: schema, key: schema.key }); // the field that names a record
  const noun = sampleNoun_(name);
  for (let i = 1; i <= Number(count); i++) {
    const row = {};
    for (let j = 0; j < fields.length; j++) {
      const f = fields[j], d = schema.fields[f];
      const v = f === titleField && d.type === 'string' && !d.pattern ? sampleText_(d, noun + ' ' + i, i) : sampleValue_(f, d, i, keys[d.ref] || []);
      if (v === undefined) continue;
      if (d.unique) {
        const seen = used[f] || (used[f] = {});
        if (seen[String(v)]) {
          if (d.required) return { rows: rows, note: 'only ' + rows.length + ' of ' + count + ' rows: ' + f + ' must be unique and has no more sample values' };
          continue;
        }
        seen[String(v)] = true;
      }
      row[f] = v;
    }
    rows.push(row);
  }
  return { rows: rows };
}

/** Text within the field's min and max length, keeping the row number at the end (so unique stays unique). */
function sampleText_(d, s, i) {
  const tail = String(i);
  let v = s;
  if (d.max !== undefined && v.length > d.max) {
    v = d.max > tail.length + 1 ? (v.slice(0, d.max - tail.length - 1).trim() + ' ' + tail).trim() : tail.slice(-d.max);
  }
  if (d.min !== undefined && v.length < d.min) v = v.padEnd(d.min, 'x');
  return v;
}

/** What one record of a table is called, for sample names: WorkOrders → "Work order", Categories → "Category". */
function sampleNoun_(table) {
  const words = String(table).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  // Plain rules, not a dictionary: -ies → -y, -sses/-xes/-ches/-shes → drop "es", else drop a final "s"
  // unless it follows a, i, u or s (status, analysis, campus, address keep theirs).
  const one = /ies$/.test(words) ? words.slice(0, -3) + 'y' : /(ss|x|ch|sh)es$/.test(words) ? words.slice(0, -2) : /[^aius]s$/.test(words) ? words.slice(0, -1) : words;
  return one.charAt(0).toUpperCase() + one.slice(1);
}

/** A value within the field's rules for row i (1-based); undefined to leave the field out. */
function sampleValue_(name, d, i, refKeys) {
  const label = String(d.label || name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase());
  const nice = label.charAt(0).toUpperCase() + label.slice(1);
  const fit = (s) => sampleText_(d, s, i);
  const num = (step) => {
    const v = (d.min !== undefined ? Number(d.min) : 0) + i * step;
    return d.max !== undefined && v > d.max ? Number(d.max) : Math.round(v * 100) / 100;
  };
  const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  if (d.pattern) return d.example !== undefined ? d.example : d.default; // no known value for a format otherwise
  switch (d.type) {
    case 'string': return fit(nice + ' ' + i);
    case 'text': return fit('Sample ' + label + ' for row ' + i + '.');
    case 'email': return 'sample' + i + '@example.com';
    case 'phone': return '+91 00000 ' + (10000 + i);
    case 'url': return 'https://example.com/sample-' + i;
    case 'number': return num(1.5);
    case 'integer': return Math.floor(num(1));
    case 'money': return num(12.5);
    case 'boolean': return i % 2 === 1;
    case 'date': return day(i);
    case 'datetime': return day(i) + 'T10:30';
    case 'enum': return d.values && d.values.length ? d.values[(i - 1) % d.values.length] : undefined;
    case 'ref': return refKeys.length ? refKeys[(i - 1) % refKeys.length] : undefined;
    // No made-up pictures: a reference to a picture that doesn't exist makes the page ask the server for it
    // on every card and show a broken image. A photo is left empty (a required one skips the table, above).
    case 'image': return undefined;
    default: return undefined;
  }
}
