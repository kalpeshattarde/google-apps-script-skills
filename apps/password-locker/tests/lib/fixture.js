/**
 * Shared test fixture: loads every server file into Node globals (the same globals Apps Script
 * shares between .gs files) on the in-memory database, and seeds a synthetic company roster.
 * Every person uses the reserved acme.example domain; none of it is real.
 */
const assert = require('assert');

const PW = 'Suite#Password2026';

const ROSTER = [
  { userId: 'USER-OWNER', email: 'owner@acme.example', fullName: 'Olivia Owner', departmentId: 'DEPT-MGMT', role: 'SUPER_ADMIN' },
  { userId: 'USER-MEMBER', email: 'member@acme.example', fullName: 'Maya Member', departmentId: 'DEPT-MGMT', role: 'DEPT_MEMBER' },
  { userId: 'USER-HRADMIN', email: 'hr.admin@acme.example', fullName: 'Harper Hughes', departmentId: 'DEPT-HR', role: 'DEPT_ADMIN' },
  { userId: 'USER-TECHADMIN', email: 'tech.admin@acme.example', fullName: 'Theo Tran', departmentId: 'DEPT-TECH', role: 'DEPT_ADMIN' },
  { userId: 'USER-ITLEAD', email: 'it.lead@acme.example', fullName: 'Iris Lee', departmentId: 'DEPT-TECH', role: 'SUPER_ADMIN' },
  { userId: 'USER-SUPPORT', email: 'support@acme.example', fullName: 'Sam Singh', departmentId: 'DEPT-SUPP', role: 'DEPT_MEMBER' },
  { userId: 'USER-SOCIAL', email: 'social@acme.example', fullName: 'Sofia Silva', departmentId: 'DEPT-MKT', role: 'DEPT_MEMBER' },
  { userId: 'USER-NOPASS', email: 'nopass@acme.example', fullName: 'Noah Park', departmentId: 'DEPT-SALES', role: 'DEPT_ADMIN', noPassword: true },
  { userId: 'USER-AUDITOR', email: 'auditor@acme.example', fullName: 'Ada Auditor', departmentId: 'DEPT-MGMT', role: 'AUDITOR' }
];

function loadServer() {
  global.CryptoService = require('../../src/CryptoService.gs');
  global.Database = require('../../src/Database.gs');
  global.AuditService = require('../../src/AuditService.gs');
  global.DepartmentService = require('../../src/DepartmentService.gs');
  global.AuthService = require('../../src/AuthService.gs');
  global.CredentialService = require('../../src/CredentialService.gs');
  global.OfficeAppService = require('../../src/OfficeAppService.gs');
  global.SettingsService = require('../../src/SettingsService.gs');
  global.BackupService = require('../../src/BackupService.gs');
  global.TestRunner = require('../../src/TestRunner.gs');
  return require('../../src/Code.gs');
}

/** Tables, settings, default departments, demo credentials and the synthetic roster. */
function seedCompany() {
  Database.initDatabase();
  SettingsService.initSettings();
  CredentialService.seedSyntheticData();
  const hash = CryptoService.hashPassword(PW);
  const now = new Date().toISOString();
  Database.insertBatch('_Users', ROSTER.map((p) => ({
    userId: p.userId, email: p.email, fullName: p.fullName, departmentId: p.departmentId, role: p.role,
    status: 'ACTIVE', authMode: 'both', passwordHash: p.noPassword ? '' : hash, lastLoginAt: '', createdAt: now, updatedAt: now
  })));
}

/** RPC helpers bound to Code.apiDispatch. */
function client(Code) {
  const call = (action, payload, token) => Code.apiDispatch(action, payload || {}, token);
  const ok = (action, payload, token) => {
    const res = call(action, payload, token);
    assert(res.success === true, `${action} failed: ${res.error} ${res.message}`);
    return res.data;
  };
  const denied = (action, payload, token, code) => {
    const res = call(action, payload, token);
    assert(res.success === false, `${action} should have been rejected`);
    if (code) assert.strictEqual(res.error, code, `${action} returned ${res.error}: ${res.message}`);
    return res;
  };
  const login = (email, password) => ok('auth.login', { email, password: password || PW }).token;
  return { call, ok, denied, login };
}

// A minimal valid PNG (1x1, transparent), plus helpers to build test images of any size.
const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function pngOfSize(bytes) {
  const head = Buffer.from(TINY_PNG_BASE64, 'base64');
  const out = Buffer.alloc(Math.max(bytes, head.length));
  head.copy(out);
  return out.toString('base64');
}

module.exports = { PW, ROSTER, loadServer, seedCompany, client, TINY_PNG_BASE64, pngOfSize };
