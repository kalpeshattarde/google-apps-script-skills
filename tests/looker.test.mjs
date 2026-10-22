// tests/looker.test.mjs — tests for LookerConnector.gs (Looker Studio Community Connector)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const FILE = 'templates/integrations/LookerConnector.gs';

function env(user = 'owner@example.com') {
  let who = user;
  const e = loadGs([...BACKEND_FILES, FILE], { activeUser: () => who });
  e.run('setupDatabase()');
  e.setProp = (k, v) => e.run(`PropertiesService.getScriptProperties().setProperty(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')') || 'null');
  return e;
}

test('Looker Community Connector: 4 required public functions exist', () => {
  const e = env();
  for (const fn of ['getAuthType', 'getConfig', 'getSchema', 'getData']) {
    assert.equal(e.run('typeof ' + fn), 'function', fn);
  }
});

test('getAuthType: defaults to NONE, returns KEY when LOOKER_API_KEY is configured', () => {
  const e = env();
  assert.equal(e.json('getAuthType()').type, 'NONE');

  e.setProp('LOOKER_API_KEY', 'secret-looker-key');
  assert.equal(e.json('getAuthType()').type, 'KEY');
});

test('getConfig: lists allowlisted tables and omits system tables starting with _', () => {
  const e = env();
  const config = e.json('getConfig({})');
  assert.ok(Array.isArray(config.configParams));
  const select = config.configParams.find(p => p.name === 'table');
  assert.ok(select);
  const tableNames = select.options.map(o => o.value);
  assert.ok(tableNames.includes('Customers'));
  assert.ok(tableNames.includes('Payments'));
  assert.ok(tableNames.includes('Members'));
  assert.ok(!tableNames.some(t => t.startsWith('_')), 'system tables are excluded');
});

test('getSchema: maps schema fields and semantic types (dimensions and metrics)', () => {
  const e = env();
  const schemaRes = e.json('getSchema({ configParams: { table: "Payments" } })');
  assert.ok(Array.isArray(schemaRes.schema));

  const idField = schemaRes.schema.find(f => f.name === 'id');
  assert.equal(idField.dataType, 'STRING');
  assert.equal(idField.semantics.conceptType, 'DIMENSION');

  const amountField = schemaRes.schema.find(f => f.name === 'amount');
  assert.equal(amountField.dataType, 'NUMBER');
  assert.equal(amountField.semantics.conceptType, 'METRIC');

  const customerField = schemaRes.schema.find(f => f.name === 'customerName');
  assert.equal(customerField.dataType, 'STRING');
  assert.equal(customerField.semantics.conceptType, 'DIMENSION');
});

test('getSchema and getData reject unauthorized or system tables', () => {
  const e = env();
  assert.throws(() => e.run('getSchema({ configParams: { table: "_Users" } })'), /not permitted/);
  assert.throws(() => e.run('getData({ configParams: { table: "_Logs" }, fields: [{ name: "id" }] })'), /not permitted/);
  assert.throws(() => e.run('getSchema({ configParams: { table: "NonExistent" } })'), /not permitted/);
});

test('getData: fetches records from Db and formats requested fields in order', () => {
  const e = env();
  e.run(`Db.create('Payments', { customerName: 'Asha Rao', amount: 1250, status: 'Paid', dueDate: '2026-11-01' })`);
  e.run(`Db.create('Payments', { customerName: 'Ravi Kumar', amount: 450, status: 'Due', dueDate: '2026-11-15' })`);

  const res = e.json(`getData({
    configParams: { table: 'Payments' },
    fields: [{ name: 'customerName' }, { name: 'amount' }, { name: 'status' }]
  })`);

  assert.equal(res.schema.length, 3);
  assert.equal(res.schema[0].name, 'customerName');
  assert.equal(res.schema[1].name, 'amount');
  assert.equal(res.schema[2].name, 'status');

  assert.equal(res.rows.length, 2);
  assert.deepEqual(res.rows[0].values, ['Asha Rao', 1250, 'Paid']);
  assert.deepEqual(res.rows[1].values, ['Ravi Kumar', 450, 'Due']);
});

test('LookerConnector authentication: enforces LOOKER_API_KEY when configured', () => {
  const e = env();
  e.setProp('LOOKER_API_KEY', 'valid-api-key');

  // Missing or wrong key throws UNAUTHENTICATED
  assert.throws(() => e.run('getData({ configParams: { table: "Customers", key: "wrong" }, fields: [{ name: "id" }] })'), /API key/);
  assert.throws(() => e.run('getSchema({ configParams: { table: "Customers" } })'), /API key/);

  // Correct key succeeds
  e.run(`Db.create('Customers', { name: 'Test Customer' })`);
  const res = e.json(`getData({
    key: 'valid-api-key',
    configParams: { table: 'Customers' },
    fields: [{ name: 'name' }]
  })`);
  assert.equal(res.rows.length, 1);
  assert.equal(res.rows[0].values[0], 'Test Customer');
});
