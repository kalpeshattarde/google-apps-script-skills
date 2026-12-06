/**
 * I18n.gs — Multi-Language, Locale Detection & Internationalization Engine for Google Apps Script.
 *
 * Capabilities:
 *  - Dictionary registry with language fallback (es-MX -> es -> en)
 *  - Token interpolation: {{param}} or {param}
 *  - Pluralization: key.one, key.other, key.zero
 *  - Automatic locale detection from request headers, parameters, user context
 *  - RTL language detection (Arabic, Hebrew, Persian, Urdu)
 *  - Localized currency, numbers, and dates
 *  - Client boot bundle generation for zero-latency client-side rendering
 */

const I18N_STATE_ = {
  defaultLocale: 'en',
  dictionaries: {
    en: {
      'common.ok': 'OK',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.delete': 'Delete',
      'common.loading': 'Loading...',
      'common.error': 'An error occurred',
      'auth.unauthorized': 'You do not have permission to access this resource.',
      'items.count.zero': 'No items',
      'items.count.one': '1 item',
      'items.count.other': '{{count}} items',
      'greeting': 'Hello, {{name}}!'
    },
    es: {
      'common.ok': 'Aceptar',
      'common.cancel': 'Cancelar',
      'common.save': 'Guardar',
      'common.delete': 'Eliminar',
      'common.loading': 'Cargando...',
      'common.error': 'Ocurrió un error',
      'auth.unauthorized': 'No tienes permiso para acceder a este recurso.',
      'items.count.zero': 'Ningún elemento',
      'items.count.one': '1 elemento',
      'items.count.other': '{{count}} elementos',
      'greeting': '¡Hola, {{name}}!'
    },
    fr: {
      'common.ok': 'Valider',
      'common.cancel': 'Annuler',
      'common.save': 'Enregistrer',
      'common.delete': 'Supprimer',
      'common.loading': 'Chargement...',
      'common.error': 'Une erreur est survenue',
      'auth.unauthorized': 'Vous n\'êtes pas autorisé à accéder à cette ressource.',
      'items.count.zero': 'Aucun élément',
      'items.count.one': '1 élément',
      'items.count.other': '{{count}} éléments',
      'greeting': 'Bonjour, {{name}} !'
    },
    ar: {
      'common.ok': 'موافق',
      'common.cancel': 'إلغاء',
      'common.save': 'حفظ',
      'common.delete': 'حذف',
      'common.loading': 'جار التحميل...',
      'common.error': 'حدث خطأ',
      'auth.unauthorized': 'ليس لديك إذن للوصول إلى هذا المورد.',
      'items.count.zero': 'لا توجد عناصر',
      'items.count.one': 'عنصر واحد',
      'items.count.other': '{{count}} عناصر',
      'greeting': 'مرحباً، {{name}}!'
    }
  }
};

const RTL_LANGUAGES_ = new Set(['ar', 'he', 'fa', 'ur']);

const I18n = {
  /**
   * Registers or extends translations for a specific locale.
   *
   * @param {string} locale e.g. 'de', 'ja', 'pt-BR'
   * @param {Object} dict Key-value translation dictionary
   */
  registerTranslations: function (locale, dict) {
    if (!locale || typeof locale !== 'string') throw new AppError('VALIDATION', 'Locale code is required.');
    if (!dict || typeof dict !== 'object') throw new AppError('VALIDATION', 'Translation dictionary must be an object.');

    const norm = locale.toLowerCase().trim();
    if (!I18N_STATE_.dictionaries[norm]) {
      I18N_STATE_.dictionaries[norm] = {};
    }
    Object.assign(I18N_STATE_.dictionaries[norm], dict);
  },

  /**
   * Translates a message key into the target locale with interpolation & pluralization.
   *
   * @param {string} key Dot-delimited translation key
   * @param {Object=} params Parameters for token interpolation and pluralization
   * @param {string=} locale Explicit target locale (falls back to detected/default)
   * @return {string} Translated string
   */
  t: function (key, params, locale) {
    if (!key) return '';

    const p = params || {};
    const targetLocale = (locale || I18N_STATE_.defaultLocale).toLowerCase().trim();
    const baseLang = targetLocale.split(/[-_]/)[0];

    // Check pluralization variant if count is provided
    let lookupKey = key;
    if (typeof p.count === 'number') {
      const count = p.count;
      if (count === 0 && this.hasKey_(targetLocale, baseLang, key + '.zero')) {
        lookupKey = key + '.zero';
      } else if (count === 1 && this.hasKey_(targetLocale, baseLang, key + '.one')) {
        lookupKey = key + '.one';
      } else if (this.hasKey_(targetLocale, baseLang, key + '.other')) {
        lookupKey = key + '.other';
      }
    }

    // Lookup with fallback: targetLocale -> baseLang -> default (en)
    let template = this.lookupRaw_(targetLocale, lookupKey);
    if (template === undefined && baseLang !== targetLocale) {
      template = this.lookupRaw_(baseLang, lookupKey);
    }
    if (template === undefined && targetLocale !== I18N_STATE_.defaultLocale && baseLang !== I18N_STATE_.defaultLocale) {
      template = this.lookupRaw_(I18N_STATE_.defaultLocale, lookupKey);
    }

    if (template === undefined) {
      // Return key as fallback
      return key;
    }

    // Token interpolation: {{param}} or {param}
    return template.replace(/\{\{\s*(\w+)\s*\}\}|\{\s*(\w+)\s*\}/g, function (_, k1, k2) {
      const k = k1 || k2;
      return Object.prototype.hasOwnProperty.call(p, k) ? String(p[k]) : '';
    });
  },

  /**
   * Checks if a key exists in target or fallback dictionaries.
   */
  hasKey_: function (locale, baseLang, key) {
    if (this.lookupRaw_(locale, key) !== undefined) return true;
    if (baseLang && this.lookupRaw_(baseLang, key) !== undefined) return true;
    if (this.lookupRaw_(I18N_STATE_.defaultLocale, key) !== undefined) return true;
    return false;
  },

  /**
   * Raw dictionary lookup.
   */
  lookupRaw_: function (locale, key) {
    const dict = I18N_STATE_.dictionaries[locale];
    if (dict && typeof dict[key] === 'string') {
      return dict[key];
    }
    return undefined;
  },

  /**
   * Resolves the active locale from context, query parameters, or default.
   *
   * @param {Object=} ctx Route context or user object
   * @param {Object=} req Request or parameter object (e.g. from doGet)
   * @return {string} Standardized locale code (e.g. 'en', 'es', 'fr')
   */
  getLocale: function (ctx, req) {
    // 1. Explicit request query parameter ?lang= or ?locale=
    if (req && req.parameter) {
      const p = req.parameter.lang || req.parameter.locale;
      if (p && typeof p === 'string') return p.toLowerCase().trim();
    }

    // 2. User context preference
    if (ctx) {
      if (ctx.locale && typeof ctx.locale === 'string') return ctx.locale.toLowerCase().trim();
      if (ctx.user && ctx.user.locale && typeof ctx.user.locale === 'string') return ctx.user.locale.toLowerCase().trim();
    }

    // 3. Script property override
    if (typeof getSecret_ === 'function') {
      const prop = getSecret_('APP_DEFAULT_LOCALE');
      if (prop) return prop.toLowerCase().trim();
    }

    return I18N_STATE_.defaultLocale;
  },

  /**
   * Returns true if the locale is written right-to-left.
   *
   * @param {string} locale
   * @return {boolean}
   */
  isRtl: function (locale) {
    if (!locale || typeof locale !== 'string') return false;
    const base = locale.toLowerCase().trim().split(/[-_]/)[0];
    return RTL_LANGUAGES_.has(base);
  },

  /**
   * Returns 'rtl' or 'ltr' text direction for the given locale.
   *
   * @param {string} locale
   * @return {'rtl'|'ltr'}
   */
  getDir: function (locale) {
    return this.isRtl(locale) ? 'rtl' : 'ltr';
  },

  /**
   * Formats a number according to the locale's number format rules.
   *
   * @param {number} value
   * @param {string=} locale
   * @param {Object=} options Intl.NumberFormat options
   * @return {string}
   */
  formatNumber: function (value, locale, options) {
    const num = Number(value);
    if (!isFinite(num)) return '';
    const loc = locale || I18N_STATE_.defaultLocale;
    try {
      return new Intl.NumberFormat(loc, options).format(num);
    } catch (_) {
      return String(num);
    }
  },

  /**
   * Formats a monetary amount into localized currency.
   *
   * @param {number} amount
   * @param {string} currency e.g. 'USD', 'EUR', 'INR'
   * @param {string=} locale
   * @return {string}
   */
  formatCurrency: function (amount, currency, locale) {
    const loc = locale || I18N_STATE_.defaultLocale;
    const curr = (currency || 'USD').toUpperCase();
    return this.formatNumber(amount, loc, {
      style: 'currency',
      currency: curr
    });
  },

  /**
   * Produces a lightweight client-side I18n payload to inject into web apps.
   *
   * @param {string=} locale Target locale
   * @return {{ locale: string, dir: string, strings: Object }}
   */
  getClientBundle: function (locale) {
    const loc = (locale || I18N_STATE_.defaultLocale).toLowerCase().trim();
    const baseLang = loc.split(/[-_]/)[0];

    // Merge default (en) + baseLang + loc
    const merged = Object.assign(
      {},
      I18N_STATE_.dictionaries[I18N_STATE_.defaultLocale] || {},
      I18N_STATE_.dictionaries[baseLang] || {},
      I18N_STATE_.dictionaries[loc] || {}
    );

    return {
      locale: loc,
      dir: this.getDir(loc),
      strings: merged
    };
  }
};

