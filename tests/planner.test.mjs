// The browser's project wizard (previews/planner.js over GAS_CATALOG.planner) must work out the
// same project as tools/create-app.mjs planApp(): same modules, files, tables, scopes, Script
// Properties and triggers. If this fails after a kit change, the wizard would show a wrong list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { planApp, BLUEPRINTS, ownTableCode } from '../tools/lib/create-app.mjs';
import { plannerData } from '../tools/lib/planner-data.mjs';
import { PAGE_SPECS, buildRegistry } from '../tools/lib/pages.mjs';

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

// Field options (labels, help, list columns, server-only fields, formats, examples) and page icons: same plan, same errors.
test('planner matches planApp with field options and page icons', () => {
  const tables = [{ name: 'Sites', page: true, fields: [
    { name: 'name', type: 'string', required: true, label: 'Site name', help: 'Where it is', list: true },
    { name: 'pin', type: 'string', required: true, pattern: '[0-9]{6}', patternMessage: 'Six digits', example: '411001', list: true },
    { name: 'secret', type: 'string', hidden: true, default: 'x' }, { name: 'score', type: 'integer', readOnly: true },
    { name: 'note', type: 'text', example: 'Gate code', label: '  ' }] }];
  const opts = { blueprint: 'starter', tables, pageSettings: { Sites: { icon: 'box' }, Users: { icon: 'users' }, Customers: { icon: 'card' } } };
  same(opts, 'field options + icons');
  const got = plain(P.plan(D, opts));
  assert.deepEqual(got.options.tables[0].fields.map(f => [f.name, f.label, f.list, f.hidden, f.readOnly, f.pattern, f.example]),
    [['name', 'Site name', true, undefined, undefined, undefined, undefined], ['pin', undefined, true, undefined, undefined, '[0-9]{6}', '411001'],
      ['secret', undefined, undefined, true, true, undefined, undefined], ['score', undefined, undefined, undefined, true, undefined, undefined], ['note', undefined, undefined, undefined, undefined, undefined, 'Gate code']],
    'hidden means read-only too; blank texts dropped');
  assert.deepEqual(got.options.pageSettings, { Sites: { icon: 'box' }, Customers: { icon: 'card' } }, 'the default icon (Users) is dropped');
  assert.equal(got.nav.find(p => p.name === 'Sites').icon, 'box');
  assert.deepEqual(D.icons.slice(0, 3), ['search', 'plus', 'x'], 'icons come from the UI kit');
});

test('field options and icons: the planner and create-app refuse the same mistakes with the same message', () => {
  const tbl = (fieldOver, over) => [Object.assign({ name: 'Sites', fields: [Object.assign({ name: 'title', type: 'string' }, fieldOver || {})] }, over || {})];
  const many = Array.from({ length: 7 }, (_, i) => ({ name: 'f' + i, type: 'string', list: true }));
  const bad = [
    { tables: tbl({ label: 'x'.repeat(41) }) }, { tables: tbl({ help: 'a <b>' }) }, { tables: tbl({ hidden: true, required: true }) }, { tables: tbl({ readOnly: true, required: true }) },
    { tables: tbl({ hidden: true, list: true }) }, { tables: tbl({ pattern: '[' }) }, { tables: tbl({ type: 'email', pattern: 'x' }) }, { tables: tbl({ pattern: 'x'.repeat(201) }) },
    { tables: tbl({ patternMessage: 'Six digits' }) }, { tables: tbl({ pattern: '[0-9]+', default: 'abc' }) }, { tables: tbl({ pattern: '[0-9]+', example: 'abc' }) },
    { tables: tbl({ type: 'integer', example: '5' }) }, { tables: tbl({ max: 3, example: 'four' }) }, { tables: tbl({ pattern: '[0-9]+', required: true }) },
    { tables: [{ name: 'Sites', fields: many }] },
    { tables: [{ name: 'Sites', ownRows: 'email', fields: [{ name: 'email', type: 'email', readOnly: true }] }] },
    { pageSettings: { Customers: { icon: 'rocket' } } }, { pageSettings: { Customers: { icon: 5 } } }
  ];
  for (const o of bad) {
    let want = null, got = null;
    try { planApp(Object.assign({ blueprint: 'starter', name: 'x' }, o)); } catch (e) { want = e.message; }
    try { P.plan(D, Object.assign({ blueprint: 'starter' }, o)); } catch (e) { got = e.message; }
    assert.ok(want, 'create-app refuses ' + JSON.stringify(o).slice(0, 90));
    assert.equal(got, want);
  }
  assert.throws(() => P.plan(D, { blueprint: 'starter', tables: tbl({ pattern: '[0-9]{6}', example: '4110011' }) }), /the example doesn't match the format/, 'the whole value must match');
});

// Links between tables (AM7): a `ref` field points at another own table, itself, or a kit table the
// records.* routes serve; a kit table that is linked to joins the plan.
test('links: the planner and create-app agree on ref fields, and a linked kit table joins the plan', () => {
  const tables = [
    { name: 'WorkOrders', page: true, fields: [{ name: 'title', type: 'string', required: true }, { name: 'productId', type: 'ref', ref: 'Products', required: true, list: true, label: 'Product' },
      { name: 'siteId', type: 'ref', ref: 'Sites' }, { name: 'parentId', type: 'ref', ref: 'WorkOrders' }] },
    { name: 'Sites', fields: [{ name: 'name', type: 'string' }] }];
  same({ blueprint: 'starter', tables }, 'links');
  const got = plain(P.plan(D, { blueprint: 'starter', tables }));
  assert.ok(got.tables.includes('Products'), 'the linked kit table is created by setupDatabase');
  assert.ok(!plain(P.plan(D, { blueprint: 'starter' })).tables.includes('Products'), 'not there without the link');
  assert.deepEqual(got.options.tables[0].fields.map(f => f.ref), [undefined, 'Products', 'Sites', 'WorkOrders']);
  assert.ok(D.schemaInternal.includes('Credentials') && !D.schemaInternal.includes('Customers'), 'internal kit tables are known to the browser');
  const tbl = (fieldOver) => [{ name: 'WorkOrders', fields: [Object.assign({ name: 'x', type: 'ref' }, fieldOver)] }];
  for (const o of [{ tables: tbl({}) }, { tables: tbl({ ref: 'Credentials' }) }, { tables: tbl({ ref: 'Nope' }) }, { tables: tbl({ ref: 'Products', default: 'p1' }) }, { tables: tbl({ ref: 'Products', min: 1 }) }]) {
    let want = null, got = null;
    try { planApp(Object.assign({ blueprint: 'starter', name: 'x' }, o)); } catch (e) { want = e.message; }
    try { P.plan(D, Object.assign({ blueprint: 'starter' }, o)); } catch (e) { got = e.message; }
    assert.ok(want, 'create-app refuses ' + JSON.stringify(o));
    assert.equal(got, want);
  }
  assert.throws(() => P.plan(D, { blueprint: 'starter', tables: tbl({ ref: 'Sessions' }) }), /link to one of your tables or a kit table such as Customers, not "Sessions"/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', tables: tbl({ ref: 'WorkOrders', required: true }) }), /a link to the same table can't be required/);
});

test('card view: the planner and create-app agree on `view` (list or cards, with a page) and put it in the page entry', () => {
  const tables = [{ name: 'WorkOrders', page: true, view: 'cards', fields: [{ name: 'title', type: 'string', required: true }] }, { name: 'Sites', page: true, view: 'list', fields: [{ name: 'name', type: 'string' }] }];
  same({ blueprint: 'starter', tables }, 'view');
  const got = plain(P.plan(D, { blueprint: 'starter', tables }));
  assert.deepEqual(got.options.tables.map(t => t.view), ['cards', undefined], 'list is the default, so it is left out');
  assert.equal(got.nav.find(p => p.name === 'WorkOrders').view, 'cards');
  assert.equal(got.nav.find(p => p.name === 'Sites').view, undefined);
  assert.match(buildRegistry(planApp({ blueprint: 'starter', name: 'x', tables }).nav), /  WorkOrders: \{ file: 'RecordsPage', title: 'Work orders', section: 'Records', icon: 'list', minRole: 'viewer', table: 'WorkOrders', view: 'cards' \},/);
  for (const [t, re] of [[{ view: 'grid', page: true }, /the page layout is list or cards/], [{ view: 'cards' }, /cards are a layout of its page/]]) {
    const o = { tables: [Object.assign({ name: 'WorkOrders', fields: [{ name: 'title', type: 'string' }] }, t)] };
    let want = null, got2 = null;
    try { planApp(Object.assign({ blueprint: 'starter', name: 'x' }, o)); } catch (e) { want = e.message; }
    try { P.plan(D, Object.assign({ blueprint: 'starter' }, o)); } catch (e) { got2 = e.message; }
    assert.match(String(want), re);
    assert.equal(got2, want);
  }
});

// The page preview evaluates the browser's ownTableCode, so it must be the text create-app writes.
test('ownTableCode: the browser writes the same Schemas.gs entry as create-app, for every field option', () => {
  const tables = [
    { name: 'WorkOrders', page: true, ownRows: 'contact', ownWrite: true, access: { read: 'customer', write: 'customer', delete: 'admin' }, fields: [
      { name: 'number', type: 'autonumber', prefix: 'WO-', digits: 5, list: true },
      { name: 'title', type: 'string', required: true, unique: true, min: 3, max: 80, label: "Job's title", help: 'Say what \\ needs doing', example: 'Fix "pump"', list: true },
      { name: 'code', type: 'string', pattern: "[A-Z]{2}-\\d+", patternMessage: "Like 'WO-1'", example: 'WO-1' },
      { name: 'priority', type: 'enum', values: ["Low", "It's urgent"], default: "It's urgent" }, { name: 'hours', type: 'number', min: 0, max: 24, default: 1 },
      { name: 'done', type: 'boolean', default: true }, { name: 'contact', type: 'email' }, { name: 'secret', type: 'text', hidden: true },
      { name: 'photo', type: 'image', list: true },
      { name: 'siteId', type: 'ref', ref: 'Customers', list: true }, { name: 'parentId', type: 'ref', ref: 'WorkOrders' }, { name: 'due', type: 'date', readOnly: true }] },
    { name: 'Vans', fields: [{ name: 'count', type: 'integer' }] }];
  const browser = P.plan(D, { blueprint: 'starter', tables }).options.tables.map(t => P.ownTableCode(t));
  const node = planApp({ blueprint: 'starter', name: 'x', tables }).options.tables.map(ownTableCode);
  assert.deepEqual(browser, node);
  assert.match(node[0], /number: \{ type: 'autonumber', prefix: 'WO-', digits: 5, list: true \}/);
  assert.match(node[0], /photo: \{ type: 'image', list: true \}/);
  assert.match(node[0], /pattern: new RegExp\('\^\(\?:\[A-Z\]\{2\}-\\\\d\+\)\$'\)/, 'the format is an escaped string');
  assert.match(node[0], /searchable: \['number', 'title', 'code', 'priority', 'contact', 'secret'\]/);
});

test('autonumber and image: the planner and create-app agree on field types and requirements', () => {
  const tables = [{ name: 'Shipments', fields: [{ name: 'code', type: 'autonumber', prefix: 'SHP-' }, { name: 'receipt', type: 'image' }] }];
  same({ blueprint: 'starter', tables }, 'autonumber and image fields');
  const plan = planApp({ blueprint: 'starter', name: 'x', tables });
  assert.ok(plan.modules.some(m => m.endsWith('/Images.gs')), 'image brings Images module');
  assert.ok(plan.tables.includes('Images'), 'image brings Images table');
  assert.ok(plan.scopes.includes('https://www.googleapis.com/auth/drive'), 'image brings Drive scope');
  assert.ok(plan.properties.required.includes('IMAGES_FOLDER_ID'), 'image brings IMAGES_FOLDER_ID');

  const tbl = (f) => [{ name: 'Shipments', fields: [Object.assign({ name: 'n' }, f)] }];
  for (const [f, re] of [
    [{ type: 'autonumber', prefix: 'LONGPREFIX123' }, /prefix is at most 10 characters/],
    [{ type: 'autonumber', prefix: 'A<B' }, /prefix is at most 10 characters, no < or >/],
    [{ type: 'autonumber', digits: 0 }, /digits is a whole number from 1 to 10/],
    [{ type: 'autonumber', digits: 11 }, /digits is a whole number from 1 to 10/]
  ]) {
    let want = null, got = null;
    try { planApp({ blueprint: 'starter', name: 'x', tables: tbl(f) }); } catch (e) { want = e.message; }
    try { P.plan(D, { blueprint: 'starter', tables: tbl(f) }); } catch (e) { got = e.message; }
    assert.match(String(want), re);
    assert.equal(got, want);
  }
});

test('sample rows: the planner and create-app agree on `samples` (1–20 per own table) and refuse the same values', () => {
  const tables = [{ name: 'WorkOrders', samples: 5, fields: [{ name: 'title', type: 'string', required: true }] }, { name: 'Sites', samples: '', fields: [{ name: 'name', type: 'string' }] },
    { name: 'Vans', samples: '20', fields: [{ name: 'plate', type: 'string' }] }];
  same({ blueprint: 'starter', tables }, 'samples');
  assert.deepEqual(plain(P.plan(D, { blueprint: 'starter', tables })).options.tables.map(t => t.samples), [5, undefined, 20], 'a count, or nothing');
  for (const samples of [0.5, 21, -1, 'many', true]) {
    const o = { tables: [{ name: 'WorkOrders', samples, fields: [{ name: 'title', type: 'string' }] }] };
    let want = null, got = null;
    try { planApp(Object.assign({ blueprint: 'starter', name: 'x' }, o)); } catch (e) { want = e.message; }
    try { P.plan(D, Object.assign({ blueprint: 'starter' }, o)); } catch (e) { got = e.message; }
    assert.equal(want, 'Table WorkOrders: sample rows are a whole number from 1 to 20.', JSON.stringify(samples));
    assert.equal(got, want);
  }
});

// "+ From a spreadsheet…": a header row and a few rows → a proposed table that customTables() accepts.
test('a table from a spreadsheet: names, labels and types from pasted rows (tabs, CSV, quotes)', () => {
  const tsv = [['Member ID', 'Full Name', 'Email ID', 'Mobile', 'Plan', 'Fee (Rs)', 'Joined', 'Active', 'PIN', 'Visits', 'Score', 'ID', 'Website', 'Last visit'],
    ['M-001', 'Asha Rao', 'asha@example.com', '+91 00000 10001', 'Gold', '1,200', '2026-01-15', 'Yes', '411001', '3', '4.5', '1', 'https://example.com/a', '2026-01-15 10:30'],
    ['M-002', 'Ravi Kumar', 'ravi@example.com', '+91 00000 10002', 'Silver', '800', '15/02/2026', 'No', '044001', '12', '3', '2', 'https://example.com/b', '2026-02-15 09:05'],
    ['M-003', 'Meena Shah', 'meena@example.com', '+91 00000 10003', 'Gold', '1,200', '2026-02-11', 'yes', '411003', '0', '5', '3', 'https://example.com/c', '2026-02-11 18:00'],
    ['M-004', 'John Doe', 'john@example.com', '+91 00000 10004', 'Gold', '1,200.50', '2026-03-05', 'no', '411004', '7', '2.25', '4', 'https://example.com/d', '2026-03-05 07:45']
  ].map(r => r.join('\t')).join('\r\n');
  const r = plain(P.tableFromSheet(tsv, 'gym members'));
  assert.equal(r.table.name, 'GymMembers');
  assert.deepEqual(r.table.fields.map(f => [f.name, f.type]), [['memberId', 'string'], ['fullName', 'string'], ['emailId', 'email'], ['mobile', 'phone'], ['plan', 'enum'], ['feeRs', 'money'],
    ['joined', 'date'], ['active', 'boolean'], ['pin', 'string'], ['visits', 'integer'], ['score', 'number'], ['website', 'url'], ['lastVisit', 'datetime']]);
  assert.deepEqual(r.table.fields.find(f => f.name === 'plan').values, ['Gold', 'Silver']);
  assert.deepEqual(r.table.fields.filter(f => f.label).map(f => f.label), ['Member ID', 'Full Name', 'Email ID', 'Fee (Rs)', 'PIN'], 'the sheet\'s own wording, when it differs from the page\'s default');
  assert.deepEqual(r.notes, ['Left out "ID": every table gets id automatically.']);
  assert.equal(r.sampled, 4);
  assert.equal(P.customTables(D, [r.table]).length, 1, 'the proposal is a valid own table');
  same({ blueprint: 'starter', tables: [r.table] }, 'a table from a spreadsheet');

  const csv = 'name;"notes; long";amount;;name\n"Asha ""A"" Rao";"line 1\nline 2";₹100;x;y\nRavi;short;₹250;;z';
  const c = plain(P.tableFromSheet(csv, ''));
  assert.equal(c.table.name, 'Imported');
  assert.deepEqual(c.table.fields.map(f => [f.name, f.type]), [['name', 'string'], ['notesLong', 'text'], ['amount', 'money'], ['field4', 'string'], ['name2', 'string']]);
  assert.deepEqual(c.notes, ['Column 4 has no usable name: called it field4.', '"name" is there twice: the second one is name2.']);
  const other = plain(P.tableFromSheet('नाम,Email\nx,a@example.com', 'Leads'));
  assert.deepEqual(other.table.fields.map(f => f.name), ['field1', 'email'], 'a header in another script gets a placeholder name');

  assert.throws(() => P.tableFromSheet('  \n ', 'X'), /Paste the header row first/);
  assert.throws(() => P.tableFromSheet(Array.from({ length: 41 }, (_, i) => 'c' + i).join(','), 'X'), /At most 40 columns/);
  assert.throws(() => P.tableFromSheet('x'.repeat(200001), 'X'), /at most 200,000 characters/);
  assert.throws(() => P.tableFromSheet('ID,createdAt', 'X'), /No columns left/);
});
