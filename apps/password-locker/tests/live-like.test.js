/**
 * The whole server on live-like fakes (tests/lib/gas-fakes.js): every call is a fresh execution, data
 * goes through Google Sheets' value rules, the sheet menu only works as a menu, and setup, Google
 * sign-in, backups to Drive and email, triggers and the standalone deployment path all run.
 */
const { test } = require('node:test');
const assert = require('assert');
const { createLiveEnv } = require('./lib/live-env');
const { sheetValue } = require('./lib/gas-fakes');
const { TINY_PNG_BASE64 } = require('./lib/fixture');

const OWNER = 'olivia.owner@acme.example';
const answers = [];
const alerts = [];
const dialogs = [];
const env = createLiveEnv({
  owner: OWNER,
  ui: {
    prompt: () => (answers.length ? answers.shift() : null),
    alert: (title, message) => { alerts.push({ title, message }); return true; },
    dialog: (html, title) => dialogs.push({ html, title })
  }
});
const sheet = (name) => env.state.spreadsheet.sheets.find((s) => s.name === name);
const cellText = (name, row, col) => String(env.fakes.readCell((sheet(name).rows[row - 1] || [])[col - 1]));
const ok = (res) => { assert.strictEqual(res.success, true, res.error + ': ' + res.message); return res.data; };
const menu = (fn) => env.exec(fn, [], { ui: true, activeUser: OWNER });

let ownerToken = null;

test('the fakes coerce text the way Google Sheets does', () => {
  assert.strictEqual(sheetValue('000123'), 123);
  assert.strictEqual(sheetValue('+919876543210'), 919876543210);
  assert.strictEqual(sheetValue('TRUE'), true);
  assert.strictEqual(sheetValue("'000123"), '000123');
  assert.strictEqual(sheetValue('=1+1').f, '=1+1');
});

test('setup on a fresh spreadsheet: tables, departments, Launchpad, and the owner as first super admin', () => {
  const s = env.exec('autoSetup');
  assert.strictEqual(s.firstAdmin.enrolled, true);
  assert.strictEqual(s.firstAdmin.email, OWNER);
  assert.strictEqual(s.sheetMenu, 'BOUND_SCRIPT');
  assert.strictEqual(s.launchpad, 'READY');
  const names = env.state.spreadsheet.sheets.map((x) => x.name);
  assert.strictEqual(names[0], '📌 Launchpad');
  assert(!names.includes('Sheet1'), 'The empty default sheet is removed');
  assert.strictEqual(names.length, 12);
  assert.strictEqual(cellText('📌 Launchpad', 2, 2), 'Password Locker');
  assert(/Not set/.test(cellText('📌 Launchpad', 18, 3)));
  assert(env.state.props.script.PASSLOCKER_DATABASE_SPREADSHEET_ID, 'The database spreadsheet is remembered');

  const again = env.exec('autoSetup');
  assert.strictEqual(again.firstAdmin.enrolled, false);
  assert.strictEqual(sheet('_Users').rows.length, 2, 'Header + the owner, no duplicates');
});

test('doGet serves the branded page with Styles and App included', () => {
  const page = env.exec('doGet', [{ parameter: {} }], { raw: true });
  const html = page.getContent();
  assert.strictEqual(page.getTitle(), 'Password Locker');
  assert(!html.includes('<?'), 'Every scriptlet is rendered');
  assert(html.includes('PEARL EXECUTIVE LIGHT') && html.includes('Password Locker client application'));
  const json = /var BRAND = (\{.*?\});<\/script>/.exec(html);
  assert(json, 'The branding JSON is printed into the page');
  assert.strictEqual(JSON.parse(json[1]).appName, 'Password Locker');
});

test('Continue with Google: owner, someone not on the roster, and no shared email', () => {
  ownerToken = ok(env.api('auth.googleSession', {}, null, OWNER)).token;
  assert.strictEqual(env.api('auth.googleSession', {}, null, 'stranger@acme.example').error, 'NOT_ENROLLED');
  assert.strictEqual(env.api('auth.googleSession', {}, null, '').error, 'NO_GOOGLE_IDENTITY');
  const boot = ok(env.api('app.bootstrap', {}, ownerToken));
  assert.strictEqual(boot.me.role, 'SUPER_ADMIN');
  assert.strictEqual(boot.branding.isConfigured, false);
});

test('text that Sheets would turn into numbers or booleans is stored exactly', () => {
  const cred = ok(env.api('vault.create', {
    title: '0042', username: '000123', password: 'Exact#Text2026', url: 'bank.example.com',
    notes: '+919876543210', tags: 'TRUE', departmentId: 'DEPT-FIN', sensitivityTier: 'CONFIDENTIAL'
  }, ownerToken));
  const back = ok(env.api('vault.get', { credId: cred.credId }, ownerToken));
  assert.strictEqual(back.title, '0042');
  assert.strictEqual(back.username, '000123');
  assert.strictEqual(back.notes, '+919876543210');
  assert.strictEqual(back.tags, 'TRUE');
  assert.strictEqual(ok(env.api('vault.viewSecret', { credId: cred.credId }, ownerToken)).secret, 'Exact#Text2026');

  const b = ok(env.api('branding.update', { organizationName: 'Acme Consulting', supportPhone: '09876543210', taxId: '0012345' }, ownerToken));
  assert.strictEqual(b.supportPhone, '09876543210');
  assert.strictEqual(b.taxId, '0012345');
  assert.strictEqual(ok(env.api('branding.get', {}, ownerToken)).supportPhone, '09876543210');
});

test('a password typed straight into _Users works once and is then hashed', () => {
  const users = sheet('_Users');
  const col = users.rows[0].indexOf('passwordHash') + 1;
  env.fakes.typeIntoCell('_Users', 2, col, 'Typed#InSheet2026');
  ok(env.api('auth.login', { email: OWNER, password: 'Typed#InSheet2026' }));
  assert(/^pbkdf2:sha256:/.test(cellText('_Users', 2, col)));
  ok(env.api('auth.login', { email: OWNER, password: 'Typed#InSheet2026' }));
});

test('each call is a fresh execution: an edit made in the sheet shows on the next request', () => {
  const config = sheet('_Config');
  const r = config.rows.findIndex((row) => row[0] === 'APP_TAGLINE');
  env.fakes.typeIntoCell('_Config', r + 1, 2, 'Typed in the sheet');
  assert.strictEqual(ok(env.api('branding.get', {}, ownerToken)).tagline, 'Typed in the sheet');
});

test('company profile, logo and colour reach the page, the Launchpad and the spreadsheet dialogs', () => {
  ok(env.api('branding.update', { appName: 'Acme Vault', tagline: 'Shared passwords', brandColor: '#b91c1c', legalName: 'Acme Consulting Pvt. Ltd.' }, ownerToken));
  ok(env.api('branding.uploadLogo', { mimeType: 'image/png', base64: TINY_PNG_BASE64 }, ownerToken));
  const page = env.exec('doGet', [{ parameter: {} }], { raw: true });
  assert.strictEqual(page.getTitle(), 'Acme Vault · Acme Consulting');
  const brand = JSON.parse(/var BRAND = (\{.*?\});<\/script>/.exec(page.getContent())[1]);
  assert.strictEqual(brand.brandColor, '#b91c1c');
  assert(brand.logo.startsWith('data:image/png;base64,'));

  menu('menuRebuildLaunchpad');
  assert.strictEqual(cellText('📌 Launchpad', 2, 2), 'Acme Vault · Acme Consulting');
  assert.strictEqual(cellText('📌 Launchpad', 18, 3), 'Acme Consulting Pvt. Ltd.');
  assert.strictEqual(sheet('📌 Launchpad').tabColor, '#b91c1c');

  menu('menuOpenWebApp');
  const dialog = dialogs.pop();
  assert.strictEqual(dialog.title, 'Acme Vault · Acme Consulting');
  assert(dialog.html.includes('Open Acme Vault') && dialog.html.includes('background:#b91c1c'));
});

test('the spreadsheet menu: built by onOpen, works only as a menu, adds a super admin and sets a password', () => {
  menu('onOpen');
  const labels = env.state.menu.items.filter((i) => !i.separator).map((i) => i.fn);
  assert.deepStrictEqual(labels, ['menuOpenWebApp', 'menuSetPassword', 'menuAddSuperAdmin', 'menuRunBackup', 'menuRunSetup', 'menuCheckHealth', 'menuRebuildLaunchpad']);

  // A web-app visitor calling a menu function through google.script.run gets nowhere
  assert.throws(() => env.exec('menuAddSuperAdmin', [], { activeUser: 'visitor@acme.example' }), /getUi\(\) from this context/);

  answers.push('Second.Admin@Acme.Example', '');
  menu('menuAddSuperAdmin');
  assert.strictEqual(alerts.pop().title, 'Super admin ready');
  answers.push('second.admin@acme.example', 'Second#Admin2026');
  menu('menuSetPassword');
  assert.strictEqual(alerts.pop().title, 'Password updated');
  const token = ok(env.api('auth.login', { email: 'second.admin@acme.example', password: 'Second#Admin2026' })).token;
  assert.strictEqual(ok(env.api('auth.me', {}, token)).role, 'SUPER_ADMIN');

  menu('menuCheckHealth');
  const health = alerts.pop();
  assert(/Company: Acme Consulting/.test(health.message) && /Tables: 11 of 11 present/.test(health.message), health.message);
});

test('daily backups: trigger, Drive folder, a ZIP of every table, and the branded email', () => {
  const st = ok(env.api('backup.configure', { enabled: true, hour: 3, recipients: ['it@acme.example'] }, ownerToken));
  assert(st.enabled && st.scheduleActive);
  const trig = env.state.triggers.find((t) => t.handler === 'runScheduledBackup');
  assert(trig && trig.type === 'CLOCK' && trig.atHour === 3);

  const run = ok(env.api('backup.run', {}, ownerToken));
  assert.strictEqual(run.status, 'SUCCESS', run.message);
  assert.strictEqual(run.emailed, true);
  assert.strictEqual(env.state.drive.folders[0].name, 'Acme Consulting Acme Vault Backups');
  const file = env.state.drive.files[0];
  assert(/^acme-consulting-acme-vault-backup-\d{12}\.zip$/.test(file.name), file.name);
  const zip = env.fakes.base64ToBytes(file.base64);
  assert.deepStrictEqual(env.fakes.zipEntries(zip).sort(),
    ['Assets.csv', 'AuditLogs.csv', 'Config.csv', 'CredentialAcl.csv', 'Credentials.csv', 'Departments.csv', 'OfficeAppAcl.csv', 'OfficeApps.csv', 'Roles.csv', 'Users.csv', 'manifest.json']);
  const text = Buffer.from(zip).toString('utf8');
  assert(text.includes('"000123"'), 'CSV keeps the exact text');
  assert(!text.includes('Exact#Text2026') && !text.includes('Typed#InSheet2026'), 'No password leaves the vault in clear');

  const mail = env.state.mail[0];
  assert.strictEqual(mail.to, 'it@acme.example');
  assert(/^Acme Consulting Acme Vault backup \d{4}-\d\d-\d\d \d\d:\d\d$/.test(mail.subject), mail.subject);
  assert.strictEqual(mail.name, 'Acme Vault');
  assert(mail.htmlBody.includes('Acme Consulting Pvt. Ltd.') && mail.htmlBody.includes('#b91c1c'));
  assert.strictEqual(mail.attachments[0].name, file.name);

  assert.strictEqual(env.exec('runScheduledBackup').status, 'SUCCESS');
  assert.strictEqual(env.exec('runScheduledBackup').skipped, true, 'A second scheduled run within 20 hours is skipped');
});

test('a standalone script uses the spreadsheet named in its deployment and gets the menu by trigger', () => {
  const id = 'STANDALONE-SPREADSHEET-0123456789';
  const standalone = createLiveEnv({ owner: OWNER, bound: false, spreadsheetId: id, deployment: { spreadsheetId: id } });
  const s = standalone.exec('autoSetup');
  assert.strictEqual(s.database.spreadsheetId, id);
  assert.strictEqual(s.sheetMenu, 'TRIGGER_INSTALLED');
  assert.strictEqual(s.launchpad, 'READY');
  assert.strictEqual(s.firstAdmin.enrolled, true);
  const open = standalone.state.triggers.filter((t) => t.type === 'ON_OPEN');
  assert.strictEqual(open.length, 1);
  assert.strictEqual(open[0].handler, 'onOpen');
  assert.strictEqual(open[0].sourceId, id);
  assert.strictEqual(standalone.exec('autoSetup').sheetMenu, 'TRIGGER_PRESENT');
  assert.strictEqual(standalone.state.triggers.length, 1, 'Running setup again adds no second trigger');
});

test('a standalone script without a deployment spreadsheet creates its own and installs no trigger', () => {
  const own = createLiveEnv({ owner: OWNER, bound: false });
  const s = own.exec('autoSetup');
  assert.strictEqual(s.sheetMenu, 'BOUND_SCRIPT');
  assert.strictEqual(own.state.spreadsheet.name, 'Password Locker Database');
  assert.strictEqual(own.state.triggers.length, 0);
});

test('a new deployment sets itself up on the first web-app visit, once, with the owner as super admin', () => {
  const id = 'FIRST-VISIT-SPREADSHEET-0123456789';
  const live = createLiveEnv({ owner: OWNER, bound: false, spreadsheetId: id, deployment: { spreadsheetId: id } });
  // Someone other than the owner opens the link first: the script still runs as the owner
  const page = live.exec('doGet', [{ parameter: {} }], { raw: true, activeUser: 'colleague@acme.example' });
  assert(page.getContent().includes('var BRAND = '), 'The sign-in page is served');
  const users = live.state.spreadsheet.sheets.find((s) => s.name === '_Users').rows.map((r) => r.map(live.fakes.readCell));
  assert.strictEqual(users.length, 2);
  assert.strictEqual(users[1][1], OWNER);
  assert.strictEqual(users[1][4], 'SUPER_ADMIN');
  assert(live.state.props.script.PASSLOCKER_SETUP_AT);
  assert.strictEqual(live.state.triggers.filter((t) => t.type === 'ON_OPEN').length, 1, 'The sheet menu trigger is installed');
  const runs = () => live.logs.filter((l) => /"status": "READY"/.test(l.text)).length;
  assert.strictEqual(runs(), 1);
  live.exec('doGet', [{ parameter: {} }], { raw: true });
  assert.strictEqual(runs(), 1, 'Setup does not run again on later visits');
  assert.strictEqual(live.api('auth.googleSession', {}, null, OWNER).success, true);
});

test('no server-side errors were logged', () => {
  const errors = env.logs.filter((l) => l.level === 'error');
  assert.deepStrictEqual(errors, []);
});
