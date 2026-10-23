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
  for (const k of ['nav', 'actions', 'modules', 'integrations', 'backend', 'appRouteKeys', 'tables', 'scopes', 'properties', 'triggers']) {
    assert.deepEqual(got[k], want[k], label + ': ' + k);
  }
  for (const k of ['auth', 'executeAs', 'access', 'pages', 'nav', 'home', 'standalone', 'tables', 'add', 'pageSettings']) assert.deepEqual(got.options[k], want.options[k], label + ': options.' + k);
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

// The app maker's advanced options: kit files to add, page settings and navigation order, own tables
// with their own pages, field rules and "customers add and edit their own rows".
test('planner matches planApp with added files, page settings, own pages and field rules', () => {
  const D2 = D;
  for (const add of [['I18n'], ['Jobs'], ['Triggers'], ['Http'], ['Stripe', 'Slack'], D2.addable.slice()]) same({ blueprint: 'starter', add }, 'add ' + add.join(','));
  let seed = 20261023;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 25; i++) {
    const b = BLUEPRINTS[Math.floor(rnd() * BLUEPRINTS.length)];
    same({ blueprint: b.id, add: D2.addable.filter(() => rnd() < 0.2), standalone: rnd() < 0.3 }, 'random add ' + i);
  }
  const own = [{ name: 'WorkOrders', page: true, ownRows: 'customerEmail', ownWrite: true, fields: [
    { name: 'title', type: 'string', required: true, min: '3', max: '80' }, { name: 'hours', type: 'number', min: 0, max: 24, default: '1.5' },
    { name: 'count', type: 'integer', default: 2 }, { name: 'paid', type: 'boolean', default: 'true' }, { name: 'customerEmail', type: 'email' },
    { name: 'status', type: 'enum', values: 'Open, Done', default: 'Open' }, { name: 'notes', type: 'text', max: 2000, default: 'None yet' }] },
  { name: 'Vehicles', page: true, fields: [{ name: 'plate', type: 'string' }], access: { read: 'editor', write: 'admin', delete: 'admin' } },
  { name: 'Parts', fields: [{ name: 'code', type: 'string' }] }];
  const opts = { blueprint: 'crm', tables: own, pages: ['WorkOrders', 'Pipeline', 'Customers', 'Users'], home: 'WorkOrders',
    pageSettings: { Customers: { title: 'Clients', section: 'People', minRole: 'editor' }, WorkOrders: { title: 'Jobs' }, Users: { title: 'Users & roles' }, Payments: { title: 'not chosen' } } };
  same(opts, 'own pages + settings');
  const got = plain(P.plan(D2, opts));
  assert.deepEqual(got.options.nav, ['WorkOrders', 'Pipeline', 'Customers', 'Users', 'Vehicles'], 'own pages not named go last');
  assert.deepEqual(got.options.pageSettings, { WorkOrders: { title: 'Jobs' }, Customers: { title: 'Clients', section: 'People', minRole: 'editor' } }, 'defaults and pages not chosen dropped');
  assert.deepEqual(got.nav[0], { name: 'WorkOrders', title: 'Jobs', section: 'Records', icon: 'list', minRole: 'viewer', table: 'WorkOrders', file: 'RecordsPage' });
  assert.deepEqual(got.nav[4], { name: 'Vehicles', title: 'Vehicles', section: 'Records', icon: 'list', minRole: 'editor', table: 'Vehicles', file: 'RecordsPage' }, 'own page role = table read role');
  assert.deepEqual(got.options.tables[0].fields.map(x => [x.name, x.min, x.max, x.default]),
    [['title', 3, 80, undefined], ['hours', 0, 24, 1.5], ['count', undefined, undefined, 2], ['paid', undefined, undefined, true], ['customerEmail', undefined, undefined, undefined], ['status', undefined, undefined, 'Open'], ['notes', undefined, 2000, 'None yet']]);
  assert.equal(P.humanize('WorkOrders'), 'Work orders');
});

test('advanced options: the planner and create-app refuse the same mistakes with the same message', () => {
  const tbl = (over, fieldOver) => [Object.assign({ name: 'WorkOrders', fields: [Object.assign({ name: 'title', type: 'string' }, fieldOver || {})] }, over || {})];
  const bad = [
    { add: 'I18n' }, { add: ['Nope'] }, { add: ['ChatAddOn'] },
    { pageSettings: [] }, { pageSettings: { Customers: 'x' } }, { pageSettings: { Customers: { title: 'x'.repeat(41) } } }, { pageSettings: { Customers: { section: '<b>' } } },
    { pageSettings: { Customers: { minRole: 'owner' } } }, { pageSettings: { Users: { minRole: 'viewer' } } },
    { tables: tbl({}, { min: 5, type: 'boolean' }) }, { tables: tbl({}, { max: 'ten' }) }, { tables: tbl({}, { max: 1.5 }) }, { tables: tbl({}, { min: 9, max: 3 }) },
    { tables: tbl({}, { type: 'date', default: '2026-01-01' }) }, { tables: tbl({}, { type: 'boolean', default: 'yes' }) }, { tables: tbl({}, { type: 'integer', default: '1.5' }) },
    { tables: tbl({}, { type: 'number', min: 1, default: 0 }) }, { tables: tbl({}, { type: 'enum', values: 'A, B', default: 'C' }) }, { tables: tbl({}, { default: 'x'.repeat(201) }) },
    { tables: tbl({}, { max: 3, default: 'four' }) }, { tables: tbl({ ownWrite: true }) }, { tables: [{ name: 'Reports', page: true, fields: [{ name: 'a' }] }] }
  ];
  for (const o of bad) {
    let want = null, got = null;
    try { planApp(Object.assign({ blueprint: 'starter', name: 'x' }, o)); } catch (e) { want = e.message; }
    try { P.plan(D, Object.assign({ blueprint: 'starter' }, o)); } catch (e) { got = e.message; }
    assert.ok(want, 'create-app refuses ' + JSON.stringify(o).slice(0, 90));
    assert.equal(got, want);
  }
  assert.throws(() => P.plan(D, { blueprint: 'starter', pageSettings: { Users: { minRole: 'viewer' } } }), /at least admin/);
});

test('the commands carry --add, and the answers file for page settings', () => {
  assert.match(P.command(D, { blueprint: 'starter', name: 'Field Ops', add: ['I18n', 'Stripe'], answersFile: 'field-ops-answers.json' }), /--add I18n,Stripe --answers field-ops-answers\.json --out \.\.\/field-ops$/);
});
