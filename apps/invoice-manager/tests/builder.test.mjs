// Invoice builder tests for AKcelerateHQ Invoice Manager (DocEngine totals, layouts, snapshots, PDF/email) on in-memory fakes.
// PDF conversion and email delivery are FAKES here (gas-mocks): they prove the request shaping,
// not that Apps Script renders the PDF or Gmail delivers it — that is live-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };
const J = (v) => JSON.stringify(v);

function env(user = 'owner@example.com') {
  let who = user;
  const e = loadGs(FILES, { activeUser: () => who });
  e.run('setupDatabase()');
  e.as = (email) => { who = email; e.run('Auth.invalidate()'); };
  e.api = (action, payload) => e.run(`api(${J(action)}, ${J(payload || {})})`);
  return e;
}
const ok = (res) => { assert.equal(res.ok, true, J(res.error || '')); return res.data; };

test('DocEngine: no adjustments prices exactly like the original line model', () => {
  const { run } = env();
  const c = run(`DocEngine.compute(${J([{ description: 'Service', quantity: 2, unitPrice: 250, taxRate: 18 }])})`);
  assert.equal(c.subtotal, 500);
  assert.equal(c.tax, 90);
  assert.equal(c.total, 590);
  assert.equal(c.lines[0].lineTotal, 590);
  assert.equal(c.discount, 0);
  assert.equal(c.taxMode, 'exclusive');
});

test('DocEngine: invariants hold to the cent across many discount/surcharge/tax-mode mixes', () => {
  const { run } = env();
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const cents = (n) => Math.round(n * 100);
  for (let i = 0; i < 300; i++) {
    const lines = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => ({
      description: 'x', quantity: [1, 2, 3, 0.5, 1.5, 7][Math.floor(rnd() * 6)],
      unitPrice: Math.round(rnd() * 100000) / 100, taxRate: [0, 5, 12, 18, 28][Math.floor(rnd() * 5)]
    }));
    const adj = {
      taxMode: rnd() < 0.5 ? 'inclusive' : 'exclusive',
      discountType: ['none', 'fixed', 'percent'][Math.floor(rnd() * 3)],
      surchargeType: ['none', 'fixed', 'percent'][Math.floor(rnd() * 3)],
      surchargeValue: Math.round(rnd() * 1000) / 100,
      shipping: Math.round(rnd() * 50000) / 100
    };
    const gross = lines.reduce((s, l) => s + Math.round(l.quantity * Math.round(l.unitPrice * 100)), 0) / 100;
    adj.discountValue = adj.discountType === 'percent' ? Math.round(rnd() * 5000) / 100 : Math.round(rnd() * gross * 100) / 100;
    const c = run(`DocEngine.compute(${J(lines)}, ${J(adj)})`);
    const sum = (k) => c.lines.reduce((s, l) => s + cents(l[k]), 0);
    assert.equal(sum('lineSubtotal'), cents(c.subtotal), 'Σ line net = subtotal');
    assert.equal(sum('lineTax'), cents(c.tax), 'Σ line tax = tax');
    assert.equal(sum('lineDiscount'), cents(c.discount), 'discount fully allocated');
    assert.equal(sum('lineAmount'), cents(c.gross), 'Σ line amount = gross');
    assert.equal(cents(c.subtotal) + cents(c.tax), cents(c.itemsTotal));
    assert.equal(cents(c.itemsTotal) + cents(c.surcharge) + cents(c.shipping), cents(c.total), 'total adds up');
    assert.equal(cents(c.gross) - cents(c.discount), adj.taxMode === 'inclusive' ? cents(c.itemsTotal) : cents(c.subtotal));
    c.lines.forEach(l => assert.ok(l.lineDiscount <= l.lineAmount + 1e-9 && l.lineSubtotal >= 0 && l.lineTax >= 0));
  }
});

test('DocEngine: inclusive tax backs the tax out of the price', () => {
  const { run } = env();
  const c = run(`DocEngine.compute(${J([{ description: 'Gross', quantity: 1, unitPrice: 118, taxRate: 18 }])}, { taxMode: 'inclusive' })`);
  assert.equal(c.subtotal, 100);
  assert.equal(c.tax, 18);
  assert.equal(c.total, 118);
});

test('invalid adjustments are refused with VALIDATION and burn no invoice number', () => {
  const e = env();
  const line = [{ description: 'A', quantity: 1, unitPrice: 100, taxRate: 0 }];
  const bad = [
    { discountType: 'fixed', discountValue: 101 },
    { discountType: 'percent', discountValue: 120 },
    { surchargeType: 'fixed', surchargeValue: -5 },
    { shipping: -1 }
  ];
  bad.forEach(adj => {
    const r = e.api('invoices.issue', Object.assign({ customerName: 'Acme', lines: line }, adj));
    assert.equal(r.ok, false, J(adj));
    assert.equal(r.error.code, 'VALIDATION');
  });
  assert.equal(ok(e.api('invoices.issue', { customerName: 'Acme', lines: line })).number, 'INV-000001', 'no gaps after refusals');
});

test('invoices.issue stores adjustments, details, ordered lines and layout/business snapshots', () => {
  const e = env();
  ok(e.api('records.create', { table: 'Businesses', record: { name: 'Kalp Studio', gstin: '27AAAAA0000A1Z5', bankName: 'HDFC', bankAccountId: '000123456789', ifsc: 'HDFC0000001', upiId: 'kalp@upi', isDefault: true } }));
  const lay = ok(e.api('layouts.save', { name: 'Teal', docType: 'Invoice', isDefault: true, config: { accent: '#0f766e', paper: 'Letter' } }));
  const inv = ok(e.api('invoices.issue', {
    customerName: 'Acme', customerEmail: 'a@example.com', customerAddress: '1 Road\nPune', customerGstin: '27BBBBB1111B1Z5',
    reference: 'PO-9', currency: 'inr', dueDate: day(15), terms: 'Net 15',
    discountType: 'percent', discountValue: 10, shipping: 50, taxMode: 'exclusive',
    lines: [
      { description: 'First', quantity: 1, unitPrice: 1000, taxRate: 18, unit: 'hr' },
      { description: 'Second', quantity: 2, unitPrice: 500, taxRate: 0 },
      { description: 'Third', quantity: 1, unitPrice: 0.5, taxRate: 5 }
    ]
  }));
  // gross 2000.50, discount 200.05 (10%); exact figures checked by the invariant test above.
  assert.equal(inv.gross, 2000.5);
  assert.equal(inv.discount, 200.05);
  assert.equal(inv.shipping, 50);
  assert.equal(inv.currency, 'INR');
  assert.equal(inv.layoutId, lay.id);
  assert.equal(JSON.parse(inv.layoutJson).accent, '#0f766e');
  assert.equal(JSON.parse(inv.businessJson).name, 'Kalp Studio');
  assert.equal(Math.round((inv.subtotal + inv.tax + inv.shipping) * 100), Math.round(inv.amount * 100));

  const st = ok(e.api('invoices.statement', { id: inv.id }));
  assert.deepEqual(st.lines.map(l => l.description), ['First', 'Second', 'Third'], 'document order kept');
  assert.equal(st.lines[0].unit, 'hr');
  assert.equal(st.balance, inv.amount);
});

test('a saved document keeps its layout and business even after both are edited', () => {
  const e = env();
  const biz = ok(e.api('records.create', { table: 'Businesses', record: { name: 'Old Name Ltd', isDefault: true } }));
  const lay = ok(e.api('layouts.save', { name: 'Brand', isDefault: true, config: { accent: '#112233' } }));
  const inv = ok(e.api('invoices.issue', { customerName: 'Acme', lines: [{ description: 'A', quantity: 1, unitPrice: 100 }] }));

  ok(e.api('layouts.save', { id: lay.id, name: 'Brand', isDefault: true, config: { accent: '#aabbcc' } }));
  ok(e.api('records.update', { table: 'Businesses', id: biz.id, patch: { name: 'New Name Ltd' } }));

  const html = ok(e.api('documents.render', { kind: 'invoice', id: inv.id })).html;
  assert.ok(html.includes('#112233'), 'old accent kept');
  assert.ok(!html.includes('#aabbcc'));
  assert.ok(html.includes('Old Name Ltd') && !html.includes('New Name Ltd'), 'old business kept');

  const inv2 = ok(e.api('invoices.issue', { customerName: 'Acme', lines: [{ description: 'A', quantity: 1, unitPrice: 100 }] }));
  const html2 = ok(e.api('documents.render', { kind: 'invoice', id: inv2.id })).html;
  assert.ok(html2.includes('#aabbcc') && html2.includes('New Name Ltd'), 'new documents use the current ones');
});

test('layouts.save whitelists the config and documents escape every value', () => {
  const e = env();
  const lay = ok(e.api('layouts.save', {
    name: 'Evil', config: {
      accent: 'red;}</style><script>alert(1)</script>', font: 'Comic', paper: 'A3', onload: 'x()',
      title: '<b>T</b>', sections: [{ key: 'items' }, { key: 'items' }, { key: 'script' }, { key: 'totals', show: false }]
    }
  }));
  assert.equal(lay.config.accent, '#334155');
  assert.equal(lay.config.font, 'sans');
  assert.equal(lay.config.paper, 'A4');
  assert.equal('onload' in lay.config, false);
  assert.deepEqual(JSON.parse(J(lay.config.sections.slice(0, 2))), [{ key: 'items', show: true }, { key: 'totals', show: false }]);
  assert.equal(lay.config.sections.filter(s => s.key === 'items').length, 1);
  assert.equal(lay.config.sections.find(s => s.key === 'header').show, false, 'unlisted sections stay hidden');

  const stored = e.run(`Db.all('Layouts')[0].config`);
  assert.ok(!/script|onload/.test(stored), 'only whitelisted config is stored');

  const inv = ok(e.api('invoices.issue', {
    customerName: '<img src=x onerror=alert(1)>', layoutId: lay.id, notes: '</style><script>x</script>',
    lines: [{ description: '<script>bad()</script>', quantity: 1, unitPrice: 10 }]
  }));
  const html = ok(e.api('documents.render', { kind: 'invoice', id: inv.id })).html;
  assert.ok(!/<script|<img src=x/i.test(html), 'no injected markup');
  assert.ok(html.includes('&lt;script&gt;bad()&lt;/script&gt;'));
  assert.ok(!html.includes('class="hdr"'), 'hidden header not rendered');
  const titled = e.run(`DocEngine.render({ kind: 'invoice' }, { title: '<b>T</b>' })`);
  assert.ok(titled.includes('&lt;b&gt;T&lt;/b&gt;') && !titled.includes('<b>T'), 'title escaped');
});

test('only one default layout per document type; an unknown layoutId is refused', () => {
  const e = env();
  const a = ok(e.api('layouts.save', { name: 'A', docType: 'Invoice', isDefault: true, config: {} }));
  const q = ok(e.api('layouts.save', { name: 'Q', docType: 'Quote', isDefault: true, config: {} }));
  const b = ok(e.api('layouts.save', { name: 'B', docType: 'Invoice', isDefault: true, config: {} }));
  const list = ok(e.api('layouts.list', {}));
  const byId = Object.fromEntries(list.map(l => [l.id, l]));
  assert.equal(byId[a.id].isDefault, false);
  assert.equal(byId[b.id].isDefault, true);
  assert.equal(byId[q.id].isDefault, true, 'other doc type untouched');
  const r = e.api('invoices.issue', { customerName: 'Acme', layoutId: 'nope', lines: [{ description: 'A', quantity: 1, unitPrice: 1 }] });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'VALIDATION');
  const qt = ok(e.api('quotes.create', { customerName: 'Acme', lines: [{ description: 'A', quantity: 1, unitPrice: 1 }] }));
  assert.equal(qt.layoutId, q.id, 'quotes pick the Quote default');
});

test('quote → invoice carries adjustments, details and line order; totals match exactly', () => {
  const e = env();
  const qt = ok(e.api('quotes.create', {
    customerName: 'Acme', customerEmail: 'a@example.com', reference: 'RFQ-1', terms: 'Valid 30 days', taxMode: 'inclusive',
    discountType: 'fixed', discountValue: 99.99, surchargeType: 'percent', surchargeValue: 2.5, shipping: 120,
    lines: [{ description: 'Z', quantity: 3, unitPrice: 333.33, taxRate: 18 }, { description: 'A', quantity: 1, unitPrice: 10, taxRate: 5 }]
  }));
  const conv = ok(e.api('quotes.convert', { id: qt.id, dueDate: day(10) }));
  assert.equal(conv.invoice.amount, qt.amount);
  ['taxMode', 'discountType', 'discountValue', 'surchargeType', 'surchargeValue', 'shipping', 'reference', 'terms', 'discount', 'surcharge', 'tax', 'subtotal']
    .forEach(f => assert.equal(conv.invoice[f], qt[f], f));
  const st = ok(e.api('invoices.statement', { id: conv.invoice.id }));
  assert.deepEqual(st.lines.map(l => l.description), ['Z', 'A']);
});

test('recurring cycle re-prices with the same adjustments and keeps line order', () => {
  const e = env();
  const src = ok(e.api('invoices.issue', {
    customerName: 'Acme', discountType: 'percent', discountValue: 10, shipping: 25,
    lines: [{ description: 'B', quantity: 1, unitPrice: 200, taxRate: 18 }, { description: 'A', quantity: 1, unitPrice: 100 }]
  }));
  const next = ok(e.api('invoices.generateRecurring', { id: src.id }));
  assert.equal(next.invoice.amount, src.amount);
  assert.equal(next.invoice.discount, src.discount);
  assert.notEqual(next.invoice.number, src.number);
  assert.deepEqual(next.lines.map(l => l.description), ['B', 'A']);

  // Its layout was deleted since: the next cycle falls back to the current default instead of failing.
  const lay = ok(e.api('layouts.save', { name: 'Gone', config: { accent: '#123456' } }));
  const src2 = ok(e.api('invoices.issue', { customerName: 'Acme', layoutId: lay.id, lines: [{ description: 'A', quantity: 1, unitPrice: 1 }] }));
  ok(e.api('layouts.remove', { id: lay.id }));
  const next2 = ok(e.api('invoices.generateRecurring', { id: src2.id }));
  assert.equal(next2.invoice.layoutId, '');
});

test('legacy amount-only invoice still renders (synthetic single line)', () => {
  const e = env();
  const inv = ok(e.api('invoices.issue', { customerName: 'Acme', amount: 1500, notes: 'Consulting' }));
  const html = ok(e.api('documents.render', { kind: 'invoice', id: inv.id })).html;
  assert.ok(html.includes('Consulting'));
  assert.ok(html.includes('₹1,500.00'));
});

test('documents.pdf converts the rendered HTML (fake converter) and names the file by number', () => {
  const e = env();
  const inv = ok(e.api('invoices.issue', { customerName: 'Acme', lines: [{ description: 'PDF line', quantity: 1, unitPrice: 100 }] }));
  const pdf = ok(e.api('documents.pdf', { kind: 'invoice', id: inv.id }));
  assert.equal(pdf.filename, 'INV-000001.pdf');
  assert.equal(pdf.mimeType, 'application/pdf');
  const text = Buffer.from(pdf.base64, 'base64').toString('utf8');
  assert.ok(text.startsWith('%PDF-FAKE') && text.includes('PDF line'), 'converted from the rendered document');
  assert.equal(e.api('documents.pdf', { kind: 'receipt', id: inv.id }).error.code, 'VALIDATION');
});

test('documents.email sends the PDF once, guards double-sends, and marks a draft quote Sent', () => {
  const e = env();
  const noEmail = ok(e.api('invoices.issue', { customerName: 'NoMail', lines: [{ description: 'A', quantity: 1, unitPrice: 1 }] }));
  assert.equal(e.api('documents.email', { kind: 'invoice', id: noEmail.id }).error.code, 'VALIDATION');
  assert.equal(e.state.mail.length, 0);

  const qt = ok(e.api('quotes.create', { customerName: 'Acme', customerEmail: 'buyer@example.com', lines: [{ description: 'A', quantity: 1, unitPrice: 100 }] }));
  const sent = ok(e.api('documents.email', { kind: 'quote', id: qt.id, message: 'Hi <b>there</b>' }));
  assert.equal(sent.sentTo, 'buyer@example.com');
  assert.equal(sent.status, 'Sent');
  assert.equal(e.state.mail.length, 1);
  const mail = e.state.mail[0];
  assert.equal(mail.to, 'buyer@example.com');
  assert.equal(mail.attachments.length, 1);
  assert.equal(mail.attachments[0].name, 'QUO-000001.pdf');
  assert.ok(mail.htmlBody.includes('&lt;b&gt;there&lt;/b&gt;'), 'personal message escaped');

  const again = e.api('documents.email', { kind: 'quote', id: qt.id });
  assert.equal(again.ok, false);
  assert.equal(again.error.code, 'CONFLICT');
  assert.equal(e.state.mail.length, 1, 'no duplicate send');
  ok(e.api('documents.email', { kind: 'quote', id: qt.id, force: true }));
  assert.equal(e.state.mail.length, 2);
});

test('roles: viewers can render but not save layouts or email; only admins edit the business', () => {
  const e = env();
  e.run(`Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true }, { email: 'owner@example.com', role: 'admin' })`);
  e.run(`Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true }, { email: 'owner@example.com', role: 'admin' })`);
  const inv = ok(e.api('invoices.issue', { customerName: 'Acme', customerEmail: 'a@example.com', lines: [{ description: 'A', quantity: 1, unitPrice: 1 }] }));
  e.as('viewer@example.com');
  ok(e.api('documents.render', { kind: 'invoice', id: inv.id }));
  ok(e.api('builder.bootstrap', {}));
  assert.equal(e.api('layouts.save', { name: 'X', config: {} }).error.code, 'FORBIDDEN');
  assert.equal(e.api('documents.email', { kind: 'invoice', id: inv.id }).error.code, 'FORBIDDEN');
  e.as('editor@example.com');
  ok(e.api('layouts.save', { name: 'X', config: {} }));
  assert.equal(e.api('records.create', { table: 'Businesses', record: { name: 'Mine' } }).error.code, 'FORBIDDEN');
});

test('the engine source is self-contained (the browser runs the same code)', () => {
  const { run } = env();
  const src = run('docEngineFactory_.toString()');
  assert.ok(!/<\/script/i.test(src), 'safe to print inside a <script> tag');
  const client = new Function(src + '\nreturn docEngineFactory_();')();
  const lines = [{ description: 'A', quantity: 3, unitPrice: 333.33, taxRate: 18 }, { description: 'B', quantity: 1, unitPrice: 0.99, taxRate: 5 }];
  const adj = { taxMode: 'inclusive', discountType: 'percent', discountValue: 7.5, surchargeType: 'fixed', surchargeValue: 10, shipping: 3 };
  assert.deepEqual(client.compute(lines, adj), JSON.parse(J(run(`DocEngine.compute(${J(lines)}, ${J(adj)})`))));
  assert.equal(client.words(1234567.5, 'INR'), 'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only');
  assert.equal(client.money(1234567.5, 'INR'), '₹12,34,567.50');
  assert.equal(client.money(1234567.5, 'USD', 'code'), 'USD 1,234,567.50');
});
