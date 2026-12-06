// Statutory due dates, returns by each client's filing frequency, and the chase list, in AKcelerateHQ CA Practice &
// Compliance Tracker (src/Code.gs, ComplianceModule), on in-memory fakes through the same api() entry point the
// page uses. Local verification, not a live deployment. The dates are the standard ones, before any extension.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function practice() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const client = (o) => ok('compliance.clients.save', { record: Object.assign({ owner: 'owner@example.com', status: 'Active', phone: '+91 55500 06001' }, o) });
  const due = (type, period, c) => env.run(`ComplianceModule.computeDueDate_(${J(type)}, ${J(period)}, ${J(c || null)})`);
  return { env, api, ok, client, due, as: (u) => { user = u; } };
}

test('due dates: monthly and quarterly GST by state, and every TDS quarter, all real days', () => {
  const p = practice();
  assert.equal(p.due('GSTR-1', '2026-10'), '2026-11-11');
  assert.equal(p.due('GSTR-3B', '2026-10'), '2026-11-20');
  assert.equal(p.due('GSTR-3B', '2026-12'), '2027-01-20', 'December rolls into the next year');
  const maharashtra = { gstFrequency: 'QRMP', gstin: '27AAAFN1234K1Z5' };
  const delhi = { gstFrequency: 'QRMP', gstin: '07AABCU9603R1ZM' };
  assert.equal(p.due('GSTR-1', '2026-09', maharashtra), '2026-10-13', 'quarterly GSTR-1: the 13th');
  assert.equal(p.due('GSTR-3B', '2026-09', maharashtra), '2026-10-22', 'quarterly GSTR-3B in Maharashtra: the 22nd');
  assert.equal(p.due('GSTR-3B', '2026-09', delhi), '2026-10-24', 'quarterly GSTR-3B in Delhi: the 24th');
  assert.deepEqual(['2026-03', '2026-06', '2026-09', '2026-12'].map((m) => p.due('TDS-26Q', m)),
    ['2026-05-31', '2026-07-31', '2026-10-31', '2027-01-31'], 'Jan-Mar is due 31 May (it used to say 31 April)');
  assert.equal(p.due('TDS-26Q', '2026-11'), '2027-01-31', 'a month inside a quarter gets its quarter\'s date');
  for (const m of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']) {
    for (const t of ['GSTR-1', 'GSTR-3B', 'TDS-26Q']) {
      const d = p.due(t, '2026-' + m, delhi);
      assert.equal(new Date(d + 'T00:00:00Z').toISOString().slice(0, 10), d, t + ' 2026-' + m + ' is a real day: ' + d);
    }
  }
});

test('returns follow each client\'s frequency: monthly every month, quarterly only at the quarter\'s end, none when GST does not apply', () => {
  const p = practice();
  const monthly = p.client({ name: 'Monthly Filer', gstApplicable: true, gstFrequency: 'Monthly', gstin: '27AAAFM1111K1Z5' });
  const qrmp = p.client({ name: 'QRMP Filer', gstApplicable: true, gstFrequency: 'QRMP', gstin: '07AABCQ2222R1ZM', tdsApplicable: true });
  p.client({ name: 'No GST', gstApplicable: true, gstFrequency: 'None', tdsApplicable: true });
  const filings = () => JSON.parse(J(p.env.run("Db.all('Filings')")));
  const of = (c) => filings().filter((f) => f.clientId === c.id).map((f) => f.returnType + ' ' + p.env.run(`ComplianceModule.toDayString_(${J(f.dueDate)})`)).sort();

  const oct = p.ok('compliance.filings.generate', { period: '2026-10' });
  assert.deepEqual([oct.created, oct.quarterlyClientsNotDue], [2, 1], 'October: the monthly filer only; the QRMP filer files at the quarter\'s end');
  assert.deepEqual(of(qrmp), []);
  const dec = p.ok('compliance.filings.generate', { period: '2026-12' });
  assert.equal(dec.created, 6, 'December: monthly GST (2), QRMP GST (2), TDS for the two TDS clients (2)');
  assert.deepEqual(of(qrmp), ['GSTR-1 2027-01-13', 'GSTR-3B 2027-01-24', 'TDS-26Q 2027-01-31']);
  assert.deepEqual(of(monthly), ['GSTR-1 2026-11-11', 'GSTR-1 2027-01-11', 'GSTR-3B 2026-11-20', 'GSTR-3B 2027-01-20']);
  assert.equal(p.ok('compliance.filings.generate', { period: '2026-12' }).created, 0, 'never twice');
  assert.match(p.api('compliance.filings.generate', { period: '2026-Q3' }).error.message, /Choose a month/);
  assert.match(p.api('compliance.filings.generate', { period: '2026-13' }).error.message, /Choose a month/);
});

test('chase list: what each client still owes, soonest first; one WhatsApp lists it all in the practice\'s name', () => {
  const p = practice();
  p.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample & Co, Chartered Accountants')");
  const a = p.client({ name: 'Alpha Traders', contactName: 'Asha', gstApplicable: true, gstFrequency: 'Monthly', gstin: '27AAAFA1111K1Z5', phone: '55500 06011' });
  const b = p.client({ name: 'Beta Foods', gstApplicable: false, tdsApplicable: true });
  p.ok('compliance.filings.generate', { period: '2026-12' });

  let rows = p.ok('compliance.chase.list').rows;
  assert.deepEqual(rows.map((r) => r.name), ['Alpha Traders', 'Beta Foods'], 'Alpha first: its first return is due 11 Jan, Beta\'s 31 Jan');
  assert.deepEqual(rows[1].filings.map((f) => [f.returnType, f.periodLabel]), [['TDS-26Q', 'Oct–Dec 2026']], 'a TDS return covers a quarter');
  const alpha = rows[0];
  assert.deepEqual(alpha.filings.map((f) => f.periodLabel), ['Dec 2026', 'Dec 2026']);
  assert.deepEqual(alpha.filings.map((f) => [f.returnType, f.dueDate]), [['GSTR-1', '2027-01-11'], ['GSTR-3B', '2027-01-20']]);
  assert.equal(alpha.missingCount, 7);

  // Received documents leave the list; a filed return leaves it altogether.
  const items = JSON.parse(J(p.env.run("Db.all('ChecklistItems')")));
  const gstr1 = JSON.parse(J(p.env.run("Db.all('Filings')"))).find((f) => f.clientId === a.id && f.returnType === 'GSTR-1');
  items.filter((it) => it.filingId === gstr1.id).forEach((it) => p.ok('compliance.checklist.toggle', { id: it.id }));
  rows = p.ok('compliance.chase.list').rows;
  assert.deepEqual(rows[0].filings.map((f) => f.returnType), ['GSTR-3B']);

  const w = p.ok('compliance.chase.whatsapp', { clientId: a.id });
  assert.equal(w.phone, '915550006011');
  assert.match(w.text, /^Dear Asha,\n\nSample & Co, Chartered Accountants needs these documents for Alpha Traders to file on time:/);
  assert.match(w.text, /\*GSTR-3B \(Dec 2026\)\*, due 20 Jan \(in \d+ days?\)|\*GSTR-3B \(Dec 2026\)\*, due 20 Jan \((today|overdue)\)/);
  assert.match(w.text, /- Bank Statement/);
  assert.doesNotMatch(w.text, /AKcelerateHQ|Sales Invoices/, 'no product name; nothing already received');
  assert.equal(w.url, 'https://wa.me/915550006011?text=' + encodeURIComponent(w.text));
  assert.ok(p.ok('compliance.chase.list').rows.find((r) => r.clientId === a.id).lastChasedAt, 'the chase is recorded');

  p.as('viewer@example.com');
  assert.equal(p.api('compliance.chase.whatsapp', { clientId: b.id }).error.code, 'FORBIDDEN');
  assert.equal(p.api('compliance.chase.list').ok, true, 'a viewer can see the list');
});
