/**
 * Boilerplate Business App Template — Server Backend (Code.gs)
 *
 * Self-bootstrapping, copy-safe Google Apps Script application.
 * Works seamlessly both as a container-bound in-sheet modal and as a standalone Web App.
 */

var APP_NAME = 'Business Operations Hub';
var APP_VERSION = '1.0.0';
var APP_TAGLINE = 'Modular Business Application Template';

/**
 * Serves the web interface for HTTP GET requests.
 * @param {Object} e - Event parameter containing query params.
 * @returns {HtmlOutput}
 */
function doGet(e) {
  recordWebAppUrl_();

  var action = (e && e.parameter && e.parameter.action) || '';

  // 1. Health check endpoint: returns JSON ping response
  if (action === 'ping') {
    var cfg = bootConfig_();
    return ContentService.createTextOutput(JSON.stringify({
      status: 'ok',
      app: APP_NAME,
      version: APP_VERSION,
      scriptId: cfg.scriptId,
      sheetId: cfg.sheetId,
      timestamp: new Date().toISOString()
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // 2. Open User Guide directly via ?action=guide
  if (action === 'guide') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle(APP_NAME + ' — User Guide & Setup Manual')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  // 3. Serve Primary Application UI
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Universal RPC endpoint for HTTP POST requests (fallback if google.script.run is blocked).
 */
function doPost(e) {
  try {
    var req = {};
    if (e && e.postData && e.postData.contents) {
      try { req = JSON.parse(e.postData.contents); } catch (ex) { req = e.parameter || {}; }
    } else {
      req = (e && e.parameter) || {};
    }

    var action = req.action || req.method || '';
    var payload = req.payload || req.args || {};

    if (action === 'getInitialState') {
      return ContentService.createTextOutput(JSON.stringify({ success: true, data: getInitialState() }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'createRecord') {
      return ContentService.createTextOutput(JSON.stringify(createRecord(payload)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'listRecords') {
      return ContentService.createTextOutput(JSON.stringify({ success: true, data: listRecords() }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unknown action: ' + action }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Spreadsheet onOpen trigger: constructs the custom application menu.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🚀 ' + APP_NAME)
      .addItem('Open App (panel)', 'openAppPanel')
      .addItem('Open App (new tab)', 'openAppTab')
      .addSeparator()
      .addItem('⚡ 1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
      .addItem('📖 User Guide & Operations Manual', 'openUserGuideModal')
      .addItem('🔍 Check System Health', 'menuCheckHealth')
      .addToUi();
  } catch (err) {
    Logger.log('onOpen: ' + err.message);
  }
}

/**
 * Opens application in an in-sheet modal dialog (zero session cookie clashes).
 */
function openAppPanel() {
  launchInSheetModal_('Index', APP_NAME);
}

/**
 * Opens application in a new browser tab using recorded canonical web app URL.
 */
function openAppTab() {
  var url = getRecordedWebAppUrl_();
  launchInNewTab_(url, 'Opening ' + APP_NAME + '...');
}

/**
 * Opens the interactive user guide inside a modal dialog.
 */
function openUserGuideModal() {
  launchInSheetModal_('usersetup', APP_NAME + ' — User Guide & Setup Manual');
}

/**
 * Schema definition for this business application.
 */
function getAppSchema_() {
  return {
    Records: {
      headers: ['Record ID', 'Created Date', 'Title', 'Category', 'Assigned To', 'Priority', 'Status', 'Notes'],
      widths: [130, 110, 200, 130, 160, 100, 110, 250],
      headerBg: '#0f172a',
      defaults: [
        ['REC-1001', '2026-10-25', 'Quarterly Financial Review', 'Finance', 'alex@example.com', 'High', 'Active', 'Review Q3 revenue targets'],
        ['REC-1002', '2026-10-26', 'Client Onboarding Workflow', 'Operations', 'sarah@example.com', 'Medium', 'Pending', 'Setup CRM access'],
        ['REC-1003', '2026-10-27', 'Vendor Contract Renewal', 'Legal', 'michael@example.com', 'Low', 'Completed', 'Approved by legal team']
      ]
    },
    Settings: {
      headers: ['Key', 'Value', 'Description'],
      widths: [160, 250, 320],
      headerBg: '#1e293b',
      defaults: [
        ['APP_NAME', APP_NAME, 'Application display title'],
        ['NOTIFICATIONS_ENABLED', 'TRUE', 'Send daily digest notifications'],
        ['DEFAULT_CURRENCY', 'USD', 'Primary currency code']
      ]
    },
    AuditLog: {
      headers: ['Timestamp', 'Actor', 'Action', 'Record ID', 'Details'],
      widths: [180, 180, 120, 130, 300],
      headerBg: '#334155'
    }
  };
}

/**
 * Master 1-Click Auto-Setup: provisions sheets, discovers IDs, and configures properties.
 */
function autoSetupAllAtOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Please run this command from inside a container-bound Google Sheet.');
  }

  // 1. Discover IDs and detect copy state
  var cfg = bootConfig_();

  // 2. Provision all schema tabs
  var report = provisionAppSheets_(ss, getAppSchema_());

  // 3. Log audit event
  logAudit_(ss, 'AUTO_SETUP', 'SYSTEM', 'Setup completed. Created: ' + report.created.join(', '));

  var msg = '✔ Master Auto-Setup Complete!\n\n' +
    '• Container Sheet: ' + ss.getName() + '\n' +
    '• Tabs Provisioned: ' + (report.created.length ? report.created.join(', ') : 'All tabs up to date') + '\n\n' +
    'Next: Deploy as Web App via Extensions → Apps Script → Deploy → New deployment.';

  SpreadsheetApp.getUi().alert('Setup Succeeded', msg, SpreadsheetApp.getUi().ButtonSet.OK);
  return { success: true, sheetId: ss.getId(), report: report };
}

/**
 * Health check verification.
 */
function menuCheckHealth() {
  var res = verifySetup();
  var ui = SpreadsheetApp.getUi();
  if (res.healthy) {
    ui.alert('System Healthy', '✔ All required tabs and configuration are correctly configured.', ui.ButtonSet.OK);
  } else {
    ui.alert('Health Warnings Detected', '✘ Issues:\n• ' + res.issues.join('\n• ') + '\n\nPlease run ⚡ 1-Click Master Auto-Setup.', ui.ButtonSet.OK);
  }
}

/**
 * Verifies system readiness and required sheets.
 */
function verifySetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return { healthy: false, issues: ['Script is not bound to a spreadsheet.'] };

  var issues = [];
  var schemas = getAppSchema_();
  var sheetNames = ss.getSheets().map(function (s) { return s.getName(); });

  Object.keys(schemas).forEach(function (name) {
    if (sheetNames.indexOf(name) === -1) {
      issues.push('Missing tab: ' + name);
    }
  });

  var props = PropertiesService.getScriptProperties().getProperties() || {};
  if (!props.SCRIPT_ID) issues.push('Script property SCRIPT_ID not set.');

  return { healthy: issues.length === 0, issues: issues };
}

/**
 * Returns initial application state for client UI boot.
 */
function getInitialState() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var records = listRecords();
  var userEmail = '';
  try { userEmail = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail(); } catch (e) {}

  return {
    appName: APP_NAME,
    version: APP_VERSION,
    tagline: APP_TAGLINE,
    userEmail: userEmail,
    sheetUrl: ss ? ss.getUrl() : '',
    records: records,
    stats: calculateStats_(records)
  };
}

/**
 * Lists records from the Records sheet.
 */
function listRecords() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return [];
  var sheet = ss.getSheetByName('Records');
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  return values.map(function (row) {
    return {
      id: String(row[0] || ''),
      createdDate: row[1] instanceof Date ? Utilities.formatDate(row[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(row[1] || ''),
      title: String(row[2] || ''),
      category: String(row[3] || ''),
      assignedTo: String(row[4] || ''),
      priority: String(row[5] || ''),
      status: String(row[6] || ''),
      notes: String(row[7] || '')
    };
  });
}

/**
 * Creates a new record with LockService concurrency protection.
 */
function createRecord(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, error: 'Invalid record payload.' };
  }

  var title = String(data.title || '').trim();
  if (!title) {
    return { success: false, error: 'Record title is required.' };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return { success: false, error: 'Spreadsheet not found.' };

    var sheet = ss.getSheetByName('Records');
    if (!sheet) {
      provisionAppSheets_(ss, getAppSchema_());
      sheet = ss.getSheetByName('Records');
    }

    // Generate unique record ID
    var lastRow = sheet.getLastRow();
    var nextNum = 1001 + (lastRow > 1 ? lastRow - 1 : 0);
    var id = 'REC-' + nextNum;
    var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

    var newRow = [
      id,
      today,
      title,
      String(data.category || 'General').trim(),
      String(data.assignedTo || '').trim(),
      String(data.priority || 'Medium').trim(),
      String(data.status || 'Active').trim(),
      String(data.notes || '').trim()
    ];

    sheet.appendRow(newRow);
    logAudit_(ss, 'CREATE_RECORD', id, 'Created record: ' + title);

    var created = {
      id: id,
      createdDate: today,
      title: title,
      category: newRow[3],
      assignedTo: newRow[4],
      priority: newRow[5],
      status: newRow[6],
      notes: newRow[7]
    };

    return { success: true, record: created };
  } catch (err) {
    return { success: false, error: 'Write failed: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Calculates statistical metrics from rows.
 */
function calculateStats_(records) {
  var total = records.length;
  var active = 0, pending = 0, completed = 0;

  records.forEach(function (r) {
    var s = (r.status || '').toLowerCase();
    if (s === 'active') active++;
    else if (s === 'pending') pending++;
    else if (s === 'completed') completed++;
  });

  return { total: total, active: active, pending: pending, completed: completed };
}

/**
 * Appends an audit log entry.
 */
function logAudit_(ss, action, recordId, details) {
  try {
    var sheet = ss.getSheetByName('AuditLog');
    if (!sheet) return;
    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    var user = '';
    try { user = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail(); } catch (e) {}
    sheet.appendRow([timestamp, user || 'Anonymous', action, recordId, details]);
  } catch (err) {
    Logger.log('logAudit_: ' + err.message);
  }
}

// ============================================================================
// Core Bootstrapper & Session Guard Inlines
// ============================================================================

var BOOT_CFG_ = null;

function bootConfig_() {
  if (BOOT_CFG_) return BOOT_CFG_;
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties() || {};
  var currentScriptId = ScriptApp.getScriptId();

  if (all.SCRIPT_ID && all.SCRIPT_ID !== currentScriptId) {
    props.deleteAllProperties();
    all = {};
  }

  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  var sheetId = ss ? ss.getId() : (all.SHEET_ID || '');

  var ownerEmail = '';
  try { ownerEmail = Session.getEffectiveUser().getEmail(); } catch (e) {}
  if (!ownerEmail) {
    try { ownerEmail = Session.getActiveUser().getEmail(); } catch (e) {}
  }

  if (currentScriptId) props.setProperty('SCRIPT_ID', currentScriptId);
  if (sheetId) {
    props.setProperty('SHEET_ID', sheetId);
    props.setProperty('SPREADSHEET_ID', sheetId);
  }
  if (ownerEmail && !all.OWNER_EMAIL) props.setProperty('OWNER_EMAIL', ownerEmail);

  BOOT_CFG_ = { scriptId: currentScriptId, sheetId: sheetId, ownerEmail: ownerEmail, props: props, all: all };
  return BOOT_CFG_;
}

function provisionAppSheets_(ss, schemas) {
  var report = { created: [], existing: [] };
  var existingSheets = {};
  ss.getSheets().forEach(function (sheet) { existingSheets[sheet.getName()] = sheet; });

  Object.keys(schemas).forEach(function (sheetName) {
    var def = schemas[sheetName];
    var sheet = existingSheets[sheetName];

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      report.created.push(sheetName);
    } else {
      report.existing.push(sheetName);
    }

    if (sheet.getLastRow() === 0 && def.headers && def.headers.length) {
      var headerRange = sheet.getRange(1, 1, 1, def.headers.length);
      headerRange.setValues([def.headers])
        .setFontWeight('bold')
        .setBackground(def.headerBg || '#0f172a')
        .setFontColor('#ffffff')
        .setHorizontalAlignment('center');
      sheet.setFrozenRows(1);

      if (def.widths && def.widths.length) {
        def.widths.forEach(function (w, idx) { if (w) sheet.setColumnWidth(idx + 1, w); });
      }

      if (def.defaults && def.defaults.length) {
        sheet.getRange(2, 1, def.defaults.length, def.defaults[0].length).setValues(def.defaults);
      }
    }
  });

  var defaultSheet1 = ss.getSheetByName('Sheet1');
  if (defaultSheet1 && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet1); } catch (e) {}
  }
  return report;
}

function sanitizeCanonicalUrl_(url) {
  if (!url || typeof url !== 'string') return '';
  return url.replace(/\/u\/\d+\//g, '/');
}

function recordWebAppUrl_() {
  try {
    var raw = ScriptApp.getService().getUrl();
    if (raw && raw.indexOf('/exec') !== -1) {
      var clean = sanitizeCanonicalUrl_(raw);
      PropertiesService.getScriptProperties().setProperty('WEB_APP_URL', clean);
    }
  } catch (err) {}
}

function getRecordedWebAppUrl_() {
  var stored = PropertiesService.getScriptProperties().getProperty('WEB_APP_URL') || '';
  if (stored) return sanitizeCanonicalUrl_(stored);
  try { return sanitizeCanonicalUrl_(ScriptApp.getService().getUrl() || ''); } catch (e) { return ''; }
}

function launchInSheetModal_(filename, title, width, height) {
  var html = HtmlService.createHtmlOutputFromFile(filename)
    .setWidth(width || 3000)
    .setHeight(height || 2000)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  SpreadsheetApp.getUi().showModalDialog(html, title || APP_NAME);
}

function launchInNewTab_(url, title) {
  var target = sanitizeCanonicalUrl_(url);
  if (!target) {
    SpreadsheetApp.getUi().alert('Web App Not Deployed',
      'Please deploy the Web App first via Extensions → Apps Script → Deploy → New deployment.',
      SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  var script = '<script>window.open(' + JSON.stringify(target) + ', "_blank");google.script.host.close();</script>';
  var html = HtmlService.createHtmlOutput(script).setWidth(260).setHeight(80);
  SpreadsheetApp.getUi().showModalDialog(html, title || 'Opening...');
}

