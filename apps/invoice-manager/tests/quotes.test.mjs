// Quote + quote→invoice conversion tests for AKcelerateHQ Invoice Manager on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };
const LINES = [{ description: 'Service', quantity: 2, unitPrice: 250, taxRate: 18 }]; // 500 + 90 = 590

test('quotes.create prices lines and assigns a QUO number', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const q = run("api('quotes.create', { customerName: 'Acme', customerEmail: 'a@example.com', validUntil: '" + day(14) + "', lines: " + JSON.stringify(LINES) + " })");
  assert.equal(q.ok, true, JSON.stringify(q.error || ''));
  assert.equal(q.data.number, 'QUO-000001');
  assert.equal(q.data.amount, 590);
  assert.equal(q.data.status, 'Draft');
  const st = run("api('quotes.statement', { id: '" + q.data.id + "' })");
  assert.equal(st.data.lines.length, 1);
});

test('accept → convert issues a linked invoice with the same total', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const qid = run("api('quotes.create', { customerName: 'Acme', customerEmail: 'a@example.com', lines: " + JSON.stringify(LINES) + " }).data.id");
  assert.equal(run("api('quotes.setStatus', { id: '" + qid + "', status: 'Accepted' })").ok, true);

  const conv = run("api('quotes.convert', { id: '" + qid + "', dueDate: '" + day(10) + "' })");
  assert.equal(conv.ok, true, JSON.stringify(conv.error || ''));
  assert.ok(/^INV-\d{6}$/.test(conv.data.invoice.number), 'got a real invoice number');
  assert.equal(conv.data.invoice.amount, 590);
  assert.equal(conv.data.quote.status, 'Converted');
  assert.equal(conv.data.quote.convertedInvoiceId, conv.data.invoice.id, 'quote links to its invoice');

  const inv = run("api('invoices.statement', { id: '" + conv.data.invoice.id + "' })");
  assert.equal(inv.data.lines.length, 1);
  assert.equal(inv.data.lines[0].lineTotal, 590);
});

test('a converted quote cannot be converted again', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const qid = run("api('quotes.create', { customerName: 'Acme', lines: " + JSON.stringify(LINES) + " }).data.id");
  run("api('quotes.convert', { id: '" + qid + "' })");
  const again = run("api('quotes.convert', { id: '" + qid + "' })");
  assert.equal(again.ok, false);
  assert.equal(again.error.code, 'VALIDATION');
});

test('a declined quote cannot be converted', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const qid = run("api('quotes.create', { customerName: 'Acme', lines: " + JSON.stringify(LINES) + " }).data.id");
  run("api('quotes.setStatus', { id: '" + qid + "', status: 'Declined' })");
  const conv = run("api('quotes.convert', { id: '" + qid + "' })");
  assert.equal(conv.ok, false);
  assert.equal(conv.error.code, 'VALIDATION');
});

test('a quote with no line items is refused', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('quotes.create', { customerName: 'Acme' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});
