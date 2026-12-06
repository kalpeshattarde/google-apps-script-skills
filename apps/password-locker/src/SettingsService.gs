/**
 * Password Locker
 * SettingsService.gs — Company Profile, Branding, Security Policy & Backup Configuration
 *
 *  - All values live in the _Config sheet (key/value rows) and are validated before saving.
 *  - Company profile and branding (name, contact details, colour, logo) are set by super admins on the
 *    Company profile page, so one code base serves any company without code changes.
 *  - Every branding value is re-checked when it is read: the colour ends up in CSS and the logo and
 *    website in links and images, so a value typed into the sheet by hand can never break a page.
 *  - An uploaded logo is a PNG, JPEG or WebP image of at most 32 KB, kept as a data URI in _Assets.
 *    SVG is refused because an SVG file can carry script.
 *  - PROTOTYPE mode allows synthetic demo credentials; PRODUCTION mode never seeds them.
 */

var SettingsService = (function() {

  var DEFAULT_SETTINGS = {
    ORGANIZATION_NAME: '',
    LEGAL_NAME: '',
    COMPANY_ADDRESS: '',
    TAX_ID: '',
    SUPPORT_EMAIL: '',
    SUPPORT_PHONE: '',
    WEBSITE: '',
    EMAIL_DOMAIN: '',
    APP_NAME: 'Password Locker',
    APP_TAGLINE: 'Company password vault',
    BRAND_COLOR: '#0a6fa8',
    LOGO_URL: '',
    LOGO_MONOGRAM: '',
    ENVIRONMENT_MODE: 'PRODUCTION', // 'PRODUCTION' or 'PROTOTYPE'
    ENFORCE_APPROVED_WHITELIST: 'true',
    DEFAULT_AUTH_MODE: 'both',
    SESSION_TIMEOUT_HOURS: '12',
    AUTO_CLEAR_CLIPBOARD_SECONDS: '15',
    KEY_VERSION: 'pl-v1',
    BACKUP_ENABLED: 'false',
    BACKUP_RECIPIENTS: '',
    BACKUP_HOUR: '2',
    ALLOW_MEMBER_CREDENTIAL_CREATION: 'true',
    ALLOW_MEMBER_APP_CREATION: 'true',
    ALLOW_CROSS_DEPARTMENT_SHARING: 'true',
    ALLOW_MEMBER_SHARING: 'true',
    ALLOW_MEMBER_APP_SHARING: 'true',
    STRICT_CRITICAL_TIER: 'false',
    STRICT_URL_VALIDATION: 'true',
    AUDIT_DETAILED_ACCESS: 'true',
    REQUIRE_SECRET_REVEAL_REASON: 'false',
    ENFORCE_PASSWORD_MAX_AGE: 'false',
    PASSWORD_MAX_AGE_DAYS: '90',
    AUTO_CLEAN_LOGS_ENABLED: 'true',
    LOG_RETENTION_DAYS: '30' // 30 days in the sheet (owner's decision, 2026-11-07); older entries stay in the Drive backups
  };

  var DESCRIPTIONS = {
    ORGANIZATION_NAME: 'Company name shown on the sign-in page, sidebar, emails and backups',
    LEGAL_NAME: 'Registered legal name (backup emails and the Launchpad tab)',
    COMPANY_ADDRESS: 'Registered address (backup emails and the Launchpad tab)',
    TAX_ID: 'Tax registration number, e.g. GSTIN or VAT number',
    SUPPORT_EMAIL: 'Who people contact for access; shown on the sign-in page',
    SUPPORT_PHONE: 'Support phone number shown on the sign-in page',
    WEBSITE: 'Company website (http or https)',
    EMAIL_DOMAIN: 'Work email domain used in sign-in hints, e.g. yourcompany.com',
    APP_NAME: 'Name of this app in titles, menus and emails',
    APP_TAGLINE: 'Short line under the app name on the sign-in page',
    BRAND_COLOR: 'Primary colour as #rrggbb; buttons, links and highlights use it',
    LOGO_URL: 'https:// image URL used when no logo is uploaded',
    LOGO_MONOGRAM: 'Up to 3 letters shown when there is no logo (blank = company initials)',
    ENVIRONMENT_MODE: 'PRODUCTION or PROTOTYPE (prototype seeds demo credentials and shows a banner)',
    SESSION_TIMEOUT_HOURS: 'Hours before people are signed out automatically (1-24)',
    AUTO_CLEAR_CLIPBOARD_SECONDS: 'Seconds a revealed password stays visible and on the clipboard (5-120)',
    BACKUP_ENABLED: 'Daily database backup to Google Drive and email (true/false)',
    BACKUP_RECIPIENTS: 'Comma-separated list of up to 3 email addresses that receive the daily backup',
    BACKUP_HOUR: 'Hour of day (0-23, script time zone) when the daily backup runs',
    ALLOW_MEMBER_CREDENTIAL_CREATION: 'Allow staff members to add credentials for their department (true/false)',
    ALLOW_MEMBER_APP_CREATION: 'Allow staff members to add office apps and tools for their department (true/false)',
    ALLOW_CROSS_DEPARTMENT_SHARING: 'Allow credentials and office apps to be shared across departments (true/false)',
    ALLOW_MEMBER_SHARING: 'Allow credential creators and editors to delegate access to other staff (true/false)',
    ALLOW_MEMBER_APP_SHARING: 'Allow regular team members to share office apps and tools (true/false)',
    STRICT_CRITICAL_TIER: 'Enforce critical sensitivity tier isolation to Super Admin and Dept Admin only (true/false)',
    STRICT_URL_VALIDATION: 'Enforce strict http:// and https:// URLs on office apps (true/false)',
    AUDIT_DETAILED_ACCESS: 'Record detailed credential reveal digests in compliance audit trail (true/false)',
    REQUIRE_SECRET_REVEAL_REASON: 'Require employees to specify a business justification before decrypting secrets (true/false)',
    ENFORCE_PASSWORD_MAX_AGE: 'Enable rotation alerts for credentials older than configured threshold (true/false)',
    PASSWORD_MAX_AGE_DAYS: 'Maximum credential age in days before rotation alert triggers (30-365)',
    AUTO_CLEAN_LOGS_ENABLED: 'Automatically archive to Google Drive and prune old audit logs during daily maintenance (true/false)',
    LOG_RETENTION_DAYS: 'Days of audit logs to retain in active database (1-90)'
  };

  // Company profile and branding fields: client name -> _Config key and validation rule.
  var BRAND_FIELDS = {
    organizationName: { key: 'ORGANIZATION_NAME', label: 'Company name', max: 120, required: true },
    legalName: { key: 'LEGAL_NAME', label: 'Legal name', max: 160 },
    address: { key: 'COMPANY_ADDRESS', label: 'Address', max: 300, multiline: true },
    taxId: { key: 'TAX_ID', label: 'Tax ID', max: 40 },
    supportEmail: { key: 'SUPPORT_EMAIL', label: 'Support email', max: 120, kind: 'email' },
    supportPhone: { key: 'SUPPORT_PHONE', label: 'Support phone', max: 30, kind: 'phone' },
    website: { key: 'WEBSITE', label: 'Website', max: 200, kind: 'url' },
    emailDomain: { key: 'EMAIL_DOMAIN', label: 'Work email domain', max: 100, kind: 'domain' },
    appName: { key: 'APP_NAME', label: 'App name', max: 60, required: true },
    tagline: { key: 'APP_TAGLINE', label: 'Tagline', max: 80 },
    brandColor: { key: 'BRAND_COLOR', label: 'Brand colour', kind: 'color' },
    logoUrl: { key: 'LOGO_URL', label: 'Logo URL', max: 500, kind: 'https' },
    monogram: { key: 'LOGO_MONOGRAM', label: 'Monogram', kind: 'monogram' }
  };

  var PATTERNS = {
    email: /^[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[^\s@<>"'(),;:]+$/,
    phone: /^\+?[0-9 ().\/-]{4,30}$/,
    url: /^https?:\/\/[^\s"'<>\/]+\.[^\s"'<>\/]+(\/[^\s"'<>]*)?$/i,
    https: /^https:\/\/[^\s"'<>]+$/i,
    domain: /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/,
    color: /^#[0-9a-f]{6}$/i,
    scheme: /^[a-z][a-z0-9+.-]*:/i,
    dataUri: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+={0,2}$/
  };

  var LOGO_KEY = 'logo';
  var LOGO_MAX_BYTES = 32 * 1024; // the data URI stays well under the 50,000-character cell limit
  var LOGO_TYPES = {
    'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'image/jpeg': [0xff, 0xd8, 0xff],
    'image/webp': [0x52, 0x49, 0x46, 0x46] // "RIFF"; "WEBP" follows at byte 8 (checked below)
  };

  function clampNumber_(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function initSettings() {
    var existingMap = {};
    Database.query('_Config').forEach(function(row) { existingMap[row.key] = row.value; });

    var now = new Date().toISOString();
    var toInsert = [];
    Object.keys(DEFAULT_SETTINGS).forEach(function(key) {
      if (existingMap[key] === undefined) {
        toInsert.push({
          key: key,
          value: DEFAULT_SETTINGS[key],
          description: DESCRIPTIONS[key] || 'Reserved setting',
          updatedAt: now
        });
      }
    });

    if (toInsert.length > 0) {
      Database.insertBatch('_Config', toInsert);
    }

    return getSettings();
  }

  /**
   * Raw key/value view of _Config with defaults applied.
   */
  function getRawConfig_() {
    var config = {};
    Object.keys(DEFAULT_SETTINGS).forEach(function(k) { config[k] = DEFAULT_SETTINGS[k]; });
    Database.query('_Config').forEach(function(r) {
      if (r.key) config[r.key] = r.value;
    });
    return config;
  }

  /**
   * Writes several _Config keys in one batch, inserting rows that do not exist yet.
   * Unchanged values are skipped.
   */
  function setValues_(values, actorEmail) {
    var now = new Date().toISOString();
    var existing = {};
    Database.query('_Config').forEach(function(r) { existing[r.key] = String(r.value); });
    var patches = {};
    var inserts = [];
    Object.keys(values).forEach(function(key) {
      var val = String(values[key]);
      if (existing[key] === val) return;
      if (existing[key] !== undefined) {
        patches[key] = { value: val, updatedAt: now };
      } else {
        inserts.push({
          key: key,
          value: val,
          description: DESCRIPTIONS[key] || ('Updated by ' + (actorEmail || 'system')),
          updatedAt: now
        });
      }
    });
    Database.updateMany('_Config', 'key', patches);
    Database.insertBatch('_Config', inserts);
  }

  function getSettings() {
    var config = getRawConfig_();
    return {
      appName: readField_(BRAND_FIELDS.appName, config.APP_NAME),
      organizationName: readField_(BRAND_FIELDS.organizationName, config.ORGANIZATION_NAME),
      environmentMode: config.ENVIRONMENT_MODE === 'PROTOTYPE' ? 'PROTOTYPE' : 'PRODUCTION',
      enforceApprovedWhitelist: String(config.ENFORCE_APPROVED_WHITELIST) === 'true',
      defaultAuthMode: config.DEFAULT_AUTH_MODE,
      sessionTimeoutHours: clampNumber_(config.SESSION_TIMEOUT_HOURS, 1, 24, 12),
      autoClearClipboardSeconds: clampNumber_(config.AUTO_CLEAR_CLIPBOARD_SECONDS, 5, 120, 15),
      keyVersion: config.KEY_VERSION,
      allowMemberCredentialCreation: String(config.ALLOW_MEMBER_CREDENTIAL_CREATION) !== 'false',
      allowMemberAppCreation: String(config.ALLOW_MEMBER_APP_CREATION) !== 'false',
      allowCrossDepartmentSharing: String(config.ALLOW_CROSS_DEPARTMENT_SHARING) !== 'false',
      allowMemberSharing: String(config.ALLOW_MEMBER_SHARING) !== 'false',
      allowMemberAppSharing: String(config.ALLOW_MEMBER_APP_SHARING) !== 'false',
      strictCriticalTier: String(config.STRICT_CRITICAL_TIER) === 'true',
      strictUrlValidation: String(config.STRICT_URL_VALIDATION) !== 'false',
      auditDetailedAccess: String(config.AUDIT_DETAILED_ACCESS) !== 'false',
      requireSecretRevealReason: String(config.REQUIRE_SECRET_REVEAL_REASON) === 'true',
      enforcePasswordMaxAge: String(config.ENFORCE_PASSWORD_MAX_AGE) === 'true',
      passwordMaxAgeDays: clampNumber_(config.PASSWORD_MAX_AGE_DAYS, 30, 365, 90),
      autoCleanLogsEnabled: String(config.AUTO_CLEAN_LOGS_ENABLED) !== 'false',
      logRetentionDays: clampNumber_(config.LOG_RETENTION_DAYS, 1, 90, 30)
    };
  }

  function updateSettings(user, patch) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var p = patch || {};
    var values = {};

    if (p.environmentMode !== undefined) {
      if (p.environmentMode !== 'PRODUCTION' && p.environmentMode !== 'PROTOTYPE') {
        throw new Error('INVALID_INPUT: Environment mode must be PRODUCTION or PROTOTYPE.');
      }
      values.ENVIRONMENT_MODE = p.environmentMode;
    }
    if (p.sessionTimeoutHours !== undefined) values.SESSION_TIMEOUT_HOURS = clampNumber_(p.sessionTimeoutHours, 1, 24, 12);
    if (p.autoClearClipboardSeconds !== undefined) values.AUTO_CLEAR_CLIPBOARD_SECONDS = clampNumber_(p.autoClearClipboardSeconds, 5, 120, 15);

    if (p.allowMemberCredentialCreation !== undefined) values.ALLOW_MEMBER_CREDENTIAL_CREATION = String(p.allowMemberCredentialCreation);
    if (p.allowMemberAppCreation !== undefined) values.ALLOW_MEMBER_APP_CREATION = String(p.allowMemberAppCreation);
    if (p.allowCrossDepartmentSharing !== undefined) values.ALLOW_CROSS_DEPARTMENT_SHARING = String(p.allowCrossDepartmentSharing);
    if (p.allowMemberSharing !== undefined) values.ALLOW_MEMBER_SHARING = String(p.allowMemberSharing);
    if (p.allowMemberAppSharing !== undefined) values.ALLOW_MEMBER_APP_SHARING = String(p.allowMemberAppSharing);
    if (p.strictCriticalTier !== undefined) values.STRICT_CRITICAL_TIER = String(p.strictCriticalTier);
    if (p.strictUrlValidation !== undefined) values.STRICT_URL_VALIDATION = String(p.strictUrlValidation);
    if (p.auditDetailedAccess !== undefined) values.AUDIT_DETAILED_ACCESS = String(p.auditDetailedAccess);
    if (p.requireSecretRevealReason !== undefined) values.REQUIRE_SECRET_REVEAL_REASON = String(p.requireSecretRevealReason);
    if (p.enforcePasswordMaxAge !== undefined) values.ENFORCE_PASSWORD_MAX_AGE = String(p.enforcePasswordMaxAge);
    if (p.passwordMaxAgeDays !== undefined) values.PASSWORD_MAX_AGE_DAYS = clampNumber_(p.passwordMaxAgeDays, 30, 365, 90);
    if (p.autoCleanLogsEnabled !== undefined) values.AUTO_CLEAN_LOGS_ENABLED = String(p.autoCleanLogsEnabled);
    if (p.logRetentionDays !== undefined) values.LOG_RETENTION_DAYS = clampNumber_(p.logRetentionDays, 1, 90, 30);

    setValues_(values, user.email);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'SETTINGS_UPDATED',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Updated settings: ' + (Object.keys(values).join(', ') || 'none')
    });

    return getSettings();
  }

  // --- Company profile & branding ---

  function invalid_(spec, message) {
    return new Error('INVALID_INPUT: ' + spec.label + ' ' + message);
  }

  /**
   * Returns the cleaned value for one branding field, or throws INVALID_INPUT. Empty is allowed
   * unless the field is required (blank optional fields clear the value).
   */
  function validateField_(spec, raw) {
    var s = raw === null || raw === undefined ? '' : String(raw);
    s = spec.multiline
      ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n')
      : s.replace(/[\u0000-\u001f\u007f]+/g, ' ');
    s = s.trim();

    if (!s) {
      if (spec.required) throw invalid_(spec, 'is required.');
      return '';
    }
    if (spec.max && s.length > spec.max) throw invalid_(spec, 'must be ' + spec.max + ' characters or fewer.');

    switch (spec.kind) {
      case 'email':
        s = s.toLowerCase();
        if (!PATTERNS.email.test(s)) throw invalid_(spec, 'must be a valid email address.');
        return s;
      case 'phone':
        if (!PATTERNS.phone.test(s)) throw invalid_(spec, 'may contain digits, spaces, + ( ) . / and - only.');
        return s;
      case 'url':
        if (!PATTERNS.scheme.test(s)) s = 'https://' + s;
        if (!PATTERNS.url.test(s)) throw invalid_(spec, 'must be a web address such as https://yourcompany.com.');
        return s;
      case 'https':
        if (!PATTERNS.https.test(s)) throw invalid_(spec, 'must start with https:// (other links are blocked inside the app).');
        return s;
      case 'domain':
        s = s.toLowerCase().replace(/^@/, '');
        if (!PATTERNS.domain.test(s)) throw invalid_(spec, 'must look like yourcompany.com.');
        return s;
      case 'color':
        if (!PATTERNS.color.test(s)) throw invalid_(spec, 'must be a colour like #0a6fa8.');
        return s.toLowerCase();
      case 'monogram':
        s = s.replace(/\s+/g, '').toUpperCase();
        if (Array.from(s).length > 3) throw invalid_(spec, 'can be at most 3 characters.');
        return s;
      default:
        return s;
    }
  }

  // Values typed into the sheet by hand are re-checked; anything invalid falls back to the default.
  function readField_(spec, raw) {
    try {
      var v = validateField_({ key: spec.key, label: spec.label, max: spec.max, multiline: spec.multiline, kind: spec.kind }, raw);
      if (v) return v;
    } catch (e) {}
    var fallback = DEFAULT_SETTINGS[spec.key] || '';
    return fallback;
  }

  function initialsOf_(name) {
    var words = String(name || '').trim().split(/[\s_-]+/).filter(function(w) { return /[A-Za-z0-9]/.test(w.charAt(0)); });
    if (!words.length) return 'PL';
    var out = words.length === 1 ? words[0].substring(0, 2) : words[0].charAt(0) + words[words.length - 1].charAt(0);
    return out.toUpperCase();
  }

  function getLogoAsset_() {
    var row = Database.getById('_Assets', 'key', LOGO_KEY);
    if (!row || !PATTERNS.dataUri.test(String(row.dataUri || ''))) return null;
    return row;
  }

  /**
   * Full company profile and branding (any signed-in user may read it; nothing here is secret).
   */
  function getBranding() {
    var config = getRawConfig_();
    var b = {};
    Object.keys(BRAND_FIELDS).forEach(function(name) {
      b[name] = readField_(BRAND_FIELDS[name], config[BRAND_FIELDS[name].key]);
    });
    var asset = getLogoAsset_();
    b.logoUploaded = !!asset;
    b.logo = asset ? String(asset.dataUri) : b.logoUrl;
    b.displayName = b.organizationName || b.appName;
    b.monogramText = b.monogram || initialsOf_(b.displayName);
    b.isConfigured = !!b.organizationName;
    b.logoMaxBytes = LOGO_MAX_BYTES;
    return b;
  }

  /**
   * The subset the sign-in page shows before anyone has signed in.
   */
  function getPublicBranding() {
    var b = getBranding();
    return {
      appName: b.appName,
      tagline: b.tagline,
      organizationName: b.organizationName,
      displayName: b.displayName,
      brandColor: b.brandColor,
      logo: b.logo,
      monogramText: b.monogramText,
      emailDomain: b.emailDomain,
      supportEmail: b.supportEmail,
      supportPhone: b.supportPhone,
      website: b.website
    };
  }

  /**
   * Company name for messages; never throws (falls back to a neutral phrase).
   */
  function organizationLabel() {
    try {
      var config = getRawConfig_();
      return readField_(BRAND_FIELDS.organizationName, config.ORGANIZATION_NAME) || 'your organisation';
    } catch (e) {
      return 'your organisation';
    }
  }

  function updateBranding(user, patch) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var p = patch || {};
    var values = {};
    // Validate every field first so a bad value saves nothing
    Object.keys(BRAND_FIELDS).forEach(function(name) {
      if (p[name] === undefined) return;
      values[BRAND_FIELDS[name].key] = validateField_(BRAND_FIELDS[name], p[name]);
    });
    if (!Object.keys(values).length) {
      throw new Error('INVALID_INPUT: Nothing to save.');
    }

    setValues_(values, user.email);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'BRANDING_UPDATED',
      entityType: 'SYSTEM',
      entityTitle: values.ORGANIZATION_NAME || '',
      status: 'SUCCESS',
      detailsDigest: 'Company profile and branding saved: ' + Object.keys(values).join(', ')
    });

    return getBranding();
  }

  function uploadLogo(user, input) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var p = input || {};
    var mime = String(p.mimeType || '').toLowerCase();
    var magic = Object.prototype.hasOwnProperty.call(LOGO_TYPES, mime) ? LOGO_TYPES[mime] : null;
    if (!magic) {
      throw new Error('INVALID_INPUT: Use a PNG, JPEG or WebP image. SVG is not accepted because it can contain scripts.');
    }

    var tooBig = 'INVALID_INPUT: The logo must be ' + Math.round(LOGO_MAX_BYTES / 1024) + ' KB or smaller.';
    var b64 = String(p.base64 || '').replace(/\s+/g, '');
    if (!b64) throw new Error('INVALID_INPUT: Choose an image file to upload.');
    if (b64.length > Math.ceil(LOGO_MAX_BYTES / 3) * 4) throw new Error(tooBig);
    if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw new Error('INVALID_INPUT: The file could not be read.');

    var bytes = CryptoService.base64ToBytes(b64);
    if (!bytes.length || bytes.length > LOGO_MAX_BYTES) throw new Error(tooBig);
    var matches = magic.every(function(v, i) { return (bytes[i] & 0xff) === v; }) &&
      (mime !== 'image/webp' || String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP');
    if (!matches) throw new Error('INVALID_INPUT: The file content does not match its type.');

    var record = {
      key: LOGO_KEY,
      mimeType: mime,
      dataUri: 'data:' + mime + ';base64,' + CryptoService.bytesToBase64(bytes),
      sizeBytes: bytes.length,
      updatedBy: user.email,
      updatedAt: new Date().toISOString()
    };
    if (Database.getById('_Assets', 'key', LOGO_KEY)) {
      Database.update('_Assets', 'key', LOGO_KEY, record);
    } else {
      Database.insert('_Assets', record);
    }

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'BRANDING_UPDATED',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Logo uploaded (' + mime + ', ' + bytes.length + ' bytes)'
    });

    return getBranding();
  }

  function removeLogo(user) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var removed = Database.remove('_Assets', 'key', LOGO_KEY);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'BRANDING_UPDATED',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: removed ? 'Uploaded logo removed' : 'No uploaded logo to remove'
    });

    return getBranding();
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    BRAND_FIELDS: BRAND_FIELDS,
    LOGO_MAX_BYTES: LOGO_MAX_BYTES,
    initSettings: initSettings,
    getSettings: getSettings,
    updateSettings: updateSettings,
    getBranding: getBranding,
    getPublicBranding: getPublicBranding,
    organizationLabel: organizationLabel,
    updateBranding: updateBranding,
    uploadLogo: uploadLogo,
    removeLogo: removeLogo,
    getRawConfig_: getRawConfig_,
    setValues_: setValues_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SettingsService;
}
