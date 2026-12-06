/**
 * Real Estate Lead & Site-Visit Tracker (Day 9 Sharable Template)
 * Buyer pipeline, property inventory, site-visit scheduling, and token (earnest money)
 * bookings that lock a unit, with broker commission in integer paise.
 *
 * Buyer details are personal data. WHO CAN USE IT — checked on the server for every call:
 * - someone running the script as themselves: the owner (in-sheet panel or web app), or an editor
 *   of the spreadsheet in the in-sheet panel;
 * - on a web app that runs as the owner, only Google accounts listed in the Script Property
 *   CRM_STAFF (comma-separated emails). Everyone else, including anonymous visitors, is refused.
 * Data functions end with "_" (not callable with google.script.run); the page uses api().
 *
 * Nothing is sent to buyers (no SMS, no email): the app records visits and tokens. Dates are in the
 * script time zone. Ids come from counters under the script lock.
 * Script Properties: CRM_STAFF (optional), SPREADSHEET_ID, CRM_SEQ_LEAD / CRM_SEQ_VIS / CRM_SEQ_TOK.
 */

var SHEETS = {
  Properties: ['id', 'title', 'type', 'pricePaise', 'carpetAreaSqFt', 'towerUnit', 'status', 'createdAt'],
  Leads: ['id', 'name', 'phone', 'email', 'budgetPaise', 'preferredType', 'stage', 'assignedAgent', 'createdAt'],
  SiteVisits: ['id', 'leadId', 'propertyId', 'scheduledDate', 'timeSlot', 'agentName', 'status', 'feedback', 'createdAt'],
  Tokens: ['id', 'leadId', 'propertyId', 'tokenAmountPaise', 'paymentMode', 'tokenDate', 'brokerCommissionPaise', 'createdAt']
};
var PAYMENT_MODES = ['Bank Transfer', 'UPI', 'Cheque', 'Card', 'Cash'];
var MAX_COMMISSION_PERCENT = 10;

function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('🏢 Property Tracker')
    .addItem('Open Property CRM', 'openAppPanel')
    .addItem('Operations Manual', 'openUserGuideModal')
    .addSeparator()
    .addItem('1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addToUi();
}

function doGet(e) {
  var page = e && e.parameter && e.parameter.page;
  if (page === 'setup' || page === 'manual') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Property CRM Operations Manual')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  // HtmlService ignores a viewport tag inside the file; without this, phones get a 980 px layout.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Real Estate Lead & Site-Visit Tracker')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    var raw = e && e.postData ? e.postData.contents : '';
    var data = raw ? JSON.parse(raw) : {};
    var res = api(String(data.action || ''), data.payload || {});
    return ContentService.createTextOutput(JSON.stringify(res))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(1000)
    .setHeight(700)
    .setTitle('Property CRM');
  SpreadsheetApp.getUi().showModalDialog(html, 'Property CRM');
}

function openUserGuideModal() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(900)
    .setHeight(650)
    .setTitle('Property CRM Operations Manual');
  SpreadsheetApp.getUi().showModalDialog(html, 'Property CRM Operations Manual');
}

/**
 * Universal RPC Dispatcher (the page's only server entry point). Every action needs staff access.
 */
function api(action, payload) {
  payload = payload || {};
  if (!isStaff_()) {
    return { status: 'error', code: 'FORBIDDEN', message: 'This CRM is for the sales team. Ask the owner to add your Google account to CRM_STAFF, or open it from the spreadsheet menu.' };
  }
  try {
    switch (action) {
      case 'property.properties':
        return { status: 'success', data: getPropertiesList_(payload.status) };
      case 'property.leads':
        return { status: 'success', data: getLeadsList_(payload.stage) };
      case 'property.saveLead':
        return saveLead_(payload);
      case 'property.scheduleVisit':
        return scheduleVisit_(payload);
      case 'property.recordToken':
        return recordTokenDeposit_(payload);
      case 'property.kpis':
        return { status: 'success', data: getPropertyKpis_() };
      default:
        return { status: 'error', message: 'Unknown action: ' + action };
    }
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

/** Running as yourself (owner, or a sheet editor in the panel), or listed in CRM_STAFF. */
function isStaff_() {
  var active = '', effective = '';
  try { active = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { active = ''; }
  try { effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { effective = ''; }
  if (!active) return false;
  if (active === effective) return true;
  var staff = String(PropertiesService.getScriptProperties().getProperty('CRM_STAFF') || '').toLowerCase().split(',').map(function (s) { return s.trim(); });
  return staff.indexOf(active) !== -1;
}

/**
 * 1-Click Master Auto-Setup (sample buyers and units are fictional; delete them before real use).
 */
function autoSetupAllAtOnce() {
  if (!isStaff_()) return { status: 'error', code: 'FORBIDDEN', message: 'Run the setup from the spreadsheet menu.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = Session.getScriptTimeZone();
  var nowIso = new Date().toISOString();
  var samples = {
    Properties: [
      ['PROP-01', 'Skyline Residency 3BHK', '3BHK', 1200000000, 1450, 'Tower A - 1204', 'Available', nowIso],
      ['PROP-02', 'Grand Emerald 2BHK', '2BHK', 750000000, 980, 'Tower B - 0802', 'Available', nowIso],
      ['PROP-03', 'Palm Meadows Luxury Villa', 'Villa', 2800000000, 3200, 'Villa 14', 'Tokened', nowIso]
    ],
    Leads: [
      ['LEAD-0001', 'Vikram Malhotra (sample)', '+919100000011', 'vikram@example.com', 1300000000, '3BHK', 'Site Visit Scheduled', 'Rohit Sharma', nowIso],
      ['LEAD-0002', 'Ananya Roy (sample)', '+919100000012', 'ananya@example.com', 800000000, '2BHK', 'New Inquiry', 'Rohit Sharma', nowIso]
    ],
    SiteVisits: [
      ['VIS-0001', 'LEAD-0001', 'PROP-01', Utilities.formatDate(new Date(Date.now() + 86400000), tz, 'yyyy-MM-dd'), '11:30 AM', 'Rohit Sharma', 'Scheduled', 'Sample visit', nowIso]
    ],
    Tokens: [
      ['TOK-0001', 'LEAD-0001', 'PROP-03', 10000000, 'Bank Transfer', Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), 56000000, nowIso]
    ]
  };
  // Plain text (@) keeps ids, phone numbers and dates exactly as written.
  var textColumns = { Properties: ['id', 'towerUnit'], Leads: ['id', 'phone'], SiteVisits: ['id', 'leadId', 'propertyId', 'scheduledDate', 'timeSlot'], Tokens: ['id', 'leadId', 'propertyId', 'tokenDate'] };

  Object.keys(SHEETS).forEach(function (name) {
    var headers = SHEETS[name];
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#f1f5f9');
      textColumns[name].forEach(function (col) {
        sheet.getRange(2, headers.indexOf(col) + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
      });
      sheet.getRange(2, 1, samples[name].length, headers.length).setValues(samples[name]);
    }
  });

  // Counters continue after the highest id already in each sheet.
  var props = PropertiesService.getScriptProperties();
  [['Leads', 'LEAD'], ['SiteVisits', 'VIS'], ['Tokens', 'TOK']].forEach(function (pair) {
    var highest = readRows_(pair[0]).reduce(function (max, r) {
      var m = /-(\d+)$/.exec(String(r.id || ''));
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, parseInt(props.getProperty('CRM_SEQ_' + pair[1]), 10) || 0);
    props.setProperty('CRM_SEQ_' + pair[1], String(highest));
  });
  props.setProperty('SPREADSHEET_ID', ss.getId());

  return { status: 'success', message: 'Property Tracker database initialized successfully.' };
}

/**
 * Properties inventory, optionally by status.
 */
function getPropertiesList_(filterStatus) {
  var f = String(filterStatus || '').toLowerCase();
  return readRows_('Properties').filter(function (r) { return !f || String(r.status).toLowerCase() === f; }).map(function (r) {
    return { id: String(r.id), title: String(r.title), type: String(r.type), pricePaise: Number(r.pricePaise) || 0, carpetAreaSqFt: Number(r.carpetAreaSqFt) || 0, towerUnit: String(r.towerUnit), status: String(r.status) };
  });
}

/**
 * Buyer leads, optionally by stage.
 */
function getLeadsList_(stageFilter) {
  var f = String(stageFilter || '').toLowerCase();
  return readRows_('Leads').filter(function (r) { return !f || String(r.stage).toLowerCase() === f; }).map(function (r) {
    return { id: String(r.id), name: String(r.name), phone: String(r.phone), email: String(r.email), budgetPaise: Number(r.budgetPaise) || 0, preferredType: String(r.preferredType), stage: String(r.stage), assignedAgent: String(r.assignedAgent) };
  });
}

/**
 * Saves a new lead, or updates one that exists (an unknown id is refused, never created).
 */
function saveLead_(payload) {
  var p = payload || {};
  var name = clip_(p.name, 120);
  var phone = clip_(p.phone, 30);
  if (!name || !phone) return { status: 'error', message: 'Lead name and phone number are required.' };
  var email = clip_(p.email, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { status: 'error', message: 'Enter a valid email address, or leave it empty.' };
  var budget = p.budgetPaise === undefined || p.budgetPaise === null || String(p.budgetPaise).trim() === '' ? 0 : Number(p.budgetPaise);
  if (!(budget >= 0) || Math.floor(budget) !== budget) return { status: 'error', message: 'Budget must be a whole number of paise (0 or more).' };
  var stage = p.stage ? String(p.stage) : 'New Inquiry';
  if (!PropertyService.isValidStage(stage)) return { status: 'error', message: 'Unknown stage. Use one of: ' + PropertyService.VALID_STAGES.join(', ') + '.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Leads');
    if (!sheet) return { status: 'error', message: 'Run the 1-Click Master Auto-Setup first.' };
    var id = clip_(p.id, 40);
    var rowIndex = -1;
    if (id) {
      var rows = readRows_('Leads');
      for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === id) { rowIndex = i + 2; break; }
      if (rowIndex === -1) return { status: 'error', message: 'No lead with id ' + id + '. Leave the id empty to add a new lead.' };
    } else {
      id = PropertyService.formatId('LEAD', nextSequence_('CRM_SEQ_LEAD'));
    }
    var row = [id, sanitize_(name), sanitize_(phone), sanitize_(email), budget, sanitize_(clip_(p.preferredType, 40) || '2BHK'), stage, sanitize_(clip_(p.assignedAgent, 120)), new Date().toISOString()];
    if (rowIndex === -1) sheet.appendRow(row);
    else sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
    return { status: 'success', message: 'Lead saved.', leadId: id };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Records a site visit for an existing lead and unit, and moves a new lead to "Site Visit Scheduled".
 * Nothing is sent to the buyer.
 */
function scheduleVisit_(payload) {
  var p = payload || {};
  if (!p.leadId || !p.propertyId || !p.scheduledDate) return { status: 'error', message: 'Lead, property, and date are required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.scheduledDate))) return { status: 'error', message: 'Use a date like 2026-11-20.' };
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (String(p.scheduledDate) < today) return { status: 'error', message: 'The visit date is in the past.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var lead = findRow_('Leads', p.leadId);
    var unit = findRow_('Properties', p.propertyId);
    if (!lead) return { status: 'error', message: 'Lead not found.' };
    if (!unit) return { status: 'error', message: 'Property unit not found.' };
    var visitId = PropertyService.formatId('VIS', nextSequence_('CRM_SEQ_VIS'));
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SiteVisits').appendRow([
      visitId, String(lead.row.id), String(unit.row.id), String(p.scheduledDate), sanitize_(clip_(p.timeSlot, 20) || '11:30 AM'),
      sanitize_(clip_(p.agentName, 120) || String(lead.row.assignedAgent)), 'Scheduled', sanitize_(clip_(p.notes, 1000)), new Date().toISOString()
    ]);
    var order = PropertyService.VALID_STAGES;
    if (order.indexOf(String(lead.row.stage)) < order.indexOf('Site Visit Scheduled') && String(lead.row.stage) !== 'Lost') {
      setCell_('Leads', lead.rowIndex, 'stage', 'Site Visit Scheduled');
    }
    return { status: 'success', message: 'Site visit recorded (nothing is sent to the buyer).', visitId: visitId };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Token booking under the script lock: the unit must still be Available; the token row is written
 * first, then the unit is locked (Tokened) and the lead moves to "Token Received".
 */
function recordTokenDeposit_(payload) {
  var p = payload || {};
  if (!p.leadId || !p.propertyId || !p.tokenAmountPaise) return { status: 'error', message: 'Lead, property, and token amount are required.' };
  var amount = Number(p.tokenAmountPaise);
  if (!(amount > 0) || Math.floor(amount) !== amount) return { status: 'error', message: 'The token amount must be a whole number of paise above 0.' };
  var rate = p.commissionRate === undefined || p.commissionRate === null || String(p.commissionRate).trim() === '' ? 2.0 : Number(p.commissionRate);
  if (!(rate >= 0 && rate <= MAX_COMMISSION_PERCENT)) return { status: 'error', message: 'Commission rate must be between 0 and ' + MAX_COMMISSION_PERCENT + ' %.' };
  var mode = PAYMENT_MODES.indexOf(p.paymentMode) !== -1 ? p.paymentMode : 'Bank Transfer';

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var lead = findRow_('Leads', p.leadId);
    var unit = findRow_('Properties', p.propertyId);
    if (!lead) return { status: 'error', message: 'Lead not found.' };
    if (!unit) return { status: 'error', message: 'Property unit not found: ' + p.propertyId };
    if (String(unit.row.status).toLowerCase() !== 'available') return { status: 'error', message: 'Property unit is no longer available (already Tokened or Sold).' };
    var price = Number(unit.row.pricePaise) || 0;
    if (amount > price) return { status: 'error', message: 'The token is larger than the unit price.' };

    var commissionPaise = PropertyService.calculateCommission(price, rate);
    var tokenId = PropertyService.formatId('TOK', nextSequence_('CRM_SEQ_TOK'));
    var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tokens').appendRow([
      tokenId, String(lead.row.id), String(unit.row.id), amount, mode, today, commissionPaise, new Date().toISOString()
    ]);
    setCell_('Properties', unit.rowIndex, 'status', 'Tokened');
    setCell_('Leads', lead.rowIndex, 'stage', 'Token Received');
    return {
      status: 'success',
      message: 'Token recorded. Unit ' + unit.row.towerUnit + ' is now Tokened.',
      tokenId: tokenId,
      commissionPaise: commissionPaise,
      remainingPaise: PropertyService.calculateRemainingBalance(price, amount)
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Overview counts.
 */
function getPropertyKpis_() {
  return { totalUnits: readRows_('Properties').length, totalLeads: readRows_('Leads').length, totalVisits: readRows_('SiteVisits').length };
}

// ------------------------------------------------------------- helpers

function readRows_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var headers = SHEETS[name];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues().map(function (r) {
    var o = {};
    headers.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  }).filter(function (o) { return String(o.id || '') !== ''; });
}

function findRow_(name, id) {
  var rows = readRows_(name);
  for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(id)) return { row: rows[i], rowIndex: i + 2 };
  return null;
}

function setCell_(name, rowIndex, column, value) {
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name).getRange(rowIndex, SHEETS[name].indexOf(column) + 1).setValue(value);
}

/** Next number of a counter in Script Properties; call only while holding the script lock. */
function nextSequence_(key) {
  var props = PropertiesService.getScriptProperties();
  var next = (parseInt(props.getProperty(key), 10) || 0) + 1;
  props.setProperty(key, String(next));
  return next;
}

function clip_(v, max) {
  return String(v === null || v === undefined ? '' : v).trim().slice(0, max);
}

/** Text is stored as text: a leading = + - @ would make Sheets run a formula. */
function sanitize_(val) {
  var s = String(val === null || val === undefined ? '' : val);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
