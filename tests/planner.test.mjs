// The browser's project wizard (previews/planner.js over GAS_CATALOG.planner) must work out the
// same project as tools/create-app.mjs planApp(): same modules, files, tables, scopes, Script
// Properties and triggers. If this fails after a kit change, the wizard would show a wrong list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { planApp, BLUEPRINTS } from '../tools/lib/create-app.mjs';
import { plannerData } from '../tools/lib/planner-data.mjs';
import { PAGE_SPECS } from '../tools/lib/pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'previews/planner.js'), 'utf8'), ctx, { filename: 'planner.js' });
const P = ctx.KitPlanner;
const D = plannerData();
const plain = (x) => JSON.parse(JSON.stringify(x));

function same(opts, label) {
  const want = planApp({ name: 'Test app', ...opts });
  const got = plain(P.plan(D, opts));
  for (const k of ['actions', 'modules', 'integrations', 'backend', 'appRouteKeys', 'tables', 'scopes', 'properties', 'triggers']) {
    assert.deepEqual(got[k], want[k], label + ': ' + k);
  }
  for (const k of ['auth', 'executeAs', 'access', 'pages', 'home', 'standalone']) assert.deepEqual(got.options[k], want.options[k], label + ': options.' + k);
}

test('planner matches planApp for every blueprint, sign-in mode and standalone flag', () => {
  for (const b of BLUEPRINTS) {
    for (const auth of ['google', 'password', 'both']) {
      for (const standalone of [false, true]) same({ blueprint: b.id, auth, standalone }, `${b.id}/${auth}/${standalone}`);
    }
  }
});

test('planner matches planApp for custom page sets (seeded random, plus each page alone)', () => {
  let seed = 20261021;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const names = PAGE_SPECS.map(s => s.name);
  names.forEach(n => same({ blueprint: 'starter', pages: [n], auth: 'google' }, 'only ' + n));
  for (let i = 0; i < 60; i++) {
    const pages = names.filter(() => rnd() < 0.35);
    if (!pages.length) continue;
    const b = BLUEPRINTS[Math.floor(rnd() * BLUEPRINTS.length)].id;
    const auth = ['google', 'password', 'both'][Math.floor(rnd() * 3)];
    same({ blueprint: b, pages, auth, standalone: rnd() < 0.3 }, `random ${i} ${b} ${auth} [${pages}]`);
  }
});

test('planner rejects the same bad options as create-app', () => {
  assert.throws(() => P.plan(D, { blueprint: 'nope' }), /Unknown blueprint/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', auth: 'password', access: 'DOMAIN' }), /ANYONE_ANONYMOUS/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', pages: ['Nope'] }), /Unknown page/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', pages: ['Customers'], home: 'Users' }), /home page/);
});

test('create-app command only adds flags that differ from the blueprint defaults', () => {
  const bp = BLUEPRINTS.find(b => b.id === 'crm');
  assert.equal(P.command(D, { blueprint: 'crm', name: 'Acme CRM', pages: bp.pages, auth: bp.auth }),
    'node tools/create-app.mjs --blueprint crm --name "Acme CRM" --out ../acme-crm');
  const cmd = P.command(D, { blueprint: 'crm', name: 'Acme "Best" CRM', company: 'Acme Ltd', color: '#1D4ED8', auth: 'both', pages: ['Pipeline', 'Users'], home: 'Users', standalone: true });
  assert.match(cmd, /--name "Acme \\"Best\\" CRM"/);
  assert.match(cmd, /--color #1D4ED8 --auth both --pages Pipeline,Users --home Users --standalone --out \.\.\/acme-best-crm$/);
});

test('build-catalog embeds the current planner data', () => {
  const text = fs.readFileSync(path.join(ROOT, 'previews/catalog-data.js'), 'utf8');
  const G = JSON.parse(text.slice(text.indexOf('=') + 1).trim().replace(/;$/, ''));
  assert.deepEqual(G.planner, plain(D));
});

// Own tables (the app maker's step 4, or `tables` in an answers file): same plan, same errors.
const OWN = [
  { name: 'WorkOrders', fields: [{ name: 'title', type: 'string', required: true }, { name: 'customerEmail', type: 'email' }, { name: 'priority', type: 'enum', values: 'Low, High' }], ownRows: 'customerEmail' },
  { name: 'Vehicles', fields: [{ name: 'plate', type: 'string', unique: true }, { name: 'seats', type: 'integer' }], access: { read: 'editor', write: 'admin', delete: 'admin' } }
];

test('planner matches planApp with own tables', () => {
  same({ blueprint: 'starter', tables: OWN }, 'starter + own tables');
  same({ blueprint: 'services', auth: 'both', tables: OWN.slice(0, 1) }, 'services + one own table');
  const got = plain(P.plan(D, { blueprint: 'crm', tables: OWN })).options.tables;
  assert.deepEqual(got, planApp({ blueprint: 'crm', name: 'x', tables: OWN }).options.tables);
  assert.deepEqual(got[0].fields[2].values, ['Low', 'High'], 'choices split and trimmed');
  assert.deepEqual(got[1].access, { read: 'editor', write: 'admin', delete: 'admin' });
  assert.deepEqual(got[0].access, { read: 'viewer', write: 'editor', delete: 'admin' }, 'default roles');
});

test('own tables: the planner and create-app refuse the same mistakes with the same message', () => {
  const t = (over, fieldOver) => [Object.assign({ name: 'WorkOrders', fields: [Object.assign({ name: 'title', type: 'string' }, fieldOver || {})] }, over || {})];
  const bad = [
    'not a list', Array.from({ length: 11 }, (_, i) => ({ name: 'T' + 'abcdefghijk'[i] + 'x', fields: [{ name: 'a' }] })),
    t({ name: 'workOrders' }), t({ name: 'Customers' }), [t()[0], t()[0]], t({ fields: [] }),
    t({}, { name: 'Title' }), t({}, { name: 'createdAt' }), [{ name: 'WorkOrders', fields: [{ name: 'a' }, { name: 'a' }] }],
    t({}, { type: 'json' }), t({}, { type: 'enum' }), t({}, { type: 'enum', values: 'A, A' }), t({}, { type: 'enum', values: ['x'.repeat(61)] }),
    t({ access: { read: 'none' } }), t({ access: { delete: 'owner' } }), t({ ownRows: 'title' })
  ];
  for (const tables of bad) {
    let want = null, got = null;
    try { planApp({ blueprint: 'starter', name: 'x', tables }); } catch (e) { want = e.message; }
    try { P.plan(D, { blueprint: 'starter', tables }); } catch (e) { got = e.message; }
    assert.ok(want, 'create-app refuses ' + JSON.stringify(tables).slice(0, 80));
    assert.equal(got, want);
  }
  assert.throws(() => P.plan(D, { blueprint: 'starter', tables: t({ name: 'Customers' }) }), /the kit already has a table with this name/);
});

test('the commands carry the answers file when there are own tables', () => {
  assert.match(P.command(D, { blueprint: 'starter', name: 'Field Ops', answersFile: 'field-ops-answers.json' }), /--answers field-ops-answers\.json --out \.\.\/field-ops$/);
});
