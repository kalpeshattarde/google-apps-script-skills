// templates/integrations/StudioSteps.gs: Workspace Studio custom steps over the kit's Db.
// Checks the documented contract on fakes (tests/lib/gas-mocks.mjs AddOnsResponseService):
// manifest ↔ functions ↔ card inputs ↔ returned outputs, errors as ReturnElementErrorAction,
// and that a step never has more rights than the person running it. Not checked here (needs a real
// Workspace account with Studio): that Studio shows the steps, the manifest path, the runtime identity.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const STEPS = 'templates/integrations/StudioSteps.gs';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'templates/studio/manifest-fragment.json'), 'utf8'));
const ELEMENTS = MANIFEST.addOns.studio.flows.workflowElements;

function env(user = 'owner@example.com') {
  let who = user;
  const e = loadGs([...BACKEND_FILES, STEPS], { activeUser: () => who });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  e.as = (u) => { who = u; e.run('Auth.invalidate()'); };
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')')); // VM objects → plain host objects
  return e;
}
const inputs = (o) => ({ workflow: { actionInvocation: { inputs: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValues: [String(v)] }])) } } });
const action = (r) => r.hostAppAction.workflowAction;
const outputs = (r) => Object.fromEntries(Object.entries(action(r).variables).map(([k, v]) => [k, v.values.map(x => x.value)[0]]));
const errorText = (r) => action(r).log.elements.map(x => x.text).join('');

test('manifest fragment: every step names existing functions; ids are unique; outputs are SINGLE with documented types', () => {
  const { run } = env();
  assert.deepEqual(ELEMENTS.map(e => e.id), ['addRecord', 'findRecord']);
  for (const el of ELEMENTS) {
    assert.equal(el.state, 'ACTIVE');
    for (const fn of [el.workflowAction.onConfigFunction, el.workflowAction.onExecuteFunction]) {
      assert.equal(run('typeof ' + fn), 'function', fn);
      assert.ok(!fn.endsWith('_'), fn + ' must be public (the manifest names it)');
    }
    for (const v of [...el.workflowAction.inputs, ...el.workflowAction.outputs]) {
      assert.equal(v.cardinality, 'SINGLE');
      assert.ok(['STRING', 'INTEGER', 'FLOAT', 'TIMESTAMP', 'BOOLEAN', 'EMAIL_ADDRESS'].includes(v.dataType.basicType), v.id);
    }
  }
});

test('configuration cards have a widget for every manifest input; the table list is the allowlist', () => {
  const { json } = env();
  for (const el of ELEMENTS) {
    const card = json(el.workflowAction.onConfigFunction + '()').action.navigations[0].push_card;
    const names = card.sections.flatMap(s => s.widgets).map(w => (w.textInput || w.selectionInput || {}).name).filter(Boolean);
    assert.deepEqual(names.sort(), el.workflowAction.inputs.map(i => i.id).sort(), el.id);
    const tables = card.sections[0].widgets[0].selectionInput.items.map(i => i.value);
    assert.deepEqual(tables, ['Customers', 'Tasks']);
  }
});

test('"Add a record" then "Find a record": validated through Db, every declared output returned', () => {
  const { run } = env();
  const add = run(`studioExecuteAddRecord(${JSON.stringify(inputs({ table: 'Customers', fields: 'Name: Asha Rao\nemail = asha@example.com\n\nCity: Pune' }))})`);
  assert.equal(action(add).kind, 'ReturnOutputVariablesAction');
  const out = outputs(add);
  assert.deepEqual(Object.keys(out).sort(), ELEMENTS[0].workflowAction.outputs.map(o => o.id).sort(), 'all outputs (documented requirement)');
  assert.match(out.recordId, /\S/);
  assert.match(out.summary, /Customers: name = Asha Rao, email = asha@example.com, city = Pune/);
  const row = run(`Db.get('Customers', ${JSON.stringify(out.recordId)}, Auth.context())`);
  assert.equal(row.city, 'Pune');

  const found = outputs(run(`studioExecuteFindRecord(${JSON.stringify(inputs({ table: 'Customers', field: 'EMAIL', value: 'ASHA@example.com' }))})`));
  assert.deepEqual(Object.keys(found).sort(), ELEMENTS[1].workflowAction.outputs.map(o => o.id).sort());
  assert.equal(found.found, true);
  assert.equal(found.recordId, out.recordId);
  assert.equal(JSON.parse(found.recordJson).name, 'Asha Rao');
  const none = outputs(run(`studioExecuteFindRecord(${JSON.stringify(inputs({ table: 'Customers', field: 'email', value: 'nobody@example.com' }))})`));
  assert.deepEqual(none, { found: false, recordId: '', recordJson: '' });
});

test('errors are documented error actions: fixable input → ACTIONABLE, not retried; never an exception', () => {
  const { run } = env();
  const cases = [
    [{ table: 'Users', fields: 'name: x' }, /not available to Studio steps/],
    [{ table: 'Customers', fields: 'colour: red' }, /Unknown field "colour" for Customers/],
    [{ table: 'Customers', fields: 'just text' }, /Write each field as "Field: value"/],
    [{ table: 'Customers', fields: 'email: not-an-email' }, /./],
    [{ table: 'Customers', fields: '' }, /at least one field/]
  ];
  for (const [inp, re] of cases) {
    const r = run(`studioExecuteAddRecord(${JSON.stringify(inputs(inp))})`);
    const a = action(r);
    assert.equal(a.kind, 'ReturnElementErrorAction', JSON.stringify(inp));
    assert.deepEqual([a.actionability, a.retryability], ['ACTIONABLE', 'NOT_RETRYABLE'], JSON.stringify(inp));
    assert.match(errorText(r), re);
  }
  const missingName = run(`studioExecuteAddRecord(${JSON.stringify(inputs({ table: 'Customers', fields: 'city: Pune' }))})`);
  assert.equal(action(missingName).kind, 'ReturnElementErrorAction', 'required name enforced by Db');
});

test('a step has no more rights than the person: unknown user → FORBIDDEN; viewer cannot add; a lock wait is retried', () => {
  const e = env();
  e.as('stranger@example.com');
  const r = e.run(`studioExecuteAddRecord(${JSON.stringify(inputs({ table: 'Customers', fields: 'name: X' }))})`);
  assert.match(errorText(r), /did not identify a user/);
  e.as('');
  assert.match(errorText(e.run(`studioExecuteFindRecord(${JSON.stringify(inputs({ table: 'Customers', field: 'email', value: 'a@example.com' }))})`)), /did not identify a user/);

  e.as('owner@example.com');
  e.run(`Db.create('Users', { email: 'viewer@example.com', name: 'Viewer', role: 'viewer', active: true }, Auth.context())`);
  e.as('viewer@example.com');
  const denied = action(e.run(`studioExecuteAddRecord(${JSON.stringify(inputs({ table: 'Customers', fields: 'name: Y' }))})`));
  assert.equal(denied.kind, 'ReturnElementErrorAction');
  assert.equal(denied.actionability, 'ACTIONABLE');

  e.as('owner@example.com');
  e.state.lockContention = true; // another write holds the lock → BUSY
  const busy = action(e.run(`studioExecuteAddRecord(${JSON.stringify(inputs({ table: 'Customers', fields: 'name: Z' }))})`));
  e.state.lockContention = false;
  assert.deepEqual([busy.kind, busy.retryability], ['ReturnElementErrorAction', 'RETRYABLE'], 'the flow retries the step (up to 5 times, documented)');
});
