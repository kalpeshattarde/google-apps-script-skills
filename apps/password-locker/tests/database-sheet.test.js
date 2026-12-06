/**
 * Database.gs on its spreadsheet code path (the one that runs live), on the shared Google fakes
 * (tests/lib/gas-fakes.js, which apply Google Sheets' value rules). The route suites use the Node
 * memory store instead.
 */
const { test } = require('node:test');
const assert = require('assert');
const nodeCrypto = require('crypto');
const { createGasFakes } = require('./lib/gas-fakes');
const { loadServer, pngOfSize } = require('./lib/fixture');

const fake = createGasFakes({ crypto: nodeCrypto });
['SpreadsheetApp', 'PropertiesService', 'LockService'].forEach((name) => { global[name] = fake.globals[name]; });
loadServer();

const OWNER = { userId: 'USER-OWNER', email: 'owner@acme.example', role: 'SUPER_ADMIN' };
const rows = (name) => fake.state.spreadsheet.sheets.find((s) => s.name === name).rows.map((r) => r.map(fake.readCell));
const writtenRow = (first) => fake.stats.written.filter((r) => String(r[0]).replace(/^'/, '') === first).pop();

test('initDatabase creates every table with its header row and removes the empty Sheet1', () => {
  const res = Database.initDatabase();
  assert.strictEqual(res.spreadsheetId, 'LOCAL-SPREADSHEET');
  Object.keys(Database.SCHEMAS).forEach((t) => assert.deepStrictEqual(rows(t)[0], Database.SCHEMAS[t], t));
  assert.strictEqual(Object.keys(Database.SCHEMAS).length, 11);
  assert(!fake.state.spreadsheet.sheets.some((s) => s.name === 'Sheet1'));
});

test('every value is written with a leading apostrophe and reads back exactly as text', () => {
  Database.insert('_Departments', {
    deptId: 'DEPT-X', name: '=HYPERLINK("https://evil.example","Click")', code: '007', description: '+1 555 0100',
    isActive: 'true', sortOrder: 3
  });
  const sent = writtenRow('DEPT-X');
  assert.strictEqual(sent[1], '\'=HYPERLINK("https://evil.example","Click")');
  assert.strictEqual(sent[2], "'007");
  const stored = rows('_Departments').find((r) => r[0] === 'DEPT-X');
  assert.strictEqual(stored[2], '007', 'Stored as text, not the number 7');
  assert.strictEqual(stored[5], 'true', 'Stored as text, not a checkbox boolean');
  const row = Database.getById('_Departments', 'deptId', 'DEPT-X');
  assert.strictEqual(row.name, '=HYPERLINK("https://evil.example","Click")');
  assert.strictEqual(row.code, '007');
  assert.strictEqual(row.description, '+1 555 0100');
  assert.strictEqual(row.sortOrder, '3');
});

test('updateMany reads the sheet once and writes only the rows it changes', () => {
  SettingsService.initSettings();
  const reads = fake.stats.reads;
  const writes = fake.stats.rowWrites;
  const n = Database.updateMany('_Config', 'key', {
    ORGANIZATION_NAME: { value: 'Acme Consulting' },
    BRAND_COLOR: { value: '#b91c1c', notAColumn: 'ignored' },
    NOT_A_KEY: { value: 'ignored' }
  });
  assert.strictEqual(n, 2);
  assert.strictEqual(fake.stats.reads - reads, 1);
  assert.strictEqual(fake.stats.rowWrites - writes, 2);
  assert.strictEqual(Database.getById('_Config', 'key', 'ORGANIZATION_NAME').value, 'Acme Consulting');
  assert.strictEqual(Database.getById('_Config', 'key', 'BRAND_COLOR').value, '#b91c1c');
  assert.strictEqual(Database.getById('_Config', 'key', 'APP_NAME').value, 'Password Locker', 'Other rows are untouched');
  assert.strictEqual(Database.updateMany('_Config', 'key', {}), 0);
});

test('saving the company profile writes each changed setting once, in one pass', () => {
  const writes = fake.stats.rowWrites;
  const b = SettingsService.updateBranding(OWNER, {
    organizationName: 'Acme Consulting',
    legalName: 'Acme Consulting Pvt. Ltd.',
    supportPhone: '09876543210',
    website: 'acme.example'
  });
  assert.strictEqual(b.legalName, 'Acme Consulting Pvt. Ltd.');
  assert.strictEqual(b.supportPhone, '09876543210', 'The leading zero survives');
  assert.strictEqual(b.website, 'https://acme.example');
  // 3 changed settings (the company name is unchanged) + 1 audit row
  assert.strictEqual(fake.stats.rowWrites - writes, 4);
});

test('update writes one whole row and keeps the others intact', () => {
  Database.insertBatch('_Departments', [
    { deptId: 'DEPT-A', name: 'Alpha', code: 'A', isActive: 'true' },
    { deptId: 'DEPT-B', name: 'Beta', code: 'B', isActive: 'true' }
  ]);
  const updated = Database.update('_Departments', 'deptId', 'DEPT-A', { name: 'Alpha Renamed', unknownField: 'x' });
  assert.strictEqual(updated.name, 'Alpha Renamed');
  assert(!('unknownField' in updated));
  assert.strictEqual(Database.getById('_Departments', 'deptId', 'DEPT-B').name, 'Beta');
});

test('removeWhere deletes only matching rows', () => {
  Database.insertBatch('_Departments', ['C', 'D', 'E', 'F'].map((c) => ({ deptId: 'DEPT-' + c, name: c, code: c, isActive: 'true' })));
  const removed = Database.removeWhere('_Departments', (d) => ['DEPT-C', 'DEPT-D', 'DEPT-F'].indexOf(d.deptId) !== -1);
  assert.strictEqual(removed, 3);
  const ids = Database.query('_Departments').map((d) => d.deptId);
  assert(ids.includes('DEPT-E') && ids.includes('DEPT-A') && !ids.includes('DEPT-C') && !ids.includes('DEPT-F'));
});

test('removing every data row works (Sheets refuses to delete all non-frozen rows, so one is added first)', () => {
  const sessions = fake.state.spreadsheet.sheets.find((s) => s.name === '_Sessions');
  sessions.maxRows = 3;
  Database.insertBatch('_Sessions', [{ tokenHash: 'a', userId: 'U1' }, { tokenHash: 'b', userId: 'U1' }]);
  assert.strictEqual(Database.removeWhere('_Sessions', () => true), 2);
  assert.strictEqual(Database.query('_Sessions').length, 0);
});

test('a 32 KB logo fits in one sheet cell and round-trips', () => {
  const b = SettingsService.uploadLogo(OWNER, { mimeType: 'image/png', base64: pngOfSize(32 * 1024) });
  const raw = rows('_Assets')[1];
  assert.strictEqual(raw[0], 'logo');
  assert(raw[2].length < 50000, 'Google Sheets allows 50,000 characters per cell; got ' + raw[2].length);
  assert.strictEqual(b.logo, raw[2]);
  SettingsService.removeLogo(OWNER);
  assert.strictEqual(rows('_Assets').length, 1, 'Only the header row is left');
});

test('encryption keys are created once in Script Properties, never in the sheet', () => {
  const env = CryptoService.encryptSecret('secret', 'CRED-1');
  assert.strictEqual(CryptoService.decryptSecret(env, 'CRED-1'), 'secret');
  const props = fake.state.props.script;
  assert(/^[0-9a-f]{64}$/.test(props.PASSLOCKER_MASTER_ENCRYPTION_KEY_V1));
  const firstKey = props.PASSLOCKER_MASTER_ENCRYPTION_KEY_V1;
  CryptoService.encryptSecret('again', 'CRED-2');
  assert.strictEqual(props.PASSLOCKER_MASTER_ENCRYPTION_KEY_V1, firstKey);
  assert(!JSON.stringify(fake.state.spreadsheet).includes(firstKey), 'The master key never reaches a sheet');
});
