/**
 * v1.3.0 features (added 2026-11-07, tests written the same day): Office Apps & Tools, the
 * reveal-reason policy, batch and temporary passwords, account deletion, bulk import, profile
 * edits and audit-log clean-up. In-memory database and the synthetic acme.example roster.
 * Run: node --test tests/
 */
const { test } = require('node:test');
const assert = require('assert');
const crypto = require('crypto');
const { PW, loadServer, seedCompany, client } = require('./lib/fixture');

// Apps Script's Utilities.getUuid: OfficeAppService makes its ids with it.
global.Utilities = global.Utilities || { getUuid: () => crypto.randomUUID() };

const Code = loadServer();
seedCompany();
const { ok, denied, login } = client(Code);

const owner = login('owner@acme.example');           // SUPER_ADMIN, DEPT-MGMT
const techAdmin = login('tech.admin@acme.example');  // DEPT_ADMIN, DEPT-TECH
const hrAdmin = login('hr.admin@acme.example');      // DEPT_ADMIN, DEPT-HR
const member = login('member@acme.example');         // DEPT_MEMBER, DEPT-MGMT
const auditor = login('auditor@acme.example');       // AUDITOR

const TOOL_SECRET = 'Tool#Secret2026';
let toolId = null;

const synthetic = () => Database.query('_OfficeApps', (a) => String(a.isSynthetic) === 'true');

// --- Office Apps & Tools ---

test('apps.create: a department admin adds a tool to their own department; others are refused', () => {
  const app = ok('apps.create', {
    title: 'Payroll Portal', category: 'Dashboard / Portal', url: 'https://payroll.acme.example',
    username: 'payroll-admin', password: TOOL_SECRET, departmentId: 'DEPT-TECH', sensitivityTier: 'CONFIDENTIAL'
  }, techAdmin);
  toolId = app.appId;
  assert(app.hasSecret, 'The tool has a stored secret');
  assert(!('encryptedSecret' in app) && !JSON.stringify(app).includes(TOOL_SECRET), 'Create returns metadata only');
  denied('apps.create', { title: 'X', category: 'Internal Tool', url: 'https://x.acme.example', departmentId: 'DEPT-HR' }, techAdmin, 'FORBIDDEN');
  denied('apps.create', { title: 'X', category: 'Internal Tool', url: 'https://x.acme.example' }, auditor, 'FORBIDDEN');
  denied('apps.create', { title: 'X', category: 'Internal Tool', url: 'javascript:alert(1)', departmentId: 'DEPT-TECH' }, techAdmin, 'INVALID_INPUT');
});

test('people outside the owning department cannot list, open or reveal a tool; auditors never reveal', () => {
  assert(!ok('apps.list', {}, member).some((a) => a.appId === toolId));
  denied('apps.get', { appId: toolId }, member, 'FORBIDDEN');
  denied('apps.launch', { appId: toolId }, member, 'FORBIDDEN');
  denied('apps.viewSecret', { appId: toolId }, member, 'FORBIDDEN');
  denied('apps.viewSecret', { appId: toolId }, auditor, 'FORBIDDEN');
  assert(ok('apps.list', {}, techAdmin).some((a) => a.appId === toolId));
  assert(!JSON.stringify(ok('apps.list', {}, techAdmin)).includes(TOOL_SECRET), 'The list never carries secrets');
});

test('launching a tool returns its link but never its secret', () => {
  const launched = ok('apps.launch', { appId: toolId }, techAdmin);
  assert.strictEqual(launched.url, 'https://payroll.acme.example');
  assert.strictEqual(launched.hasSecret, true);
  assert(!JSON.stringify(launched).includes(TOOL_SECRET), 'Launch must not reveal the secret (that bypasses the reason rule and the Access Trail)');
});

test('apps.share with a department works, repeat shares update the grant, and the new list comes back', () => {
  const res = ok('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-MGMT'], accessLevel: 'READ' }, techAdmin);
  assert.strictEqual(res.count, 1);
  assert(Array.isArray(res.grants) && res.grants.length === 1 && res.grants[0].granteeId === 'DEPT-MGMT', 'The dialog redraws from res.grants');
  assert(ok('apps.list', {}, member).some((a) => a.appId === toolId), 'The shared department now sees the tool');
  assert.strictEqual(ok('apps.viewSecret', { appId: toolId }, member).secret, TOOL_SECRET);
  const again = ok('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-MGMT'], accessLevel: 'EDIT' }, techAdmin);
  assert.strictEqual(again.grants.length, 1, 'A repeat share updates, not duplicates');
  assert.strictEqual(again.grants[0].accessLevel, 'EDIT');
});

test('apps.share with a person (by email or id); a rejected share writes nothing', () => {
  const res = ok('apps.share', { appId: toolId, granteeType: 'USER', granteeId: 'Support@Acme.Example', accessLevel: 'READ' }, techAdmin);
  assert(res.grants.some((g) => g.granteeType === 'USER' && g.granteeId === 'USER-SUPPORT'), 'The email resolves to the userId');
  const before = Database.query('_OfficeAppAcl').length;
  denied('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-HR', 'DEPT-TECH'] }, techAdmin, 'INVALID_INPUT');
  denied('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-HR', 'DEPT-NOPE'] }, techAdmin, 'INVALID_INPUT');
  denied('apps.share', { appId: toolId, granteeType: 'EVERYONE', granteeIds: ['x'] }, techAdmin, 'INVALID_INPUT');
  denied('apps.share', { appId: toolId, granteeType: 'USER', granteeId: 'nobody@acme.example' }, techAdmin, 'INVALID_INPUT');
  denied('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: [] }, techAdmin, 'INVALID_INPUT');
  assert.strictEqual(Database.query('_OfficeAppAcl').length, before, 'No partial grants after a rejected share');
});

test('only an admin of the tool can share it or revoke access', () => {
  denied('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-HR'] }, member, 'FORBIDDEN');
  denied('apps.share', { appId: toolId, granteeType: 'DEPARTMENT', granteeIds: ['DEPT-SALES'] }, hrAdmin, 'FORBIDDEN');
  const grant = Database.query('_OfficeAppAcl', (g) => g.appId === toolId && g.granteeId === 'DEPT-MGMT')[0];
  denied('apps.revokeShare', { grantId: grant.grantId }, member, 'FORBIDDEN');
  ok('apps.revokeShare', { grantId: grant.grantId }, techAdmin);
  denied('apps.viewSecret', { appId: toolId }, member, 'FORBIDDEN');
});

test('the reveal-reason policy covers tool secrets as well as vault credentials, and the reason is audited', () => {
  ok('settings.update', { requireSecretRevealReason: true }, owner);
  denied('apps.viewSecret', { appId: toolId }, techAdmin, 'INVALID_INPUT');
  denied('apps.viewSecret', { appId: toolId, reason: '   ' }, techAdmin, 'INVALID_INPUT');
  denied('vault.viewSecret', { credId: 'CRED-MGMT02' }, member, 'INVALID_INPUT');
  assert.strictEqual(ok('apps.viewSecret', { appId: toolId, reason: 'Monthly payroll run' }, techAdmin).secret, TOOL_SECRET);
  const trail = ok('audit.query', { limit: 100, filters: { category: 'access' } }, owner);
  assert(trail.some((l) => l.entityId === toolId && /Monthly payroll run/.test(l.detailsDigest)), 'The reveal and its reason are in the Access Trail');
  assert(!JSON.stringify(trail).includes(TOOL_SECRET), 'The audit log never holds the secret');
  ok('settings.update', { requireSecretRevealReason: false }, owner);
});

test('apps.update needs edit rights', () => {
  denied('apps.update', { appId: toolId, title: 'Nope' }, hrAdmin, 'FORBIDDEN');
  assert.strictEqual(ok('apps.update', { appId: toolId, title: 'Payroll Portal (new)' }, techAdmin).title, 'Payroll Portal (new)');
});

test('editors can save a tool without touching its sensitivity; changing it needs admin rights', () => {
  const own = ok('apps.create', { title: 'Team Rota', category: 'Google Sheet', url: 'https://rota.acme.example', departmentId: 'DEPT-MGMT', sensitivityTier: 'GENERAL' }, member);
  // The edit form always sends the tier: an unchanged tier must not block the save.
  assert.strictEqual(ok('apps.update', { appId: own.appId, title: 'Team Rota 2026', sensitivityTier: 'GENERAL', departmentId: 'DEPT-MGMT' }, member).title, 'Team Rota 2026');
  denied('apps.update', { appId: own.appId, sensitivityTier: 'RESTRICTED' }, member, 'FORBIDDEN');
  ok('apps.delete', { appId: own.appId }, owner);
});

test('CRITICAL tools: only Super Admins and the owning department admin can add one or raise one', () => {
  denied('apps.create', { title: 'Treasury', category: 'External System', url: 'https://bank.acme.example', departmentId: 'DEPT-MGMT', sensitivityTier: 'CRITICAL' }, member, 'FORBIDDEN');
  const crit = ok('apps.create', { title: 'Infra Console', category: 'External System', url: 'https://infra.acme.example', departmentId: 'DEPT-TECH', sensitivityTier: 'CRITICAL' }, techAdmin);
  assert.strictEqual(crit.sensitivityTier, 'CRITICAL');
  // Someone given ADMIN access to one tool still cannot raise it to CRITICAL.
  ok('apps.share', { appId: toolId, granteeType: 'USER', granteeId: 'USER-SUPPORT', accessLevel: 'ADMIN' }, techAdmin);
  const support = login('support@acme.example');
  denied('apps.update', { appId: toolId, sensitivityTier: 'CRITICAL' }, support, 'FORBIDDEN');
  ok('apps.update', { appId: toolId, sensitivityTier: 'RESTRICTED' }, support); // other tier changes are fine for a tool admin
  assert.strictEqual(ok('apps.update', { appId: toolId, sensitivityTier: 'CRITICAL' }, techAdmin).sensitivityTier, 'CRITICAL');
  ok('apps.update', { appId: toolId, sensitivityTier: 'CONFIDENTIAL' }, techAdmin);
  ok('apps.delete', { appId: crit.appId }, owner);
});

test('apps.seedSynthetic / apps.purgeSynthetic: super admins only, and the purge keeps real tools', () => {
  denied('apps.seedSynthetic', {}, techAdmin, 'FORBIDDEN');
  ok('apps.seedSynthetic', {}, owner);
  assert(synthetic().length > 0, 'Demo tools were added');
  denied('apps.purgeSynthetic', {}, techAdmin, 'FORBIDDEN');
  ok('apps.purgeSynthetic', {}, owner);
  assert.strictEqual(synthetic().length, 0);
  assert(Database.getById('_OfficeApps', 'appId', toolId), 'The real tool is kept');
});

// --- People ---

test('users.delete: super admins only, never yourself; ends sessions and removes direct grants', () => {
  ok('apps.share', { appId: toolId, granteeType: 'USER', granteeId: 'USER-SOCIAL', accessLevel: 'READ' }, owner);
  const socialToken = login('social@acme.example');
  denied('users.delete', { userId: 'USER-SOCIAL' }, techAdmin, 'FORBIDDEN');
  denied('users.delete', { userId: 'USER-OWNER' }, owner, 'FORBIDDEN');
  ok('users.delete', { userId: 'USER-SOCIAL' }, owner);
  assert.strictEqual(Database.getById('_Users', 'userId', 'USER-SOCIAL'), null);
  denied('vault.list', {}, socialToken, 'UNAUTHENTICATED');
  assert.strictEqual(Database.query('_OfficeAppAcl', (g) => g.granteeId === 'USER-SOCIAL').length, 0);
  denied('auth.login', { email: 'social@acme.example', password: PW }, null, 'INVALID_CREDENTIALS');
});

test('auth.updateProfile changes only your own name and photo; the sign-in email is admin-only', () => {
  ok('auth.updateProfile', { fullName: 'Maya M.', role: 'SUPER_ADMIN', departmentId: 'DEPT-TECH' }, member);
  const after = Database.getById('_Users', 'userId', 'USER-MEMBER');
  assert.strictEqual(after.fullName, 'Maya M.');
  assert(after.role === 'DEPT_MEMBER' && after.departmentId === 'DEPT-MGMT', 'Role and department cannot be changed from the profile');
  // "Continue with Google" matches on the email, so people cannot change their own (owner's decision, 2026-11-07).
  denied('auth.updateProfile', { email: 'maya.new@acme.example' }, member, 'FORBIDDEN');
  denied('auth.updateProfile', { email: 'owner@acme.example' }, member, 'FORBIDDEN');
  ok('auth.updateProfile', { email: 'Member@Acme.Example', fullName: 'Maya Member' }, member); // the same address is not a change
  assert.strictEqual(Database.getById('_Users', 'userId', 'USER-MEMBER').email, 'member@acme.example');
  denied('auth.updateProfile', { avatarUrl: 'javascript:alert(1)' }, member, 'INVALID_INPUT');
  denied('auth.updateProfile', { fullName: '  ' }, member, 'INVALID_INPUT');
  // A Super Admin can still change it from the People page.
  assert.strictEqual(ok('users.update', { userId: 'USER-MEMBER', email: 'maya.new@acme.example' }, owner).email, 'maya.new@acme.example');
  ok('users.update', { userId: 'USER-MEMBER', email: 'member@acme.example' }, owner);
});

// --- Vault bulk import ---

test('vault.bulkImport: members import into their own department, never CRITICAL items, never "demo" rows', () => {
  const res = ok('vault.bulkImport', { items: [
    { title: 'Imported Login', username: 'imp', password: 'Imported#Login2026', department: 'DEPT-TECH' },
    { title: '' },
    { title: 'Imported Critical', sensitivityTier: 'CRITICAL' },
    { title: 'Imported Flagged', isSynthetic: true }
  ] }, member);
  assert.strictEqual(res.imported, 2);
  assert(res.errors.some((e) => /Imported Critical.*CRITICAL/.test(e)), res.errors.join(' | '));
  const rows = Database.query('_Credentials', (c) => /^Imported /.test(c.title));
  assert(rows.every((c) => c.departmentId === 'DEPT-MGMT'), 'A member imports into their own department only');
  assert(rows.every((c) => String(c.isSynthetic) === 'false'), 'Imported rows are real data, so "remove demo data" never deletes them');
  const login1 = rows.find((c) => c.title === 'Imported Login');
  assert.strictEqual(ok('vault.viewSecret', { credId: login1.credId }, member).secret, 'Imported#Login2026');
  denied('vault.bulkImport', { items: [{ title: 'X' }] }, auditor, 'FORBIDDEN');
  denied('vault.bulkImport', { items: [] }, member, 'INVALID_INPUT');
});

// --- Audit log clean-up ---

test('audit retention: 30 days by default, and the backup page can read and change it', () => {
  assert.strictEqual(ok('settings.get', {}, owner).logRetentionDays, 30, 'New installs keep 30 days (owner\'s decision, 2026-11-07)');
  const st = ok('backup.status', {}, owner);
  assert.strictEqual(st.logRetentionDays, 30);
  assert.strictEqual(st.autoCleanLogsEnabled, true);
  const saved = ok('backup.configure', { enabled: false, recipients: [], logRetentionDays: 14, autoCleanLogsEnabled: false }, owner);
  assert.strictEqual(saved.logRetentionDays, 14, 'backup.configure used to ignore this');
  assert.strictEqual(saved.autoCleanLogsEnabled, false);
  denied('backup.configure', { enabled: false, recipients: [], logRetentionDays: 0 }, owner, 'INVALID_INPUT');
  denied('backup.configure', { enabled: false, recipients: [], logRetentionDays: 120 }, owner, 'INVALID_INPUT');
  // The manual clean-up button sends no number: the saved setting applies.
  assert.strictEqual(ok('backup.rotateLogs', {}, owner).retentionDays, 14);
  ok('backup.configure', { enabled: false, recipients: [], logRetentionDays: 30, autoCleanLogsEnabled: true }, owner);
});

test('backup.rotateLogs: super admins only; removes only entries older than the retention period', () => {
  denied('backup.rotateLogs', { retentionDays: 7 }, techAdmin, 'FORBIDDEN');
  const old = new Date(Date.now() - 30 * 86400000).toISOString();
  Database.insert('_AuditLogs', Object.assign({}, Database.query('_AuditLogs')[0], { logId: 'AUDIT-OLD-1', timestamp: old }));
  const recent = Database.query('_AuditLogs').length - 1;
  const res = ok('backup.rotateLogs', { retentionDays: 7 }, owner);
  assert.strictEqual(res.prunedCount, 1);
  assert.strictEqual(Database.getById('_AuditLogs', 'logId', 'AUDIT-OLD-1'), null);
  assert(Database.query('_AuditLogs').length >= recent, 'Recent entries are kept');
});

test('apps.delete needs admin rights on the tool and removes its grants', () => {
  denied('apps.delete', { appId: toolId }, member, 'FORBIDDEN');
  ok('apps.delete', { appId: toolId }, techAdmin);
  denied('apps.get', { appId: toolId }, owner, 'NOT_FOUND');
  assert.strictEqual(Database.query('_OfficeAppAcl', (g) => g.appId === toolId).length, 0);
});

// --- Passwords (these end other people's sessions, so they run last) ---

test('users.batchSetPasswords: super admins only, and each row needs a password of 8+ characters', () => {
  denied('users.batchSetPasswords', { rawText: 'member@acme.example\tLongEnough#2026' }, techAdmin, 'FORBIDDEN');
  const res = ok('users.batchSetPasswords', {
    rawText: 'member@acme.example\tLongEnough#2026\nsupport@acme.example\tsam@12\nghost@acme.example\tWhatever#2026'
  }, owner);
  assert.strictEqual(res.updated, 1);
  assert.strictEqual(res.skipped, 2);
  assert(res.errors.some((e) => /^support@acme\.example: WEAK_PASSWORD/.test(e)), res.errors.join(' | '));
  login('member@acme.example', 'LongEnough#2026');
  login('support@acme.example'); // unchanged
  const logs = JSON.stringify(Database.query('_AuditLogs'));
  assert(!logs.includes('LongEnough#2026'), 'The audit log never holds a password');
});

test('temporary passwords: random and different for each person, shown once, never the caller, never logged', () => {
  denied('users.assignStandardPasswords', {}, hrAdmin, 'FORBIDDEN');
  const ownerHash = Database.getById('_Users', 'userId', 'USER-OWNER').passwordHash;
  const res = ok('users.assignStandardPasswords', {}, owner);
  const list = res.temporaryPasswords;
  const others = Database.query('_Users', (u) => u.status === 'ACTIVE' && u.userId !== 'USER-OWNER');
  assert.strictEqual(list.length, others.length, 'Every other active person gets one');
  assert(!list.some((p) => p.email === 'owner@acme.example'), "The caller's own password is not changed");
  assert.strictEqual(Database.getById('_Users', 'userId', 'USER-OWNER').passwordHash, ownerHash);
  assert.strictEqual(new Set(list.map((p) => p.temporaryPassword)).size, list.length, 'No two people share a password');
  list.forEach((p) => {
    assert(p.temporaryPassword.length >= 16, p.email + ' got a short password');
    assert(!/@12$/.test(p.temporaryPassword), 'Not the old "first name + @12" pattern');
  });
  const maya = list.find((p) => p.email === 'member@acme.example');
  login('member@acme.example', maya.temporaryPassword);
  denied('auth.login', { email: 'member@acme.example', password: 'LongEnough#2026' }, null, 'INVALID_CREDENTIALS');
  denied('auth.login', { email: 'tech.admin@acme.example', password: 'theo@12' }, null, 'INVALID_CREDENTIALS');
  denied('vault.list', {}, techAdmin, 'UNAUTHENTICATED'); // old sessions end
  ok('vault.list', {}, owner); // the caller stays signed in
  const logs = JSON.stringify(Database.query('_AuditLogs'));
  list.forEach((p) => assert(!logs.includes(p.temporaryPassword), 'A temporary password reached the audit log'));
});
