// Enquiry, quotation and follow-up tests for AKcelerateHQ Enquiry & Quote Tracker (src/Code.gs → EnquiriesModule) on
// in-memory fakes of Google services. Local verification only: no real Sheet, WhatsApp or e-mail is involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const J = JSON.stringify;

function env(user = 'owner@example.com') {
  const holder = { user };
  const e = loadGs(FILES, { activeUser: () => holder.user, effectiveUser: () => 'owner@example.com' });
  e.run('setupDatabase()');
  e.as = (u) => { holder.user = u; };
  e.api = (route, payload) => e.run(`JSON.parse(JSON.stringify(api(${J(route)}, ${J(payload || {})})))`);
  e.ok = (route, payload) => {
    const r = e.api(route, payload);
    assert.equal(r.ok, true, route + ': ' + J(r.error));
    return r.data;
  };
  e.product = (name, rate, gstRate = 18, unit = 'pcs') => e.run(`Db.create('Products', { name: ${J(name)}, rate: ${rate}, gstRate: ${gstRate}, unit: ${J(unit)} }).id`);
  e.enquiry = (extra = {}) => e.ok('enquiries.create', { source: 'IndiaMART', buyerName: 'Rohit Agarwal', company: 'Greenleaf Organics', phone: '+91 55510 00001', city: 'Indore', product: 'Corrugated box', quantity: 5000, unit: 'pcs', requirement: '3-ply boxes, 5000 pcs', ...extra });
  return e;
}

test('enquiries.create: number, owner = creator, customer saved by phone, validation', () => {
  const e = env();
  const a = e.enquiry();
  assert.equal(a.number, 'ENQ-00001');
  assert.equal(a.status, 'New');
  assert.equal(a.owner, 'owner@example.com');
  assert.equal(a.priority, 'Warm');
  const b = e.enquiry({ phone: '5551000001', source: 'TradeIndia' });
  assert.equal(b.number, 'ENQ-00002');
  assert.equal(b.customerId, a.customerId, 'the same buyer by phone is one customer');
  assert.equal(e.run("Db.all('Customers')[0].name"), 'Greenleaf Organics', 'B2B: the customer is the company');
  for (const [payload, field] of [
    [{ requirement: '' }, 'requirement'],
    [{ phone: '', email: '' }, 'phone'],
    [{ source: 'Fax' }, 'source'],
    [{ receivedAt: '2999-01-01T10:00' }, 'receivedAt'],
    [{ owner: 'stranger@example.com' }, 'owner'],
  ]) {
    const r = e.api('enquiries.create', { source: 'IndiaMART', buyerName: 'X', phone: '+91 55510 00009', requirement: 'Y', ...payload });
    assert.equal(r.ok, false, J(payload));
    assert.ok(r.error.details && r.error.details[field], field + ': ' + J(r.error));
  }
  assert.equal(e.run("Db.all('Enquiries').length"), 2, 'nothing written by refused enquiries');
});

test('first contact stops the response clock once; notes do not count; follow-up date', () => {
  const e = env();
  const received = new Date(Date.now() - 90 * 60000).toISOString();
  const a = e.enquiry({ receivedAt: received });
  const n = e.ok('enquiries.log', { id: a.id, type: 'Note', summary: 'Looked up their website' });
  assert.equal(n.status, 'New', 'a note is not contact');
  assert.ok(!n.firstContactAt, 'no first contact yet');
  const c = e.ok('enquiries.log', { id: a.id, type: 'Call', summary: 'Spoke, wants printed boxes', nextFollowUp: '2026-12-01' });
  assert.equal(c.status, 'Contacted');
  assert.ok(c.responseMinutes >= 89 && c.responseMinutes <= 91, 'about 90 minutes: ' + c.responseMinutes);
  assert.match(c.nextFollowUp, /^2026-1[12]-/);
  const again = e.ok('enquiries.log', { id: a.id, type: 'WhatsApp', summary: 'Sent photos' });
  assert.equal(again.responseMinutes, c.responseMinutes, 'the clock stops at the first contact');
  assert.equal(e.api('enquiries.log', { id: a.id, type: 'Call', summary: '' }).ok, false);
  const full = e.ok('enquiries.get', { id: a.id });
  assert.deepEqual(full.activities.map(x => x.type), ['WhatsApp', 'Call', 'Note', 'Note'], 'newest first');
});

test('quotations: server totals, CGST+SGST or IGST, freight, validity; draft edits; send → Quoted + follow-up', () => {
  const e = env();
  const box = e.product('5-ply box', 38, 18);
  const paper = e.product('Kraft paper', 62, 12, 'kg');
  const a = e.enquiry();
  const q = e.ok('quotes.save', { enquiryId: a.id, lines: [{ productId: box, qty: 2000 }, { productId: paper, qty: 150.5, rate: 60 }, { name: 'Printing plate', qty: 1, rate: 2500, gstRate: 18, hsn: '8442' }], freight: 1500 });
  assert.equal(q.label, 'QT-00001');
  assert.equal(q.status, 'Draft');
  assert.equal(q.subtotal, 76000 + 9030 + 2500);
  assert.equal(q.gstTotal, 13680 + 1083.6 + 450);
  assert.equal(q.total, 87530 + 15213.6 + 1500);
  assert.equal(q.lines[0].unit, 'pcs', 'unit and rate come from the product');
  assert.match(q.paymentTerms, /advance/, 'default payment terms');
  const valid = Math.round((Date.parse(q.validUntil) - Date.parse(q.quoteDate)) / 86400000);
  assert.equal(valid, 15, 'valid 15 days by default');
  let html = e.ok('quotes.get', { id: q.id }).html;
  assert.match(html, /CGST 9% on ₹78,500/);
  assert.match(html, /SGST 6% on ₹9,030/);
  const edited = e.ok('quotes.save', { id: q.id, lines: [{ productId: box, qty: 1000 }], freight: 0, interState: true });
  assert.equal(edited.total, 44840);
  html = e.ok('quotes.get', { id: q.id }).html;
  assert.match(html, /IGST 18% on ₹38,000/);
  assert.doesNotMatch(html, /CGST/);
  assert.match(html, /Rupees Forty-Four Thousand Eight Hundred Forty Only/);
  const sent = e.ok('quotes.markSent', { id: q.id });
  assert.equal(sent.status, 'Sent');
  const after = e.ok('enquiries.get', { id: a.id });
  assert.equal(after.status, 'Quoted');
  assert.ok(after.firstContactAt, 'sending a quotation is a first contact');
  assert.ok(after.nextFollowUp, 'follow-up set 2 days later');
  assert.equal(e.api('quotes.save', { id: q.id, lines: [{ productId: box, qty: 1 }] }).ok, false, 'a sent quotation never changes');
  for (const bad of [[], [{ name: '', qty: 1, rate: 1 }], [{ name: 'X', qty: 0, rate: 1 }], [{ name: 'X', qty: 1, rate: 1, gstRate: 50 }]]) {
    assert.equal(e.api('quotes.save', { enquiryId: a.id, lines: bad }).ok, false, J(bad));
  }
});

test('revisions keep the number, supersede the earlier one, move the enquiry to Negotiation; accept wins it', () => {
  const e = env();
  const box = e.product('Box', 100, 18);
  const a = e.enquiry();
  const q = e.ok('quotes.save', { enquiryId: a.id, lines: [{ productId: box, qty: 10 }] });
  assert.equal(e.api('quotes.revise', { id: q.id }).ok, false, 'a draft cannot be revised');
  e.ok('quotes.markSent', { id: q.id });
  const r1 = e.ok('quotes.revise', { id: q.id });
  assert.equal(r1.label, 'QT-00001-R1');
  assert.equal(r1.status, 'Draft');
  assert.equal(e.ok('enquiries.get', { id: a.id }).status, 'Negotiation');
  assert.equal(e.api('quotes.revise', { id: q.id }).ok, false, 'one draft revision at a time');
  e.ok('quotes.save', { id: r1.id, lines: [{ productId: box, qty: 10, rate: 90 }] });
  e.ok('quotes.markSent', { id: r1.id });
  const quotes = e.ok('enquiries.get', { id: a.id }).quotes;
  assert.deepEqual(quotes.map(x => x.label + ':' + x.status), ['QT-00001-R1:Sent', 'QT-00001:Superseded']);
  assert.equal(e.api('quotes.setStatus', { id: q.id, to: 'Accepted' }).ok, false, 'a superseded revision cannot be accepted');
  e.ok('quotes.setStatus', { id: r1.id, to: 'Accepted' });
  const won = e.ok('enquiries.get', { id: a.id });
  assert.equal(won.status, 'Won');
  assert.equal(won.wonValue, 1062, '10 × 90 + 18% GST');
  assert.ok(!won.nextFollowUp, 'follow-up cleared when won');
});

test('won / lost / junk rules, reopen, assignment and follow-up dates', () => {
  const e = env();
  e.run("Db.create('Users', { email: 'sales@example.com', role: 'editor', active: true })");
  e.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const a = e.enquiry();
  assert.equal(e.api('enquiries.setStatus', { id: a.id, to: 'Won' }).error.details.value, 'Required.', 'no quotation: the value is asked for');
  assert.equal(e.api('enquiries.setStatus', { id: a.id, to: 'Lost', reason: 'Because' }).ok, false, 'a known reason');
  const lost = e.ok('enquiries.setStatus', { id: a.id, to: 'Lost', reason: 'Price too high' });
  assert.equal(lost.lostReason, 'Price too high');
  assert.ok(lost.closedAt);
  assert.equal(e.api('enquiries.setStatus', { id: a.id, to: 'Won', value: 10 }).ok, false, 'closed: only reopen');
  assert.equal(e.api('enquiries.followUp', { id: a.id, date: '2026-12-01' }).ok, false, 'no follow-up on a closed enquiry');
  const reopened = e.ok('enquiries.setStatus', { id: a.id, to: 'Contacted' });
  assert.equal(reopened.lostReason, '');
  assert.equal(reopened.closedAt, null);
  const won = e.ok('enquiries.setStatus', { id: a.id, to: 'Won', value: 25000 });
  assert.equal(won.wonValue, 25000);
  const b = e.enquiry();
  assert.equal(e.ok('enquiries.assign', { id: b.id, owner: 'sales@example.com' }).owner, 'sales@example.com');
  assert.equal(e.api('enquiries.assign', { id: b.id, owner: 'viewer@example.com' }).ok, false, 'viewers cannot own enquiries');
  assert.equal(e.ok('enquiries.assign', { id: b.id, owner: '' }).owner, '');
  assert.match(e.ok('enquiries.followUp', { id: b.id, date: '2026-12-05' }).nextFollowUp, /^2026-12-0/);
  assert.equal(e.ok('enquiries.followUp', { id: b.id, date: '' }).nextFollowUp, null, 'cleared');
  assert.deepEqual(e.ok('enquiries.owners').map(o => o.email).sort(), ['owner@example.com', 'sales@example.com']);
});

test('amount in words (Indian numbering) and the quotation page escapes everything', () => {
  const e = env();
  const words = (n) => e.run(`EnquiriesModule.amountInWords_(${n})`);
  assert.equal(words(123456789.5), 'Rupees Twelve Crore Thirty-Four Lakh Fifty-Six Thousand Seven Hundred Eighty-Nine and Fifty Paise Only');
  assert.equal(words(100000), 'Rupees One Lakh Only');
  assert.equal(words(0.29), 'Rupees Zero and Twenty-Nine Paise Only');
  assert.equal(words(1015), 'Rupees One Thousand Fifteen Only');
  const a = e.enquiry({ company: '<script>alert(1)</script>', buyerName: 'A "quoted" name' });
  const q = e.ok('quotes.save', { enquiryId: a.id, lines: [{ name: '<img src=x onerror=alert(1)>', qty: 1, rate: 10 }], notes: '</p><script>x</script>' });
  const html = e.ok('quotes.get', { id: q.id }).html;
  assert.doesNotMatch(html, /<script>|<img src=x/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /This is a quotation, not a tax invoice/);
  assert.match(html, /Your business name \(set it in Store settings\)/);
  e.ok('settings.save', { values: { businessName: 'Shree Packaging', companyAddress: 'Plot 12, MIDC Bhosari, Pune', taxId: '27ABCDE1234F1Z5' } });
  e.ok('quotes.settings.save', { values: { phone: '+91 55510 09999', paymentTerms: '100% advance' } });
  const html2 = e.ok('quotes.get', { id: q.id }).html;
  assert.match(html2, /Shree Packaging/);
  assert.match(html2, /GSTIN: 27ABCDE1234F1Z5/);
  assert.match(html2, /\+91 55510 09999/);
  assert.equal(e.ok('quotes.settings.get').paymentTerms, '100% advance');
  assert.equal(e.api('quotes.settings.save', { values: { validDays: 'ten' } }).ok, false);
  assert.equal(e.api('quotes.settings.save', { values: { bogus: '1' } }).ok, false);
});

test('dashboard: unanswered and late, response time, win rate and value by source, lost reasons, products', () => {
  const e = env();
  const old = (min) => new Date(Date.now() - min * 60000).toISOString();
  const late = e.enquiry({ receivedAt: old(120) });
  e.enquiry({ receivedAt: old(10), source: 'TradeIndia', product: 'Stretch film' });
  const w = e.enquiry({ receivedAt: old(60), source: 'IndiaMART' });
  e.ok('enquiries.log', { id: w.id, type: 'Call', summary: 'ok' });
  e.ok('enquiries.setStatus', { id: w.id, to: 'Won', value: 50000 });
  const l = e.enquiry({ receivedAt: old(30), source: 'JustDial', product: 'corrugated box ' });
  e.ok('enquiries.log', { id: l.id, type: 'WhatsApp', summary: 'ok' });
  e.ok('enquiries.setStatus', { id: l.id, to: 'Lost', reason: 'Bought elsewhere' });
  const d = e.ok('enquiries.dashboard');
  assert.equal(d.total, 4);
  assert.equal(d.awaitingReply, 2);
  assert.equal(d.lateReply, 1, 'only the one older than an hour');
  assert.equal(d.avgResponseMinutes, 45, '(60 + 30) / 2');
  assert.equal(d.winRate, 50);
  assert.equal(d.wonThisMonth, 1);
  assert.equal(d.wonValueThisMonth, 50000);
  const im = d.bySource.find(s => s.source === 'IndiaMART');
  assert.deepEqual([im.enquiries, im.won, im.winRate, im.wonValue], [2, 1, 100, 50000]);
  assert.deepEqual(d.lostReasons, [{ reason: 'Bought elsewhere', count: 1 }]);
  assert.deepEqual(d.topProducts[0], { product: 'Corrugated box', count: 3 }, 'grouped case-insensitively');
  void late;
});

test('daily digest: once a day; each owner their own; unassigned go to admins; nothing when nothing is due', () => {
  const e = env();
  assert.equal(e.run('enquiryFollowupReminders().reason'), 'nothing_to_do');
  e.run("Db.create('Users', { email: 'sales@example.com', role: 'editor', active: true })");
  const a = e.enquiry();
  e.ok('enquiries.assign', { id: a.id, owner: 'sales@example.com' });
  const b = e.enquiry();
  e.ok('enquiries.assign', { id: b.id, owner: '' });
  const c = e.enquiry();
  e.ok('enquiries.log', { id: c.id, type: 'Call', summary: 'x', nextFollowUp: '2099-01-01' });
  const r = e.run('JSON.parse(JSON.stringify(enquiryFollowupReminders()))');
  assert.equal(r.sent, 2);
  assert.equal(r.unassigned, 1);
  const inbox = e.run("JSON.parse(JSON.stringify(Db.all('Notifications')))");
  const sales = inbox.find(n => n.recipient === 'sales@example.com');
  const admin = inbox.find(n => n.recipient === 'owner@example.com');
  assert.match(sales.body, /ENQ-00001 Greenleaf Organics: Corrugated box \(not answered yet, via IndiaMART\)/);
  assert.match(admin.title, /Unassigned/);
  assert.match(admin.body, /ENQ-00002/);
  assert.doesNotMatch(sales.body + admin.body, /ENQ-00003/, 'a follow-up in 2099 is not due');
  assert.equal(e.run('enquiryFollowupReminders().reason'), 'already_sent_today');
  assert.equal(e.run('Triggers.allSpecs_().some(s => s.handler === "enquiryFollowupReminders")'), true);
});

test('WhatsApp click-to-chat: reply, quotation and follow-up texts; nothing is sent', () => {
  const e = env();
  const box = e.product('5-ply box', 38, 18);
  const a = e.enquiry();
  let w = e.ok('enquiries.whatsapp', { id: a.id, kind: 'reply' });
  assert.equal(w.phone, '915551000001');
  assert.match(w.text, /^Hello Rohit, thank you for your enquiry for Corrugated box \(5000 pcs\) on IndiaMART\. This is our company\./);
  e.ok('settings.save', { values: { businessName: 'Shree Packaging' } });
  const q = e.ok('quotes.save', { enquiryId: a.id, lines: [{ productId: box, qty: 5000 }], freight: 1000 });
  e.ok('quotes.markSent', { id: q.id });
  w = e.ok('enquiries.whatsapp', { id: a.id, kind: 'quote' });
  assert.match(w.text, /quotation QT-00001 for Corrugated box \(5000 pcs\): ₹2,25,200 including GST and freight, valid until/);
  assert.match(w.text, /— Shree Packaging$/);
  w = e.ok('enquiries.whatsapp', { id: a.id, kind: 'followup' });
  assert.match(w.text, /following up on our quotation QT-00001/);
  assert.equal(decodeURIComponent(w.url.split('?text=')[1]), w.text);
  assert.equal(e.state.mail.length, 0);
});

test('roles: viewers read, editors work, admins set quotation defaults; internal tables closed to records.*', () => {
  const e = env();
  const a = e.enquiry();
  e.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  e.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  e.as('viewer@example.com');
  assert.equal(e.ok('enquiries.list').length, 1);
  assert.equal(e.api('enquiries.log', { id: a.id, type: 'Call', summary: 'x' }).error.code, 'FORBIDDEN');
  assert.equal(e.api('quotes.save', { enquiryId: a.id, lines: [{ name: 'X', qty: 1, rate: 1 }] }).error.code, 'FORBIDDEN');
  e.as('editor@example.com');
  e.ok('enquiries.log', { id: a.id, type: 'Call', summary: 'x' });
  assert.equal(e.api('quotes.settings.save', { values: { phone: '1' } }).error.code, 'FORBIDDEN');
  for (const table of ['Enquiries', 'Activities', 'Quotes']) {
    const r = e.api('records.update', { table, id: a.id, record: { status: 'Won' } });
    assert.equal(r.error.message, 'Unknown table.', table + ' is internal');
  }
  assert.equal(e.ok('records.list', { table: 'Products' }).rows.length, 0, 'Products is plain CRUD');
  e.as('stranger@example.com');
  assert.equal(e.api('enquiries.list').ok, false);
});

test('sample data: 10 enquiries in every stage, real quotations and revisions, only into an empty store', () => {
  const e = env();
  const r = e.run('JSON.parse(JSON.stringify(seedSampleData()))');
  assert.equal(r.seeded.enquiries, 10);
  const list = e.ok('enquiries.list');
  assert.deepEqual(list.map(x => x.status).sort(), ['Contacted', 'Contacted', 'Junk', 'Lost', 'Lost', 'Negotiation', 'New', 'New', 'Quoted', 'Won']);
  assert.ok(list.every(x => /^9155510/.test(x.phone)), 'sample phones are not Indian mobile numbers');
  const quotes = e.run("JSON.parse(JSON.stringify(Db.all('Quotes')))").map(q => q.number + (q.revision ? '-R' + q.revision : '') + ':' + q.status).sort();
  assert.deepEqual(quotes, ['QT-00001:Sent', 'QT-00002-R1:Sent', 'QT-00002:Superseded', 'QT-00003:Accepted', 'QT-00004:Sent']);
  const d = e.ok('enquiries.dashboard');
  assert.equal(d.awaitingReply, 2);
  assert.equal(d.lateReply, 1);
  assert.equal(d.dueFollowups, 2, 'one due today and one overdue (tomorrow and later are not due)');
  assert.equal(d.winRate, Math.round(1 / 3 * 1000) / 10);
  assert.equal(d.avgResponseMinutes, Math.round((45 + 20 + 12 + 240 + 95 + 30 + 180) / 7), 'realistic sample reply times, not "days"');
  const kaveri = list.find(x => x.company === 'Kaveri Spices');
  const html = e.ok('quotes.get', { id: e.ok('enquiries.get', { id: kaveri.id }).quotes[0].id }).html;
  assert.match(html, /\+91 55510 00204/, 'phone formatted on the quotation');
  assert.match(e.run('seedSampleData().message'), /already exists/);
});
