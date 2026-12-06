/**
 * Deployment targets and the deploy tool (dry run only: nothing is pushed). The source keeps
 * Deployment.gs blank; a target's IDs only ever appear in the git-ignored .deploy/ build.
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { ROOT, readTarget, deploymentSource } = require('../tools/lib/deployment');

const NAME = 'zz-test-target';
const TARGET_FILE = path.join(ROOT, 'deployments', NAME + '.json');
const SCRIPT_ID = '1TestScriptIdAbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
const SHEET_ID = '1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012';

const srcHash = () => {
  const h = crypto.createHash('sha256');
  fs.readdirSync(path.join(ROOT, 'src')).sort().forEach((f) => h.update(f + fs.readFileSync(path.join(ROOT, 'src', f))));
  return h.digest('hex');
};

test('src/Deployment.gs stays blank, so the source is the same for every company', () => {
  const text = fs.readFileSync(path.join(ROOT, 'src', 'Deployment.gs'), 'utf8');
  const ctx = vm.createContext({});
  vm.runInContext(text, ctx);
  assert.strictEqual(ctx.PASSLOCKER_DEPLOYMENT.SPREADSHEET_ID, '');
});

test('deploymentSource fills in a target and nothing else', () => {
  const text = fs.readFileSync(path.join(ROOT, 'src', 'Deployment.gs'), 'utf8');
  const filled = deploymentSource(text, { spreadsheetId: SHEET_ID });
  const ctx = vm.createContext({});
  vm.runInContext(filled, ctx);
  assert.strictEqual(ctx.PASSLOCKER_DEPLOYMENT.SPREADSHEET_ID, SHEET_ID);
  assert.strictEqual(filled.replace(JSON.stringify(SHEET_ID), "''"), text);
  assert.throws(() => deploymentSource('var X = 1;', { spreadsheetId: SHEET_ID }), /SPREADSHEET_ID/);
});

test('readTarget validates the target name and IDs', () => {
  assert.throws(() => readTarget('../escape'), /Name a deployment target/);
  assert.throws(() => readTarget('does-not-exist'), /No deployment target/);
  try {
    fs.writeFileSync(TARGET_FILE, JSON.stringify({ scriptId: 'short' }));
    assert.throws(() => readTarget(NAME), /scriptId/);
    fs.writeFileSync(TARGET_FILE, JSON.stringify({ scriptId: SCRIPT_ID, spreadsheetId: 'bad id!' }));
    assert.throws(() => readTarget(NAME), /spreadsheetId/);
  } finally {
    fs.rmSync(TARGET_FILE, { force: true });
  }
});

test('the deploy tool builds .deploy/<target>/ with the IDs filled in and leaves src/ untouched', () => {
  const before = srcHash();
  const out = path.join(ROOT, '.deploy', NAME);
  try {
    fs.writeFileSync(TARGET_FILE, JSON.stringify({ scriptId: SCRIPT_ID, spreadsheetId: SHEET_ID }));
    const res = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'deploy.mjs'), NAME, '--dry-run'], { encoding: 'utf8' });
    assert.strictEqual(res.status, 0, res.stderr);
    assert(/Dry run: nothing pushed/.test(res.stdout));
    const clasp = JSON.parse(fs.readFileSync(path.join(out, '.clasp.json'), 'utf8'));
    assert.deepStrictEqual(clasp, { scriptId: SCRIPT_ID, rootDir: 'src' });
    const built = fs.readdirSync(path.join(out, 'src')).sort();
    const source = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => /\.(gs|html)$/.test(f) || f === 'appsscript.json').sort();
    assert.deepStrictEqual(built, source);
    assert(fs.readFileSync(path.join(out, 'src', 'Deployment.gs'), 'utf8').includes(JSON.stringify(SHEET_ID)));
    assert.strictEqual(fs.readFileSync(path.join(out, 'src', 'Code.gs'), 'utf8'), fs.readFileSync(path.join(ROOT, 'src', 'Code.gs'), 'utf8'));
    assert.strictEqual(srcHash(), before, 'src/ is unchanged');
  } finally {
    fs.rmSync(TARGET_FILE, { force: true });
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('deployment targets and builds are ignored by git', () => {
  const ignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert(/^deployments\/\*\.json$/m.test(ignore) && /^!deployments\/example\.json$/m.test(ignore) && /^\.deploy\/$/m.test(ignore));
});
