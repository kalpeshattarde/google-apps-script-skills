// Fee-plan (instalment) tests for AKcelerateHQ Coaching Academy Manager on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };

function newBatch(run, fee) {
  run('setupDatabase()');
  return run("Db.create('Batches', { name: 'Physics XI', subject: 'Physics', fee: " + (fee || 1000) + ", status: 'Active' }).id");
}

test('fees.generate splits the batch fee into penny-exact Due instalments', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run, 1000);
  const r = run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'sara@example.com', studentName: 'Sara', installments: 3, intervalDays: 30, firstDueDate: '" + day(5) + "' })");
  assert.equal(r.ok, true, JSON.stringify(r.error || ''));
  assert.equal(r.data.installments, 3);
  const cents = r.data.schedule.map(x => Math.round(x.amount * 100)); // money as integer cents
  assert.equal(cents.join(','), '33333,33333,33334');
  assert.equal(cents.reduce((s, c) => s + c, 0), 100000, 'instalments sum to the total, to the penny');
  assert.equal(r.data.schedule.map(x => x.installmentNo).join(','), '1,2,3');
  assert.ok(r.data.schedule.every(x => x.status === 'Due' && x.plan === 'Physics XI'));
});

test('fees.forStudent reports outstanding, and recording a payment reduces it', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run, 1000);
  const first = run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'sara@example.com', studentName: 'Sara', installments: 3, firstDueDate: '" + day(5) + "' }).data.schedule[0].id");
  assert.equal(run("api('fees.forStudent', { studentEmail: 'sara@example.com' }).data.outstanding"), 1000);

  run("Db.setFields('Payments', '" + first + "', { status: 'Paid' })"); // kit payments.record does this in production
  assert.equal(run("api('fees.forStudent', { studentEmail: 'sara@example.com' }).data.outstanding"), 666.67);
});

test('fees are not generated twice for the same student + batch', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run, 1000);
  run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'sara@example.com', installments: 2 })");
  const dup = run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'sara@example.com', installments: 2 })");
  assert.equal(dup.ok, false);
  assert.equal(dup.error.code, 'VALIDATION');
});

test('generating fees for a missing batch fails', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  newBatch(run, 1000);
  const res = run("api('fees.generate', { batchId: 'nope', studentEmail: 'sara@example.com' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('fees.recordPayment updates instalment to Paid and recomputes student balance', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run, 1200);
  const sched = run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'sara@example.com', installments: 3 })").data.schedule;
  
  const rec = run(`api('fees.recordPayment', { paymentId: '${sched[0].id}', amount: 400, method: 'UPI', note: 'TXN-1234' })`);
  assert.equal(rec.ok, true);
  assert.equal(rec.data.payment.status, 'Paid');
  assert.equal(rec.data.remaining.outstanding, 800);
});

test('fees.whatsapp formats parent fee reminder with student name, batch and amount', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run, 1500);

  // Create student record with parent phone
  run("Db.create('Customers', { name: 'Karan Sharma', email: 'karan@example.com', phone: '+91 98765 12345' })");
  const sched = run("api('fees.generate', { batchId: '" + bid + "', studentEmail: 'karan@example.com', studentName: 'Karan Sharma', installments: 3, firstDueDate: '" + day(3) + "' })").data.schedule;

  // 1. WhatsApp reminder using customer profile phone
  const res1 = run(`api('fees.whatsapp', { paymentId: '${sched[0].id}' })`);
  assert.equal(res1.ok, true, JSON.stringify(res1.error || ''));
  assert.equal(res1.data.phone, '919876512345');
  assert.ok(res1.data.url.startsWith('https://wa.me/919876512345'));
  assert.ok(res1.data.text.includes('Karan Sharma'));
  assert.ok(res1.data.text.includes('500'));
  assert.ok(res1.data.text.includes('Physics XI'));

  // 2. WhatsApp reminder for total student balance
  const res2 = run("api('fees.whatsapp', { studentEmail: 'karan@example.com' })");
  assert.equal(res2.ok, true);
  assert.ok(res2.data.text.includes('1,500'));

  // 3. Fallback when phone is passed explicitly
  const res3 = run(`api('fees.whatsapp', { paymentId: '${sched[1].id}', phone: '9822334455' })`);
  assert.equal(res3.ok, true);
  assert.equal(res3.data.phone, '919822334455');

  // 4. Overdue and receipt modes
  const resOverdue = run(`api('fees.whatsapp', { paymentId: '${sched[1].id}', mode: 'overdue' })`);
  assert.equal(resOverdue.ok, true);
  assert.ok(resOverdue.data.text.includes('urgent reminder'));

  const resReceipt = run(`api('fees.whatsapp', { paymentId: '${sched[1].id}', mode: 'receipt' })`);
  assert.equal(resReceipt.ok, true);
  assert.ok(resReceipt.data.text.includes('thank you for paying'));
});
