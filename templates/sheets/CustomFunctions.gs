/**
 * CustomFunctions.gs — spreadsheet formulas written in Apps Script, for any bound spreadsheet.
 *
 *   =DAYS_OVERDUE(D2:D200, $Z$1)          days past each due date, counted from the date in Z1
 *   =TAX_SPLIT(E2:E200, 18%)              net and tax, side by side (prices include tax)
 *   =TAX_SPLIT(E2:E200, 18%, FALSE)       … prices before tax
 *   =PHONE_E164(C2:C200, 91)              phone numbers as +<country><number>, or INVALID
 *   =APP_LINK(A2:A200, "Customers", $Z$2) links to the app's records (previewed as smart chips
 *                                         by LinkPreviews.gs); Z2 holds the web app's /exec URL
 *   =AGEING_BUCKET(D2:D200, $Z$1)         Current, 1-30, 31-60, 61-90, 90+ (or your own limits)
 *   =INVOICE_NUMBER(A2:A200, "INV-", 6)   INV-000042 from 42
 *   =IS_DUPLICATE(C2:C200)                TRUE where the value appeared higher up (filter on it)
 *   =CLEAN_TEXT(B2:B200)                  trimmed text, single spaces, no invisible characters
 *   =EMAIL_OK(C2:C200)                    TRUE when the format looks like one email address
 *
 * Documented (custom functions guide, checked 2026-10-22 — research/sources.md, gas-sheets-power):
 *  - A call must return within 30 seconds, else #ERROR! "Exceeded maximum execution time".
 *  - Each use of a custom function is a separate call to the Apps Script server, so these take a
 *    whole range (a 2-D array) and return a 2-D array, which overflows into the empty cells beside
 *    and below — one formula per column instead of one per row.
 *  - Dates in cells arrive as Date objects; 10% arrives as 0.1.
 *  - No authorization is ever asked, so only some services work: Spreadsheet read-only (get*, not
 *    set*, no openById), Utilities, URL Fetch, Cache, Lock, Properties, JDBC, Language, Maps, XML,
 *    HTML. This file uses only SpreadsheetApp (read) and Utilities — tests/sheets.test.mjs checks it.
 *  - Arguments must be deterministic: NOW(), RAND() (built-ins that change on every calculation)
 *    are not allowed as arguments. That is why DAYS_OVERDUE takes the "as of" date from a cell.
 *    Unverified: whether a cell that itself holds =TODAY() keeps the result current.
 *  - The name can't end with "_" or match a built-in function; @customfunction puts it in the
 *    formula autocomplete list.
 * Results recalculate when an argument's cells change. A function that throws shows #ERROR! for the
 * whole range, so bad single values come back as "" or INVALID instead.
 *
 * Needs: nothing — pure functions; they run in any bound spreadsheet.
 */

/**
 * Whole days each due date is past the "as of" date; 0 when not yet due, blank for empty cells.
 * @param {Date|Date[][]} dueDates a due date or a range of them
 * @param {Date} asOf the date to count from — a cell holding a date
 * @return {number|string|Array<Array<number|string>>}
 * @customfunction
 */
function DAYS_OVERDUE(dueDates, asOf) {
  if (!(asOf instanceof Date)) throw new Error('DAYS_OVERDUE needs the date to count from as a cell that holds a date, for example $Z$1.');
  const tz = cfTimeZone_();
  const today = cfDay_(asOf, tz);
  return cfMap_(dueDates, function (due) {
    if (!(due instanceof Date)) return '';
    return Math.max(0, today - cfDay_(due, tz));
  });
}

/**
 * Splits amounts into net and tax: one row [net, tax] per amount, rounded to 2 decimals.
 * @param {number|number[][]} amounts an amount or a one-column range
 * @param {number} rate the tax rate, as a percentage cell (18%) or a decimal (0.18)
 * @param {boolean=} includesTax TRUE (default) when the amounts already include the tax
 * @return {Array<Array<number|string>>}
 * @customfunction
 */
function TAX_SPLIT(amounts, rate, includesTax) {
  const r = Number(rate);
  if (!isFinite(r) || r < 0 || r > 1) throw new Error('TAX_SPLIT: give the rate as a percentage (18%) or a decimal (0.18).');
  const inclusive = includesTax === undefined || includesTax === '' ? true : includesTax === true || includesTax === 'TRUE';
  const rows = Array.isArray(amounts) ? amounts : [[amounts]];
  if (rows.some(function (row) { return Array.isArray(row) && row.length > 1; })) throw new Error('TAX_SPLIT takes one column of amounts.');
  return rows.map(function (row) {
    const v = Array.isArray(row) ? row[0] : row;
    if (v === '' || v === null || v === undefined || !isFinite(Number(v))) return ['', ''];
    const a = Number(v);
    const net = inclusive ? a / (1 + r) : a;
    const tax = inclusive ? a - net : a * r;
    return [cfRound_(net), cfRound_(tax)];
  });
}

/**
 * Phone numbers in E.164 form: "+" then 8–15 digits. Numbers without a country code get
 * countryCode (a leading 0 is dropped). Blank stays blank; anything else is "INVALID".
 * @param {string|number|Array<Array<string|number>>} phones a number or a range
 * @param {number|string=} countryCode for example 91 or "+44"
 * @return {string|Array<Array<string>>}
 * @customfunction
 */
function PHONE_E164(phones, countryCode) {
  const cc = String(countryCode === undefined || countryCode === null ? '' : countryCode).replace(/\D/g, '');
  return cfMap_(phones, function (v) {
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (!s) return '';
    let digits;
    if (s.charAt(0) === '+') digits = s.slice(1).replace(/\D/g, '');
    else if (/^00/.test(s)) digits = s.replace(/\D/g, '').slice(2);
    else digits = cc ? cc + s.replace(/\D/g, '').replace(/^0+/, '') : '';
    return /^[1-9]\d{7,14}$/.test(digits) ? '+' + digits : 'INVALID';
  });
}

/**
 * Links to the app's records: <appUrl>?page=<page>&id=<id>. Blank for empty or malformed ids.
 * @param {string|Array<Array<string>>} ids a record id or a range of them
 * @param {string} page the app page that shows the record, for example "Customers"
 * @param {string} appUrl the web app's https …/exec URL
 * @return {string|Array<Array<string>>}
 * @customfunction
 */
function APP_LINK(ids, page, appUrl) {
  const base = String(appUrl || '').trim();
  if (!/^https:\/\/[^\s?#]+$/.test(base)) throw new Error('APP_LINK needs the app\'s https …/exec URL, without ? or #.');
  const p = String(page || '').trim();
  if (!/^[A-Za-z]\w{0,40}$/.test(p)) throw new Error('APP_LINK needs a page name such as "Customers".');
  return cfMap_(ids, function (id) {
    const s = String(id === null || id === undefined ? '' : id).trim();
    return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? base + '?page=' + p + '&id=' + s : '';
  });
}

/**
 * Receivables ageing: "Current" when not past due, else the bucket of days overdue
 * ("1-30", "31-60", "61-90", "90+" by default). Blank for empty cells.
 * @param {Date|Date[][]} dueDates a due date or a range of them
 * @param {Date} asOf the date to count from — a cell holding a date
 * @param {string=} limits optional bucket limits, for example "15,30,60"
 * @return {string|Array<Array<string>>}
 * @customfunction
 */
function AGEING_BUCKET(dueDates, asOf, limits) {
  if (!(asOf instanceof Date)) throw new Error('AGEING_BUCKET needs the date to count from as a cell that holds a date, for example $Z$1.');
  const edges = String(limits === undefined || limits === '' ? '30,60,90' : limits).split(',').map(function (s) { return Number(s.trim()); });
  if (!edges.length || edges.some(function (n, i) { return !(n > 0) || Math.floor(n) !== n || (i && n <= edges[i - 1]); })) {
    throw new Error('AGEING_BUCKET: limits are whole numbers in increasing order, for example "30,60,90".');
  }
  const tz = cfTimeZone_();
  const today = cfDay_(asOf, tz);
  return cfMap_(dueDates, function (due) {
    if (!(due instanceof Date)) return '';
    const days = today - cfDay_(due, tz);
    if (days <= 0) return 'Current';
    let low = 1;
    for (let i = 0; i < edges.length; i++) {
      if (days <= edges[i]) return low + '-' + edges[i];
      low = edges[i] + 1;
    }
    return edges[edges.length - 1] + '+';
  });
}

/**
 * Invoice numbers from sequence numbers: INVOICE_NUMBER(42) → "INV-000042".
 * @param {number|number[][]} numbers whole numbers ≥ 1, or a range of them
 * @param {string=} prefix default "INV-"
 * @param {number=} width digits, padded with zeros (default 6, at most 12)
 * @return {string|Array<Array<string>>}
 * @customfunction
 */
function INVOICE_NUMBER(numbers, prefix, width) {
  const p = prefix === undefined || prefix === '' ? 'INV-' : String(prefix);
  if (!/^[A-Za-z0-9/_-]{0,20}$/.test(p)) throw new Error('INVOICE_NUMBER: the prefix may use letters, digits, "-", "_" and "/" (at most 20).');
  const w = width === undefined || width === '' ? 6 : Number(width);
  if (!(w >= 1 && w <= 12 && Math.floor(w) === w)) throw new Error('INVOICE_NUMBER: width is a whole number from 1 to 12.');
  return cfMap_(numbers, function (v) {
    const n = Number(v);
    if (v === '' || v === null || v === undefined || !(n >= 1) || Math.floor(n) !== n) return '';
    const digits = String(n);
    return p + (digits.length >= w ? digits : new Array(w - digits.length + 1).join('0') + digits);
  });
}

/**
 * TRUE for each value that already appeared higher up in the range (ignoring case and extra
 * spaces); the first occurrence and blank cells are FALSE. Filter on it to find duplicates.
 * @param {Array<Array<*>>} values a range, read row by row
 * @return {Array<Array<boolean>>}
 * @customfunction
 */
function IS_DUPLICATE(values) {
  const seen = {};
  return cfMap_(Array.isArray(values) ? values : [[values]], function (v) {
    const key = cfNormal_(v);
    if (!key) return false;
    if (Object.prototype.hasOwnProperty.call(seen, key)) return true;
    seen[key] = true;
    return false;
  });
}

/**
 * Text with spaces trimmed, runs of spaces, tabs and line breaks reduced to one space, and
 * invisible characters removed. Numbers and dates pass through unchanged.
 * @param {*|Array<Array<*>>} values a value or a range
 * @return {*|Array<Array<*>>}
 * @customfunction
 */
function CLEAN_TEXT(values) {
  return cfMap_(values, function (v) {
    return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim() : v;
  });
}

/**
 * TRUE when a value looks like one email address (name@domain.tld, no spaces); blank for empty
 * cells. A format check only — it doesn't prove the mailbox exists.
 * @param {string|Array<Array<string>>} values a value or a range
 * @return {boolean|string|Array<Array<boolean|string>>}
 * @customfunction
 */
function EMAIL_OK(values) {
  return cfMap_(values, function (v) {
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (!s) return '';
    return s.length <= 254 && /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[A-Za-z]{2,}$/.test(s);
  });
}

// ------------------------------------------------------------ helpers
/** Case- and space-insensitive form of a value, for comparing; '' for blanks. */
function cfNormal_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return 'd:' + v.getTime();
  return String(v).replace(/\s+/g, ' ').trim().toLowerCase();
}

/** One value → fn(value); a range (2-D array) → the same shape, cell by cell. */
function cfMap_(input, fn) {
  if (!Array.isArray(input)) return fn(input);
  return input.map(function (row) { return Array.isArray(row) ? row.map(fn) : [fn(row)]; });
}

/** The spreadsheet's time zone (a read-only get, allowed in custom functions; Session is not on the list). */
function cfTimeZone_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return (ss && ss.getSpreadsheetTimeZone()) || 'Etc/UTC';
}

/** The calendar day a Date falls on in that zone, as a whole-day number. */
function cfDay_(d, tz) {
  const p = Utilities.formatDate(d, tz, 'yyyy-MM-dd').split('-');
  return Math.round(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])) / 86400000);
}

function cfRound_(n) {
  return Math.round(n * 100) / 100;
}
