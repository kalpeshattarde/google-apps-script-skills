/**
 * Config.gs — application settings and environment access.
 *
 * Rules:
 *  - Non-secret settings live in APP below.
 *  - Secrets (API keys, tokens, webhook keys) live in Script Properties
 *    (Project Settings → Script properties) and are read with getSecret_().
 *  - The time zone comes from appsscript.json ("timeZone"), read through
 *    Session.getScriptTimeZone(). Do not hard-code a zone anywhere else.
 */
const APP = Object.freeze({
  NAME: 'My Apps Script App',

  // Company branding defaults (Branding.gs). Admins change them in Settings, which
  // stores Script Properties that win over these; tools/create-app.mjs writes yours here.
  BRAND: Object.freeze({
    COMPANY_NAME: '',          // legal / trading name on invoices and emails ('' = NAME)
    COLOR: '#0f766e',          // primary colour, #rrggbb; the UI derives readable shades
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

  // '' = use the spreadsheet this script is bound to.
  // Set an ID for standalone projects and standalone web apps. openById needs
  // the https://www.googleapis.com/auth/spreadsheets scope in appsscript.json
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
 * Returns the app spreadsheet. Bound scripts use the container; standalone
 * scripts and web apps must set APP.SPREADSHEET_ID (getActiveSpreadsheet()
 * returns null when there is no container).
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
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
    typeof ImagesModule !== 'undefined' ? ImagesModule : null
  ].filter(Boolean);
}
