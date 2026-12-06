// The final guest count, honest settlement and the event countdown in AKcelerateHQ Banquet & Catering Event Manager
// (src/Code.gs, CateringModule), on in-memory fakes through the same api() entry point the page uses. Local
// verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function caterer() {
  let user = 'caterer@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'caterer@example.com' });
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
  const event = (o) => ok('events.create', Object.assign({
    hostName: 'Sample Host ' + (++n), hostPhone: '+91 55500 08' + String(100 + n), eventType: 'Wedding Reception',
    eventDate: day(20), venueName: 'Sample Lawn ' + n, expectedPax: 300, perPlateRate: 1500
  }, o));
  return { env, api, ok, today, day, nice, event, as: (u) => { user = u; } };
}

test('the bill is never below the locked final count, and saving the settlement twice gives the same bill', () => {
  const c = caterer();
  const e = c.event({ expectedPax: 300, perPlateRate: 1500, advancePaid: 100000 });

  const locked = c.ok('events.lockCount', { eventId: e.id, pax: 280 });
  assert.equal(locked.event.guaranteedPax, 280);
  assert.equal(locked.event.totalAmount, 420000, '280 x 1,500');
  assert.match(c.api('events.lockCount', { eventId: e.id, pax: 270 }).error.message, /locked at 280 guests and can only go up/);
  assert.match(c.api('events.update', { id: e.id, expectedPax: 250 }).error.message, /final count is locked at 280/);

  // 250 came: the kitchen cooked for 280, so the bill is for 280.
  const s1 = c.ok('events.settle', { eventId: e.id, actualPax: 250, extraCharges: 5000 });
  assert.equal(s1.actualPax, 250);
  assert.equal(s1.totalAmount, 280 * 1500 + 5000);
  assert.equal(s1.balanceDue, 280 * 1500 + 5000 - 100000);
  // The form shows the extras already on the bill; saving it again must not add them again.
  const s2 = c.ok('events.settle', { eventId: e.id, actualPax: 250, extraCharges: 5000 });
  assert.equal(s2.totalAmount, s1.totalAmount, 'the same bill');
  // More guests than locked are billed as served.
  assert.equal(c.ok('events.settle', { eventId: e.id, actualPax: 310, extraCharges: 5000 }).totalAmount, 310 * 1500 + 5000);
});

test('no invented numbers, the advance is dated the day it was paid, and an update cannot settle or pay', () => {
  const c = caterer();
  assert.match(c.api('events.create', { hostName: 'A', hostPhone: '+91 55500 08001', eventDate: c.day(30), venueName: 'Hall', perPlateRate: 1500 }).error.message, /number of guests/);
  assert.match(c.api('events.create', { hostName: 'A', hostPhone: '+91 55500 08001', eventDate: c.day(30), venueName: 'Hall', expectedPax: 200 }).error.message, /rate per plate/);

  const e = c.event({ eventDate: c.day(30), advancePaid: 50000 });
  const paid = c.env.run("Utilities.formatDate(new Date(Db.all('EventBilling')[0].paymentDate), tz_(), 'yyyy-MM-dd')");
  assert.equal(paid, c.today, 'paid today, not on the event day');

  const u = c.ok('events.update', { id: e.id, stage: 'Settled', advancePaid: 9999999, notes: 'Changed menu' });
  assert.equal(u.stage, e.stage, 'the stage has its own action, with its checks');
  assert.equal(u.advancePaid, 50000, 'payments are recorded, not typed over');
  assert.equal(u.notes, 'Changed menu');
});

test('an event today is upcoming, in the caterer\'s own day', () => {
  const c = caterer();
  c.event({ eventDate: c.today, expectedPax: 120 });
  const d = c.ok('dashboard.get');
  assert.equal(d.kpis.upcomingEventsCount, 1);
  const board = c.ok('events.countdown', {});
  assert.equal(board.events.length, 1);
  assert.equal(board.events[0].eventDate, c.today);
  assert.equal(board.events[0].daysLeft, 0);
});

test('countdown: final count, menu, kitchen list and staff per event, soonest first; the host\'s WhatsApp; roles', () => {
  const c = caterer();
  c.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Caterers')");
  const soon = c.event({ hostName: 'Mehta Family', eventDate: c.day(2), expectedPax: 150, perPlateRate: 1200, advancePaid: 60000 });
  const later = c.event({ hostName: 'Rao Family', eventDate: c.day(10), expectedPax: 200, perPlateRate: 1500 });
  c.event({ eventDate: c.day(20) }); // outside the 14 days
  const off = c.event({ eventDate: c.day(5) });
  c.ok('events.updateStage', { eventId: off.id, stage: 'Cancelled' });

  let board = c.ok('events.countdown', {}).events;
  assert.deepEqual(board.map((x) => x.eventId), [soon.id, later.id], 'soonest first; 14 days; cancelled left out');
  assert.equal(board[0].status, 'At risk');
  assert.deepEqual(board[0].checks.map((x) => [x.severity, x.text]), [
    ['block', 'Final guest count not confirmed: it was due ' + c.nice(c.day(-1))],
    ['block', 'No menu chosen yet'],
    ['block', 'Kitchen list not made yet'],
    ['block', 'No service staff booked']
  ]);

  // Get the later event ready: menu approved, kitchen list made and bought, staff booked.
  const dish = c.ok('menu.create', { name: 'Sample Dal', course: 'Main Course' });
  const evm = c.ok('eventMenu.add', { eventId: later.id, menuItemId: dish.id });
  c.ok('eventMenu.updateTasting', { evmId: evm.id, tastingStatus: 'Approved' });
  const kitchen = c.ok('bom.generate', { eventId: later.id });
  assert.equal(kitchen.pax, 200);
  assert.match(c.api('bom.generate', { eventId: later.id }).error.message, /already made for 200 guests/, 'no duplicate list');
  kitchen.items.forEach((b) => c.ok('bom.update', { bomId: b.id, procurementStatus: 'Received in Kitchen', procuredQty: b.requiredQuantity }));
  c.ok('staff.add', { eventId: later.id, staffRole: 'F&B Waiters', headcount: 12, ratePerHead: 900 });
  board = c.ok('events.countdown', {}).events;
  assert.deepEqual([board[1].status, board[1].checks], ['On track', []], 'final count not due for a week yet');

  // The host adds guests: the count is locked higher, the kitchen list is now short and is made again for 220.
  const lock = c.ok('events.lockCount', { eventId: later.id, pax: 220 });
  assert.deepEqual([lock.kitchenNeedsUpdate, lock.kitchenListPax], [true, 200]);
  board = c.ok('events.countdown', {}).events;
  assert.deepEqual(board[1].checks.map((x) => x.text), ['Kitchen list is for 200 guests; the count is now 220: make it again']);
  const again = c.ok('bom.generate', { eventId: later.id });
  assert.equal(again.rescaledFrom, 200);
  const rice = again.items.find((b) => /Rice/.test(b.rawIngredient));
  assert.equal(rice.requiredQuantity, Math.ceil(16 * 220 / 200), 'rice for 220');
  assert.equal(rice.procurementStatus, 'To Order', 'more rice to buy');
  assert.match(c.ok('events.countdown', {}).events[1].checks[0].text, /ingredients still to order/);

  // WhatsApp: ask for the count (overdue), or confirm it once locked; the caterer's own name; the balance.
  const ask = c.ok('events.countdownWhatsapp', { eventId: soon.id });
  assert.match(ask.text, /^Dear Mehta Family,\n\nPlease confirm your final guest count for the Wedding Reception on .* today: it was due on /);
  assert.match(ask.text, /Balance: ₹1,20,000\./);
  assert.match(ask.text, /Thank you,\nSample Caterers$/);
  assert.equal(ask.url, 'https://wa.me/' + ask.phone + '?text=' + encodeURIComponent(ask.text));
  const confirmed = c.ok('events.countdownWhatsapp', { eventId: later.id });
  assert.match(confirmed.text, /is confirmed: 220 guests at ₹1,500 a plate\. Our kitchen is preparing for 220\./);

  c.as('viewer@example.com');
  assert.equal(c.api('events.countdown', {}).ok, true, 'a viewer sees the board');
  assert.equal(c.api('events.lockCount', { eventId: soon.id, pax: 150 }).error.code, 'FORBIDDEN');
});
