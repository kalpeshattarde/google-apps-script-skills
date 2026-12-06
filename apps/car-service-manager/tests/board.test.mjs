// One invoice per job card, the approved estimate, and the delivery board in AKcelerateHQ Auto Garage & Service
// Workshop Manager (src/Code.gs, GarageModule), on in-memory fakes through the same api() entry point the page uses.
// Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function garage() {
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
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const day = (n) => {
    const p = today.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  };
  const nice = (d) => Number(d.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4);
  let n = 0;
  const job = (o) => ok('jobcards.create', Object.assign({
    regNumber: 'MH-12-ZZ-' + String(1000 + (++n)), customerName: 'Sample Customer ' + n, customerPhone: '+91 55500 09' + String(100 + n),
    makeModel: 'Sample Hatchback', status: 'In Progress', promisedDate: day(1)
  }, o));
  const labour = (jc, amount) => ok('jobcards.addItem', { jobCardId: jc.id, itemType: 'Labour', name: 'Sample work', quantity: 1, unitRate: amount });
  return { env, api, ok, today, day, nice, job, labour, as: (u) => { user = u; } };
}

test('one invoice per job card, billed from its own parts and labour; nothing changes after it', () => {
  const g = garage();
  const jc = g.job({ estimatedCost: 5000 });
  g.labour(jc, 2000);
  const inv = g.ok('invoices.create', { jobCardId: jc.id, partsTotal: 99999, labourTotal: 1, taxRate: 18, paymentMode: 'UPI' });
  assert.deepEqual([inv.partsTotal, inv.labourTotal, inv.grandTotal], [0, 2000, 2360], 'amounts from the job card, not the page');
  assert.match(g.api('invoices.create', { jobCardId: jc.id }).error.message, /already invoiced: INV-/);
  assert.equal(g.ok('vehicles.get', { regNumber: jc.regNumber }).totalVisits, 1, 'one visit, not two');
  assert.match(g.api('jobcards.addItem', { jobCardId: jc.id, itemType: 'Labour', name: 'Late extra', quantity: 1, unitRate: 500 }).error.message, /can no longer change/);
  assert.match(g.api('jobcards.updateStatus', { id: jc.id, status: 'In Progress' }).error.message, /can no longer change/);

  const other = g.job({});
  g.labour(other, 1000);
  assert.match(g.api('invoices.create', { jobCardId: other.id, discountAmount: 5000 }).error.message, /discount/);
  assert.match(g.api('invoices.create', { jobCardId: other.id, taxRate: 7 }).error.message, /GST rate/);
  assert.match(g.api('jobcards.updateStatus', { id: other.id, status: 'Delivered & Invoiced' }).error.message, /Create the invoice/);
});

test('item numbers never repeat after an item is removed', () => {
  const g = garage();
  const jc = g.job({});
  const a = g.labour(jc, 100).item;
  const b = g.labour(jc, 200).item;
  g.ok('jobcards.removeItem', { id: a.id });
  const c = g.labour(jc, 300).item;
  assert.notEqual(c.id, b.id);
  const ids = JSON.parse(J(g.env.run("Db.all('JobCardItems').map(function (it) { return it.id; })")));
  assert.equal(new Set(ids).size, ids.length, 'every item has its own number');
});

test('a bill above the estimate the customer approved waits for their OK, recorded with who and when', () => {
  const g = garage();
  const jc = g.job({ estimatedCost: 3000, status: 'Checked In' });
  const approved = g.ok('jobcards.updateStatus', { id: jc.id, status: 'Estimation Approved' });
  assert.deepEqual([approved.approvedAmount, approved.approvedBy], [3000, 'owner@example.com']);
  g.labour(jc, 3000); // 3,540 with GST
  assert.match(g.api('invoices.create', { jobCardId: jc.id }).error.message, /The bill ₹3,540 is above the ₹3,000 estimate the customer approved/);
  const card = g.ok('garage.board', {}).cards.find((c) => c.id === jc.id);
  assert.equal(card.state, 'At risk');
  assert.equal(card.checks[0].text, "Bill ₹3,540 is ₹540 over the approved estimate of ₹3,000: get the customer's OK");
  const ask = g.ok('garage.board.whatsapp', { id: jc.id });
  assert.match(ask.text, /The bill is now ₹3,540 with GST, ₹540 more than the ₹3,000 estimate you approved\.\n\nShall we go ahead\? Please reply YES/);

  const ok = g.ok('jobcards.approveEstimate', { id: jc.id, amount: 3540 });
  assert.deepEqual([ok.approvedAmount, ok.approvedBy], [3540, 'owner@example.com']);
  assert.equal(g.ok('invoices.create', { jobCardId: jc.id }).grandTotal, 3540);
});

test('delivery board: late first, then due today, ready for pickup, tomorrow, later; new promise dates are kept; one WhatsApp per car', () => {
  const g = garage();
  g.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Motors')");
  const later = g.job({ promisedDate: g.day(4) });
  const tomorrow = g.job({ promisedDate: g.day(1) });
  const ready = g.job({ promisedDate: g.day(0) });
  g.labour(ready, 1000);
  g.ok('jobcards.updateStatus', { id: ready.id, status: 'Ready for Delivery' });
  const today = g.job({ promisedDate: g.day(0), status: 'Checked In' });
  const late = g.job({ promisedDate: g.day(-2) });
  const done = g.job({ promisedDate: g.day(-1) });
  g.ok('invoices.create', { jobCardId: done.id });

  let board = g.ok('garage.board', {});
  assert.deepEqual(board.cards.map((c) => [c.id, c.group]), [
    [late.id, 'Late'], [today.id, 'Due today'], [ready.id, 'Ready for pickup'], [tomorrow.id, 'Due tomorrow'], [later.id, 'Later']
  ], 'delivered cars leave the board');
  assert.equal(board.cards[0].checks[0].text, 'Promised ' + g.nice(g.day(-2)) + ': 2 days late');
  assert.ok(board.cards[1].checks.some((c) => c.text === 'Promised today and work not started'));

  assert.match(g.api('jobcards.promise', { id: late.id, promisedDate: g.day(-1) }).error.message, /cannot be in the past/);
  const moved = g.ok('jobcards.promise', { id: late.id, promisedDate: g.day(1), reason: 'Clutch plate arrives tomorrow' });
  assert.deepEqual([moved.promiseChanges, moved.promiseReason], [1, 'Clutch plate arrives tomorrow']);
  board = g.ok('garage.board', {});
  const lateNow = board.cards.find((c) => c.id === late.id);
  assert.deepEqual([lateNow.group, lateNow.promiseChanges, lateNow.originalPromisedLabel], ['Due tomorrow', 1, g.nice(g.day(-2))]);

  const update = g.ok('garage.board.whatsapp', { id: late.id });
  assert.match(update.text, /^Dear Sample Customer \d+,\n\nYour Sample Hatchback \(MH-12-ZZ-\d+\) is being worked on\.\nIt will now be ready on /);
  assert.ok(update.text.includes('(we had said ' + g.nice(g.day(-2)) + '). Sorry for the delay.'));
  assert.match(update.text, /Thank you,\nSample Motors$/);
  assert.equal(update.url, 'https://wa.me/' + update.phone + '?text=' + encodeURIComponent(update.text));
  assert.match(g.ok('garage.board.whatsapp', { id: ready.id }).text, /is ready for pickup\. The bill is ₹1,180 with GST\./);

  g.as('viewer@example.com');
  assert.equal(g.api('garage.board', {}).ok, true, 'a viewer sees the board');
  assert.equal(g.api('jobcards.approveEstimate', { id: today.id, amount: 100 }).error.code, 'FORBIDDEN');
  assert.equal(g.api('jobcards.promise', { id: today.id, promisedDate: g.day(2) }).error.code, 'FORBIDDEN');
});

test("the dashboard counts today's invoices in today's revenue, and the check-in message has no invented phone number", () => {
  const g = garage();
  const jc = g.job({});
  g.labour(jc, 1000);
  g.ok('invoices.create', { jobCardId: jc.id });
  assert.equal(g.ok('garage.dashboard').metrics.todayRevenue, 1180);
  assert.doesNotMatch(g.ok('whatsapp.jobCardCreated', jc).text, /55565 43210|Service Advisor/);
});
