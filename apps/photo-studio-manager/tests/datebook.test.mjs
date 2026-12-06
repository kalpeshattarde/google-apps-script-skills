// Bookings, money and the Date Book in AKcelerateHQ Photography & Studio Shoot Manager (src/Code.gs, PhotoModule), on
// in-memory fakes through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function studio() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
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
  const shoot = (o) => ok('shoots.create', Object.assign({
    clientName: 'Sample Client ' + (++n), clientPhone: '+91 55500 06' + String(100 + n), shootType: 'Wedding', shootDate: day(10),
    callTime: '09:00 AM', location: 'Sample Venue ' + n, totalPackageFee: 100000, advanceDeposit: 30000
  }, o));
  return { env, api, ok, today, day, nice, shoot, as: (u) => { user = u; } };
}

test('only money received is recorded as paid: a blank advance is ₹0, not 30% with a receipt', () => {
  const s = studio();
  const sh = s.shoot({ advanceDeposit: '' });
  assert.deepEqual([sh.advanceDeposit, sh.balanceDue], [0, 100000]);
  const paid = s.ok('payments.list', { shootId: sh.id }).filter((p) => p.paymentStatus === 'Paid');
  assert.equal(paid.length, 0, 'no "Paid" receipt for money that never came');
  assert.match(s.api('shoots.create', { clientName: 'X', shootType: 'Wedding', shootDate: s.day(5), location: 'Hall' }).error.message, /package fee/);
  assert.match(s.api('shoots.create', { clientName: 'X', shootType: 'Wedding', shootDate: s.day(5), location: 'Hall', totalPackageFee: 1000, advanceDeposit: 5000 }).error.message, /more than the package fee/);
});

test('a photographer is booked once a day, unless staff book a second shoot deliberately', () => {
  const s = studio();
  const first = s.shoot({ assignedLead: 'Sample Photographer A', shootDate: s.day(12), callTime: '04:00 PM' });
  const clash = s.api('shoots.create', { clientName: 'Second Couple', shootType: 'Engagement', shootDate: s.day(12), location: 'Hall', totalPackageFee: 50000, assignedLead: 'sample photographer a' });
  assert.equal(clash.error.code, 'CONFLICT');
  assert.equal(clash.error.message, 'Sample Photographer A is already booked on ' + s.nice(s.day(12)) + ': Wedding for ' + first.clientName + ' at 04:00 PM (' + first.id + ').');
  s.ok('shoots.create', { clientName: 'Morning Shoot', clientPhone: '+91 55500 06099', shootType: 'Portrait', shootDate: s.day(12), location: 'Studio', totalPackageFee: 15000, assignedLead: 'Sample Photographer A', allowSameDay: true });
  s.shoot({ assignedLead: 'Sample Photographer B', shootDate: s.day(12) });
  s.shoot({ shootDate: s.day(12) }); // nobody named yet: nothing to clash with
  const moved = s.shoot({ assignedLead: 'Sample Photographer B', shootDate: s.day(20) });
  assert.equal(s.api('shoots.update', { id: moved.id, shootDate: s.day(12) }).error.code, 'CONFLICT', 'moving a shoot onto a booked day is checked too');
});

test('the stage moves only through its own action; delivering on credit is an admin decision with a reason', () => {
  const s = studio();
  const sh = s.shoot({});
  assert.equal(s.ok('shoots.update', { id: sh.id, stage: 'Delivered', notes: 'Changed venue' }).stage, 'Booked');
  s.as('editor@example.com');
  assert.equal(s.api('shoots.updateStage', { id: sh.id, stage: 'Delivered', forceDelivery: true, reason: 'Trusted client' }).error.code, 'BALANCE_DUE');
  s.as('owner@example.com');
  assert.match(s.api('shoots.updateStage', { id: sh.id, stage: 'Delivered', forceDelivery: true }).error.message, /with a written reason/);
  const done = s.ok('shoots.updateStage', { id: sh.id, stage: 'Delivered', forceDelivery: true, reason: 'Trusted client, pays on the 1st' });
  assert.match(done.notes, /Delivered with ₹70,000 due: Trusted client, pays on the 1st \(owner@example\.com, /);
});

test("date book: booked days with who is free, the studio's own day, and gear not checked before tomorrow's shoot", () => {
  const s = studio();
  const today = s.shoot({ assignedLead: 'Sample Photographer A', shootDate: s.today, clientName: 'Today Couple' });
  const tomorrow = s.shoot({ assignedLead: 'Sample Photographer B', shootDate: s.day(1), callTime: '07:00 AM' });
  const month = s.shoot({ assignedLead: 'Sample Photographer A', shootDate: s.day(30) });
  s.shoot({ assignedLead: 'Sample Photographer C', shootDate: s.day(80) }); // after 45 days

  const book = s.ok('shoots.dateBook', { date: s.day(1) });
  assert.deepEqual(book.team, ['Sample Photographer A', 'Sample Photographer B', 'Sample Photographer C']);
  assert.deepEqual(book.booked.map((d) => [d.date, d.shoots.map((x) => x.id)]), [[s.today, [today.id]], [s.day(1), [tomorrow.id]], [s.day(30), [month.id]]]);
  assert.deepEqual(book.booked[0].free, ['Sample Photographer B', 'Sample Photographer C']);
  assert.equal(book.booked[1].shoots[0].warn, '6 gear items not checked before leaving');
  assert.equal(book.booked[2].shoots[0].warn, '', 'a month away, nothing to pack yet');
  assert.deepEqual([book.check.busy.map((x) => x.lead), book.check.free], [['Sample Photographer B'], ['Sample Photographer A', 'Sample Photographer C']]);

  s.as('viewer@example.com');
  assert.equal(s.api('shoots.dateBook', {}).ok, true, 'anyone signed in can answer "are you free on my date?"');
});
