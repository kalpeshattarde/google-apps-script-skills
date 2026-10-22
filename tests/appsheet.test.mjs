// templates/integrations/AppSheetTasks.gs: functions an AppSheet "Call a script" task calls.
// Checks on fakes: AppSheet's documented argument types (lists → arrays, ISO date strings, booleans,
// numbers), the returned objects later steps read ([Step].[ok], [Step].[id], [Step].[record.name]),
// expected problems returned instead of thrown, the table allowlist, and that the functions never
// act with more than the active user's own role (they are public, so google.script.run reaches
// them too). Not checked here (needs AppSheet Core and a real bot): the identity inside an AppSheet
// call, the time zone of AppSheet's dates, what AppSheet does with a thrown error.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const FILE = 'templates/integrations/AppSheetTasks.gs';

function env(user = 'owner@example.com', options = {}) {
  let who = user;
  const e = loadGs([...BACKEND_FILES, FILE], { activeUser: () => who, ...options });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  e.as = (u) => { who = u; e.run('Auth.invalidate()'); };
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')'));
  e.call = (fn, ...args) => e.json(fn + '(' + args.map(a => JSON.stringify(a)).join(', ') + ')');
  return e;
}

test('the three functions are public and always answer with the documented-shape object', () => {
  const e = env();
  for (const fn of ['appsheetAddRecord', 'appsheetUpdateRecord', 'appsheetFindRecord']) assert.equal(e.run('typeof ' + fn), 'function', fn);
  assert.deepEqual(Object.keys(e.call('appsheetAddRecord', 'Nope', [], [])).sort(), ['error', 'id', 'ok']);
  assert.deepEqual(Object.keys(e.call('appsheetFindRecord', 'Nope', 'name', 'x')).sort(), ['error', 'found', 'id', 'ok', 'record']);
});

test('add: AppSheet lists become a validated record; dates are read in the project time zone', () => {
  const e = env();
  const res = e.call('appsheetAddRecord', 'Customers', ['Name', 'email', 'city', 'whatsappOptIn'], ['Asha Rao', 'asha@example.com', 'Pune', true]);
  assert.equal(res.ok, true, res.error);
  assert.match(res.id, /^[\w-]{8,}$/);
  const row = e.json(`Db.get('Customers', ${JSON.stringify(res.id)})`);
  assert.deepEqual([row.name, row.email, row.city, row.whatsappOptIn], ['Asha Rao', 'asha@example.com', 'Pune', true]);

  // UTC+14: a naive new Date('2026-11-01T23:59:00') in almost any machine zone lands on 2 November there.
  const far = env('owner@example.com', { timeZone: 'Pacific/Kiritimati' });
  const task = far.call('appsheetAddRecord', 'Tasks', ['title', 'dueDate', 'position', 'labels'], ['Call back', '2026-11-01T23:59:00', 3, ['urgent', 'phone']]);
  assert.equal(task.ok, true, task.error);
  const t = far.json(`Db.get('Tasks', ${JSON.stringify(task.id)})`);
  assert.equal(far.run(`formatDate_(new Date(${JSON.stringify(t.dueDate)}), 'yyyy-MM-dd')`), '2026-11-01', 'same calendar day as in AppSheet');
  assert.equal(t.position, 3);
  assert.equal(t.labels, 'urgent, phone', 'an EnumList into a text field');
});

test('add: expected problems come back as { ok: false, error } — never thrown, never silently dropped', () => {
  const e = env();
  const cases = [
    [['Users', ['email'], ['x@example.com']], /may not add records in "Users". Allowed: Customers, Tasks/],
    [['Payments', ['amount'], [1]], /may not add/],
    [['Customers', ['name', 'city'], ['Asha']], /same length/],
    [['Customers', 'name', 'Asha'], /same length/],
    [['Customers', ['name', 'nickname'], ['Asha', 'A']], /Unknown field "nickname" for Customers/],
    [['Customers', ['id', 'name'], ['x', 'Asha']], /"id" can't be set/],
    [['Customers', ['name', 'createdAt'], ['Asha', '2026-01-01']], /"createdAt" can't be set/],
    [['Customers', ['name', 'NAME'], ['Asha', 'B']], /listed twice/],
    [['Customers', ['email'], ['asha@example.com']], /name: Required/],
    [['Customers', ['name', 'email'], ['Asha', 'not-an-email']], /email:/]
  ];
  for (const [args, re] of cases) {
    const res = e.call('appsheetAddRecord', ...args);
    assert.equal(res.ok, false, JSON.stringify(args));
    assert.equal(res.id, '');
    assert.match(res.error, re, JSON.stringify(args));
  }
  assert.equal(e.json("Db.all('Customers')").length, 0, 'nothing was written');
});

test('update and find: by id and by field; not found is an answer, not an error', () => {
  const e = env();
  const { id } = e.call('appsheetAddRecord', 'Customers', ['name', 'email'], ['Asha Rao', 'asha@example.com']);
  assert.deepEqual(e.call('appsheetUpdateRecord', 'Customers', id, ['status'], ['Active']), { ok: true, id, error: '' });
  const found = e.call('appsheetFindRecord', 'Customers', 'Email', 'ASHA@example.com');
  assert.equal(found.ok, true);
  assert.equal(found.found, true);
  assert.equal(found.id, id);
  assert.equal(found.record.status, 'Active', '[Step].[record.status]');
  assert.deepEqual(e.call('appsheetFindRecord', 'Customers', 'email', 'nobody@example.com'), { ok: true, id: '', error: '', found: false, record: {} });

  assert.match(e.call('appsheetUpdateRecord', 'Customers', '../x', ['status'], ['Active']).error, /record id/);
  assert.match(e.call('appsheetUpdateRecord', 'Customers', 'missing-id', ['status'], ['Active']).error, /not found/i);
  assert.match(e.call('appsheetFindRecord', 'Customers', 'secret', 'x').error, /Unknown field/);
});

test('the active user\'s own role decides: no role → nothing written; viewers may find but not add', () => {
  const e = env();
  e.call('appsheetAddRecord', 'Customers', ['name'], ['Asha Rao']);
  e.run(`Db.create('Users', { email: 'viewer@example.com', name: 'Viewer', role: 'viewer', active: true }, Auth.context())`);
  for (const who of ['stranger@example.com', '']) { // '' = no user identified
    e.as(who);
    const res = e.call('appsheetAddRecord', 'Customers', ['name'], ['Mallory']);
    assert.equal(res.ok, false);
    assert.match(res.error, /no permission/);
    assert.equal(e.call('appsheetFindRecord', 'Customers', 'name', 'Asha Rao').found, false, who || 'blank');
  }
  e.as('viewer@example.com');
  assert.match(e.call('appsheetAddRecord', 'Customers', ['name'], ['Mallory']).error, /no permission/);
  assert.equal(e.call('appsheetFindRecord', 'Customers', 'name', 'asha rao').found, true);
  e.as('owner@example.com');
  assert.deepEqual(e.json("Db.all('Customers').map(r => r.name)"), ['Asha Rao']);
});

test('an unexpected failure is logged and answered without internals', () => {
  const e = env();
  e.run("Db.create = function () { throw new Error('secret detail'); }");
  const res = e.call('appsheetAddRecord', 'Customers', ['name'], ['Asha']);
  assert.equal(res.ok, false);
  assert.match(res.error, /failed inside/);
  assert.doesNotMatch(res.error, /secret/);
});
