/**
 * Config.gs — application settings and environment access.
 *
 * Rules:
 *  - Non-secret settings live in APP below.
 *  - Secrets (API keys, tokens, webhook keys) live in Script Properties
 *    (Project Settings → Script properties) and are read with getSecret_().
 *  - The time zone comes from appsscript.json ("timeZone"), read through
 *    Session.getScriptTimeZone(). Do not hard-code a zone anywhere else.
 *
 * Script Properties the app fills in itself (pinAppIds_; not secrets — they show in
 * Project Settings → Script properties and may be edited there):
 *  - SPREADSHEET_ID  the data spreadsheet. Pinned from the spreadsheet the script is bound to;
 *                    set it by hand for a standalone script. Lets add-on, Chat and API runs
 *                    (no container) open the same file.
 *  - APP_SCRIPT_ID   the project that pinned the ids (ScriptApp.getScriptId()). A copy of the
 *                    project has another id, so ids it inherited are ignored and replaced
 *                    instead of opening the original owner's files.
 *  - WEB_APP_URL     the public /exec URL for links that leave the page (emails, messages, the
 *                    "Open app" dialog). Pinned from page requests through /exec; never /dev,
 *                    which only editors can open. A URL set by hand that is not an Apps Script
 *                    /exec URL (a site that embeds the app) is kept.
 *  - ALLOW_EMBED     optional ('true'/'false'). Overrides APP.ALLOW_EMBED so a web app can
 *                    allow iframe embedding (e.g. Google Sites) without editing WebApp.gs.
 */
const APP = Object.freeze({
  NAME: 'My Apps Script App',

  // Company branding defaults (Branding.gs). Admins change them in Settings, which
  // stores Script Properties that win over these; tools/create-app.mjs writes yours here.
  BRAND: Object.freeze({
    COMPANY_NAME: '',          // legal / trading name on invoices and emails ('' = NAME)
    COLOR: '#0f766e',          // primary colour, #rrggbb; the UI derives readable shades
    THEME_PRESET: 'normal-corporate', // UI aesthetic tier ('normal-corporate', 'modern-saas', 'aurora-executive'...)
    LOGO_URL: '',              // https:// image URL, or upload a logo in Settings
    LOCALE: 'en-IN',           // number and date formats (BCP 47 tag)
    CURRENCY: 'INR',           // ISO 4217 code for money shown in the app
    SUPPORT_EMAIL: ''
  }),

  // How people sign in: 'google' (their Google account — the default), 'password'
  // (app accounts with a login ID and password, modules/Accounts.gs) or 'both'.
  // The Script Property AUTH_MODE overrides this.
  AUTH_MODE: 'google',

  // The page the web app opens without ?page= (a PAGES or KIT_PAGES name). 'Index' is the
  // single-page App.html; a generated app sets its main screen here, e.g. 'Dashboard'.
  HOME_PAGE: 'Index',

  // Allow framing inside external pages such as Google Sites (Insert > Embed / Full page embed).
  // Keep false unless embedding is required: ALLOWALL removes X-Frame-Options so any site may
  // iframe /exec (add clickjacking / confirmation protections). Script Property ALLOW_EMBED wins.
  ALLOW_EMBED: false,

  // '' = the Script Property SPREADSHEET_ID, which a bound script fills in itself (pinAppIds_).
  // An id written here wins, but it is copied with the code: a copy of this project in
  // another account would still open THIS file — prefer the Script Property.
  // openById needs the https://www.googleapis.com/auth/spreadsheets scope in appsscript.json
  // (spreadsheets.currentonly only covers the bound spreadsheet).
  SPREADSHEET_ID: '',

  // Phone normalization defaults (see normalizePhone_ in Utils.gs).
  DEFAULT_COUNTRY_CODE: '91',
  NATIONAL_NUMBER_LENGTH: 10,

  // System sheets (created on demand).
  LOG_SHEET: '_Logs',
  LOG_MAX_ROWS: 5000,
  JOBS_SHEET: '_Jobs',
  INBOX_SHEET: '_Inbox',
  USERS_SHEET: '_Users',
  ASSETS_SHEET: '_Assets', // uploaded logo (Branding.gs)

  // Roles, lowest to highest. Users not listed in _Users get DEFAULT_ROLE.
  // 'customer' = external portal users who only see rows they own (schema access.ownRows).
  ROLES: ['none', 'customer', 'viewer', 'editor', 'admin'],
  DEFAULT_ROLE: 'none',

  // Emails that are always admins (bootstrap before _Users has rows).
  BOOTSTRAP_ADMINS: [],

  // Record console.log output to the _Logs sheet as well (Log.gs).
  LOG_TO_SHEET: true,
  LOG_USER_EMAIL: false // privacy default: do not store who did what unless you need an audit trail
});

/**
 * Reads a required secret from Script Properties.
 * @param {string} key
 * @return {string}
 */
function getSecret_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    throw new AppError('CONFIG', 'Missing Script Property "' + key + '". Add it in Project Settings → Script properties.');
  }
  return value;
}

/**
 * Reads an optional setting from Script Properties with a fallback.
 * @param {string} key
 * @param {string=} fallback
 * @return {string}
 */
function getSetting_(key, fallback) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  return value === null || value === '' ? (fallback === undefined ? '' : fallback) : value;
}

/**
 * How people sign in: 'google', 'password' or 'both' (Script Property AUTH_MODE, else
 * APP.AUTH_MODE). Password sign-in needs modules/Accounts.gs; without it the mode is 'google'.
 * @return {string}
 */
function authMode_() {
  const mode = String(getSetting_('AUTH_MODE', APP.AUTH_MODE || 'google')).trim().toLowerCase();
  if (mode !== 'password' && mode !== 'both') return 'google';
  return typeof AccountsModule !== 'undefined' ? mode : 'google';
}

let SPREADSHEET_CACHE_ = null;

/**
 * Returns the app spreadsheet: APP.SPREADSHEET_ID, else the pinned Script Property
 * SPREADSHEET_ID, else the spreadsheet the script is bound to (getActiveSpreadsheet()
 * is null when there is no container). The same file whoever runs the code.
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getSpreadsheet_() {
  if (SPREADSHEET_CACHE_) return SPREADSHEET_CACHE_;
  const ids = APP.SPREADSHEET_ID ? null : appIds_();
  const id = APP.SPREADSHEET_ID || (ids && ids.spreadsheetId);
  const container = activeSpreadsheet_();
  // Auto-pin: if running in a bound container without SPREADSHEET_ID pinned yet,
  // pin it now so later headless runs (triggers, webhooks) find it.
  if (container && !APP.SPREADSHEET_ID && ids && !ids.copied && !ids.spreadsheetId) {
    pinAppIds_();
  }
  // The bound file itself is used as is: spreadsheets.currentonly does not cover openById.
  const ss = !id || (container && container.getId() === id) ? container : openAppSpreadsheet_(id, APP.SPREADSHEET_ID ? 'APP.SPREADSHEET_ID' : 'SPREADSHEET_ID');
  if (!ss) {
    throw new AppError('CONFIG', ids && ids.copied
      ? 'This project is a copy of another one: the spreadsheet in its Script Properties belongs to the original. Open the web app once from a copy bound to its own spreadsheet, or set the Script Property SPREADSHEET_ID and delete APP_SCRIPT_ID.'
      : 'No spreadsheet available. Bind the script to a spreadsheet or set the Script Property SPREADSHEET_ID.');
  }
  SPREADSHEET_CACHE_ = ss;
  return ss;
}

/**
 * The app spreadsheet's id as configured — APP.SPREADSHEET_ID or this project's pinned
 * SPREADSHEET_ID — or ''. Runs whose active spreadsheet may be someone else's file (add-ons in
 * the user's document) check this before reading anything: an id a copy inherited does not count.
 * @return {string}
 */
function appSpreadsheetId_() {
  return APP.SPREADSHEET_ID || appIds_().spreadsheetId;
}

/** getActiveSpreadsheet(), or null where the context refuses it. */
function activeSpreadsheet_() {
  try { return SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { return null; }
}

/**
 * openById with a fix-it message. Google refuses it ("You do not have permission to access the
 * requested document") when the account the code runs as (the owner for "Execute as me", each
 * visitor for "user accessing", a trigger's creator) cannot open the file — e.g. an id that a
 * copied project brought from another account. The raw reason goes to the execution log only:
 * the app log is that spreadsheet.
 */
function openAppSpreadsheet_(id, from) {
  try {
    return SpreadsheetApp.openById(id);
  } catch (err) {
    console.warn('openAppSpreadsheet_: ' + from + ' ' + String(id).slice(0, 6) + '…: ' + String((err && err.message) || err).slice(0, 200));
    throw new AppError('CONFIG', 'The app cannot open its spreadsheet (' + from + '). Share that file with the account the app runs as, or set ' + from + ' to a spreadsheet it can open.');
  }
}

/**
 * The ids this copy of the app runs on (Script Properties, see the header). Script Properties
 * are shared by every user of the script and never between scripts (Properties guide), so a
 * page, a trigger and an add-on run all see the same values, whichever Google account the
 * browser used. Values pinned by another project (APP_SCRIPT_ID differs) are left out.
 * @return {{scriptId:string, spreadsheetId:string, webAppUrl:string, copied:boolean}}
 */
function appIds_() {
  const props = PropertiesService.getScriptProperties().getProperties();
  let scriptId = '';
  try { scriptId = ScriptApp.getScriptId(); } catch (e) { /* a context without ScriptApp: cannot tell a copy */ }
  const storedScriptId = props.APP_SCRIPT_ID || props.SCRIPT_ID || '';
  const copied = !!scriptId && !!storedScriptId && storedScriptId !== scriptId;
  return {
    scriptId: scriptId,
    spreadsheetId: copied ? '' : (props.SPREADSHEET_ID || ''),
    webAppUrl: copied ? '' : (props.WEB_APP_URL || ''),
    copied: copied
  };
}

/**
 * Pins the ids in Script Properties when they are missing, stale or inherited from another
 * project, writing only what changed. Call it only where the active spreadsheet is this
 * script's own container — web app page requests and setupDatabase: an add-on run may see
 * the user's own file as active. Never throws: a page must open even if this fails.
 * @return {{written:Object, removed:Array<string>, copied:boolean}}
 */
function pinAppIds_() {
  const result = { written: {}, removed: [], copied: false };
  try {
    const props = PropertiesService.getScriptProperties();
    const stored = props.getProperties();
    let scriptId = '';
    try { scriptId = ScriptApp.getScriptId(); } catch (e) { /* context without ScriptApp */ }
    const storedScriptId = stored.APP_SCRIPT_ID || stored.SCRIPT_ID || '';
    const copied = result.copied = !!scriptId && !!storedScriptId && storedScriptId !== scriptId;
    const next = result.written;
    if (copied || !stored.SPREADSHEET_ID) {
      const container = activeSpreadsheet_();
      if (container) next.SPREADSHEET_ID = container.getId();
      else if (copied && stored.SPREADSHEET_ID) result.removed.push('SPREADSHEET_ID'); // the original's file: never open it from a copy
    }
    const url = execUrl_(typeof webAppUrl_ === 'function' ? webAppUrl_() : '');
    if (url && (copied || !stored.WEB_APP_URL || (stored.WEB_APP_URL !== url && execUrl_(stored.WEB_APP_URL)))) next.WEB_APP_URL = url;
    else if (!url && copied && stored.WEB_APP_URL) result.removed.push('WEB_APP_URL');
    if (scriptId && (copied || !stored.APP_SCRIPT_ID)) next.APP_SCRIPT_ID = scriptId;
    if (scriptId && (copied || !stored.SCRIPT_ID)) next.SCRIPT_ID = scriptId;
    if (Object.keys(next).length) props.setProperties(next);
    result.removed.forEach(key => props.deleteProperty(key));
    if (copied) console.warn('pinAppIds_: this project is a copy of ' + String(storedScriptId).slice(0, 8) + '…; its inherited ids were replaced or removed');
    if (next.SPREADSHEET_ID || result.removed.length) SPREADSHEET_CACHE_ = null;
  } catch (err) {
    console.warn('pinAppIds_: ' + String((err && err.message) || err).slice(0, 200));
  }
  return result;
}

/**
 * Strips account indices (/macros/u/1/s/ → /macros/s/ and ?authuser=N) from Apps Script URLs.
 * Multi-account sessions fail when an account index is hardcoded.
 * @param {string} url
 * @return {string}
 */
function cleanAppUrl_(url) {
  return String(url || '')
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/')
    .replace(/([?&])authuser=\d+(&|$)/, (_, p1, p2) => (p2 ? p1 : ''))
    .replace(/[?&]$/, '');
}

/**
 * The URL when it is a deployment's /exec URL ('' otherwise: /dev, null, other sites). An
 * account index in the path (/macros/u/1/s/…) is removed: such links failed in a community
 * report (issue 167692852), and the account is the browser's choice, not the app's.
 */
function execUrl_(url) {
  const u = cleanAppUrl_(url);
  return /^https?:\/\/[^/?#]+\/(a\/macros\/[^/?#]+|macros)\/s\/[\w-]+\/exec$/.test(u) ? u : '';
}

/**
 * Auto-fetches and synchronizes the active Spreadsheet ID, Script ID, and Web App URL
 * into Script Properties (and verifies connectivity).
 * Safe to run from the custom menu (appName() → Sync app IDs & properties) or Apps Script editor toolbar.
 * @return {{spreadsheetId:string, scriptId:string, webAppUrl:string, copied:boolean, written:Object, removed:Array<string>}}
 */
function syncAppIds() {
  const pinned = pinAppIds_();
  const ids = appIds_();
  let ssId = ids.spreadsheetId;
  try {
    const ss = getSpreadsheet_();
    if (ss) ssId = ss.getId();
  } catch (e) {}
  const report = [
    'System IDs & Properties Synchronized:',
    '• Spreadsheet ID: ' + (ssId || '(none)'),
    '• Script ID: ' + (ids.scriptId || '(none)'),
    '• Web App URL: ' + (ids.webAppUrl || '(not pinned yet — open /exec once)')
  ];
  if (pinned.copied) report.push('• Notice: detected copy — inherited IDs replaced or removed.');
  if (Object.keys(pinned.written).length) {
    report.push('• Pinned properties: ' + Object.keys(pinned.written).join(', '));
  }
  console.log('syncAppIds: ' + report.join('\n'));
  try {
    const ui = SpreadsheetApp.getUi();
    if (ui) ui.alert('System Configuration Synchronized', report.join('\n'), ui.ButtonSet.OK);
  } catch (e) {
    // Non-UI contexts (triggers, headless, web app) ignore UI alert
  }
  return {
    spreadsheetId: ssId,
    scriptId: ids.scriptId,
    webAppUrl: ids.webAppUrl,
    copied: pinned.copied,
    written: pinned.written,
    removed: pinned.removed
  };
}

/**
 * 1-click master auto-setup (inspired by v3 production pattern):
 * 1. Synchronizes & pins Spreadsheet ID and Script ID in Script Properties
 * 2. Initializes and updates database sheets and columns (setupDatabase)
 * 3. Installs clean, deduplicated triggers (if Triggers.gs is present)
 * @return {Array<string>} Report lines
 */
function autoSetupAllAtOnce() {
  const report = [];
  report.push('Starting master auto-setup...');
  const sync = syncAppIds();
  report.push('Spreadsheet ID: ' + sync.spreadsheetId);
  report.push('Script ID: ' + sync.scriptId);
  if (typeof setupDatabase === 'function') {
    const dbReport = setupDatabase();
    if (Array.isArray(dbReport)) report.push.apply(report, dbReport);
  }
  if (typeof Triggers !== 'undefined' && typeof Triggers.installAll === 'function') {
    try {
      const installed = Triggers.installAll();
      report.push('Installed ' + installed.length + ' triggers.');
    } catch (err) {
      report.push('Triggers notice: ' + ((err && err.message) || err));
    }
  }
  console.log('autoSetupAllAtOnce:\n' + report.join('\n'));
  return report;
}

/** @return {string} the project time zone from appsscript.json */
function tz_() {
  return Session.getScriptTimeZone();
}

/**
 * Feature modules from templates/modules/ that this project includes. Each
 * module file defines one object: { name, routes?, jobs?, triggers? }.
 * Api.gs (routes), Jobs.gs (job types) and Triggers.gs (trigger specs) read
 * this list at call time, so a module file can load in any order — or be
 * left out. Add a line here when you write a module of your own; for a few
 * project-specific routes, APP_ROUTES (AppRoutes.gs) is simpler.
 * @return {Array<{name:string, routes:Object=, jobs:Object=, triggers:Array=}>}
 */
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
    typeof HelpdeskModule !== 'undefined' ? HelpdeskModule : null,
    typeof HrModule !== 'undefined' ? HrModule : null,
    typeof EventsModule !== 'undefined' ? EventsModule : null,
    typeof ImagesModule !== 'undefined' ? ImagesModule : null,
    typeof WaPanelModule !== 'undefined' ? WaPanelModule : null
  ].filter(Boolean);
}
