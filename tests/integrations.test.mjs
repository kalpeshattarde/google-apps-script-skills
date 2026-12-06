// Tests for templates/integrations on the in-memory fakes.
// Reports.gs (DriveApp/DocumentApp) is loaded but not executed here: it needs
// a real Google account — see VALIDATION-REPORT.md "Requires Google account".
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const INTEGRATIONS = ['WhatsApp.gs', 'AutomateChats.gs', 'Razorpay.gs', 'AiClient.gs', 'AiTools.gs', 'Messaging.gs', 'Reports.gs', 'AgentApi.gs', 'DriveFiles.gs', 'Stripe.gs', 'Shopify.gs', 'Slack.gs', 'Twilio.gs', 'PdfEngine.gs', 'GmailSync.gs', 'CalendarSync.gs', 'FormsBridge.gs', 'OAuth2Client.gs', 'ExcelBridge.gs', 'StudioSteps.gs', 'ChatAddOn.gs', 'LinkPreviews.gs', 'LookerConnector.gs', 'OpenWA.gs']
  .map(f => 'templates/integrations/' + f);

function fresh(options) {
  const env = loadGs([...BACKEND_FILES, ...INTEGRATIONS], options);
  env.run('setupDatabase()');
  env.setProp = (k, v) => env.run(`PropertiesService.getScriptProperties().setProperty(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
  return env;
}
const plain = v => JSON.parse(JSON.stringify(v));

test('integration files load in any order with the backend', () => {
  assert.doesNotThrow(() => loadGs([...INTEGRATIONS, ...BACKEND_FILES].reverse()));
});

// ------------------------------------------------------------ Razorpay
test('Razorpay signatures match the documented HMAC formats', () => {
  const { run, setProp } = fresh();
  setProp('RAZORPAY_KEY_SECRET', 'test_secret');
  const hmac = s => crypto.createHmac('sha256', 'test_secret').update(s).digest('hex');
  const sig = hmac('order_ABC|pay_XYZ');
  assert.equal(run(`Razorpay.verifyCheckoutSignature('order_ABC', 'pay_XYZ', '${sig}')`), true);
  assert.equal(run(`Razorpay.verifyCheckoutSignature('order_OTHER', 'pay_XYZ', '${sig}')`), false);
  const linkSig = hmac('plink_1|ref_9|paid|pay_2');
  assert.equal(run(`Razorpay.verifyPaymentLinkCallback({ razorpay_payment_link_id: 'plink_1', razorpay_payment_link_reference_id: 'ref_9', razorpay_payment_link_status: 'paid', razorpay_payment_id: 'pay_2', razorpay_signature: '${linkSig}' })`), true);
  assert.equal(run(`Razorpay.verifyPaymentLinkCallback({ razorpay_payment_link_id: 'plink_1', razorpay_payment_link_reference_id: 'ref_9', razorpay_payment_link_status: 'paid', razorpay_payment_id: 'pay_3', razorpay_signature: '${linkSig}' })`), false);
});

test('Razorpay: amounts in paise, webhook settles only after API re-verification', () => {
  const { run, state, setProp } = fresh();
  setProp('RAZORPAY_KEY_ID', 'rzp_test'); setProp('RAZORPAY_KEY_SECRET', 's'); setProp('WEBHOOK_KEY_RAZORPAY', 'wk');
  const row = run(`Db.create('Payments', { customerName: 'Asha', amount: 1499.5, dueDate: '2026-11-01' })`);
  let apiPayment = { id: 'pay_1', status: 'captured', amount: 149950, currency: 'INR', method: 'upi', created_at: 1790000000 };
  state.fetchResponder = (url, params) => {
    if (url.endsWith('/orders')) return { status: 200, body: { id: 'order_1', amount: JSON.parse(params.payload).amount } };
    if (url.includes('/payments/pay_1')) return { status: 200, body: apiPayment };
    return { status: 404, body: '{}' };
  };
  assert.equal(run(`Razorpay.createOrder(1499.5, 'INR', 'r1').amount`), 149950);
  assert.match(state.fetchCalls[0].params.headers.Authorization, /^Basic /);

  const event = { event: 'payment_link.paid', payload: { payment_link: { entity: { id: 'plink_1', reference_id: row.id } }, payment: { entity: { id: 'pay_1' } } } };
  const post = () => run(`doPost({ parameter: { source: 'razorpay', key: 'wk' }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(event))} } })`);

  apiPayment = { ...apiPayment, amount: 100 }; // tampered/mismatched amount
  post(); run('processInbox()');
  assert.equal(run(`Db.get('Payments', '${row.id}').status`), 'Due', 'mismatched amount must not settle');

  state.cache.clear();
  run(`(() => { const s = getSpreadsheet_().getSheetByName('_Inbox'); s.deleteRows(2, s.getLastRow() - 1); })()`);
  apiPayment = { ...apiPayment, amount: 149950 };
  post(); run('processInbox()');
  const paid = run(`Db.get('Payments', '${row.id}')`);
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.reference, 'pay_1');
});

// ------------------------------------------------------------ WhatsApp
test('WhatsApp template request shape, no retry on 5xx, statuses applied from webhook', () => {
  const { run, state, setProp } = fresh();
  setProp('WABA_TOKEN', 't'); setProp('WABA_PHONE_ID', '123'); setProp('WEBHOOK_KEY_WHATSAPP', 'k');
  state.fetchResponder = () => ({ status: 200, body: { messages: [{ id: 'wamid.A' }] } });
  const id = run(`WhatsApp.sendTemplate('098765 43210', 'payment_reminder', 'en_US', ['Asha', 1499], { headerImageUrl: 'https://example.com/a.png' })`);
  assert.equal(id, 'wamid.A');
  const call = state.fetchCalls[0];
  assert.equal(call.url, 'https://graph.facebook.com/v25.0/123/messages');
  const body = JSON.parse(call.params.payload);
  assert.equal(body.to, '919876543210');
  assert.deepEqual(body.template.components[1].parameters, [{ type: 'text', text: 'Asha' }, { type: 'text', text: '1499' }]);

  state.fetchCalls = [];
  state.fetchResponder = () => ({ status: 503, body: 'down' });
  assert.throws(() => run(`WhatsApp.sendTemplate('9876543210', 't', 'en', [])`));
  assert.equal(state.fetchCalls.length, 1, 'a send is never retried on 5xx (could double-send)');

  const status = { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.A', status: 'delivered', timestamp: '1790000000' }] } }] }] };
  run(`doPost({ parameter: { source: 'whatsapp', key: 'k' }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(status))} } })`);
  const dup = run(`doPost({ parameter: { source: 'whatsapp', key: 'k' }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(status))} } }).getContent()`);
  assert.deepEqual(JSON.parse(dup), { ok: true, duplicate: true }, 'Meta re-delivery of the same body is de-duplicated');
  run('processInbox()');
  const rows = state.spreadsheet.getSheetByName('_WhatsApp').toObjects();
  assert.equal(rows.find(r => r.messageId === 'wamid.A').status, 'delivered');
});

// ------------------------------------------------------------ Drive uploads & CSV import
test('Drive uploads: type allowlist, extension match, magic bytes, size, folder-scoped trash', () => {
  const { run, state, setProp } = fresh();
  setProp('UPLOAD_FOLDER_ID', 'uploads');
  const b64 = bytes => Buffer.from(bytes).toString('base64');
  const pdf = b64([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const up = (name, mime, data) => run(`api('files.upload', { name: ${JSON.stringify(name)}, mimeType: ${JSON.stringify(mime)}, base64: ${JSON.stringify(data)} })`);
  const good = up('../consent form.pdf', 'application/pdf', pdf);
  assert.equal(good.ok, true, JSON.stringify(good.error));
  assert.equal(good.data.name, '.._consent form.pdf', 'path characters stripped');
  assert.equal(up('evil.html', 'text/html', b64([60, 104])).error.code, 'VALIDATION');
  assert.equal(up('report.png', 'application/pdf', pdf).error.message, 'File extension does not match its type.');
  assert.equal(up('fake.pdf', 'application/pdf', b64([0x4d, 0x5a, 0x90, 0x00])).error.message, 'File content does not match its type.', 'an .exe renamed to .pdf is rejected');
  assert.equal(up('big.pdf', 'application/pdf', 'A'.repeat(8 * 1024 * 1024)).error.code, 'VALIDATION');
  assert.equal(JSON.parse(JSON.stringify(run(`api('files.list', {})`))).data.length, 1);
  state.driveFiles.set('other', { id: 'other', name: 'x.pdf', mime: 'application/pdf', bytes: [], parents: ['elsewhere'], trashed: false, created: new Date() });
  assert.equal(run(`api('files.trash', { id: 'other' })`).error.code, 'FORBIDDEN', 'cannot trash files outside the upload folder');
  assert.equal(run(`api('files.trash', { id: '${good.data.id}' })`).ok, true);
  // A wrong folder id names the setting to fix, instead of reaching the page as "Something went wrong".
  setProp('UPLOAD_FOLDER_ID', 'no-such-folder');
  const wrong = JSON.parse(JSON.stringify(run(`api('files.list', {})`)));
  assert.deepEqual(wrong.error && [wrong.error.code, wrong.error.message], ['CONFIG', 'UPLOAD_FOLDER_ID does not point to a Drive folder this app can open.']);
});

test('records.import validates rows independently and reports duplicates', () => {
  const { run } = fresh();
  run(`Db.create('Customers', { name: 'Existing', email: 'dup@example.com' })`);
  const rows = [
    { name: 'Anaya', email: 'anaya@example.com', status: 'Lead' },
    { name: '', email: 'ghost@example.com' },
    { name: 'Mira', email: 'mira@' },
    { name: 'Dup', email: 'DUP@example.com' },
    { name: 'Anaya again', email: 'anaya@example.com' },
    { name: 'Tara', status: 'VIP' }
  ];
  const res = JSON.parse(JSON.stringify(run(`api('records.import', { table: 'Customers', rows: ${JSON.stringify(rows)} })`)));
  assert.equal(res.ok, true);
  assert.equal(res.data.created, 1);
  assert.deepEqual(res.data.failed.map(f => f.row), [3, 4, 5, 6, 7]);
  assert.equal(res.data.failed.find(f => f.row === 5).details.email, 'Already exists.');
  assert.equal(run(`api('records.import', { table: 'Customers', rows: [] })`).error.code, 'VALIDATION');
});

// ------------------------------------------------------------ AI client
test('Ai.json sends a structured-output request with fallbacks and handles refusals', () => {
  const { run, state, setProp } = fresh();
  setProp('ANTHROPIC_API_KEY', 'sk-test');
  state.fetchResponder = () => ({ status: 200, body: { model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"label":"billing","confidence":"high","reason":"mentions invoice"}' }] } });
  const r = plain(run(`Ai.classify('Where is my invoice?', ['billing', 'support', 'sales'])`));
  assert.equal(r.label, 'billing');
  const req = state.fetchCalls[0];
  assert.equal(req.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(req.params.headers['anthropic-version'], '2023-06-01');
  assert.equal(req.params.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  const body = JSON.parse(req.params.payload);
  assert.equal(body.model, 'claude-opus-5-5');
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.equal(body.output_config.effort, 'low');
  assert.equal(body.output_config.format.schema.additionalProperties, false);

  state.fetchResponder = () => ({ status: 200, body: { stop_reason: 'refusal', stop_details: { category: 'cyber' }, content: [] } });
  assert.throws(() => run(`Ai.generate('x')`), /declined this request \(cyber\)/);

  state.fetchCalls = [];
  state.fetchResponder = (u, p, n) => (n === 1 ? { status: 529, body: '{"type":"error","error":{"type":"overloaded_error"}}' } : { status: 200, body: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] } });
  assert.equal(run(`Ai.generate('x').text`), 'ok');
  assert.equal(state.fetchCalls.length, 2, '529 overloaded is retried');
  assert.throws(() => run(`Ai.gemini('x')`), /Enable the Vertex AI advanced service/);
});

// ------------------------------------------------------------ Messaging
test('Messaging escapes template values and guards the recipient quota', () => {
  const { run, state } = fresh();
  assert.equal(run(`Messaging.render('<p>Hi {{name}}</p>{{{badge}}}', { name: '<img src=x onerror=alert(1)>', badge: '<b>VIP</b>' })`),
    '<p>Hi &lt;img src=x onerror=alert(1)&gt;</p><b>VIP</b>');
  run(`Messaging.sendEmail('a@example.com', 'Hello', '<p>Hi &amp; welcome</p>')`);
  assert.equal(state.mail[0].body, 'Hi & welcome');
  state.mailQuota = 4;
  assert.throws(() => run(`Messaging.sendEmail('a@example.com', 's', 'x')`), /quota nearly used up/);
});

test('Messaging.notify fails over from WhatsApp to email and reports the channel', () => {
  const { run, state, setProp } = fresh();
  setProp('WABA_TOKEN', 't'); setProp('WABA_PHONE_ID', '1');
  state.fetchResponder = () => ({ status: 400, body: '{"error":{"message":"Template name does not exist"}}' });
  const r = plain(run(`Messaging.notify({ phone: '9876543210', email: 'a@example.com' }, { template: 'x', lang: 'en', emailSubject: 'S', emailHtml: '<p>H</p>' })`));
  assert.equal(r.channel, 'EMAIL');
  assert.equal(r.failover, true);
  assert.equal(r.status, 'accepted');
});

// ------------------------------------------------------------ Agent API
test('Agent API: key required, allowlisted tables only, no arbitrary functions, rate limited', () => {
  const { run, setProp } = fresh();
  setProp('AGENT_API_KEY', 'agent-key');
  const call = (body, key = 'agent-key') => plain(run(`handleAgentRequest_({ parameter: {}, postData: { contents: ${JSON.stringify(JSON.stringify({ jsonrpc: '2.0', id: 7, apiKey: key, ...body }))} } })`));
  assert.equal(call({ method: 'tables.describe' }, 'wrong').error.code, 401);
  const tables = call({ method: 'tables.describe' }).result;
  assert.deepEqual(tables.map(t => t.table), ['Customers', 'Members', 'Tasks', 'Payments']);
  assert.equal(call({ method: 'records.list', params: { table: 'Users' } }).error.code, 'FORBIDDEN');
  assert.equal(call({ method: 'records.create', params: { table: 'Customers', record: { name: 'x' } } }).error.code, 'FORBIDDEN');
  assert.equal(call({ method: 'setupDatabase' }).error.code, 'NOT_FOUND', 'global functions are not callable');
  assert.equal(call({ method: 'mcp_trigger_function', params: { functionName: 'setupDatabase' } }).error.code, 'NOT_FOUND');
  setProp('AGENT_ROLE', 'editor');
  const created = call({ method: 'records.create', params: { table: 'Tasks', record: { title: 'Follow up', status: 'To do' } } });
  assert.equal(created.result.title, 'Follow up');
  let last;
  for (let i = 0; i < 60; i++) last = call({ method: 'tables.describe' });
  assert.equal(last.error.code, 429);
});

// ------------------------------------------------------------ MCP bridge
test('MCP bridge speaks MCP over stdio (initialize, tools/list, tools/call error path)', async () => {
  const child = spawn(process.execPath, [path.join(ROOT, 'templates/integrations/mcp-bridge/server.mjs')], { env: { ...process.env, GAS_AGENT_URL: '', GAS_AGENT_KEY: '' } });
  const lines = [];
  child.stdout.setEncoding('utf8');
  let buf = '';
  child.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  const send = m => child.stdin.write(JSON.stringify(m) + '\n');
  const waitFor = id => new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      const hit = lines.find(l => l.id === id);
      if (hit) return resolve(hit);
      if (Date.now() - t0 > 5000) return reject(new Error('timeout waiting for ' + id));
      setTimeout(poll, 20);
    })();
  });
  try {
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } } });
    const init = await waitFor(1);
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.ok(init.result.capabilities.tools);
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const list = await waitFor(2);
    assert.ok(list.result.tools.some(t => t.name === 'list_records' && t.inputSchema.required.includes('table')));
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'describe_tables', arguments: {} } });
    const call = await waitFor(3);
    assert.equal(call.result.isError, true);
    assert.match(call.result.content[0].text, /GAS_AGENT_URL/);
    send({ jsonrpc: '2.0', id: 4, method: 'nope' });
    assert.equal((await waitFor(4)).error.code, -32601);
    assert.equal(lines.filter(l => l.id === undefined).length, 0, 'notifications must not be answered');
  } finally {
    child.kill();
  }
});

// ------------------------------------------------------------ Stripe
test('Stripe: amounts in cents, idempotency key header, settlePayment re-verifies API', () => {
  const { run, state, setProp } = fresh();
  setProp('STRIPE_SECRET_KEY', 'sk_test_123');
  setProp('WEBHOOK_KEY_STRIPE', 'wh_stripe_key');
  const row = run("Db.create('Payments', { customerName: 'Alex', amount: 49.99, dueDate: '2026-11-15' })");

  let apiPaymentIntent = { id: 'pi_test1', status: 'succeeded', amount: 4999, amount_received: 4999, currency: 'usd', created: 1790000000 };
  state.fetchResponder = (url, params) => {
    if (url.endsWith('/payment_intents')) {
      assert.equal(params.headers['Idempotency-Key'], 'idem_123');
      assert.match(params.headers.Authorization, /^Bearer sk_test/);
      assert.match(params.payload, /amount=4999/);
      return { status: 200, body: apiPaymentIntent };
    }
    if (url.includes('/payment_intents/pi_test1')) {
      return { status: 200, body: apiPaymentIntent };
    }
    return { status: 404, body: '{}' };
  };

  const created = run("Stripe.createPaymentIntent(49.99, 'USD', { paymentRowId: '" + row.id + "' }, 'idem_123')");
  assert.equal(created.id, 'pi_test1');

  // Webhook event with tampered amount
  apiPaymentIntent = { ...apiPaymentIntent, amount_received: 100 };
  const event = { id: 'evt_stripe1', type: 'payment_intent.succeeded', data: { object: { id: 'pi_test1', metadata: { paymentRowId: row.id } } } };
  run("doPost({ parameter: { source: 'stripe', key: 'wh_stripe_key' }, postData: { type: 'application/json', contents: " + JSON.stringify(JSON.stringify(event)) + " } })");
  run('processInbox()');
  assert.equal(run("Db.get('Payments', '" + row.id + "').status"), 'Due', 'tampered Stripe amount must not mark Paid');

  // Valid webhook event
  state.cache.clear();
  run("(() => { const s = getSpreadsheet_().getSheetByName('_Inbox'); s.deleteRows(2, s.getLastRow() - 1); })()");
  apiPaymentIntent = { ...apiPaymentIntent, amount_received: 4999 };
  run("doPost({ parameter: { source: 'stripe', key: 'wh_stripe_key' }, postData: { type: 'application/json', contents: " + JSON.stringify(JSON.stringify(event)) + " } })");
  run('processInbox()');
  const paid = run("Db.get('Payments', '" + row.id + "')");
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.reference, 'pi_test1');
});

// ------------------------------------------------------------ Shopify
test('Shopify: headers, orders list, inventory adjustment and webhook parsing', () => {
  const { run, state, setProp } = fresh();
  setProp('SHOPIFY_STORE_DOMAIN', 'my-shop.myshopify.com');
  setProp('SHOPIFY_ACCESS_TOKEN', 'shpat_secret');
  setProp('WEBHOOK_KEY_SHOPIFY', 'wh_shopify_key');

  state.fetchResponder = (url, params) => {
    assert.equal(params.headers['X-Shopify-Access-Token'], 'shpat_secret');
    if (url.includes('/orders.json')) return { status: 200, body: { orders: [{ id: 101, order_number: 1001, total_price: '250.00' }] } };
    if (url.includes('/inventory_levels/adjust.json')) {
      const b = JSON.parse(params.payload);
      assert.equal(b.inventory_item_id, 999);
      assert.equal(b.available_adjustment, -2);
      return { status: 200, body: { inventory_level: { available: 8 } } };
    }
    return { status: 404, body: '{}' };
  };

  const orders = run('Shopify.getOrders({ limit: 10 })');
  assert.equal(orders.length, 1);
  assert.equal(orders[0].order_number, 1001);

  const adjusted = run('Shopify.adjustInventory(999, 1, -2)');
  assert.equal(adjusted.inventory_level.available, 8);

  const event = { id: 101, order_number: 1001, total_price: '250.00' };
  const raw = run("doPost({ parameter: { source: 'shopify', key: 'wh_shopify_key', topic: 'orders/paid' }, postData: { type: 'application/json', contents: " + JSON.stringify(JSON.stringify(event)) + " } }).getContent()");
  const res = JSON.parse(raw);
  assert.equal(res.ok, true);
  run('processInbox()');
});

// ------------------------------------------------------------ Slack
test('Slack: postMessage, postApprovalCard Block Kit and url_verification handshake', () => {
  const { run, state, setProp } = fresh();
  setProp('SLACK_BOT_TOKEN', 'xoxb-' + 'test-token');
  setProp('WEBHOOK_KEY_SLACK', 'wh_slack_key');

  state.fetchResponder = (url, params) => {
    assert.equal(params.headers.Authorization, 'Bearer xoxb-' + 'test-token');
    const b = JSON.parse(params.payload);
    assert.equal(b.channel, 'C12345');
    return { status: 200, body: { ok: true, ts: '1234567890.123456' } };
  };

  const msg = run("Slack.postApprovalCard({ channel: 'C12345', title: 'Vacation Request', fields: [{ label: 'Employee', value: 'John' }], rowId: 'row_1', table: 'Customers' })");
  assert.equal(msg.ok, true);

  // url_verification handshake fast-path
  const raw = run("doPost({ parameter: { source: 'slack', key: 'wh_slack_key' }, postData: { type: 'application/json', contents: JSON.stringify({ type: 'url_verification', challenge: 'challenge_abc123' }) } }).getContent()");
  const handshake = JSON.parse(raw);
  assert.equal(handshake.challenge, 'challenge_abc123');
});

// ------------------------------------------------------------ Twilio
test('Twilio: sendSms E.164 phone normalization, Basic Auth and delivery callback', () => {
  const { run, state, setProp } = fresh();
  setProp('TWILIO_ACCOUNT_SID', 'AC_test_sid');
  setProp('TWILIO_AUTH_TOKEN', 'auth_secret');
  setProp('TWILIO_FROM_NUMBER', '+15551234567');
  setProp('WEBHOOK_KEY_TWILIO', 'wh_twilio_key');

  state.fetchResponder = (url, params) => {
    assert.match(params.headers.Authorization, /^Basic /);
    assert.match(params.payload, /To=%2B919876543210/);
    assert.match(params.payload, /From=%2B15551234567/);
    return { status: 200, body: { sid: 'SM_test_1', status: 'queued' } };
  };

  const sent = run("Twilio.sendSms('9876543210', 'Your verification code is 4455')");
  assert.equal(sent.sid, 'SM_test_1');

  // Webhook delivery status callback
  const event = { MessageSid: 'SM_test_1', MessageStatus: 'delivered' };
  const raw = run("doPost({ parameter: { source: 'twilio', key: 'wh_twilio_key' }, postData: { type: 'application/json', contents: " + JSON.stringify(JSON.stringify(event)) + " } }).getContent()");
  const res = JSON.parse(raw);
  assert.equal(res.ok, true);
  run('processInbox()');
});

// ------------------------------------------------------------ AiTools
test('AiTools: schema generation, safe tool dispatch, NL query and multimodal invoice parsing', () => {
  const { run, state, setProp } = fresh();
  setProp('ANTHROPIC_API_KEY', 'sk-ant-test');

  // 1. Tool schema generation for Claude and Gemini
  const claudeTools = run("AiTools.getToolsSchema('claude')");
  assert.equal(Array.isArray(claudeTools), true);
  const describeClaude = claudeTools.find(t => t.name === 'describe_tables');
  assert.ok(describeClaude);
  assert.ok(describeClaude.input_schema);

  const geminiTools = run("AiTools.getToolsSchema('gemini')");
  const describeGemini = geminiTools.find(t => t.name === 'describe_tables');
  assert.ok(describeGemini);
  assert.equal(describeGemini.parameters.type, 'OBJECT');

  // 2. Safe tool dispatch: describe_tables
  const descRes = run("AiTools.dispatch('describe_tables', {}, { role: 'viewer' })");
  assert.equal(descRes.success, true);
  assert.ok(descRes.data.length > 0);

  // 3. Safe tool dispatch: create_record in writable Tasks table
  const createRes = run("AiTools.dispatch('create_record', { table: 'Tasks', record: { title: 'AI Generated Task', status: 'To do' } }, { role: 'admin' })");
  assert.equal(createRes.success, true);
  assert.equal(createRes.data.title, 'AI Generated Task');
  assert.ok(createRes.data.id);

  // 4. Safe tool dispatch: forbidden write on read-only Customers table
  const forbiddenRes = run("AiTools.dispatch('create_record', { table: 'Customers', record: { name: 'Hacker' } }, { role: 'admin' })");
  assert.equal(forbiddenRes.success, false);
  assert.equal(forbiddenRes.code, 'FORBIDDEN');

  // 5. Safe tool dispatch: unknown tool
  const unknownRes = run("AiTools.dispatch('execute_arbitrary_code', {}, { role: 'admin' })");
  assert.equal(unknownRes.success, false);
  assert.equal(unknownRes.code, 'NOT_FOUND');

  // 6. Natural-language sheet querying
  state.fetchResponder = (url, params) => {
    return {
      status: 200,
      body: {
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        content: [{ type: 'text', text: JSON.stringify({ table: 'Tasks', search: 'AI' }) }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 10, output_tokens: 10 }
      }
    };
  };

  const nlRes = run("AiTools.queryByNaturalLanguage('Find all tasks related to AI', {}, { role: 'admin' })");
  assert.equal(nlRes.table, 'Tasks');
  assert.ok(nlRes.count >= 1);
  assert.equal(nlRes.records[0].title, 'AI Generated Task');

  // 7. Multimodal invoice extraction
  const invoicePayload = {
    vendor: 'Cloud Services Inc',
    invoiceNumber: 'INV-2026-99',
    date: '2026-10-15',
    currency: 'USD',
    totalAmount: 450.00,
    taxAmount: 40.91,
    lineItems: [
      { description: 'GPU Compute Hours', quantity: 10, unitPrice: 45.00, amount: 450.00 }
    ]
  };

  state.fetchResponder = (url, params) => {
    assert.equal(params.headers['x-api-key'], 'sk-ant-test');
    assert.match(params.headers['anthropic-beta'], /pdfs-2024-09-25/);
    const body = JSON.parse(params.payload);
    assert.equal(body.messages[0].content[0].type, 'image');
    return {
      status: 200,
      body: {
        id: 'msg_inv',
        type: 'message',
        role: 'assistant',
        content: [{ type: 'text', text: JSON.stringify(invoicePayload) }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 50, output_tokens: 50 }
      }
    };
  };

  const extracted = run("AiTools.extractInvoice('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'image/png')");
  assert.equal(extracted.vendor, 'Cloud Services Inc');
  assert.equal(extracted.invoiceNumber, 'INV-2026-99');
  assert.equal(extracted.totalAmount, 450.00);
  assert.equal(extracted.lineItems.length, 1);
});

// ------------------------------------------------------------ AI copilot routes (AppRoutes.gs ai.*)
test('ai.chat answers from AiTools with the caller\'s context, and never invents a reply', () => {
  const { run, state, setProp } = fresh();
  setProp('ANTHROPIC_API_KEY', 'sk-ant-test');
  run("AiTools.dispatch('create_record', { table: 'Tasks', record: { title: 'Call the AI vendor', status: 'To do' } }, { role: 'admin' })");
  let calls = 0;
  state.fetchResponder = () => {
    calls++; // 1: the query plan (structured output), 2: the one-line summary
    const text = calls === 1 ? JSON.stringify({ table: 'Tasks', search: 'AI vendor' }) : 'One open task mentions the AI vendor.';
    return { status: 200, body: { id: 'msg_' + calls, type: 'message', role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 5, output_tokens: 5 } } };
  };
  const res = plain(run("api('ai.chat', { message: 'Which tasks mention the AI vendor?' })"));
  assert.equal(res.ok, true, JSON.stringify(res.error));
  assert.equal(calls, 2);
  assert.equal(res.data.answer, 'One open task mentions the AI vendor.');
  assert.equal(res.data.table, 'Tasks');
  assert.equal(res.data.records[0].title, 'Call the AI vendor');

  for (const message of ['', 'x'.repeat(2001)]) {
    assert.equal(plain(run(`api('ai.chat', { message: ${JSON.stringify(message)} })`)).error.code, 'VALIDATION');
  }
  // The model's API is down: the page gets an error, not a stand-in answer.
  state.fetchResponder = () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
  const down = plain(run("api('ai.chat', { message: 'Which tasks mention the AI vendor?' })"));
  assert.equal(down.ok, false);
  assert.doesNotMatch(JSON.stringify(down), /Processed request/);
});

test('ai.* routes say what is missing instead of answering without AI', () => {
  const noAi = loadGs(BACKEND_FILES);
  noAi.run('setupDatabase()');
  const r1 = plain(noAi.run("api('ai.chat', { message: 'How many customers?' })"));
  assert.equal(r1.error.code, 'CONFIG');
  assert.match(r1.error.message, /AiTools\.gs and AiClient\.gs/);
  assert.equal(plain(noAi.run("api('ai.executeTool', { tool: 'describe_tables', args: {} })")).error.code, 'CONFIG');

  const noAllowlist = loadGs([...BACKEND_FILES, 'templates/integrations/AiClient.gs', 'templates/integrations/AiTools.gs']);
  noAllowlist.run('setupDatabase()');
  noAllowlist.run("PropertiesService.getScriptProperties().setProperty('ANTHROPIC_API_KEY', 'sk-ant-test')");
  const r2 = plain(noAllowlist.run("api('ai.chat', { message: 'How many customers?' })"));
  assert.equal(r2.error.code, 'CONFIG');
  assert.match(r2.error.message, /AGENT_TABLES/);
});

// ------------------------------------------------------------ PdfEngine
test('PdfEngine: generates high-speed PDF blobs, branded invoices, and event passes without temp files', () => {
  const { run } = fresh();

  // 1. Raw HTML to PDF
  const rawPdf = run("PdfEngine.generatePdf('<h1>Report</h1><p>Summary</p>', 'my-report')");
  assert.equal(rawPdf.getName(), 'my-report.pdf');
  assert.equal(rawPdf.getContentType(), 'application/pdf');

  // 2. Branded Tax Invoice PDF
  const invPdf = run(`
    PdfEngine.invoicePdf({
      invoiceNumber: 'INV-2026-001',
      date: '2026-10-21',
      customerName: 'Enterprise Client Corp',
      customerEmail: 'billing@client.com',
      currency: 'USD',
      items: [
        { description: 'Cloud Consulting', quantity: 10, unitPrice: 150, amount: 1500 },
        { description: 'Server Setup', quantity: 1, unitPrice: 500, amount: 500 }
      ],
      taxAmount: 200,
      totalAmount: 2200,
      notes: 'Net 30 payment terms.'
    })
  `);
  assert.equal(invPdf.getName(), 'Invoice-INV-2026-001.pdf');
  const invHtml = invPdf.getDataAsString();
  assert.match(invHtml, /Enterprise Client Corp/);
  assert.match(invHtml, /INV-2026-001/);
  assert.match(invHtml, /Cloud Consulting/);
  assert.match(invHtml, /USD 2200.00/);

  // 3. Event Pass Ticket PDF
  const passPdf = run(`
    PdfEngine.ticketPdf({
      eventTitle: 'Global AI Summit 2026',
      attendeeName: 'Alex Mercer',
      eventDate: '2026-11-15 10:00 AM',
      location: 'Grand Ballroom',
      ticketCode: 'EVT-PASS-7788'
    })
  `);
  assert.equal(passPdf.getName(), 'Ticket-EVT-PASS-7788.pdf');
  const passHtml = passPdf.getDataAsString();
  assert.match(passHtml, /Global AI Summit 2026/);
  assert.match(passHtml, /Alex Mercer/);
  assert.match(passHtml, /EVT-PASS-7788/);
});

// ------------------------------------------------------------ Workspace Smart Automation Hub
test('GmailSync: ingests customer threads into Tickets and sends synced replies', () => {
  const { run, state } = fresh();

  // Setup fake thread in state
  state.gmailThreads.push({
    id: 'th-101',
    subject: 'Cannot login to account',
    read: false,
    messages: [
      { from: 'customer@client.com', body: 'Hi, I cannot login to my dashboard. Error code: 500.' }
    ]
  });

  // 1. Ingest thread into ticket
  const ticket = run("GmailSync.ingestThread('th-101', { priority: 'Urgent', labelAfter: 'Helpdesk/Synced' })");
  assert.equal(ticket.subject, 'Cannot login to account');
  assert.equal(ticket.customerEmail, 'customer@client.com');
  assert.equal(ticket.priority, 'Urgent');
  assert.equal(ticket.slaHours, 4);
  assert.equal(ticket.status, 'Open');

  // Verify thread state
  const threadInState = state.gmailThreads.find(t => t.id === 'th-101');
  assert.equal(threadInState.read, true);
  assert.deepEqual(threadInState.labels, ['Helpdesk/Synced']);

  // Verify created comments
  const comments = run(`Db.query('TicketComments', { filters: { ticketId: '${ticket.id}' } }).rows`);
  assert.equal(comments.length, 2);
  const customerComment = comments.find(c => !c.isInternal);
  const internalNote = comments.find(c => c.isInternal);
  assert.match(customerComment.body, /cannot login to my dashboard/i);
  assert.match(internalNote.body, /Synced from Gmail thread ID: th-101/);

  // 2. Reply to thread externally
  const replyComment = run(`GmailSync.replyThread('th-101', '${ticket.id}', 'We have fixed the issue. Please try logging in now.')`);
  assert.equal(replyComment.isInternal, false);
  assert.equal(threadInState.replies.length, 1);
  assert.match(threadInState.replies[0], /We have fixed the issue/);

  // Verify ticket status transitioned to Pending
  const updatedTicket = run(`Db.get('Tickets', '${ticket.id}')`);
  assert.equal(updatedTicket.status, 'Pending');

  // 3. Add internal note without sending email
  const noteComment = run(`GmailSync.replyThread('th-101', '${ticket.id}', 'Agent verified server logs.', { isInternal: true })`);
  assert.equal(noteComment.isInternal, true);
  assert.equal(threadInState.replies.length, 1, 'Internal note must not send email to Gmail thread');
});

test('CalendarSync: schedules events with conflict checks, inspects conflicts, and cancels events', () => {
  const { run, state } = fresh();

  // 1. Schedule a new event
  const evt = run(`
    CalendarSync.scheduleEvent('Architecture Review', '2026-11-01T10:00:00Z', '2026-11-01T11:00:00Z', ['dev@company.com', 'lead@company.com'], {
      description: 'Discuss sharding and PDF engine',
      location: 'Virtual Room 4'
    })
  `);
  assert.ok(evt.eventId);
  assert.equal(evt.title, 'Architecture Review');
  assert.equal(state.calendarEvents.length, 1);

  // 2. Conflict detection on overlapping slot
  const conflicts = run("CalendarSync.checkConflicts('2026-11-01T10:30:00Z', '2026-11-01T11:30:00Z')");
  assert.equal(conflicts.hasConflict, true);
  assert.equal(conflicts.count, 1);
  assert.deepEqual(conflicts.events, ['Architecture Review']);

  // Schedule overlapping event without allowConflicts throws AppError CONFLICT
  assert.throws(
    () => run("CalendarSync.scheduleEvent('Conflicting Meeting', '2026-11-01T10:15:00Z', '2026-11-01T10:45:00Z', ['other@company.com'])"),
    /Calendar conflict/
  );

  // Schedule overlapping event with allowConflicts: true succeeds
  const secondEvt = run("CalendarSync.scheduleEvent('Parallel Sync', '2026-11-01T10:15:00Z', '2026-11-01T10:45:00Z', ['other@company.com'], { allowConflicts: true })");
  assert.ok(secondEvt.eventId);
  assert.equal(state.calendarEvents.length, 2);

  // 3. Cancel event
  const res = run(`CalendarSync.cancelEvent('${evt.eventId}')`);
  assert.equal(res.success, true);
  assert.equal(state.calendarEvents.length, 1);
  assert.equal(state.calendarEvents[0].id, secondEvt.eventId);
});

test('FormsBridge: generates Google Forms from SCHEMAS and ingests responses into typed tables', () => {
  const { run, state } = fresh();

  // 1. Create form from 'LeaveRequests' schema
  const formInfo = run("FormsBridge.createFormFromSchema('LeaveRequests', { title: 'Employee Leave Request Form', destinationSsId: 'target-sheet-123' })");
  assert.ok(formInfo.formId);
  assert.equal(formInfo.title, 'Employee Leave Request Form');
  assert.match(formInfo.publishedUrl, /viewform/);

  const formInState = state.forms.find(f => f.id === formInfo.formId);
  assert.ok(formInState);
  assert.equal(formInState.destination.id, 'target-sheet-123');
  // Check form items created for schema fields
  assert.ok(formInState.items.length >= 3);
  const typeItem = formInState.items.find(i => i.title === 'leaveType' || i.title === 'Leave Type');
  if (typeItem) {
    assert.equal(typeItem.type, 'multiple_choice');
  }

  // 2. Ingest onFormSubmit response for EventAttendees
  const event = run("Db.create('Events', { title: 'AI Summit 2026', eventDate: '2026-11-15T10:00:00Z', capacity: 200, status: 'Open' })");

  const fakeFormSubmitEvent = {
    namedValues: {
      eventId: [event.id],
      ticketCode: ['EVT-REG-9901'],
      name: ['Sam Jordan'],
      email: ['sam.jordan@example.com']
    }
  };

  const attendee = run(`FormsBridge.ingestResponse(${JSON.stringify(fakeFormSubmitEvent)}, 'EventAttendees')`);
  assert.ok(attendee.id);
  assert.equal(attendee.name, 'Sam Jordan');
  assert.equal(attendee.email, 'sam.jordan@example.com');
  assert.equal(attendee.ticketCode, 'EVT-REG-9901');

  // Verify in Db
  const fetched = run(`Db.get('EventAttendees', '${attendee.id}')`);
  assert.equal(fetched.name, 'Sam Jordan');
  assert.equal(fetched.email, 'sam.jordan@example.com');
});

// ------------------------------------------------------------ OAuth2Client
test('OAuth2Client: PKCE generation, authorization URL, code exchange, and auto-refresh', () => {
  const { run, state } = fresh();

  // 1. PKCE generation
  const pkce = run('OAuth2Client.generatePkce()');
  assert.ok(pkce.codeVerifier);
  assert.ok(pkce.codeChallenge);
  assert.equal(pkce.method, 'S256');
  assert.match(pkce.codeChallenge, /^[A-Za-z0-9_-]+$/);

  // 2. Authorization URL with PKCE
  const auth = run(`
    OAuth2Client.getAuthorizationUrl({
      clientId: 'client_123',
      authEndpoint: 'https://github.com/login/oauth/authorize',
      redirectUri: 'https://script.google.com/macros/s/AKfy/exec',
      scope: 'repo user'
    }, { usePkce: true })
  `);
  assert.match(auth.url, /client_id=client_123/);
  assert.match(auth.url, /code_challenge=/);
  assert.match(auth.url, /code_challenge_method=S256/);
  assert.ok(auth.codeVerifier);

  // 3. Code Exchange for Tokens
  state.fetchResponder = (url, params) => {
    if (url.includes('/access_token') || url.includes('/token')) {
      const payload = params.payload || '';
      if (payload.includes('grant_type=authorization_code')) {
        return {
          status: 200,
          body: JSON.stringify({
            access_token: 'gho_fresh_access_token_7788',
            refresh_token: 'ghr_refresh_token_9900',
            expires_in: 3600,
            token_type: 'Bearer',
            scope: 'repo user'
          })
        };
      }
      if (payload.includes('grant_type=refresh_token')) {
        return {
          status: 200,
          body: JSON.stringify({
            access_token: 'gho_renewed_access_token_1122',
            expires_in: 3600,
            token_type: 'Bearer'
          })
        };
      }
    }
    return { status: 404, body: '{}' };
  };

  const tokens = run(`
    OAuth2Client.exchangeCodeForToken({
      clientId: 'client_123',
      clientSecret: 'secret_456',
      tokenEndpoint: 'https://github.com/login/oauth/access_token',
      redirectUri: 'https://script.google.com/macros/s/AKfy/exec'
    }, 'temp_auth_code_abc', '${auth.codeVerifier}')
  `);
  assert.equal(tokens.accessToken, 'gho_fresh_access_token_7788');
  assert.equal(tokens.refreshToken, 'ghr_refresh_token_9900');
  assert.ok(tokens.expiresAt > Date.now());

  // Save tokens for 'github'
  run(`OAuth2Client.saveToken('github', ${JSON.stringify(tokens)})`);

  // 4. getValidAccessToken when token is fresh (returns cached token without HTTP call)
  state.fetchCalls = [];
  const validToken = run(`
    OAuth2Client.getValidAccessToken('github', {
      clientId: 'client_123',
      clientSecret: 'secret_456',
      tokenEndpoint: 'https://github.com/login/oauth/access_token'
    })
  `);
  assert.equal(validToken, 'gho_fresh_access_token_7788');
  assert.equal(state.fetchCalls.length, 0);

  // 5. getValidAccessToken when token is expired (triggers refresh and updates storage)
  const expiredTokens = { ...tokens, expiresAt: Date.now() - 5000 };
  run(`OAuth2Client.saveToken('github', ${JSON.stringify(expiredTokens)})`);

  const refreshedToken = run(`
    OAuth2Client.getValidAccessToken('github', {
      clientId: 'client_123',
      clientSecret: 'secret_456',
      tokenEndpoint: 'https://github.com/login/oauth/access_token'
    })
  `);
  assert.equal(refreshedToken, 'gho_renewed_access_token_1122');
  assert.equal(state.fetchCalls.length, 1);

  // Verify updated token saved in properties
  const savedNow = run("OAuth2Client.loadToken('github')");
  assert.equal(savedNow.accessToken, 'gho_renewed_access_token_1122');
  assert.equal(savedNow.refreshToken, 'ghr_refresh_token_9900');
});

test('ExcelBridge: bi-directional .xlsx export and Drive API multipart conversion', () => {
  const { run, state } = fresh();
  const folder = state.driveFolders.get('uploads');

  // 1. Export Spreadsheet to XLSX Blob and Drive file
  state.fetchResponder = (url) => {
    if (url.includes('/export?format=xlsx')) {
      return {
        status: 200,
        body: 'fake-xlsx-content-bytes'
      };
    }
    return { status: 404, body: '{}' };
  };

  const exportedBlob = run(`
    (() => {
      const blob = ExcelBridge.exportSpreadsheet('ss_123', 'Sales_Q1');
      return { name: blob.getName(), mime: blob.getContentType() };
    })()
  `);
  assert.equal(exportedBlob.name, 'Sales_Q1.xlsx');
  assert.equal(exportedBlob.mime, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  // Export directly to Drive folder
  const exportedFile = run(`
    (() => {
      return ExcelBridge.exportSpreadsheet('ss_123', 'Financials.xlsx', 'uploads');
    })()
  `);
  assert.equal(exportedFile.name, 'Financials.xlsx');
  assert.ok(folder.files.some(id => state.driveFiles.get(id).name === 'Financials.xlsx'));

  // 2. Reject non-XLSX file (invalid magic bytes)
  assert.throws(() => {
    run(`
      (() => {
        const badBlob = Utilities.newBlob('just a text file', 'text/plain', 'test.xlsx');
        ExcelBridge.importXlsx(badBlob);
      })()
    `);
  }, /File content does not match Microsoft Excel \(\.xlsx\) format\./);

  // 3. Valid XLSX blob with PK\\x03\\x04 zip header
  state.fetchResponder = (url) => {
    if (url.includes('upload/drive/v3/files')) {
      return {
        status: 200,
        body: JSON.stringify({ id: 'imported_ss_999', name: 'Vendor Catalog' })
      };
    }
    return { status: 404, body: '{}' };
  };

  const validZipHeader = [0x50, 0x4b, 0x03, 0x04, 0x14, 0x00];
  const zipBlobStr = validZipHeader.map(b => String.fromCharCode(b)).join('') + 'mock-xlsx-archive';

  const imported = run(`
    (() => {
      const validBlob = Utilities.newBlob(${JSON.stringify(zipBlobStr)}, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Vendor Catalog.xlsx');
      return ExcelBridge.importXlsx(validBlob, 'uploads');
    })()
  `);
  assert.equal(imported.id, 'imported_ss_999');
  assert.equal(imported.name, 'Vendor Catalog');
  assert.equal(imported.url, 'https://docs.google.com/spreadsheets/d/imported_ss_999/edit');

  // 4. importXlsxToSheets: copies sheets into target spreadsheet and trashes temp
  const tempSs = state.spreadsheet;
  const tempSheet = tempSs.insertSheet('Inventory');
  tempSheet.appendRow(['SKU', 'Qty']);
  tempSheet.appendRow(['A1', 50]);

  // Add temp file to driveFiles so setTrashed works
  state.driveFiles.set('imported_ss_999', {
    id: 'imported_ss_999',
    name: 'Vendor Catalog',
    mime: 'application/vnd.google-apps.spreadsheet',
    bytes: [1, 2, 3],
    created: new Date(),
    trashed: false,
    parents: []
  });

  const copyResult = run(`
    (() => {
      const validBlob = Utilities.newBlob(${JSON.stringify(zipBlobStr)}, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Vendor.xlsx');
      return ExcelBridge.importXlsxToSheets(validBlob, 'fake-ss', { prefix: 'Import' });
    })()
  `);

  assert.ok(copyResult.sheetsCopied.includes('Import - Inventory'));
  assert.equal(state.driveFiles.get('imported_ss_999').trashed, true);
});

// ------------------------------------------------------------ AutomateChats
test('AutomateChats: API key validation, phone parsing, template & session messaging', () => {
  const { run, state, setProp } = fresh();

  // 1. API key resolution
  assert.throws(() => run('AutomateChats.resolveApiKey()'), /Missing Script Property "AUTOMATE_CHATS_API_KEY"/);
  assert.throws(() => run('AutomateChats.resolveApiKey("too_short")'), /The Automate Chats API Key appears invalid/);
  assert.equal(run('AutomateChats.resolveApiKey("ak_live_abc1234567890xyz")'), 'ak_live_abc1234567890xyz');
  setProp('AUTOMATE_CHATS_API_KEY', 'ak_test_sec998877665544');
  assert.equal(run('AutomateChats.resolveApiKey()'), 'ak_test_sec998877665544');

  // 2. Phone parsing
  const p1 = run('AutomateChats.parsePhone("9876543210")');
  assert.equal(p1.countryCode, '+91');
  assert.equal(p1.recipientPhoneNumber, '9876543210');
  assert.equal(p1.fullPhone, '919876543210');

  const p2 = run('AutomateChats.parsePhone("919876543210")');
  assert.equal(p2.countryCode, '+91');
  assert.equal(p2.recipientPhoneNumber, '9876543210');

  const p3 = run('AutomateChats.parsePhone("12025550123", "1")');
  assert.equal(p3.countryCode, '+1');
  assert.equal(p3.recipientPhoneNumber, '2025550123');

  // 3. Mock responses for API calls
  state.fetchResponder = (url, params) => {
    assert.equal(params.headers['X-API-Key'], 'ak_test_sec998877665544');
    if (url.includes('/api/templates/approved')) {
      return {
        status: 200,
        body: {
          status: 'success',
          data: [
            { id: '11111111-2222-3333-4444-555555555555', name: 'payment_reminder', status: 'APPROVED' }
          ]
        }
      };
    }
    if (url.includes('/payload-skeleton')) {
      return {
        status: 200,
        body: { status: 'success', data: { templateId: '11111111-2222-3333-4444-555555555555', variableMapping: { body: { '1': 'Name' } } } }
      };
    }
    if (url.includes('/api/templates/external/message/send')) {
      const payload = JSON.parse(params.payload);
      assert.equal(payload.countryCode, '+91');
      assert.equal(payload.recipientPhoneNumber, '9876543210');
      return {
        status: 200,
        body: { status: 'success', data: { messageId: 'msg_001', whatsappMessageId: 'wamid.HBgM' } }
      };
    }
    if (url.includes('/api/chat/message/text')) {
      const payload = JSON.parse(params.payload);
      assert.equal(payload.text, 'Hello from session');
      return {
        status: 200,
        body: { status: 'success', data: { messageId: 'msg_session_002' } }
      };
    }
    if (url.includes('/api/chat/message/detail')) {
      return {
        status: 200,
        body: {
          status: 'success',
          data: { message: { status: 'DELIVERED', delivered_at: '2026-10-25T14:00:00Z', read_at: null } }
        }
      };
    }
    if (url.includes('/api/campaigns/auto-trigger')) {
      return {
        status: 200,
        body: { status: 'success', data: { campaign: { id: 'camp_777' } } }
      };
    }
    return { status: 404, body: '{}' };
  };

  // Test connection
  const conn = run('AutomateChats.testConnection()');
  assert.equal(conn.ok, true);

  // List approved templates
  const templates = run('AutomateChats.listApprovedTemplates()');
  assert.equal(templates.length, 1);
  assert.equal(templates[0].name, 'payment_reminder');

  // Payload skeleton
  const skeleton = run('AutomateChats.getPayloadSkeleton("11111111-2222-3333-4444-555555555555")');
  assert.equal(skeleton.templateId, '11111111-2222-3333-4444-555555555555');

  // Send template with name resolution
  const sendRes = run('AutomateChats.sendTemplate("9876543210", "payment_reminder", ["Asha", "1499"])');
  assert.equal(sendRes.ok, true);
  assert.equal(sendRes.messageId, 'msg_001');
  assert.equal(sendRes.whatsappMessageId, 'wamid.HBgM');

  // Send session text
  const textRes = run('AutomateChats.sendText("9876543210", "Hello from session")');
  assert.equal(textRes.ok, true);
  assert.equal(textRes.messageId, 'msg_session_002');

  // Get message detail
  const detail = run('AutomateChats.getMessageDetail("msg_001")');
  assert.equal(detail.status, 'DELIVERED');
  assert.equal(detail.deliveredAt, '2026-10-25T14:00:00Z');

  // Create campaign
  const camp = run('AutomateChats.createCampaign({ templateId: "11111111-2222-3333-4444-555555555555", phoneNumbers: ["9876543210"] })');
  assert.equal(camp.ok, true);
  assert.equal(camp.campaignId, 'camp_777');
});

