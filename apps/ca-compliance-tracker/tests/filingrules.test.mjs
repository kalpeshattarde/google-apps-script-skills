// The rules a CA practice's returns live by, on AKcelerateHQ CA Practice & Compliance Tracker (src/Code.gs,
// ComplianceModule) with in-memory Google fakes, through the same api() entry point the page uses. The clock is fixed at
// 12:00 noon on Friday 20 November 2026 in India. A month is also written into the fake sheet as Google Sheets stores
// "2026-09" typed or written by setValues: a date cell (1 September, midnight in India). Found in the pass before sale
// (v0.4.0): each test fails on v0.3.0. Local verification, not a live deployment; no message is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;
const T = Date.UTC(2026, 10, 20, 6, 30); // 12:00 noon on 20 November 2026 in Asia/Kolkata
const HTML = readFileSync(new URL('../src/Index.html', import.meta.url), 'utf8');
const pageFn = (name, next) => HTML.slice(HTML.indexOf(name), HTML.indexOf(next, HTML.indexOf(name)));

function practice() {
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.ctx.Date = FixedDate;
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'staff@example.com', role: 'editor', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const client = (o) => ok('compliance.clients.save', { record: Object.assign({ owner: 'owner@example.com', status: 'Active', phone: '+91 55500 06001', contactName: 'Meera' }, o) });
  // A monthly GST client and its two September returns: GSTR-1 due 11 Oct, GSTR-3B due 20 Oct (both overdue today).
  const september = () => {
    const c = client({ name: 'Monthly Filer', gstApplicable: true, gstFrequency: 'Monthly', gstin: '27AAAFM1111K1Z5' });
    ok('compliance.filings.generate', { period: '2026-09' });
    const rows = ok('compliance.filings.list', { clientId: c.id }).rows;
    return { c, g1: rows.find((f) => f.returnType === 'GSTR-1'), g3: rows.find((f) => f.returnType === 'GSTR-3B') };
  };
  const filing = (id) => ok('compliance.filings.list', { pageSize: 100 }).rows.find((f) => f.id === id);
  // Write a value into the fake sheet's cell, as Google Sheets would hold it.
  const cell = (sheet, id, field, iso) => env.run(`(function () {
    var sh = getSpreadsheet_().getSheetByName(${J(sheet)});
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues();
    var r = rows.findIndex(function (x) { return String(x[h.indexOf('id')]) === ${J(id)}; });
    sh.getRange(r + 2, h.indexOf(${J(field)}) + 1).setValue(new Date(${J(iso)}));
    Db.invalidate_(${J(sheet)});
  })()`);
  return { env, api, ok, client, september, filing, cell, as: (u) => { user = u; } };
}

test('+ Manual Filing creates the return (ITR, audit, ROC) with its own due date, its checklist, never twice; no due date is made up', () => {
  const p = practice();
  const c = p.client({ name: 'Iyer Family Trust', gstApplicable: false });
  const r = p.api('compliance.filings.save', { record: { clientId: c.id, returnType: 'ITR', period: 'AY 2026-27', dueDate: '2026-12-31', feeAmount: 5000 } });
  assert.equal(r.ok, true, 'the page\'s "+ Manual Filing" failed: ' + J(r.error));
  assert.deepEqual([r.data.status, r.data.period, r.data.dueDate, Number(r.data.feeAmount), r.data.feeStatus, r.data.owner],
    ['Pending docs', 'AY 2026-27', '2026-12-31', 5000, 'Unbilled', 'owner@example.com']);
  assert.equal(p.ok('compliance.checklist.get', { filingId: r.data.id }).items.length, 5, 'the ITR checklist');

  const again = p.api('compliance.filings.save', { record: { clientId: c.id, returnType: 'ITR', period: 'AY 2026-27', dueDate: '2026-12-31' } });
  assert.equal(again.ok, false, 'the same return twice');
  assert.equal(again.error.code, 'CONFLICT');
  assert.match(again.error.message, new RegExp(r.data.id), 'the message names the return on file');

  const noDue = p.api('compliance.filings.save', { record: { clientId: c.id, returnType: 'Tax Audit', period: 'FY 2025-26' } });
  assert.equal(noDue.ok, false, 'a statutory due date is never made up');
  assert.equal(noDue.error.code, 'VALIDATION');
  const noClient = p.api('compliance.filings.save', { record: { clientId: 'nobody', returnType: 'ITR', period: 'AY 2026-27', dueDate: '2026-12-31' } });
  assert.equal(noClient.ok, false, 'a return for a client not on file');

  const modal = pageFn('function manualFilingModal', 'async function checklistModal');
  assert.doesNotMatch(modal, /value:after\(/, 'the page prefilled a due date 30 days out');
  assert.doesNotMatch(modal, /periodKey/, 'the server builds the key that stops a return twice');
});

test('a month in the sheet is a date cell: the list filter, the labels, the chase list, WhatsApp and the briefings still read "Sep 2026"', () => {
  const p = practice();
  const { g1, g3 } = p.september();
  for (const f of [g1, g3]) p.cell('Filings', f.id, 'period', '2026-08-31T18:30:00.000Z'); // 1 Sep 2026, midnight in India

  const list = p.ok('compliance.filings.list', { period: '2026-09' });
  assert.equal(list.total, 2, 'the month filter still finds them');
  assert.deepEqual(list.rows.map((f) => [f.period, f.periodLabel]), [['2026-09', 'Sep 2026'], ['2026-09', 'Sep 2026']]);
  assert.deepEqual(p.ok('compliance.chase.list', {}).rows[0].filings.map((f) => f.periodLabel), ['Sep 2026', 'Sep 2026']);
  assert.deepEqual(p.ok('compliance.dashboard', {}).overdueList.map((f) => f.period), ['2026-09', '2026-09']);

  const wa = p.ok('compliance.whatsapp', { filingId: g1.id, type: 'docs' });
  assert.match(wa.text, /GSTR-1 \(Sep 2026\)/);
  assert.doesNotMatch(wa.text, /T18:30|2026-08-31/);

  const bodies = JSON.parse(J(p.env.run(`(function () {
    var sent = [];
    NotificationsModule.notify = function (to, kind, o) { sent.push(o.body); return {}; };
    complianceDailyDigest_();
    return sent;
  })()`)));
  assert.equal(bodies.length, 1, 'the owner\'s morning briefing');
  assert.match(bodies[0], /GSTR-1 \(Sep 2026\)/);
  assert.doesNotMatch(bodies[0], /T18:30/);
  for (const id of ['deadlines-week', 'fees-to-bill']) {
    const line = p.env.run(`APP_AUTOMATIONS.filter(function (a) { return a.id === ${J(id)}; })[0].watch.line(Db.all('Filings')[0], -40, '2026-10-11')`);
    assert.match(line, /GSTR-(1|3B) Sep 2026/, id + ': ' + line);
  }
  assert.doesNotMatch(p.env.run(`APP_AUTOMATIONS[0].description`), /documents to chase|fees to bill/, 'the briefing lists neither');
});

test('a filed return is locked: staff cannot move it back or change what was filed, but can bill and collect its fee', () => {
  const p = practice();
  const { g1 } = p.september();
  p.ok('compliance.filings.move', { id: g1.id, to: 'Filed', ackNumber: 'AA2709260012345', filedAt: '2026-10-10' });

  p.as('staff@example.com');
  for (const to of ['Pending docs', 'Ready to file', 'Cancelled']) {
    const back = p.api('compliance.filings.move', { id: g1.id, to });
    assert.equal(back.ok, false, 'staff moved a filed return to ' + to);
    assert.equal(back.error.code, 'FORBIDDEN');
  }
  // The page's edit form sends every field: what was filed stays the same, only the fee changes.
  const f = p.filing(g1.id);
  const form = (o) => Object.assign({ dueDate: f.dueDate, taxPayable: String(f.taxPayable || 0), challanRef: f.challanRef || '', ackNumber: f.ackNumber, feeAmount: '3500', feeStatus: 'Billed', feeReceiptRef: '', notes: '' }, o);
  const bill = p.api('compliance.filings.save', { id: g1.id, record: form({}) });
  assert.equal(bill.ok, true, 'staff could not bill the fee of a filed return: ' + J(bill.error));
  assert.deepEqual([Number(bill.data.feeAmount), bill.data.feeStatus], [3500, 'Billed']);
  const paid = p.ok('compliance.filings.save', { id: g1.id, record: form({ feeStatus: 'Paid', feeReceiptRef: 'UPI 4455' }) });
  assert.deepEqual([paid.feeStatus, paid.feeReceiptRef], ['Paid', 'UPI 4455']);
  for (const change of [{ ackNumber: 'AA0000000000000' }, { dueDate: '2026-10-31' }, { taxPayable: '900' }]) {
    const r = p.api('compliance.filings.save', { id: g1.id, record: form(change) });
    assert.equal(r.ok, false, 'staff changed a filed return: ' + J(change));
    assert.equal(r.error.code, 'FORBIDDEN');
  }

  p.as('owner@example.com');
  assert.equal(p.ok('compliance.filings.move', { id: g1.id, to: 'Ready to file' }).status, 'Ready to file', 'an admin can reopen it');
});

test('the dashboard\'s "Update" form gets the whole return: saving it does not wipe the fee, challan or notes', () => {
  const p = practice();
  const { g1 } = p.september();
  p.ok('compliance.filings.save', { id: g1.id, record: { feeAmount: '2500', challanRef: 'CIN2610110001', notes: 'Client travels in October' } });
  const row = p.ok('compliance.dashboard', {}).overdueList.find((f) => f.id === g1.id);
  assert.deepEqual([Number(row.feeAmount), row.feeStatus, row.challanRef, row.notes], [2500, 'Unbilled', 'CIN2610110001', 'Client travels in October'],
    'the edit form opened from the dashboard starts from these values and saves them back');
});

test('money and days: a billed fee has an amount; negative amounts are refused, not turned into 0; nothing is filed tomorrow', () => {
  const p = practice();
  const { g1 } = p.september();
  for (const [record, why] of [
    [{ feeStatus: 'Billed' }, 'a fee billed with no amount'],
    [{ feeAmount: '-500' }, 'a negative fee'],
    [{ feeAmount: 'abc' }, 'a fee that is not a number'],
    [{ taxPayable: '-1' }, 'a negative tax']
  ]) {
    const r = p.api('compliance.filings.save', { id: g1.id, record });
    assert.equal(r.ok, false, why + ' was accepted');
    assert.equal(r.error.code, 'VALIDATION', why);
  }
  assert.equal(Number(p.filing(g1.id).feeAmount), 0);

  const tomorrow = p.api('compliance.filings.move', { id: g1.id, to: 'Filed', ackNumber: 'AA2709260012345', filedAt: '2026-11-21' });
  assert.equal(tomorrow.ok, false, 'filed tomorrow');
  assert.equal(tomorrow.error.code, 'VALIDATION');
  assert.equal(p.ok('compliance.filings.move', { id: g1.id, to: 'Filed', ackNumber: 'AA2709260012345', filedAt: '2026-11-20' }).filedAt, '2026-11-20');
});

test('WhatsApp says only what is true: no "filed" text before the return is filed, no ₹0 tax request, no chase when nothing is missing', () => {
  const p = practice();
  const { g1, g3 } = p.september();

  for (const [type, why] of [['arn', 'a "successfully filed" message for a return not filed'], ['challan', 'a tax request with no tax payable']]) {
    const r = p.api('compliance.whatsapp', { filingId: g1.id, type });
    assert.equal(r.ok, false, why);
    assert.equal(r.error.code, 'VALIDATION', why);
  }
  const docs = p.ok('compliance.whatsapp', { filingId: g1.id, type: 'docs' });
  assert.match(docs.text, /due on 11 Oct\b/, 'the due day in words');
  assert.doesNotMatch(docs.text, /2026-10-11/);

  for (const it of p.ok('compliance.checklist.get', { filingId: g1.id }).items) p.ok('compliance.checklist.toggle', { id: it.id });
  const none = p.api('compliance.whatsapp', { filingId: g1.id, type: 'docs' });
  assert.equal(none.ok, false, 'a "pending documents" chase with every document in');

  p.ok('compliance.filings.move', { id: g1.id, to: 'Filed', ackNumber: 'AA2709260012345', filedAt: '2026-11-18' });
  const arn = p.ok('compliance.whatsapp', { filingId: g1.id });
  assert.equal(arn.type, 'arn');
  assert.match(arn.text, /AA2709260012345/);
  assert.match(arn.text, /18 Nov/);
  assert.doesNotMatch(arn.text, /signed acknowledgement receipt|on record/i, 'the app holds no signed receipt');

  p.ok('compliance.filings.save', { id: g3.id, record: { taxPayable: '45000' } });
  const challan = p.ok('compliance.whatsapp', { filingId: g3.id, type: 'challan' });
  assert.match(challan.text, /₹45,000/);
  assert.match(challan.text, /20 Oct\b/);

  const modal = pageFn('function whatsappChaseModal', 'function moveFilingModal');
  assert.doesNotMatch(modal.slice(modal.indexOf('.catch')), /gentle reminder|Dear /, 'on a refusal the page drafted a message of its own');
});
