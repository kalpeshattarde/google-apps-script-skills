/* Quote-to-cash arithmetic shared by the static mockup and generated Day 6 Math.gs.
 * Kit conventions: INR integer paise, whole-unit quantities, per-line half-up tax,
 * residual paise assigned to the second component of a split tax. Rates are inputs.
 * No tax classification, export eligibility or compliance determination is performed.
 */
var QtcMath = (function () {
  'use strict';
  function invalid(message) { var e = new Error(message); e.code = 'VALIDATION'; throw e; }
  function text(value, label, max, optional) {
    if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f]/.test(value)) invalid(label + ' is invalid.');
    var s = value.trim();
    if (!optional && !s) invalid(label + ' is required.');
    return s;
  }
  function money(value, label) {
    var s = String(value);
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) invalid((label || 'Amount') + ' must be non-negative with at most two decimals.');
    var parts = s.split('.');
    return Number(parts[0]) * 100 + Number(((parts[1] || '') + '00').slice(0, 2));
  }
  function day(value) {
    if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) invalid('Use a date between 2000 and 2099 in YYYY-MM-DD form.');
    var ms = Date.parse(value + 'T00:00:00Z');
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) invalid('Date does not exist.');
    return ms / 86400000;
  }
  function calculate(p) {
    if (!p || !['INTRA_SGST', 'INTRA_UTGST', 'INTER', 'NONE'].includes(p.taxMode)) invalid('Choose tax treatment.');
    if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 20) invalid('Use 1 to 20 line items.');
    var totals = { subtotal: 0, cgst: 0, sgst: 0, utgst: 0, igst: 0, tax: 0, total: 0 };
    var lines = p.lines.map(function (l) {
      if (!l || !Number.isInteger(Number(l.quantity)) || Number(l.quantity) < 1 || Number(l.quantity) > 10000) invalid('Quantity must be a whole number from 1 to 10,000.');
      var quantity = Number(l.quantity), rateMinor = money(l.rate, 'Unit price'), rateBps = money(l.taxRate, 'Tax rate');
      if (rateBps > 10000 || (p.taxMode === 'NONE' && rateBps !== 0)) invalid('Tax rate must be 0–100%; use zero with No GST.');
      var taxable = quantity * rateMinor;
      if (taxable > 1000000000) invalid('Line value exceeds the starter limit of INR 10,000,000.');
      var tax = Math.floor((taxable * rateBps + 5000) / 10000);
      var first = p.taxMode.indexOf('INTRA_') === 0 ? Math.floor(tax / 2) : 0;
      var result = { description: text(l.description, 'Description', 200), hsn: text(l.hsn || '', 'HSN/SAC', 16, true), quantity: quantity, rateMinor: rateMinor, rateBps: rateBps, taxable: taxable, cgst: first, sgst: p.taxMode === 'INTRA_SGST' ? tax - first : 0, utgst: p.taxMode === 'INTRA_UTGST' ? tax - first : 0, igst: p.taxMode === 'INTER' ? tax : 0, tax: tax, total: taxable + tax };
      totals.subtotal += taxable;
      ['cgst', 'sgst', 'utgst', 'igst', 'tax', 'total'].forEach(function (k) { totals[k] += result[k]; });
      return result;
    });
    return { taxMode: p.taxMode, lines: lines, totals: totals };
  }
  function aging(invoices, today) {
    var now = day(today);
    var buckets = ['Current', '1–30 days', '31–60 days', '61–90 days', 'Over 90 days'].map(function (label) { return { label: label, count: 0, amount: 0 }; });
    invoices.forEach(function (inv) {
      if (!Number.isSafeInteger(inv.balance) || inv.balance < 0) invalid('Invalid invoice balance.');
      if (!inv.balance) return;
      var overdue = now - day(inv.dueDate);
      var index = overdue <= 0 ? 0 : overdue <= 30 ? 1 : overdue <= 60 ? 2 : overdue <= 90 ? 3 : 4;
      buckets[index].count++; buckets[index].amount += inv.balance;
    });
    return buckets;
  }
  function fiscalYear(date) {
    day(date);
    var year = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
    return String(year).slice(-2) + String(year + 1).slice(-2);
  }
  return { text: text, money: money, day: day, calculate: calculate, aging: aging, fiscalYear: fiscalYear };
})();
