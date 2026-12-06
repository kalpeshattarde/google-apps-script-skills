// Billing tests for AKcelerateHQ Invoice Manager (invoice numbering + overdue reminders) on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };

test('invoices.issue assigns sequential, unique numbers', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const r1 = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', amount: 1000, dueDate: '" + day(10) + "' })");
  const r2 = run("api('invoices.issue', { customerName: 'Globex', customerEmail: 'g@example.com', amount: 2500, dueDate: '" + day(10) + "' })");
  assert.equal(r1.ok, true, JSON.stringify(r1.error || ''));
  assert.equal(r1.data.number, 'INV-000001');
  assert.equal(r2.data.number, 'INV-000002');
  assert.equal(r1.data.status, 'Sent');
});

test('invoices.markPaid sets status Paid', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const r = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', amount: 1000, dueDate: '" + day(10) + "' })");
  const paid = run("api('invoices.markPaid', { id: '" + r.data.id + "' })");
  assert.equal(paid.ok, true, JSON.stringify(paid.error || ''));
  assert.equal(paid.data.status, 'Paid');
});

test('overdue reminder emails once a day and marks the invoice Overdue (idempotent)', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("api('invoices.issue', { customerName: 'Late Co', customerEmail: 'late@example.com', amount: 5000, dueDate: '" + day(-5) + "' })");
  run("api('invoices.issue', { customerName: 'OnTime', customerEmail: 'ok@example.com', amount: 3000, dueDate: '" + day(10) + "' })"); // not due

  const first = run('invoiceOverdueReminders()');
  assert.equal(first.overdue, 1, 'only the past-due invoice');
  assert.equal(first.emailed, 1);
  assert.equal(state.mail.length, 1);
  assert.equal(state.mail[0].to, 'late@example.com');

  const after = state.mail.length;
  const second = run('invoiceOverdueReminders()');
  assert.equal(second.overdue, 0, 'already handled today');
  assert.equal(state.mail.length, after, 'no second email the same day');
});

test('Invoices is internal — records.create cannot forge an invoice number', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('records.create', { table: 'Invoices', record: { number: 'INV-999999', customerName: 'Hacker', amount: 1 } })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND', 'internal table is not reachable via records.*');
});

test('recordPayment keeps history and computes the balance; status Part-paid → Paid', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const id = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', amount: 1000, dueDate: '" + day(10) + "' }).data.id");

  const r1 = run("api('invoices.recordPayment', { id: '" + id + "', amount: 400, method: 'UPI' })");
  assert.equal(r1.ok, true, JSON.stringify(r1.error || ''));
  assert.equal(r1.data.invoice.status, 'Part-paid');
  assert.equal(r1.data.balance, 600);

  const r2 = run("api('invoices.recordPayment', { id: '" + id + "', amount: 600, method: 'Bank' })");
  assert.equal(r2.data.invoice.status, 'Paid');
  assert.equal(r2.data.balance, 0);

  const st = run("api('invoices.statement', { id: '" + id + "' })");
  assert.equal(st.data.payments.length, 2, 'both payments kept as history');
  assert.equal(st.data.paid, 1000);
  assert.equal(st.data.balance, 0);
});

test('a payment beyond the outstanding balance is refused', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const id = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', amount: 1000, dueDate: '" + day(10) + "' }).data.id");
  const over = run("api('invoices.recordPayment', { id: '" + id + "', amount: 1500 })");
  assert.equal(over.ok, false);
  assert.equal(over.error.code, 'VALIDATION');
});

test('cannot record a payment against a cancelled invoice', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const id = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', amount: 1000, dueDate: '" + day(10) + "' }).data.id");
  run("Db.setFields('Invoices', '" + id + "', { status: 'Cancelled' })");
  const res = run("api('invoices.recordPayment', { id: '" + id + "', amount: 100 })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});

test('issue from line items computes subtotal, tax and a penny-exact total', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const lines = [
    { description: 'Design', quantity: 3, unitPrice: 100, taxRate: 18 },   // 300 + 54 = 354
    { description: 'Hosting', quantity: 1, unitPrice: 99.99, taxRate: 18 }  // 99.99 + 18.00 = 117.99
  ];
  const r = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', dueDate: '" + day(10) + "', lines: " + JSON.stringify(lines) + " })");
  assert.equal(r.ok, true, JSON.stringify(r.error || ''));
  assert.equal(r.data.subtotal, 399.99);
  assert.equal(r.data.tax, 72);
  assert.equal(r.data.amount, 471.99);
  assert.equal(r.data.amount, Math.round((r.data.subtotal + r.data.tax) * 100) / 100, 'subtotal + tax === total to the penny');

  const st = run("api('invoices.statement', { id: '" + r.data.id + "' })");
  assert.equal(st.data.lines.length, 2);
  assert.equal(st.data.lines[0].lineTotal, 354);
  assert.equal(st.data.lines[1].lineTotal, 117.99);
});

test('a line item with zero quantity is refused', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('invoices.issue', { customerName: 'Acme', lines: [{ description: 'x', quantity: 0, unitPrice: 100 }] })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});

test('an itemised invoice reconciles: paying the computed total marks it Paid', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const lines = [{ description: 'Service', quantity: 2, unitPrice: 250, taxRate: 18 }]; // 500 + 90 = 590
  const inv = run("api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', dueDate: '" + day(10) + "', lines: " + JSON.stringify(lines) + " }).data");
  assert.equal(inv.amount, 590);
  const pay = run("api('invoices.recordPayment', { id: '" + inv.id + "', amount: 590 })");
  assert.equal(pay.data.invoice.status, 'Paid');
  assert.equal(pay.data.balance, 0);
});

test('invoices.aging categorizes outstanding receivables into aging buckets', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  // Current (due in future)
  run("api('invoices.issue', { customerName: 'Future Inc', amount: 1000, dueDate: '" + day(15) + "' })");
  // 1-30 days overdue
  run("api('invoices.issue', { customerName: 'Past Inc', amount: 2000, dueDate: '" + day(-10) + "' })");
  // Paid (should be excluded)
  const paidInv = run("api('invoices.issue', { customerName: 'Paid Inc', amount: 500, dueDate: '" + day(-5) + "' })").data;
  run("api('invoices.recordPayment', { id: '" + paidInv.id + "', amount: 500 })");

  const aging = run("api('invoices.aging', {})");
  assert.equal(aging.ok, true);
  assert.equal(aging.data.totalReceivables, 3000);
  assert.equal(aging.data.totalOverdue, 2000);
  assert.equal(aging.data.overdueCount, 1);
  assert.equal(aging.data.buckets.current, 1000);
  assert.equal(aging.data.buckets.days1to30, 2000);
});

test('invoices.void cancels unpaid invoice with audit reason', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const inv = run("api('invoices.issue', { customerName: 'Bad Order', amount: 1500, dueDate: '" + day(5) + "' })").data;

  const v = run("api('invoices.void', { id: '" + inv.id + "', reason: 'Customer cancelled project' })");
  assert.equal(v.ok, true);
  assert.equal(v.data.invoice.status, 'Cancelled');

  // Attempting to void again fails
  const vAgain = run("api('invoices.void', { id: '" + inv.id + "' })");
  assert.equal(vAgain.ok, false);
  assert.equal(vAgain.error.code, 'VALIDATION');
});

test('customers.statement compiles full invoice and payment ledger', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const inv1 = run("api('invoices.issue', { customerName: 'Acme Corp', customerEmail: 'acme@test.com', amount: 5000, dueDate: '" + day(10) + "' })").data;
  const inv2 = run("api('invoices.issue', { customerName: 'Acme Corp', customerEmail: 'acme@test.com', amount: 3000, dueDate: '" + day(15) + "' })").data;

  // Pay 2000 towards inv1
  run("api('invoices.recordPayment', { id: '" + inv1.id + "', amount: 2000 })");

  const st = run("api('customers.statement', { customerEmail: 'acme@test.com' })");
  assert.equal(st.ok, true);
  assert.equal(st.data.totalBilled, 8000);
  assert.equal(st.data.totalPaid, 2000);
  assert.equal(st.data.netBalance, 6000);
  assert.equal(st.data.invoices.length, 2);
  assert.equal(st.data.payments.length, 1);
});

test('invoices.generateRecurring creates next cycle invoice with carried line items', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const lines = [{ description: 'SaaS Retainer', quantity: 1, unitPrice: 10000, taxRate: 18 }];
  const src = run("api('invoices.issue', { customerName: 'Client X', customerEmail: 'cx@test.com', dueDate: '" + day(10) + "', lines: " + JSON.stringify(lines) + " })").data;

  const next = run("api('invoices.generateRecurring', { id: '" + src.id + "' })");
  assert.equal(next.ok, true);
  assert.notEqual(next.data.invoice.id, src.id);
  assert.notEqual(next.data.invoice.number, src.number);
  assert.equal(next.data.invoice.amount, 11800);
  assert.equal(next.data.invoice.status, 'Sent');
  assert.equal(next.data.lines.length, 1);
  assert.equal(next.data.lines[0].description, 'SaaS Retainer');
});

test('seedSampleData populates rich realistic billing and quote data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.customers, 4);
  assert.equal(res.data.seeded.invoices, 4);
  assert.equal(res.data.seeded.quotes, 2);

  const invs = run("Db.query('Invoices', {}).rows");
  assert.equal(invs.length, 4);

  const aging = run("api('invoices.aging')");
  assert.equal(aging.ok, true);
  assert.ok(aging.data.totalReceivables > 0);
  assert.ok(aging.data.overdueCount >= 1);
});

test('invoices.payments lists the payments ledger newest first with invoice details; the table stays sealed', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const a = run("api('invoices.issue', { customerName: 'Acme', amount: 1000 })").data;
  const b = run("api('invoices.issue', { customerName: 'Globex', amount: 500 })").data;
  run("api('invoices.recordPayment', { id: '" + a.id + "', amount: 400, method: 'UPI' })");
  run("Utilities.sleep(5)");
  run("api('invoices.recordPayment', { id: '" + b.id + "', amount: 500, method: 'Bank' })");
  // Make the second payment unambiguously newer (the fake clock can give both the same millisecond).
  run("Db.updateWhere('InvoicePayments', function (r) { if (r.invoiceId === '" + b.id + "') r.paidAt = new Date(Date.now() + 60000); })");

  const res = run("api('invoices.payments', {})");
  assert.equal(res.ok, true, JSON.stringify(res.error || ''));
  assert.equal(res.data.total, 2);
  assert.equal(res.data.rows[0].invoiceNumber, b.number, 'newest first');
  assert.equal(res.data.rows[0].customerName, 'Globex');
  assert.equal(res.data.rows[1].invoiceNumber, a.number);
  assert.equal(res.data.rows[1].amount, 400);

  const generic = run("api('records.list', { table: 'InvoicePayments' })");
  assert.equal(generic.ok, false, 'payment history is not reachable through records.*');
});

test('invoices.whatsapp formats click-to-chat payment reminder with balance and customer details', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const cust = run("Db.create('Customers', { name: 'Acme Pvt Ltd', email: 'billing@acme.example', phone: '+91 98765 11111' })");
  const inv = run("api('invoices.issue', { customerId: '" + cust.id + "', customerName: 'Acme Pvt Ltd', amount: 50000, dueDate: '2026-12-01' })").data;

  const res = run("api('invoices.whatsapp', { invoiceId: '" + inv.id + "' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.phone, '919876511111');
  assert.match(res.data.text, /Hello Acme/);
  assert.match(res.data.text, /50,000/);
  assert.match(res.data.text, /01 Dec 2026/);
  assert.match(res.data.url, /^https:\/\/wa\.me\/919876511111\?text=/);

  // After partial payment, reminder reflects remaining balance
  run("api('invoices.recordPayment', { id: '" + inv.id + "', amount: 20000, method: 'UPI' })");
  const res2 = run("api('invoices.whatsapp', { invoiceId: '" + inv.id + "' })");
  assert.equal(res2.ok, true);
  assert.match(res2.data.text, /30,000/);

  // Overdue notice mode
  const resOverdue = run("api('invoices.whatsapp', { invoiceId: '" + inv.id + "', mode: 'overdue' })");
  assert.equal(resOverdue.ok, true);
  assert.equal(resOverdue.data.mode, 'overdue');
  assert.match(resOverdue.data.text, /urgent reminder/);
  assert.match(resOverdue.data.text, /30,000/);

  // Receipt mode
  const resReceipt = run("api('invoices.whatsapp', { invoiceId: '" + inv.id + "', mode: 'receipt' })");
  assert.equal(resReceipt.ok, true);
  assert.equal(resReceipt.data.mode, 'receipt');
  assert.match(resReceipt.data.text, /thank you for your payment/);

  // Share mode with custom phone
  const resShare = run("api('invoices.whatsapp', { invoiceId: '" + inv.id + "', mode: 'share', phone: '+91 99999 88888' })");
  assert.equal(resShare.ok, true);
  assert.equal(resShare.data.phone, '919999988888');
  assert.equal(resShare.data.mode, 'share');
  assert.match(resShare.data.text, /please find invoice/);
  assert.match(resShare.data.text, /50,000/);
});
