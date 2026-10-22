// templates/integrations/LookerConnector.gs: a Looker Studio community connector.
// Checks the documented JSON contract on fakes (field dataType vs semanticType, value formats,
// schema in the requested order, KEY auth in user properties, errors via newUserError) and that the
// connector never reads more than the active user's own role allows — the callbacks are public, so a
// web-app page could call them through google.script.run. Not checked here (needs a real Looker Studio
// data source): who Session.getActiveUser() is inside Looker Studio, the connector UI itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const FILE = 'templates/integrations/LookerConnector.gs';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'templates/looker/manifest-fragment.json'), 'utf8'));
const CALLBACKS = ['getAuthType', 'getConfig', 'getSchema', 'getData', 'setCredentials', 'isAuthValid', 'resetAuth'];

function env(user = 'owner@example.com') {
  let who = user;
  const e = loadGs([...BACKEND_FILES, FILE], { activeUser: () => who });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  e.run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'app-sheet')");
  e.as = (u) => { who = u; e.run('Auth.invalidate()'); };
  e.setProp = (k, v) => e.run(`PropertiesService.getScriptProperties().setProperty(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')') || 'null');
  e.data = (table, fields) => e.json(`getData(${JSON.stringify({ configParams: { table }, fields: fields.map(name => ({ name })) })})`);
  return e;
}

test('callbacks are public functions; manifest fragment has the required dataStudio fields', () => {
  const e = env();
  for (const fn of CALLBACKS) assert.equal(e.run('typeof ' + fn), 'function', fn);
  const ds = MANIFEST.dataStudio;
  for (const k of ['name', 'company', 'companyUrl', 'logoUrl', 'addonUrl', 'supportUrl', 'description']) assert.ok(ds[k], k);
  assert.ok(ds.name.length <= 28, 'name is limited to 28 characters');
  for (const k of ['companyUrl', 'logoUrl', 'addonUrl', 'supportUrl']) assert.match(ds[k], /^https:\/\/www\.example\.com/, k + ' is a placeholder');
});

test('getAuthType: NONE by default, KEY when LOOKER_API_KEY is set', () => {
  const e = env();
  assert.deepEqual(e.json('getAuthType()'), { type: 'NONE' });
  e.setProp('LOOKER_API_KEY', 'secret-looker-key');
  assert.deepEqual(e.json('getAuthType()'), { type: 'KEY' });
});

test('getConfig: one SELECT_SINGLE of allowlisted tables that exist; no internal tables', () => {
  const e = env();
  const params = e.json('getConfig({})').configParams;
  assert.equal(params.length, 1);
  assert.equal(params[0].type, 'SELECT_SINGLE');
  assert.equal(params[0].name, 'table');
  const tables = params[0].options.map(o => o.value);
  assert.deepEqual(tables, e.json('LOOKER_TABLES').filter(t => e.run(`!!SCHEMAS[${JSON.stringify(t)}]`)));
  assert.ok(tables.includes('Customers') && tables.includes('Payments'));
  assert.ok(!tables.some(t => t.startsWith('_')));
});

test('getSchema: unique names; dataType is STRING/NUMBER/BOOLEAN; dates and numbers carry semantic types; hidden fields left out', () => {
  const e = env();
  const schema = e.json('getSchema({ configParams: { table: "Payments" } })').schema;
  const names = schema.map(f => f.name);
  assert.equal(new Set(names).size, names.length, 'no duplicate field ids');
  for (const f of schema) {
    assert.match(f.name, /^\w+$/);
    assert.ok(['STRING', 'NUMBER', 'BOOLEAN'].includes(f.dataType), f.name + ' ' + f.dataType);
    assert.ok(f.semantics.semanticType, f.name + ' has a semanticType (one disables automatic detection)');
  }
  const by = Object.fromEntries(schema.map(f => [f.name, f]));
  assert.deepEqual([by.id.dataType, by.id.semantics.conceptType, by.id.semantics.semanticType], ['STRING', 'DIMENSION', 'TEXT']);
  assert.deepEqual([by.amount.dataType, by.amount.semantics.conceptType, by.amount.semantics.semanticType], ['NUMBER', 'METRIC', 'NUMBER']);
  assert.deepEqual([by.dueDate.dataType, by.dueDate.semantics.semanticType], ['STRING', 'YEAR_MONTH_DAY']);
  assert.equal(by.customerName.label, 'Customer name');

  e.run("LOOKER_TABLES.push('Appointments')");
  const appointments = e.json('getSchema({ configParams: { table: "Appointments" } })').schema.map(f => f.name);
  assert.ok(!appointments.includes('calendarEventId'), 'hidden field not offered');
  assert.throws(() => e.data('Appointments', ['id', 'calendarEventId']), /not available/, 'hidden field cannot be requested');
});

test('getData: the requested fields in order, documented value formats, filtersApplied false', () => {
  const e = env();
  e.run(`Db.create('Payments', { customerName: 'Asha Rao', amount: 1250, status: 'Paid', dueDate: '2026-11-01' })`);
  e.run(`Db.create('Payments', { customerName: 'Ravi Kumar', amount: 450, status: 'Due', dueDate: '2026-11-15' })`);
  const res = e.data('Payments', ['customerName', 'amount', 'dueDate', 'status']);
  assert.deepEqual(res.schema.map(f => f.name), ['customerName', 'amount', 'dueDate', 'status']);
  assert.equal(res.filtersApplied, false);
  assert.deepEqual(res.rows.map(r => r.values), [['Asha Rao', 1250, '20261101', 'Paid'], ['Ravi Kumar', 450, '20261115', 'Due']]);
  const created = res.rows.length && e.data('Payments', ['createdAt']).rows[0].values[0];
  assert.match(created, /^\d{14}$/, 'YEAR_MONTH_DAY_SECOND');
  assert.throws(() => e.data('Payments', ['nope']), /not available/);
  assert.throws(() => e.data('Payments', []), /at least one field/);
});

test('rows are read with the active user\'s own role: none → no data; customers see only their own payments', () => {
  const e = env();
  e.run(`Db.create('Customers', { name: 'Asha Rao' })`);
  e.run(`Db.create('Payments', { invoiceNo: 'INV-1', customerName: 'Cara', customerEmail: 'cara@example.com', amount: 10, dueDate: '2026-11-01' })`);
  e.run(`Db.create('Payments', { invoiceNo: 'INV-2', customerName: 'Dev', customerEmail: 'dev@example.com', amount: 20, dueDate: '2026-11-01' })`);
  e.run(`Db.create('Users', { email: 'cara@example.com', name: 'Cara', role: 'customer', active: true }, Auth.context())`);

  for (const who of ['stranger@example.com', '']) { // '' = the identity is not available
    e.as(who);
    assert.throws(() => e.data('Customers', ['name']), (err) => /don't have access/.test(err.message) && !/Asha/.test(err.message), who || 'blank');
  }
  e.as('cara@example.com');
  assert.deepEqual(e.data('Payments', ['invoiceNo', 'amount']).rows.map(r => r.values), [['INV-1', 10]]);
  assert.throws(() => e.data('Customers', ['name']), /don't have access/);
});

test('KEY auth: the key is checked, kept in user properties, and required by getSchema/getData', () => {
  const e = env();
  e.run(`Db.create('Customers', { name: 'Test Customer' })`);
  e.setProp('LOOKER_API_KEY', 'valid-api-key');
  assert.equal(e.run('isAuthValid()'), false);
  assert.throws(() => e.data('Customers', ['name']), /connector key is missing or wrong/);

  assert.deepEqual(e.json("setCredentials({ key: 'wrong' })"), { errorCode: 'INVALID_CREDENTIALS' });
  assert.equal(e.run("PropertiesService.getUserProperties().getProperty('dscc.key')"), null, 'a wrong key is not stored');
  assert.deepEqual(e.json("setCredentials({ key: 'valid-api-key' })"), { errorCode: 'NONE' });
  assert.equal(e.run("PropertiesService.getScriptProperties().getProperty('dscc.key')"), null, 'stored per user, not per script');
  assert.equal(e.run('isAuthValid()'), true);
  assert.deepEqual(e.data('Customers', ['name']).rows.map(r => r.values), [['Test Customer']]);

  e.run('resetAuth()');
  assert.equal(e.run('isAuthValid()'), false);
  e.setProp('LOOKER_API_KEY', '');
  assert.deepEqual(e.json("setCredentials({ key: 'anything' })"), { errorCode: 'INVALID_CREDENTIALS' }, 'no key configured → nothing to store');
});

test('errors reach people through newUserError; unknown and internal tables are refused', () => {
  const e = env();
  for (const table of ['_Users', '_Logs', 'Users', 'NonExistent', '']) {
    assert.throws(() => e.json(`getSchema({ configParams: { table: ${JSON.stringify(table)} } })`), (err) => err.userError === true && /not available to Looker Studio/.test(err.message), table);
  }
  assert.throws(() => e.json('getSchema()'), /not available to Looker Studio/);
});
