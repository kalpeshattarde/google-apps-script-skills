/**
 * Day 6 quote-to-cash starter. Private helpers end in _. Data routes use api/Auth.
 * Script Properties (no secrets): QTC_SCRIPT_ID, QTC_SHEET_ID (setup binds this copy),
 * QTC_COMPANY (JSON {name,address,taxId}), QTC_EDITORS/QTC_VIEWERS (comma-separated
 * Google emails, optional), QTC_SEQ_<FY> (reserved invoice number high-water mark).
 * QTC_* configuration is cleared on copy; stored business rows are retained.
 * Source facts: research/sources.md, DOC.spreadsheetOwner, DOC.session, DOC.htmlOutput.
 * This is not a GST filing or e-invoice registration service. Tax choices are inputs.
 */
const QTC_TABLES = {
  Quotes: ['id', 'requestId', 'status', 'payload', 'createdBy', 'createdAt'],
  Invoices: ['id', 'quoteId', 'number', 'issueDate', 'dueDate', 'snapshot', 'issuedBy'],
  Receipts: ['id', 'invoiceId', 'requestId', 'amount', 'date', 'note', 'receivedBy']
};
const APP_ROUTES = {
  'qtc.list': { role: 'viewer', handler: (p, ctx) => list_(ctx) },
  'qtc.preview': { role: 'viewer', handler: p => QtcMath.calculate(p) },
  'qtc.create': { role: 'editor', handler: (p, ctx) => createQuote_(p, ctx) },
  'qtc.approve': { role: 'editor', handler: (p, ctx) => approveQuote_(p, ctx) },
  'qtc.issue': { role: 'editor', handler: (p, ctx) => issueInvoice_(p, ctx) },
  'qtc.receipt': { role: 'editor', handler: (p, ctx) => recordReceipt_(p, ctx) },
  'qtc.company': { role: 'owner', handler: (p, ctx) => saveCompany_(p, ctx) },
  'qtc.pdf': { role: 'viewer', handler: (p, ctx) => invoicePdf_(p, ctx) }
};

function error_(code, message) { var e = new Error(message); e.code = code; return e; }
function props_() { return PropertiesService.getScriptProperties(); }
function today_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function getSpreadsheet_() {
  var p = props_();
  if (p.getProperty('QTC_SCRIPT_ID') !== ScriptApp.getScriptId() || !p.getProperty('QTC_SHEET_ID')) throw error_('CONFIG', 'Open the bound spreadsheet and run Set up this copy first.');
  return SpreadsheetApp.openById(p.getProperty('QTC_SHEET_ID'));
}
const Auth = {
  context: function (forSetup) {
    // Never use the effective/deploying user as the visitor identity; blank fails closed.
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    if (!email) throw error_('FORBIDDEN', 'Sign in with an authorized Google account.');
    var ss = forSetup ? SpreadsheetApp.getActiveSpreadsheet() : getSpreadsheet_();
    if (!ss) throw error_('CONFIG', 'Run setup from the bound spreadsheet.');
    var owner = ss.getOwner();
    if (!owner || !owner.getEmail()) throw error_('CONFIG', 'This starter requires an individually owned spreadsheet.');
    var role = email === String(owner.getEmail()).toLowerCase() ? 'owner' : 'none';
    if (!forSetup && role === 'none') {
      ['VIEWERS', 'EDITORS'].forEach(function (kind) {
        var allowed = (props_().getProperty('QTC_' + kind) || '').toLowerCase().split(',').map(function (x) { return x.trim(); });
        if (allowed.indexOf(email) !== -1) role = kind === 'EDITORS' ? 'editor' : 'viewer';
      });
    }
    return { email: email, role: role, ss: ss };
  },
  require: function (ctx, role) {
    var roles = ['none', 'viewer', 'editor', 'owner'];
    if (roles.indexOf(role) < 1 || roles.indexOf(ctx.role) < roles.indexOf(role)) throw error_('FORBIDDEN', 'Your account cannot perform this action.');
  }
};
const Db = {
  withLock_: function (fn) {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) throw error_('BUSY', 'Another update is in progress. Retry shortly.');
    try { return fn(); } finally { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
  }
};
function sheet_(ctx, name) {
  var sheet = ctx.ss.getSheetByName(name), headers = QTC_TABLES[name];
  if (!sheet || !headers) throw error_('CONFIG', 'Missing table. Run Set up this copy.');
  var actual = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  if (JSON.stringify(actual) !== JSON.stringify(headers)) throw error_('CONFIG', 'Unexpected columns in ' + name + '. Restore the documented headers; existing data was not changed.');
  return sheet;
}
function rows_(ctx, name) {
  var sheet = sheet_(ctx, name), count = sheet.getLastRow() - 1;
  if (count > 5000) throw error_('CONFIG', 'Starter limit reached: archive or migrate this ledger before continuing.');
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, QTC_TABLES[name].length).getValues().map(function (row, index) {
    var result = { row: index + 2 };
    QTC_TABLES[name].forEach(function (k, i) { result[k] = row[i]; });
    return result;
  });
}
function sanitizeCellValue_(v) { return typeof v === 'string' && /^[\s]*[=+\-@]/.test(v) ? "'" + v : v; }
function append_(ctx, name, record) {
  var sheet = sheet_(ctx, name);
  if (sheet.getLastRow() > 5000) throw error_('CONFIG', 'Starter ledger limit reached.');
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, QTC_TABLES[name].length).setNumberFormat('@').setValues([QTC_TABLES[name].map(function (k) { return sanitizeCellValue_(record[k]); })]);
}
function token_(s) {
  if (typeof s !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(s)) throw error_('VALIDATION', 'A stable request token is required.');
  return s;
}
function find_(rows, id) { var row = rows.find(function (r) { return r.id === id; }); if (!row) throw error_('NOT_FOUND', 'Record not found.'); return row; }
function company_() { return JSON.parse(props_().getProperty('QTC_COMPANY') || '{"name":"","address":"","taxId":""}'); }
function normalizeQuote_(p) {
  var calculation = QtcMath.calculate(p);
  return { customerName: QtcMath.text(p.customerName, 'Customer name', 120), customerAddress: QtcMath.text(p.customerAddress, 'Customer address', 400), customerTaxId: QtcMath.text(p.customerTaxId || '', 'Customer tax ID', 30, true), placeOfSupply: QtcMath.text(p.placeOfSupply, 'Place of supply', 100), reference: QtcMath.text(p.reference || '', 'Reference', 120, true), taxMode: calculation.taxMode, lines: calculation.lines, totals: calculation.totals };
}
function createQuote_(p, ctx) {
  var requestId = token_(p.requestId), payload = JSON.stringify(normalizeQuote_(p));
  return Db.withLock_(function () {
    var existing = rows_(ctx, 'Quotes').find(function (q) { return q.requestId === requestId; });
    if (existing) {
      if (existing.payload !== payload || existing.createdBy !== ctx.email) throw error_('CONFLICT', 'That request token belongs to a different quote.');
      return { id: existing.id };
    }
    var id = 'Q-' + Utilities.getUuid();
    append_(ctx, 'Quotes', { id: id, requestId: requestId, status: 'DRAFT', payload: payload, createdBy: ctx.email, createdAt: new Date().toISOString() });
    return { id: id };
  });
}
function approveQuote_(p, ctx) {
  return Db.withLock_(function () {
    var quote = find_(rows_(ctx, 'Quotes'), p.id);
    if (quote.status !== 'DRAFT' && quote.status !== 'APPROVED') throw error_('CONFLICT', 'Quote cannot be approved.');
    if (quote.status === 'DRAFT') sheet_(ctx, 'Quotes').getRange(quote.row, 3).setValue('APPROVED');
    return { id: quote.id, status: 'APPROVED' };
  });
}
function issueInvoice_(p, ctx) {
  return Db.withLock_(function () {
    var invoices = rows_(ctx, 'Invoices');
    var existing = invoices.find(function (i) { return i.quoteId === p.id; });
    if (existing) return { id: existing.id, number: existing.number };
    var quote = find_(rows_(ctx, 'Quotes'), p.id);
    if (quote.status !== 'APPROVED') throw error_('CONFLICT', 'Approve the quote before issuing an invoice.');
    var date = today_(), company = company_();
    QtcMath.day(p.dueDate);
    if (p.dueDate < date) throw error_('VALIDATION', 'The due date cannot precede the issue date.');
    if (!company.name || !company.address) throw error_('CONFIG', 'Save the company name and address before issuing.');
    var quoteData = JSON.parse(quote.payload);
    if (quoteData.taxMode !== 'NONE' && (!company.taxId || quoteData.lines.some(function (l) { return !l.hsn; }))) throw error_('VALIDATION', 'GST invoices require your tax ID and reviewed HSN/SAC entries.');
    if (p.taxReviewed !== true) throw error_('VALIDATION', 'Confirm that tax treatment and invoice details have been reviewed.');
    var fy = QtcMath.fiscalYear(date), key = 'QTC_SEQ_' + fy, stored = props_().getProperty(key);
    if (stored && !/^\d+$/.test(stored)) throw error_('CONFIG', 'Invoice sequence is invalid.');
    var max = invoices.reduce(function (n, i) { var m = new RegExp('^INV-' + fy + '-(\\d{5})$').exec(i.number); return m ? Math.max(n, Number(m[1])) : n; }, Number(stored || 0));
    if (max >= 99999) throw error_('CONFIG', 'Invoice series exhausted. Configure a new series before continuing.');
    var number = 'INV-' + fy + '-' + String(max + 1).padStart(5, '0');
    // Reserve first: a failed append leaves a visible numbering gap, never a reused number.
    props_().setProperty(key, String(max + 1));
    var id = 'I-' + quote.id;
    var snapshot = { company: company, quote: quoteData, currency: 'INR', taxReviewedBy: ctx.email };
    append_(ctx, 'Invoices', { id: id, quoteId: quote.id, number: number, issueDate: date, dueDate: p.dueDate, snapshot: JSON.stringify(snapshot), issuedBy: ctx.email });
    // Do not update Quotes here: presence of this invoice is the conversion record.
    return { id: id, number: number };
  });
}
function invoiceViews_(ctx) {
  var receipts = rows_(ctx, 'Receipts');
  return rows_(ctx, 'Invoices').map(function (i) {
    var snapshot = JSON.parse(i.snapshot), paid = receipts.filter(function (r) { return r.invoiceId === i.id; }).reduce(function (sum, r) { return sum + Number(r.amount); }, 0);
    var total = snapshot.quote.totals.total;
    if (!Number.isSafeInteger(paid) || paid < 0 || paid > total) throw error_('CONFIG', 'Receipt ledger is inconsistent. Review it before continuing.');
    return { id: i.id, quoteId: i.quoteId, number: i.number, issueDate: i.issueDate, dueDate: i.dueDate, snapshot: snapshot, total: total, paid: paid, balance: total - paid, status: paid === total ? 'PAID' : paid ? 'PARTIAL' : 'ISSUED' };
  });
}
function recordReceipt_(p, ctx) {
  var requestId = token_(p.requestId), amount = QtcMath.money(p.amount), note = QtcMath.text(p.note || '', 'Receipt note', 160, true);
  QtcMath.day(p.date);
  if (!amount || p.date > today_()) throw error_('VALIDATION', 'Enter a positive payment and a date no later than today.');
  return Db.withLock_(function () {
    var existing = rows_(ctx, 'Receipts').find(function (r) { return r.requestId === requestId; });
    if (existing) {
      if (existing.invoiceId !== p.id || Number(existing.amount) !== amount || existing.date !== p.date || existing.receivedBy !== ctx.email || existing.note !== JSON.stringify(note)) throw error_('CONFLICT', 'That request token belongs to a different receipt.');
      return { id: existing.id };
    }
    var invoice = find_(invoiceViews_(ctx), p.id);
    if (p.date < invoice.issueDate || amount > invoice.balance) throw error_('VALIDATION', 'Payment date must follow issue date; amount cannot exceed the outstanding balance.');
    var id = 'R-' + Utilities.getUuid();
    append_(ctx, 'Receipts', { id: id, invoiceId: invoice.id, requestId: requestId, amount: amount, date: p.date, note: JSON.stringify(note), receivedBy: ctx.email });
    return { id: id };
  });
}
function saveCompany_(p) {
  var company = { name: QtcMath.text(p.name, 'Company name', 120), address: QtcMath.text(p.address, 'Company address', 400), taxId: QtcMath.text(p.taxId || '', 'Company tax ID', 30, true) };
  return Db.withLock_(function () { props_().setProperty('QTC_COMPANY', JSON.stringify(company)); return company; });
}
function list_(ctx) {
  var invoices = invoiceViews_(ctx), today = today_();
  return { today: today, role: ctx.role, company: company_(), quotes: rows_(ctx, 'Quotes').map(function (q) { return { id: q.id, status: invoices.some(function (i) { return i.quoteId === q.id; }) ? 'INVOICED' : q.status, data: JSON.parse(q.payload) }; }), invoices: invoices, aging: QtcMath.aging(invoices, today) };
}
function escapeHtml_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function invoiceHtml_(invoice) {
  var q = invoice.snapshot.quote, c = invoice.snapshot.company, e = escapeHtml_;
  var amount = function (n) { return 'INR ' + (n / 100).toFixed(2); };
  return '<!doctype html><html><head><meta charset="utf-8"><style>body{font:12px sans-serif;color:#111;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:6px;text-align:left}p{white-space:pre-wrap}</style></head><body>' +
    '<h1>Invoice ' + e(invoice.number) + '</h1><h2>' + e(c.name) + '</h2><p>' + e(c.address) + '\nTax ID: ' + e(c.taxId) + '</p><p>Bill to: ' + e(q.customerName) + '\n' + e(q.customerAddress) + '\nCustomer tax ID: ' + e(q.customerTaxId) + '\nPlace of supply: ' + e(q.placeOfSupply) + '</p><p>Issued: ' + e(invoice.issueDate) + ' | Due: ' + e(invoice.dueDate) + '\nTreatment: ' + e(q.taxMode) + ' | Reverse charge: No\nReference: ' + e(q.reference) + '</p>' +
    '<table><thead><tr><th>Description / HSN or SAC</th><th>Qty</th><th>Unit price</th><th>Taxable</th><th>GST %</th><th>Tax</th><th>Total</th></tr></thead><tbody>' + q.lines.map(function (l) { return '<tr><td>' + e(l.description) + ' / ' + e(l.hsn) + '</td><td>' + l.quantity + '</td><td>' + amount(l.rateMinor) + '</td><td>' + amount(l.taxable) + '</td><td>' + l.rateBps / 100 + '</td><td>' + amount(l.tax) + '</td><td>' + amount(l.total) + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<p>' + ['subtotal', 'cgst', 'sgst', 'utgst', 'igst', 'total'].map(function (k) { return k.toUpperCase() + ': ' + amount(q.totals[k]); }).join('\n') + '</p><p>Authorized signature: __________________</p><p>Review required statutory particulars, signature and any e-invoice registration before sending. This starter does not generate an IRN.</p></body></html>';
}
function invoicePdf_(p, ctx) {
  var invoice = find_(invoiceViews_(ctx), p.id);
  // Conversion is outside the write lock. Nothing is shared or emailed.
  var bytes = HtmlService.createHtmlOutput(invoiceHtml_(invoice)).getAs('application/pdf').getBytes();
  if (bytes.length > 2000000) throw error_('VALIDATION', 'PDF exceeds the starter download limit.');
  return { filename: invoice.number + '.pdf', mimeType: 'application/pdf', base64: Utilities.base64Encode(bytes) };
}

/** The sole data entry point; every route authenticates the active user. */
function api(action, payload) {
  var requestId = Utilities.getUuid();
  try {
    var ctx = Auth.context(), route = Object.prototype.hasOwnProperty.call(APP_ROUTES, action) ? APP_ROUTES[action] : null;
    if (!route) throw error_('NOT_FOUND', 'Unknown action.');
    Auth.require(ctx, route.role);
    return { ok: true, data: route.handler(payload || {}, ctx), requestId: requestId };
  } catch (e) {
    var known = ['VALIDATION', 'NOT_FOUND', 'FORBIDDEN', 'CONFLICT', 'BUSY', 'CONFIG'].indexOf(e.code) !== -1;
    return { ok: false, error: { code: known ? e.code : 'INTERNAL', message: known ? e.message : 'The request could not be completed. Reference: ' + requestId }, requestId: requestId };
  }
}
/** Adds only menu entries; the simple trigger never reads app data. */
function onOpen() { SpreadsheetApp.getUi().createMenu('Quote to cash').addItem('Set up this copy', 'autoSetupAllAtOnce').addItem('Open app', 'openAppPanel').addItem('User guide', 'openUserGuideModal').addToUi(); }
/** Owner-only, idempotent setup from the bound spreadsheet; no sample business rows. */
function autoSetupAllAtOnce() {
  var ctx = Auth.context(true); Auth.require(ctx, 'owner');
  return Db.withLock_(function () {
    var p = props_();
    if (p.getProperty('QTC_SCRIPT_ID') !== ScriptApp.getScriptId()) Object.keys(p.getProperties()).filter(function (k) { return k.indexOf('QTC_') === 0; }).forEach(function (k) { p.deleteProperty(k); });
    Object.keys(QTC_TABLES).forEach(function (name) {
      var sheet = ctx.ss.getSheetByName(name);
      if (!sheet) { sheet = ctx.ss.insertSheet(name); sheet.getRange(1, 1, 1, QTC_TABLES[name].length).setValues([QTC_TABLES[name]]); sheet.setFrozenRows(1); }
      sheet_(ctx, name);
    });
    p.setProperties({ QTC_SCRIPT_ID: ScriptApp.getScriptId(), QTC_SHEET_ID: ctx.ss.getId() });
    return { ok: true };
  });
}
/** Serves app chrome only; data requests authenticate separately. */
function doGet() { return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('Quote to cash').addMetaTag('viewport', 'width=device-width, initial-scale=1'); }
/** Only local, static UI assets may be included. */
function include(name) { if (name !== 'UiKit') throw error_('FORBIDDEN', 'Unknown include.'); return HtmlService.createHtmlOutputFromFile(name).getContent(); }
/** Opens the app for an authorized active user. */
function openAppPanel() { Auth.require(Auth.context(), 'viewer'); SpreadsheetApp.getUi().showModalDialog(doGet().setWidth(1100).setHeight(760), 'Quote to cash'); }
/** Static setup instructions, no business data. */
function openUserGuideModal() { SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('usersetup').setWidth(850).setHeight(650), 'Quote to cash guide'); }
