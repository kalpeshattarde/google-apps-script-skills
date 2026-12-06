// Local business logic on synthetic Google services. No account, mail or payment provider is contacted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';
const J = JSON.stringify;
function env() {
  let user = 'owner@example.com';
  const e = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  e.run('setupDatabase()');
  e.as = email => { user = email; };
  e.api = (route, payload = {}) => e.run(`JSON.parse(JSON.stringify(api(${J(route)}, ${J(payload)})))`);
  e.ok = (route, payload) => { const r = e.api(route, payload); assert.equal(r.ok, true, route + ': ' + J(r.error)); return r.data; };
  e.month = e.run('AgencyModule.today_().slice(0, 7)');
  e.day = n => e.run(`formatDate_(new Date(Date.now() + ${n} * 86400000), 'yyyy-MM-dd')`);
  e.client = (record = {}) => e.ok('agency.clients.save', { record: { name: 'Sample Agency Client', monthlyFee: 25000, posts: 2, reels: 1, ads: 0, startDate: '2026-01-01', renewalDate: '2027-12-31', portalEmail: 'client@example.com', ...record } });
  e.start = (client, month = e.month) => e.ok('agency.month.start', { clientId: client.id, month });
  e.work = client => e.ok('agency.deliverables.list', { clientId: client.id, month: e.month }).rows;
  e.submit = d => {
    e.ok('agency.deliverables.save', { id: d.id, record: { assetUrl: 'https://example.com/review/creative' } });
    if (d.status === 'Planned') e.ok('agency.deliverables.move', { id: d.id, to: 'In progress' });
    return e.ok('agency.deliverables.move', { id: d.id, to: 'Awaiting approval' });
  };
  e.extra = (client, fields = {}) => e.ok('agency.overages.propose', { clientId: client.id, month: e.month, type: 'Reel', quantity: 1, unitRate: 2500, description: 'Extra launch reel', ...fields });
  e.approveExtra = o => e.ok('agency.overages.decide', { id: o.id, decision: 'Approved', note: 'Client agreed by email.' });
  e.bill = client => e.ok('agency.billing.prepare', { clientId: client.id, month: e.month, dueDate: e.day(7) });
  return e;
}

test('client validation, admin-only approval identities, and staff owners', () => {
  const e = env();
  const client = e.client();
  assert.equal(e.ok('agency.clients.save', { id: client.id, record: { name: 'Updated company', monthlyFee: 30000 } }).monthlyFee, 30000);
  e.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  e.as('editor@example.com');
  assert.equal(e.api('agency.clients.save', { id: client.id, record: { portalEmail: 'elsewhere@example.com' } }).error.code, 'FORBIDDEN');
  assert.equal(e.ok('agency.clients.save', { id: client.id, record: { name: 'Allowed edit' } }).name, 'Allowed edit');
  for (const record of [{ owner: 'unknown@example.com' }, { monthlyFee: 'Infinity' }, { monthlyFee: '1e308' }, { posts: 101 }, { posts: 80, reels: 30 }, { renewalDate: '2026-02-30' }, { startDate: '2028-01-01' }]) {
    assert.equal(e.api('agency.clients.save', { id: client.id, record }).ok, false, J(record));
  }
});

test('monthly scope is snapshotted, generated once and unaffected by retainer edits', () => {
  const e = env(), c = e.client();
  assert.equal(e.start(c).created, true);
  const before = e.work(c).map(d => d.id).sort().join(',');
  assert.equal(e.start(c).created, false);
  assert.equal(e.work(c).map(d => d.id).sort().join(','), before);
  e.ok('agency.clients.save', { id: c.id, record: { monthlyFee: 50000, posts: 8 } });
  assert.equal(e.start(c).period.monthlyFee, 25000);
  assert.equal(e.start(c).period.posts, 2);
  assert.equal(e.work(c).length, 3);
  assert.equal(e.api('agency.month.start', { clientId: c.id, month: '2026-13' }).ok, false);
  assert.equal(e.api('agency.month.start', { clientId: c.id, month: '2028-01' }).ok, false);
});

test('starting a month recovers after the period was written but bulk work generation failed', () => {
  const e = env(), c = e.client();
  e.run("var realCreateMany_ = Db.createMany; Db.createMany = function (table, rows, ctx) { if (table === 'Deliverables') throw new Error('simulated interruption'); return realCreateMany_.call(Db, table, rows, ctx); }");
  assert.equal(e.api('agency.month.start', { clientId: c.id, month: e.month }).ok, false);
  assert.equal(e.run("Db.all('RetainerMonths').length"), 1);
  e.run('Db.createMany = realCreateMany_');
  assert.equal(e.start(c).recovered, true);
  assert.equal(e.work(c).length, 3);
  assert.equal(e.start(c).recovered, false);
});

test('work transitions require an asset, lock submitted versions and reject stale approval decisions', () => {
  const e = env(), c = e.client(); e.start(c);
  const d = e.work(c)[0];
  assert.equal(e.api('agency.deliverables.move', { id: d.id, to: 'Approved' }).ok, false);
  e.ok('agency.deliverables.move', { id: d.id, to: 'In progress' });
  assert.equal(e.api('agency.deliverables.move', { id: d.id, to: 'Awaiting approval' }).ok, false);
  const first = e.submit({ ...d, status: 'In progress' });
  assert.equal(first.revision, 1);
  assert.equal(e.api('agency.deliverables.save', { id: d.id, record: { assetUrl: 'https://example.com/changed-after-submit' } }).ok, false);
  assert.equal(e.api('agency.deliverables.decide', { id: d.id, revision: 1, decision: 'Approved' }).ok, false, 'staff must record evidence');
  const changes = e.ok('agency.deliverables.decide', { id: d.id, revision: 1, decision: 'Changes requested', note: 'Client needs a new headline.' });
  const second = e.submit(changes);
  assert.equal(second.revision, 2);
  assert.equal(e.api('agency.deliverables.decide', { id: d.id, revision: 1, decision: 'Approved', note: 'Old email' }).error.code, 'CONFLICT');
  const p = { id: d.id, revision: 2, decision: 'Approved', note: 'Client approved version 2 by email.' };
  e.ok('agency.deliverables.decide', p);
  const events = e.run("Db.all('AgencyEvents').length");
  e.ok('agency.deliverables.decide', p);
  assert.equal(e.run("Db.all('AgencyEvents').length"), events, 'approval replay adds no event');
  assert.equal(e.ok('agency.deliverables.move', { id: d.id, to: 'Delivered' }).status, 'Delivered');
});

test('customer portal isolates clients, hides staff fields and checks identity on every decision', () => {
  const e = env(), a = e.client(), b = e.client({ name: 'Another client', portalEmail: 'other@example.com' });
  e.start(a); e.start(b);
  const ours = e.submit(e.work(a)[0]), other = e.submit(e.work(b)[0]);
  const extra = e.extra(b);
  e.run("Db.create('Users', { email: 'client@example.com', role: 'customer', active: true })");
  e.as('client@example.com');
  const page = e.ok('agency.portal.get', { month: e.month, clientId: b.id, email: 'other@example.com' });
  assert.equal(page.clientName, a.name);
  assert.equal(page.rows.length, 1);
  assert.equal(page.rows[0].id, ours.id);
  for (const name of ['owner', 'clientId', 'brief', 'monthlyFee', 'decidedBy']) assert.equal(name in page.rows[0], false, name);
  assert.equal(e.api('agency.portal.decide', { id: other.id, revision: other.revision, decision: 'Approved' }).error.code, 'NOT_FOUND');
  assert.equal(e.api('agency.portal.overage', { id: extra.id, decision: 'Approved', note: 'Forged' }).error.code, 'NOT_FOUND');
  assert.equal(e.api('agency.clients.list').error.code, 'FORBIDDEN');
  const result = e.ok('agency.portal.decide', { id: ours.id, revision: 1, decision: 'Approved' });
  assert.equal(result.status, 'Approved');
  assert.equal('owner' in result, false);
  assert.equal('clientId' in result, false);
  e.as('owner@example.com');
  assert.equal(e.work(a).find(d => d.id === ours.id).approvalSource, 'Client portal');
  e.ok('agency.clients.save', { id: a.id, record: { status: 'Ended' } });
  e.as('client@example.com');
  assert.equal(e.api('agency.portal.get', { month: e.month }).ok, false);
});

test('extra work consumes approved units, rejects proposed/foreign overages and releases cancelled included slots', () => {
  const e = env(), c = e.client(); e.start(c);
  const p = { clientId: c.id, month: e.month, type: 'Reel', title: 'Additional reel', dueDate: e.day(3) };
  assert.equal(e.api('agency.deliverables.add', p).error.code, 'CONFLICT');
  const overage = e.extra(c);
  assert.equal(e.api('agency.deliverables.add', { ...p, overageId: overage.id }).ok, false);
  e.approveExtra(overage);
  assert.ok(e.ok('agency.deliverables.add', { ...p, overageId: overage.id }).overageId);
  assert.equal(e.api('agency.deliverables.add', { ...p, overageId: overage.id }).ok, false);
  const included = e.work(c).find(d => d.type === 'Reel' && !d.overageId);
  e.ok('agency.deliverables.move', { id: included.id, to: 'Cancelled' });
  assert.ok(e.ok('agency.deliverables.add', p).id);
  e.start(c);
  assert.equal(e.work(c).filter(d => d.type === 'Reel' && !d.overageId && d.status !== 'Cancelled').length, 1);
});

test('overage proposals validate quantities, amounts and immutable decisions', () => {
  const e = env(), c = e.client(); e.start(c);
  for (const fields of [{ quantity: 0 }, { quantity: 1.5 }, { quantity: 101 }, { unitRate: 'Infinity' }, { unitRate: '1e308' }, { type: 'Website' }]) assert.equal(e.api('agency.overages.propose', { clientId: c.id, month: e.month, type: 'Reel', quantity: 1, unitRate: 500, description: 'Extra', ...fields }).ok, false, J(fields));
  const o = e.extra(c, { quantity: 2, unitRate: 999.99 });
  assert.equal(o.amount, 1999.98);
  e.approveExtra(o);
  assert.equal(e.api('agency.overages.decide', { id: o.id, decision: 'Declined', note: 'Later' }).error.code, 'CONFLICT');
});

test('one monthly billing draft, approved extras only, pending decisions block issue and issued scope is frozen', () => {
  const e = env(), c = e.client(); e.start(c);
  const pending = e.extra(c), approved = e.extra(c, { quantity: 2, unitRate: 1000.25 }); e.approveExtra(approved);
  const draft = e.bill(c);
  assert.equal(draft.total, 27000.5);
  assert.equal(e.bill(c).id, draft.id);
  assert.equal(e.api('agency.billing.issue', { id: draft.id }).error.code, 'CONFLICT');
  e.ok('agency.overages.decide', { id: pending.id, decision: 'Declined', note: 'Client declined the extra reel.' });
  const issued = e.ok('agency.billing.issue', { id: draft.id });
  assert.equal(issued.total, 27000.5);
  assert.equal(e.ok('agency.billing.issue', { id: draft.id }).id, issued.id);
  assert.equal(e.run("Db.all('BillingDrafts').length"), 1);
  assert.equal(e.ok('agency.overages.list', { clientId: c.id, month: e.month }).rows.find(o => o.id === approved.id).status, 'Billed');
  assert.equal(e.api('agency.overages.propose', { clientId: c.id, month: e.month, type: 'Reel', quantity: 1, unitRate: 1000, description: 'Too late' }).ok, false);
});

test('issuing retries repair overage markers without repricing a persisted invoice snapshot', () => {
  const e = env(), c = e.client(); e.start(c); const o = e.extra(c); e.approveExtra(o);
  const b = e.bill(c);
  e.run("var originalSetFields_ = Db.setFields; var failOverage_ = true; Db.setFields = function (table, id, changes) { if (table === 'Overages' && failOverage_) { failOverage_ = false; throw new Error('interrupted marker'); } return originalSetFields_.call(Db, table, id, changes); }");
  assert.equal(e.api('agency.billing.issue', { id: b.id }).ok, false);
  assert.equal(e.run(`Db.get('BillingDrafts', ${J(b.id)}).status`), 'Issued');
  e.run('Db.setFields = originalSetFields_');
  assert.equal(e.ok('agency.billing.issue', { id: b.id }).total, 27500);
  assert.equal(e.run(`Db.get('Overages', ${J(o.id)}).invoiceId`), b.id);
});

test('manual receipts are exact to the cent, deduplicated by reference and cannot exceed the balance', () => {
  const e = env(), c = e.client({ monthlyFee: 0.30, posts: 0, reels: 0 }); e.start(c); const b = e.bill(c);
  assert.equal(e.api('agency.billing.receipt', { id: b.id, amount: 0.1, reference: 'A' }).ok, false, 'draft is not payable');
  e.ok('agency.billing.issue', { id: b.id });
  assert.equal(e.ok('agency.billing.receipt', { id: b.id, amount: 0.1, reference: 'A' }).invoice.paid, 0.1);
  assert.equal(e.ok('agency.billing.receipt', { id: b.id, amount: 0.1, reference: 'a' }).invoice.paid, 0.1);
  assert.equal(e.api('agency.billing.receipt', { id: b.id, amount: 0.2, reference: 'A' }).error.code, 'CONFLICT');
  assert.equal(e.api('agency.billing.receipt', { id: b.id, amount: 0.21, reference: 'B' }).ok, false);
  assert.equal(e.ok('agency.billing.receipt', { id: b.id, amount: 0.2, reference: 'B' }).invoice.status, 'Paid');
  assert.equal(e.run("Db.all('Receipts').length"), 2);
});

test('receipt retry repairs the billing summary after the immutable receipt was saved', () => {
  const e = env(), c = e.client(); e.start(c); const b = e.bill(c); e.ok('agency.billing.issue', { id: b.id });
  e.run("var receiptSetFields_ = Db.setFields; Db.setFields = function (table, id, changes) { if (table === 'BillingDrafts' && changes.paid) throw new Error('interrupted summary'); return receiptSetFields_.call(Db, table, id, changes); }");
  const p = { id: b.id, amount: 5000, reference: 'ONE-RECEIPT' };
  assert.equal(e.api('agency.billing.receipt', p).ok, false);
  assert.equal(e.run("Db.all('Receipts').length"), 1);
  e.run('Db.setFields = receiptSetFields_');
  assert.equal(e.ok('agency.billing.receipt', p).invoice.paid, 5000);
  assert.equal(e.run("Db.all('Receipts').length"), 1);
});

test('renewals move forward with evidence; earlier month snapshots remain unchanged', () => {
  const e = env(), c = e.client({ renewalDate: e.day(10) }); e.start(c);
  assert.equal(e.api('agency.clients.renew', { id: c.id, date: e.day(5), note: 'Backwards' }).ok, false);
  assert.equal(e.api('agency.clients.renew', { id: c.id, date: e.day(80) }).ok, false);
  assert.equal(e.ok('agency.clients.renew', { id: c.id, date: e.day(80), monthlyFee: 30000, note: 'Next quarter agreed.' }).monthlyFee, 30000);
  assert.equal(e.start(c).period.monthlyFee, 25000);
});

test('server pagination covers all work and respects month/client filters', () => {
  const e = env(), c = e.client({ posts: 4, reels: 0 }); e.start(c);
  const a = e.ok('agency.deliverables.list', { clientId: c.id, month: e.month, pageSize: 2, page: 1 });
  const b = e.ok('agency.deliverables.list', { clientId: c.id, month: e.month, pageSize: 2, page: 2 });
  assert.equal(a.total, 4);
  assert.equal(new Set(a.rows.concat(b.rows).map(d => d.id)).size, 4);
  assert.equal(e.ok('agency.deliverables.list', { clientId: 'not-this-client', month: e.month }).total, 0);
});

test('billing HTML escapes names and descriptions, with an explicit no-tax/no-payment statement', () => {
  const e = env(), c = e.client({ name: '<script>alert(1)</script>' }); e.start(c);
  const b = e.bill(c), html = e.ok('agency.billing.preview', { id: b.id }).html;
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /not a tax invoice/);
  assert.match(html, /No payment has been collected/);
});

test('all internal workflow tables refuse generic records CRUD and lower roles cannot mutate business state', () => {
  const e = env(), c = e.client(); e.start(c);
  for (const table of ['Clients', 'RetainerMonths', 'Deliverables', 'Overages', 'BillingDrafts', 'Receipts', 'AgencyEvents']) assert.equal(e.api('records.create', { table, record: {} }).error.code, 'NOT_FOUND');
  e.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })"); e.as('viewer@example.com');
  assert.equal(e.ok('agency.clients.list').total, 1);
  for (const route of ['agency.clients.save', 'agency.clients.renew', 'agency.month.start', 'agency.deliverables.add', 'agency.deliverables.save', 'agency.deliverables.move', 'agency.deliverables.decide', 'agency.overages.propose', 'agency.overages.decide', 'agency.billing.prepare', 'agency.billing.issue', 'agency.billing.receipt']) assert.equal(e.api(route).error.code, 'FORBIDDEN', route);
  e.as('stranger@example.com');
  assert.equal(e.api('agency.dashboard').ok, false);
});

test('sample agency has useful workflow states, no sends, and cannot contaminate existing data', () => {
  const e = env();
  assert.equal(e.run('seedSampleData().clients'), 4);
  const d = e.ok('agency.dashboard', { month: e.month });
  assert.equal(d.clients, 3); assert.equal(d.mrr, 65000); assert.equal(d.awaiting, 1); assert.equal(d.changes, 1); assert.equal(d.delivered, 1); assert.equal(d.outstanding, 14400);
  assert.equal(e.state.mail.length, 0);
  assert.match(e.run('seedSampleData().message'), /already exists/);
  const other = env(); other.client(); assert.match(other.run('seedSampleData().message'), /already exists/);
  assert.equal(other.run("Db.all('RetainerMonths').length"), 0);
});

test('private staff digest has a lease and deduplicates each recipient across repeated runs', () => {
  const e = env(); e.run('seedSampleData()');
  assert.equal(e.run('typeof agencyDailyDigest'), 'undefined');
  assert.equal(e.run("acquireLease_('agency_digest', 60000)"), true);
  assert.equal(e.run('agencyDailyDigest_().reason'), 'already_running');
  e.run("releaseLease_('agency_digest')");
  assert.equal(e.run('agencyDailyDigest_().sent'), 1);
  assert.equal(e.run('agencyDailyDigest_().sent'), 0);
  assert.ok(e.run("Db.all('Notifications')[0].body.length") <= 1000);
});

test('1-click WhatsApp messaging for deliverable reviews, billing notices, and retainer renewals', () => {
  const e = env();
  e.run('seedSampleData()');
  const d = e.run("Db.all('Deliverables')[0]");
  const waDeliverable = e.ok('agency.whatsapp', { type: 'deliverable', id: d.id });
  assert.ok(waDeliverable.phone);
  assert.match(waDeliverable.text, new RegExp(d.title));
  assert.match(waDeliverable.url, /^https:\/\/wa\.me\//);

  const b = e.run("Db.all('BillingDrafts')[0]");
  const waBilling = e.ok('agency.whatsapp', { type: 'billing', id: b.id });
  assert.ok(waBilling.phone);
  assert.match(waBilling.text, /retainer statement/i);
  assert.match(waBilling.url, /^https:\/\/wa\.me\//);

  const c = e.run("Db.all('Clients')[0]");
  const waClient = e.ok('agency.whatsapp', { type: 'client', clientId: c.id });
  assert.ok(waClient.phone);
  assert.match(waClient.text, /retainer/i);
  assert.match(waClient.url, /^https:\/\/wa\.me\//);
});

test('whatsapp workflows: creative review request, billing statement, and overage proposal', () => {
  const e = env();
  e.run('seedSampleData()');

  // 1. WhatsApp review request for deliverable
  const deliverables = e.ok('agency.deliverables.list', { month: e.month }).rows;
  assert.ok(deliverables.length > 0, 'deliverables found');
  const del = deliverables[0];

  const waReview = e.ok('agency.whatsapp', { deliverableId: del.id });
  assert.equal(waReview.type, 'review');
  assert.ok(waReview.text.includes(del.title));
  assert.ok(waReview.text.includes(del.type));
  assert.ok(waReview.text.includes('Creative ready for your review'));
  assert.ok(waReview.url.startsWith('https://wa.me/'));

  // 2. WhatsApp monthly billing statement
  const bills = e.ok('agency.billing.list', { month: e.month }).rows;
  assert.ok(bills.length > 0, 'billing statements found');
  const bill = bills[0];

  const waBill = e.ok('agency.whatsapp', { invoiceId: bill.id });
  assert.equal(waBill.type, 'invoice');
  assert.ok(waBill.text.includes(bill.number));
  assert.ok(waBill.text.includes('Retainer statement'));
  assert.ok(waBill.url.startsWith('https://wa.me/'));

  // 3. WhatsApp overage extra work proposal
  const overages = e.ok('agency.overages.list', { month: e.month }).rows;
  assert.ok(overages.length > 0, 'overages found');
  const ov = overages[0];

  const waOverage = e.ok('agency.whatsapp', { overageId: ov.id });
  assert.equal(waOverage.type, 'overage');
  assert.ok(waOverage.text.includes(ov.description));
  assert.ok(waOverage.text.includes('Scope proposal'));
  assert.ok(waOverage.url.startsWith('https://wa.me/'));
});
