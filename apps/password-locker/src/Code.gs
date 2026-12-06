/**
 * Password Locker
 * Code.gs — Web App Entrypoint, Sheet Menu, RPC Dispatcher & Automated Bootstrap
 *
 * System Architecture:
 *  - A company password vault for any organisation. The company name, contact details, logo and colour
 *    come from the Company profile page (SettingsService), never from code.
 *  - Deployment: Execute as Me (USER_DEPLOYING), Access: ANYONE (Mixed Google/Gmail Accounts)
 *  - Dispatch Gateway: Single apiDispatch RPC router; every route except sign-in requires a valid session
 *  - Zero Secret Leakage: Strict segregation of metadata from encrypted envelopes
 *
 * Every top-level function without a trailing underscore can be invoked by google.script.run, so each
 * one is either harmless (doGet, include), idempotent (autoSetup), rate-limited (runScheduledBackup),
 * or only works inside the spreadsheet UI (menu* handlers call SpreadsheetApp.getUi() first).
 */

var APP_NAME = 'Password Locker';
var WEB_APP_URL_PROP = 'PASSLOCKER_WEB_APP_URL';
var SETUP_DONE_PROP = 'PASSLOCKER_SETUP_AT';
var DEFAULT_BRAND_COLOR = '#0a6fa8';

function doGet() {
  ensureSetup_();
  return renderPage_();
}

/**
 * The app page, as the web app serves it and as the in-sheet panel shows it. "Continue with Google" is
 * offered only when Google shares who the visitor is: an anonymous web app (the deployment that works
 * in any browser, whatever Google accounts are signed in) and most personal accounts get no email.
 */
function renderPage_() {
  var brand = publicBranding_();
  var template = HtmlService.createTemplateFromFile('Index');
  template.brandJson = jsonForScript_(brand);
  template.pageTitle = pageTitle_(brand);
  var out = template.evaluate()
    .setTitle(pageTitle_(brand))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  // The favicon must be an image URL; an uploaded logo is a data URI, so only a logo URL is used here.
  if (/^https:\/\/[^\s"'<>]+\.(png|ico|gif|jpe?g)(\?[^\s"'<>]*)?$/i.test(String(brand.logo || ''))) {
    try { out.setFaviconUrl(brand.logo); } catch (e) {}
  }
  return out;
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// --- Branding helpers ---

/**
 * Branding for pages, menus and dialogs. A database problem must never stop the sign-in page loading.
 */
function publicBranding_() {
  try {
    return SettingsService.getPublicBranding();
  } catch (e) {
    return {
      appName: APP_NAME,
      tagline: 'Company password vault',
      organizationName: '',
      displayName: APP_NAME,
      brandColor: DEFAULT_BRAND_COLOR,
      logo: '',
      monogramText: 'PL',
      emailDomain: '',
      supportEmail: '',
      supportPhone: '',
      website: ''
    };
  }
}

function pageTitle_(brand) {
  return brand.organizationName ? brand.appName + ' · ' + brand.organizationName : brand.appName;
}

/**
 * JSON that is safe to print inside an inline <script>: it cannot close the element or open an HTML
 * comment, and it never contains the slash-slash or slash-star sequences that HtmlService's comment
 * stripping can mistake for a comment.
 */
function jsonForScript_(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\//g, '\\/')
    .replace(/\*/g, '\\u002a')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeColor_(color) {
  return /^#[0-9a-f]{6}$/i.test(String(color || '')) ? color : DEFAULT_BRAND_COLOR;
}

// Text inside a spreadsheet formula string literal: quotes are doubled.
function formulaText_(text) {
  return String(text || '').replace(/"/g, '""');
}

/**
 * The deployed web app URL. Set the Script Property PASSLOCKER_WEB_APP_URL if this ever shows the wrong
 * deployment (for example the /dev test URL).
 */
function webAppUrl_() {
  var fromProp = PropertiesService.getScriptProperties().getProperty(WEB_APP_URL_PROP);
  if (fromProp) return cleanAppUrl_(fromProp);
  try {
    return cleanAppUrl_(ScriptApp.getService().getUrl() || '');
  } catch (e) {
    return '';
  }
}

// Shared links never carry a browser account index (/u/1/, authuser=1): that index means a different
// account in every browser and is what makes Google answer "Sorry, unable to open the file".
function cleanAppUrl_(url) {
  return String(url || '')
    .replace(/\/u\/\d+\//, '/')
    .replace(/([?&])authuser=[^&#]*&?/, '$1')
    .replace(/[?&](#|$)/, '$1');
}

/**
 * A Google Sheets or Drive link that opens with the owner's account, which is the one with access,
 * even in a browser signed in to several accounts.
 */
function ownerAccountUrl_(url) {
  var email = scriptOwnerEmail_();
  if (!url || !email) return url || '';
  return cleanAppUrl_(url) + (String(url).indexOf('?') === -1 ? '?' : '&') + 'authuser=' + encodeURIComponent(email);
}

// The Google account of the person using the page, when Google shares it ('' otherwise).
function activeUserEmail_() {
  try {
    return Session.getActiveUser().getEmail() || '';
  } catch (e) {
    return '';
  }
}

/**
 * The first web-app visit after the owner authorises the script runs setup once, so a new deployment
 * needs no trip to the script editor. The web app executes as the owner, so the first super admin is
 * always the owner, whoever opens the page. A failure here must not stop the page from loading.
 */
function ensureSetup_() {
  try {
    if (PropertiesService.getScriptProperties().getProperty(SETUP_DONE_PROP)) return;
    autoSetup();
  } catch (e) {
    if (typeof console !== 'undefined') console.error('First-visit setup failed: ' + (e && e.message ? e.message : e));
  }
}

// The account the script runs as: the owner for "Execute as me". Never a visitor's input.
function scriptOwnerEmail_() {
  try {
    return Session.getEffectiveUser().getEmail() || '';
  } catch (e) {
    return '';
  }
}

// --- Google Sheets Menu (runs only inside the bound spreadsheet) ---

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🔒 ' + APP_NAME)
      .addItem('🚀 Open the web app', 'menuOpenWebApp')
      .addSeparator()
      .addItem('🔑 Set a person\'s password', 'menuSetPassword')
      .addItem('👤 Add a super admin', 'menuAddSuperAdmin')
      .addItem('💾 Run database backup now', 'menuRunBackup')
      .addSeparator()
      .addItem('⚡ Run setup (create missing tables)', 'menuRunSetup')
      .addItem('📊 Check database health', 'menuCheckHealth')
      .addItem('📌 Rebuild Launchpad tab', 'menuRebuildLaunchpad')
      .addToUi();
  } catch (err) {
    // getUi() is unavailable outside the spreadsheet editor
  }
}

function menuOpenWebApp() {
  var ui = SpreadsheetApp.getUi();
  var brand = publicBranding_();
  var url = webAppUrl_();
  var body = url
    ? '<p style="color:#475569;font-size:13px;margin:0 0 18px 0;">' + escapeHtml_(brand.tagline || 'Company password vault') + '</p>' +
      '<a href="' + escapeHtml_(url) + '" target="_blank" style="display:inline-block;padding:11px 22px;background:' + safeColor_(brand.brandColor) +
      ';color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">Open ' + escapeHtml_(brand.appName) + '</a>' +
      '<p style="margin-top:14px;font-size:11px;color:#64748b;">Opens in a new tab.</p>'
    : '<p style="color:#475569;font-size:13px;margin:0;">The web app is not deployed yet. In the Apps Script editor use ' +
      'Deploy &rarr; New deployment &rarr; Web app, then try again.</p>';
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,Helvetica,sans-serif;text-align:center;padding:20px;color:#0f172a;">' + body + '</div>'
  ).setWidth(380).setHeight(170);
  ui.showModalDialog(html, pageTitle_(brand));
}

/**
 * The app inside the spreadsheet: works whichever Google accounts the browser is signed in to, because
 * the spreadsheet already knows who you are and no web-app link is involved.
 */
function menuOpenPanel() {
  var ui = SpreadsheetApp.getUi();
  ensureSetup_();
  var page = renderPage_();
  ui.showModalDialog(page.setWidth(1200).setHeight(820), page.getTitle() || APP_NAME);
}

function menuSetPassword() {
  var ui = SpreadsheetApp.getUi();
  var emailResponse = ui.prompt('Set a person\'s password', 'Email address of the person (as listed in _Users):', ui.ButtonSet.OK_CANCEL);
  if (emailResponse.getSelectedButton() !== ui.Button.OK) return;

  var targetEmail = emailResponse.getResponseText().trim().toLowerCase();
  if (!targetEmail) return;

  var users = Database.query('_Users', function(u) {
    return String(u.email || '').trim().toLowerCase() === targetEmail;
  });
  if (users.length === 0) {
    ui.alert('Person not found', 'No one in the _Users sheet has the email ' + targetEmail + '.', ui.ButtonSet.OK);
    return;
  }

  var pwResponse = ui.prompt('New password for ' + users[0].fullName, 'At least 8 characters. The person can change it later from their Profile page.', ui.ButtonSet.OK_CANCEL);
  if (pwResponse.getSelectedButton() !== ui.Button.OK) return;

  var newPassword = pwResponse.getResponseText();
  if (!newPassword || newPassword.length < 8) {
    ui.alert('Password too short', 'Passwords must be at least 8 characters long. Nothing was changed.', ui.ButtonSet.OK);
    return;
  }

  Database.update('_Users', 'userId', users[0].userId, {
    passwordHash: CryptoService.hashPassword(newPassword),
    updatedAt: new Date().toISOString()
  });
  AuthService.revokeAllUserSessions(users[0].userId);

  var actor = '';
  try { actor = Session.getActiveUser().getEmail(); } catch (e) {}
  AuditService.log({
    userId: 'SHEET_OWNER',
    userEmail: actor || 'spreadsheet-menu',
    action: 'USER_UPDATED',
    entityType: 'USER',
    entityId: users[0].userId,
    entityTitle: users[0].fullName,
    status: 'SUCCESS',
    detailsDigest: 'Sign-in secret set from the spreadsheet menu; existing sessions signed out.'
  });

  var note = users[0].status === AuthService.STATUSES.ACTIVE ? '' : '\n\nNote: this account is ' + users[0].status + '. Reinstate it in the app before they can sign in.';
  ui.alert('Password updated', 'The new password for ' + targetEmail + ' works immediately.' + note, ui.ButtonSet.OK);
}

/**
 * Lockout recovery and extra administrators: only the spreadsheet owner can open this menu.
 */
function menuAddSuperAdmin() {
  var ui = SpreadsheetApp.getUi();
  var emailResponse = ui.prompt('Add a super admin', 'Email address of the person. If they are already on the roster they become a super admin and their account is set to active.', ui.ButtonSet.OK_CANCEL);
  if (emailResponse.getSelectedButton() !== ui.Button.OK) return;
  var email = emailResponse.getResponseText().trim().toLowerCase();
  if (!email) return;

  var nameResponse = ui.prompt('Full name', 'Used only if ' + email + ' is not on the roster yet. Leave blank to use the name in the email address.', ui.ButtonSet.OK_CANCEL);
  if (nameResponse.getSelectedButton() !== ui.Button.OK) return;

  var actor = '';
  try { actor = Session.getActiveUser().getEmail(); } catch (e) {}
  try {
    var res = AuthService.addSuperAdminFromSheet_(email, nameResponse.getResponseText(), actor);
    ui.alert('Super admin ready', res.fullName + ' (' + res.email + ') is now a super admin.' +
      (res.hasPassword ? '' : '\n\nThey have no password yet. They can use "Continue with Google", or you can set one with "Set a person\'s password".'),
      ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('Could not add the super admin', fail_(err).message, ui.ButtonSet.OK);
  }
}

function menuRunBackup() {
  var ui = SpreadsheetApp.getUi();
  var result = BackupService.runNow({ userId: 'SHEET_OWNER', email: 'spreadsheet-menu', role: AuthService.ROLES.SUPER_ADMIN });
  ui.alert(result.status === 'SUCCESS' ? 'Backup complete' : 'Backup failed', result.message + (result.fileName ? '\n\nFile: ' + result.fileName : ''), ui.ButtonSet.OK);
}

function menuRunSetup() {
  var ui = SpreadsheetApp.getUi();
  var confirm = ui.alert('Run setup', 'This creates any missing database tables and settings, adds the default departments if there are none, ' +
    'and makes you the first super admin if nobody is enrolled yet. Existing data is never overwritten. Continue?', ui.ButtonSet.YES_NO);
  if (confirm !== ui.Button.YES) return;
  var summary = autoSetup();
  var owner = summary.firstAdmin || {};
  var passwordNote = offerOwnerPassword_(ui);
  ui.alert('Setup complete',
    'All ' + Object.keys(Database.SCHEMAS).length + ' tables and the Launchpad tab are ready.' +
    (owner.enrolled ? '\n\nYou (' + owner.email + ') are the first super admin.' : '') +
    (owner.enrolled === false && !owner.count ? '\n\n' + owner.reason : '') +
    passwordNote +
    '\n\nNext: open the web app (or "Open the app here") and fill in Company profile (name, logo and colour).',
    ui.ButtonSet.OK);
}

/**
 * The web app usually cannot tell who you are from Google (anonymous access, personal accounts), so the
 * first super admin needs a vault password. Offered once, during setup, while it is still empty.
 */
function offerOwnerPassword_(ui) {
  var email = scriptOwnerEmail_().toLowerCase();
  if (!email) return '';
  var owner = Database.query('_Users', function(u) { return String(u.email || '').trim().toLowerCase() === email; })[0];
  if (!owner || String(owner.passwordHash || '').trim()) return '';

  var res = ui.prompt('Choose your ' + publicBranding_().appName + ' password',
    'For ' + email + ', at least 8 characters. You sign in to the web app with it.\nCancel to skip: "Set a person\'s password" does the same later.',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return '\n\nNo password yet: use "Set a person\'s password" before signing in to the web app.';
  var password = res.getResponseText();
  if (!password || password.length < 8) return '\n\nThat password was shorter than 8 characters, so none was set. Use "Set a person\'s password".';

  Database.update('_Users', 'userId', owner.userId, { passwordHash: CryptoService.hashPassword(password), updatedAt: new Date().toISOString() });
  AuditService.log({
    userId: owner.userId,
    userEmail: email,
    action: 'USER_PASSWORD_CHANGED',
    entityType: 'USER',
    entityId: owner.userId,
    entityTitle: owner.fullName,
    status: 'SUCCESS',
    detailsDigest: 'First super admin chose a sign-in secret during setup (spreadsheet menu).'
  });
  return '\n\nYour password is set: sign in to the web app with ' + email + ' and that password.';
}

function menuCheckHealth() {
  var ui = SpreadsheetApp.getUi();
  var ss = Database.getSpreadsheet();
  var expected = Object.keys(Database.SCHEMAS);
  var missing = expected.filter(function(t) { return !ss.getSheetByName(t); });
  var backup = BackupService.getStatus();
  var last = backup.lastResult;
  var brand = publicBranding_();
  var msg =
    'Company: ' + (brand.organizationName || 'not set (open Company profile in the app)') +
    '\n\nTables: ' + (expected.length - missing.length) + ' of ' + expected.length + ' present' +
    (missing.length ? '\nMissing: ' + missing.join(', ') + '\nUse "Run setup" to create them.' : '') +
    '\n\nPeople: ' + Database.query('_Users').length +
    '\nCredentials: ' + Database.query('_Credentials').length +
    '\nDepartments: ' + Database.query('_Departments').length +
    '\n\nDaily backup: ' + (backup.enabled && backup.scheduleActive ? 'ON at ' + backup.hour + ':00 (' + backup.timeZone + ')' : 'OFF') +
    (last ? '\nLast backup: ' + last.status + ' at ' + last.startedAt : '');
  ui.alert(pageTitle_(brand) + ' database health', msg, ui.ButtonSet.OK);
}

function menuRebuildLaunchpad() {
  SpreadsheetApp.getUi();
  createLaunchpadTab_();
}

function createLaunchpadTab_() {
  var ss = Database.getSpreadsheet();
  if (!ss) return;

  var sheetName = '📌 Launchpad';
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName, 0);
  } else {
    ss.setActiveSheet(sheet);
    ss.moveActiveSheet(1);
  }

  sheet.clear();
  var brand = publicBranding_();
  var profile = {};
  try { profile = SettingsService.getBranding(); } catch (e) {}
  var color = safeColor_(brand.brandColor);
  var cell = Database.toCellText_;
  try { sheet.setTabColor(color); } catch (e) {}

  var url = webAppUrl_();
  sheet.getRange('B2').setValue(cell(pageTitle_(brand))).setFontSize(16).setFontWeight('bold').setFontColor('#0f172a');
  sheet.getRange('B3').setValue(cell(brand.tagline || 'Company password vault')).setFontSize(11).setFontColor('#64748b');

  var btnRange = sheet.getRange('B5:D5');
  btnRange.merge();
  if (url) {
    btnRange.setFormula('=HYPERLINK("' + formulaText_(url) + '", "' + formulaText_('OPEN ' + String(brand.appName).toUpperCase() + ' WEB APP') + '")');
  } else {
    btnRange.setValue('Deploy the web app first: Deploy → New deployment → Web app');
  }
  btnRange.setBackground(color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(13)
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.getRange('B6').setValue(cell('Web app URL: ' + (url || 'not deployed yet'))).setFontSize(9).setFontColor('#64748b');

  sheet.getRange('B8:D8').setValues([['Table', 'Purpose', 'Key columns']])
    .setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold').setFontSize(10);

  var tableInfo = [
    ['_Credentials', 'AES-256 encrypted credential vault', 'credId, title, departmentId, sensitivityTier, encryptedSecret'],
    ['_Departments', 'Departments and their status', 'deptId, name, code, isActive'],
    ['_Users', 'Approved staff roster and roles', 'userId, email, role, status, passwordHash'],
    ['_CredentialAcl', 'Department-wise and person-wise sharing grants', 'grantId, credId, granteeType, granteeId, accessLevel'],
    ['_AuditLogs', 'Append-only audit trail (secrets redacted)', 'timestamp, userEmail, action, status, detailsDigest'],
    ['_Config', 'Company profile, branding, settings and backup schedule', 'key, value'],
    ['_Assets', 'Uploaded company logo', 'key, mimeType, dataUri'],
    ['_Sessions', 'Active sign-in sessions (hashed tokens)', 'tokenHash, userId, expiresAt']
  ];
  sheet.getRange(9, 2, tableInfo.length, 3).setValues(tableInfo).setFontSize(9);

  var companyRow = 9 + tableInfo.length + 1;
  var company = [
    ['Company', profile.legalName || profile.organizationName || 'Not set: open Company profile in the web app'],
    ['Address', profile.address || ''],
    ['Tax ID', profile.taxId || ''],
    ['Support', [profile.supportEmail, profile.supportPhone].filter(Boolean).join(' · ')],
    ['Website', profile.website || '']
  ].filter(function(r, i) { return i === 0 || r[1]; }).map(function(r) { return [cell(r[0]), cell(r[1])]; });
  sheet.getRange(companyRow, 2, company.length, 2).setValues(company).setFontSize(9).setVerticalAlignment('top');
  sheet.getRange(companyRow, 2, company.length, 1).setFontWeight('bold').setFontColor('#475569');

  try {
    sheet.setColumnWidth(1, 30);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 320);
    sheet.setColumnWidth(4, 420);
  } catch (e) {}
}

/**
 * A script bound to its spreadsheet gets the menu from the simple onOpen trigger. A standalone deployment
 * (Deployment.gs names the spreadsheet) never sees that trigger fire, so it gets an installable open
 * trigger on the database spreadsheet instead, added once.
 */
function ensureSheetMenu_() {
  var spreadsheetId = Database.deploymentSpreadsheetId();
  if (!spreadsheetId) return 'BOUND_SCRIPT';
  var present = ScriptApp.getProjectTriggers().some(function(t) {
    return t.getHandlerFunction() === 'onOpen' && t.getTriggerSourceId() === spreadsheetId;
  });
  if (present) return 'TRIGGER_PRESENT';
  ScriptApp.newTrigger('onOpen').forSpreadsheet(spreadsheetId).onOpen().create();
  return 'TRIGGER_INSTALLED';
}

/**
 * Idempotent bootstrap: creates missing tables and settings, seeds the default departments when empty,
 * enrolls the script owner as the first super admin when nobody is enrolled, adds the spreadsheet menu
 * for a standalone deployment, and seeds synthetic demo credentials only in PROTOTYPE mode.
 * Safe to run repeatedly.
 */
function autoSetup() {
  var dbRes = Database.initDatabase();
  var deptRes = DepartmentService.seedDefaultDepartments();
  var settings = SettingsService.initSettings();
  var ownerRes = AuthService.bootstrapOwner(scriptOwnerEmail_());
  var demoRes = settings.environmentMode === 'PROTOTYPE'
    ? CredentialService.seedSyntheticCredentials()
    : { seeded: false, reason: 'PRODUCTION mode never seeds demo credentials' };

  var sheetMenu = 'SKIPPED';
  try {
    sheetMenu = ensureSheetMenu_();
  } catch (e) {
    sheetMenu = 'FAILED: ' + (e && e.message ? e.message : e);
  }

  var launchpad = 'SKIPPED';
  try {
    createLaunchpadTab_();
    launchpad = 'READY';
  } catch (e) {}

  var summary = {
    status: 'READY',
    organization: settings.organizationName || '(not set: open Company profile in the web app)',
    database: dbRes,
    departments: deptRes,
    firstAdmin: ownerRes,
    demoCredentials: demoRes,
    environmentMode: settings.environmentMode,
    sheetMenu: sheetMenu,
    launchpad: launchpad
  };

  if (typeof PropertiesService !== 'undefined') {
    PropertiesService.getScriptProperties().setProperty(SETUP_DONE_PROP, new Date().toISOString());
  }

  if (typeof Logger !== 'undefined') {
    Logger.log(JSON.stringify(summary, null, 2));
  }
  return summary;
}

/**
 * Daily backup trigger handler (installed from Profile -> Database backups).
 */
function runScheduledBackup() {
  var res = BackupService.runScheduled();
  try {
    var settings = SettingsService.getSettings();
    if (settings.autoCleanLogsEnabled) {
      BackupService.rotateLogs(null, settings.logRetentionDays);
    }
  } catch (eClean) {
    if (typeof console !== 'undefined') console.error('Daily log auto-clean error: ' + eClean);
  }
  return res;
}

// --- RPC Dispatcher ---

function ok_(data) {
  return { success: true, data: data };
}

function fail_(err) {
  var msg = err && err.message ? String(err.message) : 'An unexpected error occurred processing your request.';
  var match = msg.match(/^([A-Z][A-Z0-9_]+):\s*([\s\S]*)$/);
  return {
    success: false,
    error: match ? match[1] : 'API_ERROR',
    message: match ? match[2] : msg
  };
}

function buildBootstrap_(user) {
  var permissions = AuthService.permissionsFor(user);
  var apps = [];
  try {
    apps = OfficeAppService.listApps(user, {});
  } catch (eApps) {
    apps = [];
  }
  return {
    me: AuthService.getProfile(user),
    permissions: permissions,
    settings: SettingsService.getSettings(),
    branding: SettingsService.getBranding(),
    categories: CredentialService.CATEGORIES,
    appCategories: OfficeAppService.CATEGORIES,
    departments: DepartmentService.listDepartments(permissions.isSuperAdmin),
    credentials: CredentialService.listCredentials(user, {}),
    apps: apps,
    users: permissions.canViewPeople ? AuthService.listUsers(user) : null
  };
}

/**
 * Master Server-Side API Dispatcher
 * The client calls this single gateway via google.script.run.apiDispatch(action, payload, sessionToken).
 */
function apiDispatch(action, payload, sessionToken) {
  try {
    var p = payload || {};
    var R = AuthService.ROLES;

    // 1. Unauthenticated sign-in routes
    if (action === 'auth.login') {
      return ok_(AuthService.authenticateWithPassword(p.email, p.password, p.userAgent));
    }
    if (action === 'auth.googleSession') {
      return ok_(AuthService.authenticateWithGoogle(p.userAgent));
    }

    // 2. Authenticated routes (valid session + ACTIVE account re-checked on every call)
    var user = AuthService.validateSession(sessionToken);

    switch (action) {
      // Identity & Session
      case 'app.bootstrap':
        return ok_(buildBootstrap_(user));

      case 'auth.me':
        return ok_(AuthService.getProfile(user));

      case 'auth.logout':
        AuthService.revokeSession(sessionToken);
        AuditService.log({
          userId: user.userId,
          userEmail: user.email,
          action: 'AUTH_LOGOUT',
          status: 'SUCCESS',
          detailsDigest: 'User signed out'
        });
        return ok_({ signedOut: true });

      case 'auth.changePassword':
        return ok_(AuthService.changeOwnPassword(user, p.currentPassword, p.newPassword, sessionToken));

      case 'auth.updateProfile':
        return ok_(AuthService.updateOwnProfile(user, p));

      // Vault Credentials
      case 'vault.list':
        return ok_(CredentialService.listCredentials(user, p));

      case 'vault.get':
        return ok_(CredentialService.getCredentialMetadata(user, p.credId));

      case 'vault.viewSecret':
        return ok_(CredentialService.viewSecret(user, p.credId, p.reason));

      case 'vault.create':
        return ok_(CredentialService.createCredential(user, p));

      case 'vault.update':
        return ok_(CredentialService.updateCredential(user, p.credId, p));

      case 'vault.delete':
        return ok_(CredentialService.deleteCredential(user, p.credId));

      case 'vault.share':
        return ok_(CredentialService.grantCredentialAccess(user, p.credId, p.granteeType, p.granteeIds || p.granteeId, p.accessLevel));

      case 'vault.revokeShare':
        return ok_(CredentialService.revokeCredentialAccess(user, p.grantId));

      case 'vault.getUserGrants':
        return ok_(CredentialService.getUserGrants(user, p.userId));

      case 'vault.generatePassword':
        var len = Math.max(12, Math.min(64, Number(p.length) || 20));
        return ok_({ password: CryptoService.generateStrongPassword(len, p.options) });

      case 'vault.bulkImport':
        return ok_(CredentialService.bulkImportCredentials(user, p));

      case 'vault.purgeSynthetic':
        return ok_(CredentialService.purgeSyntheticCredentials(user));

      // Office Apps & Tools (Web Apps & Sheets)
      case 'apps.list':
        return ok_(OfficeAppService.listApps(user, p));

      case 'apps.get':
        return ok_(OfficeAppService.getApp(user, p.appId));

      case 'apps.launch':
        return ok_(OfficeAppService.openApp(user, p.appId));

      case 'apps.viewSecret':
        return ok_(OfficeAppService.viewAppSecret(user, p.appId, p.reason));

      case 'apps.create':
        return ok_(OfficeAppService.createApp(user, p));

      case 'apps.update':
        return ok_(OfficeAppService.updateApp(user, p.appId, p));

      case 'apps.delete':
        return ok_(OfficeAppService.deleteApp(user, p.appId));

      case 'apps.share':
        return ok_(OfficeAppService.grantAppAccess(user, p));

      case 'apps.revokeShare':
        return ok_(OfficeAppService.revokeAppAccess(user, p.grantId));

      case 'apps.getUserGrants':
        return ok_(OfficeAppService.getUserAppGrants(user, p.userId));

      case 'apps.seedSynthetic':
        return ok_(OfficeAppService.seedSyntheticApps(user, !!p.force));

      case 'apps.purgeSynthetic':
        return ok_(OfficeAppService.purgeSyntheticApps(user));

      // Departments
      case 'departments.list':
        return ok_(DepartmentService.listDepartments(!!p.includeInactive && user.role === R.SUPER_ADMIN));

      case 'departments.get':
        return ok_(DepartmentService.getDepartmentOverview(user, p.deptId));

      case 'departments.add':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(DepartmentService.addDepartment(user, p));

      case 'departments.update':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(DepartmentService.updateDepartment(user, p.deptId, p));

      case 'departments.deactivate':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(DepartmentService.deactivateDepartment(user, p.deptId, p.reassignToDeptId));

      // People
      case 'users.list':
        return ok_(AuthService.listUsers(user));

      case 'users.access':
        return ok_(CredentialService.getUserAccess(user, p.userId));

      case 'users.enroll':
        return ok_(AuthService.enrollUser(user, p));

      case 'users.update':
        return ok_(AuthService.updateUser(user, p.userId, p));

      case 'users.suspend':
        return ok_(AuthService.suspendUser(user, p.userId, p.reason));

      case 'users.reinstate':
        return ok_(AuthService.reinstateUser(user, p.userId));

      case 'users.delete':
        return ok_(AuthService.deleteUser(user, p.userId));

      case 'users.batchSetPasswords':
        return ok_(AuthService.batchSetPasswords(user, p));

      case 'users.assignStandardPasswords':
        return ok_(AuthService.assignStandardRosterPasswords(user));

      // Audit Logs
      case 'audit.query':
        AuthService.requireRole_(user, [R.SUPER_ADMIN, R.DEPT_ADMIN, R.AUDITOR]);
        return ok_(AuditService.queryLogs(p.filters, p.limit || 100));

      // Settings
      case 'settings.get':
        return ok_(SettingsService.getSettings());

      case 'settings.update':
        return ok_(SettingsService.updateSettings(user, p));

      // Company profile & branding (every write is super-admin only, checked in SettingsService)
      case 'branding.get':
        return ok_(SettingsService.getBranding());

      case 'branding.update':
        return ok_(SettingsService.updateBranding(user, p));

      case 'branding.uploadLogo':
        return ok_(SettingsService.uploadLogo(user, p));

      case 'branding.removeLogo':
        return ok_(SettingsService.removeLogo(user));

      // Connected Google Sheet
      case 'database.info':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        var info = Database.getSpreadsheetInfo();
        info.spreadsheetUrl = ownerAccountUrl_(info.spreadsheetUrl);
        return ok_(info);

      case 'database.init':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(autoSetup());

      // Daily Backups
      case 'backup.status':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(BackupService.getStatus());

      case 'backup.configure':
        return ok_(BackupService.configure(user, p));

      case 'backup.run':
        return ok_(BackupService.runNow(user));

      case 'backup.rotateLogs':
        return ok_(BackupService.rotateLogs(user, p.retentionDays));

      // Automated Verification Test Suite
      case 'test.run':
        AuthService.requireRole_(user, [R.SUPER_ADMIN]);
        return ok_(TestRunner.runAllTests());

      default:
        return { success: false, error: 'UNKNOWN_ACTION', message: 'Requested action ' + action + ' is not recognized.' };
    }
  } catch (err) {
    return fail_(err);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    doGet: doGet,
    include: include,
    autoSetup: autoSetup,
    apiDispatch: apiDispatch,
    runScheduledBackup: runScheduledBackup,
    jsonForScript_: jsonForScript_,
    publicBranding_: publicBranding_,
    pageTitle_: pageTitle_,
    cleanAppUrl_: cleanAppUrl_
  };
}
