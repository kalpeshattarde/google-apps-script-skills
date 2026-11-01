/**
 * CompanySetup.gs — Standalone Company & Branding Setup Configuration Engine
 *
 * Core Principle: Decouple administrative company profile setup from the everyday
 * business application frontend. The operational web app (Index.html) remains 100%
 * clean, focused strictly on daily operations (invoices, CRM, bookings, tasks)
 * without administrative clutter.
 *
 * Features:
 * 1. Photo Uploader & Direct URL Maker (Google Drive):
 *    Uploads photos, logos, favicons, banners, letterheads, profile pictures,
 *    stamps, signatures, or payment QR codes (PNG, JPEG, WebP or GIF, at most 2 MB)
 *    to Google Drive, shares each one with anyone who has the link, and returns
 *    lh3.googleusercontent.com/d/{id} — a community pattern, not documented by Google
 *    (unverified: check it shows on your account, research/sources.md).
 * 2. Owner & Business Identity Details:
 *    - Owner/Founder: personal name, designation/title, profile picture, personal email, phone.
 *    - Business: legal entity name, trade/app title, tagline, website URL, corporate address.
 * 3. Social Media & Portfolio Links:
 *    - Website, Personal Portfolio, Company Portfolio, LinkedIn, X (Twitter),
 *      Instagram, YouTube, and Facebook URLs.
 *    - "Print in PDF footer" checkboxes to print clickable brand icons in PDF footers.
 *    - getSocialLinks() & getPdfFooterSocialHtml() helpers for document engines.
 * 4. Two Separate Setup Modes (Global & Selected Country Presets):
 *    - Global / International: ISO standard currencies, universal tax IDs, IBAN/SWIFT, UTC.
 *    - Selected Country: Pre-configured localization for India (INR ₹, GSTIN/PAN, IFSC, UPI QR,
 *      +5:30 Asia/Kolkata, DD/MM/YYYY), US (USD $, EIN, Routing, MM/DD/YYYY), UK (GBP £, VAT,
 *      Sort Code, DD/MM/YYYY), UAE (AED, TRN, IBAN), Singapore (SGD, UEN, PayNow), EU (EUR €,
 *      VAT VIES, BIC).
 * 5. Regional Timezone & Date Formatting:
 *    - Configurable timezone (e.g. +5:30 Asia/Kolkata), date format (DD/MM/YYYY, MM/DD/YYYY,
 *      YYYY-MM-DD), and time format (12-hour / 24-hour) with formatDateTime() helper.
 * 6. Dual Persistence:
 *    Persists into PropertiesService.getScriptProperties() with SETTING_* keys,
 *    syncs to the 'Settings' sheet tab, and invalidates Branding.gs cache.
 */

var CompanySetup = (function () {
  'use strict';

  var BRAND_CACHE_KEY = 'brand:v1';

  var PATTERNS = {
    color: /^#[0-9a-fA-F]{6}$/,
    locale: /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/,
    currency: /^[A-Z]{3}$/,
    url: /^(https?:\/\/[^\s"'<>]+|data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+)$/i,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    prefix: /^[A-Za-z0-9_-]{1,10}$/,
    timezoneOffset: /^[+-]\d{2}:\d{2}$/
  };

  // Pictures the uploader accepts: the rules of the kit's Images module (templates/modules/Images.gs).
  // The type comes from the file's first bytes, not its name; SVG is refused because it can carry script.
  var UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
  var UPLOAD_TYPES = {
    'image/png': [0x89, 0x50, 0x4e, 0x47],
    'image/jpeg': [0xff, 0xd8, 0xff],
    'image/gif': [0x47, 0x49, 0x46, 0x38], // "GIF8"
    'image/webp': [0x52, 0x49, 0x46, 0x46] // "RIFF"; "WEBP" follows at byte 8 (checked below)
  };

  // A Script Property value holds at most 9 KB (Apps Script quotas page), so a picture pasted as a
  // data: URL must stay below that; anything bigger is uploaded and stored as a short link instead.
  var MAX_DATA_URL_CHARS = 8 * 1024;

  function imageTypeOf_(bytes) {
    var head = bytes.slice(0, 12).map(function (b) { return b & 0xff; });
    for (var type in UPLOAD_TYPES) {
      if (!Object.prototype.hasOwnProperty.call(UPLOAD_TYPES, type)) continue;
      var ok = UPLOAD_TYPES[type].every(function (v, i) { return head[i] === v; });
      if (ok && type === 'image/webp') ok = head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
      if (ok) return type;
    }
    return '';
  }

  function escapeHtml_(value) {
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var COUNTRY_PRESETS = {
    IN: {
      name: 'India 🇮🇳',
      currency: 'INR',
      currencySymbol: '₹',
      locale: 'en-IN',
      timezone: 'Asia/Kolkata',
      timezoneOffset: '+05:30',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '12-hour',
      taxLabel: 'GSTIN / PAN',
      taxPlaceholder: 'e.g. 27AAAAA0000A1Z5',
      regLabel: 'CIN / MSME Udyam No',
      regPlaceholder: 'e.g. U72900MH2026PTC000000',
      bankCodeLabel: 'IFSC Code',
      bankCodePlaceholder: 'e.g. HDFC0001234',
      hasUpi: true
    },
    US: {
      name: 'United States 🇺🇸',
      currency: 'USD',
      currencySymbol: '$',
      locale: 'en-US',
      timezone: 'America/New_York',
      timezoneOffset: '-05:00',
      dateFormat: 'MM/DD/YYYY',
      timeFormat: '12-hour',
      taxLabel: 'EIN / Federal Tax ID',
      taxPlaceholder: 'e.g. 12-3456789',
      regLabel: 'State Business Entity No',
      regPlaceholder: 'e.g. DE-7890123',
      bankCodeLabel: 'Routing / ABA Number',
      bankCodePlaceholder: 'e.g. 021000021 (9 digits)',
      hasUpi: false
    },
    GB: {
      name: 'United Kingdom 🇬🇧',
      currency: 'GBP',
      currencySymbol: '£',
      locale: 'en-GB',
      timezone: 'Europe/London',
      timezoneOffset: '+00:00',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24-hour',
      taxLabel: 'VAT Registration Number',
      taxPlaceholder: 'e.g. GB 123 4567 89',
      regLabel: 'Companies House Reg No',
      regPlaceholder: 'e.g. 12345678',
      bankCodeLabel: 'Sort Code',
      bankCodePlaceholder: 'e.g. 20-00-00',
      hasUpi: false
    },
    AE: {
      name: 'United Arab Emirates 🇦🇪',
      currency: 'AED',
      currencySymbol: 'AED',
      locale: 'en-AE',
      timezone: 'Asia/Dubai',
      timezoneOffset: '+04:00',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '12-hour',
      taxLabel: 'TRN (Tax Registration No)',
      taxPlaceholder: 'e.g. 100000000000003',
      regLabel: 'Commercial License / DED No',
      regPlaceholder: 'e.g. CN-1234567',
      bankCodeLabel: 'SWIFT / BIC Code',
      bankCodePlaceholder: 'e.g. EBILAEAD',
      hasUpi: false
    },
    SG: {
      name: 'Singapore 🇸🇬',
      currency: 'SGD',
      currencySymbol: 'S$',
      locale: 'en-SG',
      timezone: 'Asia/Singapore',
      timezoneOffset: '+08:00',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '12-hour',
      taxLabel: 'UEN / GST Reg No',
      taxPlaceholder: 'e.g. 201812345M',
      regLabel: 'ACRA Registration No',
      regPlaceholder: 'e.g. 201812345M',
      bankCodeLabel: 'Bank & Branch Code',
      bankCodePlaceholder: 'e.g. 7171-001',
      hasUpi: false
    },
    EU: {
      name: 'European Union 🇪🇺',
      currency: 'EUR',
      currencySymbol: '€',
      locale: 'en-EU',
      timezone: 'Europe/Paris',
      timezoneOffset: '+01:00',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24-hour',
      taxLabel: 'EU VAT ID / VIES',
      taxPlaceholder: 'e.g. DE123456789',
      regLabel: 'Commercial Register / SIRET',
      regPlaceholder: 'e.g. HRB 12345',
      bankCodeLabel: 'BIC / SWIFT Code',
      bankCodePlaceholder: 'e.g. DEUTDEDDFXX',
      hasUpi: false
    },
    GLOBAL: {
      name: 'Global / Multi-Currency 🌍',
      currency: 'USD',
      currencySymbol: '$',
      locale: 'en-US',
      timezone: 'UTC',
      timezoneOffset: '+00:00',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: '24-hour',
      taxLabel: 'Tax ID / VAT / EIN',
      taxPlaceholder: 'e.g. Tax ID / VAT / EIN',
      regLabel: 'Corporate Registration No',
      regPlaceholder: 'e.g. Corporate Reg Number',
      bankCodeLabel: 'SWIFT / BIC / Routing',
      bankCodePlaceholder: 'e.g. SWIFT / Routing Code',
      hasUpi: true
    }
  };

  var DEFAULTS = {
    setupMode: 'GLOBAL', // 'GLOBAL' or 'COUNTRY'
    selectedCountry: 'GLOBAL', // 'IN', 'US', 'GB', 'AE', 'SG', 'EU', 'GLOBAL'
    appName: 'My App',
    businessName: '', // empty until the owner saves the wizard, so isComplete() and the set-up prompt work
    founderName: '',
    founderTitle: '',
    founderEmail: '',
    founderPhone: '',
    tagline: '',
    websiteUrl: '',
    printWebsite: true,
    personalPortfolioUrl: '',
    printPersonalPortfolio: false,
    companyPortfolioUrl: '',
    printCompanyPortfolio: false,
    linkedinUrl: '',
    printLinkedin: true,
    twitterUrl: '',
    printTwitter: false,
    instagramUrl: '',
    printInstagram: false,
    youtubeUrl: '',
    printYoutube: false,
    facebookUrl: '',
    printFacebook: false,
    profilePicUrl: '',
    faviconUrl: '',
    logoUrl: '',
    bannerUrl: '',
    letterheadUrl: '',
    signatureUrl: '',
    stampUrl: '',
    paymentQrUrl: '',
    companyAddress: '',
    taxId: '',
    registrationNo: '',
    supportEmail: '',
    phone: '',
    currency: 'USD',
    currencySymbol: '$',
    locale: 'en-US',
    timezone: 'UTC',
    timezoneOffset: '+00:00',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24-hour',
    brandColor: '#0f766e',
    bankName: '',
    accountHolder: '',
    accountNumber: '',
    bankIfsc: '',
    upiId: '',
    docPrefix: 'INV-',
    paymentTerms: 'Payment due within 15 days from invoice issuance.'
  };

  /**
   * Reads all company configuration settings with fallbacks.
   * @returns {Object} Clean settings dictionary.
   */
  function getSettings() {
    var props = PropertiesService.getScriptProperties().getProperties() || {};
    var brandFallback = (typeof APP !== 'undefined' && APP.BRAND) ? APP.BRAND : {};
    var appFallback = (typeof APP !== 'undefined' && APP.NAME) ? APP.NAME : DEFAULTS.appName;

    return {
      setupMode: props.SETTING_SETUP_MODE || DEFAULTS.setupMode,
      selectedCountry: props.SETTING_SELECTED_COUNTRY || DEFAULTS.selectedCountry,
      appName: props.SETTING_APP_NAME || appFallback,
      businessName: props.SETTING_BUSINESS_NAME || brandFallback.COMPANY_NAME || DEFAULTS.businessName,
      founderName: props.SETTING_FOUNDER_NAME || DEFAULTS.founderName,
      founderTitle: props.SETTING_FOUNDER_TITLE || DEFAULTS.founderTitle,
      founderEmail: props.SETTING_FOUNDER_EMAIL || '',
      founderPhone: props.SETTING_FOUNDER_PHONE || '',
      tagline: props.SETTING_TAGLINE || DEFAULTS.tagline,
      websiteUrl: (PATTERNS.url.test(props.SETTING_WEBSITE_URL) ? props.SETTING_WEBSITE_URL : DEFAULTS.websiteUrl),
      printWebsite: props.SETTING_PRINT_WEBSITE !== 'false',
      personalPortfolioUrl: (PATTERNS.url.test(props.SETTING_PERSONAL_PORTFOLIO_URL) ? props.SETTING_PERSONAL_PORTFOLIO_URL : ''),
      printPersonalPortfolio: props.SETTING_PRINT_PERSONAL_PORTFOLIO === 'true',
      companyPortfolioUrl: (PATTERNS.url.test(props.SETTING_COMPANY_PORTFOLIO_URL) ? props.SETTING_COMPANY_PORTFOLIO_URL : ''),
      printCompanyPortfolio: props.SETTING_PRINT_COMPANY_PORTFOLIO === 'true',
      linkedinUrl: (PATTERNS.url.test(props.SETTING_LINKEDIN_URL) ? props.SETTING_LINKEDIN_URL : ''),
      printLinkedin: props.SETTING_PRINT_LINKEDIN !== 'false',
      twitterUrl: (PATTERNS.url.test(props.SETTING_TWITTER_URL) ? props.SETTING_TWITTER_URL : ''),
      printTwitter: props.SETTING_PRINT_TWITTER === 'true',
      instagramUrl: (PATTERNS.url.test(props.SETTING_INSTAGRAM_URL) ? props.SETTING_INSTAGRAM_URL : ''),
      printInstagram: props.SETTING_PRINT_INSTAGRAM === 'true',
      youtubeUrl: (PATTERNS.url.test(props.SETTING_YOUTUBE_URL) ? props.SETTING_YOUTUBE_URL : ''),
      printYoutube: props.SETTING_PRINT_YOUTUBE === 'true',
      facebookUrl: (PATTERNS.url.test(props.SETTING_FACEBOOK_URL) ? props.SETTING_FACEBOOK_URL : ''),
      printFacebook: props.SETTING_PRINT_FACEBOOK === 'true',
      profilePicUrl: (PATTERNS.url.test(props.SETTING_PROFILE_PIC_URL) ? props.SETTING_PROFILE_PIC_URL : ''),
      faviconUrl: (PATTERNS.url.test(props.SETTING_FAVICON_URL) ? props.SETTING_FAVICON_URL : ''),
      logoUrl: (PATTERNS.url.test(props.SETTING_LOGO_URL) ? props.SETTING_LOGO_URL : (brandFallback.LOGO_URL || '')),
      bannerUrl: (PATTERNS.url.test(props.SETTING_BANNER_URL) ? props.SETTING_BANNER_URL : ''),
      letterheadUrl: (PATTERNS.url.test(props.SETTING_LETTERHEAD_URL) ? props.SETTING_LETTERHEAD_URL : ''),
      signatureUrl: (PATTERNS.url.test(props.SETTING_SIGNATURE_URL) ? props.SETTING_SIGNATURE_URL : ''),
      stampUrl: (PATTERNS.url.test(props.SETTING_STAMP_URL) ? props.SETTING_STAMP_URL : ''),
      paymentQrUrl: (PATTERNS.url.test(props.SETTING_PAYMENT_QR_URL) ? props.SETTING_PAYMENT_QR_URL : ''),
      companyAddress: props.SETTING_COMPANY_ADDRESS || '',
      taxId: props.SETTING_TAX_ID || '',
      registrationNo: props.SETTING_REGISTRATION_NO || '',
      supportEmail: props.SETTING_SUPPORT_EMAIL || brandFallback.SUPPORT_EMAIL || '',
      phone: props.SETTING_PHONE || '',
      currency: (PATTERNS.currency.test(props.SETTING_CURRENCY) ? props.SETTING_CURRENCY : (brandFallback.CURRENCY || DEFAULTS.currency)),
      currencySymbol: props.SETTING_CURRENCY_SYMBOL || DEFAULTS.currencySymbol,
      locale: (PATTERNS.locale.test(props.SETTING_LOCALE) ? props.SETTING_LOCALE : (brandFallback.LOCALE || DEFAULTS.locale)),
      timezone: props.SETTING_TIMEZONE || DEFAULTS.timezone,
      timezoneOffset: props.SETTING_TIMEZONE_OFFSET || DEFAULTS.timezoneOffset,
      dateFormat: props.SETTING_DATE_FORMAT || DEFAULTS.dateFormat,
      timeFormat: props.SETTING_TIME_FORMAT || DEFAULTS.timeFormat,
      brandColor: (PATTERNS.color.test(props.SETTING_BRAND_COLOR) ? props.SETTING_BRAND_COLOR : (brandFallback.COLOR || DEFAULTS.brandColor)),
      bankName: props.SETTING_BANK_NAME || '',
      accountHolder: props.SETTING_ACCOUNT_HOLDER || '',
      accountNumber: props.SETTING_BANK_ACCOUNT || '',
      bankIfsc: props.SETTING_BANK_IFSC || '',
      upiId: props.SETTING_UPI_ID || '',
      docPrefix: (PATTERNS.prefix.test(props.SETTING_DOC_PREFIX) ? props.SETTING_DOC_PREFIX : DEFAULTS.docPrefix),
      paymentTerms: props.SETTING_PAYMENT_TERMS || DEFAULTS.paymentTerms
    };
  }

  /**
   * Returns list of configured social media and portfolio profiles.
   * @returns {Array<Object>} List of { id, label, url, print, icon }
   */
  function getSocialLinks() {
    var s = getSettings();
    return [
      { id: 'website', label: 'Website', url: s.websiteUrl, print: s.printWebsite, icon: '🌐' },
      { id: 'personalPortfolio', label: 'Personal Portfolio', url: s.personalPortfolioUrl, print: s.printPersonalPortfolio, icon: '💼' },
      { id: 'companyPortfolio', label: 'Company Portfolio', url: s.companyPortfolioUrl, print: s.printCompanyPortfolio, icon: '📁' },
      { id: 'linkedin', label: 'LinkedIn', url: s.linkedinUrl, print: s.printLinkedin, icon: '🔗' },
      { id: 'twitter', label: 'X (Twitter)', url: s.twitterUrl, print: s.printTwitter, icon: '🐦' },
      { id: 'instagram', label: 'Instagram', url: s.instagramUrl, print: s.printInstagram, icon: '📷' },
      { id: 'youtube', label: 'YouTube', url: s.youtubeUrl, print: s.printYoutube, icon: '▶️' },
      { id: 'facebook', label: 'Facebook', url: s.facebookUrl, print: s.printFacebook, icon: '📘' }
    ];
  }

  /**
   * Generates printable HTML string with clickable brand icons for PDF footers.
   * @returns {string} Safe HTML string.
   */
  function getPdfFooterSocialHtml() {
    var links = getSocialLinks();
    var parts = [];
    for (var i = 0; i < links.length; i++) {
      var item = links[i];
      if (item.print && /^https?:\/\//i.test(item.url || '')) {
        parts.push('<a href="' + escapeHtml_(item.url) + '" target="_blank" style="text-decoration:none;color:inherit;margin:0 4px;" title="' + escapeHtml_(item.label) + '">' + item.icon + ' ' + escapeHtml_(item.label) + '</a>');
      }
    }
    return parts.join(' &bull; ');
  }

  /**
   * Retrieves country preset definitions.
   * @returns {Object}
   */
  function getCountryPresets() {
    return COUNTRY_PRESETS;
  }

  /**
   * Uploads a brand picture to Google Drive, shares it by link and returns a link to show it.
   * Stored under the dedicated folder: '[AppName] - Brand Assets'.
   * Every uploaded picture can be viewed by anyone who has its link (pages, emails and PDFs need that).
   * The returned links are community patterns, not documented by Google (research/sources.md):
   * `url` = https://lh3.googleusercontent.com/d/{id}, `viewUrl` = drive.google.com/uc?export=view&id={id}.
   * @param {string} base64Data - Raw base64 or Data URL.
   * @param {string} filename - Target file name.
   * @param {string} [mimeType] - Ignored: the type is read from the file's bytes.
   * @returns {Object} { success, url, directUrl, viewUrl, driveUrl, id, name, folderName, size } or { success: false, error }
   */
  function uploadAsset(base64Data, filename, mimeType) {
    try {
      if (!base64Data || typeof base64Data !== 'string') {
        return { success: false, error: 'No image data provided for upload' };
      }

      var cleanBase64 = base64Data;
      var dataUrlMatch = base64Data.match(/^data:[^;,]*;base64,(.*)$/);
      if (dataUrlMatch) {
        cleanBase64 = dataUrlMatch[1];
      } else if (base64Data.indexOf(',') !== -1) {
        cleanBase64 = base64Data.split(',')[1];
      }
      var tooLarge = { success: false, error: 'The picture must be ' + Math.round(UPLOAD_MAX_BYTES / 1048576) + ' MB or smaller.' };
      if (cleanBase64.length > Math.ceil(UPLOAD_MAX_BYTES * 4 / 3) + 8) return tooLarge;

      var bytes;
      try {
        bytes = Utilities.base64Decode(cleanBase64);
      } catch (decodeErr) {
        return { success: false, error: 'The picture could not be read. Choose the file again.' };
      }
      if (bytes.length > UPLOAD_MAX_BYTES) return tooLarge;
      var detectedMime = imageTypeOf_(bytes);
      if (!detectedMime) {
        return { success: false, error: 'Use a PNG, JPEG, WebP or GIF picture (SVG and other files are not accepted).' };
      }

      var cleanName = (filename || 'asset-' + new Date().getTime()).replace(/[\\/:*?"<>|]/g, '-').slice(0, 120);

      // Outside Google Apps Script (e.g. a browser preview of the dialog): nothing is stored.
      if (typeof DriveApp === 'undefined') {
        return {
          success: true,
          url: base64Data,
          directUrl: base64Data,
          isLocal: true,
          name: cleanName,
          folderName: 'Local Preview'
        };
      }

      var blob = Utilities.newBlob(bytes, detectedMime, cleanName);

      // Locate or create dedicated '[AppName] - Brand Assets' folder
      var currentSettings = getSettings();
      var folderTitle = (currentSettings.appName || 'App') + ' - Brand Assets';
      var folder = null;

      try {
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        if (ss) {
          var parents = DriveApp.getFileById(ss.getId()).getParents();
          var parentFolder = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
          var matchedFolders = parentFolder.getFoldersByName(folderTitle);
          folder = matchedFolders.hasNext() ? matchedFolders.next() : parentFolder.createFolder(folderTitle);
        }
      } catch (e) {
        folder = DriveApp.getRootFolder();
      }
      if (!folder) folder = DriveApp.getRootFolder();

      var file = folder.createFile(blob);

      // Pages, emails and PDFs can only show the picture if anyone with the link can view it. Admins can
      // turn link sharing off (setSharing then throws): remove the copy and say so, instead of returning
      // a link that would never show.
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (shareErr) {
        try { file.setTrashed(true); } catch (ignore) { /* the file stays private in the folder */ }
        return {
          success: false,
          error: 'Link sharing is turned off for this Google account, so an uploaded picture could not be shown ' +
            'on pages and documents. Paste an https link to the picture instead, or ask your Google Workspace ' +
            'admin to allow sharing by link.'
        };
      }

      var fileId = file.getId();
      // Community patterns, not documented by Google (see the note above uploadAsset).
      var directUrl = 'https://lh3.googleusercontent.com/d/' + fileId;
      var viewUrl = 'https://drive.google.com/uc?export=view&id=' + fileId;
      var driveUrl = file.getUrl();

      return {
        success: true,
        id: fileId,
        name: file.getName(),
        url: directUrl,
        directUrl: directUrl,
        viewUrl: viewUrl,
        driveUrl: driveUrl,
        folderName: folder.getName(),
        size: file.getSize()
      };
    } catch (err) {
      Logger.log('uploadAsset error: ' + err.message);
      return {
        success: false,
        error: err.message || 'Failed to upload photo to Google Drive'
      };
    }
  }

  /**
   * Formats a Date object using configured timezone and format patterns.
   * @param {Date|string|number} [date] - Target timestamp.
   * @param {Object} [customSettings] - Optional settings override.
   * @returns {string} Formatted date/time string.
   */
  function formatDateTime(date, customSettings) {
    var s = customSettings || getSettings();
    var d = date ? new Date(date) : new Date();
    var tz = s.timezone || 'Asia/Kolkata';

    var datePattern = 'dd/MM/yyyy';
    if (s.dateFormat === 'MM/DD/YYYY') {
      datePattern = 'MM/dd/yyyy';
    } else if (s.dateFormat === 'YYYY-MM-DD') {
      datePattern = 'yyyy-MM-dd';
    } else if (s.dateFormat === 'DD MMM YYYY') {
      datePattern = 'dd MMM yyyy';
    }

    var timePattern = (s.timeFormat === '24-hour') ? 'HH:mm' : 'hh:mm a';

    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(d, tz, datePattern + ' ' + timePattern) + ' (' + tz + ')';
    }

    // Node / test environment fallback
    return d.toISOString().slice(0, 10) + ' ' + d.toISOString().slice(11, 16) + ' (' + tz + ')';
  }

  /**
   * Validates and persists company configuration.
   * @param {Object} input - Form data from setup dialog.
   * @returns {Object} { success: boolean, message: string, settings: Object }
   */
  function saveSettings(input) {
    if (!input || typeof input !== 'object') {
      throw new Error('Invalid input payload.');
    }

    var clean = {};

    // 1. Setup Mode & Selected Country Preset
    clean.SETTING_SETUP_MODE = (input.setupMode === 'GLOBAL') ? 'GLOBAL' : 'COUNTRY';
    clean.SETTING_SELECTED_COUNTRY = String(input.selectedCountry || 'IN').toUpperCase();

    // 2. Business Identity
    var bName = String(input.businessName || '').trim();
    if (!bName) {
      throw new Error('Company / Business Name is required.');
    }
    clean.SETTING_BUSINESS_NAME = bName;
    clean.SETTING_APP_NAME = String(input.appName || bName).trim() || bName;
    clean.SETTING_TAGLINE = String(input.tagline || '').trim();

    // Picture fields: an https link, or a small picture inside a data: URL (it must fit one property value).
    var sanitizeUrl = function (u, label) {
      var s = String(u || '').trim();
      if (!s || !PATTERNS.url.test(s)) return '';
      if (/^data:/i.test(s) && s.length > MAX_DATA_URL_CHARS) {
        throw new Error(label + ': this picture is stored inside its link and is too large to save (' +
          Math.ceil(s.length / 1024) + ' KB; at most ' + (MAX_DATA_URL_CHARS / 1024) + ' KB). ' +
          'Upload the picture instead, or paste an https link to it.');
      }
      return s;
    };
    // Links printed in documents and footers: http(s) only.
    var sanitizeLink = function (u) {
      var s = String(u || '').trim();
      return (/^https?:\/\//i.test(s) && PATTERNS.url.test(s)) ? s : '';
    };

    // 3. Social Media & Portfolio Links
    clean.SETTING_WEBSITE_URL = sanitizeLink(input.websiteUrl);
    clean.SETTING_PRINT_WEBSITE = (input.printWebsite === true || input.printWebsite === 'true') ? 'true' : 'false';

    clean.SETTING_PERSONAL_PORTFOLIO_URL = sanitizeLink(input.personalPortfolioUrl);
    clean.SETTING_PRINT_PERSONAL_PORTFOLIO = (input.printPersonalPortfolio === true || input.printPersonalPortfolio === 'true') ? 'true' : 'false';

    clean.SETTING_COMPANY_PORTFOLIO_URL = sanitizeLink(input.companyPortfolioUrl);
    clean.SETTING_PRINT_COMPANY_PORTFOLIO = (input.printCompanyPortfolio === true || input.printCompanyPortfolio === 'true') ? 'true' : 'false';

    clean.SETTING_LINKEDIN_URL = sanitizeLink(input.linkedinUrl);
    clean.SETTING_PRINT_LINKEDIN = (input.printLinkedin === true || input.printLinkedin === 'true') ? 'true' : 'false';

    clean.SETTING_TWITTER_URL = sanitizeLink(input.twitterUrl);
    clean.SETTING_PRINT_TWITTER = (input.printTwitter === true || input.printTwitter === 'true') ? 'true' : 'false';

    clean.SETTING_INSTAGRAM_URL = sanitizeLink(input.instagramUrl);
    clean.SETTING_PRINT_INSTAGRAM = (input.printInstagram === true || input.printInstagram === 'true') ? 'true' : 'false';

    clean.SETTING_YOUTUBE_URL = sanitizeLink(input.youtubeUrl);
    clean.SETTING_PRINT_YOUTUBE = (input.printYoutube === true || input.printYoutube === 'true') ? 'true' : 'false';

    clean.SETTING_FACEBOOK_URL = sanitizeLink(input.facebookUrl);
    clean.SETTING_PRINT_FACEBOOK = (input.printFacebook === true || input.printFacebook === 'true') ? 'true' : 'false';

    // 4. Owner / Founder Details
    clean.SETTING_FOUNDER_NAME = String(input.founderName || '').trim();
    clean.SETTING_FOUNDER_TITLE = String(input.founderTitle || '').trim();
    clean.SETTING_FOUNDER_PHONE = String(input.founderPhone || '').trim();

    var fEmail = String(input.founderEmail || '').trim();
    if (fEmail && !PATTERNS.email.test(fEmail)) {
      throw new Error('Please enter a valid personal/founder email address.');
    }
    clean.SETTING_FOUNDER_EMAIL = fEmail;

    // 5. Visual Brand Assets (CDN Hosted or Direct URL)
    clean.SETTING_PROFILE_PIC_URL = sanitizeUrl(input.profilePicUrl, 'Profile picture');
    clean.SETTING_FAVICON_URL = sanitizeUrl(input.faviconUrl, 'Favicon');
    clean.SETTING_LOGO_URL = sanitizeUrl(input.logoUrl, 'Logo');
    clean.SETTING_BANNER_URL = sanitizeUrl(input.bannerUrl, 'Banner');
    clean.SETTING_LETTERHEAD_URL = sanitizeUrl(input.letterheadUrl, 'Letterhead');
    clean.SETTING_SIGNATURE_URL = sanitizeUrl(input.signatureUrl, 'Signature');
    clean.SETTING_STAMP_URL = sanitizeUrl(input.stampUrl, 'Stamp');
    clean.SETTING_PAYMENT_QR_URL = sanitizeUrl(input.paymentQrUrl, 'Payment QR');

    var color = String(input.brandColor || '#0f766e').trim();
    if (!PATTERNS.color.test(color)) {
      throw new Error('Brand color must be a valid 6-character hex code (e.g., #0f766e).');
    }
    clean.SETTING_BRAND_COLOR = color;

    // 6. Contact & Legal Details
    clean.SETTING_COMPANY_ADDRESS = String(input.companyAddress || '').trim();
    clean.SETTING_TAX_ID = String(input.taxId || '').trim();
    clean.SETTING_REGISTRATION_NO = String(input.registrationNo || '').trim();
    clean.SETTING_PHONE = String(input.phone || '').trim();

    var email = String(input.supportEmail || '').trim();
    if (email && !PATTERNS.email.test(email)) {
      throw new Error('Please enter a valid support email address.');
    }
    clean.SETTING_SUPPORT_EMAIL = email;

    // 7. Currency, Locale, Timezone & Date Formatting
    var curr = String(input.currency || 'USD').trim().toUpperCase();
    if (!PATTERNS.currency.test(curr)) {
      throw new Error('Currency code must be a 3-letter ISO code (e.g., USD, EUR, INR, GBP).');
    }
    clean.SETTING_CURRENCY = curr;
    clean.SETTING_CURRENCY_SYMBOL = String(input.currencySymbol || '$').trim();

    var loc = String(input.locale || 'en-US').trim();
    if (!PATTERNS.locale.test(loc)) {
      throw new Error('Invalid locale format (e.g., en-US, en-IN, fr-FR).');
    }
    clean.SETTING_LOCALE = loc;

    clean.SETTING_TIMEZONE = String(input.timezone || 'Asia/Kolkata').trim();
    clean.SETTING_TIMEZONE_OFFSET = String(input.timezoneOffset || '+05:30').trim();
    clean.SETTING_DATE_FORMAT = String(input.dateFormat || 'DD/MM/YYYY').trim();
    clean.SETTING_TIME_FORMAT = (input.timeFormat === '24-hour') ? '24-hour' : '12-hour';

    // 8. Banking & Payment Details
    clean.SETTING_BANK_NAME = String(input.bankName || '').trim();
    clean.SETTING_ACCOUNT_HOLDER = String(input.accountHolder || '').trim();
    clean.SETTING_BANK_ACCOUNT = String(input.accountNumber || '').trim();
    clean.SETTING_BANK_IFSC = String(input.bankIfsc || '').trim().toUpperCase();
    clean.SETTING_UPI_ID = String(input.upiId || '').trim();

    // 9. Invoicing & Document Prefix
    var prefix = String(input.docPrefix || 'INV-').trim().toUpperCase();
    if (!PATTERNS.prefix.test(prefix)) {
      throw new Error('Document prefix must be 1-10 alphanumeric characters (e.g., INV-, ORD-).');
    }
    clean.SETTING_DOC_PREFIX = prefix;
    clean.SETTING_PAYMENT_TERMS = String(input.paymentTerms || '').trim();

    // Persist to Script Properties
    var propsService = PropertiesService.getScriptProperties();
    propsService.setProperties(clean);

    // Invalidate Branding cache
    try {
      CacheService.getScriptCache().remove(BRAND_CACHE_KEY);
      if (typeof Branding !== 'undefined' && Branding.invalidate) {
        Branding.invalidate();
      }
    } catch (e) {
      Logger.log('Cache invalidation warning: ' + e.message);
    }

    // Synchronize to 'Settings' tab if present in container spreadsheet
    syncToSheetTab_(clean);

    return {
      success: true,
      message: 'Company configuration saved successfully. Application branding and social media profiles updated.',
      settings: getSettings()
    };
  }

  /**
   * Optionally updates a 'Settings' or 'Config' sheet tab if present.
   * @param {Object} props - Clean property map.
   */
  function syncToSheetTab_(props) {
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss) return;
      var sheet = ss.getSheetByName('Settings') || ss.getSheetByName('Config');
      if (!sheet) return;

      var data = sheet.getDataRange().getValues();
      if (data.length <= 1) return;

      var keyCol = 0;
      var valCol = 1;

      // Update existing keys
      for (var r = 1; r < data.length; r++) {
        var key = String(data[r][keyCol] || '').trim();
        if (key && Object.prototype.hasOwnProperty.call(props, key)) {
          sheet.getRange(r + 1, valCol + 1).setValue(props[key]);
        }
      }
    } catch (err) {
      Logger.log('syncToSheetTab_ notice: ' + err.message);
    }
  }

  /**
   * Checks whether essential company setup has been completed.
   * @returns {boolean}
   */
  function isComplete() {
    var s = getSettings();
    return Boolean(s.businessName && s.businessName.length >= 2 && s.currency);
  }

  return {
    getSettings: getSettings,
    getSocialLinks: getSocialLinks,
    getPdfFooterSocialHtml: getPdfFooterSocialHtml,
    getCountryPresets: getCountryPresets,
    uploadAsset: uploadAsset,
    formatDateTime: formatDateTime,
    saveSettings: saveSettings,
    isComplete: isComplete
  };
})();

// ============================================================================
// Top-Level Google Apps Script Interface Functions
// ============================================================================

/**
 * Opens the isolated Company Setup modal dialog in Google Sheets.
 */
function openCompanySetupDialog() {
  var ui = SpreadsheetApp.getUi();
  var html = HtmlService.createHtmlOutputFromFile('CompanySetup')
    .setWidth(840)
    .setHeight(700)
    .setTitle('🏢 Company Setup & Visual Identity');
  ui.showModalDialog(html, '🏢 Company Setup & Visual Identity');
}

/**
 * Client-facing call to retrieve current company configuration.
 * @returns {Object}
 */
function loadCompanySettings() {
  return CompanySetup.getSettings();
}

/**
 * Client-facing call to retrieve available country presets.
 * @returns {Object}
 */
function getCompanyCountryPresets() {
  return CompanySetup.getCountryPresets();
}

/**
 * Client-facing call to retrieve social links dictionary.
 * @returns {Array<Object>}
 */
function getCompanySocialLinks() {
  return CompanySetup.getSocialLinks();
}

/**
 * Returns formatted HTML string of clickable social icons for PDF footers.
 * @returns {string}
 */
function getPrintableSocialFooterHtml() {
  return CompanySetup.getPdfFooterSocialHtml();
}

/**
 * Client-facing call to validate and save company configuration.
 * @param {Object} form
 * @returns {Object}
 */
function saveCompanySettings(form) {
  return CompanySetup.saveSettings(form);
}

/**
 * Client-facing call to upload photo or asset to Google Drive CDN.
 * @param {string} base64Data
 * @param {string} filename
 * @param {string} mimeType
 * @returns {Object}
 */
function uploadBrandPhoto(base64Data, filename, mimeType) {
  return CompanySetup.uploadAsset(base64Data, filename, mimeType);
}

/**
 * Formats date/time using the configured business timezone and date format.
 * @param {Date|string|number} [date]
 * @returns {string}
 */
function formatAppDateTime(date) {
  return CompanySetup.formatDateTime(date);
}

/**
 * Checks setup status and shows a toast if incomplete.
 * Call from onOpen() in template spreadsheets.
 */
function checkCompanySetupPrompt() {
  if (!CompanySetup.isComplete()) {
    try {
      SpreadsheetApp.getActiveSpreadsheet().toast(
        '👉 Go to "⚙️ App Admin" → "🏢 Company Setup" to configure your business branding & tax details.',
        'Setup Required',
        12
      );
    } catch (e) {}
  }
}

/**
 * Adds the App Admin menu with the Company Setup item.
 * @param {Ui} [ui] Optional Spreadsheet UI instance.
 */
function addCompanySetupMenu(ui) {
  var targetUi = ui || SpreadsheetApp.getUi();
  targetUi.createMenu('⚙️ App Admin')
    .addItem('🏢 Company Setup & Visual Identity', 'openCompanySetupDialog')
    .addToUi();
}
