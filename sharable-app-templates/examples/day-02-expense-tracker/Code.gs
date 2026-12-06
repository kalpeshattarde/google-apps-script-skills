/**
 * AKcelerateHQ — Day 02 Expense Tracker · Google Apps Script backend (V8 runtime)
 *
 * Storage: one row per expense in the "Expenses" tab of your own Google Sheet,
 * plus "Categories", "Departments" and "Settings" tabs. Every write runs under
 * LockService so several people (or tabs) saving at once cannot corrupt rows.
 * Every function the web app calls returns { success, data, error }.
 *
 * The tax maths (r2_, taxSplit_, resolveInter_) mirrors ET in Index.html;
 * tests/test-backend.js checks that both give the same numbers.
 */

var APP_TITLE = 'AKcelerateHQ Expense Tracker';
var APP_VERSION = '1.0.3';
var TAB = { exp: 'Expenses', cats: 'Categories', depts: 'Departments', set: 'Settings' };
var EXP_HEAD = ['ID', 'Date', 'Month', 'Vendor', 'Category', 'Department', 'Amount', 'GST Rate %', 'Taxable Value', 'CGST', 'SGST', 'IGST',
  'Claim ITC', 'ITC Amount', 'Payment Mode', 'Paid By', 'Reimbursement', 'Bill To Client', 'Repeats Monthly', 'Vendor GSTIN', 'Tax Type',
  'Receipt URL', 'Notes', 'Category ID', 'Department ID', 'Created', 'Updated'];
var W = EXP_HEAD.length;
var C = {}; // column numbers (1-based) by header
EXP_HEAD.forEach(function (h, i) { C[h] = i + 1; });
var TEXT_COLS = ['ID', 'Month', 'Vendor', 'Category', 'Department', 'Claim ITC', 'Payment Mode', 'Paid By', 'Reimbursement', 'Bill To Client',
  'Repeats Monthly', 'Vendor GSTIN', 'Tax Type', 'Receipt URL', 'Notes', 'Category ID', 'Department ID', 'Created', 'Updated'];
var MONEY_COLS = ['Amount', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'ITC Amount'];
var PAY = ['UPI', 'Card', 'Bank transfer', 'Cash', 'Wallet', 'Other'];
var RB_TEXT = { na: 'Business paid', pending: 'To reimburse', done: 'Reimbursed' };
var SUP_TEXT = { auto: 'From GSTINs', intra: 'CGST+SGST', inter: 'IGST' };
var CURRENCIES = ['USD', 'EUR', 'GBP', 'AED'];
var STATE_CODES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23',
  '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38', '97', '99'];
var DEFAULT_CATS = [
  ['rent', 'Rent & coworking', '🏢', false], ['software', 'Software & SaaS', '💻', false], ['internet', 'Internet & phone', '📶', false],
  ['marketing', 'Marketing & ads', '📣', false], ['travel', 'Travel & transport', '🚕', false], ['meals', 'Meals & entertainment', '🍽️', true],
  ['supplies', 'Office supplies', '📎', false], ['hardware', 'Hardware & equipment', '🖥️', false], ['fees', 'Professional fees', '⚖️', false],
  ['utilities', 'Utilities', '💡', false], ['bank', 'Bank & payment fees', '🏦', false], ['learning', 'Learning & books', '📚', false], ['other', 'Other', '🧾', false]
].map(function (c) { return { id: c[0], name: c[1], icon: c[2], bud: 0, blk: c[3] }; });
var DEFAULT_DEPTS = [['general', 'General'], ['ops', 'Operations'], ['marketing', 'Marketing'], ['sales', 'Sales'], ['tech', 'Tech']]
  .map(function (d) { return { id: d[0], name: d[1], bud: 0 }; });
var RECEIPT_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
var LOCK_TIMEOUT_MS = 10000;

/* =========================================================================
   Web app + menu
   ========================================================================= */

function doGet() {
  cfgRememberWebApp_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('💸 Expense Tracker')
      .addItem('Open tracker (new tab)', 'openTrackerTab')
      .addItem('Open tracker (in this sheet)', 'openTrackerPanel')
      .addSeparator()
      .addItem('Email me last month’s summary now', 'menuSendSummary')
      .addItem('Email a summary on the 1st of every month', 'installMonthlySummary')
      .addItem('Stop the monthly email', 'removeMonthlySummary')
      .addSeparator()
      .addItem('⚡ 1-Click Master Setup', 'autoSetupAllAtOnce')
      .addItem('📖 User Guide & Manual', 'openUserGuide')
      .addItem('Run setup / repair tabs', 'menuSetup')
      .addItem('App links & account', 'showAppConfig')
      .addToUi();
  } catch (e) {
    Logger.log('onOpen: ' + e.message);
  }
}

function openTrackerPanel() {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('Index').setWidth(1400).setHeight(900), APP_TITLE);
}

/** New tab with the recorded web app link (shared dialog, stays open so its buttons can be clicked). */
function openTrackerTab() {
  cfgOpenWebApp_('Expense Tracker', 'Open tracker (in this sheet)', 'openTrackerPanel');
}

function menuSetup() {
  var res = setup();
  SpreadsheetApp.getUi().alert(res.success ? 'Expense Tracker tabs are ready.' : 'Setup failed: ' + res.error);
}

function autoSetupAllAtOnce() {
  return setup();
}

function openUserGuide() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(950)
    .setHeight(700)
    .setTitle('Expense Tracker & GST Operations Manual');
  SpreadsheetApp.getUi().showModalDialog(html, 'Expense Tracker & GST Operations Manual');
}

function menuSendSummary() {
  var res = sendMonthlySummary();
  SpreadsheetApp.getUi().alert(res.success ? 'Sent the ' + res.data.month + ' summary to ' + res.data.to + '.' : 'Could not send: ' + res.error);
}

/* =========================================================================
   API used by Index.html (all return { success, data, error })
   ========================================================================= */

/** Creates or repairs the tabs, headers and column formats. Safe to run any time. */
function setup() {
  return api_(function () { return ensureTabs_(spreadsheet_(true)); }, true);
}

/** Everything the app needs on start-up. Rows typed straight into the Sheet get an ID here. */
function loadAll() {
  return api_(function () {
    var ss = ready_(spreadsheet_());
    var settings = readSettings_(ss), cats = readCats_(ss), depts = readDepts_(ss), sh = ss.getSheetByName(TAB.exp);
    var tz = ss.getSpreadsheetTimeZone(), rows = dataRows_(sh), exps = [], skipped = [], fixes = [];
    rows.forEach(function (r, i) {
      var raw = rowToRaw_(r, tz, cats, depts);
      if (!raw.id && raw.date && raw.amt) { raw.id = newId_(); fixes.push({ row: i + 2, id: raw.id }); }
      var n = normExpense_(raw, cats, depts);
      if (n.ok) exps.push(n.exp); else if (r.join('') !== '') skipped.push(i + 2);
    });
    if (fixes.length) withLock_(function () {
      fixes.forEach(function (f) {
        sh.getRange(f.row, C.ID).setValue(f.id);
        sh.getRange(f.row, C.Created).setValue(stamp_());
      });
    });
    return {
      saved: settings.saved === 'yes', mode: settings.mode || 'india', cur: settings.cur || 'USD',
      profile: { biz: settings.biz || '', gstin: settings.gstin || '', by: settings.by || '' },
      cats: cats, depts: depts, exps: exps, skipped: skipped.length, skippedRows: skipped.slice(0, 20),
      sheetUrl: cfgSheetUrl_(ss), email: ownerEmail_(), tz: tz, version: APP_VERSION
    };
  }, false);
}

/** Adds or updates one expense (matched by ID). */
function saveExpense(raw) {
  return api_(function () {
    var ss = ready_(spreadsheet_()), ctx = context_(ss), n = normExpense_(raw, ctx.cats, ctx.depts);
    if (!n.ok) throw invalid_(n.errors.join(' '));
    var res = upsert_(ss.getSheetByName(TAB.exp), [n.exp], ctx);
    return { exp: n.exp, created: res.created === 1 };
  }, true);
}

/** Adds or updates many expenses in one go (imports, first sync). Invalid ones are reported, not saved. */
function saveExpenses(list) {
  return api_(function () {
    if (!Array.isArray(list)) throw invalid_('Expected a list of expenses.');
    if (list.length > 2000) throw invalid_('Send at most 2,000 expenses per call.');
    var ss = ready_(spreadsheet_()), ctx = context_(ss), good = [], rejected = [], seen = {};
    list.forEach(function (raw) {
      var n = normExpense_(raw, ctx.cats, ctx.depts);
      if (!n.ok) rejected.push({ id: raw && raw.id, error: n.errors.join(' ') });
      else if (!seen[n.exp.id]) { seen[n.exp.id] = 1; good.push(n.exp); }
    });
    var res = good.length ? upsert_(ss.getSheetByName(TAB.exp), good, ctx) : { created: 0, updated: 0 };
    return { saved: good.length, created: res.created, updated: res.updated, rejected: rejected };
  }, true);
}

/** Deletes one expense. Deleting an ID that is already gone succeeds (safe to retry). */
function deleteExpense(id) {
  return api_(function () {
    id = String(id == null ? '' : id);
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) throw invalid_('Invalid expense ID.');
    var sh = ready_(spreadsheet_()).getSheetByName(TAB.exp), row = findRow_(sh, id);
    // Sheets will not delete the last non-frozen row, so clear it instead.
    if (row) { if (sh.getMaxRows() - sh.getFrozenRows() > 1) sh.deleteRow(row); else sh.getRange(row, 1, 1, W).clearContent(); }
    return { id: id, removed: !!row };
  }, true);
}

/** Deletes many expenses by ID. */
function deleteExpenses(ids) {
  return api_(function () {
    if (!Array.isArray(ids)) throw invalid_('Expected a list of IDs.');
    var gone = {}, n = 0;
    ids.forEach(function (id) { gone[String(id)] = 1; });
    var sh = ready_(spreadsheet_()).getSheetByName(TAB.exp), rows = dataRows_(sh);
    var keep = rows.filter(function (r) { if (gone[String(r[0])]) { n++; return false; } return true; });
    if (n) rewrite_(sh, rows.length, keep);
    return { removed: n };
  }, true);
}

/** Saves mode, currency, business profile, categories and departments (with budgets). */
function saveSettings(s) {
  return api_(function () {
    if (!s || typeof s !== 'object') throw invalid_('Expected settings.');
    var ss = ready_(spreadsheet_()), before = readSettings_(ss), p = s.profile || {};
    var gstin = cleanGstin_(p.gstin);
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) throw invalid_('Your GSTIN must be 15 letters and digits.');
    var mode = s.mode === 'global' ? 'global' : 'india', cur = CURRENCIES.indexOf(s.cur) >= 0 ? s.cur : 'USD';
    var cats = normCats_(s.cats), depts = normDepts_(s.depts);
    writeKv_(ss.getSheetByName(TAB.set), { saved: 'yes', version: APP_VERSION, mode: mode, cur: cur, biz: oneLine_(p.biz, 80), gstin: gstin, by: oneLine_(p.by, 60), updated: stamp_() });
    writeTable_(ss.getSheetByName(TAB.cats), cats.map(function (c) { return [c.id, safe_(c.name), safe_(c.icon), c.bud, c.blk ? 'Yes' : 'No']; }), 5);
    writeTable_(ss.getSheetByName(TAB.depts), depts.map(function (d) { return [d.id, safe_(d.name), d.bud]; }), 3);
    // Keep the readable Category/Department names in Expenses in step, and redo tax columns if the GSTIN changed.
    var refreshTax = (before.gstin || '') !== gstin;
    var changed = refreshRows_(ss, { cats: cats, depts: depts, myGstin: gstin }, refreshTax);
    return { cats: cats.length, depts: depts.length, rowsUpdated: changed };
  }, true);
}

/** Stores a receipt photo/PDF in Drive: AKcelerateHQ / Expense Receipts / YYYY-MM. Private to you. */
function uploadReceipt(base64, name, mime) {
  return api_(function () {
    mime = String(mime || '');
    if (RECEIPT_MIMES.indexOf(mime) < 0) throw invalid_('Upload a JPG, PNG, WEBP, HEIC photo or a PDF.');
    var bytes = Utilities.base64Decode(String(base64 || ''));
    if (!bytes.length) throw invalid_('The file is empty.');
    if (bytes.length > 10 * 1024 * 1024) throw invalid_('Receipts can be up to 10 MB.');
    var tz = Session.getScriptTimeZone(), month = Utilities.formatDate(new Date(), tz, 'yyyy-MM');
    var folder = subFolder_(subFolder_(subFolder_(DriveApp.getRootFolder(), 'AKcelerateHQ'), 'Expense Receipts'), month);
    var clean = String(name || 'receipt').replace(/[^\w.\- ]+/g, '_').slice(0, 80) || 'receipt';
    var file = folder.createFile(Utilities.newBlob(bytes, mime, Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd_HHmm') + '_' + clean));
    return { url: cfgFileUrl_(file), id: file.getId(), name: file.getName() };
  }, true);
}

/** Emails last month's totals to the owner. Run from the menu or the monthly trigger. */
function sendMonthlySummary() {
  return api_(function () {
    var to = ownerEmail_();
    if (!to) throw new Error('Could not find your email address.');
    var ss = ready_(spreadsheet_()), ctx = context_(ss), tz = ss.getSpreadsheetTimeZone();
    var now = new Date(), y = +Utilities.formatDate(now, tz, 'yyyy'), m = +Utilities.formatDate(now, tz, 'M') - 1;
    if (m === 0) { y--; m = 12; }
    var ym = y + '-' + (m < 10 ? '0' : '') + m, s = summary_(ss, ctx, ym), sym = settingsCurrency_(ss);
    var rows = s.byCat.map(function (g) {
      return '<tr><td style="padding:4px 10px">' + escapeHtml_(g.name) + '</td><td style="padding:4px 10px;text-align:right">' + money_(g.amt, sym) + '</td>' +
        '<td style="padding:4px 10px;text-align:right">' + (g.bud ? money_(g.bud, sym) + (g.amt > g.bud ? ' <b style="color:#a8231b">over</b>' : '') : '—') + '</td></tr>';
    }).join('');
    var html = '<div style="font-family:Arial,sans-serif;color:#0b1220">' +
      '<h2 style="margin:0 0 6px">Expenses for ' + escapeHtml_(s.label) + '</h2>' +
      '<p style="margin:0 0 14px">Total <b>' + money_(s.total, sym) + '</b> across ' + s.count + ' bills' +
      (s.itc ? ' · GST input credit <b>' + money_(s.itc, sym) + '</b>' : '') +
      (s.pending ? ' · ' + money_(s.pending, sym) + ' still to reimburse' : '') + '.</p>' +
      '<table style="border-collapse:collapse;font-size:14px"><tr style="background:#f1f4f9"><th style="padding:4px 10px;text-align:left">Category</th><th style="padding:4px 10px;text-align:right">Spent</th><th style="padding:4px 10px;text-align:right">Budget</th></tr>' + rows + '</table>' +
      '<p style="margin:16px 0 0;font-size:12px;color:#5a6475">Sent by your AKcelerateHQ Expense Tracker · <a href="' + escapeHtml_(cfgSheetUrl_(ss, to)) + '">Open the Sheet</a></p></div>';
    MailApp.sendEmail({ to: to, subject: 'Expenses for ' + s.label + ': ' + money_(s.total, sym), htmlBody: html,
      body: 'Expenses for ' + s.label + ': ' + money_(s.total, sym) + ' across ' + s.count + ' bills.' });
    return { to: to, month: s.label, total: s.total, count: s.count };
  }, false);
}

function installMonthlySummary() {
  removeTriggers_('sendMonthlySummary');
  ScriptApp.newTrigger('sendMonthlySummary').timeBased().onMonthDay(1).atHour(9).create();
  try { SpreadsheetApp.getUi().alert('Done. A summary of the previous month arrives on the 1st of every month around 9 AM.'); } catch (e) {}
  return { success: true, data: { installed: true } };
}

function removeMonthlySummary() {
  var n = removeTriggers_('sendMonthlySummary');
  try { SpreadsheetApp.getUi().alert(n ? 'The monthly email is off.' : 'There was no monthly email to stop.'); } catch (e) {}
  return { success: true, data: { removed: n } };
}

function getSheetUrl() {
  return api_(function () { return { url: cfgSheetUrl_(ready_(spreadsheet_())) }; }, false);
}

/* =========================================================================
   Validation (same rules as ET.normExpense in Index.html)
   ========================================================================= */

function normExpense_(raw, cats, depts) {
  raw = raw && typeof raw === 'object' ? raw : {};
  var errs = [], e = {};
  e.id = String(raw.id == null ? '' : raw.id);
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(e.id)) errs.push('Invalid expense ID.');
  e.date = String(raw.date == null ? '' : raw.date);
  if (!validDate_(e.date)) errs.push('Pick a valid date.');
  var a = typeof raw.amt === 'number' ? raw.amt : Number(String(raw.amt == null ? '' : raw.amt).replace(/[,\s]/g, ''));
  if (!(a > 0)) errs.push('Enter an amount above zero.');
  else if (a > 1e9) errs.push('That amount is too large.');
  e.amt = a > 0 && a <= 1e9 ? r2_(a) : 0;
  e.vendor = oneLine_(raw.vendor, 80);
  if (!e.vendor) errs.push('Add who you paid.');
  e.cat = hasId_(cats, raw.cat) ? String(raw.cat) : (hasId_(cats, 'other') ? 'other' : cats[0].id);
  e.dept = hasId_(depts, raw.dept) ? String(raw.dept) : (hasId_(depts, 'general') ? 'general' : depts[0].id);
  var hasRate = raw.rate != null && raw.rate !== '', rate = Number(raw.rate);
  if (hasRate && !(isFinite(rate) && rate >= 0 && rate <= 100)) errs.push('Tax rate must be between 0 and 100.');
  e.rate = hasRate && isFinite(rate) && rate >= 0 && rate <= 100 ? r2_(rate) : 0;
  e.gstin = cleanGstin_(raw.gstin);
  if (e.gstin && !/^[0-9A-Z]{15}$/.test(e.gstin)) errs.push('Vendor GSTIN must be 15 letters and digits.');
  e.sup = raw.sup === 'intra' || raw.sup === 'inter' ? raw.sup : 'auto';
  e.itc = isTrue_(raw.itc);
  e.pay = PAY.indexOf(raw.pay) >= 0 ? raw.pay : 'Other';
  e.by = oneLine_(raw.by, 60);
  e.rb = raw.rb === 'pending' || raw.rb === 'done' ? raw.rb : 'na';
  e.client = oneLine_(raw.client, 80);
  e.rep = isTrue_(raw.rep);
  e.rcpt = oneLine_(raw.rcpt, 500);
  if (e.rcpt && !/^https:\/\/\S+$/i.test(e.rcpt)) errs.push('Receipt link must start with https://');
  e.note = String(raw.note == null ? '' : raw.note).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 500);
  e.cAt = stampOk_(raw.cAt);
  e.uAt = stampOk_(raw.uAt);
  return { ok: !errs.length, exp: e, errors: errs };
}

function normCats_(list) {
  var out = [], seen = {};
  (Array.isArray(list) ? list : []).slice(0, 40).forEach(function (c) {
    if (!c) return;
    var id = String(c.id == null ? '' : c.id).toLowerCase(), name = oneLine_(c.name, 40);
    if (!/^[a-z0-9-]{1,30}$/.test(id) || seen[id] || !name) return;
    seen[id] = 1;
    out.push({ id: id, name: name, icon: oneLine_(c.icon, 8) || '🧾', bud: budget_(c.bud), blk: isTrue_(c.blk) });
  });
  if (!out.length) return JSON.parse(JSON.stringify(DEFAULT_CATS));
  if (!seen.other) out.push({ id: 'other', name: 'Other', icon: '🧾', bud: 0, blk: false });
  return out;
}

function normDepts_(list) {
  var out = [], seen = {};
  (Array.isArray(list) ? list : []).slice(0, 40).forEach(function (d) {
    if (!d) return;
    var id = String(d.id == null ? '' : d.id).toLowerCase(), name = oneLine_(d.name, 40);
    if (!/^[a-z0-9-]{1,30}$/.test(id) || seen[id] || !name) return;
    seen[id] = 1;
    out.push({ id: id, name: name, bud: budget_(d.bud) });
  });
  if (!out.length) return JSON.parse(JSON.stringify(DEFAULT_DEPTS));
  if (!seen.general) out.unshift({ id: 'general', name: 'General', bud: 0 });
  return out;
}

/* =========================================================================
   Tax maths (mirrors ET in Index.html)
   ========================================================================= */

/** Round half-up to 2 decimals without float drift (1000.005 -> 1000.01). */
function r2_(n) {
  n = Number(n);
  if (!isFinite(n) || Math.abs(n) < 1e-9) return 0;
  if (Math.abs(n) >= 1e15) return Math.round(n);
  var s = String(n);
  if (s.indexOf('e') >= 0) return Math.round(n * 100) / 100;
  return Number(Math.round(Number(s + 'e2')) + 'e-2');
}

/** amt is the total paid, tax included. */
function taxSplit_(amt, rate, inter) {
  amt = r2_(amt);
  rate = Number(rate) || 0;
  var base = rate > 0 ? r2_(amt / (1 + rate / 100)) : amt, tax = r2_(amt - base), cgst = 0, sgst = 0, igst = 0;
  if (inter) igst = tax; else { cgst = r2_(tax / 2); sgst = r2_(tax - cgst); }
  return { amt: amt, base: base, tax: tax, cgst: cgst, sgst: sgst, igst: igst };
}

/** 'auto' = IGST when the vendor's state (GSTIN digits 1-2) differs from yours. */
function resolveInter_(sup, vendorGstin, myGstin) {
  if (sup === 'inter') return true;
  if (sup === 'intra') return false;
  var v = cleanGstin_(vendorGstin).slice(0, 2), m = cleanGstin_(myGstin).slice(0, 2);
  return STATE_CODES.indexOf(v) >= 0 && STATE_CODES.indexOf(m) >= 0 && v !== m;
}

/* =========================================================================
   Sheet helpers
   ========================================================================= */

function api_(fn, locked) {
  try {
    return { success: true, data: locked ? withLock_(fn) : fn() };
  } catch (e) {
    var out = { success: false, error: e && e.message ? e.message : String(e) };
    if (e && e.code) out.code = e.code;
    return out;
  }
}

function invalid_(msg) {
  var e = new Error(msg);
  e.code = 'invalid';
  return e;
}

/**
 * Serialises writes. Apps Script locks are not re-entrant, so only the public
 * entry points take the lock; a nested call just runs inside the outer lock.
 */
var lockHeld_ = false;
function withLock_(fn) {
  if (lockHeld_) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) throw new Error('The sheet is busy saving another change. Trying again shortly.');
  lockHeld_ = true;
  try { return fn(); } finally { lockHeld_ = false; lock.releaseLock(); }
}

/**
 * The bound spreadsheet, or one created for a standalone script. The ID lives in Script Properties via the
 * shared app config (cfgSheet_), so copies and other signed-in accounts never pick up the wrong Sheet.
 * repair (setup only): the owner may replace a stored Sheet that no longer opens.
 */
function spreadsheet_(repair) {
  return cfgSheet_({ title: APP_TITLE, created: ensureTabs_, repair: !!repair });
}

function appSheet_() { return spreadsheet_(); }

function ensureTabs_(ss) {
  var made = [];
  function tab(name, head, widths) {
    var sh = ss.getSheetByName(name);
    if (!sh) { sh = ss.insertSheet(name); made.push(name); }
    if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
    var first = sh.getLastRow() ? sh.getRange(1, 1, 1, head.length).getValues()[0] : [];
    if (first.join('') === '') sh.getRange(1, 1, 1, head.length).setValues([head]);
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#06143a').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    (widths || []).forEach(function (w, i) { if (w) sh.setColumnWidth(i + 1, w); });
    return sh;
  }
  var ex = tab(TAB.exp, EXP_HEAD, [110, 96, 80, 200, 170, 120, 100, 80, 110, 90, 90, 90, 80, 100, 120, 110, 120, 140, 110, 150, 100, 200, 240]);
  var rows = Math.max(ex.getMaxRows() - 1, 1);
  TEXT_COLS.forEach(function (h) { ex.getRange(2, C[h], rows, 1).setNumberFormat('@'); });
  MONEY_COLS.forEach(function (h) { ex.getRange(2, C[h], rows, 1).setNumberFormat('#,##0.00'); });
  ex.getRange(2, C.Date, rows, 1).setNumberFormat('yyyy-mm-dd');
  var cats = tab(TAB.cats, ['ID', 'Name', 'Icon', 'Monthly Budget', 'ITC Blocked'], [110, 200, 60, 130, 100]);
  if (cats.getLastRow() <= 1) writeTable_(cats, DEFAULT_CATS.map(function (c) { return [c.id, c.name, c.icon, 0, c.blk ? 'Yes' : 'No']; }), 5);
  var depts = tab(TAB.depts, ['ID', 'Name', 'Monthly Budget'], [110, 200, 130]);
  if (depts.getLastRow() <= 1) writeTable_(depts, DEFAULT_DEPTS.map(function (d) { return [d.id, d.name, 0]; }), 3);
  tab(TAB.set, ['Key', 'Value'], [140, 320]);
  var blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) { try { ss.deleteSheet(blank); } catch (e) {} }
  PropertiesService.getScriptProperties().setProperty('SCHEMA', schemaKey_(ss));
  return { tabs: [TAB.exp, TAB.cats, TAB.depts, TAB.set], created: made, sheetUrl: cfgSheetUrl_(ss) };
}

/** Runs ensureTabs_ only when a tab is missing or this version has not formatted this sheet yet. */
function ready_(ss) {
  var ok = PropertiesService.getScriptProperties().getProperty('SCHEMA') === schemaKey_(ss) &&
    [TAB.exp, TAB.cats, TAB.depts, TAB.set].every(function (t) { return !!ss.getSheetByName(t); });
  if (!ok) withLock_(function () { ensureTabs_(ss); });
  return ss;
}

function schemaKey_(ss) { return APP_VERSION + ':' + ss.getId(); }

function dataRows_(sh) {
  var last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, W).getValues() : [];
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

/** Replaces all data rows with keep (oldCount = rows currently on the sheet). */
function rewrite_(sh, oldCount, keep) {
  if (oldCount) sh.getRange(2, 1, oldCount, W).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, W).setValues(keep.map(function (r) { return r.map(rawCell_); }));
}

/**
 * Adds new expenses at the bottom and rewrites existing ones in place. Only the ID column
 * is read for small batches; big batches read and write the table once.
 */
function upsert_(sh, exps, ctx) {
  var last = sh.getLastRow(), n = Math.max(last - 1, 0), ids = n ? sh.getRange(2, 1, n, 1).getValues() : [], at = {}, now = stamp_();
  ids.forEach(function (r, i) { if (r[0] !== '') at[String(r[0])] = i; });
  var updates = [], appends = [];
  exps.forEach(function (e) {
    e.uAt = now;
    if (at[e.id] != null && at[e.id] >= 0) updates.push(e);
    else { e.cAt = e.cAt || now; appends.push(expToRow_(e, ctx)); at[e.id] = -1; }
  });
  if (updates.length > 20) {
    var rows = sh.getRange(2, 1, n, W).getValues();
    updates.forEach(function (e) {
      var i = at[e.id];
      e.cAt = String(rows[i][C.Created - 1] || '') || e.cAt || now;
      rows[i] = expToRow_(e, ctx);
    });
    sh.getRange(2, 1, n, W).setValues(rows.map(function (r) { return r.map(rawCell_); }));
  } else {
    updates.forEach(function (e) {
      var row = at[e.id] + 2;
      e.cAt = String(sh.getRange(row, C.Created).getValue() || '') || e.cAt || now;
      sh.getRange(row, 1, 1, W).setValues([expToRow_(e, ctx)]);
    });
  }
  if (appends.length) {
    var start = sh.getLastRow() + 1;
    room_(sh, start + appends.length - 1);
    sh.getRange(start, 1, appends.length, W).setValues(appends);
  }
  return { created: appends.length, updated: updates.length };
}

/** Sheets refuses ranges past the last row, so add rows (they copy the formats above them). */
function room_(sh, lastRowNeeded) {
  var max = sh.getMaxRows();
  if (lastRowNeeded > max) sh.insertRowsAfter(max, lastRowNeeded - max);
}

function expToRow_(e, ctx) {
  var cat = byId_(ctx.cats, e.cat), dept = byId_(ctx.depts, e.dept), t = taxSplit_(e.amt, e.rate, resolveInter_(e.sup, e.gstin, ctx.myGstin));
  var row = [];
  row[C.ID - 1] = e.id;
  row[C.Date - 1] = e.date;
  row[C.Month - 1] = e.date.slice(0, 7);
  row[C.Vendor - 1] = safe_(e.vendor);
  row[C.Category - 1] = safe_(cat ? cat.name : e.cat);
  row[C.Department - 1] = safe_(dept ? dept.name : e.dept);
  row[C.Amount - 1] = e.amt;
  row[C['GST Rate %'] - 1] = e.rate;
  row[C['Taxable Value'] - 1] = t.base;
  row[C.CGST - 1] = t.cgst;
  row[C.SGST - 1] = t.sgst;
  row[C.IGST - 1] = t.igst;
  row[C['Claim ITC'] - 1] = e.itc ? 'Yes' : 'No';
  row[C['ITC Amount'] - 1] = e.itc ? t.tax : 0;
  row[C['Payment Mode'] - 1] = e.pay;
  row[C['Paid By'] - 1] = safe_(e.by);
  row[C.Reimbursement - 1] = RB_TEXT[e.rb];
  row[C['Bill To Client'] - 1] = safe_(e.client);
  row[C['Repeats Monthly'] - 1] = e.rep ? 'Yes' : 'No';
  row[C['Vendor GSTIN'] - 1] = e.gstin;
  row[C['Tax Type'] - 1] = SUP_TEXT[e.sup];
  row[C['Receipt URL'] - 1] = e.rcpt;
  row[C.Notes - 1] = safe_(e.note);
  row[C['Category ID'] - 1] = e.cat;
  row[C['Department ID'] - 1] = e.dept;
  row[C.Created - 1] = e.cAt;
  row[C.Updated - 1] = e.uAt;
  return row;
}

/** A Sheet row back to a raw expense. Category/department fall back to matching by name for hand-typed rows. */
function rowToRaw_(r, tz, cats, depts) {
  function s(h) { return unsafe_(String(r[C[h] - 1] == null ? '' : r[C[h] - 1]).trim()); }
  function back(map, v, def) { for (var k in map) if (map[k].toLowerCase() === v.toLowerCase()) return k; return def; }
  var d = r[C.Date - 1], date = '';
  if (Object.prototype.toString.call(d) === '[object Date]' && !isNaN(d.getTime())) date = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  else if (/^\d{4}-\d{2}-\d{2}/.test(String(d))) date = String(d).slice(0, 10);
  var catId = s('Category ID'), deptId = s('Department ID');
  if (!hasId_(cats, catId)) catId = idByName_(cats, s('Category')) || 'other';
  if (!hasId_(depts, deptId)) deptId = idByName_(depts, s('Department')) || 'general';
  var amt = r[C.Amount - 1], pay = s('Payment Mode');
  return {
    id: s('ID'), date: date, amt: typeof amt === 'number' ? amt : String(amt == null ? '' : amt), vendor: s('Vendor'), cat: catId, dept: deptId,
    rate: r[C['GST Rate %'] - 1] === '' ? 0 : r[C['GST Rate %'] - 1], gstin: s('Vendor GSTIN'), sup: back(SUP_TEXT, s('Tax Type'), 'auto'),
    itc: isTrue_(s('Claim ITC')), pay: PAY.filter(function (p) { return p.toLowerCase() === pay.toLowerCase(); })[0] || 'Other',
    by: s('Paid By'), rb: back(RB_TEXT, s('Reimbursement'), 'na'), client: s('Bill To Client'), rep: isTrue_(s('Repeats Monthly')),
    rcpt: s('Receipt URL'), note: s('Notes'), cAt: s('Created'), uAt: s('Updated')
  };
}

/** Rewrites names (and, when the GSTIN changed, tax columns) in Expenses. Returns rows changed. */
function refreshRows_(ss, ctx, refreshTax) {
  var sh = ss.getSheetByName(TAB.exp), rows = dataRows_(sh), tz = ss.getSpreadsheetTimeZone(), changed = 0;
  rows = rows.map(function (r) {
    if (r.join('') === '') return r;
    var n = normExpense_(rowToRaw_(r, tz, ctx.cats, ctx.depts), ctx.cats, ctx.depts);
    if (!n.ok) return r;
    n.exp.cAt = String(r[C.Created - 1] || '');
    n.exp.uAt = String(r[C.Updated - 1] || '');
    var next = expToRow_(n.exp, ctx);
    var same = [C.Category, C.Department, C['Category ID'], C['Department ID']].every(function (c) { return String(next[c - 1]) === String(r[c - 1]); });
    if (refreshTax) same = same && [C['Taxable Value'], C.CGST, C.SGST, C.IGST, C['ITC Amount']].every(function (c) { return Number(next[c - 1]) === Number(r[c - 1]); });
    if (same) return r;
    changed++;
    next[C.Date - 1] = r[C.Date - 1];
    return next;
  });
  if (changed) sh.getRange(2, 1, rows.length, W).setValues(rows.map(function (r) { return r.map(rawCell_); }));
  return changed;
}

function summary_(ss, ctx, ym) {
  var rows = dataRows_(ss.getSheetByName(TAB.exp)), tz = ss.getSpreadsheetTimeZone(), by = {}, total = 0, count = 0, itc = 0, pending = 0;
  rows.forEach(function (r) {
    var n = normExpense_(rowToRaw_(r, tz, ctx.cats, ctx.depts), ctx.cats, ctx.depts);
    if (!n.ok) return;
    var e = n.exp;
    if (e.rb === 'pending') pending += e.amt;
    if (e.date.slice(0, 7) !== ym) return;
    total += e.amt; count++;
    by[e.cat] = (by[e.cat] || 0) + e.amt;
    if (e.itc) itc += taxSplit_(e.amt, e.rate, resolveInter_(e.sup, e.gstin, ctx.myGstin)).tax;
  });
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return {
    label: months[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4), total: r2_(total), count: count, itc: r2_(itc), pending: r2_(pending),
    byCat: Object.keys(by).map(function (k) { var c = byId_(ctx.cats, k) || { name: k, bud: 0 }; return { name: c.name, amt: r2_(by[k]), bud: c.bud }; })
      .sort(function (a, b) { return b.amt - a.amt; })
  };
}

function context_(ss) {
  return { cats: readCats_(ss), depts: readDepts_(ss), myGstin: readSettings_(ss).gstin || '' };
}

function readSettings_(ss) {
  var sh = ss.getSheetByName(TAB.set), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0] !== '') out[String(r[0])] = unsafe_(String(r[1])); });
  return out;
}

function readCats_(ss) {
  var sh = ss.getSheetByName(TAB.cats);
  if (!sh || sh.getLastRow() < 2) return normCats_([]);
  return normCats_(sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().map(function (r) {
    return { id: String(r[0]), name: unsafe_(String(r[1])), icon: unsafe_(String(r[2])), bud: r[3], blk: r[4] };
  }));
}

function readDepts_(ss) {
  var sh = ss.getSheetByName(TAB.depts);
  if (!sh || sh.getLastRow() < 2) return normDepts_([]);
  return normDepts_(sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().map(function (r) { return { id: String(r[0]), name: unsafe_(String(r[1])), bud: r[2] }; }));
}

function writeKv_(sh, obj) {
  var rows = Object.keys(obj).map(function (k) { return [k, safe_(String(obj[k]))]; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  room_(sh, rows.length + 1);
  sh.getRange(2, 1, rows.length, 2).setNumberFormat('@');
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
}

function writeTable_(sh, rows, width) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, width).clearContent();
  room_(sh, rows.length + 1);
  if (rows.length) sh.getRange(2, 1, rows.length, width).setValues(rows);
}

function subFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function removeTriggers_(handler) {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === handler) { ScriptApp.deleteTrigger(t); n++; } });
  return n;
}

function settingsCurrency_(ss) {
  var s = readSettings_(ss);
  return s.mode === 'global' ? ({ USD: '$', EUR: '€', GBP: '£', AED: 'AED ' }[s.cur] || '$') : '₹';
}

/* =========================================================================
   Small utilities
   ========================================================================= */

/** Text that starts with = + - @ is stored with a leading ' so Sheets never runs it as a formula. */
function safe_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function unsafe_(s) { return String(s).replace(/^'(?=[=+\-@])/, ''); }

/** Values read back with getValues() are re-escaped before a bulk rewrite. */
function rawCell_(v) { return typeof v === 'string' ? safe_(v) : v; }

function oneLine_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
function cleanGstin_(g) { return String(g == null ? '' : g).toUpperCase().replace(/[\s-]+/g, ''); }
function isTrue_(v) { return v === true || v === 1 || /^(true|yes|y|1)$/i.test(String(v == null ? '' : v).trim()); }
function budget_(v) { var n = Number(v); return isFinite(n) && n > 0 ? Math.min(r2_(n), 1e9) : 0; }
function hasId_(list, id) { return !!byId_(list, id); }
function byId_(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === String(id)) return list[i]; return null; }
function idByName_(list, name) { var n = String(name || '').toLowerCase(); for (var i = 0; i < list.length; i++) if (list[i].name.toLowerCase() === n) return list[i].id; return ''; }
function stamp_() { return new Date().toISOString(); }
function stampOk_(v) { v = String(v == null ? '' : v); return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? v.slice(0, 24) : ''; }
function newId_() { return 'r' + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function escapeHtml_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function money_(n, sym) { return sym + Number(n).toLocaleString(sym === '₹' ? 'en-IN' : 'en-US', { maximumFractionDigits: 0 }); }

function validDate_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  return y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function ownerEmail_() {
  var e = '';
  try { e = Session.getEffectiveUser().getEmail(); } catch (x) {}
  if (!e) { try { e = Session.getActiveUser().getEmail(); } catch (y) {} }
  return e || '';
}

/* >>> AKHQ-APPCONFIG v1 — shared by every AKcelerateHQ app. Do not edit inside an app: change
   shared/apps-script/AppConfig.gs, then run `npm run sync:config` (validate-apps fails if a copy differs). */

/**
 * App config. The app finds its own IDs while it runs and keeps them in Script Properties
 * (Apps Script editor → Project Settings → Script properties). Script Properties are shared by every
 * account and every way the app runs (web app, Sheet menu, triggers), and nothing is typed in by hand,
 * so a second Google account in the browser, a teammate or a copy of the app cannot end up on the
 * wrong Sheet.
 *
 *   SCRIPT_ID    ScriptApp.getScriptId(). A different stored value means this project is a copy: the
 *                stored IDs belong to the original, so they are all dropped and found again.
 *   SHEET_ID     the Sheet the script is bound to, or the one the app found or created.
 *   OWNER_EMAIL  the first account the app ran as (normally whoever deployed it).
 *   WEB_APP_URL  the real /exec link, recorded by doGet. From a Sheet menu, ScriptApp.getService().getUrl()
 *                can return a link no deployment serves (Google shows "Sorry, unable to open the file at
 *                present") or the /dev test link, so menus use the recorded link.
 *
 * Sheet, Drive and editor links go through cfgLink_, which names the account (Google's account chooser +
 * authuser), so they open in that account even when several are signed in, instead of the browser's first
 * account, which shows "Sorry, unable to open the file at present". Web app links are the opposite: they stay
 * the plain /macros/s/<id>/exec form, because a web app link that names an account (authuser, /macros/u/1/)
 * gets that same error page.
 *
 * An app defines appSheet_() (returns its Spreadsheet, usually via cfgSheet_) for the "App links &
 * account" report, calls cfgRememberWebApp_() in doGet, opens itself in a new tab with cfgOpenWebApp_ and
 * adds showAppConfig to its Sheet menu.
 */
var CFG_ = null; // this execution's copy of the Script Properties

function cfg_() {
  if (CFG_) return CFG_;
  var props = PropertiesService.getScriptProperties(), all = props.getProperties() || {}, id = ScriptApp.getScriptId();
  if (all.SCRIPT_ID && all.SCRIPT_ID !== id) { props.deleteAllProperties(); all = {}; }
  CFG_ = { props: props, all: all };
  cfgSet_('SCRIPT_ID', id);
  if (!all.OWNER_EMAIL && cfgEmail_()) cfgSet_('OWNER_EMAIL', cfgEmail_());
  return CFG_;
}

function cfgGet_(key) { return cfg_().all[key] || ''; }

function cfgSet_(key, value) {
  var c = CFG_ || cfg_();
  value = String(value == null ? '' : value);
  if (c.all[key] === value) return;
  if (value) c.props.setProperty(key, value); else c.props.deleteProperty(key);
  c.all[key] = value;
}

/** The account the script is running as (the owner for an "Execute as: Me" web app). */
function cfgEmail_() {
  var e = '';
  try { e = Session.getEffectiveUser().getEmail(); } catch (x) {}
  return e || '';
}

/** The person using the app, when Google says who it is (owner, or same Workspace); else the running account. */
function cfgViewer_() {
  var e = '';
  try { e = Session.getActiveUser().getEmail(); } catch (x) {}
  return e || cfgEmail_();
}

/**
 * The app's Spreadsheet, with its ID kept in SHEET_ID. Order:
 *   1. the Sheet this script is bound to (skip with bound: false),
 *   2. the stored SHEET_ID, else opts.legacy() (an ID an older version stored somewhere else),
 *   3. opts.find() (an existing Sheet the app recognises), else a new Sheet called opts.title,
 *      then opts.created(ss).
 * A stored Sheet that cannot be opened is never swapped for a new one behind the user's back (that splits
 * the data across two Sheets): it throws a clear error instead, unless opts.repair is set and the owner runs it.
 */
function cfgSheet_(opts) {
  opts = opts || {};
  var ss = null, stored = cfgGet_('SHEET_ID'), id = stored || (opts.legacy ? opts.legacy() || '' : '');
  if (opts.bound !== false) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
    if (ss) { cfgSet_('SHEET_ID', ss.getId()); return ss; }
  }
  if (id) {
    ss = cfgOpen_(id);
    if (ss) { cfgSet_('SHEET_ID', id); cfgCheckTrash_(id); return ss; }
    if (stored && !(opts.repair && cfgIsOwner_())) throw cfgFail_('open', id);
  }
  ss = opts.find ? opts.find() : null;
  var created = !ss;
  if (created) ss = SpreadsheetApp.create(opts.title || 'AKcelerateHQ app');
  cfgSet_('SHEET_ID', ss.getId());
  if (created && opts.created) opts.created(ss);
  return ss;
}

function cfgOpen_(id) {
  try { return SpreadsheetApp.openById(id); } catch (e) { return null; }
}

/** A Sheet in the Drive Trash still opens, then disappears for good after 30 days, so stop using it. */
function cfgCheckTrash_(id) {
  try {
    var cache = CacheService.getScriptCache(), key = 'cfg-ok-' + id;
    if (cache.get(key)) return;
    if (DriveApp.getFileById(id).isTrashed()) throw cfgFail_('trash', id);
    cache.put(key, '1', 3600);
  } catch (e) {
    if (e && e.cfg) throw e;
  }
}

function cfgIsOwner_() {
  var owner = cfgGet_('OWNER_EMAIL'), me = cfgEmail_();
  return !owner || !me || owner === me;
}

function cfgFail_(kind, id) {
  var owner = cfgGet_('OWNER_EMAIL'), me = cfgEmail_(), msg;
  if (kind === 'trash') {
    msg = 'This app’s Google Sheet is in the Drive Trash. Restore it (drive.google.com → Trash → Restore), then reload.';
  } else if (owner && me && owner !== me) {
    msg = 'This app’s Google Sheet belongs to ' + owner + ', and ' + me + ' cannot open it. Open the app signed in as ' +
      owner + ' — with several Google accounts in one browser, use an Incognito window or a separate Chrome profile.';
  } else {
    msg = 'This app’s Google Sheet (ID ' + id + ') cannot be opened. If it was deleted, restore it from the Drive Trash, ' +
      'or run “Run setup / repair” from the Sheet menu to start a new one.';
  }
  var e = new Error(msg);
  e.cfg = kind;
  return e;
}

/** Records the deployed /exec link (and, on a first run, the owner) when the web app is opened. */
function cfgRememberWebApp_() {
  try {
    var url = cfgPlainExec_(ScriptApp.getService().getUrl());
    if (url) cfgSet_('WEB_APP_URL', url);
  } catch (e) {}
}

/**
 * https://script.google.com/macros[/u/N]/s/<id>/exec[?…] → the plain https://script.google.com/macros/s/<id>/exec.
 * Anything else (a /dev test link, not a web app link) → ''.
 */
function cfgPlainExec_(url) {
  var m = /^(https:\/\/script\.google\.com\/(?:a\/macros\/[^\/?#]+|macros))(?:\/u\/\d+)?(\/s\/[\w-]+\/exec)(?:[?#].*)?$/.exec(String(url || ''));
  return m ? m[1] + m[2] : '';
}

/** url, set to open in `email` (default: the person using the app) even when several accounts are signed in. */
function cfgLink_(url, email) {
  email = email === undefined ? cfgViewer_() : email;
  if (!url || !email) return url || '';
  url += (url.indexOf('?') < 0 ? '?' : '&') + 'authuser=' + encodeURIComponent(email);
  return 'https://accounts.google.com/AccountChooser?Email=' + encodeURIComponent(email) + '&continue=' + encodeURIComponent(url);
}

function cfgSheetUrl_(ss, email) {
  return cfgLink_('https://docs.google.com/spreadsheets/d/' + (ss || appSheet_()).getId() + '/edit', email);
}

/** Files and folders the app creates live in the running account's Drive, so links name that account. */
function cfgFileUrl_(file) { return cfgLink_('https://drive.google.com/file/d/' + file.getId() + '/view', cfgEmail_()); }
function cfgFolderUrl_(folder) { return cfgLink_('https://drive.google.com/drive/folders/' + folder.getId(), cfgEmail_()); }

/**
 * The web app's link, always the plain /macros/s/<id>/exec form (see the note at the top: never with an
 * account in it). The link doGet recorded comes first; Apps Script's own getUrl() is only a fallback until
 * the app has been opened once, because from a Sheet menu it can return a link no deployment serves.
 */
function cfgWebAppUrl_() {
  var url = cfgPlainExec_(cfgGet_('WEB_APP_URL'));
  if (!url) { try { url = cfgPlainExec_(ScriptApp.getService().getUrl()); } catch (e) {} }
  return url;
}

function cfgEsc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

/**
 * Sheet menu → "open in a new tab" (every app uses this). The button is the plain recorded /exec link. If the
 * browser still lands on the wrong account, the second option opens the app inside this Sheet instead
 * (inSheetFn, e.g. 'openToolkitPanel'): the Sheet is already open in the right account, so that always works.
 * The dialog stays open: browsers often block window.open from a dialog, so the buttons must be clickable.
 */
function cfgOpenWebApp_(appName, inSheetItem, inSheetFn) {
  var ui = SpreadsheetApp.getUi(), url = cfgWebAppUrl_();
  if (!url) {
    ui.alert('Deploy the web app first', 'Extensions → Apps Script → Deploy → New deployment → Web app → Deploy, then open the ' +
      'Web app URL once.' + (inSheetItem ? ' Until then, use “' + inSheetItem + '”.' : ''), ui.ButtonSet.OK);
    return;
  }
  var recorded = !!cfgGet_('WEB_APP_URL'), fn = /^[A-Za-z_$][\w$]*$/.test(inSheetFn || '') ? inSheetFn : '';
  var html = '<style>body{font:14px/1.45 Arial,sans-serif;color:#0b1220;margin:0;padding:6px 4px;text-align:center}' +
    'a.btn{display:inline-block;margin:6px 0 4px;padding:11px 20px;background:#0a4bd8;color:#fff;border-radius:8px;' +
    'text-decoration:none;font-weight:600}p{margin:6px 0}.small{font-size:12px;color:#5a6475}</style>' +
    '<p>Opening ' + cfgEsc_(appName) + ' in a new tab…</p>' +
    '<a class="btn" href="' + cfgEsc_(url) + '" target="_blank" rel="noopener">Open ' + cfgEsc_(appName) + ' ↗</a>' +
    (fn ? '<p class="small">Wrong Google account, or “unable to open the file”? <a href="#" id="inSheet">Open it inside this ' +
      'Sheet</a> instead.</p>' : '') +
    (recorded ? '' : '<p class="small">This link comes from Apps Script and may be out of date. If it does not open, open the ' +
      'Web app URL from Deploy → Manage deployments once; this menu remembers it.</p>') +
    '<script>try{window.open(' + JSON.stringify(url) + ',"_blank")}catch(e){}' +
    (fn ? 'document.getElementById("inSheet").onclick=function(e){e.preventDefault();this.textContent="Opening…";' +
      'google.script.run.withFailureHandler(function(x){alert(x&&x.message||x)})[' + JSON.stringify(fn) + ']()};' : '') +
    '</script>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(400).setHeight(recorded ? 170 : 230), 'Open ' + appName);
}

function cfgEditorUrl_() { return cfgLink_('https://script.google.com/home/projects/' + cfg_().all.SCRIPT_ID + '/edit'); }

/** Everything the "App links & account" dialog shows. */
function cfgReport_() {
  var r = { problem: '' }, ss = null;
  try { ss = appSheet_(); } catch (e) { r.problem = e.message; }
  r.scriptId = cfgGet_('SCRIPT_ID');
  r.sheetId = ss ? ss.getId() : cfgGet_('SHEET_ID');
  r.owner = cfgGet_('OWNER_EMAIL');
  r.runningAs = cfgEmail_();
  r.viewer = cfgViewer_();
  r.sheetLink = ss ? cfgSheetUrl_(ss) : '';
  r.webApp = cfgWebAppUrl_();
  r.webAppRecorded = !!cfgGet_('WEB_APP_URL');
  r.editorLink = cfgEditorUrl_();
  return r;
}

/** Sheet menu → "App links & account": the app's IDs and links, each set to open in the right account. */
function showAppConfig() {
  var r = cfgReport_(), esc = cfgEsc_;
  var link = function (href, text) { return href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + ' ↗</a>' : '—'; };
  var row = function (k, v) { return '<tr><th>' + k + '</th><td>' + v + '</td></tr>'; };
  var mixed = r.owner && r.viewer && r.owner !== r.viewer;
  var html = '<style>body{font:13px/1.45 Arial,sans-serif;color:#0b1220;margin:0;padding:4px 2px}th{text-align:left;' +
    'vertical-align:top;padding:5px 12px 5px 0;white-space:nowrap;color:#5a6475;font-weight:600}td{padding:5px 0;word-break:break-all}' +
    'code{font-size:12px;background:#f1f4f9;padding:1px 4px;border-radius:4px}.warn{background:#fff4e5;border:1px solid #f5c27a;' +
    'border-radius:8px;padding:8px 10px;margin:0 0 10px}p{margin:10px 0 0;color:#5a6475}</style>' +
    (r.problem ? '<div class="warn">' + esc(r.problem) + '</div>' : '') +
    (mixed ? '<div class="warn">You are using ' + esc(r.viewer) + ', but the app belongs to ' + esc(r.owner) +
      '. Its links will ask for the right account.</div>' : '') +
    '<table>' +
    row('Account', esc(r.runningAs || 'unknown') + (r.owner && r.owner !== r.runningAs ? ' · owner ' + esc(r.owner) : '')) +
    row('Sheet', link(r.sheetLink, 'Open the Sheet') + '<br><code>' + esc(r.sheetId || 'not set up yet') + '</code>') +
    row('Web app', r.webApp ? link(r.webApp, 'Open the app') + '<br>Link to share: <code>' + esc(r.webApp) + '</code>' +
      (r.webAppRecorded ? '' : '<br>Not opened yet, so this link comes from Apps Script and may be out of date.')
      : 'Not deployed yet: Deploy → New deployment → Web app.') +
    row('Script', link(r.editorLink, 'Open the editor') + '<br><code>' + esc(r.scriptId) + '</code>') +
    '</table><p>These IDs are found automatically and kept in Project Settings → Script properties. If a link still opens ' +
    'the wrong account, use a separate Chrome profile (or an Incognito window) with only this account signed in.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(560).setHeight(380), 'App links & account');
}
/* <<< AKHQ-APPCONFIG */
