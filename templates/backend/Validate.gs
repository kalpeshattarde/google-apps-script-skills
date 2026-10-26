/**
 * Validate.gs — schema-driven input validation.
 *
 * A schema field looks like:
 *   { type: 'string', required: true, max: 120 }
 * Types: id, string, text, email, phone, url, number, integer, money,
 *        boolean, date, datetime, enum, json, ref (the id of a record in the
 *        table named by `ref`; Db.checkRefs_ makes sure it exists), autonumber
 *        (`prefix` + `digits`, e.g. WO-0042: Db gives it on create; clients never set it),
 *        image (`app-image:<id>` or `https://...` photo reference)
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
   * @param {{mode: 'create'|'update', trusted: (boolean|undefined)}} options `trusted` is for server
   *   code only (LegacyMigration.gs): read-only fields take their value from the input, and an
   *   autonumber keeps a given number (an old invoice number). Routes never pass it.
   * @return {Object} cleaned values keyed by field name
   * @throws {AppError} VALIDATION with details { field: message }
   */
  record: function (schema, input, options) {
    const mode = (options && options.mode) || 'create';
    const trusted = !!(options && options.trusted);
    const src = input && typeof input === 'object' ? input : {};
    const out = {};
    const errors = {};

    Object.keys(schema.fields).forEach(function (name) {
      const field = schema.fields[name];
      if (field.computed || field.auto || field.type === 'id') return;
      if (field.type === 'autonumber') {
        const given = trusted && mode === 'create' && src[name] !== undefined && src[name] !== null ? String(src[name]).trim() : '';
        if (given.length > 40) errors[name] = 'Must be at most 40 characters.';
        else if (given) out[name] = given; // Db gives the others their number
        return;
      }
      if (field.readOnly && !trusted) {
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
      case 'autonumber': // only filters and searches reach here: Validate.record never takes one from a client
        return { value: String(raw).trim().slice(0, 40) };
      case 'image': {
        const s = String(raw).trim();
        if (/^app-image:[A-Za-z0-9_-]{1,64}$/.test(s)) return { value: s };
        if (/^https:\/\/[^\s<>"'\u0000-\u001f]{1,1000}$/.test(s)) return { value: s };
        return { error: 'Choose a photo from the library or upload one.' };
      }
      case 'ref': {
        // A key: a generated id, or an email for tables keyed by email (Users). It starts with a letter or
        // digit so it never reads as a formula once in the sheet.
        const s = String(raw).trim();
        if (s.length > 254 || !/^[A-Za-z0-9][A-Za-z0-9_.:@+-]*$/.test(s)) return { error: 'Choose a record from the list.' };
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
