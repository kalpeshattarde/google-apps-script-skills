// Sheet intake: an uploaded spreadsheet → a column dictionary the person edits → an app and, for real
// data, a migration that keeps every old row. Used by tools/sheet-intake.mjs; skills gas-sheet-to-app
// and gas-data-migration; recipe 39.
//
// The column dictionary (FORMAT) holds, per source column: how it is used (field, note or archive),
// the app field (the app maker's own-table field), what it means, whether it holds personal data, how
// its old values convert, and a profile (fill rate, distinct values, masked examples, outliers).
// Values are parsed by templates/data/LegacyMigration.gs itself, run here on the fakes, so the
// profile, the local dry run and the migration in Apps Script agree.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadGs } from '../../tests/lib/load-gs.mjs';
import { readXlsx } from './xlsx-read.mjs';
import { normalizeTables, ownTableCode, CORE } from './create-app.mjs';
import { BLUEPRINTS } from './blueprints.mjs';
import * as G from './kit-graph.mjs';

export const FORMAT = 'gas-sheet-dictionary/1';
export const TREAT_AS = ['undecided', 'production', 'dummy'];
export const USES = ['field', 'note', 'archive'];
export const PII = ['none', 'contact', 'personal', 'identity', 'financial', 'health'];
const STEPS = ['collapse', 'upper', 'lower', 'title', 'digits'];
const AUTO_FIELDS = ['id', 'createdAt', 'updatedAt', 'archivedAt'];
const MAX_FILE = 50 * 1024 * 1024;
const fail = (msg) => { throw new Error(msg); };

// ------------------------------------------------------------ the engine (LegacyMigration.gs on the fakes)
let engine = null;
/** LegacyMigration from the kit's .gs file, for parsing values the way Apps Script will. */
function LM() {
  if (!engine) engine = loadGs(['templates/backend/Config.gs', 'templates/backend/Utils.gs', 'templates/data/LegacyMigration.gs']).run('LegacyMigration');
  return engine;
}
const parts = (s, fmt) => LM().dateParts_(s, fmt);
const numberOf = (s, dec) => LM().number_(s, dec);
const boolOf = (s) => LM().boolean_(s);
export const headerLabels = (cells) => Array.from(LM().headerLabels_(cells));
const columnLetter = (n) => LM().columnLetter_(n);
function dateFormatError(fmt) { try { LM().dateRegex_(fmt); return ''; } catch (e) { return e.message; } }

// ------------------------------------------------------------ reading files
/** Rows of cells from CSV, TSV or semicolon CSV text (quotes, doubled quotes, line breaks in cells). */
export function parseDelimited(text) {
  const src = String(text).replace(/^\uFEFF/, '');
  let sep = ',';
  const first = src.split(/\r?\n/).find(l => l.trim() !== '') || '';
  const outside = first.replace(/"[^"]*"/g, '');
  if (outside.includes('\t')) sep = '\t';
  else if ((outside.match(/;/g) || []).length > (outside.match(/,/g) || []).length) sep = ';';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/**
 * The sheets of a file: .xlsx (every sheet), .csv / .tsv / .txt (one sheet named after the file).
 * @return {Array<{sheet: string, hidden: boolean, rows: string[][]}>}
 */
export function readSource(file) {
  const ext = path.extname(file).toLowerCase();
  if (!fs.existsSync(file)) fail('No file ' + path.resolve(file));
  if (fs.statSync(file).size > MAX_FILE) fail('The file is over 50 MB: export the sheets you need as CSV.');
  if (ext === '.xls' || ext === '.ods' || ext === '.numbers') fail(ext + ' files: save as .xlsx or CSV first (in Google Sheets: File → Download → Microsoft Excel or CSV).');
  let sheets;
  if (ext === '.xlsx' || ext === '.xlsm') sheets = readXlsx(fs.readFileSync(file)).map(s => ({ sheet: s.name, hidden: s.hidden, rows: s.rows }));
  else if (['.csv', '.tsv', '.txt'].includes(ext)) sheets = [{ sheet: path.basename(file, path.extname(file)), hidden: false, rows: parseDelimited(fs.readFileSync(file, 'utf8')) }];
  else fail('Read .xlsx, .csv, .tsv or .txt files (got ' + (ext || 'no extension') + ').');
  return sheets.map(s => {
    const width = Math.max(0, ...s.rows.map(r => { let w = r.length; while (w && String(r[w - 1]).trim() === '') w--; return w; }));
    const rows = s.rows.map(r => Array.from({ length: width }, (_, i) => (r[i] === undefined || r[i] === null ? '' : String(r[i]))));
    while (rows.length && rows[rows.length - 1].every(c => c.trim() === '')) rows.pop();
    return { sheet: s.sheet, hidden: s.hidden, rows };
  });
}

/** Warning text when `file` sits in a git work tree and is not ignored (it may hold real people's data). */
export function gitExposure(file) {
  const dir = path.dirname(path.resolve(file));
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' });
  if (top.status !== 0) return '';
  const ignored = spawnSync('git', ['check-ignore', '-q', path.resolve(file)], { cwd: dir });
  if (ignored.status === 0) return '';
  return path.basename(file) + ' is inside the git repository ' + top.stdout.trim() + ' and not ignored. Move it out (or add it to .gitignore) before any commit: it may hold real people\'s data.';
}

// ------------------------------------------------------------ profiling
const DATE_CANDIDATES = ['yyyy-MM-dd', 'yyyy-MM-dd HH:mm', 'yyyy-MM-dd HH:mm:ss', "yyyy-MM-dd'T'HH:mm", "yyyy-MM-dd'T'HH:mm:ss",
  'dd/MM/yyyy', 'MM/dd/yyyy', 'dd-MM-yyyy', 'MM-dd-yyyy', 'dd.MM.yyyy', 'dd/MM/yy', 'MM/dd/yy', 'd MMM yyyy', 'd-MMM-yyyy', 'd-MMM-yy', 'MMM d, yyyy', 'MMM d yyyy',
  'dd/MM/yyyy HH:mm', 'MM/dd/yyyy HH:mm', 'dd/MM/yyyy HH:mm:ss', 'MM/dd/yyyy HH:mm:ss', 'dd/MM/yyyy hh:mm a', 'MM/dd/yyyy hh:mm a', 'dd-MM-yyyy HH:mm'];
const DAY_FIRST = /^dd[/.-]MM/, MONTH_FIRST = /^MM[/.-]dd/;
const MONEY_HINT = /amount|price|fee|cost|total|salary|balance|paid amount|due|rate|charge|dues|payment|mrp|bill/i;
const PHONE_HINT = /phone|mobile|whats ?app|tel\b|telephone|cell|contact no/i;
const CURRENCY = /^\(?[-+]?(\u20b9|\$|\u20ac|\u00a3|\u00a5|rs\.?|inr|usd|eur|gbp)|(\u20b9|\$|\u20ac|\u00a3|\u00a5|inr|usd)\)?$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** "Member No", "ID", "S.No", "Ref", "CustomerID", "ItemCode" — not "Casino". */
const keyLike = (label) => /(?:^|[\s_.-])(id|no|num|number|code|ref|key)\.?$/i.test(label) || /[a-z](ID|Id|No|Code)$/.test(label);
const NOT_PEOPLE = /product|item|company|business|plan|course|event|file|batch|category|package|service|branch|scheme|project|team|dept|department|vendor|supplier|brand|model|sheet|tab|account name|bank name/i;
const HINTS = [
  ['identity', /aadh?aar|\bpan\b|passport|\bssn\b|social security|national id|voter|licen[cs]e no|tax id|\bgstin?\b|\buid\b/i],
  ['financial', /bank|account no|a\/c|ifsc|iban|swift|card no|credit card|debit card|\bupi\b|salary|income/i],
  ['health', /health|medical|diagnos|disease|blood|allerg|medicine|prescription|injur|illness|condition/i],
  ['personal', /\bdob\b|birth|\bage\b|gender|\bsex\b|address|street|pin ?code|zip|postal|marital|religion|caste|nationality/i]
];

/** Masks a value from a column with personal data: "a***@gmail.com", "+** ***** ***10", "A*** R***". */
export function mask(value, pii, type) {
  const s = String(value);
  if (!s) return '';
  if (type === 'email' && s.includes('@')) return s[0] + '***@' + s.split('@').pop();
  if (type === 'phone' || pii === 'identity' || pii === 'financial') { const d = s.replace(/\D/g, ''); return '*'.repeat(Math.max(2, Math.min(10, d.length - 2))) + d.slice(-2); }
  if (pii === 'health') return '***';
  return s.split(/\s+/).map(w => (w ? w[0] + '***' : w)).join(' ');
}

/**
 * An example value as the dictionary may hold it. Shown as it is only for categories, numbers, dates,
 * yes/no and the old key of a column without personal data; free text can hold personal details even
 * under a harmless header ("Remarks"), so other text is masked, and long text becomes its length.
 */
function exampleOf(v, pii, type, isKey) {
  if (/\*|^\(\d+ characters\)$/.test(v)) return v; // already masked
  if (type === 'text' || v.length > 120) return '(' + v.length + ' characters)';
  const safe = pii === 'none' && (isKey || ['enum', 'boolean', 'integer', 'number', 'money', 'date', 'datetime'].includes(type));
  if (!safe) return mask(v, pii === 'none' ? 'personal' : pii, type);
  return v.length > 40 ? v.slice(0, 39) + '…' : v;
}

function piiOf(label, type) {
  if (type === 'email' || type === 'phone') return 'contact';
  for (const [kind, re] of HINTS) if (re.test(label)) return kind;
  if (/name/i.test(label) && !NOT_PEOPLE.test(label)) return 'personal';
  return 'none';
}

function camel(title) {
  const s = String(title).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const words = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return '';
  let out = words.map((w, k) => { w = w.toLowerCase(); return k ? w[0].toUpperCase() + w.slice(1) : w; }).join('');
  if (/^[0-9]/.test(out)) out = 'f' + out;
  return out.slice(0, 40);
}
const fieldLabel = (name) => { const s = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase(); return s[0].toUpperCase() + s.slice(1); };

/** Field type, choices, date formats and outliers of one column, from all its values (majority, not all-or-nothing). */
function classify(label, values, rowCount) {
  const n = values.length;
  if (!n) return { type: 'string', outliers: [], notes: ['The column is empty.'] };
  // Old sheets have stray values: a type needs 95% of the values (small columns: all but one in five);
  // the rest are listed as outliers for the person to look at.
  const need = n < 20 ? Math.max(1, n - Math.floor(n / 5)) : Math.ceil(n * 0.95);
  const pass = (test) => { const bad = []; let good = 0; values.forEach(x => (test(x.v) ? good++ : bad.push(x.row))); return { good, bad }; };
  const out = (type, extra, bad) => Object.assign({ type, outliers: bad || [], notes: [] }, extra || {});
  const hint = (re) => re.test(label);

  let r = pass(v => EMAIL.test(v));
  if (r.good >= need) return out('email', null, r.bad);
  r = pass(v => /^https?:\/\/\S+$/i.test(v));
  if (r.good >= need) return out('url', null, r.bad);

  // Dates: the fewest formats (at most 3) that read the values; day-first and month-first never together.
  const matches = values.map(x => DATE_CANDIDATES.filter(f => parts(x.v, f)));
  if (matches.filter(m => m.length).length >= need) {
    const chosen = [], left = new Set(values.map((_, i) => i).filter(i => matches[i].length));
    const notes = [];
    while (left.size && chosen.length < 3) {
      const score = DATE_CANDIDATES.filter(f => !chosen.includes(f)).map(f => [f, [...left].filter(i => matches[i].includes(f)).length]);
      score.sort((a, b) => b[1] - a[1] || DATE_CANDIDATES.indexOf(a[0]) - DATE_CANDIDATES.indexOf(b[0]));
      const [best, count] = score[0];
      if (!count) break;
      const clash = chosen.some(f => (DAY_FIRST.test(f) && MONTH_FIRST.test(best)) || (MONTH_FIRST.test(f) && DAY_FIRST.test(best)));
      if (clash) { notes.push('Some dates only read day-first and others only month-first: they can\'t both be right — check the column.'); break; }
      chosen.push(best);
      [...left].forEach(i => { if (matches[i].includes(best)) left.delete(i); });
    }
    const covered = values.filter((x, i) => chosen.some(f => matches[i].includes(f)));
    if (covered.length >= need) {
      const day = chosen.find(f => DAY_FIRST.test(f)), month = chosen.find(f => MONTH_FIRST.test(f));
      const order = day || month;
      if (order && values.every((x, i) => !chosen.some(f => matches[i].includes(f)) || matches[i].includes(order.replace(/^(dd|MM)([/.-])(MM|dd)/, (_, a, s, b) => b + s + a)))) {
        notes.push('Every date reads both day-first and month-first: assumed ' + order.slice(0, 5) + ' — check.');
      }
      const time = chosen.some(f => /[Hh]/.test(f)) && values.some(x => /\d:\d/.test(x.v));
      const bad = values.filter((x, i) => !chosen.some(f => matches[i].includes(f))).map(x => x.row);
      return out(time ? 'datetime' : 'date', { dates: chosen, notes }, bad);
    }
  }

  const words = values.filter(x => /[a-z\u2713\u2714]/i.test(x.v));
  r = pass(v => boolOf(v) !== null);
  if (r.good >= need && (words.length || hint(/\?|paid|active|done|is |has |verified|enabled|yes\/no/i)) && new Set(values.map(x => x.v.toLowerCase())).size <= 4) return out('boolean', null, r.bad);

  const leadingZero = values.some(x => /^-?0\d/.test(x.v));
  const decimal = pass(v => !isNaN(numberOf(v, ','))).good > pass(v => !isNaN(numberOf(v, '.'))).good ? ',' : '.';
  const nums = pass(v => !isNaN(numberOf(v, decimal)));
  const money = values.some(x => CURRENCY.test(x.v.trim())) || hint(MONEY_HINT);
  if (money && nums.good >= need && !leadingZero) return out('money', decimal === ',' ? { decimal } : null, nums.bad);
  r = pass(v => /^\+?[\d\s().-]{7,20}$/.test(v) && v.replace(/\D/g, '').length >= 7);
  if (r.good >= need && (hint(PHONE_HINT) || values.every(x => x.v.startsWith('+')))) return out('phone', null, r.bad);
  if (!leadingZero) {
    r = pass(v => /^-?\d{1,15}$/.test(v));
    if (r.good >= need) return out('integer', null, r.bad);
    if (nums.good >= need) return out('number', decimal === ',' ? { decimal } : null, nums.bad);
  }
  const counts = {};
  values.forEach(x => { counts[x.v] = (counts[x.v] || 0) + 1; });
  const distinct = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  if (n >= 6 && distinct.length <= 12 && distinct.length * 3 <= n && distinct.every(v => v.length <= 60 && !/[\u0000-\u001f]/.test(v))) {
    return out('enum', { choices: distinct.slice().sort((a, b) => a.localeCompare(b)) });
  }
  if (values.some(x => x.v.length > 120 || /[\r\n]/.test(x.v))) return out('text');
  return out('string');
}

/** The first row that looks like a header among the first 20: wide enough and mostly words. */
function headerRowOf(rows) {
  const top = rows.slice(0, 20);
  const width = (r) => r.filter(c => c.trim() !== '').length;
  const max = Math.max(0, ...top.map(width));
  const i = top.findIndex(r => width(r) >= Math.max(1, Math.ceil(max * 0.6)) && r.filter(c => c.trim() !== '').filter(c => /[A-Za-z\u00c0-\uffff]/.test(c)).length >= Math.ceil(width(r) * 0.8));
  return i === -1 ? 1 : i + 1;
}

const placeholderEmail = (v) => /@(example\.(com|org|net)|test\.|mailinator\.|fake|dummy|sample|foo\.|abc\.com|xyz\.com|domain\.com|email\.com)/i.test(v);
const MAIL_PROVIDERS = /@(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|aol|rediffmail|protonmail|proton|zoho|gmx|yandex)\./i;
const placeholderPhone = (v) => { const d = v.replace(/\D/g, ''); return !d || /^(\d)\1+$/.test(d.slice(-10)) || /0123456789|1234567890|9876543210/.test(d) || /00000/.test(d) || /^(1)?555/.test(d.replace(/^91/, '')); };
const PLACEHOLDER_TEXT = /\b(test|demo|sample|dummy|fake|lorem|ipsum|foo|bar|asdf|qwerty|xyz|abc|john doe|jane doe|user ?\d+|customer ?\d+|person ?\d+|member ?\d+)\b/i;

/** Signals for "production or dummy?" and the suggestion they add up to. The person decides. */
function dataSignals(tables) {
  const signals = [];
  let real = 0, fake = 0, personal = 0, rows = 0;
  for (const t of tables) {
    rows += t.rows;
    for (const c of t.cols) {
      if (c.pii === 'none' || !c.values.length) continue;
      personal++;
      const vals = c.values.map(x => x.v);
      let ph = 0, rl = 0;
      if (c.type === 'email') { ph = vals.filter(placeholderEmail).length; rl = vals.filter(v => MAIL_PROVIDERS.test(v) || !placeholderEmail(v)).length; }
      else if (c.type === 'phone') { ph = vals.filter(placeholderPhone).length; rl = vals.length - ph; }
      else { ph = vals.filter(v => PLACEHOLDER_TEXT.test(v)).length; rl = vals.length - ph; }
      const where = t.sheet + ' → ' + c.label;
      if (rl / vals.length >= 0.2) { real++; signals.push(where + ': ' + rl + ' of ' + vals.length + ' values look real' + (c.type === 'email' ? ' (domains such as ' + [...new Set(vals.filter(v => !placeholderEmail(v)).map(v => v.split('@').pop().toLowerCase()))].slice(0, 3).join(', ') + ')' : '') + '.'); }
      if (ph / vals.length >= 0.8) { fake++; signals.push(where + ': ' + ph + ' of ' + vals.length + ' values look like placeholders.'); }
    }
  }
  if (!personal) signals.push('No column looks like personal data (names, contacts, ids, money or health).');
  if (rows > 100) signals.push(rows + ' rows: more than a hand-made sample usually has.');
  const suggestion = real ? 'production' : (personal && fake === personal) || (!personal && rows <= 20) ? 'dummy' : 'production';
  signals.push(suggestion === 'production' ? 'Suggestion: treat it as production data (when unsure, protect it).' : 'Suggestion: dummy data — but only the person who owns it can say so.');
  return { suggestion, signals };
}

/**
 * Profiles a file into a column dictionary (treatAs "undecided"; examples of personal columns masked).
 * @param {string} file .xlsx, .csv, .tsv
 * @param {{sheets: (string[]|undefined), headerRows: (Object<string, number>|undefined), table: (string|undefined), date: (string|undefined)}} opts
 */
export function profile(file, opts = {}) {
  const all = readSource(file);
  const wanted = opts.sheets && opts.sheets.length ? opts.sheets : all.filter(s => s.rows.some(r => r.some(c => c.trim() !== ''))).map(s => s.sheet);
  const unknown = wanted.filter(w => !all.some(s => s.sheet === w));
  if (unknown.length) fail('No sheet ' + unknown.map(u => '"' + u + '"').join(', ') + ' in ' + path.basename(file) + '. Sheets: ' + all.map(s => s.sheet).join(', ') + '.');
  if (!wanted.length) fail(path.basename(file) + ' has no rows.');
  const kit = G.schemasSubset([]);
  const taken = kit.all.slice();
  const work = wanted.map((name, ti) => {
    const s = all.find(x => x.sheet === name);
    const headerRow = (opts.headerRows && opts.headerRows[name]) || headerRowOf(s.rows);
    if (headerRow > s.rows.length) fail('Sheet "' + name + '" has no row ' + headerRow + '.');
    const header = s.rows[headerRow - 1];
    const data = s.rows.slice(headerRow).map((r, i) => ({ row: headerRow + 1 + i, cells: r })).filter(x => x.cells.some(c => c.trim() !== ''));
    const labels = headerLabels(header);
    let tname = camel(wanted.length === 1 && opts.table ? opts.table : name);
    tname = tname ? tname[0].toUpperCase() + tname.slice(1) : '';
    if (!/^[A-Z][A-Za-z0-9]{1,39}$/.test(tname)) tname = 'Imported' + (ti ? ti + 1 : '');
    const notes = [];
    let unique = tname;
    for (let k = 2; taken.includes(unique); k++) unique = tname.slice(0, 40 - String(k).length) + k;
    if (unique !== tname) notes.push((kit.all.includes(tname) ? 'The kit has a ' + tname + ' table already' : tname + ' is used twice') + ': named it ' + unique + '. Rename it in the dictionary (e.g. Club' + tname + ').');
    taken.push(unique);
    const used = AUTO_FIELDS.concat(['legacyId', 'oldNotes']);
    const cols = labels.map((label, i) => {
      const values = data.map(x => ({ row: x.row, v: String(x.cells[i] === undefined ? '' : x.cells[i]).trim() })).filter(x => x.v !== '');
      const c = Object.assign({ label, header: String(header[i] || '').trim(), col: columnLetter(i + 1), values }, classify(label, values, data.length));
      let fname = camel(label) || 'field' + (i + 1);
      if (AUTO_FIELDS.includes(fname)) { notes.push('"' + label + '" became old' + fname[0].toUpperCase() + fname.slice(1) + ': every table gets its own ' + fname + '.'); fname = 'old' + fname[0].toUpperCase() + fname.slice(1); }
      let fn = fname;
      for (let k = 2; used.includes(fn); k++) fn = fname.slice(0, 40 - String(k).length) + k;
      used.push(fn);
      c.name = fn;
      c.pii = piiOf(label, c.type);
      return c;
    });
    // The old key: a filled, unique column named like an id or number (Member No, CustomerID, Code).
    const key = cols.find(c => ['string', 'integer'].includes(c.type) && keyLike(c.label) && c.values.length === data.length && data.length > 0 && new Set(c.values.map(x => x.v.toLowerCase())).size === data.length);
    return { sheet: name, headerRow, rows: data.length, name: unique, cols, key, notes, hidden: s.hidden };
  });

  // Links: a column named like another table's key whose values are (mostly) that table's keys.
  for (const t of work) {
    for (const c of t.cols) {
      if (t.key === c) continue;
      const parent = work.find(p => p !== t && p.key && (p.key.label.toLowerCase() === c.label.toLowerCase() || p.key.name === c.name));
      if (!parent || !c.values.length) continue;
      const keys = new Set(parent.key.values.map(x => x.v.toLowerCase()));
      const hits = c.values.filter(x => keys.has(x.v.toLowerCase())).length;
      if (hits / c.values.length >= 0.9) {
        c.link = parent.name;
        c.type = 'ref';
        c.notes.push('Looks like links to ' + parent.name + ' (' + hits + ' of ' + c.values.length + ' values are its keys).');
      }
    }
  }
  // Tables a link points at first (a cycle keeps the sheet order).
  const ordered = [];
  while (ordered.length < work.length) {
    ordered.push(work.find(t => !ordered.includes(t) && t.cols.every(c => !c.link || ordered.some(o => o.name === c.link))) || work.find(t => !ordered.includes(t)));
  }
  work.splice(0, work.length, ...ordered);

  const { suggestion, signals } = dataSignals(work.map(t => ({ sheet: t.sheet, rows: t.rows, cols: t.cols })));
  const date = opts.date || new Date().toISOString().slice(0, 10);
  return {
    format: FORMAT,
    source: { file: path.basename(file), profiledAt: date, sheets: all.map(s => Object.assign({ name: s.sheet, rows: Math.max(0, s.rows.length - 1), used: wanted.includes(s.sheet) }, s.hidden ? { hidden: true } : {})) },
    data: { treatAs: 'undecided', decidedBy: '', decidedAt: '', suggestion, signals },
    tables: work.map(t => ({
      name: t.name, sheet: t.sheet, headerRow: t.headerRow, rows: t.rows, keyColumn: t.key ? t.key.label : '',
      legacyField: 'legacyId', notesField: 'oldNotes', page: true, access: { read: 'viewer', write: 'editor', delete: 'admin' },
      notes: t.notes,
      columns: t.cols.map(c => columnEntry(c, t))
    }))
  };
}

function columnEntry(c, t) {
  const filled = c.values.length;
  const field = { name: c.name, type: c.type };
  if (c.type === 'enum') field.values = c.choices;
  if (c.type === 'ref') field.ref = c.link;
  const distinct = new Set(c.values.map(x => x.v.toLowerCase())).size;
  // Required only when every row has a value that reads as the type: otherwise a stray value would
  // reject its whole row, where "left empty, old value in the notes" keeps it.
  if (filled && filled === t.rows && !c.outliers.length && c.type !== 'boolean') field.required = true;
  if (c === t.key || (filled === t.rows && distinct === filled && filled >= 5 && ['email', 'phone'].includes(c.type))) field.unique = true;
  if (c.header && c.header !== fieldLabel(c.name) && c.header !== c.header.toLowerCase()) field.label = c.header.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const migrate = { onError: field.required ? 'reject' : 'blank' };
  if (c.dates) migrate.dates = c.dates;
  if (c.decimal) migrate.decimal = c.decimal;
  if (c.type === 'ref') migrate.lookup = { table: c.link, by: 'legacyId' };
  if (c.pii === 'personal' && c.type === 'string' && /name/i.test(c.label)) migrate.steps = ['collapse'];
  const shown = c.values.map(x => x.v).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
  const examples = shown.map(v => exampleOf(v, c.pii, c.type, c === t.key));
  const profileOut = { filled, empty: t.rows - filled, distinct, examples, outliers: { count: c.outliers.length, rows: c.outliers.slice(0, 10) } };
  if (['integer', 'number', 'money'].includes(c.type)) {
    const ns = c.values.map(x => numberOf(x.v, c.decimal || '.')).filter(n => !isNaN(n));
    if (ns.length) profileOut.range = [Math.min(...ns), Math.max(...ns)];
  }
  if (c.dates) {
    const days = c.values.map(x => LM().date_(x.v, c.dates, 'date')).filter(Boolean).sort();
    if (days.length) profileOut.range = [days[0], days[days.length - 1]];
  }
  if (c === t.key) {
    const prefixes = new Set(c.values.map(x => (/^[^0-9]*/.exec(x.v) || [''])[0]));
    const digits = c.values.map(x => (x.v.match(/\d+$/) || [''])[0].length).sort((a, b) => a - b);
    const prefix = prefixes.size === 1 ? [...prefixes][0] : '';
    if (/^[A-Za-z]{0,6}[-/ ._]?$/.test(prefix)) profileOut.shape = prefix + '9'.repeat(Math.max(1, digits[Math.floor(digits.length / 2)] || 1));
  }
  if (c.notes.length) profileOut.notes = c.notes;
  if (c.outliers.length) (profileOut.notes = profileOut.notes || []).push(c.outliers.length + ' value(s) are not ' + c.type + ': rows ' + c.outliers.slice(0, 10).join(', ') + (c.outliers.length > 10 ? ', …' : '') + '.');
  return Object.assign({ source: c.label }, c.header !== c.label ? { header: c.header } : {}, {
    col: c.col, use: filled ? 'field' : 'archive', field, meaning: '', pii: c.pii, migrate, profile: profileOut
  });
}

// ------------------------------------------------------------ decisions and checks
/** The dictionary with the person's decision: "production" (real rows, migrate and protect) or "dummy" (replace them). */
export function decide(dict, treatAs, by, date) {
  if (!['production', 'dummy'].includes(treatAs)) fail('--treat-as production or dummy.');
  if (!by || !String(by).trim()) fail('--by "<who decided>": the person who owns the data decides, and the dictionary records who.');
  const out = JSON.parse(JSON.stringify(dict));
  out.data = Object.assign({}, out.data, { treatAs, decidedBy: String(by).trim().slice(0, 120), decidedAt: date || new Date().toISOString().slice(0, 10) });
  return out;
}

/** The own tables for the app maker: fields of `use: 'field'` columns; with production data also the old-key and notes fields. */
export function appTables(dict, { production = dict.data && dict.data.treatAs === 'production' } = {}) {
  return dict.tables.map(t => {
    const fields = t.columns.filter(c => c.use === 'field').map(c => {
      const f = JSON.parse(JSON.stringify(c.field || {}));
      if (!f.help && c.meaning) f.help = String(c.meaning).slice(0, 120);
      return f;
    });
    const notesNeeded = t.columns.some(c => c.use === 'note' || (c.use === 'field' && c.migrate && c.migrate.onError === 'blank'));
    if (production && t.notesField && notesNeeded && !fields.some(f => f.name === t.notesField)) {
      fields.push({ name: t.notesField, type: 'text', label: 'Notes from the old sheet', help: 'Old columns without a field of their own, and values that could not be converted.' });
    }
    if (production && t.legacyField) fields.push({ name: t.legacyField, type: 'string', readOnly: true, unique: true, max: 200, label: 'Old record', help: 'Key of the row this record came from in the old sheet.' });
    const x = { name: t.name, fields, access: t.access || { read: 'viewer', write: 'editor', delete: 'admin' } };
    if (t.page !== false) x.page = true;
    ['ownRows', 'ownWrite', 'view'].forEach(k => { if (t[k]) x[k] = t[k]; });
    if (!production && dict.data && dict.data.treatAs === 'dummy') x.samples = Math.max(1, Math.min(20, t.samples || 10));
    return x;
  });
}

/** LEGACY_PLAN for LegacyMigration.gs. */
export function legacyPlan(dict, { run } = {}) {
  return {
    run: run || 'migration-' + (dict.data.decidedAt || new Date().toISOString().slice(0, 10)),
    tables: dict.tables.map(t => ({
      table: t.name, sheet: t.sheet, headerRow: t.headerRow, keyColumn: t.keyColumn || '', legacyField: t.legacyField,
      notesField: t.columns.some(c => c.use === 'note' || (c.use === 'field' && c.migrate && c.migrate.onError === 'blank')) ? t.notesField : '',
      columns: t.columns.map(c => {
        const m = c.migrate || {};
        const x = { source: c.source, use: c.use };
        if (c.use === 'field') x.field = c.field.name;
        ['steps', 'dates'].forEach(k => { if (m[k] && m[k].length) x[k] = m[k].slice(); });
        if (m.map && Object.keys(m.map).length) x.map = Object.assign({}, m.map);
        if (m.unmapped && m.unmapped !== 'keep') x.unmapped = m.unmapped;
        if (m.decimal && m.decimal !== '.') x.decimal = m.decimal;
        if (c.use === 'field') x.onError = m.onError || 'reject';
        if (m.lookup) x.lookup = { table: m.lookup.table, by: m.lookup.by };
        return x;
      })
    }))
  };
}

/** A VM with the kit's core, its Schemas.gs, these tables and LegacyMigration.gs (fakes, nothing real). */
function appVm(dict, plan) {
  const kit = G.schemasSubset([]);
  const tables = normalizeTables(appTables(dict, { production: true }), kit.all, kit.internal);
  const env = loadGs([...CORE, G.SCHEMAS_FILE, 'templates/data/LegacyMigration.gs'], { activeUser: () => 'owner@example.com' });
  env.run('Object.assign(SCHEMAS, {\n' + tables.map(ownTableCode).join('\n') + '\n});');
  env.run('setupDatabase();');
  if (plan) env.run('var LEGACY_PLAN = ' + JSON.stringify(plan) + ';');
  return env;
}

/**
 * Problems in a dictionary, as the person would fix them: { errors, warnings }.
 * The app maker's rules check the fields (same messages), LegacyMigration.gs checks the migration plan.
 */
export function checkDictionary(dict) {
  const errors = [], warnings = [];
  const err = (m) => errors.push(m), warn = (m) => warnings.push(m);
  if (!dict || dict.format !== FORMAT) return { errors: ['Not a column dictionary (format ' + FORMAT + ').'], warnings };
  const d = dict.data || {};
  if (!TREAT_AS.includes(d.treatAs)) err('data.treatAs is undecided, production or dummy.');
  if (d.treatAs !== 'undecided' && !String(d.decidedBy || '').trim()) err('data.decidedBy: who decided how the data is treated.');
  if (d.treatAs === 'undecided') warn('Not decided yet whether the rows are production data or dummy data: ask the person who owns them (sheet-intake decide).');
  if (!Array.isArray(dict.tables) || !dict.tables.length) { err('No tables.'); return { errors, warnings }; }
  const names = dict.tables.map(t => t && t.name);
  dict.tables.forEach((t, ti) => {
    const where = 'Table ' + (t.name || ti + 1);
    if (!Array.isArray(t.columns) || !t.columns.length) { err(where + ': no columns.'); return; }
    const sources = [], fieldNames = [];
    t.columns.forEach((c, ci) => {
      const cw = where + ', column "' + (c.source || ci + 1) + '"';
      if (!c.source) err(where + ': column ' + (ci + 1) + ' has no source label.');
      if (sources.includes(String(c.source).toLowerCase())) err(cw + ': listed twice.');
      sources.push(String(c.source).toLowerCase());
      if (!USES.includes(c.use)) err(cw + ': use is field, note or archive.');
      if (!PII.includes(c.pii || 'none')) err(cw + ': pii is one of ' + PII.join(', ') + '.');
      if (c.meaning && String(c.meaning).length > 500) err(cw + ': meaning is at most 500 characters.');
      const m = c.migrate || {};
      if (c.use === 'field') {
        if (!c.field || !c.field.name) { err(cw + ': a field column needs field.name and field.type.'); return; }
        if (fieldNames.includes(c.field.name)) err(cw + ': field ' + c.field.name + ' is used by two columns.');
        fieldNames.push(c.field.name);
        if ([t.legacyField, t.notesField].includes(c.field.name) && c.field.name) err(cw + ': ' + c.field.name + ' is the table\'s ' + (c.field.name === t.legacyField ? 'legacyField' : 'notesField') + ' — choose another field name.');
        if (m.onError !== undefined && !['reject', 'blank'].includes(m.onError)) err(cw + ': migrate.onError is reject or blank.');
        if (m.onError === 'blank' && c.field.required) warn(cw + ': required, so a value that can\'t be converted still rejects the row (onError blank only empties optional fields).');
        if (m.lookup) {
          if (c.field.type !== 'ref') err(cw + ': migrate.lookup is for link fields (type ref).');
          else if (m.lookup.table !== c.field.ref) err(cw + ': migrate.lookup.table must be ' + c.field.ref + ', the table the field links to.');
          const parent = dict.tables.find(x => x.name === m.lookup.table);
          if (parent && m.lookup.by === parent.legacyField && !parent.keyColumn) err(cw + ': looking up by ' + parent.legacyField + ' needs ' + parent.name + '\'s keyColumn (its old keys are what this column holds).');
          if (parent && m.lookup.by !== parent.legacyField && !parent.columns.some(x => x.use === 'field' && x.field && x.field.name === m.lookup.by)) err(cw + ': migrate.lookup.by is ' + parent.legacyField + ' or a field of ' + parent.name + '.');
          if (names.indexOf(m.lookup.table) > ti) err(cw + ': ' + m.lookup.table + ' must come before ' + t.name + ' in the dictionary (its records are made first).');
        }
        const p = c.profile || {};
        if (c.field.required && p.empty) warn(cw + ': required, but ' + p.empty + ' row(s) are empty — they will be rejected.');
        if (p.outliers && p.outliers.count && m.onError !== 'blank') warn(cw + ': ' + p.outliers.count + ' value(s) don\'t read as ' + c.field.type + ' — those rows will be rejected (rows ' + p.outliers.rows.join(', ') + ').');
      } else if (c.field && c.use !== 'field') warn(cw + ': has a field but use is ' + c.use + ': the field is ignored.');
      (m.steps || []).forEach(s => { if (!STEPS.includes(s)) err(cw + ': unknown step "' + s + '" (' + STEPS.join(', ') + ').'); });
      (m.dates || []).forEach(f => { const e = dateFormatError(f); if (e) err(cw + ': ' + e); });
      if (m.decimal !== undefined && !['.', ','].includes(m.decimal)) err(cw + ': migrate.decimal is "." or ",".');
      if (m.unmapped !== undefined && !['keep', 'error'].includes(m.unmapped)) err(cw + ': migrate.unmapped is keep or error.');
      if (m.map !== undefined && (typeof m.map !== 'object' || Array.isArray(m.map) || Object.values(m.map).some(v => typeof v !== 'string'))) err(cw + ': migrate.map is { "old value": "new value" }.');
      if (c.use === 'field' && c.field && c.field.type === 'enum' && m.map) {
        const off = Object.values(m.map).filter(v => !(c.field.values || []).includes(v));
        if (off.length) err(cw + ': map gives values that are not choices: ' + off.join(', ') + '.');
      }
    });
    if (t.keyColumn && !sources.includes(String(t.keyColumn).toLowerCase())) err(where + ': keyColumn "' + t.keyColumn + '" is not one of its columns.');
    if (!/^[a-z][A-Za-z0-9]{0,39}$/.test(t.legacyField || '')) err(where + ': legacyField is a field name such as legacyId.');
    if (t.notesField && !/^[a-z][A-Za-z0-9]{0,39}$/.test(t.notesField)) err(where + ': notesField is a field name such as oldNotes, or "".');
    if (t.columns.some(c => c.use === 'note') && !t.notesField) err(where + ': note columns need the table\'s notesField.');
    if (t.columns.some(c => c.use === 'field' && c.migrate && c.migrate.onError === 'blank') && !t.notesField) err(where + ': onError blank keeps the old value in the notesField — set one, or use reject.');
  });
  if (errors.length) return { errors, warnings };
  try {
    const kit = G.schemasSubset([]);
    normalizeTables(appTables(dict, { production: d.treatAs !== 'dummy' }), kit.all, kit.internal);
  } catch (e) { errors.push(e.message); return { errors, warnings }; }
  if (d.treatAs !== 'dummy') {
    try { appVm(dict, legacyPlan(dict)).run('LegacyMigration.plan_()'); }
    catch (e) { (e.details && e.details.problems ? e.details.problems : [e.message]).forEach(x => errors.push('Migration plan: ' + x)); }
  }
  if (d.treatAs !== 'dummy') {
    dict.tables.forEach(t => t.columns.forEach(c => {
      const ex = ((c.profile && c.profile.examples) || []).map(String);
      if (ex.some(v => exampleOf(v, c.pii || 'none', c.field && c.field.type, c.source === t.keyColumn) !== v)) warn('Table ' + t.name + ', column "' + c.source + '": examples that may be personal data are not masked — run sheet-intake decide again to mask them.');
    }));
  }
  return { errors, warnings };
}

/** Masks every example that isn't safe to keep (after hand edits; decide does it for production data). */
export function maskExamples(dict) {
  const out = JSON.parse(JSON.stringify(dict));
  out.tables.forEach(t => t.columns.forEach(c => {
    if (!c.profile || !c.profile.examples) return;
    c.profile.examples = c.profile.examples.map(v => exampleOf(String(v), c.pii || 'none', c.field && c.field.type, c.source === t.keyColumn));
  }));
  return out;
}

// ------------------------------------------------------------ answers for create-app
const ADMIN = BLUEPRINTS.find(b => b.id === 'starter').pages.filter(p => ['Notifications', 'Users', 'Settings', 'Logs'].includes(p));

/** gas-app-maker/1 answers: own tables from the dictionary, their pages first, then the admin pages. */
export function answers(dict, { app } = {}) {
  const d = dict.data || {};
  if (d.treatAs !== 'production' && d.treatAs !== 'dummy') fail('Decide first whether the rows are production or dummy data (sheet-intake decide): it changes the tables (old-key and notes fields) and whether the app gets sample rows.');
  const { errors } = checkDictionary(dict);
  if (errors.length) fail('Fix the dictionary first:\n- ' + errors.join('\n- '));
  const tables = appTables(dict);
  const pages = tables.filter(t => t.page).map(t => t.name).concat(ADMIN);
  const sizes = dict.tables.map(t => t.sheet + ' (' + t.rows + ' rows)').join(', ');
  const name = String(app || '').trim() || dict.source.file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).slice(0, 60);
  const data = d.treatAs === 'production'
    ? 'Built from ' + dict.source.file + ': ' + sizes + '. Its rows are production data (decided by ' + d.decidedBy + ', ' + d.decidedAt + '): they stay in Google and move in with src/LegacyMigration.gs (MIGRATION.md, after node tools/sheet-intake.mjs install). Never copy them into the repository, tests, prompts or screenshots; tests use dummy rows. Every old row is kept in _LegacyRows; records carry their old key in legacyId.'
    : 'Built from ' + dict.source.file + ': ' + sizes + '. Its rows were dummy data (decided by ' + d.decidedBy + ', ' + d.decidedAt + ') and are not kept: the app starts empty; run addSampleRows for sample rows.';
  return { format: 'gas-app-maker/1', blueprint: 'starter', name, pages, home: pages[0], data, tables };
}

// ------------------------------------------------------------ dummy rows in the source's shape
function rng(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const FIRST = ['Asha', 'Ravi', 'Meena', 'Joseph', 'Nila', 'Arjun', 'Fatima', 'Kiran', 'Leela', 'Omar', 'Priya', 'Sanjay', 'Tara', 'Vikram', 'Zara', 'Dev'];
const LAST = ['Rao', 'Kumar', 'Shah', 'Iyer', 'Khan', 'Das', 'Mehta', 'Nair', 'Patel', 'Singh', 'Bose', 'Gill'];

function formatDay(day, fmt) {
  const [y, m, d] = day.split('-').map(Number);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p2 = (n) => String(n).padStart(2, '0');
  const map = { yyyy: String(y), yy: p2(y % 100), MMMM: MON[m - 1], MMM: MON[m - 1], MM: p2(m), M: String(m), dd: p2(d), d: String(d), HH: '10', H: '10', hh: '10', h: '10', mm: '30', ss: '00', a: 'AM' };
  let out = '';
  for (let i = 0; i < fmt.length;) {
    if (fmt[i] === "'") { const j = fmt.indexOf("'", i + 1); out += fmt.slice(i + 1, j); i = j + 1; continue; }
    const tok = Object.keys(map).sort((a, b) => b.length - a.length).find(t => fmt.startsWith(t, i));
    if (tok) { out += map[tok]; i += tok.length; } else { out += fmt[i]; i++; }
  }
  return out;
}

/**
 * Dummy rows with the same sheets, header rows and columns as the source — never values from it:
 * example.com emails, +91 00000 phone numbers, made-up names, numbers and dates within the profiled
 * ranges, old codes from each column's map. Links point at the dummy keys of the linked table.
 * @return {Array<{sheet: string, rows: string[][]}>}
 */
export function fakeTables(dict, { rows = 25, seed = 1 } = {}) {
  const n = Math.max(1, Math.min(10000, Math.floor(Number(rows)) || 25));
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const made = {}; // table → { field or legacyField → values per row }
  return dict.tables.map(t => {
    const key = t.columns.find(c => c.source === t.keyColumn);
    const out = Array.from({ length: t.headerRow - 1 }, () => t.columns.map(() => ''));
    out.push(t.columns.map(c => (c.header !== undefined ? c.header : c.source)));
    for (let i = 1; i <= n; i++) {
      const first = FIRST[(i * 7 + 3) % FIRST.length], last = LAST[(i * 5 + 1) % LAST.length];
      out.push(t.columns.map(c => {
        const f = c.use === 'field' ? c.field : { type: (c.field && c.field.type) || 'string' };
        const m = c.migrate || {};
        const p = c.profile || {};
        const required = c.use === 'field' && (f.required || f.unique || c === key);
        if (!required && p.filled !== undefined && p.filled + (p.empty || 0) > 0 && r() < (p.empty || 0) / (p.filled + p.empty)) return '';
        if (c === key) return (p.shape || 'K999').replace(/9+$/, (nines) => String(i).padStart(nines.length, '0'));
        if (m.map && Object.keys(m.map).length) return pick(Object.keys(m.map));
        const range = p.range || [];
        switch (f.type) {
          case 'email': return (first + '.' + last + i).toLowerCase() + '@example.com';
          case 'phone': return '+91 00000 ' + String(10000 + ((i * 7919) % 89999));
          case 'url': return 'https://example.com/' + t.name.toLowerCase() + '/' + i;
          case 'image': return required ? 'https://example.com/photos/' + i + '.png' : '';
          case 'boolean': return i % 2 ? 'Yes' : 'No';
          case 'enum': return (f.values || ['A'])[i % (f.values || ['A']).length];
          case 'date': case 'datetime': {
            const lo = Date.parse(range[0] || '2020-01-01'), hi = Date.parse(range[1] || '2024-12-31');
            const day = new Date(lo + Math.floor(r() * Math.max(1, (hi - lo) / 86400000)) * 86400000).toISOString().slice(0, 10);
            return formatDay(day, (m.dates && m.dates[0]) || (f.type === 'datetime' ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd'));
          }
          case 'integer': case 'number': case 'money': {
            let lo = range.length ? range[0] : 0, hi = range.length ? range[1] : 1000;
            if (f.min !== undefined) lo = Math.max(lo, f.min);
            if (f.max !== undefined) hi = Math.min(hi, f.max);
            if (hi < lo) hi = lo;
            const v = f.unique && f.type === 'integer' ? lo + i - 1 : lo + r() * (hi - lo);
            const text = f.type === 'integer' ? String(Math.round(v)) : f.type === 'money' ? v.toFixed(2) : String(Math.round(v * 100) / 100);
            return m.decimal === ',' ? text.replace('.', ',') : text;
          }
          case 'ref': {
            const lk = m.lookup;
            const src = lk && made[lk.table] && made[lk.table][lk.by];
            return src && src.length ? src[(i - 1) % src.length] : '';
          }
          case 'autonumber': return (f.prefix || '') + String(i).padStart(f.digits || 4, '0');
          default: {
            if (f.example && required) return f.example;
            let s = c.pii === 'personal' && /name/i.test(c.source) ? first + ' ' + last : f.type === 'text' ? 'Sample note ' + i + ' for ' + c.source.toLowerCase() + '.' : c.source + ' ' + i;
            if (f.max !== undefined && s.length > f.max) s = s.slice(0, f.max);
            if (f.min && s.length < f.min) s = s.padEnd(f.min, '.');
            return s;
          }
        }
      }));
    }
    // What other tables' links look up: the old keys (legacyField) and the field values.
    const keep = made[t.name] = {};
    const body = out.slice(t.headerRow);
    keep[t.legacyField] = key ? body.map(row => row[t.columns.indexOf(key)]) : [];
    t.columns.forEach((c, ci) => { if (c.use === 'field') keep[c.field.name] = body.map(row => row[ci]).filter(Boolean); });
    return { sheet: t.sheet, rows: out };
  });
}

/** CSV text (RFC 4180 quoting; a UTF-8 byte order mark so Excel reads ₹ and accents). */
export function toCsv(rows) {
  return '\uFEFF' + rows.map(r => r.map(v => (/[",\r\n]/.test(v) || /^\s|\s$/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v))).join(',')).join('\r\n') + '\r\n';
}

// ------------------------------------------------------------ dry run
/**
 * Runs LegacyMigration.gs's dry run on local files (the source sheets, or dummy ones from fakeTables)
 * in the kit's fakes. Values of personal columns are masked in the report when the data is production.
 * @param {Array<{sheet: string, rows: string[][]}>} sheets
 * @return {{report: Object, text: string}}
 */
export function dryRun(dict, sheets, { run } = {}) {
  const { errors } = checkDictionary(dict);
  if (errors.length) fail('Fix the dictionary first:\n- ' + errors.join('\n- '));
  const env = appVm(dict, legacyPlan(dict, { run }));
  const src = env.state.createFakeSpreadsheet();
  for (const s of sheets) {
    const width = Math.max(1, ...s.rows.map(r => r.length));
    const sh = src.insertSheet(s.sheet);
    // Text exactly as read; a leading apostrophe keeps a cell such as "=1+1" text, as Sheets would show it.
    if (s.rows.length) sh.getRange(1, 1, s.rows.length, width).setValues(s.rows.map(r => Array.from({ length: width }, (_, i) => { const v = r[i] === undefined ? '' : String(r[i]); return /^=/.test(v) ? "'" + v : v; })));
  }
  env.state.spreadsheetsById['local-dry-run'] = src;
  const report = JSON.parse(JSON.stringify(env.run(`LegacyMigration.run_(SpreadsheetApp.openById('local-dry-run'), { write: false })`)));
  if (dict.data.treatAs !== 'dummy') {
    report.tables.forEach(t => {
      const table = dict.tables.find(x => x.name === t.table);
      (t.issues || []).forEach(x => {
        const c = table && table.columns.find(cc => cc.source === x.column);
        if (x.value && (!c || c.pii !== 'none' || (c.field && c.field.type === 'text'))) x.value = mask(x.value, c ? c.pii : 'personal', c && c.field && c.field.type);
      });
    });
  }
  return { report, text: String(env.run('LegacyMigration.summary_(' + JSON.stringify(report) + ')')) };
}

// ------------------------------------------------------------ install into a project
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const jsLiteral = (v) => JSON.stringify(v, null, 2).split(LS).join('\\u2028').split(PS).join('\\u2029');

/** LegacyPlan.gs for a project. */
export function planCode(dict, { run, date, dictionaryFile } = {}) {
  return `/**
 * LegacyPlan.gs — what LegacyMigration.gs moves from the old spreadsheet, column by column.
 * Written by tools/sheet-intake.mjs install on ${date || new Date().toISOString().slice(0, 10)} from ${dictionaryFile || 'the column dictionary'}.
 * Change the dictionary and install again rather than editing this by hand. Steps: MIGRATION.md.
 */
const LEGACY_PLAN = ${jsLiteral(legacyPlan(dict, { run }))};
`;
}

function migrationMd(dict, plan, { date, dictionaryFile }) {
  const useText = (c) => c.use === 'field' ? '`' + c.field.name + '` (' + c.field.type + (c.field.required ? ', required' : '') + (c.field.unique ? ', unique' : '') + ')'
    : c.use === 'note' ? 'a line in the notes field' : 'kept in `_LegacyRows` only';
  const rules = (c) => {
    const m = c.migrate || {}, x = [];
    if (m.steps && m.steps.length) x.push('steps: ' + m.steps.join(', '));
    if (m.dates && m.dates.length) x.push('dates: ' + m.dates.join(' or '));
    if (m.decimal === ',') x.push('decimal comma');
    if (m.map && Object.keys(m.map).length) x.push('map: ' + Object.entries(m.map).map(([a, b]) => a + ' → ' + b).join(', ') + (m.unmapped === 'error' ? ' (others: error)' : ''));
    if (m.lookup) x.push('link: ' + m.lookup.table + ' by ' + m.lookup.by);
    if (c.use === 'field') x.push(m.onError === 'blank' ? 'can\'t convert → left empty, old value in the notes' : 'can\'t convert → row rejected');
    return x.join('; ');
  };
  const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  return `# Moving the old data in

Written by \`tools/sheet-intake.mjs install\` on ${date} from \`${dictionaryFile}\` (source: ${dict.source.file}). The old rows are **production data** (decided by ${dict.data.decidedBy}, ${dict.data.decidedAt}): they stay in Google. Nothing from them is in this repository — \`tests/legacy-migration.test.mjs\` rehearses the migration on dummy rows of the same shape.

Run label: \`${plan.run}\` (\`LEGACY_PLAN.run\` in \`src/LegacyPlan.gs\`; \`legacyRollback\` undoes only this run).

## Nothing is lost

- Every old row — all of its columns, as the old sheet showed them — is kept in the sheet \`_LegacyRows\` with its status (migrated, rejected, rolled back), the problems found and the id of its new record.
- Each new record keeps its old key in the read-only field \`legacyId\` ("Old record"), so people can search by it.
- Columns without a field of their own (use "note") and values that could not be converted go into the notes field, with the column name and the reason.
- A second run skips rows already migrated; nothing is created twice.

## Steps

1. In Google Drive, make a copy of the old spreadsheet (File → Make a copy) and migrate from the copy, never from the file people use.
2. Put the copy's id (the part of its URL between \`/d/\` and \`/edit\`) into the Script Property \`LEGACY_SOURCE_ID\`. The account that runs the migration must be able to open it.
3. \`clasp push\`, then run \`setupDatabase\` if the tables are new.
4. Run \`legacyDryRun\` in the Apps Script editor and read the execution log: rows per table, what would be migrated, rejected rows and why, totals of number columns. Nothing is written.
5. Fix what the log shows — in the copy, or in the dictionary (then \`node <kit>/tools/sheet-intake.mjs install\` again and \`clasp push\`). Repeat step 4 until the result is what you expect.
6. Ask everyone to stop editing the old sheet.
7. Run \`legacyMigrate\`; run it again until the log says "Done." (each run stops before the 6-minute limit).
8. Check: \`legacyStatus\` (rows per status), the totals against the old sheet, and a few records (search by their old key).
9. Something wrong? \`legacyRollback\` removes the records this run made that nobody has changed since and that nothing links to; fix, then migrate again.
10. Keep \`_LegacyRows\`: it is the record of what the old sheet said.

## Columns

${dict.tables.map(t => `### ${t.name} ← sheet "${t.sheet}" (header in row ${t.headerRow}, ${t.rows} rows)

Old key: ${t.keyColumn ? '"' + t.keyColumn + '"' : 'none — the sheet row number ("row 17")'}.

| Old column | Becomes | Meaning | Personal data | Rules |
|---|---|---|---|---|
${t.columns.map(c => '| ' + [cell(c.source), useText(c), cell(c.meaning), c.pii || 'none', cell(rules(c))].join(' | ') + ' |').join('\n')}
`).join('\n')}`;
}

function migrationTest(sheets, expected) {
  const source = Object.fromEntries(sheets.map(s => [s.sheet, s.rows]));
  return `// Rehearses the migration (src/LegacyMigration.gs + src/LegacyPlan.gs) on DUMMY rows shaped like the old
// sheet — generated by tools/sheet-intake.mjs install from the column dictionary, never copied from it.
// Run: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGs } from './lib/load-gs.mjs';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const FILES = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => 'src/' + f);
const SOURCE = ${JSON.stringify(source)};
const EXPECTED = ${JSON.stringify(expected)}; // [table, records migrated, rows rejected]

test('legacy migration: dry run, migrate, a second run adds nothing, rollback removes it all', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const src = state.createFakeSpreadsheet();
  for (const [name, rows] of Object.entries(SOURCE)) {
    const width = Math.max(...rows.map(r => r.length));
    src.insertSheet(name).getRange(1, 1, rows.length, width).setValues(rows.map(r => Array.from({ length: width }, (_, i) => (r[i] === undefined ? '' : r[i]))));
  }
  state.spreadsheetsById['legacy-source'] = src;
  run("PropertiesService.getScriptProperties().setProperty('LEGACY_SOURCE_ID', 'legacy-source')");
  const plain = (code) => JSON.parse(JSON.stringify(run(code)));
  const dry = plain('legacyDryRun()');
  for (const [table, migrated, rejected] of EXPECTED) {
    const t = dry.tables.find(x => x.table === table);
    assert.deepEqual([t.migrated, t.rejected], [migrated, rejected], table + ': ' + JSON.stringify(t.issues));
  }
  assert.equal(plain('legacyMigrate()').done, true);
  for (const [table, migrated] of EXPECTED) assert.equal(run('Db.all(' + JSON.stringify(table) + ').length'), migrated, table);
  assert.ok(plain('legacyMigrate()').tables.every(t => t.migrated === 0), 'a second run adds nothing');
  plain('legacyRollback()');
  for (const [table] of EXPECTED) assert.equal(run('Db.all(' + JSON.stringify(table) + ').length'), 0, table + ' after rollback');
});
`;
}

/**
 * Adds the migration to a project made by create-app: src/LegacyMigration.gs, src/LegacyPlan.gs,
 * MIGRATION.md, migration/<dictionary>.json and tests/legacy-migration.test.mjs (dummy rows).
 * The project's SCHEMAS must have the dictionary's tables and fields (answers → create-app).
 * @return {{written: string[], dry: Object}}
 */
export function install(dict, projectDir, { run, date = new Date().toISOString().slice(0, 10), dictionaryName = 'dictionary.json', rows = 12, seed = 1 } = {}) {
  if (dict.data.treatAs !== 'production') fail(dict.data.treatAs === 'dummy' ? 'The data is marked dummy: there is nothing to migrate. The app gets sample rows instead (addSampleRows).' : 'Decide first (sheet-intake decide --treat-as production|dummy --by "<who>").');
  const { errors } = checkDictionary(dict);
  if (errors.length) fail('Fix the dictionary first:\n- ' + errors.join('\n- '));
  const dir = path.resolve(projectDir);
  const kit = path.resolve(G.ROOT);
  if (dir === kit || dir.startsWith(kit + path.sep)) fail('Install into the app project, not the kit folder.');
  const srcDir = path.join(dir, 'src');
  if (!fs.existsSync(path.join(srcDir, 'Schemas.gs')) || !fs.existsSync(path.join(dir, 'tests', 'lib', 'load-gs.mjs'))) fail(dir + ' is not a project made by create-app (no src/Schemas.gs or tests/lib/load-gs.mjs).');

  // The project's tables must be the dictionary's: same fields and types (make it with sheet-intake answers + create-app).
  const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.gs') && !/^Legacy(Migration|Plan)\.gs$/.test(f)).map(f => path.join(srcDir, f));
  const schemas = JSON.parse(JSON.stringify(loadGs(files).run('(function () { var o = {}; Object.keys(SCHEMAS).forEach(function (t) { o[t] = {}; Object.keys(SCHEMAS[t].fields).forEach(function (f) { var d = SCHEMAS[t].fields[f]; o[t][f] = { type: d.type, ref: d.ref || "", readOnly: !!d.readOnly }; }); }); return o; })()')));
  const problems = [];
  appTables(dict, { production: true }).forEach(t => {
    if (!schemas[t.name]) { problems.push('table ' + t.name + ' is not in src/Schemas.gs'); return; }
    t.fields.forEach(f => {
      const s = schemas[t.name][f.name];
      if (!s) problems.push(t.name + '.' + f.name + ' is missing');
      else if (s.type !== f.type || (f.ref || '') !== s.ref) problems.push(t.name + '.' + f.name + ' is ' + s.type + (s.ref ? ' → ' + s.ref : '') + ' in the project, ' + f.type + (f.ref ? ' → ' + f.ref : '') + ' in the dictionary');
    });
  });
  if (problems.length) fail('The project does not match the dictionary: ' + problems.join('; ') + '. Make the project from this dictionary (sheet-intake answers → create-app --answers), or change src/Schemas.gs to match.');

  const plan = legacyPlan(dict, { run });
  const sheets = fakeTables(dict, { rows, seed });
  const dry = dryRun(dict, sheets, { run }).report;
  const expected = dry.tables.map(t => [t.table, t.migrated, t.rejected]);
  const dictionaryFile = 'migration/' + dictionaryName;
  const out = [
    ['src/LegacyMigration.gs', fs.readFileSync(path.join(kit, 'templates/data/LegacyMigration.gs'), 'utf8')],
    ['src/LegacyPlan.gs', planCode(dict, { run: plan.run, date, dictionaryFile })],
    [dictionaryFile, JSON.stringify(dict, null, 2) + '\n'],
    ['MIGRATION.md', migrationMd(dict, plan, { date, dictionaryFile })],
    ['tests/legacy-migration.test.mjs', migrationTest(sheets, expected)]
  ];
  for (const [rel, content] of out) {
    const target = path.join(dir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
  }
  return { written: out.map(x => x[0]), dry, plan };
}

// ------------------------------------------------------------ a readable data dictionary
/** The dictionary as Markdown, for people to review (generated; edit the JSON). */
export function markdown(dict) {
  const cell = (s) => String(s === undefined || s === null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const d = dict.data || {};
  return `# Data dictionary — ${dict.source.file}

Generated by \`tools/sheet-intake.mjs report\` from the column dictionary (edit the JSON, not this file). Profiled ${dict.source.profiledAt}.

**How the rows are treated:** ${d.treatAs === 'undecided' ? '_not decided yet_ — ask the person who owns the data' : d.treatAs + ' (decided by ' + d.decidedBy + ', ' + d.decidedAt + ')'}. Tool's suggestion: ${d.suggestion}.

${(d.signals || []).map(s => '- ' + s).join('\n')}

${dict.tables.map(t => `## ${t.name} ← sheet "${t.sheet}"

Header in row ${t.headerRow}; ${t.rows} rows. Old key: ${t.keyColumn ? '"' + t.keyColumn + '"' : 'none (row numbers)'}. ${(t.notes || []).join(' ')}

| Column | Use | Field | Type | Required | Unique | Meaning | Personal data | Filled | Examples | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
${t.columns.map(c => {
  const f = c.field || {}, p = c.profile || {};
  return '| ' + [cell(c.source) + (c.col ? ' (' + c.col + ')' : ''), c.use, c.use === 'field' ? '`' + f.name + '`' : '', c.use === 'field' ? f.type + (f.values ? ': ' + f.values.join(', ') : '') + (f.ref ? ' → ' + f.ref : '') : '',
    f.required ? 'yes' : '', f.unique ? 'yes' : '', cell(c.meaning), c.pii || 'none', (p.filled !== undefined ? p.filled + '/' + (p.filled + (p.empty || 0)) : ''), cell((p.examples || []).join(', ')), cell((p.notes || []).join(' '))].join(' | ') + ' |';
}).join('\n')}
`).join('\n')}`;
}
