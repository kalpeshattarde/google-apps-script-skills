/**
 * Day 01 — Invoice Tracker & Freelancer Billing Studio (Code.gs)
 *
 * Sharable Google Apps Script template for freelance billing, tax invoicing (GST/LUT/TDS),
 * client directories, and payment tracking.
 */

var APP_NAME = 'Invoice Studio & Freelancer Toolkit';
var APP_VERSION = '1.0.0';

/**
 * Serves HTTP GET requests.
 */
function doGet(e) {
  recordWebAppUrl_();
  var action = (e && e.parameter && e.parameter.action) || '';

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

  if (action === 'guide') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle(APP_NAME + ' — Setup Guide & Tax Manual')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Universal RPC endpoint for POST calls.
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

    if (action === 'saveInvoice') {
      return ContentService.createTextOutput(JSON.stringify(saveInvoice(payload)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'listInvoices') {
      return ContentService.createTextOutput(JSON.stringify({ success: true, data: listInvoices() }))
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
 * onOpen trigger: registers the Sheet menu.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🚀 ' + APP_NAME)
      .addItem('Open Invoice Studio (panel)', 'openStudioPanel')
      .addItem('Open Invoice Studio (new tab)', 'openStudioTab')
      .addSeparator()
      .addItem('⚡ 1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
      .addItem('📖 Invoicing & Tax Guide', 'openGuideModal')
      .addItem('🔍 Check System Health', 'menuCheckHealth')
      .addToUi();
  } catch (err) {
    Logger.log('onOpen: ' + err.message);
  }
}

function openStudioPanel() {
  launchInSheetModal_('Index', APP_NAME);
}

function openStudioTab() {
  var url = getRecordedWebAppUrl_();
  launchInNewTab_(url, 'Opening ' + APP_NAME + '...');
}

function openGuideModal() {
  launchInSheetModal_('usersetup', APP_NAME + ' — User Guide');
}

/**
 * Invoicing and client directory schema definition.
 */
function getAppSchema_() {
  return {
    Invoices: {
      headers: [
        'Invoice #', 'Date', 'Due Date', 'Client Name', 'Client Email',
        'Currency', 'Subtotal', 'Tax (GST)', 'TDS Deducted', 'Total Amount', 'Status', 'Notes'
      ],
      widths: [130, 100, 100, 180, 180, 80, 110, 110, 110, 120, 100, 240],
      headerBg: '#0f172a',
      defaults: [
        ['INV-2026-001', '2026-10-25', '2026-11-05', 'Acme Global Corp', 'billing@acme.example.com', 'USD', 2500, 0, 0, 2500, 'Sent', 'Export under LUT without GST'],
        ['INV-2026-002', '2026-10-26', '2026-11-10', 'Zenith Retailers India', 'accounts@zenith.example.com', 'INR', 75000, 13500, 7500, 81000, 'Paid', '18% GST (CGST+SGST) less 10% TDS 194J']
      ]
    },
    Clients: {
      headers: ['Client Name', 'Contact Person', 'Email', 'Phone', 'Billing Address', 'Tax ID / GSTIN', 'Currency'],
      widths: [180, 150, 180, 130, 250, 160, 90],
      headerBg: '#1e293b',
      defaults: [
        ['Acme Global Corp', 'John Miller', 'billing@acme.example.com', '+1-555-0199', '100 Market St, San Francisco, CA', 'US-EIN-9928172', 'USD'],
        ['Zenith Retailers India', 'Priya Sharma', 'accounts@zenith.example.com', '+91-98765-43210', 'Bandra Kurla Complex, Mumbai', '27AABCZ1234F1Z8', 'INR']
      ]
    },
    Settings: {
      headers: ['Key', 'Value', 'Description'],
      widths: [180, 260, 320],
      headerBg: '#334155',
      defaults: [
        ['COMPANY_NAME', 'Freelance Billing Studio', 'Your legal business name'],
        ['DEFAULT_CURRENCY', 'INR', 'Default billing currency'],
        ['GSTIN', '', 'Your Goods and Services Tax Identification Number'],
        ['UPI_ID', '', 'UPI ID for QR code scan-and-pay']
      ]
    },
    ActivityLog: {
      headers: ['Timestamp', 'Actor', 'Action', 'Invoice #', 'Details'],
      widths: [180, 160, 130, 130, 300],
      headerBg: '#475569'
    }
  };
}

/**
 * ⚡ 1-Click Master Auto-Setup
 */
function autoSetupAllAtOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Must run from a container-bound spreadsheet.');

  var cfg = bootConfig_();
  var report = provisionAppSheets_(ss, getAppSchema_());

  logAudit_(ss, 'AUTO_SETUP', 'SYSTEM', 'Setup completed. Created: ' + report.created.join(', '));

  var msg = '✔ Invoice Studio Auto-Setup Completed!\n\n' +
    '• Target Sheet: ' + ss.getName() + '\n' +
    '• Provisioned Sheets: ' + (report.created.length ? report.created.join(', ') : 'All sheets active') + '\n\n' +
    'You can now start generating invoices immediately!';

  SpreadsheetApp.getUi().alert('Setup Succeeded', msg, SpreadsheetApp.getUi().ButtonSet.OK);
  return { success: true, sheetId: ss.getId(), report: report };
}

function menuCheckHealth() {
  var res = verifySetup();
  var ui = SpreadsheetApp.getUi();
  if (res.healthy) {
    ui.alert('System Healthy', '✔ Invoicing sheets, columns, and properties are properly configured.', ui.ButtonSet.OK);
  } else {
    ui.alert('Configuration Warnings', '✘ Detected issues:\n• ' + res.issues.join('\n• ') + '\n\nPlease run ⚡ 1-Click Master Auto-Setup.', ui.ButtonSet.OK);
  }
}

function verifySetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return { healthy: false, issues: ['Script is not container-bound to a Sheet.'] };

  var issues = [];
  var schemas = getAppSchema_();
  var sheetNames = ss.getSheets().map(function (s) { return s.getName(); });

  Object.keys(schemas).forEach(function (name) {
    if (sheetNames.indexOf(name) === -1) issues.push('Missing tab: ' + name);
  });

  return { healthy: issues.length === 0, issues: issues };
}

/**
 * Loads initial data for client UI boot.
 */
function getInitialState() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var invoices = listInvoices();
  var clients = listClients();
  var nextNo = generateNextInvoiceNumber_();

  return {
    appName: APP_NAME,
    version: APP_VERSION,
    sheetUrl: ss ? ss.getUrl() : '',
    invoices: invoices,
    clients: clients,
    nextInvoiceNo: nextNo,
    stats: calculateInvoiceStats_(invoices)
  };
}

/**
 * Lists invoices.
 */
function listInvoices() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return [];
  var sheet = ss.getSheetByName('Invoices');
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  return values.map(function (r) {
    return {
      invoiceNo: String(r[0] || ''),
      date: formatDate_(r[1]),
      dueDate: formatDate_(r[2]),
      clientName: String(r[3] || ''),
      clientEmail: String(r[4] || ''),
      currency: String(r[5] || 'USD'),
      subtotal: Number(r[6]) || 0,
      tax: Number(r[7]) || 0,
      tds: Number(r[8]) || 0,
      total: Number(r[9]) || 0,
      status: String(r[10] || 'Draft'),
      notes: String(r[11] || '')
    };
  });
}

/**
 * Lists registered clients.
 */
function listClients() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return [];
  var sheet = ss.getSheetByName('Clients');
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
  return values.map(function (r) {
    return {
      name: String(r[0] || ''),
      contactPerson: String(r[1] || ''),
      email: String(r[2] || ''),
      phone: String(r[3] || ''),
      address: String(r[4] || ''),
      taxId: String(r[5] || ''),
      currency: String(r[6] || 'USD')
    };
  });
}

/**
 * Saves a new invoice with concurrency protection.
 */
function saveInvoice(data) {
  if (!data || typeof data !== 'object') {
    return { success: false, error: 'Invalid invoice payload.' };
  }

  var clientName = String(data.clientName || '').trim();
  if (!clientName) return { success: false, error: 'Client name is required.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return { success: false, error: 'Spreadsheet not bound.' };

    var sheet = ss.getSheetByName('Invoices');
    if (!sheet) {
      provisionAppSheets_(ss, getAppSchema_());
      sheet = ss.getSheetByName('Invoices');
    }

    var invoiceNo = data.invoiceNo ? String(data.invoiceNo).trim() : generateNextInvoiceNumber_();
    var issueDate = data.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var dueDate = data.dueDate || issueDate;
    var currency = String(data.currency || 'USD').trim().toUpperCase();
    var subtotal = Number(data.subtotal) || 0;
    var taxRate = Number(data.taxRate) || 0;
    var tax = subtotal * (taxRate / 100);
    var tdsRate = Number(data.tdsRate) || 0;
    var tds = subtotal * (tdsRate / 100);
    var total = subtotal + tax - tds;

    var newRow = [
      invoiceNo,
      issueDate,
      dueDate,
      clientName,
      String(data.clientEmail || '').trim(),
      currency,
      subtotal,
      tax,
      tds,
      total,
      String(data.status || 'Draft').trim(),
      String(data.notes || '').trim()
    ];

    sheet.appendRow(newRow);
    logAudit_(ss, 'SAVE_INVOICE', invoiceNo, 'Saved invoice for ' + clientName + ' (' + currency + ' ' + total + ')');

    return {
      success: true,
      invoice: {
        invoiceNo: invoiceNo,
        date: issueDate,
        dueDate: dueDate,
        clientName: clientName,
        clientEmail: newRow[4],
        currency: currency,
        subtotal: subtotal,
        tax: tax,
        tds: tds,
        total: total,
        status: newRow[10],
        notes: newRow[11]
      }
    };
  } catch (err) {
    return { success: false, error: 'Invoice write failed: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Calculates next sequential invoice number: INV-YYYY-XXXX.
 */
function generateNextInvoiceNumber_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var year = new Date().getFullYear();
  var prefix = 'INV-' + year + '-';

  if (!ss) return prefix + '001';
  var sheet = ss.getSheetByName('Invoices');
  if (!sheet) return prefix + '001';

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return prefix + '001';

  var count = lastRow - 1;
  var numStr = String(count + 1);
  while (numStr.length < 3) numStr = '0' + numStr;

  return prefix + numStr;
}

function calculateInvoiceStats_(invoices) {
  var totalCount = invoices.length;
  var draft = 0, sent = 0, paid = 0, totalBilled = 0;

  invoices.forEach(function (inv) {
    var s = (inv.status || '').toLowerCase();
    if (s === 'draft') draft++;
    else if (s === 'sent') sent++;
    else if (s === 'paid') paid++;
    totalBilled += Number(inv.total) || 0;
  });

  return { totalCount: totalCount, draft: draft, sent: sent, paid: paid, totalBilled: totalBilled };
}

function formatDate_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val || '');
}

function logAudit_(ss, action, invoiceNo, details) {
  try {
    var sheet = ss.getSheetByName('ActivityLog');
    if (!sheet) return;
    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    var actor = '';
    try { actor = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail(); } catch (e) {}
    sheet.appendRow([timestamp, actor || 'Anonymous', action, invoiceNo, details]);
  } catch (err) {}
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
      'Deploy the Web App first via Extensions → Apps Script → Deploy → New deployment.',
      SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  var script = '<script>window.open(' + JSON.stringify(target) + ', "_blank");google.script.host.close();</script>';
  var html = HtmlService.createHtmlOutput(script).setWidth(260).setHeight(80);
  SpreadsheetApp.getUi().showModalDialog(html, title || 'Opening...');
}

