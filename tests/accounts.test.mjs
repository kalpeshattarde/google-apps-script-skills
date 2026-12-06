// Password sign-in (templates/modules/Accounts.gs) and its wiring into Auth.gs, Api.gs
// and WebApp.gs, on the in-memory fakes. Run: node --test tests/accounts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { loadGs, BACKEND_FILES, MODULE_FILES, INTEGRATION_FILES } from './lib/load-gs.mjs';

const ALL = [...BACKEND_FILES, ...INTEGRATION_FILES, ...MODULE_FILES];
const ok = (res) => { assert.equal(res.ok, true, JSON.stringify(res.error)); return res.data; };
const code = (res) => (res.ok ? 'OK' : res.error.code);
const plain = (v) => JSON.parse(JSON.stringify(v));

/** Full app; owner@example.com is the Google-identity admin (setupDatabase). */
function app() {
  const who = { email: 'owner@example.com' };
  const env = loadGs(ALL, { activeUser: () => who.email });
  env.run('setupDatabase()');
  env.state.scriptProps.set('AUTH_PBKDF2_ITERATIONS', '1000'); // the minimum: keeps the tests fast
  env.as = (email) => { who.email = email; return env; };
  env.api = (action, payload, token) => env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})}, ${JSON.stringify(token || '')})`);
  env.mode = (m) => { env.state.scriptProps.set('AUTH_MODE', m); return env; };
  return env;
}

/** Owner (Google admin) adds a user and sets a temporary password, still in Google mode. */
function addPasswordUser(env, email, role) {
  ok(env.api('users.save', { email, role, name: 'Test ' + role, isNew: true }));
  return ok(env.api('accounts.setPassword', { email })).tempPassword;
}

test('PBKDF2-HMAC-SHA256 on Utilities matches Node crypto.pbkdf2Sync (RFC 8018)', () => {
  const env = app();
  const bytes = (s) => JSON.stringify(Array.from(Buffer.from(s, 'utf8')).map(b => (b > 127 ? b - 256 : b)));
  for (const [pw, salt, n] of [['password', 'salt', 1], ['password', 'salt', 2], ['password', 'salt', 4096], ['pässwörd ✓', 'NaCl-1234', 1500]]) {
    const ours = env.run(`bytesToHex_(AccountsModule.pbkdf2Bytes_(${bytes(pw)}, ${bytes(salt)}, ${n}))`);
    assert.equal(ours, crypto.pbkdf2Sync(Buffer.from(pw), Buffer.from(salt), n, 32, 'sha256').toString('hex'), `${pw}/${salt}/${n}`);
  }
});

test('off by default: AUTH_MODE google keeps Google identity, ignores tokens and refuses sign-in', () => {
  const env = app();
  assert.equal(env.run('authMode_()'), 'google');
  const temp = addPasswordUser(env, 'staff@example.com', 'viewer');
  assert.match(temp, /^[A-HJ-NP-Za-km-z2-9]{16}$/, 'temporary password: 16 characters, no look-alikes');
  assert.equal(code(env.api('auth.login', { login: 'staff@example.com', password: temp })), 'CONFIG');
  assert.equal(code(env.api('users.list', {}, 'f'.repeat(64))), 'OK', 'Google admin still works; the token is ignored');
  assert.deepEqual(plain(ok(env.api('auth.config'))), { mode: 'google', appName: 'My Apps Script App', allowReset: true });
});

test('password mode: temporary password, forced change, roles, logout, tokens never stored', () => {
  const env = app();
  const ownerTemp = addPasswordUser(env, 'boss@example.com', 'admin');
  const temp = addPasswordUser(env, 'staff@example.com', 'viewer');
  assert.equal(code(env.api('accounts.setPassword', { email: 'nobody@example.com' })), 'NOT_FOUND', 'add the person on the Users screen first');
  env.mode('password');

  assert.equal(code(env.api('users.list')), 'UNAUTHENTICATED', 'the Google account is ignored in password mode');
  const wrong = env.api('auth.login', { login: 'staff@example.com', password: 'not-the-password' });
  const unknown = env.api('auth.login', { login: 'ghost@example.com', password: 'not-the-password' });
  assert.equal(wrong.error.message, unknown.error.message, 'same answer for a wrong password and an unknown account');

  const s = ok(env.api('auth.login', { login: 'STAFF@example.com ', password: temp }));
  assert.match(s.token, /^[0-9a-f]{64}$/);
  assert.equal(s.mustChange, true);
  assert.equal(s.user.role, 'viewer');
  assert.ok(!/hash|salt|pepper/i.test(JSON.stringify(s)), 'no credential fields leave the server');
  const stored = JSON.stringify(plain(env.run(`getSpreadsheet_().getSheetByName('_Sessions').getDataRange().getValues()`)));
  assert.ok(!stored.includes(s.token), 'only the SHA-256 of the token is stored');

  const blocked = env.api('records.list', { table: 'Customers' }, s.token);
  assert.equal(blocked.error.code, 'UNAUTHENTICATED');
  assert.equal(blocked.error.details.mustChange, true, 'a temporary password must be replaced first');
  assert.equal(code(env.api('auth.changePassword', { current: temp, password: 'short' }, s.token)), 'VALIDATION');
  assert.equal(code(env.api('auth.changePassword', { current: 'wrong-current-pw', password: 'a-long-new-password' }, s.token)), 'VALIDATION');
  assert.equal(env.api('auth.changePassword', { current: temp, password: 'staffstaff-2026' }, s.token).error.details.password, 'Do not use your email name in the password.');
  assert.equal(code(env.api('auth.changePassword', { current: temp, password: 'passwordpassword' }, s.token)), 'VALIDATION', 'common passwords are refused');
  ok(env.api('auth.changePassword', { current: temp, password: 'blue-river-lantern-42' }, s.token));
  assert.equal(code(env.api('records.list', { table: 'Customers' }, s.token)), 'OK', 'same session continues after the change');
  assert.equal(code(env.api('users.list', {}, s.token)), 'FORBIDDEN', 'signed in, but a viewer');
  assert.equal(plain(ok(env.api('auth.me', {}, s.token))).user.email, 'staff@example.com');

  ok(env.api('auth.logout', {}, s.token));
  const after = env.api('records.list', { table: 'Customers' }, s.token);
  assert.equal(after.error.code, 'UNAUTHENTICATED');
  assert.match(after.error.message, /session has ended/);
  assert.equal(code(env.api('records.list', { table: 'Customers' }, 'a'.repeat(64))), 'UNAUTHENTICATED', 'made-up tokens are just ended sessions');
  assert.equal(code(env.api('records.list', { table: 'Customers' }, '<script>')), 'UNAUTHENTICATED');

  const admin = ok(env.api('auth.login', { login: 'boss@example.com', password: ownerTemp }));
  ok(env.api('auth.changePassword', { current: ownerTemp, password: 'harbour-violet-7731' }, admin.token));
  const users = plain(ok(env.api('users.list', {}, admin.token)));
  const staff = users.find(u => u.email === 'staff@example.com');
  assert.deepEqual(staff.account, { hasPassword: true, username: '', locked: false, mustChange: false });
  assert.ok(staff.lastSeen, 'last password sign-in is shown');
  assert.equal(users.find(u => u.email === 'owner@example.com').account, null, 'Google-only user');
});

test('lockout after 5 wrong passwords, admin unlock, deactivated users lose open sessions', () => {
  const env = app();
  addPasswordUser(env, 'boss@example.com', 'admin');
  ok(env.api('accounts.setPassword', { email: 'boss@example.com', password: 'harbour-violet-7731' }));
  const temp = addPasswordUser(env, 'staff@example.com', 'viewer');
  env.mode('both'); // the Google admin keeps working without a token
  for (let i = 0; i < 5; i++) assert.equal(code(env.api('auth.login', { login: 'staff@example.com', password: 'wrong-' + i })), 'VALIDATION');
  const locked = env.api('auth.login', { login: 'staff@example.com', password: temp });
  assert.equal(locked.error.code, 'RATE_LIMIT', 'even the right password waits 15 minutes');
  assert.equal(plain(ok(env.api('users.list'))).find(u => u.email === 'staff@example.com').account.locked, true);
  ok(env.api('accounts.unlock', { email: 'staff@example.com' }));
  const s = ok(env.api('auth.login', { login: 'staff@example.com', password: temp }));
  ok(env.api('users.save', { email: 'staff@example.com', role: 'viewer', active: false, isNew: false }));
  assert.equal(code(env.api('auth.me', {}, s.token)), 'OK');
  env.as('outsider@example.com'); // a Google account that is not in _Users
  assert.equal(plain(ok(env.api('auth.me', {}, s.token))).user, null, 'deactivation revoked the open session');
  assert.equal(code(env.api('auth.login', { login: 'staff@example.com', password: temp })), 'VALIDATION', 'inactive users cannot sign in');
});

test('reset by emailed code: same answer for unknown accounts, single use, attempts limited, sessions ended', () => {
  const env = app();
  const temp = addPasswordUser(env, 'staff@example.com', 'viewer');
  env.mode('password');
  const s = ok(env.api('auth.login', { login: 'staff@example.com', password: temp }));
  env.state.mail.length = 0;
  assert.deepEqual(plain(ok(env.api('auth.requestReset', { login: 'ghost@example.com' }))), { sent: true });
  assert.equal(env.state.mail.length, 0, 'nothing sent for an unknown account, same reply');
  ok(env.api('auth.requestReset', { login: 'staff@example.com' }));
  assert.equal(env.state.mail.length, 1);
  ok(env.api('auth.requestReset', { login: 'staff@example.com' }));
  assert.equal(env.state.mail.length, 1, 'at most one email per 2 minutes');
  const mail = env.state.mail[0];
  const sent = (mail.htmlBody.match(/<strong>(\d{8})<\/strong>/) || [])[1];
  assert.ok(sent, 'an 8-digit code is emailed');
  assert.equal(code(env.api('auth.resetPassword', { login: 'staff@example.com', code: '00000000', password: 'meadow-copper-5512' })), 'VALIDATION');
  ok(env.api('auth.resetPassword', { login: 'staff@example.com', code: sent, password: 'meadow-copper-5512' }));
  assert.equal(code(env.api('auth.resetPassword', { login: 'staff@example.com', code: sent, password: 'another-one-998877' })), 'VALIDATION', 'single use');
  assert.equal(code(env.api('auth.me', {}, s.token)), 'OK');
  assert.equal(plain(ok(env.api('auth.me', {}, s.token))).user, null, 'reset ended the old session');
  assert.equal(code(env.api('auth.login', { login: 'staff@example.com', password: 'meadow-copper-5512' })), 'OK');
  env.state.scriptProps.set('AUTH_ALLOW_RESET', 'false');
  assert.equal(code(env.api('auth.requestReset', { login: 'staff@example.com' })), 'CONFIG');
});

test('pages: with password sign-in a visitor gets the page (sign-in screen on it); Google mode keeps the server check', () => {
  const env = app();
  env.run(`var KIT_PAGES = { Users: { file: 'PageUsers', title: 'Users', minRole: 'admin' } }`);
  env.state.htmlFiles = new Set(['Index', 'PageUsers']);
  env.as('stranger@example.com');
  assert.match(env.run(`doGet({ parameter: { page: 'Users' } })`).getContent(), /do not have access/);
  env.mode('password');
  env.run(`doGet({ parameter: { page: 'Users' } })`);
  const boot = JSON.parse(env.state.lastTemplate.bootJson);
  assert.equal(boot.auth.mode, 'password');
  assert.equal(boot.minRole, 'admin');
  assert.deepEqual(boot.roles, ['none', 'customer', 'viewer', 'editor', 'admin']);
  assert.equal(boot.user.role, 'none', 'the server does not know who it is yet');
  assert.deepEqual(boot.pages.map(p => p.name), ['Index'], 'nav for a visitor: public pages only');
});

test('removing the last admin password in password mode is refused; pruneSessions deletes old sessions', () => {
  const env = app();
  addPasswordUser(env, 'boss@example.com', 'admin');
  ok(env.api('accounts.setPassword', { email: 'boss@example.com', password: 'harbour-violet-7731' }));
  env.mode('password');
  const s = ok(env.api('auth.login', { login: 'boss@example.com', password: 'harbour-violet-7731' }));
  assert.equal(code(env.api('accounts.removePassword', { email: 'boss@example.com' }, s.token)), 'UNAUTHENTICATED', 'temporary password not changed yet');
  ok(env.api('auth.changePassword', { current: 'harbour-violet-7731', password: 'granite-sparrow-3390' }, s.token));
  assert.equal(code(env.api('accounts.removePassword', { email: 'boss@example.com' }, s.token)), 'CONFLICT');
  env.run(`Db.create('Sessions', { id: '${'b'.repeat(64)}', email: 'boss@example.com', expiresAt: new Date(Date.now() - 3 * 86400000) })`);
  assert.equal(env.run(`Db.all('Sessions').length`), 2);
  env.run('pruneSessions()');
  assert.equal(env.run(`Db.all('Sessions').length`), 1, 'only the live session is kept');
  assert.match(env.run('measurePasswordHashing()'), /AUTH_PBKDF2_ITERATIONS/);
});
