/**
 * The in-app security self-test (src/TestRunner.gs: crypto, RBAC, ACL and negative authorization),
 * run on the in-memory database. Each self-test check is reported as its own test.
 */
const { test } = require('node:test');
const assert = require('assert');
const { loadServer } = require('./lib/fixture');

loadServer();
Database.initDatabase();
DepartmentService.seedDefaultDepartments();
SettingsService.initSettings();

const report = TestRunner.runAllTests();

test('the self-test runs all 9 checks', () => {
  assert.strictEqual(report.totalTests, 9);
});

report.tests.forEach((t) => {
  test('self-test: ' + t.name, () => {
    assert.strictEqual(t.status, 'PASSED', t.error || '');
  });
});

test('the self-test leaves no temporary accounts behind', () => {
  assert.strictEqual(Database.query('_Users').length, 0);
});
