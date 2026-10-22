// templates/integrations/ChatAddOn.gs: a Google Chat app on the Workspace add-on model.
// Checks the documented contract on fakes: default trigger names, the event fields read
// (event.chat.appCommandPayload.appCommandMetadata.appCommandId, .message), the reply shape
// (hostAppDataAction.chatDataAction.createMessageAction.message), and that a command never gives
// more than the person's own role allows. Not checked here (needs a real Chat deployment): the
// identity handlers run as, message.text / argumentText values, Chat's message size limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const CHAT = 'templates/integrations/ChatAddOn.gs';

function env(user = 'owner@example.com', files = BACKEND_FILES) {
  let who = user;
  const e = loadGs([...files, CHAT], { activeUser: () => who });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  e.as = (u) => { who = u; e.run('Auth.invalidate()'); };
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')'));
  return e;
}
const command = (id, text) => ({
  chat: {
    user: { name: 'users/1', displayName: 'Asha <b>' },
    space: { name: 'spaces/AAA' },
    appCommandPayload: { appCommandMetadata: { appCommandId: id, appCommandType: 'SLASH_COMMAND' }, message: { text, argumentText: text.replace(/^\/\S+/, '') } }
  }
});
const call = (e, fn, event) => e.json(fn + '(' + JSON.stringify(event) + ')');
const text = (reply) => reply.hostAppDataAction.chatDataAction.createMessageAction.message.text;

test('default trigger functions exist, are public, and reply in the documented shape', () => {
  const e = env();
  for (const fn of ['onMessage', 'onAddedToSpace', 'onRemovedFromSpace', 'onAppCommand', 'onAppHome']) assert.equal(e.run('typeof ' + fn), 'function', fn);
  const hello = call(e, 'onMessage', { chat: { user: { displayName: 'Asha <b>' }, messagePayload: { message: { text: 'hi' } } } });
  assert.deepEqual(Object.keys(hello.hostAppDataAction.chatDataAction), ['createMessageAction']);
  assert.match(text(hello), /^Hi Asha b\. Commands:\n\/find/, 'name shown without angle brackets');
  assert.match(text(call(e, 'onAddedToSpace', { chat: { addedToSpacePayload: { space: { name: 'spaces/AAA' } } } })), /^Thanks for adding .+\/kpis/s);
  assert.deepEqual(call(e, 'onRemovedFromSpace', { chat: { removedFromSpacePayload: { space: { name: 'spaces/AAA' } } } }), {});
});

test('/find searches the table through api() and lists at most 5 rows, cleaned', () => {
  const e = env();
  e.run(`Db.createMany('Customers', [${Array.from({ length: 7 }, (_, i) => `{ name: 'Rao <script> ${i}', status: 'Active' }`).join(',')}, { name: 'Someone Else' }])`);
  const lines = text(call(e, 'onAppCommand', command('1', '/find rao'))).split('\n');
  assert.equal(lines.length, 6);
  assert.ok(lines.slice(0, 5).every(l => /^• Rao script \d — Active$/.test(l)), lines.join('\n'));
  assert.equal(lines[5], '…and 2 more in the app.');
  assert.match(text(call(e, 'onAppCommand', command('1', '/find nobody'))), /^Nothing in Customers matches "nobody"\.$/);
  assert.match(text(call(e, 'onAppCommand', command('1', '/find  '))), /^Add words to search for/);
});

test('people without a role get "no access" and no data; the role decides, not the command', () => {
  const e = env();
  e.run(`Db.create('Customers', { name: 'Asha Rao' })`);
  e.as('stranger@example.com');
  const reply = text(call(e, 'onAppCommand', command('1', '/find asha')));
  assert.match(reply, /don't have access/);
  assert.doesNotMatch(reply, /Asha/);
  e.as(''); // Chat did not reveal the user
  assert.match(text(call(e, 'onAppCommand', command('1', '/find asha'))), /don't have access/);
  e.as('owner@example.com');
  e.run(`Db.create('Users', { email: 'viewer@example.com', name: 'Viewer', role: 'viewer', active: true }, Auth.context())`);
  e.as('viewer@example.com');
  assert.match(text(call(e, 'onAppCommand', command('1', '/find asha'))), /^• Asha Rao — Lead$/);
});

test('/kpis summarises dashboard.kpis; empty data and a missing route are answered plainly', () => {
  const e = env();
  assert.match(text(call(e, 'onAppCommand', command('2', '/kpis'))), /^No payment numbers yet for the last 30 days\.$/);
  e.run(`Db.create('Payments', { customerName: 'Asha', amount: 1200, status: 'Paid', dueDate: '2026-01-01', paidAt: new Date().toISOString() })`);
  e.run(`Db.create('Payments', { customerName: 'Ravi', amount: 300, status: 'Overdue', dueDate: '2026-01-01' })`);
  const lines = text(call(e, 'onAppCommand', command('2', '/kpis'))).split('\n');
  assert.equal(lines[0], 'Last 30 days');
  assert.match(lines[1], /^Collected: [A-Z]{3} 1,200 \(before: [A-Z]{3} 0\)$/);
  assert.match(lines[3], /^Overdue: [A-Z]{3} 300 from 1 customer\(s\)$/);
  const bare = env('owner@example.com', BACKEND_FILES.filter(f => !f.endsWith('AppRoutes.gs')));
  assert.equal(text(call(bare, 'onAppCommand', command('2', '/kpis'))), 'That isn\'t available in this app.');
});

test('unknown commands get the help text; a failing command is logged and answered without internals', () => {
  const e = env();
  assert.match(text(call(e, 'onAppCommand', command('99', '/nope'))), /^I don't know that command\. Commands:/);
  assert.match(text(call(e, 'onAppCommand', { chat: {} })), /^I don't know that command/);
  assert.match(text(call(e, 'onAppCommand', command('toString', '/x'))), /^I don't know that command/, 'only own keys are commands');
  e.run(`CHAT_COMMANDS['9'] = { help: 'x', run: () => { throw new Error('secret detail'); } }`);
  const reply = text(call(e, 'onAppCommand', command('9', '/x')));
  assert.match(reply, /^Sorry, that didn't work/);
  assert.doesNotMatch(reply, /secret/);
});

test('replies are kept under CHAT_MAX_TEXT characters', () => {
  const e = env();
  e.run(`CHAT_COMMANDS['8'] = { help: 'x', run: () => 'a'.repeat(5000) }`);
  const reply = text(call(e, 'onAppCommand', command('8', '/long')));
  assert.equal(reply.length, e.run('CHAT_MAX_TEXT'));
  assert.ok(reply.endsWith('…'));
});

test('onAppHome returns the App Home card navigation with commands and role', () => {
  const e = env();
  const res = call(e, 'onAppHome', { chat: { user: { displayName: 'Asha' } } });
  assert.ok(res.action && res.action.navigations && res.action.navigations.length);
  const card = res.action.navigations[0].pushCard;
  assert.match(card.header.title, /.+/);
  assert.match(card.header.subtitle, /Role: admin/);
  e.as('stranger@example.com');
  assert.match(call(e, 'onAppHome', { chat: {} }).action.navigations[0].pushCard.header.subtitle, /Role: none$/, 'no role is shown as none, not viewer');
  assert.equal(card.sections.length, 2);
  assert.equal(card.sections[0].header, 'Available Commands');
  assert.ok(card.sections[0].widgets.length >= 3);
});

test('commands reply with both message text and Card v2 payload', () => {
  const e = env();
  e.run(`Db.create('Customers', { name: 'Asha Rao', status: 'Active' })`);
  const reply = call(e, 'onAppCommand', command('1', '/find asha'));
  const msg = reply.hostAppDataAction.chatDataAction.createMessageAction.message;
  assert.ok(msg.text.includes('Asha Rao'));
  assert.ok(Array.isArray(msg.cardsV2) && msg.cardsV2.length === 1);
  assert.equal(msg.cardsV2[0].card.header.title, 'Search: "asha"');
  assert.ok(msg.cardsV2[0].card.sections[0].widgets.length >= 1);

  // Test /kpis Card v2
  e.run(`Db.create('Payments', { customerName: 'Asha', amount: 500, status: 'Paid', dueDate: '2026-01-01', paidAt: new Date().toISOString() })`);
  const kpiReply = call(e, 'onAppCommand', command('2', '/kpis'));
  const kpiMsg = kpiReply.hostAppDataAction.chatDataAction.createMessageAction.message;
  assert.ok(kpiMsg.text.includes('Collected:'));
  assert.ok(Array.isArray(kpiMsg.cardsV2) && kpiMsg.cardsV2.length === 1);
  assert.equal(kpiMsg.cardsV2[0].card.header.title, 'Payment KPIs');
});

test('/ask queries AI Copilot or returns clear configuration guidance', () => {
  const e = env();
  // Without AI keys configured: returns clean setup guidance
  const replyConfig = text(call(e, 'onAppCommand', command('3', '/ask how many customers?')));
  assert.match(replyConfig, /AI is not set up/);

  // With empty prompt: returns helpful example
  const replyEmpty = text(call(e, 'onAppCommand', command('3', '/ask   ')));
  assert.match(replyEmpty, /Add a question or request/);
});

// ------------------------------------------------------------ actions: buttons and dialogs
const click = (inputs = {}, params = {}) => ({
  chat: { buttonClickedPayload: { isDialogEvent: true, dialogEventType: 'SUBMIT_DIALOG' } },
  commonEventObject: {
    parameters: params,
    formInputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { stringInputs: { value: [v] } }]))
  }
});
const buttons = (widgets) => widgets.filter(w => w.buttonList).flatMap(w => w.buttonList.buttons);
const closed = (res) => res.action && res.action.navigations[0].endNavigation && res.action.navigations[0].endNavigation.action === 'CLOSE_DIALOG' ? res.action.notification.text : null;

test('/add answers with a button that opens the add dialog; every function a button names is public', () => {
  const e = env();
  const reply = call(e, 'onAppCommand', command('4', '/add'));
  const msg = reply.hostAppDataAction.chatDataAction.createMessageAction.message;
  const [button] = buttons(msg.accessoryWidgets);
  assert.deepEqual(button.onClick.action, { function: 'chatOpenAddDialog', interaction: 'OPEN_DIALOG' });
  e.run(`Db.create('Customers', { name: 'Asha Rao', status: 'Lead' })`);
  const card = call(e, 'onAppCommand', command('1', '/find asha')).hostAppDataAction.chatDataAction.createMessageAction.message.cardsV2[0].card;
  const named = [button, ...buttons(card.sections[0].widgets)].map(b => b.onClick.action.function);
  named.push(...buttons(call(e, 'chatOpenAddDialog', {}).action.navigations[0].pushCard.sections[0].widgets).map(b => b.onClick.action.function));
  for (const fn of new Set(named)) {
    assert.equal(e.run('typeof ' + fn), 'function', fn);
    assert.ok(!fn.endsWith('_'), fn + ' must be public (a button names it)');
  }
});

test('add dialog: fields from CHAT_ADD_FIELDS; save goes through records.create with the person\'s role', () => {
  const e = env();
  const dialog = call(e, 'chatOpenAddDialog', {}).action.navigations[0].pushCard;
  assert.deepEqual(dialog.sections[0].widgets.filter(w => w.textInput).map(w => w.textInput.name), ['name', 'email', 'phone', 'city']);
  assert.match(dialog.sections[0].widgets[0].textInput.label, /\(required\)/);

  const ok = call(e, 'chatSubmitAddDialog', click({ name: '  Asha Rao ', email: 'asha@example.com', city: 'Pune' }));
  assert.match(text(ok), /^Added Asha Rao — Lead to Customers\.$/);
  assert.equal(e.json("Db.all('Customers').map(r => r.city).join()"), 'Pune');

  assert.match(closed(call(e, 'chatSubmitAddDialog', click({ email: 'x@example.com' }))), /name: Required/);
  assert.match(closed(call(e, 'chatSubmitAddDialog', click({ name: 'Dup', email: 'asha@example.com' }))), /email/i, 'a repeat hits the unique email');
  assert.equal(e.json("Db.all('Customers').length"), 1, 'nothing extra written');

  e.run(`Db.create('Users', { email: 'viewer@example.com', name: 'Viewer', role: 'viewer', active: true }, Auth.context())`);
  for (const who of ['viewer@example.com', 'stranger@example.com']) {
    e.as(who);
    assert.match(closed(call(e, 'chatOpenAddDialog', {})), /don't have permission/, who);
    assert.ok(closed(call(e, 'chatSubmitAddDialog', click({ name: 'Mallory' }))), who + ': a forged submit is refused too');
  }
  e.as('owner@example.com');
  assert.equal(e.json("Db.all('Customers').length"), 1);
});

test('change-status dialog: a button per /find result; dropdown of the allowed values; save through records.update', () => {
  const e = env();
  const id = e.run(`Db.create('Customers', { name: 'Asha Rao', status: 'Lead' }).id`);
  const card = call(e, 'onAppCommand', command('1', '/find asha')).hostAppDataAction.chatDataAction.createMessageAction.message.cardsV2[0].card;
  const [change] = buttons(card.sections[0].widgets);
  assert.deepEqual(change.onClick.action, { function: 'chatOpenStatusDialog', interaction: 'OPEN_DIALOG', parameters: [{ key: 'id', value: id }] });

  const dialog = call(e, 'chatOpenStatusDialog', click({}, { id })).action.navigations[0].pushCard;
  const select = dialog.sections[0].widgets[0].selectionInput;
  assert.equal(select.type, 'DROPDOWN');
  assert.deepEqual(select.items.map(i => i.value), ['Lead', 'Active', 'Paused', 'Churned']);
  assert.deepEqual(select.items.filter(i => i.selected).map(i => i.value), ['Lead']);
  assert.deepEqual(buttons(dialog.sections[0].widgets)[0].onClick.action.parameters, [{ key: 'id', value: id }]);

  assert.match(text(call(e, 'chatSubmitStatusDialog', click({ status: 'Active' }, { id }))), /status changed to Active\.$/);
  assert.equal(e.run(`Db.get('Customers', ${JSON.stringify(id)}).status`), 'Active');
  assert.match(closed(call(e, 'chatSubmitStatusDialog', click({ status: 'Deleted' }, { id }))), /status:/, 'values outside the list are refused by the schema');
  assert.match(closed(call(e, 'chatOpenStatusDialog', click({}, { id: '../x' }))), /doesn't point to a record/);
  assert.match(closed(call(e, 'chatOpenStatusDialog', click({}, { id: 'missing-id' }))), /isn't available|not found/i);

  e.as('stranger@example.com');
  assert.ok(closed(call(e, 'chatSubmitStatusDialog', click({ status: 'Churned' }, { id }))));
  e.as('owner@example.com');
  assert.equal(e.run(`Db.get('Customers', ${JSON.stringify(id)}).status`), 'Active');
});
