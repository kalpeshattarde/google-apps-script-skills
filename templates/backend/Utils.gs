/**
 * Utils.gs — pure helpers shared by every module. No business logic here.
 */

/**
 * Error with a stable machine-readable code. Api.gs turns it into
 * { ok:false, error:{ code, message, details } } for the client.
 * Codes used in this kit: VALIDATION, NOT_FOUND, FORBIDDEN, CONFLICT,
 * CONFIG, RATE_LIMIT, UPSTREAM, BUSY, INTERNAL.
 */
class AppError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'AppError';
    this.code = code || 'INTERNAL';
    this.details = details === undefined ? null : details;
  }
}

/**
 * Makes a value safe to return through google.script.run.
 * google.script.run rejects Date, Function and DOM values (even nested),
 * so Dates become ISO strings and unsupported values become null.
 * @param {*} value
 * @return {*}
 */
function toClientSafe_(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.toISOString();
  const t = typeof value;
  if (t === 'string' || t === 'boolean') return value;
  if (t === 'number') return isFinite(value) ? value : null;
  if (t === 'function' || t === 'symbol' || t === 'bigint') return null;
  if (Array.isArray(value)) return value.map(toClientSafe_);
  const out = {};
  Object.keys(value).forEach(function (k) { out[k] = toClientSafe_(value[k]); });
  return out;
}

/**
 * Normalizes a phone number to E.164 digits without '+', e.g. "919876543210".
 * Returns '' when the input cannot be a valid international number.
 * Heuristic, not a full libphonenumber implementation: it trusts an explicit
 * '+' or '00' prefix, strips national trunk zeros, and prepends the default
 * country code only to numbers of the national length.
 * @param {*} raw
 * @param {string=} countryCode default APP.DEFAULT_COUNTRY_CODE
 * @param {number=} nationalLength default APP.NATIONAL_NUMBER_LENGTH
 * @return {string}
 */
function normalizePhone_(raw, countryCode, nationalLength) {
  if (raw === null || raw === undefined) return '';
  const cc = String(countryCode === undefined ? APP.DEFAULT_COUNTRY_CODE : countryCode).replace(/\D/g, '');
  const nsnLength = nationalLength === undefined ? APP.NATIONAL_NUMBER_LENGTH : nationalLength;
  const text = String(raw).trim();
  let digits = text.replace(/\D/g, '');
  if (!digits) return '';

  if (text.charAt(0) === '+') {
    // Already international.
  } else if (digits.indexOf('00') === 0) {
    digits = digits.slice(2); // international dialing prefix
  } else {
    digits = digits.replace(/^0+/, ''); // national trunk prefix
    if (cc && digits.length === nsnLength) digits = cc + digits;
  }
  // E.164 allows at most 15 digits; shorter than 8 is not a dialable international number.
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

/**
 * Prevents formula injection when writing untrusted text to a sheet.
 * Sheets treats strings starting with = + - @ as formulas; a leading
 * apostrophe stores them as plain text (the apostrophe is not displayed).
 * @param {*} value
 * @return {*}
 */
function sanitizeCellValue_(value) {
  if (typeof value !== 'string') return value;
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

/**
 * Formats a date in the project time zone (or the zone given).
 * @param {Date} date
 * @param {string=} pattern SimpleDateFormat pattern, default yyyy-MM-dd HH:mm
 * @param {string=} timeZone
 * @return {string}
 */
function formatDate_(date, pattern, timeZone) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  return Utilities.formatDate(date, timeZone || tz_(), pattern || 'yyyy-MM-dd HH:mm');
}

/**
 * Parses a date string from an HTML input in the project time zone.
 * "2026-10-17" → midnight in the project zone (not UTC, which is what
 * new Date("2026-10-17") would give).
 * @param {string} text yyyy-MM-dd or yyyy-MM-ddTHH:mm
 * @return {Date|null}
 */
function parseDateInput_(text) {
  if (!text) return null;
  const s = String(text).trim();
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? "yyyy-MM-dd'T'HH:mm"
    : /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'yyyy-MM-dd' : null;
  if (!pattern) return null;
  const d = Utilities.parseDate(s, tz_(), pattern);
  return isNaN(d.getTime()) ? null : d;
}

/** Escapes text for HTML email bodies and server-built HTML strings. */
function escapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON.parse that returns a fallback instead of throwing. */
function safeJsonParse_(text, fallback) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return fallback === undefined ? null : fallback;
  }
}

/** Splits an array into chunks of `size`. */
function chunk_(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Converts the signed byte array from Utilities.compute* to lowercase hex. */
function bytesToHex_(bytes) {
  return bytes.map(function (b) { return ((b & 0xff) + 0x100).toString(16).slice(1); }).join('');
}

/**
 * Compares two strings without returning early on the first difference.
 * Apps Script timing is noisy, but this avoids the obvious leak.
 */
function safeEqual_(a, b) {
  const x = String(a === null || a === undefined ? '' : a);
  const y = String(b === null || b === undefined ? '' : b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

/**
 * Returns a sheet, creating it with a bold frozen header row when missing.
 * @param {string} name
 * @param {string[]=} headers
 * @return {GoogleAppsScript.Spreadsheet.Sheet}
 */
function ensureSheet_(name, headers) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

/**
 * Leases: "only one runner at a time" without holding the script lock for
 * minutes. The lock is held for milliseconds to read/write the lease; the
 * lease itself expires on its own if the holder is killed at 6 minutes.
 * @return {boolean} true if this execution now holds the lease
 */
function acquireLease_(name, ttlMs) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return false;
  try {
    const props = PropertiesService.getScriptProperties();
    const until = Number(props.getProperty('LEASE_' + name) || 0);
    if (until > Date.now()) return false;
    props.setProperty('LEASE_' + name, String(Date.now() + ttlMs));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function releaseLease_(name) {
  PropertiesService.getScriptProperties().deleteProperty('LEASE_' + name);
}

function isLeaseActive_(name) {
  return Number(PropertiesService.getScriptProperties().getProperty('LEASE_' + name) || 0) > Date.now();
}

/**
 * Retries a function on transient Google service errors
 * ("Service invoked too many times", "Service error", timeouts).
 * Do not wrap non-idempotent external calls with this.
 */
function withRetry_(fn, attempts) {
  const max = attempts || 3;
  let lastError;
  for (let i = 1; i <= max; i++) {
    try {
      return fn();
    } catch (err) {
      lastError = err;
      const msg = String(err && err.message);
      const transient = /too many times|Service error|timed out|temporarily unavailable|try again/i.test(msg);
      if (!transient || i === max) throw err;
      Utilities.sleep(Math.min(8000, 500 * Math.pow(2, i)) + Math.floor(Math.random() * 250));
    }
  }
  throw lastError;
}

/**
 * Best-effort daily usage counters in Script Properties, e.g. how long the
 * kit's own trigger handlers ran today. Apps Script has no API for trigger
 * runtime or URL Fetch usage, so this is the only honest way to show a
 * number. Call ONLY at the very end of a trigger handler, never while a
 * script lock is held: tryLock() returns true without locking when the lock
 * is already held, and the releaseLock() below would release the caller's.
 * @param {string} name e.g. 'TRIGGER_MS'
 * @param {number} amount
 */
function usageAdd_(name, amount) {
  if (!(amount > 0)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return; // a statistic must never block real work
  try {
    const props = PropertiesService.getScriptProperties();
    const key = usageKey_(name, new Date());
    props.setProperty(key, String((Number(props.getProperty(key)) || 0) + Math.round(amount)));
  } finally {
    lock.releaseLock();
  }
}

/** @return {number} today's counter value (0 when nothing was recorded). */
function usageGet_(name, date) {
  return Number(PropertiesService.getScriptProperties().getProperty(usageKey_(name, date || new Date()))) || 0;
}

/** Deletes usage counters older than `keepDays` (dailyMaintenance calls this). */
function usagePrune_(keepDays) {
  const props = PropertiesService.getScriptProperties();
  const cutoff = Utilities.formatDate(new Date(Date.now() - (keepDays || 7) * 86400000), tz_(), 'yyyyMMdd');
  Object.keys(props.getProperties()).forEach(k => {
    const m = /^USAGE_.+_(\d{8})$/.exec(k);
    if (m && m[1] < cutoff) props.deleteProperty(k);
  });
}

function usageKey_(name, date) {
  return 'USAGE_' + name + '_' + Utilities.formatDate(date, tz_(), 'yyyyMMdd');
}
