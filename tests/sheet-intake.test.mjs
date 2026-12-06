// tools/sheet-intake.mjs and tools/lib/{sheet-intake,xlsx-read}.mjs: reading CSV and .xlsx, profiling into
// a column dictionary, the production/dummy decision, checks, app maker answers, dummy rows, the local dry
// run and installing the migration into a generated project. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib/load-gs.mjs';
import { readXlsx } from '../tools/lib/xlsx-read.mjs';
import * as SI from '../tools/lib/sheet-intake.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-intake-'));
const cli = (args, opts = {}) => spawnSync(process.execPath, [path.join(ROOT, 'tools/sheet-intake.mjs'), ...args], Object.assign({ encoding: 'utf8', cwd: ROOT }, opts));

/** A ZIP archive (deflated entries) — enough of the format for readXlsx. */
function zip(files, { encrypted = [] } = {}) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content, 'utf8'), data = zlib.deflateRawSync(raw), nameBuf = Buffer.from(name);
    const flags = encrypted.includes(name) ? 1 : 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(flags, 6); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(flags, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(offset, 42);
    parts.push(local, nameBuf, data);
    central.push(c, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

const sheetXml = (rows) => '<worksheet><sheetData>' + rows.map((r, i) => `<row r="${i + 1}">${r}</row>`).join('') + '</sheetData></worksheet>';
const S = (ref, i) => `<c r="${ref}" t="s"><v>${i}</v></c>`;
const N = (ref, v, s) => `<c r="${ref}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;

/** A workbook: Members (title row, then a header) and Payments that links to members; a hidden third sheet. */
function workbook() {
  const strings = ['Member No', 'Name', 'Email ID', 'Joined', 'Fee', 'Paid?', 'Club list 2023', 'M-001', 'M-002', 'M-003', 'M-004', 'M-005',
    'asha@example.com', 'ravi@example.com', 'meena@example.com', 'joseph@example.com', 'nila@example.com', 'Amount', 'Date'];
  const sst = '<sst>' + strings.map((s, i) => i === 1 ? '<si><r><t>Na</t></r><r><t>me</t></r><rPh><t>ignored</t></rPh></si>' : `<si><t xml:space="preserve">${s.replace(/&/g, '&amp;')}</t></si>`).join('') + '</sst>';
  const names = ['Asha Rao', 'Ravi Kumar', 'Meena Iyer', 'Joseph D', 'Nila S'];
  const members = [S('A1', 6), S('A2', 0) + S('B2', 1) + S('C2', 2) + S('D2', 3) + S('E2', 4) + S('F2', 5)].concat([0, 1, 2, 3, 4].map(i =>
    S('A' + (i + 3), 7 + i) + `<c r="B${i + 3}" t="inlineStr"><is><t>${names[i]}</t></is></c>` + S('C' + (i + 3), 12 + i) + N('D' + (i + 3), 44260 + i * 31, 2) + N('E' + (i + 3), 1200.5 + i * 100) + `<c r="F${i + 3}" t="b"><v>${i % 2}</v></c>`));
  const payments = [S('A1', 0) + S('B1', 17) + S('C1', 18)].concat([0, 1, 2, 3, 4, 5].map(i =>
    S('A' + (i + 2), 7 + (i % 5)) + N('B' + (i + 2), 100 * (i + 1)) + N('C' + (i + 2), 44300.5 + i, 3)));
  return zip({
    '[Content_Types].xml': '<Types/>',
    'xl/workbook.xml': '<workbook xmlns:r="r"><workbookPr/><sheets><sheet name="Members" sheetId="1" r:id="rId1"/><sheet name="Payments" sheetId="2" r:id="rId2"/><sheet name="Old" sheetId="3" state="hidden" r:id="rId3"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="rId3" Target="worksheets/sheet3.xml"/></Relationships>',
    'xl/sharedStrings.xml': sst,
    'xl/styles.xml': '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy;@"/></numFmts><cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/><xf numFmtId="164"/><xf numFmtId="22"/><xf numFmtId="20"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': sheetXml(members),
    'xl/worksheets/sheet2.xml': sheetXml(payments),
    'xl/worksheets/sheet3.xml': sheetXml([`<c t="str"><f>A1</f><v>calc &amp; co</v></c><c t="e"><v>#N/A</v></c>` + N('D1', '0.1234567890123456789') + N('E1', 0.75, 4) + N('F1', 0.75, 1)])
  });
}

// ------------------------------------------------------------ reading
test('readXlsx: shared and inline strings, numbers, dates by number format, booleans, formulas, hidden sheets', () => {
  const sheets = readXlsx(workbook());
  assert.deepEqual(sheets.map(s => [s.name, s.hidden, s.rows.length]), [['Members', false, 7], ['Payments', false, 7], ['Old', true, 1]]);
  const [m, p, old] = sheets;
  assert.deepEqual(m.rows[0], ['Club list 2023', '', '', '', '', '']);
  assert.deepEqual(m.rows[1], ['Member No', 'Name', 'Email ID', 'Joined', 'Fee', 'Paid?'], 'runs joined, phonetic text left out');
  assert.deepEqual(m.rows[2], ['M-001', 'Asha Rao', 'asha@example.com', '2021-03-05', '1200.5', 'FALSE'], 'custom dd/mm/yyyy format = a date');
  assert.deepEqual(p.rows[1], ['M-001', '100', '2021-04-14 12:00'], 'builtin format 22 = date and time');
  assert.deepEqual(old.rows[0], ['calc & co', '#N/A', '', '0.123456789012346', '18:00', '1899-12-30 18:00'], 'cached formula value, error code, 15 digits, a time format, a date format; cells without r follow on');
  assert.throws(() => readXlsx(Buffer.from('not a zip at all')), /Not an \.xlsx file/);
  assert.throws(() => readXlsx(zip({ 'xl/workbook.xml': '<workbook/>' }, { encrypted: ['xl/workbook.xml'] })), /password-protected/);
});

test('readSource and parseDelimited: CSV with BOM, quotes and line breaks, semicolons, TSV; other formats refused', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'a.csv'), '﻿Name,Note\r\n"Rao, Asha","said ""hi""\nthen left"\r\n,\r\n');
  assert.deepEqual(SI.readSource(path.join(dir, 'a.csv')), [{ sheet: 'a', hidden: false, rows: [['Name', 'Note'], ['Rao, Asha', 'said "hi"\nthen left']] }]);
  assert.deepEqual(SI.parseDelimited('a;b;"c;d"\n1;2;3'), [['a', 'b', 'c;d'], ['1', '2', '3']]);
  assert.deepEqual(SI.parseDelimited('a\tb,c\n1\t2'), [['a', 'b,c'], ['1', '2']]);
  fs.writeFileSync(path.join(dir, 'b.xls'), 'x');
  assert.throws(() => SI.readSource(path.join(dir, 'b.xls')), /save as \.xlsx or CSV/);
  fs.writeFileSync(path.join(dir, 'c.pdf'), 'x');
  assert.throws(() => SI.readSource(path.join(dir, 'c.pdf')), /Read \.xlsx, \.csv/);
});

// ------------------------------------------------------------ profiling
const REAL_LOOKING = `Member list (old),,,,,,,,,,
Member No,Name,Email ID,Mobile,Joined,Status,Fee,Paid?,Remarks,PIN code,ID
M-001,asha rao,asha.rao@gmail.com,98450 11223,05/03/2021,A,"₹ 1,200.50",Yes,Prefers mornings,560001,1
M-002,Ravi Kumar,ravi.k@yahoo.co.in,+91 91234 56781,31/02/2021,L,800,no,,560002,2
M-003,Meena Iyer,meena@outlook.com,9123456781,13/04/2021,A,950,yes,,040001,3
M-004,Joseph D,joseph@company.in,9988776651,01/12/2020,A,1100,no,,560004,4
M-005,Nila S,nila@gmail.com,9876501231,15/06/2022,L,700,yes,Moved to Pune,560005,5
M-006,Arjun P,arjun@gmail.com,9811122231,20/07/2022,A,1300,yes,,560006,6
M-007,Fatima K,fatima@gmail.com,9822233341,02/02/2023,A,1250,no,,560007,7
`;

test('profile: header row, majority types with outliers, the old key, personal data masked, real-data signals', () => {
  const dir = tmp();
  const file = path.join(dir, 'members.csv');
  fs.writeFileSync(file, REAL_LOOKING);
  const d = SI.profile(file, { date: '2026-10-26' });
  assert.equal(d.format, SI.FORMAT);
  assert.deepEqual(d.data, Object.assign({}, d.data, { treatAs: 'undecided', decidedBy: '', suggestion: 'production' }));
  assert.match(d.data.signals.join('\n'), /Email ID: 7 of 7 values look real \(domains such as gmail\.com, yahoo\.co\.in, outlook\.com\)/);
  const [t] = d.tables;
  assert.deepEqual([t.name, t.sheet, t.headerRow, t.rows, t.keyColumn], ['Members2', 'members', 2, 7, 'Member No']);
  assert.match(t.notes.join(' '), /The kit has a Members table already: named it Members2/);
  assert.match(t.notes.join(' '), /"ID" became oldId/);
  const col = (s) => t.columns.find(c => c.source === s);
  const summary = t.columns.map(c => [c.source, c.field.name, c.field.type, !!c.field.required, !!c.field.unique, c.pii]);
  assert.deepEqual(summary, [
    ['Member No', 'memberNo', 'string', true, true, 'none'], ['Name', 'name', 'string', true, false, 'personal'],
    ['Email ID', 'emailId', 'email', true, true, 'contact'], ['Mobile', 'mobile', 'phone', true, true, 'contact'],
    ['Joined', 'joined', 'date', false, false, 'none'], ['Status', 'status', 'enum', true, false, 'none'],
    ['Fee', 'fee', 'money', true, false, 'none'], ['Paid?', 'paid', 'boolean', false, false, 'none'],
    ['Remarks', 'remarks', 'string', false, false, 'none'], ['PIN code', 'pinCode', 'string', true, false, 'personal'],
    ['ID', 'oldId', 'integer', true, false, 'none']]);
  assert.deepEqual(col('Joined').migrate, { onError: 'blank', dates: ['dd/MM/yyyy'] }, 'a stray value: not required, kept with a note');
  assert.deepEqual(col('Joined').profile.outliers, { count: 1, rows: [4] });
  assert.deepEqual(col('Joined').profile.range, ['2020-12-01', '2023-02-02']);
  assert.deepEqual(col('Status').field.values, ['A', 'L']);
  assert.deepEqual(col('Fee').profile.range, [700, 1300]);
  assert.equal(col('Member No').profile.shape, 'M-999');
  // Nothing personal in the dictionary as it is written: names, emails, phones and free text masked.
  const json = JSON.stringify(d);
  for (const v of ['asha.rao', 'Ravi Kumar', '98450', '91234', 'Prefers mornings', 'Moved to Pune', '560001']) assert.ok(!json.includes(v), 'not in the dictionary: ' + v);
  assert.deepEqual(col('Email ID').profile.examples, ['a***@gmail.com', 'r***@yahoo.co.in', 'm***@outlook.com']);
  assert.deepEqual(col('Member No').profile.examples, ['M-001', 'M-002', 'M-003'], 'the old key is a code');
  assert.deepEqual(col('Status').profile.examples, ['A', 'L']);

  // Placeholder-looking rows suggest dummy data (the owner still decides).
  fs.writeFileSync(path.join(dir, 'sample.csv'), 'Name,Email,Phone\nTest User 1,test1@example.com,+91 00000 10001\nDemo Person,demo@example.com,+91 00000 10002\n');
  const s = SI.profile(path.join(dir, 'sample.csv'));
  assert.equal(s.data.suggestion, 'dummy');
  assert.match(s.data.signals.join('\n'), /Email: 2 of 2 values look like placeholders/);

  // Dates and numbers are shown as they are, except in personal columns (a birth date, a salary).
  fs.writeFileSync(path.join(dir, 'staff.csv'), 'Staff code,Date of birth,Salary,Joined\nS-1,14/02/1990,52000,01/04/2020\nS-2,03/09/1985,61000,15/06/2021\n');
  const staff = SI.profile(path.join(dir, 'staff.csv')).tables[0].columns.map(c => [c.source, c.pii, c.profile.examples]);
  assert.deepEqual(staff, [['Staff code', 'none', ['S-1', 'S-2']], ['Date of birth', 'personal', ['1***', '0***']], ['Salary', 'financial', ['***00', '***00']], ['Joined', 'none', ['01/04/2020', '15/06/2021']]]);
});

test('profile of a workbook: one table per sheet, links found from old keys, linked tables first', () => {
  const dir = tmp();
  const file = path.join(dir, 'club.xlsx');
  fs.writeFileSync(file, workbook());
  const d = SI.profile(file, { sheets: ['Payments', 'Members'] });
  assert.deepEqual(d.tables.map(t => [t.name, t.sheet, t.headerRow, t.rows, t.keyColumn]), [['Members2', 'Members', 2, 5, 'Member No'], ['Payments2', 'Payments', 1, 6, '']]);
  assert.deepEqual(d.source.sheets.map(s => [s.name, s.used, !!s.hidden]), [['Members', true, false], ['Payments', true, false], ['Old', false, true]]);
  const link = d.tables[1].columns[0];
  assert.deepEqual([link.field.type, link.field.ref, link.migrate.lookup], ['ref', 'Members2', { table: 'Members2', by: 'legacyId' }]);
  assert.deepEqual(d.tables[0].columns.find(c => c.source === 'Joined').migrate.dates, ['yyyy-MM-dd'], 'date cells read as yyyy-MM-dd');
  assert.equal(d.tables[1].columns[2].field.type, 'datetime');
  assert.throws(() => SI.profile(file, { sheets: ['Nope'] }), /No sheet "Nope" in club\.xlsx\. Sheets: Members, Payments, Old\./);
  assert.equal(SI.profile(file, { sheets: ['Payments'], headerRows: { Payments: 2 } }).tables[0].headerRow, 2, 'header row given by hand');
});

// ------------------------------------------------------------ decide, check, answers
function profiled() {
  const dir = tmp();
  const file = path.join(dir, 'club.xlsx');
  fs.writeFileSync(file, workbook());
  const d = SI.profile(file, { sheets: ['Members', 'Payments'], date: '2026-10-26' });
  d.tables[0].name = 'ClubMembers';
  d.tables[1].name = 'ClubPayments';
  d.tables[1].columns[0].field.ref = 'ClubMembers';
  d.tables[1].columns[0].migrate.lookup.table = 'ClubMembers';
  return { dir, file, d };
}

test('decide and check: the owner decides; the app maker\'s rules and the migration plan\'s rules are both checked', () => {
  const { d } = profiled();
  assert.deepEqual(SI.checkDictionary(d).errors, []);
  assert.match(SI.checkDictionary(d).warnings.join('\n'), /Not decided yet/);
  assert.throws(() => SI.decide(d, 'maybe', 'Owner'), /production or dummy/);
  assert.throws(() => SI.decide(d, 'production', ' '), /--by/);
  const p = SI.decide(d, 'production', 'Owner (test)', '2026-10-26');
  assert.deepEqual([p.data.treatAs, p.data.decidedBy, p.data.decidedAt], ['production', 'Owner (test)', '2026-10-26']);
  assert.deepEqual(SI.checkDictionary(p), { errors: [], warnings: [] });

  const broken = JSON.parse(JSON.stringify(p));
  const [m, pay] = broken.tables;
  m.columns[1].use = 'maybe';
  m.columns.push(Object.assign({}, m.columns[2]));
  m.columns[3].migrate.dates = ['dd/QQ/yyyy'];
  m.columns[4].migrate.steps = ['shout'];
  pay.columns[0].migrate.lookup = { table: 'ClubPayments', by: 'legacyId' };
  pay.columns[1].migrate.onError = 'skip';
  broken.data.decidedBy = '';
  const errors = SI.checkDictionary(broken).errors.join('\n');
  for (const re of [/use is field, note or archive/, /column "Email ID": listed twice/, /unknown letter "Q"/, /unknown step "shout"/,
    /lookup.table must be ClubMembers/, /onError is reject or blank/, /data.decidedBy/]) assert.match(errors, re);

  const badField = SI.decide(p, 'dummy', 'Owner');
  badField.tables[0].columns[0].field.name = 'Member No';
  assert.match(SI.checkDictionary(badField).errors.join('\n'), /a name like fullName or dueDate/, 'the app maker\'s message (dummy data: no migration plan)');
  const keyNote = JSON.parse(JSON.stringify(p));
  keyNote.tables[0].columns[0].use = 'note';
  assert.match(SI.checkDictionary(keyNote).errors.join('\n'), /Migration plan: Table ClubMembers, column "Member No": the key column can't be only a note\./, 'LegacyMigration.gs checks the plan');
  const badPlan = JSON.parse(JSON.stringify(p));
  badPlan.tables.reverse();
  assert.match(SI.checkDictionary(badPlan).errors.join('\n'), /ClubMembers must come before ClubPayments/);
  const badMap = JSON.parse(JSON.stringify(p));
  badMap.tables[0].columns[2] = Object.assign(badMap.tables[0].columns[2], { field: { name: 'emailId', type: 'enum', values: ['x'] }, migrate: { map: { a: 'y' }, onError: 'reject' } });
  assert.match(SI.checkDictionary(badMap).errors.join('\n'), /map gives values that are not choices: y/);
  const leaked = JSON.parse(JSON.stringify(p));
  leaked.tables[0].columns[1].profile.examples = ['Asha Rao'];
  assert.match(SI.checkDictionary(leaked).warnings.join('\n'), /column "Name": examples that may be personal data are not masked/);
  assert.deepEqual(SI.maskExamples(leaked).tables[0].columns[1].profile.examples, ['A*** R***']);
});

test('the example in skills/gas-sheet-to-app/column-dictionary.md passes check and makes a valid plan', () => {
  const md = fs.readFileSync(path.join(ROOT, 'skills/gas-sheet-to-app/column-dictionary.md'), 'utf8');
  const blocks = [...md.matchAll(/```json\n([\s\S]*?)```/g)].map(m => m[1]);
  assert.equal(blocks.length, 1);
  const example = JSON.parse(blocks[0]);
  assert.deepEqual(SI.checkDictionary(example), { errors: [], warnings: [] });
  const plan = SI.legacyPlan(example, { run: 'doc' });
  assert.deepEqual(plan.tables[0].columns.map(c => c.use), ['field', 'field', 'field', 'note', 'archive']);
  assert.equal(plan.tables[0].notesField, 'oldNotes');
});

test('answers: production adds the old-key and notes fields and no sample rows; dummy gets sample rows; create-app reads them', async () => {
  const { d } = profiled();
  assert.throws(() => SI.answers(d), /Decide first/);
  const prod = SI.answers(SI.decide(d, 'production', 'Owner', '2026-10-26'), { app: 'Club Desk' });
  assert.equal(prod.format, 'gas-app-maker/1');
  assert.deepEqual([prod.name, prod.home, prod.pages], ['Club Desk', 'ClubMembers', ['ClubMembers', 'ClubPayments', 'Notifications', 'Users', 'Settings', 'Logs']]);
  const fields = (t) => t.fields.map(f => f.name);
  assert.deepEqual(fields(prod.tables[0]).slice(-2), ['oldNotes', 'legacyId']);
  assert.deepEqual(prod.tables[0].fields.at(-1), { name: 'legacyId', type: 'string', readOnly: true, unique: true, max: 200, label: 'Old record', help: 'Key of the row this record came from in the old sheet.' });
  assert.ok(prod.tables.every(t => !t.samples));
  assert.match(prod.data, /production data \(decided by Owner, 2026-10-26\).*Never copy them into the repository/);
  const dummy = SI.answers(SI.decide(d, 'dummy', 'Owner', '2026-10-26'));
  assert.ok(dummy.tables.every(t => t.samples === 10 && !fields(t).includes('legacyId')));
  assert.match(dummy.data, /dummy data .* are not kept: the app starts empty; run addSampleRows/);
  // The app maker's own reader and planner accept them.
  const { planApp } = await import('../tools/lib/create-app.mjs');
  const { briefKit } = await import('../tools/lib/brief.mjs');
  const read = JSON.parse(JSON.stringify(briefKit().KB.readAnswers(JSON.stringify(prod))));
  const plan = planApp(read);
  assert.deepEqual(plan.options.tables.map(t => t.name), ['ClubMembers', 'ClubPayments']);
  assert.ok(plan.options.tables[1].fields.some(f => f.type === 'ref' && f.ref === 'ClubMembers'));
});

// ------------------------------------------------------------ dummy rows and the dry run
test('fakeTables: same sheets, header rows and columns; no values from the source; they migrate cleanly', () => {
  const { file, d } = profiled();
  const p = SI.decide(d, 'production', 'Owner', '2026-10-26');
  const fake = SI.fakeTables(p, { rows: 8, seed: 3 });
  const src = SI.readSource(file);
  assert.deepEqual(fake.map(s => [s.sheet, s.rows.length]), [['Members', 2 + 8], ['Payments', 1 + 8]]);
  assert.deepEqual(fake[0].rows[1], src[0].rows[1], 'the same header row, in the same row');
  const flat = JSON.stringify(fake);
  for (const v of ['Asha Rao', 'asha@example.com', 'Ravi Kumar']) assert.ok(!flat.includes(v), 'not copied from the source: ' + v);
  assert.ok(fake[0].rows.slice(2).every(r => /@example\.com$/.test(r[2])));
  assert.deepEqual(fake[1].rows.slice(1).map(r => r[0]).filter(v => !/^M-\d{3}$/.test(v)), [], 'links use the dummy old keys');
  assert.deepEqual(JSON.stringify(SI.fakeTables(p, { rows: 8, seed: 3 })), flat, 'same seed, same rows');
  const { report, text } = SI.dryRun(p, fake);
  assert.deepEqual(report.tables.map(t => [t.table, t.migrated, t.rejected]), [['ClubMembers', 8, 0], ['ClubPayments', 8, 0]]);
  assert.match(text, /ClubMembers \(sheet "Members"\): 8 rows — would migrate 8/);
  assert.match(SI.toCsv([['a', 'b,c', 'say "x"']]), /^﻿a,"b,c","say ""x"""\r\n$/);
});

test('dryRun on the source: problems by row and column, personal values masked for production data', () => {
  const { file, d } = profiled();
  const src = SI.readSource(file);
  src[0].rows[3][2] = 'not-an-email';
  src[0].rows[4][3] = '31/02/2021';
  src[0].rows[6][5] = 'maybe';
  const p = SI.decide(d, 'production', 'Owner', '2026-10-26');
  const { report } = SI.dryRun(p, src.slice(0, 2));
  const members = report.tables[0];
  assert.deepEqual(members.issues.map(x => [x.row, x.column, x.value, x.action]), [[4, 'Email ID', 'n***', 'rejected'], [5, 'Joined', '31/02/2021', 'rejected'],
    [7, 'Paid?', 'maybe', 'left empty']], 'Joined is required (every value was a date); Paid? is optional, so the row stays and the old value goes into the notes');
  assert.deepEqual([members.migrated, members.rejected], [3, 2]);
  assert.deepEqual(report.tables[1].issues.map(x => [x.row, x.problem]), [[3, 'No ClubMembers record with legacyId "M-002".'], [4, 'No ClubMembers record with legacyId "M-003".']], 'payments of the rejected members');
  const dummy = SI.dryRun(SI.decide(d, 'dummy', 'Owner', '2026-10-26'), src.slice(0, 2));
  assert.equal(dummy.report.tables[0].issues[0].value, 'not-an-email', 'dummy data is shown as it is');
});

// ------------------------------------------------------------ install into a generated project
test('install: migration files and a rehearsal test on dummy rows in a create-app project; its tests pass', () => {
  const { dir, d } = profiled();
  const p = SI.decide(d, 'production', 'Owner', '2026-10-26');
  const dictFile = path.join(dir, 'club.dictionary.json');
  fs.writeFileSync(dictFile, JSON.stringify(p, null, 2));
  const answersFile = path.join(dir, 'answers.json');
  assert.equal(cli(['answers', dictFile, '--app', 'Club Desk', '--out', answersFile]).status, 0);
  const project = path.join(dir, 'club-desk');
  const made = spawnSync(process.execPath, [path.join(ROOT, 'tools/create-app.mjs'), '--answers', answersFile, '--out', project], { encoding: 'utf8', cwd: ROOT });
  assert.equal(made.status, 0, made.stderr);

  assert.throws(() => SI.install(SI.decide(d, 'dummy', 'Owner'), project), /nothing to migrate/);
  const changed = JSON.parse(JSON.stringify(p));
  changed.tables[0].columns.find(c => c.source === 'Fee').field.type = 'number';
  assert.throws(() => SI.install(changed, project), /ClubMembers\.fee is money in the project, number in the dictionary/);
  assert.throws(() => SI.install(p, ROOT), /not the kit folder/);

  const r = cli(['install', dictFile, '--project', project, '--run', 'first-load']);
  assert.equal(r.status, 0, r.stderr);
  for (const f of ['src/LegacyMigration.gs', 'src/LegacyPlan.gs', 'migration/club.dictionary.json', 'MIGRATION.md', 'tests/legacy-migration.test.mjs']) assert.ok(fs.existsSync(path.join(project, f)), f);
  assert.equal(fs.readFileSync(path.join(project, 'src/LegacyMigration.gs'), 'utf8'), fs.readFileSync(path.join(ROOT, 'templates/data/LegacyMigration.gs'), 'utf8'));
  assert.match(fs.readFileSync(path.join(project, 'src/LegacyPlan.gs'), 'utf8'), /const LEGACY_PLAN = \{\n {2}"run": "first-load"/);
  const md = fs.readFileSync(path.join(project, 'MIGRATION.md'), 'utf8');
  assert.match(md, /\| Joined \| `joined` \(date, required\) \|  \| none \| dates: yyyy-MM-dd; can't convert → row rejected \|/);
  assert.match(md, /\| Paid\? \| `paid` \(boolean\) \|  \| none \| can't convert → left empty, old value in the notes \|/);
  assert.match(md, /ClubPayments ← sheet "Payments".*\n\nOld key: none — the sheet row number/);
  const testFile = fs.readFileSync(path.join(project, 'tests/legacy-migration.test.mjs'), 'utf8');
  for (const v of ['Asha Rao', 'asha@example.com', 'Ravi Kumar']) assert.ok(!testFile.includes(v), 'no source values in the project test: ' + v);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT; // otherwise the nested runner reports to this one instead of printing
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs', 'tests/legacy-migration.test.mjs'], { encoding: 'utf8', cwd: project, env });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /✔ legacy migration: dry run, migrate, a second run adds nothing, rollback removes it all/);
});

// ------------------------------------------------------------ the command line
test('sheet-intake CLI: profile next to the file, warns about a file inside a git repository, never writes into the kit', () => {
  const dir = tmp();
  const file = path.join(dir, 'members.csv');
  fs.writeFileSync(file, REAL_LOOKING);
  const r = cli(['profile', file]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(dir, 'members.dictionary.json')));
  assert.match(r.stdout, /members → Members2 \(7 rows, 11 columns, header row 2, old key "Member No"\)/);
  assert.match(r.stdout, /the owner decides — never assume/);
  assert.match(cli(['profile', file, '--out', path.join(ROOT, 'x.dictionary.json')]).stderr, /Write outside the kit folder/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'x.dictionary.json')));
  assert.match(cli(['check', path.join(dir, 'members.dictionary.json')]).stdout, /warning: Not decided yet[\s\S]*OK \(1 warning\(s\)\)\./);
  assert.match(cli(['answers', path.join(dir, 'members.dictionary.json')]).stderr, /Decide first/);
  assert.match(cli(['nope', path.join(dir, 'members.dictionary.json')]).stderr, /Unknown command "nope"/);
  assert.match(cli(['--help']).stdout, /profile <file>/);

  if (spawnSync('git', ['--version']).status !== 0) return; // no git on this machine: the warning can't be checked
  spawnSync('git', ['init', '-q'], { cwd: dir });
  assert.match(cli(['profile', file]).stdout, /WARNING: members\.csv is inside the git repository .* and not ignored/);
  fs.writeFileSync(path.join(dir, '.gitignore'), '*.csv\n');
  assert.doesNotMatch(cli(['profile', file]).stdout, /WARNING/);
});
