// templates/data/LegacyMigration.gs on the fakes: value parsing, trusted writes (Validate/Db), the dry run,
// the migration (provenance, notes, old numbers, links, archive), re-runs, the time budget and rollback.
// Placeholder data only (example.com emails, made-up numbers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const ok = (res) => { assert.equal(res.ok, true, JSON.stringify(res.error)); return res.data; };

const SCHEMA_CODE = `
SCHEMAS.Members = { key: 'id', access: { read: 'viewer', write: 'editor', delete: 'admin' }, searchable: ['memberNo', 'name', 'email', 'legacyId'], fields: {
  id: { type: 'id' }, memberNo: { type: 'string', required: true, unique: true }, name: { type: 'string', required: true },
  email: { type: 'email', required: true, unique: true }, phone: { type: 'phone' }, joinedOn: { type: 'date' },
  status: { type: 'enum', values: ['Active', 'Lapsed'], default: 'Active' }, fee: { type: 'money', min: 0 }, paid: { type: 'boolean' },
  invoiceNo: { type: 'autonumber', prefix: 'INV-', digits: 4 }, oldNotes: { type: 'text' },
  legacyId: { type: 'string', readOnly: true, unique: true, max: 200, label: 'Old record' },
  createdAt: { type: 'datetime', auto: 'create' }, updatedAt: { type: 'datetime', auto: 'update' }, archivedAt: { type: 'datetime', readOnly: true } } };
SCHEMAS.Payments = { key: 'id', access: { read: 'viewer', write: 'editor', delete: 'admin' }, fields: {
  id: { type: 'id' }, memberId: { type: 'ref', ref: 'Members', required: true }, amount: { type: 'money', required: true }, paidOn: { type: 'date' },
  legacyId: { type: 'string', readOnly: true, unique: true, max: 200 },
  createdAt: { type: 'datetime', auto: 'create' }, updatedAt: { type: 'datetime', auto: 'update' }, archivedAt: { type: 'datetime', readOnly: true } } };`;

const PLAN = {
  run: 'first-load',
  tables: [
    { table: 'Members', sheet: 'Members 2023', headerRow: 2, keyColumn: 'Member No', legacyField: 'legacyId', notesField: 'oldNotes', columns: [
      { source: 'Member No', use: 'field', field: 'memberNo', steps: ['upper'], onError: 'reject' },
      { source: 'Name', use: 'field', field: 'name', steps: ['collapse', 'title'], onError: 'reject' },
      { source: 'Email ID', use: 'field', field: 'email', onError: 'reject' },
      { source: 'Phone', use: 'field', field: 'phone', onError: 'blank' },
      { source: 'Joined', use: 'field', field: 'joinedOn', dates: ['dd/MM/yyyy'], onError: 'blank' },
      { source: 'Status', use: 'field', field: 'status', map: { A: 'Active', L: 'Lapsed' }, unmapped: 'error', onError: 'blank' },
      { source: 'Fee', use: 'field', field: 'fee', onError: 'reject' },
      { source: 'Paid?', use: 'field', field: 'paid', onError: 'blank' },
      { source: 'Remarks', use: 'note' },
      { source: 'Old code', use: 'archive' },
      { source: 'Invoice', use: 'field', field: 'invoiceNo', onError: 'reject' }
    ] },
    { table: 'Payments', sheet: 'Payments', headerRow: 1, keyColumn: '', legacyField: 'legacyId', notesField: '', columns: [
      { source: 'Member No', use: 'field', field: 'memberId', lookup: { table: 'Members', by: 'legacyId' }, onError: 'reject' },
      { source: 'Amount', use: 'field', field: 'amount', onError: 'reject' },
      { source: 'Date', use: 'field', field: 'paidOn', dates: ['dd/MM/yyyy'], onError: 'reject' }
    ] }
  ]
};

const MEMBERS = [
  ['Member list (old)', '', '', '', '', '', '', '', '', '', ''],
  ['Member No', 'Name', 'Email ID', 'Phone', 'Joined', 'Status', 'Fee', 'Paid?', 'Remarks', 'Old code', 'Invoice'],
  ['m-001', 'asha   rao', 'ASHA@example.com', '98765 43210', '05/03/2021', 'A', '₹ 1,200.50', 'Yes', 'Prefers mornings', 'X1', 'INV-0007'],
  ['M-002', 'Ravi Kumar', 'ravi@example.com', '+91 91234 56780', '31/02/2021', 'l', 800, 'no', '', 'X2', ''],
  ['M-003', 'Bad Email', 'not-an-email', '', '01/01/2020', 'A', 100, 'yes', '', '', ''],
  ['M-001', 'Copy Of Asha', 'copy@example.com', '', '', 'A', 1, '', '', '', ''],
  ['', '', '', '', '', '', '', '', '', '', ''],
  ['M-005', 'Meena', 'asha@example.com', '', '', 'A', 5, '', '', '', ''],
  ['M-006', 'Joseph', 'joseph@example.com', '', new Date('2020-12-01T00:00:00+05:30'), 'Q', 300, '', '', '', ''],
  ['M-007', 'Nila', 'nila@example.com', '', '', 'A', '1,5', '', '', '', '']
];
const PAYMENTS = [
  ['Member No', 'Amount', 'Date'],
  ['M-001', 500, '01/04/2021'],
  ['M-006', '300', '02/04/2021'],
  ['M-999', 100, '03/04/2021'],
  ['M-003', 50, '04/04/2021']
];

function env({ user = () => 'owner@example.com', plan = PLAN, members = MEMBERS, payments = PAYMENTS } = {}) {
  const e = loadGs(BACKEND_FILES, { activeUser: user });
  e.run(SCHEMA_CODE + '\nsetupDatabase();');
  e.run('var LEGACY_PLAN = ' + JSON.stringify(plan) + ';');
  const src = e.state.createFakeSpreadsheet();
  const put = (name, rows) => { const sh = src.insertSheet(name); sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows.map(r => r.slice())); };
  put('Members 2023', members);
  put('Payments', payments);
  e.state.spreadsheetsById['old-sheet-id'] = src;
  e.run(`PropertiesService.getScriptProperties().setProperty('LEGACY_SOURCE_ID', 'old-sheet-id')`);
  e.plain = (code) => JSON.parse(JSON.stringify(e.run(code)));
  e.src = src;
  return e;
}

// ------------------------------------------------------------ values
test('legacy values: strict dates, grouped numbers, yes/no words, header labels', () => {
  const { run } = loadGs(BACKEND_FILES);
  const date = (s, f, type) => run(`LegacyMigration.date_(${JSON.stringify(s)}, ${JSON.stringify(f)}, ${JSON.stringify(type || 'date')})`);
  assert.equal(date('05/03/2021', ['dd/MM/yyyy']), '2021-03-05');
  assert.equal(date('5/3/2021', ['dd/MM/yyyy']), '2021-03-05', 'one-digit day and month');
  assert.equal(date('31/02/2021', ['dd/MM/yyyy']), null, 'impossible dates are refused, not rolled over');
  assert.equal(date('29/02/2024', ['dd/MM/yyyy']), '2024-02-29');
  assert.equal(date('29/02/2023', ['dd/MM/yyyy']), null);
  assert.equal(date('03/05/21', ['MM/dd/yy']), '2021-03-05');
  assert.equal(date('03/05/75', ['MM/dd/yy']), '1975-03-05', '70–99 → 1900s');
  assert.equal(date('5 Mar 2021', ['d MMM yyyy']), '2021-03-05');
  assert.equal(date('5-sept-2021', ['d-MMM-yyyy']), '2021-09-05');
  assert.equal(date('5 Marc 2021', ['d MMM yyyy']), '2021-03-05');
  assert.equal(date('5 Mxr 2021', ['d MMM yyyy']), null);
  assert.equal(date('2021-03-05 2:30 PM', ['yyyy-MM-dd hh:mm a'], 'datetime'), '2021-03-05T14:30');
  assert.equal(date('2021-03-05 12:05 am', ['yyyy-MM-dd hh:mm a'], 'datetime'), '2021-03-05T00:05');
  assert.equal(date('2021-03-05 13:05 pm', ['yyyy-MM-dd hh:mm a'], 'datetime'), null);
  assert.equal(date('2021-03-05', ['dd/MM/yyyy', 'yyyy-MM-dd'], 'datetime'), '2021-03-05T00:00', 'formats tried in order');
  assert.equal(date('2021-03-05 14:30:59', ['yyyy-MM-dd HH:mm:ss'], 'date'), '2021-03-05', 'a date field keeps the day');
  assert.equal(date("2021-03-05T14:30", []), '2021-03-05', 'ISO forms by default');
  assert.throws(() => run(`LegacyMigration.dateRegex_('dd/QQ/yyyy')`), /unknown letter "Q"/);
  assert.throws(() => run(`LegacyMigration.dateRegex_('dd/MM')`), /needs a year, a month and a day/);
  assert.throws(() => run(`LegacyMigration.dateRegex_('dd/MM/yyyy hh:mm')`), /use hh with a/);

  const num = (s, d) => run(`LegacyMigration.number_(${JSON.stringify(s)}, ${JSON.stringify(d || '.')})`);
  assert.equal(num('₹ 1,23,456.50'), 123456.5, 'Indian grouping and the rupee sign');
  assert.equal(num('$1,234,567'), 1234567);
  assert.equal(num('(1,200)'), -1200, 'accounting negative');
  assert.equal(num('-₹500'), -500);
  assert.equal(num('500 INR'), 500);
  assert.equal(num('12%'), 12);
  assert.equal(num('1.2E+05'), 120000);
  assert.equal(num('1.234,56', ','), 1234.56, 'decimal comma');
  assert.equal(num('1 234,5', ','), 1234.5);
  assert.ok(Number.isNaN(num('1,5')), '"1,5" is not read as 15');
  assert.ok(Number.isNaN(num('1.234,56')), 'a European number with decimal "." is refused');
  assert.ok(Number.isNaN(num('12,34')), 'not real grouping');
  assert.ok(Number.isNaN(num('abc')));
  assert.ok(Number.isNaN(num('')));

  assert.deepEqual(['Yes', 'n', '✓', 'OFF', 'maybe'].map(w => run(`LegacyMigration.boolean_(${JSON.stringify(w)})`)), [true, false, true, false, null]);
  assert.deepEqual(JSON.parse(JSON.stringify(run(`LegacyMigration.headerLabels_(['Name', '', '  Notes ', 'notes', 'Notes'])`))),
    ['Name', 'Column B', 'Notes', 'notes #2', 'Notes #3']);
  assert.equal(run(`LegacyMigration.steps_('  aSHA   o\\'brien-rao ', ['collapse', 'title'])`), " Asha O'Brien-Rao ");
  assert.equal(run(`LegacyMigration.steps_('+91 (987) 654-3210', ['digits'])`), '919876543210');
});

// ------------------------------------------------------------ trusted writes
test('trusted creates: server code may set read-only fields and keep old numbers; pages still cannot', () => {
  const e = env();
  const { run, plain } = e;
  // A page (records.create) can't set a read-only field or an autonumber: unchanged behaviour.
  const made = ok(run(`api('records.create', { table: 'Members', record: { memberNo: 'P-1', name: 'Page', email: 'page@example.com', legacyId: 'forged', invoiceNo: 'INV-9999' } })`));
  assert.ok(!made.legacyId, 'read-only: not set by a page');
  assert.equal(made.invoiceNo, 'INV-0001');
  // Server code with { trusted: true } keeps both; the next number continues after the highest.
  const kept = plain(`Db.createMany('Members', [{ memberNo: 'S-1', name: 'Server', email: 's1@example.com', legacyId: 'OLD-1', invoiceNo: 'INV-0042' }], null, { trusted: true })[0]`);
  assert.deepEqual([kept.legacyId, kept.invoiceNo], ['OLD-1', 'INV-0042']);
  assert.equal(ok(run(`api('records.create', { table: 'Members', record: { memberNo: 'P-2', name: 'Next', email: 'next@example.com' } })`)).invoiceNo, 'INV-0043');
  const dup = run(`(function () { try { Db.createMany('Members', [{ memberNo: 'S-2', name: 'Dup', email: 's2@example.com', invoiceNo: 'inv-0042' }], null, { trusted: true }); return null; } catch (e) { return { code: e.code, details: e.details }; } })()`);
  assert.deepEqual(JSON.parse(JSON.stringify(dup)), { code: 'VALIDATION', details: { invoiceNo: 'Already exists.' } }, 'a given number must be free');
  assert.equal(run(`Db.all('Members').length`), 3, 'nothing written by the refused batch');
  assert.match(run(`(function () { try { Validate.record(SCHEMAS.Members, { memberNo: 'x', name: 'x', email: 'x@example.com', invoiceNo: '${'9'.repeat(41)}' }, { mode: 'create', trusted: true }); } catch (e) { return e.details.invoiceNo; } })()`), /at most 40/);
});

// ------------------------------------------------------------ dry run and migration
test('legacyDryRun: reports what would happen per row and column, writes nothing', () => {
  const e = env();
  const report = e.plain('legacyDryRun()');
  assert.equal(report.dryRun, true);
  const [m, p] = report.tables;
  assert.deepEqual([m.rows, m.blank, m.migrated, m.already, m.rejected], [7, 1, 3, 0, 4]);
  const byRow = (t, row) => t.issues.filter(x => x.row === row).map(x => [x.column, x.problem, x.action]);
  assert.deepEqual(byRow(m, 4), [['Joined', 'Not a date written as dd/MM/yyyy.', 'left empty']]);
  assert.deepEqual(byRow(m, 5), [['Email ID', 'Enter a valid email address.', 'rejected']]);
  assert.deepEqual(byRow(m, 6), [['Member No', 'The old key is also on row 3.', 'rejected']]);
  assert.deepEqual(byRow(m, 8), [['Email ID', 'Same as row 3.', 'rejected']], 'unique values checked across the run');
  assert.deepEqual(byRow(m, 9), [['Status', 'No mapping for "Q".', 'left empty']]);
  assert.deepEqual(byRow(m, 10), [['Fee', 'Not a number.', 'rejected']]);
  assert.deepEqual(m.totals.fee, { source: 2406.5, migrated: 2300.5, already: 0, rejected: 106 }, 'source = migrated + already + rejected ("1,5" is no number)');
  assert.deepEqual(m.columns['Status'], { use: 'field', field: 'status', converted: 2, leftEmpty: 1, rejected: 0 });
  // Payments link to members this run would create; unknown and rejected members are refused.
  assert.deepEqual([p.rows, p.migrated, p.rejected], [4, 2, 2]);
  assert.deepEqual(p.issues.map(x => [x.row, x.problem]), [[4, 'No Members record with legacyId "M-999".'], [5, 'No Members record with legacyId "M-003".']]);
  assert.equal(e.run(`Db.all('Members').length`), 0, 'nothing written');
  assert.equal(e.state.spreadsheet.getSheetByName('_LegacyRows'), null, 'no archive in a dry run');
  assert.match(e.state.logs.map(String).join('\n') + e.run('LegacyMigration.summary_(' + JSON.stringify(report) + ')'), /Members \(sheet "Members 2023"\): 7 rows — would migrate 3, already there 0, rejected 4, empty rows skipped 1\./);
});

test('legacyMigrate: records with their old key, notes and numbers; every row archived; a second run adds nothing', () => {
  const e = env();
  const { run, plain } = e;
  const report = plain('legacyMigrate()');
  assert.equal(report.done, true);
  assert.deepEqual(report.tables.map(t => [t.table, t.migrated, t.rejected]), [['Members', 3, 4], ['Payments', 2, 2]]);
  const members = plain(`Db.all('Members')`).sort((a, b) => a.memberNo.localeCompare(b.memberNo));
  assert.deepEqual(members.map(x => [x.memberNo, x.name, x.email, x.phone, x.status, x.fee, x.paid, x.invoiceNo, x.legacyId]), [
    ['M-001', 'Asha Rao', 'asha@example.com', '919876543210', 'Active', 1200.5, true, 'INV-0007', 'm-001'],
    ['M-002', 'Ravi Kumar', 'ravi@example.com', '919123456780', 'Lapsed', 800, false, 'INV-0008', 'M-002'],
    ['M-006', 'Joseph', 'joseph@example.com', '', 'Active', 300, '', 'INV-0009', 'M-006']], 'an empty old cell stays empty');
  assert.equal(members[0].oldNotes, 'Remarks: Prefers mornings');
  assert.equal(members[1].oldNotes, 'Joined (not converted: Not a date written as dd/MM/yyyy): 31/02/2021');
  assert.equal(members[2].oldNotes, 'Status (not converted: No mapping for "Q"): Q');
  assert.equal(run(`Utilities.formatDate(Db.rows_('Members').records.find(function (r) { return r.memberNo === 'M-001'; }).joinedOn, 'Asia/Kolkata', 'yyyy-MM-dd')`), '2021-03-05');
  assert.equal(run(`Utilities.formatDate(Db.rows_('Members').records.find(function (r) { return r.memberNo === 'M-006'; }).joinedOn, 'Asia/Kolkata', 'yyyy-MM-dd')`), '2020-12-01', 'a date cell is used as it is');
  const payments = plain(`Db.all('Payments')`);
  assert.deepEqual(payments.map(x => [members.find(mm => mm.id === x.memberId).memberNo, x.amount, x.legacyId]).sort(), [['M-001', 500, 'row 2'], ['M-006', 300, 'row 3']]);

  // _LegacyRows: one entry per source row (blank rows aside), with every column as displayed.
  const arch = plain(`LegacyMigration.archive_().entries.map(function (x) { return [x.table, x.legacyId, x.sourceRow, x.status, x.recordId ? 'id' : '', x.run]; })`);
  assert.deepEqual(arch.filter(x => x[0] === 'Members'), [
    ['Members', 'm-001', 3, 'migrated', 'id', 'first-load'], ['Members', 'M-002', 4, 'migrated', 'id', 'first-load'],
    ['Members', 'M-003', 5, 'rejected', '', 'first-load'], ['Members', 'M-001 (row 6)', 6, 'rejected', '', 'first-load'],
    ['Members', 'M-005', 8, 'rejected', '', 'first-load'], ['Members', 'M-006', 9, 'migrated', 'id', 'first-load'],
    ['Members', 'M-007', 10, 'rejected', '', 'first-load']]);
  const raw = plain(`JSON.parse(LegacyMigration.archive_().index['Members\\u0001m-003'].raw)`);
  assert.deepEqual(raw, { 'Member No': 'M-003', Name: 'Bad Email', 'Email ID': 'not-an-email', Joined: '01/01/2020', Status: 'A', Fee: '100', 'Paid?': 'yes' }, 'rejected rows keep every column');
  assert.equal(plain(`JSON.parse(LegacyMigration.archive_().index['Members\\u0001m-001'].raw)`)['Old code'], 'X1', 'archive-only columns are kept');
  assert.deepEqual(plain('legacyStatus()').tables, { Members: { migrated: 3, rejected: 4 }, Payments: { migrated: 2, rejected: 2 } });

  // A second run: nothing new, nothing duplicated.
  const again = plain('legacyMigrate()');
  assert.deepEqual(again.tables.map(t => [t.table, t.migrated, t.already, t.rejected]), [['Members', 0, 3, 4], ['Payments', 0, 2, 2]]);
  assert.equal(run(`Db.all('Members').length`), 3);
  assert.equal(run(`Db.all('Payments').length`), 2);
  assert.equal(run(`LegacyMigration.archive_().entries.length`), 11, 'archive entries updated, not added');
  // New records continue after the old invoice numbers.
  assert.equal(ok(run(`api('records.create', { table: 'Members', record: { memberNo: 'N-1', name: 'New', email: 'new@example.com' } })`)).invoiceNo, 'INV-0010');
});

test('legacyMigrate: a run stopped between the record and its archive entry is repaired on the next run', () => {
  const e = env();
  e.run('legacyMigrate()');
  // Simulate the cut: the archive loses M-002's entry although its record exists.
  e.run(`(function () { var a = LegacyMigration.archive_(); a.sheet.deleteRow(a.index['Members\\u0001m-002']._row); })()`);
  const again = e.plain('legacyMigrate()');
  assert.equal(again.tables[0].already, 3);
  const entry = e.plain(`LegacyMigration.archive_().index['Members\\u0001m-002']`);
  assert.equal(entry.status, 'migrated');
  assert.equal(entry.recordId, e.plain(`Db.all('Members').find(function (r) { return r.memberNo === 'M-002'; }).id`));
  assert.equal(e.run(`Db.all('Members').length`), 3, 'no duplicate record');
});

test('legacyMigrate: stops inside the time budget and continues on the next run', () => {
  const e = env();
  e.run('LEGACY_CONFIG.CHUNK = 2;');
  const first = e.plain(`LegacyMigration.run_(LegacyMigration.source_(), { write: true, budgetMs: -1 })`);
  assert.equal(first.done, false);
  assert.match(first.message, /run legacyMigrate\(\) again/);
  assert.ok(first.tables[0].notReached > 0);
  assert.deepEqual(first.tables[1], { table: 'Payments', sheet: 'Payments', notReached: 'all' });
  assert.match(e.run('LegacyMigration.summary_(' + JSON.stringify(first) + ')'), /Payments \(sheet "Payments"\): not reached yet\./);
  let report = first;
  for (let i = 0; i < 10 && !report.done; i++) report = e.plain(`LegacyMigration.run_(LegacyMigration.source_(), { write: true, budgetMs: -1 })`);
  assert.equal(report.done, true);
  assert.equal(e.run(`Db.all('Members').length`), 3);
  assert.equal(e.run(`Db.all('Payments').length`), 2);
});

test('legacyRollback: deletes the run\'s untouched records, children first; keeps changed and linked ones', () => {
  let user = 'owner@example.com';
  const e = env({ user: () => user });
  const { run, plain } = e;
  run('legacyMigrate()');
  // A rollback only undoes the run named in the plan.
  run(`LEGACY_PLAN.run = 'second-load';`);
  assert.equal(plain('legacyRollback()').deleted, 0, 'another run label: nothing deleted');
  run(`LEGACY_PLAN.run = 'first-load';`);
  const id = (no) => plain(`Db.all('Members').find(function (r) { return r.memberNo === '${no}'; }).id`);
  // Someone edits M-006 after the migration; someone adds a payment for M-002.
  const t0 = Date.now(); while (Date.now() === t0) { /* a later millisecond for updatedAt */ }
  const m6 = plain(`Db.get('Members', '${id('M-006')}')`);
  ok(run(`api('records.update', { table: 'Members', id: '${id('M-006')}', patch: { name: 'Joseph K' }, expectedUpdatedAt: ${JSON.stringify(m6.updatedAt)} })`));
  ok(run(`api('records.create', { table: 'Payments', record: { memberId: '${id('M-002')}', amount: 10 } })`));
  user = 'viewer@example.com';
  run(`Db.create('Users', { email: 'viewer@example.com', role: 'viewer' }); Auth.invalidate();`);
  assert.throws(() => run('legacyRollback()'), /does not have access/, 'admin only');
  assert.throws(() => run('legacyMigrate()'), /does not have access/);
  user = 'owner@example.com';
  const out = plain('legacyRollback()');
  assert.equal(out.deleted, 3, 'two migrated payments and M-001 (its payment went first)');
  assert.deepEqual(out.kept.map(k => [k.legacyId, k.why]).sort(), [['M-002', 'other records link to it'], ['M-006', 'changed after the migration']]);
  assert.deepEqual(plain(`Db.all('Members').map(function (r) { return r.memberNo; })`).sort(), ['M-002', 'M-006']);
  assert.equal(run(`Db.all('Payments').length`), 1, 'the payment someone added stays');
  assert.deepEqual(plain('legacyStatus()').tables.Members, { 'rolled back': 1, migrated: 2, rejected: 4 });
  // Migrating again brings back what was rolled back; the rest is already there.
  const again = plain('legacyMigrate()');
  assert.deepEqual(again.tables.map(t => [t.table, t.migrated, t.already]), [['Members', 1, 2], ['Payments', 2, 0]]);
  assert.equal(plain(`LegacyMigration.archive_().index['Members\\u0001m-001'].status`), 'migrated');
});

// ------------------------------------------------------------ safety checks
test('legacy plan and source: every problem is named before anything runs', () => {
  const bad = JSON.parse(JSON.stringify(PLAN));
  bad.run = 'no/slashes';
  bad.tables[0].columns[0].field = 'nope';
  bad.tables[0].columns[8].use = 'note';
  bad.tables[0].notesField = '';
  bad.tables[0].columns[4].dates = ['dd/QQ/yyyy'];
  bad.tables[0].columns.push({ source: 'Name', use: 'archive' });
  bad.tables[1].columns[0].lookup = { table: 'Payments', by: 'legacyId' };
  bad.tables[1].columns[1].onError = 'skip';
  const e = env({ plan: bad });
  const err = e.run(`(function () { try { legacyDryRun(); } catch (x) { return { code: x.code, problems: x.details.problems }; } })()`);
  const problems = JSON.parse(JSON.stringify(err)).problems.join('\n');
  assert.equal(err.code, 'CONFIG');
  for (const re of [/^run: a label/m, /field "nope" is not a field it can fill/, /"Remarks": a note column needs the table's notesField/, /unknown letter "Q"/,
    /column "Name": listed twice/, /lookup.table must be Members/, /a link to the same table can't be looked up/, /onError is reject or blank/,
    /onError blank keeps the old value in the notesField/]) assert.match(problems, re);

  const order = JSON.parse(JSON.stringify(PLAN));
  order.tables.reverse();
  assert.match(String(env({ plan: order }).run(`(function () { try { legacyDryRun(); } catch (x) { return x.message; } })()`)), /Members is migrated after Payments — put it first/);

  // The old sheet changed after profiling: a new column with data, a column gone.
  const changed = MEMBERS.map((r, i) => r.slice(0, 10).concat(i === 1 ? ['Extra'] : i === 2 ? ['data'] : ['']));
  changed[1][9] = 'Renamed';
  const msg = env({ members: changed }).run(`(function () { try { legacyDryRun(); } catch (x) { return x.message; } })()`);
  assert.match(msg, /does not match the plan; missing columns: Old code, Invoice; columns the plan does not list: Renamed, Extra/);

  const noSource = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  noSource.run(SCHEMA_CODE + '\nsetupDatabase(); var LEGACY_PLAN = ' + JSON.stringify(PLAN) + ';');
  assert.match(String(noSource.run(`(function () { try { legacyDryRun(); } catch (x) { return x.message; } })()`)), /Missing Script Property "LEGACY_SOURCE_ID"/);
  const noPlan = loadGs(BACKEND_FILES, { activeUser: () => 'owner@example.com' });
  noPlan.run('setupDatabase()');
  assert.match(String(noPlan.run(`(function () { try { legacyDryRun(); } catch (x) { return x.message; } })()`)), /LEGACY_PLAN is missing/);
});
