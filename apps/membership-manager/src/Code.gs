/** AKcelerateHQ Gym & Studio Membership Manager — consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

/**
 * Config.gs — configuration and branding for AKcelerateHQ Gym & Studio Membership Manager.
 */

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Gym & Studio Membership Manager',
  MENU_LABEL: 'Gym & Studio',

  BRAND: Object.freeze({
    COMPANY_NAME: '',
    COLOR: '#059669',
    LOGO_URL: '',
    LOCALE: 'en-IN',
    CURRENCY: 'INR',
    SUPPORT_EMAIL: ''
  }),

  AUTH_MODE: 'google',
  HOME_PAGE: 'Index',
  SPREADSHEET_ID: '',

  DEFAULT_COUNTRY_CODE: '91',
  NATIONAL_NUMBER_LENGTH: 10,

  LOG_SHEET: '_Logs',
  LOG_MAX_ROWS: 5000,
  JOBS_SHEET: '_Jobs',
  INBOX_SHEET: '_Inbox',
  USERS_SHEET: '_Users',
  ASSETS_SHEET: '_Assets',

  ROLES: ['none', 'customer', 'viewer', 'editor', 'admin'],
  DEFAULT_ROLE: 'none',

  BOOTSTRAP_ADMINS: [],

  LOG_TO_SHEET: true,
  LOG_USER_EMAIL: false
});

function getSecret_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    throw new AppError('CONFIG', 'Missing Script Property "' + key + '". Add it in Project Settings → Script properties.');
  }
  return value;
}

function getSetting_(key, fallback) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  return value === null || value === '' ? (fallback === undefined ? '' : fallback) : value;
}

function authMode_() {
  const mode = String(getSetting_('AUTH_MODE', APP.AUTH_MODE || 'google')).trim().toLowerCase();
  if (mode !== 'password' && mode !== 'both') return 'google';
  return typeof AccountsModule !== 'undefined' ? mode : 'google';
}

let SPREADSHEET_CACHE_ = null;

function getSpreadsheet_() {
  if (SPREADSHEET_CACHE_) return SPREADSHEET_CACHE_;
  const id = APP.SPREADSHEET_ID || getSetting_('SPREADSHEET_ID', '');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new AppError('CONFIG', 'No spreadsheet available. Bind the script to a spreadsheet or set APP.SPREADSHEET_ID.');
  }
  SPREADSHEET_CACHE_ = ss;
  return ss;
}

function tz_() {
  try {
    return Session.getScriptTimeZone() || 'Asia/Kolkata';
  } catch (e) {
    return 'Asia/Kolkata';
  }
}

function kitModules_() {
  return [
    typeof OpsModule !== 'undefined' ? OpsModule : null,
    typeof PaymentsModule !== 'undefined' ? PaymentsModule : null,
    typeof PeopleModule !== 'undefined' ? PeopleModule : null,
    typeof SettingsModule !== 'undefined' ? SettingsModule : null,
    typeof NotificationsModule !== 'undefined' ? NotificationsModule : null,
    typeof PortalModule !== 'undefined' ? PortalModule : null,
    typeof InventoryModule !== 'undefined' ? InventoryModule : null,
    typeof AnalyticsModule !== 'undefined' ? AnalyticsModule : null,
    typeof CampaignsModule !== 'undefined' ? CampaignsModule : null,
    typeof FormsModule !== 'undefined' ? FormsModule : null,
    typeof AccountsModule !== 'undefined' ? AccountsModule : null,
    typeof MembershipModule !== 'undefined' ? MembershipModule : null
  ].filter(Boolean);
}

const PAGES = {
  Index: { title: '', minRole: 'none' }
};
// ============================================================================
// MODULE: Utils.gs
// ============================================================================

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


// ============================================================================
// MODULE: Branding.gs
// ============================================================================

/**
 * Branding.gs — the company details every page, email and document shows, so
 * one code base can be re-branded for any company without code changes.
 *
 * Where each value comes from (the first one that is set wins):
 *   1. Script Properties SETTING_* — what admins save in Settings (modules/Settings.gs)
 *   2. APP.NAME and APP.BRAND in Config.gs — defaults (tools/create-app.mjs writes them)
 *
 * Script Properties read here (all optional): SETTING_APP_NAME, SETTING_BUSINESS_NAME,
 * SETTING_COMPANY_ADDRESS, SETTING_TAX_ID, SETTING_SUPPORT_EMAIL, SETTING_LOCALE,
 * SETTING_CURRENCY, SETTING_BRAND_COLOR, SETTING_LOGO_URL, SETTING_LOGO_ASSET
 * (set by saveLogo; its value only changes so caches refresh).
 *
 * Uploaded logo: PNG, JPEG or WebP up to 48 KB, stored base64 in the internal
 * sheet _Assets in 20,000-character chunks (the Docs Editors help gives 32,000
 * characters per cell), so it needs the spreadsheet scope only — DriveApp would
 * need the full Drive scope. Pages get it as a data: URI. SVG is refused because
 * an SVG file can carry script.
 *
 * Caching: the resolved branding is cached for 10 minutes. Settings → Save clears the
 * cache at once; a SETTING_* property edited by hand in Project Settings shows up
 * within 10 minutes (or run Branding.invalidate() from the editor).
 *
 * Every value is re-checked on read: colour, locale, currency and logo URL end up
 * in CSS, Intl formatters and <img src>, so a bad property must not break pages.
 */
const BRAND_CACHE_KEY = 'brand:v1';
const BRAND_LOGO = {
  MAX_BYTES: 48 * 1024, // base64 of 48 KB + the other fields stays under CacheService's 100 KB per value
  CHUNK: 20000,
  KEY: 'logo',
  TYPES: {
    'image/png': [0x89, 0x50, 0x4e, 0x47],
    'image/jpeg': [0xff, 0xd8, 0xff],
    'image/webp': [0x52, 0x49, 0x46, 0x46] // "RIFF"; "WEBP" follows at byte 8 (checked in saveLogo)
  }
};
const ASSETS_HEADERS = ['key', 'mimeType', 'part', 'data', 'updatedAt'];
const BRAND_PATTERNS = {
  color: /^#[0-9a-fA-F]{6}$/,
  locale: /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/, // en-IN, fr-FR, zh-Hans-CN, es-419
  currency: /^[A-Z]{3}$/,
  url: /^https:\/\/[^\s"'<>]+$/i
};

const Branding = {
  /**
   * The resolved branding (client-safe: no secrets), cached for 10 minutes.
   * @return {{appName:string, companyName:string, companyAddress:string, taxId:string,
   *   supportEmail:string, locale:string, currency:string, color:string, logoUrl:string, logo:string}}
   */
  get: function () {
    const cache = CacheService.getScriptCache();
    const hit = safeJsonParse_(cache.get(BRAND_CACHE_KEY) || '', null);
    if (hit && hit.appName) return hit;

    const props = PropertiesService.getScriptProperties().getProperties();
    const d = APP.BRAND || {};
    const val = (prop, fallback) => {
      const v = Object.prototype.hasOwnProperty.call(props, prop) ? String(props[prop]).trim() : '';
      return v || String(fallback || '');
    };
    const valid = (value, pattern, fallback) => (pattern.test(value) ? value : fallback);
    const appName = val('SETTING_APP_NAME', APP.NAME);
    const brand = {
      appName: appName,
      companyName: val('SETTING_BUSINESS_NAME', d.COMPANY_NAME || appName),
      companyAddress: val('SETTING_COMPANY_ADDRESS', ''),
      taxId: val('SETTING_TAX_ID', ''),
      supportEmail: val('SETTING_SUPPORT_EMAIL', d.SUPPORT_EMAIL),
      locale: valid(val('SETTING_LOCALE', d.LOCALE), BRAND_PATTERNS.locale, 'en-US'),
      currency: valid(val('SETTING_CURRENCY', d.CURRENCY), BRAND_PATTERNS.currency, 'USD'),
      color: valid(val('SETTING_BRAND_COLOR', d.COLOR), BRAND_PATTERNS.color, '#0f766e'),
      logoUrl: valid(val('SETTING_LOGO_URL', d.LOGO_URL), BRAND_PATTERNS.url, ''),
      logo: ''
    };
    brand.logo = (props.SETTING_LOGO_ASSET ? this.logoDataUri_() : '') || brand.logoUrl;

    const json = JSON.stringify(brand);
    if (json.length < 95000) cache.put(BRAND_CACHE_KEY, json, 600);
    return brand;
  },

  /** Call after changing a SETTING_* property so pages pick it up now, not in 10 minutes. */
  invalidate: function () {
    CacheService.getScriptCache().remove(BRAND_CACHE_KEY);
  },

  /**
   * Stores an uploaded logo (replaces the previous one).
   * @param {string} mimeType image/png | image/jpeg | image/webp
   * @param {string} base64 file content without the "data:…;base64," prefix
   * @return {{bytes:number, mimeType:string}}
   */
  saveLogo: function (mimeType, base64) {
    const magic = Object.prototype.hasOwnProperty.call(BRAND_LOGO.TYPES, mimeType) ? BRAND_LOGO.TYPES[mimeType] : null;
    if (!magic) throw new AppError('VALIDATION', 'Use a PNG, JPEG or WebP image.', { logo: 'Use a PNG, JPEG or WebP image.' });
    const tooBig = 'The logo must be ' + Math.round(BRAND_LOGO.MAX_BYTES / 1024) + ' KB or smaller.';
    if (typeof base64 !== 'string' || !base64 || base64.length > Math.ceil(BRAND_LOGO.MAX_BYTES * 4 / 3) + 8) {
      throw new AppError('VALIDATION', tooBig, { logo: tooBig });
    }
    let bytes;
    try { bytes = Utilities.base64Decode(base64); } catch (e) { throw new AppError('VALIDATION', 'The file could not be read.', { logo: 'The file could not be read.' }); }
    if (!bytes.length || bytes.length > BRAND_LOGO.MAX_BYTES) throw new AppError('VALIDATION', tooBig, { logo: tooBig });
    const head = bytes.slice(0, 12).map(b => b & 0xff);
    const sniffed = magic.every((v, i) => head[i] === v) &&
      (mimeType !== 'image/webp' || String.fromCharCode.apply(null, head.slice(8, 12)) === 'WEBP');
    if (!sniffed) throw new AppError('VALIDATION', 'The file content does not match its type.', { logo: 'The file content does not match its type.' });

    // Canonical base64 (no whitespace, no prefix). The "b64:" prefix keeps a chunk that starts
    // with "+" or "=" from being read as a formula by setValues.
    const clean = Utilities.base64Encode(bytes);
    return Db.withLock_(() => {
      const sheet = ensureSheet_(APP.ASSETS_SHEET, ASSETS_HEADERS);
      this.deleteRows_(sheet, BRAND_LOGO.KEY);
      const now = new Date();
      const rows = [];
      for (let i = 0, part = 0; i < clean.length; i += BRAND_LOGO.CHUNK, part++) {
        rows.push([BRAND_LOGO.KEY, mimeType, part, 'b64:' + clean.slice(i, i + BRAND_LOGO.CHUNK), now]);
      }
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, ASSETS_HEADERS.length).setValues(rows);
      PropertiesService.getScriptProperties().setProperty('SETTING_LOGO_ASSET', BRAND_LOGO.KEY + ':' + now.getTime());
      this.invalidate();
      Log.info('branding', 'Logo uploaded', { bytes: bytes.length, mimeType: mimeType });
      return { bytes: bytes.length, mimeType: mimeType };
    });
  },

  /** Removes the uploaded logo; an APP.BRAND / SETTING_LOGO_URL logo shows again. */
  removeLogo: function () {
    return Db.withLock_(() => {
      const sheet = getSpreadsheet_().getSheetByName(APP.ASSETS_SHEET);
      if (sheet) this.deleteRows_(sheet, BRAND_LOGO.KEY);
      PropertiesService.getScriptProperties().deleteProperty('SETTING_LOGO_ASSET');
      this.invalidate();
      return { removed: true };
    });
  },

  logoDataUri_: function () {
    const sheet = getSpreadsheet_().getSheetByName(APP.ASSETS_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return '';
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, ASSETS_HEADERS.length).getValues()
      .filter(r => String(r[0]) === BRAND_LOGO.KEY)
      .sort((a, b) => Number(a[2]) - Number(b[2]));
    if (!rows.length) return '';
    const mime = String(rows[0][1]);
    if (!Object.prototype.hasOwnProperty.call(BRAND_LOGO.TYPES, mime)) return '';
    const data = rows.map(r => String(r[3]).replace(/^b64:/, '')).join('');
    return /^[A-Za-z0-9+/]+={0,2}$/.test(data) ? 'data:' + mime + ';base64,' + data : '';
  },

  deleteRows_: function (sheet, key) {
    for (let r = sheet.getLastRow(); r >= 2; r--) {
      if (String(sheet.getRange(r, 1).getValue()) === key) sheet.deleteRow(r);
    }
  }
};

/** Shorthand for Branding.get(). */
function getBranding_() {
  return Branding.get();
}

/**
 * The app name for titles and menus. Falls back to APP.NAME where the cache or
 * properties are unavailable (for example in a simple trigger without authorization).
 */
function appName_() {
  try {
    return Branding.get().appName || APP.NAME;
  } catch (e) {
    return APP.NAME;
  }
}

/**
 * The business's own name, for messages to its customers: the name saved in Settings (Script Property
 * SETTING_BUSINESS_NAME), else APP.BRAND.COMPANY_NAME, else `fallback` (e.g. 'our studio', 'us'). Never the
 * app's name: a business running a copied template must not send its customers someone else's name.
 * @param {string=} fallback
 * @return {string}
 */
function businessName_(fallback) {
  const saved = String(getSetting_('SETTING_BUSINESS_NAME', '') || '').trim();
  if (saved) return saved;
  const configured = String((APP.BRAND && APP.BRAND.COMPANY_NAME) || '').trim();
  return configured || fallback || 'our team';
}


// ============================================================================
// MODULE: Validate.gs
// ============================================================================

/**
 * Validate.gs — schema-driven input validation.
 *
 * A schema field looks like:
 *   { type: 'string', required: true, max: 120 }
 * Types: id, string, text, email, phone, url, number, integer, money,
 *        boolean, date, datetime, enum, json
 * Flags: required, readOnly (client cannot set), hidden (never sent to client),
 *        computed (formula column: never written), auto: 'create' | 'update',
 *        default (a value, or a function called at write time — e.g. the
 *        company currency from Branding.gs), min, max, pattern (RegExp), values (enum)
 *
 * Unknown input keys are dropped, so clients cannot mass-assign columns
 * that are not in the schema.
 */
const Validate = {
  /**
   * @param {Object} schema table schema (see templates/data/Schemas.gs)
   * @param {Object} input raw client input
   * @param {{mode: 'create'|'update'}} options
   * @return {Object} cleaned values keyed by field name
   * @throws {AppError} VALIDATION with details { field: message }
   */
  record: function (schema, input, options) {
    const mode = (options && options.mode) || 'create';
    const src = input && typeof input === 'object' ? input : {};
    const out = {};
    const errors = {};

    Object.keys(schema.fields).forEach(function (name) {
      const field = schema.fields[name];
      if (field.computed || field.auto || field.type === 'id') return;
      if (field.readOnly) {
        // Clients can never set read-only fields; on create they get their default.
        if (mode === 'create' && field.default !== undefined) out[name] = defaultValue_(field);
        return;
      }

      const present = Object.prototype.hasOwnProperty.call(src, name);
      if (!present) {
        if (mode === 'create') {
          if (field.default !== undefined) out[name] = defaultValue_(field);
          else if (field.required) errors[name] = 'Required.';
        }
        return;
      }

      const result = Validate.value(field, src[name]);
      if (result.error) errors[name] = result.error;
      else if (field.required && (result.value === '' || result.value === null)) errors[name] = 'Required.';
      else out[name] = result.value;
    });

    if (Object.keys(errors).length) {
      throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
    }
    return out;
  },

  /**
   * Validates and coerces one value. Empty input becomes '' (or null for
   * numbers/dates) so the cell is cleared.
   * @return {{value: *, error: (string|undefined)}}
   */
  value: function (field, raw) {
    const empty = raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '');
    const type = field.type || 'string';

    if (empty) {
      return { value: (type === 'number' || type === 'integer' || type === 'money' || type === 'date' || type === 'datetime') ? null : (type === 'boolean' ? false : '') };
    }

    switch (type) {
      case 'string':
      case 'text': {
        const s = String(raw).trim();
        const max = field.max || (type === 'text' ? 5000 : 500);
        if (s.length > max) return { error: 'Must be at most ' + max + ' characters.' };
        if (field.min && s.length < field.min) return { error: 'Must be at least ' + field.min + ' characters.' };
        if (field.pattern && !field.pattern.test(s)) return { error: field.patternMessage || 'Invalid format.' };
        return { value: s };
      }
      case 'email': {
        const s = String(raw).trim().toLowerCase();
        // Pragmatic check; full RFC 5322 validation is not worth it here.
        if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { error: 'Enter a valid email address.' };
        return { value: s };
      }
      case 'phone': {
        const p = normalizePhone_(raw);
        if (!p) return { error: 'Enter a valid phone number with country code.' };
        return { value: p };
      }
      case 'url': {
        const s = String(raw).trim();
        if (!/^https:\/\/[^\s]+$/i.test(s) || s.length > 2000) return { error: 'Enter an https:// URL.' };
        return { value: s };
      }
      case 'number':
      case 'integer':
      case 'money': {
        const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, ''));
        if (!isFinite(n)) return { error: 'Enter a number.' };
        if (type === 'integer' && Math.floor(n) !== n) return { error: 'Enter a whole number.' };
        if (field.min !== undefined && n < field.min) return { error: 'Must be ≥ ' + field.min + '.' };
        if (field.max !== undefined && n > field.max) return { error: 'Must be ≤ ' + field.max + '.' };
        return { value: type === 'money' ? Math.round(n * 100) / 100 : n };
      }
      case 'boolean':
        return { value: raw === true || raw === 'true' || raw === 'on' || raw === 1 || raw === '1' };
      case 'date':
      case 'datetime': {
        // Bare "yyyy-MM-dd" / "yyyy-MM-ddTHH:mm" from <input> = project time zone;
        // anything else (e.g. an ISO string with Z or an offset) is parsed as-is.
        const s = raw instanceof Date ? '' : String(raw).trim();
        const d = raw instanceof Date ? raw
          : /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(s) ? parseDateInput_(s) : new Date(s);
        if (!(d instanceof Date) || isNaN(d.getTime())) return { error: 'Enter a valid date.' };
        return { value: d };
      }
      case 'enum': {
        const s = String(raw);
        if ((field.values || []).indexOf(s) === -1) return { error: 'Choose one of: ' + (field.values || []).join(', ') + '.' };
        return { value: s };
      }
      case 'json': {
        try {
          const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
          JSON.parse(text);
          if (text.length > 45000) return { error: 'Too large to store in one cell.' };
          return { value: text };
        } catch (e) {
          return { error: 'Invalid JSON.' };
        }
      }
      default:
        return { error: 'Unsupported field type "' + type + '".' };
    }
  },

  /** Throws VALIDATION unless every name in `required` has a non-empty value. */
  requireFields: function (obj, required) {
    const errors = {};
    (required || []).forEach(function (name) {
      const v = obj ? obj[name] : undefined;
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) errors[name] = 'Required.';
    });
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Missing required fields.', errors);
  }
};

/** A field's default; functions run at write time, so they may read settings and other files. */
function defaultValue_(field) {
  return typeof field.default === 'function' ? field.default() : field.default;
}


// ============================================================================
// MODULE: Auth.gs
// ============================================================================

/**
 * Auth.gs — who is calling, and what may they do?
 *
 * Identity in Apps Script depends on the deployment (verified against the
 * Session reference, 2026-10-17):
 *  - Bound sidebars/dialogs and "Execute as: User accessing" web apps:
 *    Session.getActiveUser().getEmail() is the real user.
 *  - "Execute as: Me" web apps: the email is blank for most visitors unless
 *    they are in the same Google Workspace domain as the owner. Blank email
 *    = role 'none' here. If you need identity for outside users, deploy as
 *    "User accessing" or add your own sign-in (see skills/gas-auth-security).
 *  - Simple triggers and custom functions: never available.
 *
 * Roles are rows in the _Users sheet: email | role | active.
 * The role list and order come from APP.ROLES (lowest → highest).
 */
const AUTH_CACHE_KEY = 'auth:users:v1';
const AUTH_CACHE_SECONDS = 300;

const Auth = {
  /**
   * Who is calling. With password sign-in (modules/Accounts.gs, AUTH_MODE 'password' or
   * 'both') a valid session token from api()'s third argument identifies the user; in
   * 'password' mode the Google account is ignored. Roles always come from _Users.
   * @param {string=} sessionToken
   * @return {{email:string, role:string, via:string, sessionId:string=, mustChange:boolean=, sessionEnded:boolean=}}
   */
  context: function (sessionToken) {
    const mode = authMode_(); // 'google' unless Accounts.gs is in the project
    if (mode !== 'google' && sessionToken) {
      const s = AccountsModule.session_(String(sessionToken));
      if (s) return { email: s.email, role: this.roleFor(s.email), via: 'password', sessionId: s.id, mustChange: s.mustChange };
      if (mode === 'password') return { email: '', role: 'none', via: '', sessionEnded: true };
      const g = this.email_(); // 'both': an ended app session falls back to the Google account
      return { email: g, role: this.roleFor(g), via: g ? 'google' : '', sessionEnded: this.roleFor(g) === 'none' };
    }
    const email = mode === 'password' ? '' : this.email_();
    return { email: email, role: this.roleFor(email), via: email ? 'google' : '' };
  },

  /**
   * Throws unless ctx.role is at least `role`: UNAUTHENTICATED when signing in would
   * help (password sign-in on, nobody or an ended session), otherwise FORBIDDEN.
   */
  require: function (ctx, role) {
    if (!this.atLeast(ctx.role, role || 'none')) {
      if (authMode_() !== 'google' && (ctx.sessionEnded || !ctx.email || ctx.role === 'none')) {
        throw new AppError('UNAUTHENTICATED', ctx.sessionEnded ? 'Your session has ended. Sign in again.' : 'Sign in to continue.');
      }
      throw new AppError('FORBIDDEN', ctx.email ? 'Your account does not have access to this action.' : 'Sign in with an authorized Google account.');
    }
  },

  /**
   * True if `userRole` is at or above `requiredRole`. An unknown REQUIRED
   * role is a configuration error (fail closed); an unknown USER role ranks
   * below everything.
   */
  atLeast: function (userRole, requiredRole) {
    const needed = APP.ROLES.indexOf(requiredRole);
    if (needed === -1) throw new AppError('CONFIG', 'Unknown role "' + requiredRole + '" in configuration.');
    return APP.ROLES.indexOf(userRole) >= needed;
  },

  roleFor: function (email) {
    if (!email) return 'none';
    const e = email.toLowerCase();
    if (APP.BOOTSTRAP_ADMINS.map(x => String(x).toLowerCase()).indexOf(e) !== -1) return 'admin';
    const users = this.users_();
    const u = users[e];
    return u && u.active ? u.role : APP.DEFAULT_ROLE;
  },

  /** Call after editing _Users so changes apply immediately. */
  invalidate: function () {
    CacheService.getScriptCache().remove(AUTH_CACHE_KEY);
  },

  email_: function () {
    try {
      return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    } catch (e) {
      return '';
    }
  },

  /** { email: { role, active } } from the _Users sheet, cached for 5 minutes. */
  users_: function () {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(AUTH_CACHE_KEY);
    if (cached) { const parsed = safeJsonParse_(cached, null); if (parsed) return parsed; } // corrupt cache: rebuild from the sheet rather than throw on every request

    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(APP.USERS_SHEET);
    const map = {};
    if (sheet && sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues().forEach(row => {
        const email = String(row[0] || '').trim().toLowerCase();
        const role = String(row[1] || '').trim().toLowerCase();
        if (!email || APP.ROLES.indexOf(role) === -1) return;
        map[email] = { role: role, active: row[2] === true || String(row[2]).toLowerCase() === 'true' };
      });
    }
    const json = JSON.stringify(map);
    if (json.length < 90000) cache.put(AUTH_CACHE_KEY, json, AUTH_CACHE_SECONDS); // cache values max 100 KB
    return map;
  }
};


// ============================================================================
// MODULE: Log.gs
// ============================================================================

/**
 * Log.gs — structured logging to Cloud Logging (console.*) plus an optional
 * capped _Logs sheet that the in-app log viewer can read.
 *
 * Fixes vs. the original AppLogger:
 *  - Entries are buffered and written on flush() (Api.gs flushes after each
 *    request) instead of appendRow + getLastRow + deleteRows on every call.
 *  - Pruning runs only when the sheet exceeds the cap by a slack margin.
 *  - Secrets in details are redacted; user email is opt-in (APP.LOG_USER_EMAIL).
 *  - console.log/console.error output reaches the Executions page and, with a
 *    standard Cloud project, Cloud Logging.
 */
const LOG_HEADERS = ['timestamp', 'level', 'category', 'message', 'user', 'details'];
const LOG_PRUNE_SLACK = 500;
const LOG_SECRET_KEY = /token|secret|password|passwd|authorization|api[-_]?key|signature|cookie/i;

const Log = {
  buffer_: [],

  info: function (category, message, details) { this.write_('INFO', category, message, details); },
  warn: function (category, message, details) { this.write_('WARN', category, message, details); },

  /** @param {Error=} err */
  error: function (category, message, err, details) {
    const info = Object.assign({}, details || {});
    if (err) {
      info.error = String(err.message || err);
      if (err.code) info.code = err.code;
      if (err.stack && !(err instanceof AppError)) info.stack = String(err.stack).split('\n').slice(0, 6).join('\n');
    }
    this.write_('ERROR', category, message, info);
  },

  write_: function (level, category, message, details) {
    const safeDetails = details ? this.redact_(details) : null;
    const entry = { level: level, category: category, message: String(message), details: safeDetails };
    if (level === 'ERROR') console.error(entry);
    else if (level === 'WARN') console.warn(entry);
    else console.log(entry);

    if (!APP.LOG_TO_SHEET) return;
    let user = '';
    if (APP.LOG_USER_EMAIL) {
      try { user = Session.getActiveUser().getEmail() || ''; } catch (e) { user = ''; }
    }
    let text = safeDetails ? JSON.stringify(safeDetails) : '';
    if (text.length > 45000) text = text.slice(0, 45000) + '…'; // a cell holds at most 50,000 characters
    this.buffer_.push([new Date(), level, String(category), sanitizeCellValue_(String(message)), user, sanitizeCellValue_(text)]);
  },

  /**
   * Writes buffered entries. Uses one appendRow per entry: appendRow finds
   * the last row itself, so concurrent executions do not compute the same
   * target row (the docs do not promise atomicity; logs are best-effort).
   */
  flush: function () {
    if (!this.buffer_.length) return;
    const rows = this.buffer_;
    this.buffer_ = [];
    try {
      const sheet = ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
      rows.forEach(r => sheet.appendRow(r));
      const last = sheet.getLastRow();
      if (last - 1 > APP.LOG_MAX_ROWS + LOG_PRUNE_SLACK) {
        sheet.deleteRows(2, last - 1 - APP.LOG_MAX_ROWS);
      }
    } catch (e) {
      console.error('Log.flush failed', String(e && e.message));
    }
  },

  /** Latest entries for the log viewer, newest first. */
  recent: function (limit, level) {
    const sheet = getSpreadsheet_().getSheetByName(APP.LOG_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return [];
    const n = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 1000);
    const last = sheet.getLastRow();
    const start = Math.max(2, last - n * 3 + 1); // read extra rows so a level filter still fills the page
    const values = sheet.getRange(start, 1, last - start + 1, LOG_HEADERS.length).getValues();
    return values.reverse()
      .filter(r => !level || r[1] === level)
      .slice(0, n)
      .map(r => ({ timestamp: r[0], level: r[1], category: r[2], message: r[3], user: r[4], details: safeJsonParse_(r[5], r[5]) }));
  },

  redact_: function (value, depth) {
    const d = depth || 0;
    if (d > 4 || value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.slice(0, 50).map(v => this.redact_(v, d + 1));
    const out = {};
    Object.keys(value).forEach(k => {
      out[k] = LOG_SECRET_KEY.test(k) ? '[REDACTED]' : this.redact_(value[k], d + 1);
    });
    return out;
  }
};


// ============================================================================
// MODULE: Db.gs
// ============================================================================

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


// ============================================================================
// MODULE: Api.gs
// ============================================================================

/**
 * Api.gs — the ONLY server function the HTML client calls:
 *
 *   google.script.run.withSuccessHandler(...).api('records.list', { table: 'Customers', query: {...} })
 *
 * Why one dispatcher: every top-level function without a trailing underscore
 * is callable from any page this project serves (google.script.run), with the
 * deploying account's permissions when the web app runs "as me". Keeping one
 * public entry point plus an explicit route table makes the attack surface
 * reviewable. Helpers end with "_" (private: not callable from the client).
 *
 * Response envelope (always resolved, never thrown, so the client gets codes):
 *   { ok: true,  data: <client-safe value>, requestId }
 *   { ok: false, error: { code, message, details }, requestId }
 */
const API_ROUTES = {
  'session.get': {
    role: 'none',
    handler: (p, ctx) => ({ email: ctx.email, role: ctx.role, appName: appName_(), timeZone: tz_() })
  },

  // Generic CRUD over tables declared in SCHEMAS. Table-level and row-level
  // permissions come from each schema's `access` block (see Db.access_).
  'records.list': {
    role: 'none',
    handler: (p, ctx) => Db.query(requireTableName_(p.table), p.query || {}, ctx)
  },
  'records.get': {
    role: 'none',
    handler: (p, ctx) => {
      const rec = Db.get(requireTableName_(p.table), p.id, ctx);
      if (!rec) throw new AppError('NOT_FOUND', 'Record not found.');
      return rec;
    }
  },
  'records.create': {
    role: 'none',
    handler: (p, ctx) => Db.create(requireTableName_(p.table), p.record, ctx)
  },
  'records.update': {
    role: 'none',
    handler: (p, ctx) => Db.update(requireTableName_(p.table), p.id, p.patch, ctx, { expectedUpdatedAt: p.expectedUpdatedAt })
  },
  'records.delete': {
    role: 'none',
    handler: (p, ctx) => Db.remove(requireTableName_(p.table), p.id, ctx)
  },
  'records.bulkUpdate': {
    role: 'none',
    handler: (p, ctx) => Db.bulkUpdate(requireTableName_(p.table), p.ids, p.patch, ctx)
  },
  'records.bulkDelete': {
    role: 'none',
    handler: (p, ctx) => Db.bulkRemove(requireTableName_(p.table), p.ids, ctx)
  },
  'records.import': {
    role: 'none',
    handler: (p, ctx) => Db.importRows(requireTableName_(p.table), p.rows, ctx, p.offset)
  },
  'records.export': {
    role: 'viewer',
    handler: (p, ctx) => {
      const name = requireTableName_(p.table);
      const result = Db.query(name, Object.assign({}, p.query || {}, { page: 1, pageSize: 500 }), ctx);
      const fields = Object.keys(SCHEMAS[name].fields).filter(f => !SCHEMAS[name].fields[f].hidden);
      return { filename: name + '-' + formatDate_(new Date(), 'yyyyMMdd-HHmm') + '.csv', csv: toCsv_(fields, result.rows), truncated: result.total > result.rows.length };
    }
  },

  // Background jobs (Jobs.gs). Only job types (JOB_HANDLERS / APP_JOB_HANDLERS) with
  // `clientCanStart: true` can be started from the UI.
  'jobs.start': { role: 'editor', handler: (p, ctx) => optionalModule_('Jobs').enqueue(p.type, p.params || {}, ctx, { fromClient: true }) },
  'jobs.get': { role: 'viewer', handler: (p) => optionalModule_('Jobs').get(p.id) },
  'jobs.list': { role: 'viewer', handler: (p) => optionalModule_('Jobs').list(p.limit) },
  'jobs.cancel': { role: 'editor', handler: (p) => optionalModule_('Jobs').cancel(p.id) },

  // Operations
  'logs.recent': { role: 'admin', handler: (p) => Log.recent(p.limit, p.level) },
  'triggers.list': { role: 'admin', handler: () => optionalModule_('Triggers').list() },
  'triggers.install': { role: 'admin', handler: () => optionalModule_('Triggers').installAll() },

  // Automations (Triggers.gs): the jobs the app does by itself, run inside one hourly trigger; the ⚡ panel
  // (shared/ui/automations.js) turns them on and off, times them, runs them now and shows Google's limits.
  'automations.list': { role: 'admin', handler: () => optionalModule_('Automations').list() },
  'automations.save': { role: 'admin', handler: (p) => optionalModule_('Automations').save(p) },
  'automations.run': { role: 'admin', handler: (p) => optionalModule_('Automations').runNow(p) },
  'automations.scheduler': { role: 'admin', handler: (p) => optionalModule_('Automations').setScheduler(p) }
};

/**
 * Jobs.gs, Triggers.gs and DriveFiles.gs are optional; their routes explain what's missing
 * instead of failing with INTERNAL. (Top-level const names are not properties of the global
 * object, so each module needs its own typeof check.) Automations lives in Triggers.gs.
 */
function optionalModule_(name) {
  const found = name === 'Jobs' ? (typeof Jobs !== 'undefined' ? Jobs : null)
    : name === 'Triggers' ? (typeof Triggers !== 'undefined' ? Triggers : null)
    : name === 'Automations' ? (typeof Automations !== 'undefined' ? Automations : null)
    : name === 'DriveFiles' ? (typeof DriveFiles !== 'undefined' ? DriveFiles : null) : null;
  if (!found) throw new AppError('CONFIG', (name === 'Automations' ? 'Triggers' : name) + '.gs is not part of this project.');
  return found;
}

/**
 * Public entry point for google.script.run.
 * @param {string} action key of API_ROUTES
 * @param {Object=} payload
 * @param {string=} sessionToken password sign-in only (modules/Accounts.gs); gasRun() sends it.
 *   There are no cookies in HtmlService, so the token travels with every call.
 */
function api(action, payload, sessionToken) {
  return handleRequest_(action, payload, null, sessionToken);
}

/** Shared by api() and any JSON endpoint in doPost. */
function handleRequest_(action, payload, ctxOverride, sessionToken) {
  const requestId = Utilities.getUuid().slice(0, 8);
  const started = Date.now();
  let ctx = null;
  try {
    const route = getRoute_(action);
    if (!route) throw new AppError('NOT_FOUND', 'Unknown action.');
    ctx = ctxOverride || Auth.context(typeof sessionToken === 'string' ? sessionToken : '');
    // A temporary password must be replaced before anything else (auth.* routes stay open).
    if (ctx.mustChange && String(action).indexOf('auth.') !== 0) {
      throw new AppError('UNAUTHENTICATED', 'Choose a new password to continue.', { mustChange: true });
    }
    Auth.require(ctx, route.role);
    const data = route.handler(payload && typeof payload === 'object' ? payload : {}, ctx);
    const ms = Date.now() - started;
    if (ms > 10000) Log.warn('api', action + ' was slow', { ms: ms, requestId: requestId });
    return { ok: true, data: toClientSafe_(data), requestId: requestId };
  } catch (caught) {
    let err = caught;
    // Db refuses an anonymous caller with FORBIDDEN; with password sign-in on, the useful answer is "sign in".
    if (err instanceof AppError && err.code === 'FORBIDDEN' && ctx && !ctx.email && !ctxOverride && authMode_() !== 'google') {
      err = new AppError('UNAUTHENTICATED', ctx.sessionEnded ? 'Your session has ended. Sign in again.' : 'Sign in to continue.');
    }
    const known = err instanceof AppError;
    if (!known || err.code === 'INTERNAL' || err.code === 'CONFIG' || err.code === 'UPSTREAM') {
      Log.error('api', String(action) + ' failed', err, { requestId: requestId });
    }
    return {
      ok: false,
      error: {
        code: known ? err.code : 'INTERNAL',
        // Unknown errors may contain internals (sheet names, stack): show a reference instead.
        message: known ? err.message : 'Something went wrong on the server. Reference: ' + requestId,
        details: known ? toClientSafe_(err.details) : null
      },
      requestId: requestId
    };
  } finally {
    Log.flush();
  }
}

/**
 * Core routes, then the project's APP_ROUTES (templates/data/AppRoutes.gs),
 * then routes of feature modules (templates/modules/*, listed by
 * kitModules_ in Config.gs). Resolved at call time, so file order does not
 * matter. Keys must be unique across all of them (tests check this).
 */
function getRoute_(action) {
  if (typeof action !== 'string') return null;
  const has = (obj) => obj && Object.prototype.hasOwnProperty.call(obj, action);
  if (has(API_ROUTES)) return API_ROUTES[action];
  if (typeof APP_ROUTES !== 'undefined' && has(APP_ROUTES)) return APP_ROUTES[action];
  const mod = kitModules_().filter(m => has(m.routes))[0];
  return mod ? mod.routes[action] : null;
}

function requireTableName_(name) {
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SCHEMAS, name) || SCHEMAS[name].internal) {
    throw new AppError('NOT_FOUND', 'Unknown table.');
  }
  return name;
}


// ============================================================================
// MODULE: Triggers.gs
// ============================================================================

/**
 * Triggers.gs — declare triggers once, install them idempotently; and the automations the hourly one runs.
 *
 * Verified behaviour (developers.google.com, checked 2026-10-17):
 *  - 20 triggers per user per script.
 *  - everyMinutes(n): n must be 1, 5, 10, 15 or 30.
 *  - atHour(h) runs at a randomized time within that hour (consistent day
 *    to day); nearMinute(m) is ±15 minutes. Default zone = script time zone
 *    (appsscript.json), not UTC.
 *  - Installable triggers run as the account that created them, and an
 *    account cannot see triggers created by another account. Install from
 *    ONE "service" account, or each editor who runs installAll gets copies.
 *  - Script edits/API writes do not fire onEdit; only human edits do.
 *  - Triggers total runtime: 90 min/day consumer, 6 h/day Workspace.
 *
 * Every daily, weekly and monthly job of an app runs inside ONE hourly trigger, runAutomations (Automations,
 * below), so an app needs one trigger however many jobs it has (plus runJobs and processInbox where those modules
 * are part of it).
 */
const TRIGGER_SPECS = [
  { handler: 'runJobs', type: 'minutes', every: 5 },
  { handler: 'processInbox', type: 'minutes', every: 5 },
  { handler: 'runAutomations', type: 'hours', every: 1 }
  // { handler: 'onFormSubmitInstalled', type: 'formSubmit' },
  // { handler: 'onEditInstalled', type: 'edit' },
  // { handler: 'onOpenInstalled', type: 'open' },
  // A daily, weekly or monthly job is a feature module's automation (see Automations), not a trigger of its own.
];

const ALLOWED_MINUTES = [1, 5, 10, 15, 30];

const Triggers = {
  /**
   * Installs this account's triggers (triggerSpecs_): removes its triggers for every handler the app manages,
   * including the daily ones jobs had before they ran inside runAutomations, and creates them again. Google's 20
   * triggers per person per app are checked first, so a refusal changes nothing. Safe to run repeatedly.
   */
  installAll: function () {
    const specs = this.triggerSpecs_();
    specs.forEach(spec => { if (spec.type === 'minutes' && ALLOWED_MINUTES.indexOf(spec.every) === -1) throw new AppError('CONFIG', 'everyMinutes must be one of ' + ALLOWED_MINUTES.join(', ') + ' (' + spec.handler + ')'); });
    const managed = this.managedHandlers_();
    const existing = ScriptApp.getProjectTriggers();
    const replaced = existing.filter(t => managed.indexOf(t.getHandlerFunction()) !== -1);
    if (existing.length - replaced.length + specs.length > 20) {
      throw new AppError('CONFIG', 'Installing would exceed 20 triggers for this account. Remove unused triggers first.');
    }
    replaced.forEach(t => ScriptApp.deleteTrigger(t));
    specs.forEach(spec => this.create_(spec));
    const skipped = this.allSpecs_().filter(s => !this.has_(s.handler)).map(s => s.handler);
    Log.info('triggers', 'Installed ' + specs.length + ' trigger' + (specs.length === 1 ? '' : 's'), skipped.length ? { skippedMissingHandlers: skipped } : undefined);
    return this.list();
  },

  /** TRIGGER_SPECS plus the triggers of included feature modules (kitModules_ in Config.gs). */
  allSpecs_: function () {
    const out = TRIGGER_SPECS.slice();
    kitModules_().forEach(m => (m.triggers || []).forEach(s => { if (!out.some(x => x.handler === s.handler)) out.push(s); }));
    return out;
  },

  /**
   * The schedule: specs whose handler function exists in this project. A trigger for a function that is not there
   * (e.g. runJobs without Jobs.gs) would fail on every run, so it is not installed. Top-level function declarations
   * are properties of the global object in Apps Script's V8 runtime. A module's daily or weekly job is part of the
   * schedule, but runs inside runAutomations (triggerSpecs_ leaves it out).
   */
  specs_: function () {
    return this.allSpecs_().filter(s => this.has_(s.handler));
  },

  /** The triggers to create: the schedule without the jobs that run inside runAutomations. */
  triggerSpecs_: function () {
    const inside = this.has_('runAutomations') ? Automations.handlers_() : [];
    return this.specs_().filter(s => inside.indexOf(s.handler) === -1);
  },

  /** Every handler this app's triggers may name, today's and earlier ones: installAll replaces them. */
  managedHandlers_: function () {
    const out = this.allSpecs_().map(s => s.handler).concat(AUTOMATION_HOUSEKEEPING);
    Automations.handlers_().forEach(h => { if (out.indexOf(h) === -1) out.push(h); });
    return out;
  },

  has_: function (handler) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    return typeof g[handler] === 'function';
  },

  /** Removes every trigger this account owns for this project. */
  removeAll: function () {
    ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
    return [];
  },

  /** Summary for the automation control center UI (current account only). */
  list: function () {
    const specs = this.allSpecs_();
    const inside = Automations.handlers_();
    return ScriptApp.getProjectTriggers().map(t => {
      const handler = t.getHandlerFunction();
      const spec = specs.filter(s => s.handler === handler)[0] || null;
      return {
        id: t.getUniqueId(),
        handler: handler,
        eventType: String(t.getEventType()),
        source: String(t.getTriggerSource()),
        schedule: inside.indexOf(handler) !== -1 ? 'An older trigger: this job runs inside the hourly automations now (Set up the app removes it)'
          : spec ? this.describe_(spec) : 'Not in TRIGGER_SPECS (created elsewhere)'
      };
    });
  },

  create_: function (spec) {
    const b = ScriptApp.newTrigger(spec.handler);
    switch (spec.type) {
      case 'minutes':
        if (ALLOWED_MINUTES.indexOf(spec.every) === -1) throw new AppError('CONFIG', 'everyMinutes must be one of ' + ALLOWED_MINUTES.join(', '));
        return b.timeBased().everyMinutes(spec.every).create();
      case 'hours':
        return b.timeBased().everyHours(spec.every || 1).create();
      case 'daily': {
        const t = b.timeBased().everyDays(spec.every || 1).atHour(spec.atHour || 0);
        if (spec.nearMinute !== undefined) t.nearMinute(spec.nearMinute);
        return (spec.timeZone ? t.inTimezone(spec.timeZone) : t).create();
      }
      case 'weekly': {
        const t = b.timeBased().onWeekDay(ScriptApp.WeekDay[spec.weekDay || 'MONDAY']).atHour(spec.atHour || 0);
        return (spec.timeZone ? t.inTimezone(spec.timeZone) : t).create();
      }
      case 'edit':
        return b.forSpreadsheet(getSpreadsheet_()).onEdit().create();
      case 'change':
        return b.forSpreadsheet(getSpreadsheet_()).onChange().create();
      case 'open':
        return b.forSpreadsheet(getSpreadsheet_()).onOpen().create();
      case 'formSubmit':
        // Spreadsheet-bound form submit (the form must link to this spreadsheet).
        return b.forSpreadsheet(getSpreadsheet_()).onFormSubmit().create();
      default:
        throw new AppError('CONFIG', 'Unknown trigger type "' + spec.type + '".');
    }
  },

  describe_: function (s) {
    switch (s.type) {
      case 'minutes': return 'Every ' + s.every + ' min';
      case 'hours': return 'Every ' + (s.every || 1) + ' h';
      case 'daily': return 'Daily, ' + (s.atHour || 0) + ':00–' + (s.atHour || 0) + ':59 (' + (s.timeZone || tz_()) + ')';
      case 'weekly': return 'Weekly on ' + (s.weekDay || 'MONDAY') + ', ' + (s.atHour || 0) + ':00–' + (s.atHour || 0) + ':59';
      default: return 'On ' + s.type;
    }
  }
};

/** Menu / editor entry point. */
function installTriggers() {
  requireOwnerOrAdmin_();
  return Triggers.installAll();
}

/**
 * Guard for the editor and menu entry points (setupDatabase, seedSampleData, installTriggers).
 * Every top-level function without a trailing "_" can also be called from any page this
 * project serves (google.script.run), so a web-app visitor could otherwise run them, and in an
 * "execute as me" web app they would run with the owner's permissions.
 * Allowed: the account the script runs as (the owner in the editor or the spreadsheet menu,
 * where both Session users are the same person), or a signed-in admin.
 */
function requireOwnerOrAdmin_() {
  const caller = Auth.email_();
  if (caller && caller === effectiveEmail_()) return;
  if (caller && Auth.roleFor(caller) === 'admin') return;
  throw new AppError('FORBIDDEN', 'Only the app owner or an admin can run this.');
}

/** The account the script runs as ('' when Google does not say). */
function effectiveEmail_() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

/** Daily housekeeping: trims old finished jobs and processed inbox rows. */
function dailyMaintenance() {
  const started = Date.now();
  try {
    usagePrune_(7);
    // Jobs.gs and Webhook.gs are optional modules.
    if (typeof JOBS_HEADERS !== 'undefined') {
      pruneSheetRows_(APP.JOBS_SHEET, JOBS_HEADERS, 'status', [JOB_STATUS.DONE, JOB_STATUS.FAILED, JOB_STATUS.CANCELLED], 'updatedAt', 30);
    }
    // processInbox addresses rows by position while it holds its lease; never shift rows under it.
    if (typeof INBOX_HEADERS !== 'undefined' && !isLeaseActive_('inbox')) {
      pruneSheetRows_(APP.INBOX_SHEET, INBOX_HEADERS, 'status', ['DONE', 'DUPLICATE', 'IGNORED'], 'receivedAt', 14);
    }
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Deletes rows whose status is in `statuses` and whose date column is older
 * than `days`, by rewriting the kept rows in one block (no per-row deletes).
 */
function pruneSheetRows_(sheetName, headers, statusField, statuses, dateField, days) {
  Db.withLock_(() => {
    const sheet = getSpreadsheet_().getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return;
    const cutoff = Date.now() - days * 86400000;
    const si = headers.indexOf(statusField);
    const di = headers.indexOf(dateField);
    const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length);
    const rows = range.getValues();
    const keep = rows.filter(r => {
      const d = r[di] instanceof Date ? r[di].getTime() : new Date(r[di]).getTime();
      return statuses.indexOf(r[si]) === -1 || !(d < cutoff);
    });
    if (keep.length === rows.length) return;
    range.clearContent();
    if (keep.length) sheet.getRange(2, 1, keep.length, headers.length).setValues(keep.map(r => r.map(sanitizeCellValue_)));
    Log.info('maintenance', 'Pruned ' + (rows.length - keep.length) + ' rows from ' + sheetName);
  });
}

// ------------------------------------------------------------------ automations

/**
 * Automations: the jobs an app does by itself (a morning briefing, this month's rent, reminders…), which an admin
 * turns on and off, times and runs from the web app (page script shared/ui/automations.js; routes automations.* in
 * Api.gs, admin only). All of them run inside ONE hourly trigger, runAutomations: turning more of them on never
 * uses more of Google's 20 triggers per person per app.
 *
 * Where they come from (resolved at call time, so file order does not matter):
 *  - the product's APP_AUTOMATIONS (its own section, AppAutomations.gs, like APP_ROUTES), then a feature module's
 *    `automations`, each a list of [{
 *      id, title, description,
 *      schedule: 'hourly' | 'daily' | 'weekly' | 'monthly'; hour: 0–23 in the business time zone;
 *      day: weekly 1 (Monday) … 7 (Sunday), monthly 1–28;
 *      audience: 'team' (the default) | 'customers' (it sends messages to customers) | 'data' (it changes records);
 *      on: the default (true, but false for audience 'customers': an admin turns those on);
 *      and what it does, one of: run: function () { … return what happened } (called without `this`);
 *      handler: 'publicFunctionName'; watch: { … } (records whose date is coming up or has gone by, sent to the
 *      team as one notification: see watch_) }];
 *  - a feature module's daily or weekly `triggers` (the older way): each one runs here as an automation, unless an
 *    automation names its handler;
 *  - housekeeping (the framework's daily clean-up), always on.
 * An admin's choices are kept in the Script Property AUTOMATION_<id> ({on, hour, day}) and the last runs in
 * AUTOMATION_LAST_<id>; the Script Property AUTOMATIONS = off pauses them all but housekeeping.
 * Due: on its day (every day; its weekday; its day of the month) at or after its hour, once; hourly ones once an
 * hour. One that failed is tried again at the next checks, 3 times in all, then the admins are told. None starts
 * after 4 of the 6 minutes Google allows one run: the rest run at the next check.
 */
const AUTOMATION_HOUSEKEEPING = ['dailyMaintenance', 'pruneSessions', 'pruneNotifications'];
const AUTOMATION_BUDGET_MS = 4 * 60 * 1000;
const AUTOMATION_TRIES = 3;
const AUTOMATION_WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const AUTOMATION_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const Automations = {
  /** Every automation of this app, housekeeping first (what each one is; an admin's choices are in settings_). */
  all_: function () {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const out = [this.define_({
      id: 'housekeeping', system: true, title: 'Housekeeping', audience: 'data', schedule: 'daily', hour: 3,
      description: 'Removes ended sign-in sessions, old read notifications and old usage counts. Always on.',
      handlers: AUTOMATION_HOUSEKEEPING.filter(h => typeof g[h] === 'function')
    })];
    const named = {};
    const mods = kitModules_();
    const declared = [typeof APP_AUTOMATIONS !== 'undefined' && Array.isArray(APP_AUTOMATIONS) ? APP_AUTOMATIONS : []]
      .concat(mods.map(m => m.automations || []));
    declared.forEach(list => list.forEach(a => {
      if (!a || !a.id || out.some(x => x.id === String(a.id))) return;
      out.push(this.define_(a));
      if (a.handler) named[a.handler] = true;
    }));
    mods.forEach(m => (m.triggers || []).forEach(s => {
      if ((s.type !== 'daily' && s.type !== 'weekly') || named[s.handler] || AUTOMATION_HOUSEKEEPING.indexOf(s.handler) !== -1) return;
      if (typeof g[s.handler] !== 'function') return;
      named[s.handler] = true;
      const weekDay = String(s.weekDay || 'MONDAY');
      out.push(this.define_({
        id: s.handler.replace(/_$/, ''), handler: s.handler, title: this.titleFor_(s.handler), schedule: s.type, hour: s.atHour,
        day: s.type === 'weekly' ? AUTOMATION_WEEKDAYS.indexOf(weekDay.charAt(0) + weekDay.slice(1).toLowerCase()) : undefined
      }));
    }));
    return out;
  },

  /** The public functions that run inside runAutomations (so they need no trigger of their own). */
  handlers_: function () {
    return this.all_().reduce((acc, a) => acc.concat(a.handlers), []);
  },

  define_: function (a) {
    const schedule = ['hourly', 'daily', 'weekly', 'monthly'].indexOf(a.schedule) !== -1 ? a.schedule : 'daily';
    const audience = ['team', 'customers', 'data'].indexOf(a.audience) !== -1 ? a.audience : 'team';
    return {
      id: String(a.id),
      title: String(a.title || a.id),
      description: String(a.description || ''),
      schedule: schedule,
      audience: audience,
      system: !!a.system,
      hour: this.int_(a.hour, 0, 23, 8),
      day: schedule === 'weekly' ? this.int_(a.day, 1, 7, 1) : schedule === 'monthly' ? this.int_(a.day, 1, 28, 1) : null,
      on: a.on === undefined ? audience !== 'customers' : !!a.on,
      run: typeof a.run === 'function' ? a.run : null,
      watch: a.watch && typeof a.watch === 'object' ? a.watch : null,
      handlers: a.handlers ? a.handlers.slice() : (a.handler ? [a.handler] : [])
    };
  },

  int_: function (v, min, max, fallback) {
    const n = Number(v);
    return v !== null && v !== undefined && v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  },

  titleFor_: function (handler) {
    const known = {
      appointmentReminders: 'Appointment reminders', invoiceOverdueReminders: 'Overdue invoice reminders',
      markOverduePayments: 'Mark overdue payments', enquiryFollowupReminders: 'Enquiry follow-up reminders',
      leadFollowupReminders: 'Lead follow-up reminders'
    };
    if (known[handler]) return known[handler];
    if (/DailyDigest_?$/.test(handler)) return 'Morning briefing';
    return String(handler).replace(/_$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, c => c.toUpperCase());
  },

  /** An admin's choices for one automation, over its defaults. */
  settings_: function (a) {
    const saved = a.system ? {} : (safeJsonParse_(PropertiesService.getScriptProperties().getProperty('AUTOMATION_' + a.id), {}) || {});
    return {
      on: a.system ? true : (typeof saved.on === 'boolean' ? saved.on : a.on),
      hour: this.int_(saved.hour, 0, 23, a.hour),
      day: a.day === null ? null : this.int_(saved.day, 1, a.schedule === 'weekly' ? 7 : 28, a.day)
    };
  },

  last_: function (a) {
    return safeJsonParse_(PropertiesService.getScriptProperties().getProperty('AUTOMATION_LAST_' + a.id), {}) || {};
  },

  paused_: function () {
    return String(PropertiesService.getScriptProperties().getProperty('AUTOMATIONS') || 'on').trim().toLowerCase() === 'off';
  },

  /** This hour, in the business's time zone. */
  now_: function () {
    const d = new Date();
    const day = Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
    const hour = Number(Utilities.formatDate(d, tz_(), 'HH'));
    const p = day.split('-').map(Number);
    const sundayFirst = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
    return {
      day: day, hour: hour, slot: day + ' ' + (hour < 10 ? '0' : '') + hour,
      weekday: sundayFirst === 0 ? 7 : sundayFirst, dom: p[2], daysInMonth: new Date(Date.UTC(p[0], p[1], 0)).getUTCDate()
    };
  },

  /** Is this its day and hour (not yet asking whether it already ran)? */
  onTime_: function (a, s, now) {
    if (a.schedule === 'hourly') return true;
    if (now.hour < s.hour) return false;
    if (a.schedule === 'weekly') return now.weekday === s.day;
    if (a.schedule === 'monthly') return now.dom === Math.min(s.day, now.daysInMonth);
    return true;
  },

  /** Due at this check: on, on time, and not done this period (a failed run is tried again, 3 times in all). */
  isDue_: function (a, s, now, last) {
    if (!s.on || !this.onTime_(a, s, now)) return false;
    const period = a.schedule === 'hourly' ? now.slot : now.day;
    if (!last || last.period !== period) return true;
    return last.ok === false && (Number(last.tries) || 1) < AUTOMATION_TRIES;
  },

  /** The hourly run: every automation that is due, within the run's time budget and the day's trigger allowance. */
  runDue_: function () {
    if (!acquireLease_('AUTOMATIONS_RUN', 10 * 60 * 1000)) return { ran: 0, reason: 'busy' };
    const started = Date.now();
    const out = { ran: 0, reason: '' };
    try {
      PropertiesService.getScriptProperties().setProperty('AUTOMATIONS_LAST_CHECK', new Date().toISOString());
      const paused = this.paused_();
      const now = this.now_();
      const runtime = this.runtime_();
      const list = this.all_();
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (paused && !a.system) continue;
        if (!this.isDue_(a, this.settings_(a), now, this.last_(a).scheduled)) continue;
        if (Date.now() - started > AUTOMATION_BUDGET_MS) { out.reason = 'time_budget'; break; } // the rest run at the next check
        if (!a.system && runtime.limitMs - runtime.usedMs - (Date.now() - started) < 5 * 60 * 1000) {
          out.reason = 'daily_runtime'; // the day's allowance is nearly used: keep the rest for housekeeping
          continue;
        }
        this.runOne_(a, 'schedule', now);
        out.ran++;
      }
      if (paused && !out.reason) out.reason = 'paused';
    } finally {
      releaseLease_('AUTOMATIONS_RUN');
    }
    return out;
  },

  runOne_: function (a, by, now) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const slot = by === 'schedule' ? 'scheduled' : 'manual';
    const period = a.schedule === 'hourly' ? now.slot : now.day;
    const prev = this.last_(a)[slot];
    const rec = { by: by, at: new Date().toISOString(), period: period, ok: true, summary: '', tries: 1, ms: 0 };
    if (by === 'schedule' && prev && prev.period === period && prev.ok === false) rec.tries = (Number(prev.tries) || 1) + 1;
    const t0 = Date.now();
    this.cache_ = {}; // lookup_ reads each table once per automation run
    try {
      let result;
      if (a.watch) result = this.watch_(a);
      else if (a.run) result = a.run.call(null);
      else a.handlers.forEach(h => { if (typeof g[h] === 'function') result = g[h](); });
      rec.summary = this.summarize_(result);
    } catch (e) {
      rec.ok = false;
      rec.summary = 'Failed: ' + String(e && e.message || e).slice(0, 200);
      try { Log.error('automations', a.title + ' failed', e); } catch (_) { /* nowhere to log */ }
    }
    rec.ms = Date.now() - t0;
    const last = this.last_(a); // read again: the job itself may have taken a while
    last[slot] = rec;
    PropertiesService.getScriptProperties().setProperty('AUTOMATION_LAST_' + a.id, JSON.stringify(last));
    if (by === 'schedule' && !rec.ok && rec.tries >= AUTOMATION_TRIES) this.tellAdmins_(a, rec);
    return rec;
  },

  /** After the last try: every active admin gets an in-app notification (and an e-mail, as they chose). */
  tellAdmins_: function (a, rec) {
    try {
      const admins = Db.all('Users').filter(u => u.active === true && u.role === 'admin').map(u => u.email);
      if (!admins.length && effectiveEmail_()) admins.push(effectiveEmail_()); // nobody in _Users yet: the owner
      admins.forEach(email => {
        NotificationsModule.notify(email, 'jobFailed', { title: 'Automation "' + a.title + '" did not run', kind: 'danger', body: rec.summary + '\nIt runs again at its next time. Automations (⚡ at the top of the app) shows its last runs.' });
      });
    } catch (e) {
      try { Log.warn('automations', 'Admins not told about a failed automation', { automation: a.id, error: String(e && e.message || e).slice(0, 200) }); } catch (_) { /* nowhere to log */ }
    }
  },

  /** One line for the panel from what an automation returned. */
  summarize_: function (r) {
    if (r === null || r === undefined) return 'Done';
    if (typeof r === 'string') return r.slice(0, 200) || 'Done';
    if (typeof r === 'number') return String(r) + ' done';
    if (typeof r === 'object') {
      if (typeof r.summary === 'string' && r.summary) return r.summary.slice(0, 200);
      if (r.reason === 'already_sent_today') return 'Already sent today';
      if (r.reason === 'nothing_to_do') return 'Nothing to report';
      if (r.reason === 'busy' || r.reason === 'already_running') return 'Skipped: another run was in progress';
      if (typeof r.sent === 'number') return r.sent ? 'Sent to ' + r.sent + (r.sent === 1 ? ' person' : ' people') : 'Nobody to send to';
      if (typeof r.count === 'number') return r.count + ' done';
    }
    return 'Done';
  },

  at_: function (hour) {
    return (hour < 10 ? '0' : '') + hour + ':00';
  },

  when_: function (a, s) {
    if (a.schedule === 'hourly') return 'Every hour';
    if (a.schedule === 'weekly') return 'Every ' + AUTOMATION_WEEKDAYS[s.day] + ' at ' + this.at_(s.hour);
    if (a.schedule === 'monthly') return 'On day ' + s.day + ' of every month at ' + this.at_(s.hour);
    return 'Every day at ' + this.at_(s.hour);
  },

  /** When it runs next by itself, in words ('' when it is off or automations are paused). */
  next_: function (a, s, now, last, running) {
    if (!s.on || !running) return '';
    if (a.schedule === 'hourly' || this.isDue_(a, s, now, last)) return 'Next: at the next hourly check';
    for (let i = 0; i <= 62; i++) {
      const day = this.addDays_(now.day, i);
      const p = day.split('-').map(Number);
      const wd = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() || 7;
      const dim = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
      const fits = a.schedule === 'weekly' ? wd === s.day : a.schedule === 'monthly' ? p[2] === Math.min(s.day, dim) : true;
      if (!fits) continue;
      if (i === 0 && (now.hour >= s.hour || (last && last.period === now.day))) continue; // today's is done or past
      const name = i === 0 ? 'today' : i === 1 ? 'tomorrow' : AUTOMATION_WEEKDAYS[wd].slice(0, 3) + ' ' + this.niceDay_(day);
      return 'Next: ' + name + ', between ' + this.at_(s.hour) + ' and ' + this.at_((s.hour + 1) % 24);
    }
    return '';
  },

  /**
   * This app's trigger run time today, against the daily allowance. Google says no more than which account it is,
   * and a free Google account can have any e-mail address, so the smaller allowance (90 minutes; Workspace: 6 hours)
   * is assumed for everyone: an app of this size never needs more.
   */
  runtime_: function () {
    return { usedMs: usageGet_('TRIGGER_MS'), limitMs: 90 * 60 * 1000 };
  },

  /** Google's limits for the account the automations run as (they are per account, shared by all its apps). */
  limits_: function () {
    const runtime = this.runtime_();
    let triggers = 0;
    try { triggers = ScriptApp.getProjectTriggers().length; } catch (e) { /* not authorised yet */ }
    let emailsLeft = null;
    try { emailsLeft = MailApp.getRemainingDailyQuota(); } catch (e) { /* not authorised yet */ }
    return {
      gmail: /@(gmail|googlemail)\.com$/.test(effectiveEmail_()),
      triggersUsed: triggers,
      triggersMax: 20,
      runtimeUsedMs: runtime.usedMs,
      runtimeLimitMs: runtime.limitMs,
      emailsLeft: emailsLeft,
      runMaxMinutes: 6
    };
  },

  /**
   * Is the hourly check running? installed: this account has the runAutomations trigger, or a check ran in the last
   * 3 hours (the trigger may be another admin's: Google shows each account only its own triggers).
   */
  scheduler_: function () {
    const props = PropertiesService.getScriptProperties();
    let mine = false;
    try { mine = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'runAutomations'); } catch (e) { /* not authorised yet */ }
    const lastCheck = props.getProperty('AUTOMATIONS_LAST_CHECK') || '';
    const t = lastCheck ? new Date(lastCheck).getTime() : 0;
    const installed = mine || (t > 0 && Date.now() - t < 3 * 3600000);
    const paused = this.paused_();
    return { on: installed && !paused, installed: installed, paused: paused, lastCheck: lastCheck };
  },

  /** For the panel (route automations.list, admin). */
  list: function () {
    const now = this.now_();
    const scheduler = this.scheduler_();
    return {
      timeZone: tz_(),
      scheduler: scheduler,
      automations: this.all_().map(a => {
        const s = this.settings_(a);
        const last = this.last_(a);
        return {
          id: a.id, title: a.title, description: a.description, schedule: a.schedule, audience: a.audience, system: a.system,
          on: s.on, hour: s.hour, day: s.day, when: this.when_(a, s),
          next: this.next_(a, s, now, last.scheduled, scheduler.installed && (!scheduler.paused || a.system)),
          last: last.scheduled || null, lastManual: last.manual || null
        };
      }),
      limits: this.limits_()
    };
  },

  find_: function (p) {
    const a = this.all_().filter(x => x.id === String(p && p.id))[0];
    if (!a) throw new AppError('NOT_FOUND', 'Unknown automation.');
    return a;
  },

  /** Turns one on or off, or changes its hour or day (route automations.save, admin). */
  save: function (p) {
    const a = this.find_(p);
    if (a.system) throw new AppError('VALIDATION', a.title + ' is always on.');
    const next = this.settings_(a);
    if (p.on !== undefined) next.on = p.on === true || p.on === 'true';
    if (p.hour !== undefined) {
      const h = Number(p.hour);
      if (!(p.hour !== null && p.hour !== '' && Number.isInteger(h) && h >= 0 && h <= 23)) throw new AppError('VALIDATION', 'Choose an hour from 0 to 23.', { hour: 'Invalid' });
      next.hour = h;
    }
    if (p.day !== undefined && a.day !== null) {
      const d = Number(p.day);
      const max = a.schedule === 'weekly' ? 7 : 28;
      if (!(p.day !== null && p.day !== '' && Number.isInteger(d) && d >= 1 && d <= max)) {
        throw new AppError('VALIDATION', a.schedule === 'weekly' ? 'Choose a day of the week.' : 'Choose a day of the month from 1 to 28.', { day: 'Invalid' });
      }
      next.day = d;
    }
    PropertiesService.getScriptProperties().setProperty('AUTOMATION_' + a.id, JSON.stringify({ on: next.on, hour: next.hour, day: next.day }));
    return this.list();
  },

  /** Runs one now, whatever its schedule (route automations.run, admin). Recorded apart from its scheduled runs. */
  runNow: function (p) {
    const a = this.find_(p);
    const result = this.runOne_(a, 'manual', this.now_());
    return { result: result, list: this.list() };
  },

  /**
   * Automations on or off (route automations.scheduler, admin). On: installs the hourly trigger for this account
   * when no check is running (removing the triggers jobs had of their own before, so they no longer count against
   * the 20), and resumes. Off: pauses every automation but housekeeping; the trigger stays, for housekeeping.
   */
  setScheduler: function (p) {
    const on = !(p && (p.on === false || p.on === 'false'));
    const props = PropertiesService.getScriptProperties();
    if (on && !this.scheduler_().installed) {
      const existing = ScriptApp.getProjectTriggers();
      const moved = this.handlers_();
      const old = existing.filter(t => moved.indexOf(t.getHandlerFunction()) !== -1);
      if (existing.length - old.length >= 20) {
        throw new AppError('CONFIG', 'Your Google account already has 20 triggers for this app, Google\'s limit. Remove one under Extensions → Apps Script → Triggers, then try again.');
      }
      old.forEach(t => ScriptApp.deleteTrigger(t));
      ScriptApp.newTrigger('runAutomations').timeBased().everyHours(1).create();
    }
    props.setProperty('AUTOMATIONS', on ? 'on' : 'off');
    return this.list();
  },

  // --------------------------------------------------------------- watches

  /**
   * A watch: the records of a table whose date falls in a window around today, sent to the team (active editors
   * and admins) as one notification, at most once a day (deliverDailyDigest_). Declared on an automation as
   *   watch: { table, date: 'fieldName', from: -7, to: 30 (days from today, both included; 0 = today),
   *            where: { field: [values] } (only these), not: { field: [values] } (never these),
   *            filter: function (row) { return true } (optional), title, link (a page id), one / many (the noun),
   *            line: function (row, days, day) { return one line of text }, limit: 20,
   *            kind: 'info' | 'success' | 'warning' | 'danger' (the notification's colour) }
   * Values compare as text, ignoring case. Dates may be Date cells, "2026-11-19" or ISO date-times.
   */
  watch_: function (a) {
    const w = a.watch;
    const now = this.now_();
    const from = Number(w.from) || 0;
    const to = w.to === undefined ? 0 : Number(w.to);
    const hits = [];
    Db.all(w.table).forEach(r => {
      if (!this.matches_(r, w)) return;
      const day = this.dayOf_(r[w.date]);
      if (!day) return;
      const days = this.diffDays_(now.day, day);
      if (days < from || days > to) return;
      hits.push({ row: r, day: day, days: days });
    });
    if (!hits.length) return { sent: 0, reason: 'nothing_to_do', summary: 'Nothing to report' };
    const at = v => (v instanceof Date ? v.getTime() : new Date(String(v || '')).getTime()) || 0;
    hits.sort((x, y) => x.days - y.days || at(x.row[w.date]) - at(y.row[w.date])); // soonest first; by time within a day
    const max = w.limit || 20;
    const lines = hits.slice(0, max).map(h => String(w.line(h.row, h.days, h.day)));
    if (hits.length > max) lines.push('…and ' + (hits.length - max) + ' more.');
    const res = deliverDailyDigest_(w.key || ('AUTO_' + a.id), { title: (w.title || a.title) + ' (' + hits.length + ')', lines: lines, link: w.link || '', kind: w.kind || 'info' });
    const found = hits.length + ' ' + (hits.length === 1 ? (w.one || 'record') : (w.many || 'records'));
    return {
      sent: res.sent,
      summary: found + ': ' + (res.sent ? 'sent to ' + res.sent + (res.sent === 1 ? ' person' : ' people') : res.reason === 'already_sent_today' ? 'already sent today' : res.reason === 'busy' ? 'skipped, another run was in progress' : 'nobody to send to')
    };
  },

  matches_: function (r, w) {
    const norm = v => String(v === null || v === undefined ? '' : v).trim().toLowerCase();
    const has = (v, list) => [].concat(list).map(norm).indexOf(norm(v)) !== -1;
    const where = w.where || {};
    const not = w.not || {};
    if (Object.keys(where).some(f => !has(r[f], where[f]))) return false;
    if (Object.keys(not).some(f => has(r[f], not[f]))) return false;
    return typeof w.filter === 'function' ? !!w.filter(r) : true;
  },

  /** "2026-11-19" from a Date cell, a day or an ISO date-time ('' when it is none of them). */
  dayOf_: function (v) {
    if (v instanceof Date) return isNaN(v.getTime()) ? '' : formatDate_(v, 'yyyy-MM-dd');
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
      const d = new Date(s);
      return isNaN(d.getTime()) ? '' : formatDate_(d, 'yyyy-MM-dd');
    }
    return /^\d{4}-\d{2}-\d{2}([ T]|$)/.test(s) ? s.slice(0, 10) : '';
  },

  diffDays_: function (from, to) {
    const a = from.split('-').map(Number);
    const b = to.split('-').map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  },

  addDays_: function (day, n) {
    const p = day.split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  },

  /** 'today', 'tomorrow', 'in 5 days', 'yesterday', '3 days ago'. */
  inDays_: function (n) {
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    return n > 0 ? 'in ' + n + ' days' : (-n) + ' days ago';
  },

  /** '09:30' from a Date cell or an ISO date-time, in the business time zone ('' when there is no time). */
  timeOf_: function (v) {
    const d = v instanceof Date ? v : (/T\d{2}:\d{2}/.test(String(v || '')) ? new Date(String(v)) : null);
    return d && !isNaN(d.getTime()) ? formatDate_(d, 'HH:mm') : '';
  },

  /** One record of a table by id (or one of its fields), reading the table once per automation run. */
  lookup_: function (table, id, field) {
    this.cache_ = this.cache_ || {};
    if (!this.cache_[table]) {
      const key = (SCHEMAS[table] && SCHEMAS[table].key) || 'id';
      this.cache_[table] = Db.all(table).reduce((m, r) => { m[String(r[key])] = r; return m; }, {});
    }
    const r = this.cache_[table][String(id)];
    return r ? (field ? r[field] : r) : null;
  },

  /** '₹1,25,000' (the app's currency code before the amount when it is not INR). */
  money_: function (n) {
    const cur = (typeof APP !== 'undefined' && APP.BRAND && APP.BRAND.CURRENCY) || 'INR';
    const v = Math.round(Number(n) || 0).toLocaleString('en-IN');
    return cur === 'INR' ? '₹' + v : cur + ' ' + v;
  },

  /** A team notification of a few lines, once a day per key (deliverDailyDigest_), with a summary for the panel. */
  tell_: function (key, title, lines, link) {
    const items = (lines || []).filter(l => l !== null && l !== undefined && String(l).trim() !== '');
    if (!items.length) return { sent: 0, reason: 'nothing_to_do', summary: 'Nothing to report' };
    const res = deliverDailyDigest_(key, { title: title, lines: items, link: link || '' });
    return { sent: res.sent, summary: res.sent ? 'Sent to ' + res.sent + (res.sent === 1 ? ' person' : ' people') : res.reason === 'already_sent_today' ? 'Already sent today' : 'Nobody to send to' };
  },

  /** '25 Nov (in 6 days)', '17 Nov (2 days ago)', '19 Nov (today)'. */
  dayText_: function (day, days) {
    return this.niceDay_(day) + ' (' + this.inDays_(days) + ')';
  },

  /** '24 Nov' ('24 Nov 2027' in another year). */
  niceDay_: function (day) {
    const p = String(day).split('-').map(Number);
    if (p.length !== 3 || !p[0]) return String(day || '');
    const year = Utilities.formatDate(new Date(), tz_(), 'yyyy');
    return p[2] + ' ' + AUTOMATION_MONTHS[p[1] - 1] + (String(p[0]) === year ? '' : ' ' + p[0]);
  }
};

/**
 * The hourly trigger: runs the automations that are due. Returns only how many ran (any page can call a public
 * function). Adds to the day's trigger run time only what the jobs it ran did not count themselves.
 */
function runAutomations() {
  const started = Date.now();
  const before = usageGet_('TRIGGER_MS');
  try {
    const r = Automations.runDue_();
    return { ran: r.ran, reason: r.reason || '' };
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started - Math.max(0, usageGet_('TRIGGER_MS') - before));
  }
}


// ============================================================================
// MODULE: WebApp.gs
// ============================================================================

/**
 * WebApp.gs — the single doGet router plus spreadsheet menu, sidebar and dialog.
 *
 * A project has exactly one doGet. It routes:
 *   ?hub.mode=subscribe…  → Meta webhook verification (Webhook.gs)
 *   ?health=1             → JSON health check
 *   ?page=<name>          → an allowlisted HTML page (default Index)
 *
 * Deployment notes (developers.google.com/apps-script/guides/web):
 *  - Deploy → New deployment → Web app. Every code change needs a NEW VERSION
 *    on the existing deployment (Manage deployments → Edit → Version: New)
 *    to keep the same /exec URL. The /dev URL runs the latest saved code but
 *    only for people with edit access.
 *  - Avoid query parameters named "c" or "sid" (reserved; can cause HTTP 405).
 *  - Meta tags in HTML files are ignored; set viewport via addMetaTag below.
 */
// PAGES (this product's own pages) is defined in each app's Config.gs section, so this file is the same in
// every app (shared/kit/core/WebApp.gs). Entry: Name: { file, title, section, icon, minRole }.

function doGet(e) {
  const params = (e && e.parameter) || {};
  // Webhook.gs is optional: Meta verification only exists when it is in the project.
  if (params['hub.mode'] && typeof handleMetaVerification_ === 'function') return handleMetaVerification_(params);
  if (params.health === '1') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, time: new Date().toISOString() })).setMimeType(ContentService.MimeType.JSON);
  }

  autoSetup_({ reason: 'web app opened' }); // a fresh copy sets itself up; after an update, new sheets and columns are added
  const home = pageSpec_(APP.HOME_PAGE) ? APP.HOME_PAGE : 'Index';
  const name = pageSpec_(params.page) ? params.page : home;
  const page = pageSpec_(name);
  const ctx = Auth.context();
  // With password sign-in the server cannot see the session here (no cookies: the token lives in
  // the page), so a not-yet-signed-in visitor gets the page with its sign-in screen. The HTML holds
  // no data; every route still checks the role.
  const signInOnPage = authMode_() !== 'google' && ctx.role === 'none';
  if (!signInOnPage && !Auth.atLeast(ctx.role, page.minRole || 'none')) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">You do not have access to this page.</p>').setTitle(appName_());
  }
  return renderPage_(page.file, page.title, { page: name, minRole: page.minRole || 'none' }, ctx);
}

/**
 * A page by name: the project's PAGES first, then the generated KIT_PAGES
 * (templates/frontend/pages/KitPages.gs: one entry per page generated from a
 * mockup). Resolved at call time, so file order does not matter.
 * @return {{file:string, title:string, minRole:string, section:string=, icon:string=}|null}
 */
function pageSpec_(name) {
  if (typeof name !== 'string') return null;
  const has = (obj) => obj && Object.prototype.hasOwnProperty.call(obj, name);
  if (has(PAGES)) return Object.assign({ file: name }, PAGES[name]);
  if (typeof KIT_PAGES !== 'undefined' && has(KIT_PAGES)) return KIT_PAGES[name];
  return null;
}

/** Pages this user may open, for the navigation in AppShell.html. */
function navPages_(ctx) {
  const role = (ctx && ctx.role) || 'none';
  const out = [];
  const add = (src) => Object.keys(src || {}).forEach(name => {
    const p = src[name];
    if (p.nav === false || out.some(x => x.name === name) || !Auth.atLeast(role, p.minRole || 'none')) return;
    if (name === 'Index' && APP.HOME_PAGE && APP.HOME_PAGE !== 'Index') return; // another page is home: no "Home" duplicate
    out.push({ name: name, title: p.title || (name === 'Index' ? 'Home' : name), section: p.section || '', icon: p.icon || '' });
  });
  add(PAGES);
  if (typeof KIT_PAGES !== 'undefined') add(KIT_PAGES);
  return out;
}

/** The deployed web app URL (/exec, or /dev in a test deployment); '' outside a web app. */
function webAppUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/**
 * Evaluates an HTML template. `boot` is passed as a JSON string through a
 * printing scriptlet (<?= ?>) into a data attribute, which HTML-escapes it.
 * Never force-print (<?!= ?>) user-controlled data.
 * Templates also get `baseUrl` (for links between pages: <?= baseUrl ?>?page=Name).
 */
function renderPage_(file, title, boot, ctx) {
  const brand = getBranding_();
  let t;
  try {
    t = HtmlService.createTemplateFromFile('Index');
  } catch (err) {
    try {
      t = HtmlService.createTemplateFromFile(file);
    } catch (_) {
      return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Index.html not found.</p>').setTitle(brand.appName);
    }
  }
  const data = pageBoot_(boot, ctx, brand);
  t.baseUrl = data.baseUrl;
  t.bootJson = JSON.stringify(data);
  if (typeof extendPageTemplate_ === 'function') extendPageTemplate_(t); // optional per-app hook (Invoice Manager: document engine)
  const out = t.evaluate()
    .setTitle(title ? title + ' · ' + brand.appName : brand.appName)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT); // ALLOWALL only if you embed on another site, then add your own clickjacking protection
  // Favicon link tags inside HTML files are ignored; setFaviconUrl needs a URL whose
  // extension names the image type (HtmlOutput reference). An uploaded logo has no URL.
  if (/\.(png|ico|gif|jpe?g)(\?\S*)?$/i.test(brand.logoUrl)) out.setFaviconUrl(brand.logoUrl);
  return out;
}

/**
 * The JSON every page reads with UI.boot(): page name, navigation, user, branding
 * and sign-in mode. `extra` (at least { page }) wins over the defaults.
 * @return {{page:string, appName:string, baseUrl:string, brand:Object, auth:{mode:string}, pages:Array, user:Object}}
 */
function pageBoot_(extra, ctx, brand) {
  const b = brand || getBranding_();
  return Object.assign({
    appName: b.appName,
    baseUrl: webAppUrl_(),
    brand: b,
    auth: { mode: authMode_() },
    roles: APP.ROLES, // lowest → highest, so the client can compare a signed-in role with minRole
    pages: navPages_(ctx),
    timeZone: tz_(), // the business's time zone: pages show dates and work out "today" in it, as the server does
    user: ctx ? { email: ctx.email, role: ctx.role } : null
  }, extra || {});
}

/** Template partial include: <?!= include('Styles'); ?> (static project files only). */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ------------------------------------------------------------ editor UI

/** Simple trigger: adds the menu. Runs without authorization, max 30 s. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(APP.MENU_LABEL ? appName_() + ' — ' + APP.MENU_LABEL : appName_())
    .addItem('⚡ Set up the app', 'setupApp')
    .addItem('Open app in dialog', 'showDialog')
    .addSeparator()
    .addItem('Set up database sheets', 'setupDatabase')
    .addItem('🌱 Seed sample demo data', 'seedSampleData')
    .addItem('Install triggers', 'installTriggers')
    .addToUi();
}

/**
 * "⚡ Set up the app": everything a new copy needs, in one click: the sheets and columns (additions only), the
 * person who clicked as the first admin (when nobody is in _Users yet), and the hourly trigger that runs the
 * automations (briefings, reminders, clean-up: Automations in Triggers.gs); then the app opens. Safe to run again
 * at any time; it never turns on an automation an admin turned off. Owner or admin only (requireOwnerOrAdmin_).
 * @return {{changes: string[], admin: string, triggers: number, automations: number, triggerError: string}}
 */
function setupApp() {
  requireOwnerOrAdmin_();
  const setup = autoSetup_({ force: true, reason: 'Set up the app' });
  const out = { changes: setup.changes, admin: setup.admin, triggers: 0, automations: 0, triggerError: setup.error || '' };
  try {
    out.triggers = (Triggers.installAll() || []).length;
    out.automations = Automations.all_().filter(a => Automations.settings_(a).on).length;
  } catch (e) {
    out.triggerError = String(e && e.message || e);
  }
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(out.triggerError
      ? 'Sheets ready. The automations could not be scheduled: ' + out.triggerError
      : 'Sheets ready' + (out.admin ? ', ' + out.admin + ' is the admin' : '') + ', ' + out.automations + ' automation' + (out.automations === 1 ? '' : 's') +
        ' on (one hourly trigger). Change them under ⚡ Automations in the app.', appName_(), 10);
  } catch (e) { /* no spreadsheet UI (a script run from the editor) */ }
  try { showDialog(); } catch (e) { /* no spreadsheet UI */ }
  return out;
}

// ------------------------------------------------------------ automatic setup

// Once per execution (Apps Script starts every execution with fresh globals).
let AUTO_SETUP_DONE_ = false;
let AUTO_SETUP_REPAIRED_ = false;

/** Automatic setup is on unless the Script Property AUTO_SETUP is "off" (then only the menu items set up). */
function autoSetupEnabled_() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty('AUTO_SETUP') || 'on').trim().toLowerCase() !== 'off';
  } catch (e) {
    return false;
  }
}

/** A short fingerprint of the tables, sheets and columns this code needs: it changes when an update adds one. */
function schemaFingerprint_() {
  const text = JSON.stringify(Object.keys(SCHEMAS).sort().map(t => [t, SCHEMAS[t].sheet || t, Object.keys(SCHEMAS[t].fields).sort()]));
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16) + '-' + text.length;
}

/**
 * Brings the spreadsheet up to this code when it is behind: a copy nobody has set up, or the first run after an
 * update that needs new sheets or columns. No more "run Set up database sheets once after updating".
 *  - Additions only (Db.ensureSchema_): never a removed, renamed or rewritten column, never a data row.
 *  - On a copy with nobody in _Users, the person running it becomes the first admin, only when they are the account
 *    the script runs as (the owner in an "execute as me" web app; the person who clicked, in the spreadsheet), as
 *    the manual setup does. A web-app visitor who is not the owner never does.
 *  - Once per code version: the fingerprint of SCHEMAS is kept in the Script Property AUTO_SETUP_SCHEMA, so a
 *    normal request costs one property read. Off with the Script Property AUTO_SETUP = off.
 *  - Never throws: a failure (no edit access, a busy lock) is logged and the request goes on as before.
 * @param {{force?: boolean, reason?: string}=} opts force: check the sheets even when the fingerprint matches.
 * @return {{ran: boolean, changes: string[], admin: string, error: string}}
 */
function autoSetup_(opts) {
  const o = opts || {};
  const out = { ran: false, changes: [], admin: '', error: '' };
  if (!o.force && (AUTO_SETUP_DONE_ || !autoSetupEnabled_())) return out;
  try {
    const props = PropertiesService.getScriptProperties();
    const fp = schemaFingerprint_();
    if (!o.force && props.getProperty('AUTO_SETUP_SCHEMA') === fp) {
      AUTO_SETUP_DONE_ = true;
      return out;
    }
    Db.withLock_(() => {
      if (!o.force && props.getProperty('AUTO_SETUP_SCHEMA') === fp) return; // another request did it meanwhile
      out.changes = Db.ensureSchema_();
      out.admin = bootstrapFirstAdmin_();
      props.setProperty('AUTO_SETUP_SCHEMA', fp);
      out.ran = true;
    });
    AUTO_SETUP_DONE_ = true;
    if (out.changes.length || out.admin) {
      Log.info('setup', 'Automatic setup' + (o.reason ? ' (' + o.reason + ')' : ''), { changes: out.changes, admin: out.admin || undefined });
      Log.flush(); // the page and the dialog do not flush the log as api() does
    }
  } catch (e) {
    out.error = String(e && e.message || e);
    try { Log.warn('setup', 'Automatic setup did not finish: ' + out.error); Log.flush(); } catch (_) { /* nowhere to log */ }
  }
  return out;
}

/** Db.table_ found a sheet or a column missing: run the additions once in this execution. True when they ran. */
function autoSetupRepair_(problem) {
  if (AUTO_SETUP_REPAIRED_ || !autoSetupEnabled_()) return false;
  AUTO_SETUP_REPAIRED_ = true;
  return autoSetup_({ force: true, reason: problem }).ran;
}

/** With nobody in _Users: the person running this becomes admin if they are the account the script runs as. */
function bootstrapFirstAdmin_() {
  const users = getSpreadsheet_().getSheetByName(APP.USERS_SHEET);
  if (!users || users.getLastRow() >= 2) return '';
  const email = Auth.email_();
  if (!email || email !== effectiveEmail_()) return '';
  users.getRange(2, 1, 1, 3).setValues([[email, 'admin', true]]);
  Auth.invalidate();
  return email;
}

/**
 * Sidebar width is fixed by Google (about 300 px in practice); setWidth() is
 * documented for dialogs only. Design sidebar UIs for a narrow column.
 */
function showSidebar() {
  const brand = getBranding_();
  const html = HtmlService.createTemplateFromFile('Sidebar');
  html.bootJson = JSON.stringify({ page: 'Sidebar', appName: brand.appName, brand: brand });
  SpreadsheetApp.getUi().showSidebar(html.evaluate().setTitle(brand.appName));
}

/** Modal dialog; width/height apply to dialogs only. Does not pause server code. */
function showDialog() {
  autoSetup_({ reason: 'dialog opened' }); // a fresh copy sets itself up on first open; after an update, new sheets and columns are added
  const brand = getBranding_();
  let html;
  try {
    html = HtmlService.createTemplateFromFile('Index');
  } catch (e) {
    // Apps generated without the single-page Index.html: link to the web app instead
    // (its pages navigate with target=_top, which inside a dialog would replace the spreadsheet tab).
    const url = webAppUrl_();
    const body = url
      ? '<a href="' + escapeHtml_(url) + '" target="_blank" rel="noopener">Open ' + escapeHtml_(brand.appName) + ' in a new tab</a>'
      : 'Deploy the web app first: Deploy → New deployment → Web app.';
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<p style="font-family:sans-serif">' + body + '</p>').setWidth(380).setHeight(110), brand.appName);
    return;
  }
  // The page gets the same data as in the web app (who is signed in, their role, the business time zone),
  // so it shows the same screens here. Without it a page that asks "may this person see this?" finds nobody
  // signed in and tells the owner they have no access. Menu functions run as the person who clicked.
  let ctx;
  try { ctx = Auth.context(); } catch (e) { ctx = { email: '', role: 'none', via: '' }; }
  const data = pageBoot_({ page: 'Dialog' }, ctx, brand);
  html.baseUrl = data.baseUrl;
  html.bootJson = JSON.stringify(data);
  if (typeof extendPageTemplate_ === 'function') extendPageTemplate_(html); // the same optional per-app hook as renderPage_
  SpreadsheetApp.getUi().showModalDialog(html.evaluate().setWidth(1000).setHeight(680), brand.appName);
}


// ============================================================================
// MODULE: Accounts.gs
// ============================================================================

/**
 * Accounts.gs — sign-in with a login ID and password, for people who should not
 * (or cannot) use a Google account: customers, field staff with personal email,
 * kiosks. Google sign-in stays the default and the safer choice when everyone has
 * a Google account (no passwords to store, Google's own 2-step verification).
 *
 * Turn it on: keep this file, then set the Script Property AUTH_MODE (or APP.AUTH_MODE
 * in Config.gs) to 'password' (only app accounts) or 'both' (Google or app account).
 * Deploy the web app as "Execute as: Me" with access "Anyone" or "Anyone, even
 * anonymous" (manifest webapp.access ANYONE / ANYONE_ANONYMOUS): people without a
 * Google account can only reach an anonymous deployment.
 *
 * Routes (api(action, payload, sessionToken) — the client sends the token for you):
 *   auth.config          none      { mode, appName, allowReset }
 *   auth.login           none      { login, password, remember } → { token, expiresAt, mustChange, user, pages }
 *   auth.me              none      { user | null, mode, pages }
 *   auth.logout          none      revokes the current session
 *   auth.changePassword  customer  { current, password } — keeps this session, ends the others
 *   auth.requestReset    none      { login } → { sent: true } whether or not the account exists
 *   auth.resetPassword   none      { login, code, password }
 *   accounts.setPassword admin     { email, password? , username? } → { tempPassword? } — user must change it
 *   accounts.unlock / accounts.revokeSessions / accounts.removePassword   admin  { email }
 * Trigger: pruneSessions (daily) deletes sessions that ended more than a day ago.
 *
 * How passwords are stored (tables Credentials and Sessions in Schemas.gs):
 *  - Apps Script has no bcrypt, scrypt or Argon2. This file builds PBKDF2-HMAC-SHA256
 *    (RFC 8018) on Utilities.computeHmacSha256Signature(Byte[], Byte[]). OWASP recommends
 *    600,000 iterations for PBKDF2-HMAC-SHA256; the kit default (ACCOUNTS.DEFAULT_ITERATIONS)
 *    is far lower because every iteration is a service call. Its real speed is NOT measured
 *    by the kit's tests (fakes): run measurePasswordHashing() in the editor and set the Script
 *    Property AUTH_PBKDF2_ITERATIONS as high as a sign-in can afford. Each hash stores its
 *    own count, so raising it later upgrades passwords at their next sign-in.
 *  - Pepper: the password is first HMAC'd with AUTH_PEPPER (a Script Property, generated on
 *    first use). Spreadsheet editors who are not script editors can read _Credentials but
 *    not the pepper. Changing or deleting AUTH_PEPPER invalidates every password.
 *  - Salts and session tokens come from Utilities.getUuid(), documented as
 *    java.util.UUID.randomUUID(); the docs do not promise cryptographic randomness
 *    (unverified). A token joins two UUIDs (244 random bits); only its SHA-256 is stored.
 *  - Sessions live in the page's sessionStorage ("Remember me": localStorage) inside the
 *    HtmlService iframe. Whether that storage is isolated per script is not documented
 *    (unverified) — keep sessions short and prefer Google sign-in for sensitive data.
 *  - 5 wrong passwords lock an account for 15 minutes (this also lets anyone who knows a
 *    login ID lock it out for 15 minutes — the usual trade-off).
 *  - Reset codes go by email (MailApp quota applies), are 8 digits, single use, valid 30
 *    minutes, 5 attempts. Set AUTH_ALLOW_RESET = 'false' to turn email reset off.
 *
 * Script Properties: AUTH_MODE, AUTH_PEPPER (auto), AUTH_PBKDF2_ITERATIONS, AUTH_ALLOW_RESET.
 * Needs: core backend, People.gs (Users). Optional: Messaging.gs (reset emails; else MailApp).
 */
const ACCOUNTS = {
  DEFAULT_ITERATIONS: 20000, // kit convention, below OWASP's 600,000 — measure and raise (see header)
  MIN_LENGTH: 15, // NIST SP 800-63-4 sec. 3.1.1.2: at least 15 characters for a password used without a second factor
  MAX_LENGTH: 128,
  MAX_FAILED: 5,
  LOCK_MINUTES: 15,
  SESSION_HOURS: 12,
  REMEMBER_DAYS: 14,
  RESET_MINUTES: 30,
  RESET_MAX_ATTEMPTS: 5,
  RESET_RESEND_SECONDS: 120,
  // A few very common long passwords: NIST SP 800-63-4 asks for a blocklist of common and compromised passwords (extend it).
  // Examples only: add a list of breached passwords for real protection.
  COMMON: ['passwordpassword', 'password1234567', 'password12345678', '123456789012345', '1234567890123456',
    'qwertyuiopasdfg', 'qwertyuiopasdfgh', '1q2w3e4r5t6y7u8i', 'iloveyouiloveyou', 'abcdefghijklmnop',
    'welcome123456789', 'changeme12345678', 'letmeinletmein12', 'administrator123'],
  TEMP_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789' // no 0/O, 1/l/I
};

const AccountsModule = {
  name: 'accounts',
  tables: ['Credentials', 'Sessions', 'Users'], // must exist in SCHEMAS (Schemas.gs)

  routes: {
    'auth.config': { role: 'none', handler: () => AccountsModule.config_() },
    'auth.login': { role: 'none', handler: (p) => AccountsModule.login_(p) },
    'auth.me': { role: 'none', handler: (p, ctx) => AccountsModule.me_(ctx) },
    'auth.logout': { role: 'none', handler: (p, ctx) => AccountsModule.logout_(ctx) },
    'auth.changePassword': { role: 'customer', handler: (p, ctx) => AccountsModule.changePassword_(p, ctx) },
    'auth.requestReset': { role: 'none', handler: (p) => AccountsModule.requestReset_(p) },
    'auth.resetPassword': { role: 'none', handler: (p) => AccountsModule.resetPassword_(p) },
    'accounts.setPassword': { role: 'admin', handler: (p) => AccountsModule.adminSetPassword_(p) },
    'accounts.unlock': { role: 'admin', handler: (p) => AccountsModule.unlock_(p.email) },
    'accounts.revokeSessions': { role: 'admin', handler: (p) => ({ revoked: AccountsModule.revokeSessions_(p.email) }) },
    'accounts.removePassword': { role: 'admin', handler: (p) => AccountsModule.removePassword_(p.email) }
  },

  triggers: [{ handler: 'pruneSessions', type: 'daily', atHour: 3 }],

  // ------------------------------------------------------------ routes

  config_: function () {
    return { mode: authMode_(), appName: appName_(), allowReset: this.resetAllowed_() };
  },

  /** Sign-in, reset and logout answer CONFIG while AUTH_MODE is 'google' (admins can still prepare passwords). */
  requireOn_: function () {
    if (authMode_() === 'google') throw new AppError('CONFIG', 'Password sign-in is off. An admin can turn it on with the Script Property AUTH_MODE.');
  },

  login_: function (p) {
    this.requireOn_();
    const login = this.loginId_(p.login);
    const password = String(p.password === undefined || p.password === null ? '' : p.password);
    if (!login || !password) {
      throw new AppError('VALIDATION', 'Enter your email (or username) and password.', { login: login ? undefined : 'Required.', password: password ? undefined : 'Required.' });
    }
    const wrong = () => new AppError('VALIDATION', 'Email or password is incorrect.', { password: 'Email or password is incorrect.' });
    const cred = this.findCredential_(login);
    const now = new Date();
    if (cred && cred.lockedUntil && new Date(cred.lockedUntil).getTime() > now.getTime()) {
      throw new AppError('RATE_LIMIT', 'Too many wrong passwords. Try again in ' + Math.ceil((new Date(cred.lockedUntil).getTime() - now.getTime()) / 60000) + ' minutes, or reset your password.');
    }
    // Hash outside the lock (it takes time) and also for unknown accounts, so a reply's timing
    // does not reveal whether an account exists.
    const okPassword = password.length <= ACCOUNTS.MAX_LENGTH && (cred ? this.verify_(password, cred) : (this.verify_(password, this.dummy_()), false));
    const user = cred ? Auth.users_()[cred.email] : null;
    if (!okPassword || !user || !user.active) {
      if (cred && okPassword === false) this.recordFailure_(cred.email);
      throw wrong();
    }
    const token = this.newToken_();
    const expiresAt = new Date(now.getTime() + (p.remember === true ? ACCOUNTS.REMEMBER_DAYS * 86400000 : ACCOUNTS.SESSION_HOURS * 3600000));
    const upgrade = Number(cred.iterations) < this.iterations_() ? this.hashNew_(password) : null; // raise old hashes to today's count
    Db.withLock_(() => {
      Db.create('Sessions', { id: this.sha256Hex_(token), email: cred.email, expiresAt: expiresAt });
      Db.setFields('Credentials', cred.email, Object.assign({ failedCount: 0, lockedUntil: null, lastLoginAt: now }, upgrade || {}));
    });
    Log.info('accounts', 'Signed in', { email: cred.email });
    const ctx = { email: cred.email, role: user.role };
    return {
      token: token,
      expiresAt: expiresAt.toISOString(),
      remember: p.remember === true,
      mustChange: cred.mustChange === true,
      user: this.userOut_(cred.email, user.role, cred.mustChange === true),
      pages: navPages_(ctx)
    };
  },

  me_: function (ctx) {
    const signedIn = !!(ctx && ctx.email && ctx.role !== 'none');
    return {
      mode: authMode_(),
      user: signedIn ? this.userOut_(ctx.email, ctx.role, ctx.mustChange === true, ctx.via) : null,
      pages: navPages_(signedIn ? ctx : { email: '', role: 'none' })
    };
  },

  logout_: function (ctx) {
    if (ctx && ctx.sessionId) this.endSessions_(s => s.id === ctx.sessionId);
    return { signedOut: true };
  },

  changePassword_: function (p, ctx) {
    const cred = this.findCredential_(ctx.email);
    if (!cred) throw new AppError('NOT_FOUND', 'This account signs in with Google; it has no app password.');
    if (!this.verify_(String(p.current || ''), cred)) throw new AppError('VALIDATION', 'Your current password is not correct.', { current: 'Not correct.' });
    this.checkPolicy_(p.password, cred.email, 'password');
    if (String(p.password) === String(p.current)) throw new AppError('VALIDATION', 'Choose a password you have not used here.', { password: 'Same as the current password.' });
    Db.withLock_(() => Db.setFields('Credentials', cred.email, Object.assign(this.hashNew_(p.password), { mustChange: false, failedCount: 0, lockedUntil: null })));
    const ended = this.endSessions_(s => s.email === cred.email && s.id !== ctx.sessionId);
    if (ctx.sessionId) CacheService.getScriptCache().remove('sess:' + ctx.sessionId); // mustChange is cached with the session
    Log.info('accounts', 'Password changed', { email: cred.email, otherSessionsEnded: ended });
    return { changed: true, otherSessionsEnded: ended };
  },

  requestReset_: function (p) {
    this.requireOn_();
    if (!this.resetAllowed_()) throw new AppError('CONFIG', 'Password reset by email is turned off. Ask an admin to set a new password for you.');
    const login = this.loginId_(p.login);
    if (!login) throw new AppError('VALIDATION', 'Enter your email or username.', { login: 'Required.' });
    // Same answer whether or not the account exists, and at most one email per login per 2 minutes.
    const cache = CacheService.getScriptCache();
    const key = 'reset:' + this.sha256Hex_(login).slice(0, 40);
    if (cache.get(key)) return { sent: true };
    cache.put(key, '1', ACCOUNTS.RESET_RESEND_SECONDS);
    const cred = this.findCredential_(login);
    const user = cred ? Auth.users_()[cred.email] : null;
    if (cred && user && user.active) {
      const code = this.newCode_();
      Db.withLock_(() => Db.setFields('Credentials', cred.email, {
        resetHash: this.sha256Hex_(cred.email + ':' + code), resetExpires: new Date(Date.now() + ACCOUNTS.RESET_MINUTES * 60000), resetAttempts: 0
      }));
      this.sendResetEmail_(cred.email, code);
    }
    return { sent: true };
  },

  resetPassword_: function (p) {
    this.requireOn_();
    const login = this.loginId_(p.login);
    const code = String(p.code || '').replace(/\s+/g, '');
    const invalid = () => new AppError('VALIDATION', 'That code is not valid or has expired. Ask for a new one.', { code: 'Not valid or expired.' });
    const cred = login ? this.findCredential_(login) : null;
    if (!cred || !cred.resetHash || !cred.resetExpires || new Date(cred.resetExpires).getTime() < Date.now() ||
        Number(cred.resetAttempts || 0) >= ACCOUNTS.RESET_MAX_ATTEMPTS || !/^\d{8}$/.test(code)) throw invalid();
    if (!safeEqual_(this.sha256Hex_(cred.email + ':' + code), cred.resetHash)) {
      Db.withLock_(() => Db.setFields('Credentials', cred.email, { resetAttempts: Number(cred.resetAttempts || 0) + 1 }));
      throw invalid();
    }
    this.checkPolicy_(p.password, cred.email, 'password');
    Db.withLock_(() => Db.setFields('Credentials', cred.email, Object.assign(this.hashNew_(p.password), {
      resetHash: '', resetExpires: null, resetAttempts: 0, mustChange: false, failedCount: 0, lockedUntil: null
    })));
    this.endSessions_(s => s.email === cred.email);
    Log.info('accounts', 'Password reset with an emailed code', { email: cred.email });
    return { reset: true };
  },

  /** Admin: set a password (or generate a temporary one, shown once). The user must change it at next sign-in. */
  adminSetPassword_: function (p) {
    const email = this.existingUser_(p.email);
    const changes = { mustChange: true, failedCount: 0, lockedUntil: null, resetHash: '', resetExpires: null };
    let temp = null;
    if (p.password) {
      this.checkPolicy_(p.password, email, 'password');
      Object.assign(changes, this.hashNew_(p.password));
    } else {
      temp = this.tempPassword_();
      Object.assign(changes, this.hashNew_(temp));
    }
    if (p.username !== undefined && p.username !== null && p.username !== '') {
      const u = Validate.value(SCHEMAS.Credentials.fields.username, String(p.username).trim().toLowerCase());
      if (u.error) throw new AppError('VALIDATION', u.error, { username: u.error });
      changes.username = u.value;
    }
    Db.withLock_(() => {
      if (this.findCredential_(email)) Db.setFields('Credentials', email, changes);
      else Db.create('Credentials', Object.assign({ email: email }, changes));
    });
    this.endSessions_(s => s.email === email);
    Log.info('accounts', 'Password set by an admin', { email: email, generated: !p.password });
    return { email: email, username: changes.username || (this.findCredential_(email) || {}).username || '', mustChange: true, tempPassword: temp };
  },

  unlock_: function (email) {
    const e = this.existingUser_(email);
    if (!this.findCredential_(e)) throw new AppError('NOT_FOUND', 'This user has no app password.');
    Db.withLock_(() => Db.setFields('Credentials', e, { failedCount: 0, lockedUntil: null }));
    return { email: e, locked: false };
  },

  revokeSessions_: function (email) {
    const e = String(email || '').trim().toLowerCase();
    return this.endSessions_(s => s.email === e);
  },

  removePassword_: function (email) {
    const e = this.existingUser_(email);
    if (!this.findCredential_(e)) throw new AppError('NOT_FOUND', 'This user has no app password.');
    if (authMode_() === 'password') {
      const users = Auth.users_();
      const adminsWithPassword = Db.all('Credentials').filter(c => users[c.email] && users[c.email].active && users[c.email].role === 'admin');
      if (users[e] && users[e].role === 'admin' && adminsWithPassword.length <= 1) {
        throw new AppError('CONFLICT', 'This is the last admin who can sign in with a password. Add another first.');
      }
    }
    Db.withLock_(() => Db.remove('Credentials', e));
    const ended = this.endSessions_(s => s.email === e);
    return { email: e, removed: true, sessionsEnded: ended };
  },

  // ------------------------------------------------------------ used by Auth.gs and People.gs

  /**
   * The session for a token, or null when it is unknown, expired or revoked.
   * Cached for up to 5 minutes; revoking clears the cache entry.
   * @return {{id:string, email:string, mustChange:boolean}|null}
   */
  session_: function (token) {
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
    const id = this.sha256Hex_(token);
    const cache = CacheService.getScriptCache();
    const now = Date.now();
    const hit = safeJsonParse_(cache.get('sess:' + id) || '', null);
    if (hit) return hit.exp > now ? { id: id, email: hit.email, mustChange: hit.mustChange === true } : null;
    const s = Db.get('Sessions', id);
    if (!s || s.revokedAt || !s.expiresAt) return null;
    const exp = new Date(s.expiresAt).getTime();
    if (!(exp > now)) return null;
    const email = String(s.email).toLowerCase();
    const cred = this.findCredential_(email);
    if (!cred) return null; // password removed since this session started
    const out = { id: id, email: email, mustChange: cred.mustChange === true };
    cache.put('sess:' + id, JSON.stringify({ email: email, exp: exp, mustChange: out.mustChange }), Math.max(1, Math.min(300, Math.floor((exp - now) / 1000))));
    return out;
  },

  /** { email: { hasPassword, username, locked, mustChange, lastLoginAt } } for the Users screen. */
  summary_: function () {
    const now = Date.now();
    const out = {};
    Db.all('Credentials').forEach(c => {
      out[String(c.email).toLowerCase()] = {
        hasPassword: !!c.hash, username: c.username || '', mustChange: c.mustChange === true,
        locked: !!(c.lockedUntil && new Date(c.lockedUntil).getTime() > now), lastLoginAt: c.lastLoginAt || null
      };
    });
    return out;
  },

  // ------------------------------------------------------------ hashing

  /** PBKDF2-HMAC-SHA256 with one 32-byte block (RFC 8018 section 5.2). Byte arrays in, Byte array out. */
  pbkdf2Bytes_: function (passwordBytes, saltBytes, iterations) {
    let u = Utilities.computeHmacSha256Signature(saltBytes.concat([0, 0, 0, 1]), passwordBytes);
    const t = u.slice();
    for (let i = 1; i < iterations; i++) {
      u = Utilities.computeHmacSha256Signature(u, passwordBytes);
      for (let j = 0; j < t.length; j++) t[j] ^= u[j]; // signed bytes stay within -128..127 under XOR
    }
    return t;
  },

  hash_: function (password, saltHex, iterations) {
    const peppered = Utilities.computeHmacSha256Signature(String(password), this.pepper_());
    return bytesToHex_(this.pbkdf2Bytes_(peppered, this.hexToBytes_(saltHex), iterations));
  },

  hashNew_: function (password) {
    const salt = this.randomHex_(1); // 128 bits (122 random)
    const iterations = this.iterations_();
    return { hash: this.hash_(password, salt, iterations), salt: salt, iterations: iterations, passwordSetAt: new Date() };
  },

  verify_: function (password, cred) {
    if (!cred || !cred.hash || !cred.salt) return false;
    const n = Math.max(1, Math.min(Number(cred.iterations) || this.iterations_(), 2000000));
    return safeEqual_(this.hash_(password, String(cred.salt), n), String(cred.hash));
  },

  dummy_: function () {
    return { hash: '0'.repeat(64), salt: '00000000000000000000000000000000', iterations: this.iterations_() };
  },

  iterations_: function () {
    const n = Number(getSetting_('AUTH_PBKDF2_ITERATIONS', '')) || ACCOUNTS.DEFAULT_ITERATIONS;
    return Math.max(1000, Math.min(Math.floor(n), 2000000));
  },

  pepper_: function () {
    const props = PropertiesService.getScriptProperties();
    let pepper = props.getProperty('AUTH_PEPPER');
    if (pepper) return pepper;
    return Db.withLock_(() => {
      pepper = props.getProperty('AUTH_PEPPER');
      if (!pepper) {
        pepper = this.randomHex_(2);
        props.setProperty('AUTH_PEPPER', pepper);
      }
      return pepper;
    });
  },

  // ------------------------------------------------------------ helpers

  checkPolicy_: function (password, email, field) {
    const pw = String(password === undefined || password === null ? '' : password);
    const fail = (msg) => { throw new AppError('VALIDATION', msg, { [field]: msg }); };
    if (pw.length < ACCOUNTS.MIN_LENGTH) fail('Use at least ' + ACCOUNTS.MIN_LENGTH + ' characters.');
    if (pw.length > ACCOUNTS.MAX_LENGTH) fail('Use at most ' + ACCOUNTS.MAX_LENGTH + ' characters.');
    if (/^(.)\1+$/.test(pw)) fail('Do not repeat one character.');
    if (ACCOUNTS.COMMON.indexOf(pw.toLowerCase()) !== -1) fail('That password is too common.');
    const local = String(email || '').split('@')[0].toLowerCase();
    if (local.length >= 4 && pw.toLowerCase().indexOf(local) !== -1) fail('Do not use your email name in the password.');
  },

  loginId_: function (v) {
    return String(v === undefined || v === null ? '' : v).trim().toLowerCase().slice(0, 254);
  },

  findCredential_: function (login) {
    const id = this.loginId_(login);
    if (!id) return null;
    const byEmail = id.indexOf('@') !== -1;
    return Db.all('Credentials').filter(c => (byEmail ? String(c.email).toLowerCase() : String(c.username || '').toLowerCase()) === id)[0] || null;
  },

  existingUser_: function (email) {
    const e = String(email || '').trim().toLowerCase();
    if (!e || !Db.get('Users', e)) throw new AppError('NOT_FOUND', 'Add this person on the Users screen first.');
    return e;
  },

  recordFailure_: function (email) {
    Db.withLock_(() => {
      const cred = this.findCredential_(email);
      if (!cred) return;
      const failed = Number(cred.failedCount || 0) + 1;
      const changes = { failedCount: failed };
      if (failed >= ACCOUNTS.MAX_FAILED) {
        changes.failedCount = 0;
        changes.lockedUntil = new Date(Date.now() + ACCOUNTS.LOCK_MINUTES * 60000);
        Log.warn('accounts', 'Account locked after wrong passwords', { email: cred.email, minutes: ACCOUNTS.LOCK_MINUTES });
      }
      Db.setFields('Credentials', cred.email, changes);
    });
  },

  /** Marks matching live sessions revoked and drops their cache entries; returns how many. */
  endSessions_: function (match) {
    const now = new Date();
    const ended = [];
    Db.updateWhere('Sessions', s => {
      if (s.revokedAt || !match(s)) return false;
      s.revokedAt = now;
      ended.push(s.id);
    });
    const cache = CacheService.getScriptCache();
    ended.forEach(id => cache.remove('sess:' + id));
    return ended.length;
  },

  userOut_: function (email, role, mustChange, via) {
    const u = Db.get('Users', email);
    return { email: email, name: (u && u.name) || '', role: role, mustChange: mustChange === true, via: via || 'password' };
  },

  resetAllowed_: function () {
    return String(getSetting_('AUTH_ALLOW_RESET', 'true')).toLowerCase() !== 'false';
  },

  sendResetEmail_: function (email, code) {
    const name = escapeHtml_(appName_());
    const html = '<p>Your ' + name + ' password reset code is:</p><p style="font-size:24px;letter-spacing:4px"><strong>' +
      escapeHtml_(code) + '</strong></p><p>It works once and expires in ' + ACCOUNTS.RESET_MINUTES +
      ' minutes. If you did not ask for it, ignore this email: your password has not changed.</p>';
    const subject = appName_() + ' password reset code';
    if (typeof Messaging !== 'undefined') Messaging.sendEmail(email, subject, html);
    else MailApp.sendEmail({ to: email, subject: subject, htmlBody: html, body: html.replace(/<[^>]+>/g, ' ') });
  },

  /** 64 hex characters from two UUIDs (the docs do not promise cryptographic randomness: see header). */
  newToken_: function () {
    return this.randomHex_(2);
  },

  randomHex_: function (uuids) {
    let s = '';
    for (let i = 0; i < uuids; i++) s += Utilities.getUuid().replace(/-/g, '').toLowerCase();
    return s;
  },

  /** 8 decimal digits, from UUID hex with rejection sampling (no modulo bias). */
  newCode_: function () {
    let digits = '';
    while (digits.length < 8) {
      const hex = Utilities.getUuid().replace(/-/g, '');
      for (let i = 0; i < hex.length && digits.length < 8; i++) {
        const v = parseInt(hex[i], 16);
        if (v < 10) digits += String(v);
      }
    }
    return digits;
  },

  /** 16 characters from TEMP_ALPHABET (no look-alike characters), rejection-sampled from UUID bytes. */
  tempPassword_: function () {
    const a = ACCOUNTS.TEMP_ALPHABET;
    const limit = Math.floor(256 / a.length) * a.length;
    let out = '';
    while (out.length < 16) {
      const bytes = this.hexToBytes_(Utilities.getUuid().replace(/-/g, '')).map(b => b & 0xff);
      for (let i = 0; i < bytes.length && out.length < 16; i++) if (bytes[i] < limit) out += a[bytes[i] % a.length];
    }
    return out;
  },

  sha256Hex_: function (s) {
    return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
  },

  hexToBytes_: function (hex) {
    const out = [];
    for (let i = 0; i + 1 < hex.length; i += 2) {
      const v = parseInt(hex.substr(i, 2), 16);
      out.push(v > 127 ? v - 256 : v); // Apps Script Byte[] values are signed
    }
    return out;
  }
};

/** Trigger (daily): deletes sessions that expired or were revoked more than a day ago. */
function pruneSessions() {
  const started = Date.now();
  try {
    const cutoff = Date.now() - 86400000;
    const old = Db.all('Sessions').filter(s => {
      const end = s.revokedAt ? new Date(s.revokedAt).getTime() : new Date(s.expiresAt).getTime();
      return end < cutoff;
    }).map(s => s.id);
    if (old.length) {
      for (let i = 0; i < old.length; i += 200) Db.bulkRemove('Sessions', old.slice(i, i + 200));
      Log.info('accounts', 'Pruned ' + old.length + ' old sessions');
    }
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Run from the editor once: times password hashing on Google's servers and logs an
 * iteration count for about one second per sign-in. Harmless (computes, stores nothing).
 */
function measurePasswordHashing() {
  const n = 2000;
  const t0 = Date.now();
  AccountsModule.pbkdf2Bytes_(AccountsModule.hexToBytes_('00112233445566778899aabbccddeeff'), AccountsModule.hexToBytes_('0011223344556677'), n);
  const ms = Math.max(1, Date.now() - t0);
  const perSecond = Math.floor(n * 1000 / ms);
  const msg = n + ' iterations took ' + ms + ' ms. For about 1 s per sign-in set the Script Property AUTH_PBKDF2_ITERATIONS to ' +
    Math.max(1000, Math.round(perSecond / 1000) * 1000) + ' (current: ' + AccountsModule.iterations_() + '; OWASP recommends 600,000 for PBKDF2-HMAC-SHA256).';
  console.log(msg);
  return msg;
}


// ============================================================================
// MODULE: Notifications.gs
// ============================================================================

/**
 * Notifications.gs — in-app inbox and delivery preferences for
 * mockups/navigation/notification-center.html, plus notify() for other code.
 *
 * Routes (role 'customer' = anyone signed in; always filtered by the caller's email):
 *   notifications.list        { show: 'unread'|'all' } → newest first, max 100
 *   notifications.markRead    { ids } | { all: true } → { unread }
 *   notifications.prefs.get   → { event: { inapp, email, whatsapp } }
 *   notifications.prefs.save  { prefs } → cleaned prefs
 * Server helper: NotificationsModule.notify(recipient, event, { title, body, link, kind })
 *   — call it from your own routes (e.g. after an approval decision).
 * Trigger: pruneNotifications (daily) — deletes read notifications older than 90 days.
 *
 * Needs: core backend; SCHEMAS Notifications and NotificationPrefs (Schemas.gs).
 * Optional: Messaging.gs for the email channel.
 * Not implemented: the WhatsApp channel. The preference is stored, but sending
 * needs an approved Meta template per event (business-initiated messages
 * outside the 24-hour window must use templates) — add it per project.
 * No push: the bell updates when the page loads or polls.
 */
const NotificationsModule = {
  name: 'notifications',
  tables: ['Notifications', 'NotificationPrefs'], // must exist in SCHEMAS (Schemas.gs)

  /** Events users can configure, with defaults for people who never saved preferences. */
  EVENTS: {
    payment: { inapp: true, email: false, whatsapp: false },
    approval: { inapp: true, email: true, whatsapp: false },
    jobFailed: { inapp: true, email: true, whatsapp: false },
    booking: { inapp: true, email: false, whatsapp: false },
    lowStock: { inapp: true, email: false, whatsapp: false },  // sent by modules/Inventory.gs
    followup: { inapp: true, email: true, whatsapp: false }    // sent by Followups.gs (lead follow-up reminders)
  },
  CHANNELS: ['inapp', 'email', 'whatsapp'],
  KEEP_READ_DAYS: 90,

  routes: {
    'notifications.list': { role: 'customer', handler: (p, ctx) => NotificationsModule.list_(p.show, ctx) },
    'notifications.markRead': { role: 'customer', handler: (p, ctx) => NotificationsModule.markRead_(p, ctx) },
    'notifications.prefs.get': { role: 'customer', handler: (p, ctx) => NotificationsModule.prefsFor_(ctx.email) },
    'notifications.prefs.save': { role: 'customer', handler: (p, ctx) => NotificationsModule.savePrefs_(p.prefs, ctx) }
  },

  triggers: [{ handler: 'pruneNotifications', type: 'daily', atHour: 4 }],

  /**
   * Notifies one person, respecting their preferences.
   * @param {string} recipient email
   * @param {string} event a key of EVENTS
   * @param {{title:string, body?:string, link?:string, kind?:string}} msg
   * @return {{inapp:boolean, email:string}} email: 'accepted' | 'skipped' | 'failed'
   */
  notify: function (recipient, event, msg) {
    if (!Object.prototype.hasOwnProperty.call(this.EVENTS, event)) throw new AppError('CONFIG', 'Unknown notification event "' + event + '".');
    const email = String(recipient || '').trim().toLowerCase();
    if (!email) throw new AppError('VALIDATION', 'Recipient is required.');
    const prefs = this.prefsFor_(email)[event];
    const link = this.safeLink_(msg.link);
    const out = { inapp: false, email: 'skipped' };
    if (prefs.inapp) {
      Db.create('Notifications', { recipient: email, event: event, kind: msg.kind || 'info', title: msg.title, body: msg.body || '', link: link });
      out.inapp = true;
    }
    if (prefs.email && typeof Messaging !== 'undefined') {
      try {
        // Line breaks survive in the HTML part too (a digest is one line per item); render() has escaped the text.
        Messaging.sendEmail(email, msg.title, Messaging.render('<p>{{body}}</p>', { body: msg.body || msg.title }).replace(/\r?\n/g, '<br>'));
        out.email = 'accepted';
      } catch (err) {
        out.email = 'failed';
        Log.warn('notifications', 'Email notification failed', { event: event, error: String(err.message).slice(0, 200) });
      }
    }
    return out;
  },

  list_: function (show, ctx) {
    return Db.all('Notifications')
      .map((n, i) => Object.assign({ i_: i }, n))
      .filter(n => String(n.recipient).toLowerCase() === ctx.email && (show === 'all' || !n.readAt))
      .sort((a, b) => (new Date(b.at) - new Date(a.at)) || (b.i_ - a.i_)) // same second → later row first
      .slice(0, 100)
      .map(n => ({ id: n.id, title: n.title, body: n.body, link: this.safeLink_(n.link), at: n.at, readAt: n.readAt || null, kind: n.kind || 'info', event: n.event }));
  },

  markRead_: function (p, ctx) {
    const ids = Array.isArray(p.ids) ? p.ids.map(String) : [];
    if (!p.all && !ids.length) throw new AppError('VALIDATION', 'Nothing to mark as read.');
    const now = new Date();
    Db.updateWhere('Notifications', r => {
      // Only the caller's own rows, whatever ids they send.
      if (String(r.recipient).toLowerCase() !== ctx.email || r.readAt) return false;
      if (!p.all && ids.indexOf(String(r.id)) === -1) return false;
      r.readAt = now;
    });
    return { unread: this.list_('unread', ctx).length };
  },

  /** Saved preferences merged over the defaults (missing events/channels keep their default). */
  prefsFor_: function (email) {
    const row = email ? Db.get('NotificationPrefs', String(email).toLowerCase()) : null;
    const parsed = row && row.prefs ? (typeof row.prefs === 'string' ? safeJsonParse_(row.prefs, {}) : row.prefs) : {}; // json fields are stored as text
    const saved = parsed && typeof parsed === 'object' ? parsed : {};
    const out = {};
    Object.keys(this.EVENTS).forEach(ev => {
      out[ev] = {};
      this.CHANNELS.forEach(ch => {
        const v = saved[ev] && saved[ev][ch];
        out[ev][ch] = typeof v === 'boolean' ? v : this.EVENTS[ev][ch];
      });
    });
    return out;
  },

  /** Keeps only known events and channels, as booleans. */
  savePrefs_: function (input, ctx) {
    if (!input || typeof input !== 'object') throw new AppError('VALIDATION', 'Preferences are missing.');
    const clean = {};
    Object.keys(this.EVENTS).forEach(ev => {
      clean[ev] = {};
      this.CHANNELS.forEach(ch => { clean[ev][ch] = !!(input[ev] && input[ev][ch] === true); });
    });
    const text = JSON.stringify(clean);
    Db.withLock_(() => {
      if (Db.get('NotificationPrefs', ctx.email)) Db.setFields('NotificationPrefs', ctx.email, { prefs: text });
      else Db.create('NotificationPrefs', { email: ctx.email, prefs: text });
    });
    return clean;
  },

  /** In-app links only: '#route', '?page=…' or an https URL. Anything else (javascript:, data:, …) is dropped. */
  safeLink_: function (link) {
    const s = String(link || '').trim();
    return /^(#|\?|https:\/\/)/.test(s) ? s.slice(0, 500) : '';
  },

  /** Deletes read notifications older than KEEP_READ_DAYS. Rows are rewritten in one block (system sheet, no formulas). */
  prune_: function () {
    const sheetName = SCHEMAS.Notifications.sheet;
    return Db.withLock_(() => {
      const sheet = getSpreadsheet_().getSheetByName(sheetName);
      if (!sheet || sheet.getLastRow() < 2) return 0;
      const width = sheet.getLastColumn();
      const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
      const iAt = headers.indexOf('at'), iRead = headers.indexOf('readAt');
      const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, width);
      const rows = range.getValues();
      const cutoff = Date.now() - this.KEEP_READ_DAYS * 86400000;
      const keep = rows.filter(r => !(r[iRead] && new Date(r[iAt]).getTime() < cutoff));
      if (keep.length === rows.length) return 0;
      range.clearContent();
      if (keep.length) sheet.getRange(2, 1, keep.length, width).setValues(keep.map(r => r.map(sanitizeCellValue_)));
      Db.invalidate_('Notifications');
      return rows.length - keep.length;
    });
  }
};

/** Daily trigger (NotificationsModule.triggers). */
function pruneNotifications() {
  const started = Date.now();
  try {
    const n = NotificationsModule.prune_();
    if (n) Log.info('notifications', 'Pruned ' + n + ' read notifications');
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Delivers a product's daily digest at most once per business day (tz_()): an inbox notification for every
 * active editor and admin, plus an e-mail where their "followup" preference allows it (on unless they turned
 * it off). For a product module's daily trigger: a retried or repeated run the same day sends nothing.
 * @param {string} key short name, e.g. 'INSURANCE'. The day it last went out is the Script Property DIGEST_ON_<KEY>.
 * @param {{title:string, lines:string[], link?:string, kind?:string}} digest nothing is sent when lines is empty
 * @return {{sent:number, reason?:string}} reason: 'busy' | 'already_sent_today' | 'nothing_to_do'
 */
function deliverDailyDigest_(key, digest) {
  const name = 'DIGEST_' + String(key).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  // A lease, not the script lock: notify() writes through Db, which takes the script lock itself.
  if (!acquireLease_(name, 5 * 60 * 1000)) return { sent: 0, reason: 'busy' };
  try {
    const props = PropertiesService.getScriptProperties();
    const today = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
    if (props.getProperty(name.replace(/^DIGEST_/, 'DIGEST_ON_')) === today) return { sent: 0, reason: 'already_sent_today' };
    const lines = ((digest && digest.lines) || []).map(l => (l === null || l === undefined ? '' : String(l))).filter(l => l.trim() !== '');
    if (!lines.length) return { sent: 0, reason: 'nothing_to_do' };
    let sent = 0;
    Db.all('Users').filter(u => u.active === true && Auth.atLeast(u.role, 'editor')).forEach(u => {
      try {
        NotificationsModule.notify(u.email, 'followup', { title: digest.title, kind: digest.kind || 'info', link: digest.link || '', body: lines.join('\n') });
        sent++;
      } catch (err) {
        Log.warn('notifications', 'Digest not delivered', { digest: name, error: String(err.message).slice(0, 200) });
      }
    });
    props.setProperty(name.replace(/^DIGEST_/, 'DIGEST_ON_'), today);
    return { sent: sent };
  } finally {
    releaseLease_(name);
  }
}


// ============================================================================
// MODULE: People.gs
// ============================================================================

/**
 * People.gs — users, roles and attendance for mockups/admin/user-management.html.
 *
 * Routes:
 *   users.list          admin   rows of _Users (lastSeen is not tracked → null)
 *   users.save          admin   add or change a user; never removes the last active admin
 *   permissions.matrix  admin   who may read/write/delete each table, from SCHEMAS[*].access
 *   attendance.today    viewer  every active staff member with today's check-in/out
 *   attendance.checkIn  viewer  check in the caller, server time, once per day
 *
 * Needs: core backend; SCHEMAS Users and Attendance (Schemas.gs).
 *
 * Role changes reach Auth.gs immediately on this server (Users.afterWrite clears
 * the role cache); other running executions can keep the old role for up to
 * AUTH_CACHE_SECONDS (5 minutes).
 * Adding a user here does not share the spreadsheet or the script with them.
 */
const PeopleModule = {
  name: 'people',
  tables: ['Users', 'Attendance'], // must exist in SCHEMAS (Schemas.gs)

  /** Roles that count as staff for attendance (lowest first). */
  STAFF_ROLES: ['viewer', 'editor', 'admin'],

  routes: {
    'users.list': { role: 'admin', handler: (p, ctx) => PeopleModule.listUsers_(ctx) },
    'users.save': { role: 'admin', handler: (p, ctx) => PeopleModule.saveUser_(p, ctx) },
    'permissions.matrix': { role: 'admin', handler: () => PeopleModule.matrix_() },
    'attendance.today': { role: 'viewer', handler: () => PeopleModule.today_() },
    'attendance.checkIn': { role: 'viewer', handler: (p, ctx) => PeopleModule.checkIn_(ctx) }
  },

  listUsers_: function (ctx) {
    // App passwords (modules/Accounts.gs), when that module is part of the project.
    const accounts = typeof AccountsModule !== 'undefined' ? AccountsModule.summary_() : {};
    return Db.all('Users', ctx).map(u => this.userOut_(u, accounts[String(u.email).toLowerCase()]));
  },

  /** { email, name?, role, active, isNew } — isNew true = must not exist yet, false = must exist. */
  saveUser_: function (p, ctx) {
    const errors = {};
    const email = Validate.value({ type: 'email' }, p.email);
    if (email.error || !email.value) errors.email = 'Enter a valid email address.';
    if (APP.ROLES.indexOf(p.role) === -1) errors.role = 'Choose a role.';
    const name = Validate.value({ type: 'string', max: 120 }, p.name);
    if (name.error) errors.name = name.error;
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
    const active = p.active !== false && p.active !== 'false';

    return Db.withLock_(() => {
      const users = Db.all('Users'); // trusted read inside the lock
      const existing = users.filter(u => String(u.email).toLowerCase() === email.value)[0] || null;
      if (p.isNew === true && existing) throw new AppError('VALIDATION', 'User already exists.', { email: 'Already exists.' });
      if (p.isNew === false && !existing) throw new AppError('NOT_FOUND', 'User not found.');

      const activeAdmins = users.filter(u => u.role === 'admin' && u.active === true);
      const losesAdmin = existing && existing.role === 'admin' && existing.active === true && (p.role !== 'admin' || !active);
      if (losesAdmin && activeAdmins.length <= 1) throw new AppError('CONFLICT', 'You cannot remove the last active admin.');

      const changes = { role: p.role, active: active };
      if (p.name !== undefined) changes.name = name.value;
      const saved = existing ? Db.setFields('Users', existing.email, changes)
        : Db.create('Users', Object.assign({ email: email.value }, changes));
      Log.info('people', existing ? 'User updated' : 'User added', { email: email.value, role: p.role, active: active });
      // A deactivated person loses access at once, also in app sessions that are already open.
      if (!active && typeof AccountsModule !== 'undefined') AccountsModule.revokeSessions_(email.value);
      return this.userOut_(saved);
    });
  },

  /** Table permissions straight from SCHEMAS, so the screen can never disagree with what Db enforces. */
  matrix_: function () {
    return {
      roles: APP.ROLES.filter(r => r !== 'none'),
      tables: Object.keys(SCHEMAS).filter(n => !SCHEMAS[n].internal).map(n => {
        const a = SCHEMAS[n].access || {};
        const row = { table: n, read: a.read || 'admin', write: a.write || 'admin', delete: a.delete || 'admin' };
        if (a.ownRows) row.own = { role: a.ownRows.role, ops: (a.ownRows.ops || ['read']).slice() };
        return row;
      })
    };
  },

  /** Active staff with today's check-in times (script time zone). */
  today_: function () {
    const day = formatDate_(new Date(), 'yyyy-MM-dd');
    const rows = Db.all('Attendance').filter(r => r.date && formatDate_(new Date(r.date), 'yyyy-MM-dd') === day);
    return Db.all('Users')
      .filter(u => u.active === true && this.STAFF_ROLES.indexOf(u.role) !== -1)
      .map(u => {
        const a = rows.filter(r => String(r.email).toLowerCase() === String(u.email).toLowerCase())[0] || {};
        return { email: u.email, name: u.name || u.email, inAt: a.inAt || null, outAt: a.outAt || null };
      })
      .sort((x, y) => String(x.name).localeCompare(String(y.name)));
  },

  /** Check-in time comes from the server clock, never from the device. */
  checkIn_: function (ctx) {
    if (!ctx.email) throw new AppError('FORBIDDEN', 'Sign in with your Google account to check in.');
    const now = new Date();
    const day = formatDate_(now, 'yyyy-MM-dd');
    return Db.withLock_(() => {
      const mine = Db.all('Attendance').filter(r => String(r.email).toLowerCase() === ctx.email &&
        r.date && formatDate_(new Date(r.date), 'yyyy-MM-dd') === day)[0];
      if (mine && mine.inAt) throw new AppError('CONFLICT', 'Already checked in at ' + formatDate_(new Date(mine.inAt), 'h:mm a') + '.');
      const user = Db.all('Users').filter(u => String(u.email).toLowerCase() === ctx.email)[0];
      const rec = Db.create('Attendance', { email: ctx.email, name: (user && user.name) || '', date: day, inAt: now });
      return { email: rec.email, name: rec.name || rec.email, inAt: rec.inAt, outAt: null };
    });
  },

  /** `account` (Accounts.gs summary) adds the sign-in method; lastSeen = last password sign-in (Google sign-ins are not tracked). */
  userOut_: function (u, account) {
    const a = account || null;
    return {
      id: u.email, email: u.email, name: u.name || '', role: u.role, active: u.active === true,
      lastSeen: a ? a.lastLoginAt : null,
      account: a ? { hasPassword: a.hasPassword, username: a.username, locked: a.locked, mustChange: a.mustChange } : null
    };
  }
};


// ============================================================================
// MODULE: Settings.gs
// ============================================================================

/**
 * Settings.gs — admin settings and write-only secrets for
 * mockups/admin/settings-configuration.html. All routes: admin.
 *
 * Routes:
 *   settings.get              { values, secrets: { NAME: { set, updatedAt } }, timeZone } — never secret values
 *   settings.save             { values } — allowlisted keys, validated, stored in Script Properties
 *   settings.setSecret        { name, value } — allowlisted names; the value is never returned or logged
 *   settings.testIntegration  { name: 'whatsapp' | 'razorpay' } → { ok, detail }
 *   settings.uploadLogo       { mimeType, base64 } → { bytes, mimeType, brand } — PNG/JPEG/WebP ≤ 48 KB (Branding.gs)
 *   settings.removeLogo       → { removed, brand }
 *
 * Needs: core backend. Optional: Http.gs (testIntegration → CONFIG without it).
 * Where values live: one Script Property per setting (SETTINGS[key].prop), so
 * other code reads them with getSetting_(prop). Used by kit code today:
 *   appName, businessName, companyAddress, taxId, supportEmail, brandColor,
 *   logoUrl, locale, currency → Branding.gs (every page, invoices, emails)
 *   senderName, replyTo → Messaging.gs email defaults
 *   whatsappPhoneId     → WABA_PHONE_ID, read by WhatsApp.gs
 * Keys with `brand` show Branding.gs's resolved value (APP.BRAND default) until saved.
 * The others are stored for your own code (getSetting_('SETTING_…')).
 * The time zone is read-only: it comes from appsscript.json.
 *
 * Security: Script Properties protect secrets from app USERS, not from people
 * who can edit the script project — they can read every property.
 * The two test calls (Graph API phone-number lookup, Razorpay payments list)
 * have not been run against live accounts by the kit's tests (fakes only).
 */
const SettingsModule = {
  name: 'settings',
  tables: [], // must exist in SCHEMAS (Schemas.gs)

  SETTINGS: {
    // Branding (Branding.gs). Patterns repeat BRAND_PATTERNS: top-level code must not read another file's constants.
    appName: { prop: 'SETTING_APP_NAME', brand: 'appName', field: { type: 'string', required: true, max: 60 } },
    businessName: { prop: 'SETTING_BUSINESS_NAME', brand: 'companyName', field: { type: 'string', required: true, max: 120 } },
    companyAddress: { prop: 'SETTING_COMPANY_ADDRESS', brand: 'companyAddress', field: { type: 'text', max: 300 } },
    taxId: { prop: 'SETTING_TAX_ID', brand: 'taxId', field: { type: 'string', max: 40 } },
    supportEmail: { prop: 'SETTING_SUPPORT_EMAIL', brand: 'supportEmail', field: { type: 'email' } },
    brandColor: { prop: 'SETTING_BRAND_COLOR', brand: 'color', field: { type: 'string', pattern: /^#[0-9a-fA-F]{6}$/, patternMessage: 'Use a colour like #1d4ed8.' } },
    logoUrl: { prop: 'SETTING_LOGO_URL', brand: 'logoUrl', field: { type: 'url' } },
    locale: { prop: 'SETTING_LOCALE', brand: 'locale', field: { type: 'string', pattern: /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/, patternMessage: 'Use a language tag like en-IN, en-US or fr-FR.' } },
    currency: { prop: 'SETTING_CURRENCY', brand: 'currency', field: { type: 'string', pattern: /^[A-Z]{3}$/, patternMessage: 'Use a 3-letter currency code like INR, USD or EUR.' } },
    openHour: { prop: 'SETTING_OPEN_HOUR', field: { type: 'string', pattern: /^([01]\d|2[0-3]):[0-5]\d$/, patternMessage: 'Use HH:mm.' }, fallback: '09:00' },
    closeHour: { prop: 'SETTING_CLOSE_HOUR', field: { type: 'string', pattern: /^([01]\d|2[0-3]):[0-5]\d$/, patternMessage: 'Use HH:mm.' }, fallback: '18:00' },
    senderName: { prop: 'SETTING_SENDER_NAME', field: { type: 'string', max: 80 } },
    replyTo: { prop: 'SETTING_REPLY_TO', field: { type: 'email' } },
    remindDaysBefore: { prop: 'SETTING_REMIND_DAYS_BEFORE', field: { type: 'integer', min: 0, max: 30 }, fallback: '3' },
    whatsappPhoneId: { prop: 'WABA_PHONE_ID', field: { type: 'string', pattern: /^\d{5,25}$/, patternMessage: 'Digits only (from Meta → WhatsApp → API setup).' } }
  },

  /** Secret names the UI may set. Values are write-only. */
  SECRETS: ['WABA_TOKEN', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'ANTHROPIC_API_KEY'],
  SECRET_META_PROP: 'SECRET_META', // JSON { NAME: updatedAt ISO } — when each secret was last replaced

  routes: {
    'settings.get': { role: 'admin', handler: () => SettingsModule.get_() },
    'settings.save': { role: 'admin', handler: (p) => SettingsModule.save_(p.values || {}) },
    'settings.setSecret': { role: 'admin', handler: (p) => SettingsModule.setSecret_(p.name, p.value) },
    'settings.testIntegration': { role: 'admin', handler: (p) => SettingsModule.test_(p.name) },
    'settings.uploadLogo': { role: 'admin', handler: (p) => Object.assign(Branding.saveLogo(p.mimeType, p.base64), { brand: getBranding_() }) },
    'settings.removeLogo': { role: 'admin', handler: () => Object.assign(Branding.removeLogo(), { brand: getBranding_() }) }
  },

  get_: function () {
    const props = PropertiesService.getScriptProperties().getProperties();
    const brand = getBranding_();
    const values = {};
    Object.keys(this.SETTINGS).forEach(k => {
      const s = this.SETTINGS[k];
      const raw = Object.prototype.hasOwnProperty.call(props, s.prop) ? props[s.prop]
        : s.brand ? brand[s.brand] : (s.fallback !== undefined ? s.fallback : '');
      values[k] = s.field.type === 'integer' ? Number(raw) || 0 : raw;
    });
    const meta = safeJsonParse_(props[this.SECRET_META_PROP] || '{}', {}) || {};
    const secrets = {};
    this.SECRETS.forEach(n => { secrets[n] = { set: !!props[n], updatedAt: props[n] ? meta[n] || null : null }; });
    return { values: values, secrets: secrets, timeZone: tz_(), brand: brand, logoUploaded: !!props.SETTING_LOGO_ASSET, authMode: authMode_() };
  },

  /** Validates every allowlisted key that was sent; unknown keys are ignored, never stored. */
  save_: function (input) {
    const errors = {};
    const clean = {};
    Object.keys(this.SETTINGS).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(input, k)) return;
      const res = Validate.value(this.SETTINGS[k].field, input[k]);
      if (res.error) errors[k] = res.error;
      else if (this.SETTINGS[k].field.required && (res.value === '' || res.value === null)) errors[k] = 'Required.';
      else clean[k] = res.value;
    });
    const merged = Object.assign({}, this.get_().values, clean);
    if (!errors.openHour && !errors.closeHour && merged.openHour && merged.closeHour && merged.openHour >= merged.closeHour) {
      errors.closeHour = 'Must be after opening time.';
    }
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);

    const props = PropertiesService.getScriptProperties();
    const batch = {};
    Object.keys(clean).forEach(k => {
      const v = clean[k] === null || clean[k] === undefined ? '' : String(clean[k]);
      if (v === '') props.deleteProperty(this.SETTINGS[k].prop); else batch[this.SETTINGS[k].prop] = v;
    });
    if (Object.keys(batch).length) props.setProperties(batch); // keeps all other properties
    Branding.invalidate(); // pages, emails and invoices use the new name/logo/colour right away
    Log.info('settings', 'Settings saved', { keys: Object.keys(clean) });
    return this.get_().values;
  },

  setSecret_: function (name, value) {
    if (this.SECRETS.indexOf(name) === -1) throw new AppError('FORBIDDEN', 'Unknown secret.');
    const v = String(value === undefined || value === null ? '' : value).trim();
    if (v.length < 8) throw new AppError('VALIDATION', 'That does not look like a valid key.', { ['secret-' + name]: 'Too short.' });
    if (v.length > 8000) throw new AppError('VALIDATION', 'Too long for a Script Property (9 KB per value).', { ['secret-' + name]: 'Too long.' });
    const props = PropertiesService.getScriptProperties();
    const meta = safeJsonParse_(props.getProperty(this.SECRET_META_PROP) || '{}', {}) || {};
    meta[name] = new Date().toISOString();
    props.setProperties({ [name]: v, [this.SECRET_META_PROP]: JSON.stringify(meta) });
    Log.info('settings', 'Secret replaced', { property: name }); // never the value (and not a key Log.gs redacts)
    return { set: true, updatedAt: meta[name] };
  },

  /** Checks credentials with one harmless read call. `detail` never echoes secrets or response bodies. */
  test_: function (name) {
    if (typeof Http === 'undefined') throw new AppError('CONFIG', 'Http.gs is not part of this project.');
    if (name === 'whatsapp') {
      const token = getSetting_('WABA_TOKEN', ''), phoneId = getSetting_('WABA_PHONE_ID', '');
      if (!token) return { ok: false, detail: 'WhatsApp access token is not set.' };
      if (!phoneId) return { ok: false, detail: 'WhatsApp phone number id is not set.' };
      const version = getSetting_('GRAPH_API_VERSION', typeof WA_DEFAULT_VERSION !== 'undefined' ? WA_DEFAULT_VERSION : 'v25.0');
      return this.probe_('WhatsApp', 'https://graph.facebook.com/' + encodeURIComponent(version) + '/' + encodeURIComponent(phoneId),
        { Authorization: 'Bearer ' + token },
        (json) => 'Token accepted' + (json && json.display_phone_number ? ' for ' + String(json.display_phone_number).slice(0, 30) : '') + ' (Graph API ' + version + ').');
    }
    if (name === 'razorpay') {
      const id = getSetting_('RAZORPAY_KEY_ID', ''), secret = getSetting_('RAZORPAY_KEY_SECRET', '');
      if (!id) return { ok: false, detail: 'Razorpay key id is not set.' };
      if (!secret) return { ok: false, detail: 'Razorpay key secret is not set.' };
      const mode = /^rzp_live_/.test(id) ? 'live' : /^rzp_test_/.test(id) ? 'test' : 'unknown';
      return this.probe_('Razorpay', 'https://api.razorpay.com/v1/payments?count=1',
        { Authorization: 'Basic ' + Utilities.base64Encode(id + ':' + secret) },
        () => 'Keys accepted (' + mode + ' mode).');
    }
    throw new AppError('VALIDATION', 'Unknown integration.', { name: 'Use whatsapp or razorpay.' });
  },

  probe_: function (label, url, headers, okDetail) {
    try {
      const res = Http.request(url, { method: 'get', headers: headers, maxAttempts: 2 });
      return { ok: true, detail: okDetail(res.json) };
    } catch (err) {
      const status = err && err.status;
      if (status === 401 || status === 403) return { ok: false, detail: label + ' rejected the credentials (HTTP ' + status + ').' };
      if (status) return { ok: false, detail: label + ' answered HTTP ' + status + '.' };
      return { ok: false, detail: 'Could not reach ' + label + '.' };
    }
  }
};


// ============================================================================
// MODULE: Messaging.gs
// ============================================================================

/**
 * Messaging.gs — email + WhatsApp with quota guards, safe templating and an
 * honest failover result (replaces the original "Communicator").
 *
 * Fixes vs. the original:
 *  - Sends with MailApp (scope script.send_mail) instead of GmailApp, which
 *    needs the full, restricted https://mail.google.com/ scope.
 *  - Quota is counted per RECIPIENT (MailApp.getRemainingDailyQuota):
 *    100/day consumer, 1,500/day Workspace (checked 2026-10-17); 50
 *    recipients per message; body max 200 KB consumer / 400 KB Workspace.
 *  - Template values are HTML-escaped; the original inserted raw strings.
 *  - The result says "accepted", not "delivered": WhatsApp delivery arrives
 *    later via webhook, and email has no delivery receipt.
 */
const Messaging = {
  /**
   * @param {string|string[]} to
   * @param {string} subject
   * @param {string} htmlBody already-safe HTML (use render())
   * @param {{name?:string, replyTo?:string, cc?:string, bcc?:string, attachments?:Array, reserve?:number}=} opts
   */
  sendEmail: function (to, subject, htmlBody, opts) {
    const o = opts || {};
    const recipients = [].concat(to).concat(o.cc ? [].concat(o.cc) : []).concat(o.bcc ? [].concat(o.bcc) : [])
      .map(e => String(e).trim()).filter(Boolean);
    if (!recipients.length) throw new AppError('VALIDATION', 'No recipients.');
    if (recipients.length > 50) throw new AppError('VALIDATION', 'At most 50 recipients per message.');
    const remaining = MailApp.getRemainingDailyQuota();
    if (remaining - recipients.length < (o.reserve === undefined ? 5 : o.reserve)) {
      throw new AppError('RATE_LIMIT', 'Daily email quota nearly used up (' + remaining + ' recipients left).');
    }
    MailApp.sendEmail({
      to: [].concat(to).join(','),
      cc: o.cc ? [].concat(o.cc).join(',') : undefined,
      bcc: o.bcc ? [].concat(o.bcc).join(',') : undefined,
      subject: String(subject).slice(0, 250),
      htmlBody: htmlBody,
      body: htmlToText_(htmlBody),
      // Defaults can be changed by admins in the settings screen (modules/Settings.gs).
      name: o.name || getSetting_('SETTING_SENDER_NAME', '') || getBranding_().companyName,
      replyTo: o.replyTo || getSetting_('SETTING_REPLY_TO', '') || undefined,
      attachments: o.attachments || undefined
    });
    return { channel: 'EMAIL', status: 'accepted', recipients: recipients.length };
  },

  /**
   * Renders "Hello {{name}}" with HTML-escaped values. Use {{{raw}}} only for
   * HTML you generated yourself, never for user input.
   */
  render: function (template, data) {
    const d = data || {};
    return String(template)
      .replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (m, k) => String(lookup_(d, k)))
      .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => escapeHtml_(lookup_(d, k)));
  },

  /**
   * WhatsApp template first, email as failover. Returns which channel
   * accepted the message, or throws if none did.
   * @param {{phone?:string, email?:string}} contact
   * @param {{template:string, lang:string, params?:string[], emailSubject:string, emailHtml:string}} msg
   */
  notify: function (contact, msg) {
    const errors = [];
    if (contact.phone && typeof WhatsApp !== 'undefined') {
      try {
        const id = WhatsApp.sendTemplate(contact.phone, msg.template, msg.lang, msg.params || []);
        return { channel: 'WHATSAPP', status: 'accepted', messageId: id };
      } catch (err) {
        errors.push('WhatsApp: ' + err.message);
      }
    }
    if (contact.email) {
      try {
        return Object.assign(this.sendEmail(contact.email, msg.emailSubject, msg.emailHtml), { failover: errors.length > 0 });
      } catch (err) {
        errors.push('Email: ' + err.message);
      }
    }
    throw new AppError('UPSTREAM', 'No channel accepted the message. ' + errors.join(' | '));
  }
};

function lookup_(obj, path) {
  const v = String(path).split('.').reduce((o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), obj);
  if (v === undefined || v === null) return '';
  return v instanceof Date ? formatDate_(v, 'd MMM yyyy') : v;
}

/** Plain-text alternative for clients that do not render HTML. */
function htmlToText_(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/div|\/li|\/h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}


// ============================================================================
// MODULE: Membership.gs
// ============================================================================

/**
 * Membership.gs — AKcelerateHQ Gym & Studio Membership Manager.
 * Handles member profiles, plan subscriptions, 1-click attendance check-ins,
 * installment & renewal payments, renewal reminders, and lapsed win-back workflows.
 */

const MembershipModule = {
  triggers: [{ handler: 'membershipDailyDigest', type: 'daily', atHour: 8 }], // the 8 AM digest
  today_() {
    return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  },

  toDayString_(val) {
    if (!val) return '';
    if (val instanceof Date) return Utilities.formatDate(val, tz_(), 'yyyy-MM-dd');
    const str = String(val).trim();
    if (/^d{4}-d{2}-d{2}$/.test(str)) return str;
    const d = new Date(str);
    if (isNaN(d.getTime())) return str.slice(0, 10);
    return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
  },

  nowIso_() {
    return new Date().toISOString();
  },

  addDays_(dateStr, days) {
    const dayStr = this.toDayString_(dateStr);
    const parts = dayStr.split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
    return d.toISOString().slice(0, 10);
  },

  formatCurrency_(amount) {
    const num = Number(amount) || 0;
    return '₹' + num.toLocaleString('en-IN');
  },

  getDashboard_(p, ctx) {
    const members = Db.all('Members', ctx);
    const subscriptions = Db.all('Subscriptions', ctx);
    const payments = Db.all('Payments', ctx);
    const attendance = Db.all('Attendance', ctx);

    const todayStr = this.today_();
    const next7DaysStr = this.addDays_(todayStr, 7);
    const past60DaysStr = this.addDays_(todayStr, -60);

    const activeMembersCount = members.filter(m => m.status === 'Active' || m.status === 'Expiring Soon').length;
    const checkInsTodayCount = attendance.filter(a => this.toDayString_(a.checkInDate) === todayStr).length;

    // Subscriptions expiring in next 7 days
    const expiringSoonSubs = subscriptions.filter(s => {
      const expDay = this.toDayString_(s.expiryDate);
      return s.status === 'Active' && expDay && expDay >= todayStr && expDay <= next7DaysStr;
    });

    // Lapsed members: expired within past 60 days
    const lapsedSubs = subscriptions.filter(s => {
      const expDay = this.toDayString_(s.expiryDate);
      return expDay && expDay < todayStr && expDay >= past60DaysStr;
    });

    // Monthly revenue: payments made in current month
    const curMonthPrefix = todayStr.slice(0, 7);
    const monthlyRevenue = payments
      .filter(pay => pay.status === 'Paid')
      .reduce((sum, pay) => sum + (Number(pay.amount) || 0), 0);

    // Total active passes
    const totalActivePasses = subscriptions.filter(s => {
      const expDay = this.toDayString_(s.expiryDate);
      return s.status === 'Active' && expDay && expDay >= todayStr;
    }).length;

    // Recent check-ins today
    const recentCheckIns = attendance
      .filter(a => this.toDayString_(a.checkInDate) === todayStr)
      .sort((a, b) => String(b.checkInTime || b.createdAt || '').localeCompare(String(a.checkInTime || a.createdAt || '')))
      .slice(0, 8);

    // Expiring soon member cards
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });

    const expiringMembersList = expiringSoonSubs.map(s => {
      const m = memberMap[s.memberId] || {};
      const expDay = this.toDayString_(s.expiryDate);
      const daysLeft = Math.max(0, Math.round((new Date(expDay).getTime() - new Date(todayStr).getTime()) / (1000 * 60 * 60 * 24)));
      return {
        subscriptionId: s.id,
        memberId: s.memberId,
        memberCode: m.memberCode || '',
        fullName: m.fullName || '',
        phone: m.phone || '',
        planName: s.planName,
        expiryDate: s.expiryDate,
        daysLeft: daysLeft
      };
    });

    return {
      activeMembersCount: activeMembersCount,
      checkInsTodayCount: checkInsTodayCount,
      expiringIn7DaysCount: expiringSoonSubs.length,
      expiringSoonCount: expiringSoonSubs.length,
      lapsedMembersCount: lapsedSubs.length,
      lapsedCount: lapsedSubs.length,
      monthlyRevenue: monthlyRevenue,
      totalActivePasses: totalActivePasses,
      activeSubscriptionsCount: totalActivePasses,
      recentAttendance: recentCheckIns,
      recentCheckIns: recentCheckIns,
      expiringMembersList: expiringMembersList,
      expiringSoonList: expiringMembersList
    };
  },

  listMembers_(p, ctx) {
    const q = p && p.search ? String(p.search).trim().toLowerCase() : '';
    const status = p && p.status ? String(p.status).trim() : '';

    let rows = Db.all('Members', ctx);
    if (status && status !== 'All') {
      rows = rows.filter(m => m.status === status);
    }
    if (q) {
      rows = rows.filter(m => {
        return (m.fullName && m.fullName.toLowerCase().includes(q)) ||
               (m.memberCode && m.memberCode.toLowerCase().includes(q)) ||
               (m.phone && m.phone.includes(q)) ||
               (m.email && m.email.toLowerCase().includes(q));
      });
    }

    rows.sort((a, b) => String(b.memberCode || '').localeCompare(String(a.memberCode || '')));

    const total = rows.length;
    const page = Math.max(1, Number(p && p.page) || 1);
    const pageSize = Math.max(5, Math.min(100, Number(p && p.pageSize) || 25));
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);

    return { rows: slice, total: total, page: page, pageSize: pageSize, pages: Math.ceil(total / pageSize) || 1 };
  },

  getMember_(p, ctx) {
    const id = p && (p.id || p.memberId);
    if (!id) throw new AppError('VALIDATION', 'Member ID is required');
    const member = Db.get('Members', id, ctx);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + id);

    const subscriptions = Db.all('Subscriptions', ctx).filter(s => s.memberId === member.id);
    const payments = Db.all('Payments', ctx).filter(pay => pay.memberId === member.id);
    const attendance = Db.all('Attendance', ctx).filter(a => a.memberId === member.id);

    return {
      member: member,
      ...member,
      subscriptions: subscriptions,
      payments: payments,
      attendance: attendance
    };
  },

  saveMember_(p, ctx) {
    const r = p && p.record ? p.record : p;
    if (!r) throw new AppError('VALIDATION', 'Member record is required');

    return Db.withLock_(() => {
      let code = r.memberCode;
      if (!code && !r.id) {
        const existing = Db.all('Members', ctx);
        const count = existing.length + 1;
        code = 'MEM-' + (count < 10 ? '00' : (count < 100 ? '0' : '')) + count;
      }

      const record = {
        memberCode: code,
        fullName: String(r.fullName || '').trim(),
        phone: String(r.phone || '').trim(),
        email: String(r.email || '').trim().toLowerCase(),
        gender: r.gender || 'Male',
        dob: r.dob || '',
        bloodGroup: String(r.bloodGroup || '').trim(),
        emergencyContact: String(r.emergencyContact || '').trim(),
        medicalNotes: String(r.medicalNotes || '').trim(),
        joinDate: r.joinDate || this.today_(),
        status: r.status || 'Active',
        currentPlan: String(r.currentPlan || '').trim(),
        totalVisits: Math.max(0, Number(r.totalVisits) || 0),
        lastVisitAt: r.lastVisitAt || '',
        notes: String(r.notes || '').trim()
      };

      if (r.id) {
        return Db.update('Members', r.id, record, ctx);
      } else {
        return Db.create('Members', record, ctx);
      }
    });
  },

  listPlans_(p, ctx) {
    let rows = Db.all('Plans', ctx);
    rows.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    return { rows: rows, total: rows.length };
  },

  savePlan_(p, ctx) {
    const r = p && p.record ? p.record : p;
    if (!r) throw new AppError('VALIDATION', 'Plan record is required');

    return Db.withLock_(() => {
      let code = r.planCode;
      if (!code && !r.id) {
        const existing = Db.all('Plans', ctx);
        const count = existing.length + 1;
        code = 'PLN-' + (count < 10 ? '00' : (count < 100 ? '0' : '')) + count;
      }

      const record = {
        planCode: code,
        name: String(r.name || '').trim(),
        category: r.category || 'Gym Access',
        durationDays: Math.max(1, Number(r.durationDays) || 30),
        sessionCount: Math.max(0, Number(r.sessionCount) || 0),
        price: Math.max(0, Number(r.price) || 0),
        active: r.active !== undefined ? Boolean(r.active) : true,
        description: String(r.description || '').trim()
      };

      if (r.id) {
        return Db.update('Plans', r.id, record, ctx);
      } else {
        return Db.create('Plans', record, ctx);
      }
    });
  },

  listSubscriptions_(p, ctx) {
    const memberId = p && p.memberId ? String(p.memberId).trim() : '';
    let rows = Db.all('Subscriptions', ctx);
    if (memberId) rows = rows.filter(s => s.memberId === memberId);
    rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return { rows: rows, total: rows.length };
  },

  createSubscription_(p, ctx) {
    const memberId = String(p && p.memberId || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Member ID is required');
    const planId = String(p && p.planId || '').trim();
    if (!planId) throw new AppError('VALIDATION', 'Plan ID is required');

    return Db.withLock_(() => {
      const member = Db.get('Members', memberId, ctx);
      if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);
      const plan = Db.get('Plans', planId, ctx);
      if (!plan) throw new AppError('NOT_FOUND', 'Plan not found: ' + planId);

      const startDate = p.startDate || this.today_();
      const expiryDate = this.addDays_(startDate, Number(plan.durationDays) || 30);
      const fee = p.customPrice !== undefined ? Math.max(0, Number(p.customPrice)) : Number(plan.price || 0);

      const subCode = this.nextCode_('Subscriptions', 'subCode', 'SUB-');

      const subRecord = {
        subCode: subCode,
        memberId: member.id,
        planId: plan.id,
        planName: plan.name,
        startDate: startDate,
        expiryDate: expiryDate,
        originalExpiryDate: expiryDate,
        totalFee: fee,
        paidAmount: fee,
        balanceDue: 0,
        status: 'Active',
        frozenDays: 0,
        freezeReason: ''
      };

      const createdSub = Db.create('Subscriptions', subRecord, ctx);

      // Create Payment invoice/receipt record
      const invNumber = this.nextCode_('Payments', 'invoiceNumber', 'INV-');

      const paymentRecord = {
        invoiceNumber: invNumber,
        memberId: member.id,
        subscriptionId: createdSub.id,
        paymentType: 'Membership Renewal / Plan Fee',
        amount: fee,
        paymentDate: p.paymentDate || this.today_(),
        paymentMode: p.paymentMode || 'UPI / Google Pay',
        transactionRef: String(p.transactionRef || '').trim(),
        status: 'Paid',
        notes: 'Payment for ' + plan.name + ' (' + startDate + ' to ' + expiryDate + ')'
      };

      const createdPay = Db.create('Payments', paymentRecord, ctx);

      // Update Member status and active plan
      Db.update('Members', member.id, {
        status: 'Active',
        currentPlan: plan.name
      }, ctx);

      return {
        ok: true,
        subscription: createdSub,
        payment: createdPay,
        ...createdSub
      };
    });
  },

  freezeSubscription_(p, ctx) {
    const subId = String(p && (p.subscriptionId || p.id) || '').trim();
    if (!subId) throw new AppError('VALIDATION', 'Subscription ID is required');
    const freezeDays = Math.max(1, Number(p.freezeDays) || 15);
    const reason = String(p.reason || 'Medical / Travel Freeze').trim();

    return Db.withLock_(() => {
      const sub = Db.get('Subscriptions', subId, ctx);
      if (!sub) throw new AppError('NOT_FOUND', 'Subscription not found: ' + subId);
      if (sub.status === 'Expired' || sub.status === 'Cancelled') throw new AppError('VALIDATION', 'Only a running pass can be frozen: this one is ' + sub.status + '.');

      const oldExpiry = this.toDayString_(sub.expiryDate) || this.today_();
      const newExpiry = this.addDays_(oldExpiry, freezeDays);
      const totalFrozen = (Number(sub.frozenDays) || 0) + freezeDays;
      // The freeze runs from today (or from the end of a freeze still running) for freezeDays days; then it ends
      // by itself and the member can come in again.
      const today = this.today_();
      const runningUntil = sub.status === 'Frozen' ? this.toDayString_(sub.frozenUntil) : '';
      const frozenUntil = this.addDays_(runningUntil && runningUntil >= today ? this.addDays_(runningUntil, 1) : today, freezeDays - 1);

      const updatedSub = Db.update('Subscriptions', sub.id, {
        expiryDate: newExpiry,
        status: 'Frozen',
        frozenDays: totalFrozen,
        freezeReason: reason,
        frozenUntil: frozenUntil
      }, ctx);

      // Update member status
      Db.update('Members', sub.memberId, { status: 'Frozen' }, ctx);

      return {
        ok: true,
        subscription: updatedSub,
        extendedTo: newExpiry,
        daysAdded: freezeDays
      };
    });
  },

  listPayments_(p, ctx) {
    const memberId = p && p.memberId ? String(p.memberId).trim() : '';
    let rows = Db.all('Payments', ctx);
    if (memberId) rows = rows.filter(pay => pay.memberId === memberId);
    rows.sort((a, b) => String(b.paymentDate || '').localeCompare(String(a.paymentDate || '')));
    return { rows: rows, total: rows.length };
  },

  /**
   * The next number of a yearly series (INV-2026-004 after the highest INV-2026-NNN on file), in the gym's own year.
   * A count of rows repeats a number once a row is removed. Call it inside Db.withLock_.
   */
  nextCode_(table, field, stem) {
    const prefix = stem + Utilities.formatDate(new Date(), tz_(), 'yyyy') + '-';
    let max = 0;
    Db.all(table).forEach(r => {
      const code = String(r[field] || '');
      if (code.indexOf(prefix) === 0 && /^\d+$/.test(code.slice(prefix.length))) max = Math.max(max, Number(code.slice(prefix.length)));
    });
    return prefix + String(max + 1).padStart(3, '0');
  },

  /**
   * A fee receipt: money received from a known member, above zero, numbered by the app, once. A receipt is never
   * rewritten (the page has no edit; an id here was a way to change a paid amount after the fact). A pass may be
   * named by its code (SUB-2026-004, as the form asks) or its id, and must be the member's own.
   */
  savePayment_(p, ctx) {
    const r = p && p.record ? p.record : p;
    if (!r) throw new AppError('VALIDATION', 'Payment record is required');
    if (r.id) throw new AppError('CONFLICT', 'A receipt is not changed after it is issued. Record a new payment instead.');
    const memberId = String(r.memberId || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Choose the member.', { memberId: 'Required.' });
    const amount = Number(r.amount);
    if (!isFinite(amount) || amount <= 0) throw new AppError('VALIDATION', 'Enter the amount received.', { amount: 'Above zero.' });
    const day = r.paymentDate ? this.toDayString_(r.paymentDate) : this.today_();
    if (!day) throw new AppError('VALIDATION', 'Write the payment date as YYYY-MM-DD.', { paymentDate: 'A date.' });
    if (day > this.today_()) throw new AppError('VALIDATION', 'A payment cannot be dated in the future.', { paymentDate: 'Today or earlier.' });

    return Db.withLock_(() => {
      const member = Db.get('Members', memberId, ctx);
      if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);
      let subscriptionId = '';
      const named = String(r.subscriptionId || '').trim();
      if (named) {
        const sub = Db.all('Subscriptions', ctx).filter(s => s.id === named || String(s.subCode || '').toUpperCase() === named.toUpperCase())[0];
        if (!sub) throw new AppError('NOT_FOUND', 'No pass ' + named + '.');
        if (sub.memberId !== member.id) throw new AppError('CONFLICT', sub.subCode + ' is another member\'s pass.');
        subscriptionId = sub.id;
      }
      return Db.create('Payments', {
        invoiceNumber: this.nextCode_('Payments', 'invoiceNumber', 'INV-'),
        memberId: member.id,
        subscriptionId: subscriptionId,
        paymentType: String(r.paymentType || 'Gym Fee').trim().slice(0, 80),
        amount: amount,
        paymentDate: day,
        paymentMode: String(r.paymentMode || 'UPI').slice(0, 40),
        transactionRef: String(r.transactionRef || '').trim().slice(0, 80),
        status: 'Paid',
        notes: String(r.notes || '').trim().slice(0, 300)
      }, ctx);
    });
  },

  draftPaymentWhatsapp_(p, ctx) {
    const id = p && (p.paymentId || p.id);
    if (!id) throw new AppError('VALIDATION', 'Payment ID is required');

    const payment = Db.get('Payments', id, ctx);
    if (!payment) throw new AppError('NOT_FOUND', 'Payment not found: ' + id);

    const member = Db.get('Members', payment.memberId, ctx);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found');

    const text = [
      '🏋️ *Membership Fee Payment Receipt* ✅',
      'Dear ' + member.fullName + ' (' + member.memberCode + '),',
      '',
      'Thank you for your payment! Here is your receipt from *' + businessName_('our studio') + '*:',
      '',
      '🧾 *Invoice #:* ' + payment.invoiceNumber,
      '💵 *Amount Paid:* ' + this.formatCurrency_(payment.amount),
      '📅 *Payment Date:* ' + (this.toDayString_(payment.paymentDate) || this.today_()),
      '💳 *Mode:* ' + (payment.paymentMode || 'UPI'),
      payment.transactionRef ? ('🔗 *Ref / UTR:* ' + payment.transactionRef) : '',
      '📌 *Purpose:* ' + (payment.paymentType || 'Membership Fee'),
      '',
      // Not "your pass is active": a payment can be for anything (a PT top-up, an old due), whatever the pass says.
      'Thank you, and see you at the studio! 💪'
    ].filter(Boolean).join(String.fromCharCode(10));

    return { draft: text, text: text, phone: member.phone || '' };
  },

  // ------------------------------------------------------------------ the door

  /** The plan category of each entry zone: a session pack of that category is used there before any other pass. */
  ZONE_CATEGORY: {
    'Main Gym Floor': 'Gym Access',
    'Studio 1 - Yoga': 'Yoga & Pilates',
    'CrossFit Arena': 'CrossFit / HIIT',
    'Pool / Spa': 'Swimming / Spa',
    'PT Studio': 'Personal Training (PT)'
  },

  /** 'YYYY-MM-DD' → a day number, for counting days between dates. */
  dayNo_(day) {
    const p = String(day || '').split('-').map(Number);
    return p.length === 3 && p[0] ? Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000) : NaN;
  },

  /** 'YYYY-MM-DD' → '10 Nov 2026', for messages the desk reads out. */
  fmtDay_(day) {
    const p = String(day || '').split('-').map(Number);
    if (p.length !== 3 || !p[0]) return String(day || '');
    return p[2] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p[1] - 1] + ' ' + p[0];
  },

  /**
   * The door decision for a member entering `zone` now. Reads only.
   * { allowed, reason: 'OK'|'NO_PASS'|'EXPIRED'|'NOT_STARTED'|'FROZEN'|'SESSIONS_USED', message, warnings: [],
   *   pass: { id, name, expiryDate, sessionsTotal, sessionsLeft } | null }
   * Which pass a visit uses: a session pack for this zone first (the earliest to end), then an unlimited pass, then
   * any other session pack. A session pack's sessions are the visits recorded against it.
   */
  doorVerdict_(member, zone, ctx) {
    const today = this.today_();
    const plans = {};
    Db.all('Plans', ctx).forEach(pl => { plans[pl.id] = pl; });
    const used = {};
    Db.all('Attendance', ctx).forEach(a => { if (a.subscriptionId) used[a.subscriptionId] = (used[a.subscriptionId] || 0) + 1; });
    const passes = Db.all('Subscriptions', ctx).filter(s => s.memberId === member.id && s.status !== 'Cancelled').map(s => {
      const plan = plans[s.planId] || {};
      const total = Math.max(0, Number(plan.sessionCount) || 0);
      const frozenUntil = this.toDayString_(s.frozenUntil);
      return {
        id: s.id, name: s.planName || plan.name || 'Pass', category: plan.category || '', status: s.status,
        start: this.toDayString_(s.startDate), end: this.toDayString_(s.expiryDate),
        frozenUntil: frozenUntil, freezeReason: s.freezeReason || '',
        total: total, left: total ? Math.max(0, total - (used[s.id] || 0)) : null,
        frozen: s.status === 'Frozen' && (!frozenUntil || frozenUntil >= today)
      };
    });
    const inDates = (v) => !!v.start && !!v.end && v.start <= today && today <= v.end;
    const usable = passes.filter(v => (v.status === 'Active' || (v.status === 'Frozen' && !v.frozen)) && inDates(v) && (!v.total || v.left > 0));
    const endsFirst = (a, b) => a.end.localeCompare(b.end);
    const category = this.ZONE_CATEGORY[zone] || '';
    const pick = usable.filter(v => v.total && v.category === category).sort(endsFirst)[0] ||
      usable.filter(v => !v.total).sort((a, b) => b.end.localeCompare(a.end))[0] ||
      usable.filter(v => v.total).sort(endsFirst)[0];
    const show = (v) => ({ id: v.id, name: v.name, expiryDate: v.end, sessionsTotal: v.total, sessionsLeft: v.left });
    if (pick) {
      const warnings = [];
      const daysLeft = this.dayNo_(pick.end) - this.dayNo_(today);
      if (daysLeft <= 7) warnings.push((daysLeft === 0 ? 'Last day of the pass' : 'Pass ends in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's')) + ' (' + this.fmtDay_(pick.end) + '): offer a renewal.');
      if (pick.total && pick.left - 1 <= 2) warnings.push(pick.left === 1 ? 'This is the last session of the pack.' : 'Only ' + (pick.left - 1) + ' session' + (pick.left - 1 === 1 ? '' : 's') + ' left after this visit.');
      return {
        allowed: true, reason: 'OK', pass: show(pick), warnings: warnings,
        message: pick.name + ' · valid until ' + this.fmtDay_(pick.end) + (pick.total ? ' · ' + pick.left + ' of ' + pick.total + ' sessions left' : '')
      };
    }
    const refuse = (reason, message, v) => ({ allowed: false, reason: reason, message: message, pass: v ? show(v) : null, warnings: [] });
    const frozen = passes.filter(v => v.frozen)[0];
    if (frozen) {
      return refuse('FROZEN', 'Membership frozen' + (frozen.frozenUntil ? ' until ' + this.fmtDay_(frozen.frozenUntil) : '') +
        (frozen.freezeReason ? ' (' + frozen.freezeReason + ')' : '') + '. Unfreeze it if they are back early.', frozen);
    }
    const spent = passes.filter(v => v.status === 'Active' && v.total && v.left === 0 && inDates(v))[0];
    if (spent) return refuse('SESSIONS_USED', 'All ' + spent.total + ' sessions of ' + spent.name + ' are used. Sell a new pack.', spent);
    const later = passes.filter(v => v.status === 'Active' && v.start > today).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (later) return refuse('NOT_STARTED', later.name + ' starts on ' + this.fmtDay_(later.start) + '.', later);
    const ended = passes.filter(v => v.end && v.end < today).sort((a, b) => b.end.localeCompare(a.end))[0];
    if (ended) return refuse('EXPIRED', ended.name + ' ended on ' + this.fmtDay_(ended.end) + '. Renew it to let them in.', ended);
    return refuse('NO_PASS', 'No pass yet. Issue one to let them in.', null);
  },

  /** For the desk, before anyone presses Check in: may this member go in, on which pass, and why not. */
  doorCheck_(p, ctx) {
    const memberId = String((p && (p.memberId || p.id)) || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Member ID is required');
    const member = Db.get('Members', memberId, ctx);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);
    const zone = (p && p.entryZone) || 'Main Gym Floor';
    return Object.assign({ memberId: member.id, memberName: member.fullName, zone: zone }, this.doorVerdict_(member, zone, ctx));
  },

  /** Passes whose dates are over become Expired; a freeze whose period is over ends. Call inside the lock. */
  tidyPasses_(member, ctx) {
    const today = this.today_();
    Db.all('Subscriptions', ctx).filter(s => s.memberId === member.id).forEach(s => {
      const end = this.toDayString_(s.expiryDate);
      const frozenUntil = this.toDayString_(s.frozenUntil);
      if (s.status === 'Frozen' && frozenUntil && frozenUntil < today) {
        Db.update('Subscriptions', s.id, { status: end && end < today ? 'Expired' : 'Active', freezeReason: '' }, ctx);
        if (member.status === 'Frozen') Db.update('Members', member.id, { status: 'Active' }, ctx);
      } else if (s.status === 'Active' && end && end < today) {
        Db.update('Subscriptions', s.id, { status: 'Expired' }, ctx);
      }
    });
  },

  /**
   * Check-in at the desk. Lets a member in only on a valid pass, and uses up a session of a session pack.
   * p: { memberId, entryZone, override?, overrideReason? }. Without a valid pass the answer is
   * { allowed: false, reason, message } and nothing is recorded, unless desk staff let them in once with a
   * written reason (recorded with their e-mail).
   */
  checkInMember_(p, ctx) {
    const memberId = String(p && (p.memberId || p.id) || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Member ID is required');
    const override = p.override === true || p.override === 'true';
    const overrideReason = String((p && p.overrideReason) || '').trim().slice(0, 200);
    if (override && !overrideReason) throw new AppError('VALIDATION', 'Write why they are let in without a valid pass.', { overrideReason: 'Required.' });

    return Db.withLock_(() => {
      const member = Db.get('Members', memberId, ctx);
      if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);

      const todayStr = this.today_();
      const now = new Date();
      const timeStr = Utilities.formatDate(now, tz_(), 'HH:mm:ss');
      const entryZone = p.entryZone || 'Main Gym Floor';

      this.tidyPasses_(member, ctx);
      const verdict = this.doorVerdict_(member, entryZone, ctx);
      if (verdict.reason === 'EXPIRED' && member.status !== 'Lapsed') Db.update('Members', member.id, { status: 'Lapsed' }, ctx);

      // The same member scanned again within 30 minutes: one visit, not two (and not two sessions).
      const recentAttendance = Db.all('Attendance', ctx).filter(a => a.memberId === member.id && this.toDayString_(a.checkInDate) === todayStr);
      if (recentAttendance.length) {
        const lastCheckIn = recentAttendance[recentAttendance.length - 1];
        if (lastCheckIn.checkInTime) {
          const lastParts = lastCheckIn.checkInTime.split(':').map(Number);
          const curParts = timeStr.split(':').map(Number);
          const diffMinutes = (curParts[0] * 60 + curParts[1]) - (lastParts[0] * 60 + lastParts[1]);
          if (diffMinutes >= 0 && diffMinutes < 30) {
            return {
              ok: true,
              throttled: true,
              allowed: true,
              message: 'Already checked in ' + diffMinutes + ' mins ago at ' + lastCheckIn.checkInTime,
              attendance: lastCheckIn,
              member: member,
              verdict: verdict
            };
          }
        }
      }

      if (!verdict.allowed && !override) {
        return { ok: true, allowed: false, reason: verdict.reason, message: verdict.message, member: member, verdict: verdict };
      }

      const pass = verdict.allowed ? verdict.pass : null;
      const createdAttendance = Db.create('Attendance', {
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.fullName,
        checkInTime: timeStr,
        checkInDate: todayStr,
        entryZone: entryZone,
        status: verdict.allowed ? 'Checked In' : 'Let in without a valid pass',
        notes: verdict.allowed
          ? verdict.warnings.join(' ')
          : 'Let in by ' + ((ctx && ctx.email) || 'desk staff') + ': ' + overrideReason + ' (' + verdict.message + ')',
        subscriptionId: pass ? pass.id : ''
      }, ctx);

      const updatedMember = Db.update('Members', member.id, {
        totalVisits: (Number(member.totalVisits) || 0) + 1,
        lastVisitAt: todayStr + ' ' + timeStr
      }, ctx);

      const sessionsLeft = pass && pass.sessionsTotal ? pass.sessionsLeft - 1 : null;
      return {
        ok: true,
        allowed: true,
        overridden: !verdict.allowed,
        attendance: createdAttendance,
        member: updatedMember,
        pass: pass,
        sessionsLeft: sessionsLeft,
        message: pass
          ? 'Let in on ' + pass.name + (sessionsLeft !== null ? ': ' + sessionsLeft + ' of ' + pass.sessionsTotal + ' sessions left' : '')
          : 'Let in without a valid pass. Your reason is recorded.',
        warning: verdict.allowed ? (verdict.warnings.join(' ') || null) : verdict.message
      };
    });
  },

  /** A frozen member is back: the pass is active again, and freeze days not used come off the expiry. */
  unfreezeSubscription_(p, ctx) {
    const subId = String(p && (p.subscriptionId || p.id) || '').trim();
    if (!subId) throw new AppError('VALIDATION', 'Subscription ID is required');
    return Db.withLock_(() => {
      const sub = Db.get('Subscriptions', subId, ctx);
      if (!sub) throw new AppError('NOT_FOUND', 'Subscription not found: ' + subId);
      if (sub.status !== 'Frozen') throw new AppError('VALIDATION', (sub.planName || 'This pass') + ' is ' + sub.status + ', not frozen.');
      const today = this.today_();
      const frozenUntil = this.toDayString_(sub.frozenUntil);
      const unused = frozenUntil && frozenUntil >= today ? this.dayNo_(frozenUntil) - this.dayNo_(today) + 1 : 0;
      const changes = { status: 'Active', freezeReason: '', frozenUntil: '' };
      if (unused > 0) {
        changes.expiryDate = this.addDays_(this.toDayString_(sub.expiryDate), -unused);
        changes.frozenDays = Math.max(0, (Number(sub.frozenDays) || 0) - unused);
      }
      const saved = Db.update('Subscriptions', sub.id, changes, ctx);
      const member = Db.get('Members', sub.memberId, ctx);
      if (member && member.status === 'Frozen') Db.update('Members', member.id, { status: 'Active' }, ctx);
      return { ok: true, subscription: saved, daysReturned: unused };
    });
  },

  listAttendance_(p, ctx) {
    const todayStr = this.today_();
    const date = p && p.date ? String(p.date).trim() : todayStr;
    let rows = Db.all('Attendance', ctx);
    if (date) rows = rows.filter(a => this.toDayString_(a.checkInDate) === date);
    rows.sort((a, b) => String(b.checkInTime || '').localeCompare(String(a.checkInTime || '')));
    return { rows: rows, total: rows.length };
  },

  listRenewals_(p, ctx) {
    const todayStr = this.today_();
    const windowDays = Math.max(1, Number(p && p.days) || 14);
    const futureDateStr = this.addDays_(todayStr, windowDays);

    const subscriptions = Db.all('Subscriptions', ctx);
    const members = Db.all('Members', ctx);
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });

    const expiring = subscriptions.filter(s => {
      const expDay = this.toDayString_(s.expiryDate);
      return expDay && expDay >= todayStr && expDay <= futureDateStr;
    }).map(s => {
      const m = memberMap[s.memberId] || {};
      const expDay = this.toDayString_(s.expiryDate);
      const daysLeft = Math.max(0, Math.round((new Date(expDay).getTime() - new Date(todayStr).getTime()) / (1000 * 60 * 60 * 24)));
      return {
        subscriptionId: s.id,
        memberId: s.memberId,
        memberCode: m.memberCode || '',
        fullName: m.fullName || '',
        phone: m.phone || '',
        email: m.email || '',
        planName: s.planName || '',
        expiryDate: s.expiryDate,
        totalFee: s.totalFee,
        daysLeft: daysLeft
      };
    }).sort((a, b) => String(a.expiryDate).localeCompare(String(b.expiryDate)));

    return { rows: expiring, total: expiring.length };
  },

  draftRenewalWhatsapp_(p, ctx) {
    const memberId = String(p && (p.memberId || p.id) || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Member ID is required');

    const member = Db.get('Members', memberId, ctx);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);

    const subscriptions = Db.all('Subscriptions', ctx).filter(s => s.memberId === member.id);
    const sub = subscriptions[0] || {};

    // Only what the studio has said: its name (⚙ Business settings) and its own UPI ID (the Script Property
    // UPI_PAYMENT_VPA), or no UPI line. v0.3.0 sent every member to the UPI ID "fitnessstudio@hdfcbank" written into
    // the app, with a "7 days complimentary" extension nobody offered.
    const studio = businessName_('our studio');
    const upi = String(getSetting_('UPI_PAYMENT_VPA', '') || '').trim();
    const text = [
      '🔔 *Membership Renewal Reminder* 🏋️',
      'Dear ' + member.fullName + ' (' + member.memberCode + '),',
      '',
      'Greetings from *' + studio + '*! This is a gentle reminder that your *' + (sub.planName || 'membership') + '* pass is due for renewal on *' + (this.toDayString_(sub.expiryDate) || 'soon') + '*.',
      '',
      upi ? '💳 *Pay by UPI:* ' + upi + ' (' + studio + ')' : '',
      upi ? 'Kindly share the payment screenshot once it is done, and we will extend your pass.' : 'Reply to this message to renew, and we will extend your pass.',
      'Keep up the dedication! 🥇'
    ].filter(Boolean).join(String.fromCharCode(10));

    return { draft: text, text: text, phone: member.phone || '' };
  },

  listLapsedMembers_(p, ctx) {
    const todayStr = this.today_();
    const pastDays = Math.max(7, Number(p && p.days) || 60);
    const cutoffDate = this.addDays_(todayStr, -pastDays);

    const subscriptions = Db.all('Subscriptions', ctx);
    const members = Db.all('Members', ctx);
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });

    // Active members have at least one active pass >= today
    const activeMemberIds = new Set(
      subscriptions.filter(s => s.status === 'Active' && this.toDayString_(s.expiryDate) >= todayStr).map(s => s.memberId)
    );

    const lapsedMembers = members.filter(m => {
      if (activeMemberIds.has(m.id)) return false;
      return m.status === 'Lapsed' || subscriptions.some(s => s.memberId === m.id && this.toDayString_(s.expiryDate) < todayStr && this.toDayString_(s.expiryDate) >= cutoffDate);
    }).map(m => {
      const subs = subscriptions.filter(s => s.memberId === m.id).sort((a, b) => String(b.expiryDate).localeCompare(String(a.expiryDate)));
      const lastSub = subs[0] || {};
      return {
        id: m.id,
        memberId: m.id,
        memberCode: m.memberCode,
        fullName: m.fullName,
        phone: m.phone,
        currentPlan: m.currentPlan || lastSub.planName || 'Gym Access',
        expiryDate: lastSub.expiryDate || '',
        status: m.status
      };
    });

    return { rows: lapsedMembers, total: lapsedMembers.length };
  },

  draftLapsedWinbackWhatsapp_(p, ctx) {
    const memberId = String(p && (p.memberId || p.id) || '').trim();
    if (!memberId) throw new AppError('VALIDATION', 'Member ID is required');

    const member = Db.get('Members', memberId, ctx);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + memberId);

    // No offer: v0.3.0 promised a 20% rebate, a free extension, a free training session and no re-joining fee that
    // no studio had set up. A studio that has an offer adds it to the message before sending.
    const text = [
      '👋 *We miss you at the Gym!* 🏋️‍♂️',
      'Hey ' + member.fullName + ',',
      '',
      "Your workout family at *" + businessName_('our studio') + "* noticed you haven't been in for a while. Fitness journeys have pauses, but getting back into momentum is what counts!",
      '',
      "Reply to this message and we will help you get back to training. We'd love to have you back! 🔥"
    ].join(String.fromCharCode(10));

    return { draft: text, text: text, phone: member.phone || '' };
  }
};

/**
 * membershipDailyDigest_ — Daily 8 AM morning briefing.
 * Leased and protected against duplicate executions.
 */
/** The daily briefing, delivered once a day to every active editor and admin (trigger: membershipDailyDigest). */
function membershipDailyDigest_() {
  const todayStr = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  const adminEmail = effectiveEmail_();
  const ctx = { email: adminEmail, role: 'admin' };
  const dash = MembershipModule.getDashboard_({}, ctx);

  const subject = '[' + APP.NAME + '] Daily Studio Operations Digest - ' + todayStr;
  const body = [
    'Good morning Studio Manager,',
    '',
    'Here is your daily fitness operations summary for ' + todayStr + ':',
    '',
    '• Active Members: ' + dash.activeMembersCount,
    '• Total Active Passes: ' + dash.totalActivePasses,
    '• Check-Ins Today: ' + dash.checkInsTodayCount,
    '• Passes Expiring in Next 7 Days: ' + dash.expiringIn7DaysCount,
    '• Lapsed Members (Past 60 Days): ' + dash.lapsedMembersCount,
    '• Monthly Revenue Collected: ' + MembershipModule.formatCurrency_(dash.monthlyRevenue),
    '',
    'Expiring Members Radar:',
    dash.expiringMembersList.map(m => ' - ' + m.fullName + ' (' + m.memberCode + '): ' + m.planName + ' expires in ' + m.daysLeft + ' days (' + m.expiryDate + ')').join(String.fromCharCode(10)) || ' (None)',
    '',
    'Have an energetic and high-retention day!'
  ].join(String.fromCharCode(10));

  const delivery = deliverDailyDigest_('MEMBERSHIP', { title: subject, lines: body.split(String.fromCharCode(10)) });
  if (delivery.reason === 'already_sent_today' || delivery.reason === 'busy') {
    return { ok: false, skipped: true, status: 'skipped', reason: delivery.reason, sent: 0 };
  }
  Log.info('digest', 'Daily membership digest compiled', { expiring: dash.expiringIn7DaysCount, lapsed: dash.lapsedMembersCount });
  return {
    ok: true,
    sent: delivery.sent,
    summary: dash,
    expiringSoon: dash.expiringIn7DaysCount,
    lapsedCount: dash.lapsedMembersCount
  };
}

/** Daily 8 AM trigger (MembershipModule.triggers, installed by "Install triggers"). Sends at most once a day. */
function membershipDailyDigest() {
  const started = Date.now();
  try {
    const r = membershipDailyDigest_() || {};
    return { sent: r.sent || 0, reason: r.reason }; // any page visitor can call a public function: return only the delivery outcome
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

// ============================================================================
// MODULE: Schemas.gs
// ============================================================================

/**
 * Schemas.gs — database schemas and initial data seeding for gym/studio management.
 */

const SCHEMAS = {
  Members: {
    internal: true,
    sheet: 'Members',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      memberCode: { type: 'string', required: true },
      fullName: { type: 'string', required: true },
      phone: { type: 'phone', required: true },
      email: { type: 'email' },
      gender: { type: 'enum', values: ['Male', 'Female', 'Other'] },
      dob: { type: 'date' },
      bloodGroup: { type: 'string' },
      emergencyContact: { type: 'string' },
      medicalNotes: { type: 'text' },
      joinDate: { type: 'date' },
      status: { type: 'enum', values: ['Active', 'Expiring Soon', 'Lapsed', 'Frozen', 'Trial'] },
      currentPlan: { type: 'string' },
      totalVisits: { type: 'number' },
      lastVisitAt: { type: 'string' },
      notes: { type: 'text' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },
  Plans: {
    internal: true,
    sheet: 'Plans',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      planCode: { type: 'string', required: true },
      name: { type: 'string', required: true },
      category: { type: 'enum', values: ['Gym Access', 'Personal Training (PT)', 'Yoga & Pilates', 'CrossFit / HIIT', 'Swimming / Spa', 'Day Pass'] },
      durationDays: { type: 'number', required: true },
      sessionCount: { type: 'number' },
      price: { type: 'number', required: true },
      active: { type: 'boolean', default: true },
      description: { type: 'text' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },
  Subscriptions: {
    internal: true,
    sheet: 'Subscriptions',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      subCode: { type: 'string', required: true },
      memberId: { type: 'string', required: true },
      planId: { type: 'string', required: true },
      planName: { type: 'string', required: true },
      startDate: { type: 'date', required: true },
      expiryDate: { type: 'date', required: true },
      originalExpiryDate: { type: 'date' },
      totalFee: { type: 'number', required: true },
      paidAmount: { type: 'number' },
      balanceDue: { type: 'number' },
      status: { type: 'enum', values: ['Active', 'Frozen', 'Expired', 'Cancelled'] },
      frozenDays: { type: 'number' },
      freezeReason: { type: 'string' },
      frozenUntil: { type: 'date' },       // the last day of the freeze; after it the pass works again by itself
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },
  Payments: {
    internal: true,
    sheet: 'Payments',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      invoiceNumber: { type: 'string', required: true },
      memberId: { type: 'string', required: true },
      subscriptionId: { type: 'string' },
      paymentType: { type: 'string', required: true },
      amount: { type: 'number', required: true },
      paymentDate: { type: 'date' },
      paymentMode: { type: 'string' },
      transactionRef: { type: 'string' },
      status: { type: 'enum', values: ['Paid', 'Pending', 'Refunded'] },
      notes: { type: 'text' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },
  Attendance: {
    internal: true,
    sheet: 'Attendance',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      memberId: { type: 'string', required: true },
      memberCode: { type: 'string', required: true },
      memberName: { type: 'string', required: true },
      checkInTime: { type: 'string', required: true },
      checkInDate: { type: 'date', required: true },
      entryZone: { type: 'enum', values: ['Main Gym Floor', 'Studio 1 - Yoga', 'CrossFit Arena', 'Pool / Spa', 'PT Studio'] },
      status: { type: 'string' },
      notes: { type: 'text' },
      subscriptionId: { type: 'string' },  // the pass this visit was let in on: a session pack's sessions are counted from these
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // ---- Framework tables (the shared Auth, People, Notifications and Accounts modules are written for these).

  // Must stay first three columns email | role | active (Auth.gs reads them by position).
  Users: {
    sheet: '_Users', // = APP.USERS_SHEET
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    searchable: ['email', 'name', 'role'],
    afterWrite: function () { Auth.invalidate(); },
    fields: {
      email: { type: 'email', required: true, unique: true },
      role: { type: 'enum', values: ['none', 'customer', 'viewer', 'editor', 'admin'], default: 'viewer' },
      active: { type: 'boolean', default: true },
      name: { type: 'string', max: 120 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // In-app notifications (Notifications.gs). internal: not reachable through records.*;
  // the notifications.* routes filter by the signed-in user's email.
  Notifications: {
    sheet: '_Notifications',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      recipient: { type: 'email', required: true },
      event: { type: 'string', max: 40 },
      kind: { type: 'enum', values: ['info', 'success', 'warning', 'danger'], default: 'info' },
      title: { type: 'string', required: true, max: 160 },
      body: { type: 'text', max: 1000 },
      link: { type: 'string', max: 500 }, // only '#…', '?…' or https:// (checked in Notifications.gs)
      at: { type: 'datetime', auto: 'create' },
      readAt: { type: 'datetime' }
    }
  },

  // Per-user delivery preferences. A sheet, not UserProperties: in an "Execute as me"
  // web app, user properties belong to the owner, so every visitor would share one set.
  NotificationPrefs: {
    sheet: '_NotificationPrefs',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      prefs: { type: 'json' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // Password sign-in (Accounts.gs). internal: never reachable through records.*,
  // and Accounts.gs never returns these rows to a client. Anyone who can edit the
  // spreadsheet can read this sheet: hashes are salted, iterated and peppered (the pepper
  // lives in Script Properties), but share the spreadsheet with as few people as possible.
  Credentials: {
    sheet: '_Credentials',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      username: { type: 'string', max: 40, unique: true, pattern: /^[a-z0-9._-]{3,40}$/, patternMessage: '3–40 characters: a-z, 0-9, dot, dash, underscore.' },
      hash: { type: 'string', max: 128 },
      salt: { type: 'string', max: 64 },
      iterations: { type: 'integer', min: 1 },
      mustChange: { type: 'boolean', default: false },
      failedCount: { type: 'integer', default: 0 },
      lockedUntil: { type: 'datetime' },
      resetHash: { type: 'string', max: 128 },
      resetExpires: { type: 'datetime' },
      resetAttempts: { type: 'integer', default: 0 },
      passwordSetAt: { type: 'datetime' },
      lastLoginAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // One row per sign-in. id = SHA-256 of the session token; the token itself is never stored.
  Sessions: {
    sheet: '_Sessions',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true, max: 64 },
      email: { type: 'email', required: true },
      expiresAt: { type: 'datetime', required: true },
      revokedAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },
};

function setupDatabase_() {
  const ss = getSpreadsheet_();
  const report = [];
  Object.keys(SCHEMAS).forEach(name => {
    const schema = SCHEMAS[name];
    const sheetName = schema.sheet || name;
    let sheet = ss.getSheetByName(sheetName);
    const fields = Object.keys(schema.fields);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      report.push('Created sheet ' + sheetName);
    }
    const lastCol = sheet.getLastColumn();
    const headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
    const missing = fields.filter(f => headers.indexOf(f) === -1);
    if (missing.length) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      report.push(sheetName + ': added columns ' + missing.join(', '));
    }
    const allHeaders = headers.concat(missing);
    sheet.getRange(1, 1, 1, allHeaders.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });

  ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
  if (typeof JOBS_HEADERS !== 'undefined') ensureSheet_(APP.JOBS_SHEET, JOBS_HEADERS);
  if (typeof INBOX_HEADERS !== 'undefined') ensureSheet_(APP.INBOX_SHEET, INBOX_HEADERS);

  const users = ss.getSheetByName(SCHEMAS.Users.sheet);
  const email = Auth.email_();
  if (users && users.getLastRow() < 2 && email && email === effectiveEmail_()) {
    users.getRange(2, 1, 1, 3).setValues([[email, 'admin', true]]);
    Auth.invalidate();
    report.push('Added ' + email + ' as admin');
  }
  Log.info('setup', 'setupDatabase finished', { changes: report });
  Log.flush();
  return report;
}

function seedSampleData_(ctx) {
  const c = ctx || { email: Auth.email_(), role: 'admin' };
  if (c.role !== 'admin') {
    throw new AppError('FORBIDDEN', 'Only administrators can seed demo data');
  }

  return Db.withLock_(() => {
    setupDatabase_();
    if (['Members', 'Plans', 'Subscriptions', 'Payments', 'Attendance'].some(t => Db.all(t).length)) {
      return { message: 'Gym & studio data already exists. Use a separate empty copy for samples.' };
    }

    const todayStr = MembershipModule.today_();

    // 1. Seed Standard Plans
    const planAnnual = Db.create('Plans', {
      planCode: 'PLN-001',
      name: 'Annual All-Access Membership',
      category: 'Gym Access',
      durationDays: 365,
      sessionCount: 0,
      price: 24000,
      active: true,
      description: '365 days unlimited floor access, locker access, steam/sauna, and 2 fitness assessments'
    });

    const planQuarterly = Db.create('Plans', {
      planCode: 'PLN-002',
      name: 'Quarterly Fitness Pass (3 Months)',
      category: 'Gym Access',
      durationDays: 90,
      sessionCount: 0,
      price: 7500,
      active: true,
      description: '90 days gym floor cardio and strength equipment access'
    });

    const planPT24 = Db.create('Plans', {
      planCode: 'PLN-003',
      name: 'Personal Training 24 Sessions Pack',
      category: 'Personal Training (PT)',
      durationDays: 60,
      sessionCount: 24,
      price: 18000,
      active: true,
      description: 'Dedicated 1-on-1 personal training with senior strength coach and diet chart'
    });

    const planYoga10 = Db.create('Plans', {
      planCode: 'PLN-004',
      name: 'Yoga & Pilates 10-Class Pack',
      category: 'Yoga & Pilates',
      durationDays: 45,
      sessionCount: 10,
      price: 4500,
      active: true,
      description: 'Flexible 10-class punch pass for morning Vinyasa flow and core Pilates'
    });

    // 2. Member 1: Active Annual Member (Good standing)
    const m1 = Db.create('Members', {
      memberCode: 'MEM-001',
      fullName: 'Rohan Deshmukh',
      phone: '+915550011223',
      email: 'rohan.d@example.com',
      gender: 'Male',
      dob: '1994-06-15',
      bloodGroup: 'O+',
      emergencyContact: '+915550099887 (Wife: Pooja)',
      medicalNotes: 'No cardiac issues. Mild right knee pain history.',
      joinDate: '2026-01-10',
      status: 'Active',
      currentPlan: planAnnual.name,
      totalVisits: 142,
      lastVisitAt: todayStr + ' 07:15:00',
      notes: 'Dedicated morning lifter. Interested in powerlifting meet.'
    });

    const sub1 = Db.create('Subscriptions', {
      subCode: 'SUB-2026-001',
      memberId: m1.id,
      planId: planAnnual.id,
      planName: planAnnual.name,
      startDate: '2026-01-10',
      expiryDate: '2027-01-10',
      originalExpiryDate: '2027-01-10',
      totalFee: 24000,
      paidAmount: 24000,
      balanceDue: 0,
      status: 'Active',
      frozenDays: 0,
      freezeReason: ''
    });

    Db.create('Payments', {
      invoiceNumber: 'INV-2026-001',
      memberId: m1.id,
      subscriptionId: sub1.id,
      paymentType: 'Annual Membership Renewal',
      amount: 24000,
      paymentDate: '2026-01-10',
      paymentMode: 'UPI / Google Pay',
      transactionRef: 'UPI-992817260',
      status: 'Paid',
      notes: 'Annual upfront payment'
    });

    Db.create('Attendance', {
      memberId: m1.id,
      memberCode: m1.memberCode,
      memberName: m1.fullName,
      checkInTime: '07:15:22',
      checkInDate: todayStr,
      entryZone: 'Main Gym Floor',
      status: 'Checked In',
      notes: 'Morning workout'
    });

    // 3. Member 2: Expiring Soon Member (Due in 4 days)
    const expDateSoon = MembershipModule.addDays_(todayStr, 4);
    const startDateQ = MembershipModule.addDays_(expDateSoon, -90);

    const m2 = Db.create('Members', {
      memberCode: 'MEM-002',
      fullName: 'Ananya Sharma',
      phone: '+915551044556',
      email: 'ananya.s@example.com',
      gender: 'Female',
      dob: '1998-11-20',
      bloodGroup: 'B+',
      emergencyContact: '+915551099887 (Father: Ashok)',
      medicalNotes: 'Asthmatic - carries inhaler in gym bag',
      joinDate: startDateQ,
      status: 'Expiring Soon',
      currentPlan: planQuarterly.name,
      totalVisits: 38,
      lastVisitAt: todayStr + ' 08:30:00',
      notes: 'CrossFit enthusiast. Follow up for 6-month extension offer.'
    });

    const sub2 = Db.create('Subscriptions', {
      subCode: 'SUB-2026-002',
      memberId: m2.id,
      planId: planQuarterly.id,
      planName: planQuarterly.name,
      startDate: startDateQ,
      expiryDate: expDateSoon,
      originalExpiryDate: expDateSoon,
      totalFee: 7500,
      paidAmount: 7500,
      balanceDue: 0,
      status: 'Active',
      frozenDays: 0,
      freezeReason: ''
    });

    Db.create('Payments', {
      invoiceNumber: 'INV-2026-002',
      memberId: m2.id,
      subscriptionId: sub2.id,
      paymentType: 'Quarterly Pass Fee',
      amount: 7500,
      paymentDate: startDateQ,
      paymentMode: 'Credit Card',
      transactionRef: 'CC-AUTH-44192',
      status: 'Paid',
      notes: 'Quarterly pass'
    });

    Db.create('Attendance', {
      memberId: m2.id,
      memberCode: m2.memberCode,
      memberName: m2.fullName,
      checkInTime: '08:30:15',
      checkInDate: todayStr,
      entryZone: 'CrossFit Arena',
      status: 'Checked In',
      notes: 'Pass expiring in 4 days'
    });

    // 4. Member 3: Lapsed Member (Expired 20 days ago)
    const expDatePast = MembershipModule.addDays_(todayStr, -20);
    const startDatePast = MembershipModule.addDays_(expDatePast, -90);

    const m3 = Db.create('Members', {
      memberCode: 'MEM-003',
      fullName: 'Vikramaditya Oberoi',
      phone: '+915556512345',
      email: 'vikram.o@example.com',
      gender: 'Male',
      dob: '1989-03-25',
      bloodGroup: 'A+',
      emergencyContact: '+915556599999',
      medicalNotes: 'None',
      joinDate: startDatePast,
      status: 'Lapsed',
      currentPlan: planQuarterly.name,
      totalVisits: 22,
      lastVisitAt: expDatePast + ' 19:10:00',
      notes: 'Travelled for work last month. Ideal candidate for win-back bonus offer.'
    });

    Db.create('Subscriptions', {
      subCode: 'SUB-2026-003',
      memberId: m3.id,
      planId: planQuarterly.id,
      planName: planQuarterly.name,
      startDate: startDatePast,
      expiryDate: expDatePast,
      originalExpiryDate: expDatePast,
      totalFee: 7500,
      paidAmount: 7500,
      balanceDue: 0,
      status: 'Expired',
      frozenDays: 0,
      freezeReason: ''
    });

    Log.info('seed', 'Sample gym/studio membership data seeded', { members: 3, plans: 4, subscriptions: 3 });
    Log.flush();

    return {
      members: 3,
      plans: 4,
      subscriptions: 3,
      payments: 2,
      attendance: 2,
      message: 'Sample gym & studio data seeded successfully.'
    };
  });
}

function setupDatabase() {
  requireOwnerOrAdmin_();
  return setupDatabase_();
}

function seedSampleData(ctx) {
  requireOwnerOrAdmin_();
  return seedSampleData_(ctx);
}

// ============================================================================
// MODULE: AppRoutes.gs
// ============================================================================

/**
 * AppRoutes.gs — API dispatcher routes for gym/studio membership operations.
 */

const APP_ROUTES = {
  'demo.seed': {
    role: 'admin',
    handler: (p, ctx) => seedSampleData_(ctx)
  },
  'sheet.selection': {
    role: 'none',
    handler: (p, ctx) => sheetSelection_(ctx)
  },

  // Dashboard
  'membership.dashboard': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.getDashboard_(p, ctx)
  },

  // Members
  'membership.members.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listMembers_(p, ctx)
  },
  'membership.members.get': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.getMember_(p, ctx)
  },
  'membership.members.save': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.saveMember_(p, ctx)
  },

  // Plans & Pricing
  'membership.plans.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listPlans_(p, ctx)
  },
  'membership.plans.save': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.savePlan_(p, ctx)
  },

  // Subscriptions & Passes
  'membership.subscriptions.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listSubscriptions_(p, ctx)
  },
  'membership.subscriptions.create': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.createSubscription_(p, ctx)
  },
  'membership.subscriptions.freeze': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.freezeSubscription_(p, ctx)
  },
  'membership.subscriptions.unfreeze': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.unfreezeSubscription_(p, ctx)
  },

  // Payments & Invoices
  'membership.payments.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listPayments_(p, ctx)
  },
  'membership.payments.save': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.savePayment_(p, ctx)
  },
  'membership.payments.whatsappReceipt': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.draftPaymentWhatsapp_(p, ctx)
  },

  // Attendance Check-In
  'membership.attendance.checkin': {
    role: 'editor',
    handler: (p, ctx) => MembershipModule.checkInMember_(p, ctx)
  },
  'membership.door.check': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.doorCheck_(p, ctx)
  },
  'membership.attendance.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listAttendance_(p, ctx)
  },

  // Renewals & Lapsed Win-back
  'membership.renewals.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listRenewals_(p, ctx)
  },
  'membership.renewals.whatsappReminder': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.draftRenewalWhatsapp_(p, ctx)
  },
  'membership.lapsed.list': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.listLapsedMembers_(p, ctx)
  },
  'membership.lapsed.whatsappWinback': {
    role: 'viewer',
    handler: (p, ctx) => MembershipModule.draftLapsedWinbackWhatsapp_(p, ctx)
  }
};

// ============================================================================
// MODULE: KitPages.gs
// ============================================================================

/**
 * KitPages.gs — sidebar page registry for kit admin and operational screens.
 */

const KIT_PAGES = {
  Customers: { file: 'PageCustomers', title: 'Customers', section: 'Records', icon: 'users', minRole: 'viewer' },
  Notifications: { file: 'PageNotifications', title: 'Notifications', section: 'Operations', icon: 'bell', minRole: 'customer' },
  Users: { file: 'PageUsers', title: 'Users & roles', section: 'Admin', icon: 'users', minRole: 'admin' },
  Settings: { file: 'PageSettings', title: 'Settings', section: 'Admin', icon: 'settings', minRole: 'admin' },
  Logs: { file: 'PageLogs', title: 'Execution logs', section: 'Operations', icon: 'clock', minRole: 'admin' }
};

// ============================================================================
// MODULE: AppAutomations.gs
// ============================================================================

/**
 * What this product does by itself, for a gym or studio: briefings, reminders and routines. They run inside the one
 * hourly trigger (Automations in Triggers.gs), so their number never counts against Google's 20 triggers; an admin
 * turns each on or off, times it and runs it from ⚡ Automations in the app. A watch lists the records whose date
 * falls in a window around today (Automations.watch_); `run` does one job and says what it did.
 */
const APP_AUTOMATIONS = [
  {
    id: 'morning-briefing', title: "Studio briefing", schedule: 'daily', hour: 8, handler: 'membershipDailyDigest',
    description: "Every morning: members, check-ins, passes ending soon and the month's collections."
  },
  {
    id: 'ending-soon', title: 'Memberships ending soon', schedule: 'weekly', day: 1, hour: 9,
    description: 'Every Monday: active memberships that end in the next 14 days: time to offer the renewal.',
    watch: {
      table: 'Subscriptions', date: 'expiryDate', from: 0, to: 14, where: { status: ['Active'] }, one: 'membership', many: 'memberships',
      line: (r, days, day) => (Automations.lookup_('Members', r.memberId, 'fullName') || 'Member') + ' · ' + r.planName + ': ends ' + Automations.dayText_(day, days)
    }
  },
  {
    id: 'win-back', title: 'Lapsed members to win back', schedule: 'weekly', day: 4, hour: 10,
    description: 'Every Thursday: memberships that ended in the last 30 days and were not renewed.',
    watch: {
      table: 'Subscriptions', date: 'expiryDate', from: -30, to: -1, not: { status: ['Cancelled', 'Frozen'] }, one: 'member', many: 'members',
      filter: r => !Db.all('Subscriptions').some(s => s.memberId === r.memberId && s.id !== r.id && Automations.dayOf_(s.expiryDate) > Automations.dayOf_(r.expiryDate)),
      line: (r, days, day) => (Automations.lookup_('Members', r.memberId, 'fullName') || 'Member') + (Automations.lookup_('Members', r.memberId, 'phone') ? ' · ' + Automations.lookup_('Members', r.memberId, 'phone') : '') + ' · ' + r.planName + ': ended ' + Automations.dayText_(day, days)
    }
  }
];
