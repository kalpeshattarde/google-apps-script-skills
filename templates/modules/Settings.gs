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
    themePreset: { prop: 'SETTING_THEME_PRESET', brand: 'themePreset', field: { type: 'string', pattern: /^$|^(normal-corporate|modern-saas|emerald-botanical|sunset-agency|aurora-executive|obsidian-glass|champagne-gold|neo-brutalist|cyber-hud|claymorphic|imperial-velvet|court-executive|royal-saffron|studio-aperture|rose-wellness|turbo-carbon)$/, patternMessage: 'Use a known theme preset id, or leave it empty for the default kit look.' } },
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
