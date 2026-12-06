/**
 * End-to-End RPC Suite — exercises every route dispatched by Code.gs (in-memory database),
 * including negative authorization checks for each role. Run: node --test tests/
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { PW, loadServer, seedCompany, client } = require('./lib/fixture');

const Code = loadServer();
seedCompany();
const { ok, denied, login } = client(Code);

// --- Sign-in & session security ---

test('Protected routes reject calls without a session', () => {
  denied('vault.list', {}, undefined, 'UNAUTHENTICATED');
  denied('app.bootstrap', {}, 'not-a-real-token', 'UNAUTHENTICATED');
});

test('No password is hardcoded in the source', () => {
  const srcDir = path.join(__dirname, '..', 'src');
  const hardcoded = [/hashPassword\(\s*['"]/, /verifyPassword\(\s*['"]/, /password\s*===?\s*['"][^'"]+['"]/i];
  fs.readdirSync(srcDir).forEach((f) => {
    const text = fs.readFileSync(path.join(srcDir, f), 'utf8');
    hardcoded.forEach((re) => assert(!re.test(text), `${f} contains a hardcoded password (${re})`));
  });
});

test('People without a password cannot sign in with one (Google or admin-set only)', () => {
  assert.strictEqual(Database.getById('_Users', 'userId', 'USER-NOPASS').passwordHash, '');
  denied('auth.login', { email: 'nopass@acme.example', password: 'Anything#2026' }, null, 'INVALID_CREDENTIALS');
});

test('Password typed directly into the sheet works once and is then hashed', () => {
  Database.update('_Users', 'userId', 'USER-SOCIAL', { passwordHash: 'Typed#InSheet123' });
  login('social@acme.example', 'Typed#InSheet123');
  const stored = Database.getById('_Users', 'userId', 'USER-SOCIAL').passwordHash;
  assert(CryptoService.isPasswordHash(stored), 'Plain-text password must be replaced with a PBKDF2 hash');
  login('social@acme.example', 'Typed#InSheet123');
});

test('Five failed sign-ins lock the account (lockout persists between requests)', () => {
  for (let i = 0; i < 5; i++) denied('auth.login', { email: 'support@acme.example', password: 'wrong' + i }, null, 'INVALID_CREDENTIALS');
  denied('auth.login', { email: 'support@acme.example', password: PW }, null, 'ACCOUNT_LOCKED');
});

const superToken = login('owner@acme.example');
const hrAdminToken = login('hr.admin@acme.example');
const techAdminToken = login('tech.admin@acme.example');
const memberToken = login('member@acme.example');
const auditorToken = login('auditor@acme.example');

test('auth.me / app.bootstrap return profile, permissions, branding and data in one call', () => {
  const me = ok('auth.me', {}, superToken);
  assert.strictEqual(me.role, 'SUPER_ADMIN');
  const boot = ok('app.bootstrap', {}, superToken);
  assert(boot.permissions.isSuperAdmin && boot.permissions.canManageBackups);
  assert.strictEqual(boot.credentials.length, 16);
  assert.strictEqual(boot.users.length, 9);
  assert.strictEqual(boot.departments.length, 8);
  assert(boot.categories.length > 0);
  assert.strictEqual(boot.branding.appName, 'Password Locker');
  assert.strictEqual(boot.branding.isConfigured, false, 'A fresh install has no company name yet');
  const memberBoot = ok('app.bootstrap', {}, memberToken);
  assert.strictEqual(memberBoot.users, null, 'Members do not receive the staff directory');
  assert(!memberBoot.permissions.canViewPeople && memberBoot.permissions.canCreateCredential);
  assert(memberBoot.branding, 'Everyone receives the branding');
});

test('Removed unauthenticated routes are gone', () => {
  denied('auth.config', {}, superToken, 'UNKNOWN_ACTION');
  denied('system.autoSetup', {}, superToken, 'UNKNOWN_ACTION');
  denied('database.bind', { spreadsheetId: 'x' }, superToken, 'UNKNOWN_ACTION');
});

// --- Vault ---

let createdId = null;
test('vault.create stores the given password encrypted and returns metadata only', () => {
  const created = ok('vault.create', {
    title: 'Suite Created Login', category: 'Web Login', username: 'suite@acme.example',
    password: 'Given#Secret2026', url: 'https://suite.example.com', departmentId: 'DEPT-TECH', sensitivityTier: 'CONFIDENTIAL'
  }, superToken);
  createdId = created.credId;
  assert(!('encryptedSecret' in created), 'Create response must not include the envelope');
  assert(created.access.canManage);
  assert.strictEqual(ok('vault.viewSecret', { credId: createdId }, superToken).secret, 'Given#Secret2026');
  const envelope = JSON.parse(Database.getById('_Credentials', 'credId', createdId).encryptedSecret);
  assert.strictEqual(envelope.kv, 'pl-v1');
});

test('vault.update rotates the secret and never returns the envelope', () => {
  const updated = ok('vault.update', { credId: createdId, title: 'Suite Created Login (Updated)', newPassword: 'Rotated#Secret2026' }, superToken);
  assert(updated.title.includes('Updated'));
  assert(!('encryptedSecret' in updated));
  assert.strictEqual(ok('vault.viewSecret', { credId: createdId }, superToken).secret, 'Rotated#Secret2026');
});

test('vault.list / vault.get / vault.generatePassword', () => {
  const list = ok('vault.list', {}, superToken);
  assert(list.every((c) => !('encryptedSecret' in c) && c.access));
  const meta = ok('vault.get', { credId: 'CRED-FIN02' }, superToken);
  assert(Array.isArray(meta.grants) && meta.grants.length === 1, 'Seeded department grant visible to super admin');
  assert.strictEqual(ok('vault.generatePassword', { length: 24 }, superToken).password.length, 24);
});

test('Members cannot create outside their department or create CRITICAL items', () => {
  denied('vault.create', { title: 'X', departmentId: 'DEPT-TECH' }, memberToken, 'FORBIDDEN');
  denied('vault.create', { title: 'X', departmentId: 'DEPT-MGMT', sensitivityTier: 'CRITICAL' }, memberToken, 'FORBIDDEN');
  denied('vault.create', { title: 'X', departmentId: 'DEPT-MGMT' }, auditorToken, 'FORBIDDEN');
});

test('Members read RESTRICTED department items but cannot edit them or open CRITICAL ones', () => {
  assert(ok('vault.viewSecret', { credId: 'CRED-MGMT02' }, memberToken).secret);
  denied('vault.update', { credId: 'CRED-MGMT02', title: 'Nope' }, memberToken, 'FORBIDDEN');
  denied('vault.viewSecret', { credId: 'CRED-MGMT01' }, memberToken, 'FORBIDDEN');
});

test('Auditors see metadata of every credential but can never decrypt', () => {
  const list = ok('vault.list', {}, auditorToken);
  assert(list.length >= 16 && list.every((c) => c.access.canReveal === false));
  denied('vault.viewSecret', { credId: 'CRED-FIN01' }, auditorToken, 'FORBIDDEN');
});

let grantId = null;
test('vault.share by email resolves to the userId and repeated shares do not duplicate', () => {
  const grant = ok('vault.share', { credId: createdId, granteeType: 'USER', granteeId: 'member@acme.example', accessLevel: 'READ' }, superToken);
  assert.strictEqual(grant.granteeId, 'USER-MEMBER');
  ok('vault.share', { credId: createdId, granteeType: 'USER', granteeId: 'USER-MEMBER', accessLevel: 'EDIT' }, superToken);
  const grants = ok('vault.getUserGrants', { userId: 'USER-MEMBER' }, superToken).filter((g) => g.credId === createdId);
  assert.strictEqual(grants.length, 1, 'Second share must update, not duplicate');
  assert.strictEqual(grants[0].accessLevel, 'EDIT');
  grantId = grants[0].grantId;
  assert.strictEqual(ok('vault.viewSecret', { credId: createdId }, memberToken).secret, 'Rotated#Secret2026');
});

test('Sharing into the owning department is rejected', () => {
  denied('vault.share', { credId: createdId, granteeType: 'DEPARTMENT', granteeId: 'DEPT-TECH', accessLevel: 'READ' }, superToken, 'INVALID_INPUT');
});

// --- Department -> People -> Credentials drill-down ---

test('departments.get returns people with access counts and the department credentials', () => {
  const mgmt = ok('departments.get', { deptId: 'DEPT-MGMT' }, superToken);
  assert(mgmt.membersVisible && mgmt.members.length >= 3);
  const member = mgmt.members.find((m) => m.userId === 'USER-MEMBER');
  assert.strictEqual(member.credentialCount, 2, 'The member opens CRED-MGMT02 plus the shared credential');
  assert.strictEqual(mgmt.credentials.length, 2);
});

test('Member list of another department is hidden from members', () => {
  assert.strictEqual(ok('departments.get', { deptId: 'DEPT-HR' }, memberToken).membersVisible, false);
  assert.strictEqual(ok('departments.get', { deptId: 'DEPT-MGMT' }, memberToken).membersVisible, true);
});

test('users.access lists what a person can open and how', () => {
  const access = ok('users.access', { userId: 'USER-MEMBER' }, superToken);
  const shared = access.credentials.find((c) => c.credId === createdId);
  assert(shared && shared.personAccess.source === 'USER_GRANT' && shared.personAccess.level === 'EDIT');
  assert(access.credentials.find((c) => c.credId === 'CRED-MGMT02').personAccess.source === 'DEPARTMENT');
  assert.strictEqual(access.grants.length, 1);
  assert(access.permissions.canAdminister);
});

test('users.access is limited to admins of the same department, auditors and the person', () => {
  ok('users.access', { userId: 'USER-MEMBER' }, memberToken);
  denied('users.access', { userId: 'USER-OWNER' }, memberToken, 'FORBIDDEN');
  denied('users.access', { userId: 'USER-MEMBER' }, hrAdminToken, 'FORBIDDEN');
  ok('users.access', { userId: 'USER-MEMBER' }, auditorToken);
});

test('vault.revokeShare removes the grant immediately', () => {
  ok('vault.revokeShare', { grantId }, superToken);
  denied('vault.viewSecret', { credId: createdId }, memberToken, 'FORBIDDEN');
});

// --- Departments ---

test('departments.add / update / deactivate (with reassignment) / reactivate', () => {
  const newDeptId = ok('departments.add', { name: 'Research & Development', code: 'rnd', description: 'Product research' }, superToken).deptId;
  assert.strictEqual(newDeptId, 'DEPT-RND');
  denied('departments.add', { name: 'Research & Development', code: 'RND2' }, superToken, 'DUPLICATE');
  ok('departments.update', { deptId: newDeptId, description: 'Updated research' }, superToken);
  ok('vault.create', { title: 'RND Tool', departmentId: newDeptId }, superToken);
  const out = ok('departments.deactivate', { deptId: newDeptId, reassignToDeptId: 'DEPT-TECH' }, superToken);
  assert.strictEqual(out.reassignedCredentials, 1);
  assert(!ok('departments.list', {}, superToken).some((d) => d.deptId === newDeptId));
  assert(ok('departments.list', { includeInactive: true }, superToken).some((d) => d.deptId === newDeptId));
  ok('departments.update', { deptId: newDeptId, isActive: true }, superToken);
  assert(ok('departments.list', {}, superToken).some((d) => d.deptId === newDeptId));
});

test('Only super admins manage departments', () => {
  denied('departments.add', { name: 'Nope', code: 'NOPE' }, hrAdminToken, 'FORBIDDEN');
});

// --- People administration ---

let enrolledId = null;
let enrolledToken = null;
test('users.enroll returns a one-time password that works', () => {
  const res = ok('users.enroll', { fullName: 'Suite Specialist', email: 'Suite.Specialist@acme.example', departmentId: 'DEPT-TECH', role: 'DEPT_MEMBER' }, superToken);
  enrolledId = res.user.userId;
  assert.strictEqual(res.user.email, 'suite.specialist@acme.example');
  enrolledToken = login('suite.specialist@acme.example', res.initialTemporaryPassword);
  denied('users.enroll', { fullName: 'Dup', email: 'suite.specialist@acme.example', departmentId: 'DEPT-TECH' }, superToken, 'DUPLICATE');
  denied('users.enroll', { fullName: 'Bad', email: 'not-an-email', departmentId: 'DEPT-TECH' }, superToken, 'INVALID_INPUT');
});

test('Department admins manage only members of their own department', () => {
  ok('users.update', { userId: enrolledId, fullName: 'Suite Specialist II' }, techAdminToken);
  denied('users.update', { userId: 'USER-ITLEAD', newPassword: 'Takeover#2026' }, techAdminToken, 'FORBIDDEN');
  denied('users.update', { userId: enrolledId, role: 'SUPER_ADMIN' }, techAdminToken, 'FORBIDDEN');
  denied('users.suspend', { userId: 'USER-ITLEAD' }, techAdminToken, 'FORBIDDEN');
  denied('users.update', { userId: 'USER-MEMBER', fullName: 'x' }, techAdminToken, 'FORBIDDEN');
});

test('Super admins cannot change their own role', () => {
  denied('users.update', { userId: 'USER-OWNER', role: 'DEPT_MEMBER' }, superToken, 'FORBIDDEN');
});

test('users.update (role, department) by super admin', () => {
  const u = ok('users.update', { userId: enrolledId, role: 'DEPT_ADMIN', departmentId: 'DEPT-OPS' }, superToken);
  assert(u.role === 'DEPT_ADMIN' && u.departmentId === 'DEPT-OPS');
  assert(!('passwordHash' in u), 'Update response must not include the password hash');
});

test('users.suspend ends sessions instantly; users.reinstate restores sign-in', () => {
  const res = ok('users.suspend', { userId: enrolledId, reason: 'Suite check' }, superToken);
  assert.strictEqual(res.status, 'SUSPENDED');
  denied('vault.list', {}, enrolledToken, 'UNAUTHENTICATED');
  assert.strictEqual(ok('users.reinstate', { userId: enrolledId }, superToken).status, 'ACTIVE');
  ok('users.list', {}, superToken);
  denied('users.list', {}, memberToken, 'FORBIDDEN');
});

test('Suspended people are told to contact their own company', () => {
  ok('branding.update', { organizationName: 'Acme Consulting' }, superToken);
  ok('users.suspend', { userId: enrolledId, reason: 'Message check' }, superToken);
  Database.update('_Users', 'userId', enrolledId, { passwordHash: CryptoService.hashPassword(PW) });
  const blocked = denied('auth.login', { email: 'suite.specialist@acme.example', password: PW }, null, 'USER_SUSPENDED');
  assert(blocked.message.includes('Acme Consulting'), blocked.message);
  ok('users.reinstate', { userId: enrolledId }, superToken);
});

test('auth.changePassword checks the current password and signs out other sessions', () => {
  const second = login('member@acme.example');
  denied('auth.changePassword', { currentPassword: 'wrong', newPassword: 'Brand#New2026' }, memberToken, 'INVALID_CREDENTIALS');
  denied('auth.changePassword', { currentPassword: PW, newPassword: 'short' }, memberToken, 'WEAK_PASSWORD');
  const res = ok('auth.changePassword', { currentPassword: PW, newPassword: 'Brand#New2026' }, memberToken);
  assert(res.otherSessionsRevoked >= 1);
  denied('vault.list', {}, second, 'UNAUTHENTICATED');
  ok('vault.list', {}, memberToken);
  login('member@acme.example', 'Brand#New2026');
});

// --- First administrator (setup) and spreadsheet-menu recovery ---

test('bootstrapOwner never adds anyone once people are enrolled', () => {
  const before = Database.query('_Users').length;
  const res = AuthService.bootstrapOwner('intruder@acme.example');
  assert.strictEqual(res.enrolled, false);
  assert.strictEqual(Database.query('_Users').length, before);
});

test('addSuperAdminFromSheet_ promotes and reactivates an existing person without touching the password', () => {
  ok('users.suspend', { userId: 'USER-SOCIAL', reason: 'Recovery check' }, superToken);
  const hashBefore = Database.getById('_Users', 'userId', 'USER-SOCIAL').passwordHash;
  const res = AuthService.addSuperAdminFromSheet_('Social@Acme.Example', '', 'sheet-owner@acme.example');
  assert.strictEqual(res.created, false);
  const after = Database.getById('_Users', 'userId', 'USER-SOCIAL');
  assert(after.role === 'SUPER_ADMIN' && after.status === 'ACTIVE');
  assert.strictEqual(after.passwordHash, hashBefore);
  const added = AuthService.addSuperAdminFromSheet_('new.admin@acme.example', 'New Admin', 'sheet-owner@acme.example');
  assert(added.created && Database.getById('_Users', 'userId', added.userId).role === 'SUPER_ADMIN');
  assert.throws(() => AuthService.addSuperAdminFromSheet_('not-an-email', ''), /INVALID_INPUT/);
});

// --- Audit, settings, database ---

test('audit.query returns newest first and never contains a secret', () => {
  const logs = ok('audit.query', { limit: 500 }, superToken);
  assert(logs.length > 10);
  assert(logs[0].timestamp >= logs[logs.length - 1].timestamp);
  const all = JSON.stringify(logs);
  ['Given#Secret2026', 'Rotated#Secret2026', 'Brand#New2026', PW, 'Typed#InSheet123'].forEach((s) => assert(!all.includes(s), 'Audit log leaked ' + s));
  const denials = ok('audit.query', { limit: 50, filters: { status: 'DENIED' } }, auditorToken);
  assert(denials.length > 0 && denials.every((l) => l.status === 'DENIED'));
  denied('audit.query', {}, memberToken, 'FORBIDDEN');
});

test('settings.get / settings.update validate input', () => {
  assert(ok('settings.get', {}, memberToken).appName);
  assert.strictEqual(ok('settings.update', { sessionTimeoutHours: 8, autoClearClipboardSeconds: 500 }, superToken).autoClearClipboardSeconds, 120);
  denied('settings.update', { environmentMode: 'CHAOS' }, superToken, 'INVALID_INPUT');
  denied('settings.update', { sessionTimeoutHours: 2 }, hrAdminToken, 'FORBIDDEN');
});

test('database.info / database.init are super-admin only', () => {
  assert(ok('database.info', {}, superToken).connected);
  denied('database.info', {}, memberToken, 'FORBIDDEN');
  assert.strictEqual(ok('database.init', {}, superToken).status, 'READY');
});

// --- Backups ---

test('backup.configure validates recipients (max 3, valid emails, at least one when enabled)', () => {
  denied('backup.configure', { enabled: true, recipients: [] }, superToken, 'INVALID_INPUT');
  denied('backup.configure', { enabled: true, recipients: ['a@acme.example', 'b@acme.example', 'c@acme.example', 'd@acme.example'] }, superToken, 'INVALID_INPUT');
  denied('backup.configure', { enabled: true, recipients: ['not-an-email'] }, superToken, 'INVALID_INPUT');
  denied('backup.configure', { enabled: true, recipients: ['a@acme.example'] }, hrAdminToken, 'FORBIDDEN');
  const st = ok('backup.configure', { enabled: true, hour: 3, recipients: ['it@acme.example', 'backup@acme.example', 'owner@acme.example'] }, superToken);
  assert(st.enabled && st.hour === 3 && st.recipients.length === 3);
  assert.strictEqual(ok('backup.status', {}, superToken).recipients.length, 3);
});

test('backup.run and the scheduled trigger handler (rate-limited)', () => {
  const run = ok('backup.run', {}, superToken);
  assert.strictEqual(run.status, 'SUCCESS', run.message);
  assert(run.tables._Credentials > 0 && run.tables._Users > 0 && !('_Sessions' in run.tables));
  assert('_Assets' in run.tables, 'The uploaded logo table is part of the backup');
  const first = Code.runScheduledBackup();
  assert.strictEqual(first.status, 'SUCCESS');
  assert(Code.runScheduledBackup().skipped, 'A second scheduled run within 20 hours must be skipped');
  denied('backup.run', {}, memberToken, 'FORBIDDEN');
});

// --- Maintenance & cleanup ---

test('test.run passes and leaves no temporary accounts behind', () => {
  const before = Database.query('_Users').length;
  const report = ok('test.run', {}, superToken);
  assert(report.allPassed, JSON.stringify(report.tests.filter((t) => t.status !== 'PASSED')));
  assert.strictEqual(Database.query('_Users').length, before);
});

test('vault.purgeSynthetic removes demo credentials only', () => {
  const res = ok('vault.purgeSynthetic', {}, superToken);
  assert.strictEqual(res.removed, 16);
  const left = ok('vault.list', {}, superToken);
  assert(left.length >= 2 && left.every((c) => !c.isSynthetic));
  denied('vault.purgeSynthetic', {}, hrAdminToken, 'FORBIDDEN');
});

test('vault.delete', () => {
  ok('vault.delete', { credId: createdId }, superToken);
  denied('vault.get', { credId: createdId }, superToken, 'NOT_FOUND');
});

test('auth.logout revokes the session', () => {
  ok('auth.logout', {}, superToken);
  denied('vault.list', {}, superToken, 'UNAUTHENTICATED');
});
