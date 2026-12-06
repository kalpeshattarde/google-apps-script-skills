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
