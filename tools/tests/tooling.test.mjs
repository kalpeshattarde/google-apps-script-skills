// Tests for the release and client tooling (deployment/scripts, deployment/tooling). Local only: clasp is replaced by
// tools/tests/fixtures/fake-clasp.mjs, so nothing reaches Google. Fake IDs are assembled at runtime so this file
// never trips the secret scanner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPackage, REPO_ROOT } from '../../deployment/scripts/package-app.mjs';
import { createClientProject } from '../../deployment/scripts/create-client-project.mjs';
import { planAppDeploy, deployApp } from '../../deployment/scripts/deploy-app.mjs';
import { entry, readPackage } from '../../deployment/tooling/lib/package.mjs';
import { hashText } from '../../deployment/tooling/lib/common.mjs';
import { planBuild, writeBuild, recordOverride, acceptOverride } from '../../deployment/tooling/lib/build.mjs';
import { checkAccessRegister, validateApproval } from '../../deployment/tooling/lib/project.mjs';
import { installPackage } from '../../deployment/tooling/update-core.mjs';
import { checkProject } from '../../deployment/tooling/check.mjs';
import { deployProject } from '../../deployment/tooling/deploy.mjs';

const FAKE_CLASP = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fake-clasp.mjs');
const SCRIPT_ID = '1' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1eF3hJ5kL7nP';
const DEPLOYMENT_ID = 'AKfyc' + 'bX1yZ2wV3uT4sR5qP6oN7mL8kJ9iH0gF1eD2cB3aA4';
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');

/** A clean AKcelerateHQ Sales CRM package (dirty flag cleared: the test checkout may have unrelated local changes). */
function leadflowPackage() {
  const { pkg } = buildPackage({ appId: 'sales-crm', allowDirty: true });
  pkg.dirty = false;
  return pkg;
}
function writePkg(pkg) {
  const file = path.join(tmp('pkg-'), `${pkg.tag}.package.json`);
  fs.writeFileSync(file, JSON.stringify(pkg));
  return file;
}
/** The next release: one changed core file, an extra scope. */
function nextPackage(pkg, { version = '9.9.9', file = 'Index.html', scope = 'https://www.googleapis.com/auth/calendar' } = {}) {
  const next = JSON.parse(JSON.stringify(pkg));
  Object.assign(next, { version, tag: `${pkg.app}-v${version}` });
  next.files = next.files.map((f) => (f.path === file ? entry(f.path, f.content + '\n<!-- core change in ' + version + ' -->\n') : f));
  next.scopes = [...pkg.scopes, scope].sort();
  return next;
}
function newProject(pkg = leadflowPackage()) {
  const out = path.join(tmp('client-'), 'client-001-sales-crm');
  createClientProject({ packageFile: writePkg(pkg), clientId: 'CLIENT-001', clientName: 'Example Traders', plan: 'middle', out, repoOwner: 'akhq-example', repoName: 'client-001-sales-crm', today: '2026-11-06' });
  return out;
}
function approve(root, version) {
  fs.writeFileSync(path.join(root, 'RELEASE_APPROVAL.json'), JSON.stringify({ version, approved_by: 'Operations head, Example Traders', approved_on: '2026-11-05', evidence: 'Email of 2026-11-05, subject "Approve AKcelerateHQ Sales CRM"', recorded_by: 'akhq-dev' }));
}
function fakeClasp() {
  const rec = path.join(tmp('clasp-'), 'calls.jsonl');
  return { cmd: { argv: [process.execPath, FAKE_CLASP], shell: false }, rec, calls: () => (fs.existsSync(rec) ? fs.readFileSync(rec, 'utf8').trim().split('\n').map(JSON.parse) : []) };
}
function withEnv(vars, fn) {
  const old = {};
  for (const [k, v] of Object.entries(vars)) {
    old[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

test('package: every file hashed, commit recorded, tampering detected, prototypes refused', () => {
  const pkg = leadflowPackage();
  assert.equal(pkg.tag, `sales-crm-v${pkg.version}`);
  assert.match(pkg.commit, /^[0-9a-f]{40}$/);
  assert.ok(pkg.files.some((f) => f.path === 'appsscript.json') && pkg.files.some((f) => f.path === 'Code.gs'));
  assert.ok(pkg.scopes.includes('https://www.googleapis.com/auth/spreadsheets.currentonly'));
  assert.ok(pkg.tooling.some((f) => f.path === 'lib/vendor/rules.mjs'), 'the scanner rules travel with the package');
  assert.ok(pkg.workflows.some((f) => f.path === 'deploy-client-production.yml'));
  assert.equal(readPackage(writePkg(pkg)).version, pkg.version);

  const tampered = JSON.parse(JSON.stringify(pkg));
  tampered.files[0].content += '// sneaky';
  assert.throws(() => readPackage(writePkg(tampered)), /does not match its SHA-256/);
  const unsafe = JSON.parse(JSON.stringify(pkg));
  unsafe.files[0] = entry('../evil.gs', 'x');
  assert.throws(() => readPackage(writePkg(unsafe)), /unsafe or missing path/);

  assert.match(buildPackage({ appId: 'marketing-planner', allowDirty: true }).problems.join('\n'), /prototype/);
  assert.equal(buildPackage({ appId: 'password-locker', allowDirty: true }).pkg.deployTool, 'apps/password-locker/tools/deploy.mjs');
});

test('create client project: template + core + tooling, outside the master repository only', () => {
  const root = newProject();
  for (const f of ['project.config.json', 'core/RELEASE.json', 'core/src/Code.gs', 'tooling/check.mjs', 'tooling/lib/vendor/rules.mjs', '.github/workflows/deploy-client-production.yml', 'ACCESS_REGISTER.json', 'custom/overrides.json', '.gitignore']) {
    assert.ok(fs.existsSync(path.join(root, f)), f + ' exists');
  }
  assert.ok(!fs.existsSync(path.join(root, 'PROJECT_CONFIG.example.json')), 'the example becomes project.config.json');
  const cfg = JSON.parse(read(root, 'project.config.json'));
  assert.equal(cfg.client_id, 'CLIENT-001');
  assert.equal(cfg.core_version, JSON.parse(read(root, 'core/RELEASE.json')).version);
  assert.ok(JSON.parse(read(root, 'ACCESS_REGISTER.json')).items.every((i) => i.created_on === '2026-11-06'));

  // The generated project checks itself with its vendored copy of the rules (a separate process, outside the master repo).
  const r = spawnSync(process.execPath, ['tooling/check.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);

  const pkgFile = writePkg(leadflowPackage());
  assert.throws(() => createClientProject({ packageFile: pkgFile, clientId: 'CLIENT-002', clientName: 'X', plan: 'middle', out: path.join(REPO_ROOT, 'clients', 'acme') }), /never live inside the master repository/);
  assert.throws(() => createClientProject({ packageFile: pkgFile, clientId: 'CLIENT-002', clientName: 'X', plan: 'middle', out: root }), /already has files/);
  assert.throws(() => createClientProject({ packageFile: pkgFile, clientId: 'acme', clientName: 'X', plan: 'middle', out: path.join(tmp('c-'), 'x') }), /CLIENT-001/);
  const dirty = { ...leadflowPackage(), dirty: true };
  assert.throws(() => createClientProject({ packageFile: writePkg(dirty), clientId: 'CLIENT-002', clientName: 'X', plan: 'master', out: path.join(tmp('c-'), 'x') }), /uncommitted changes/);
});

test('build: custom files are added; same-name files need a declared override; hidden overrides are refused', () => {
  const root = newProject();
  fs.mkdirSync(path.join(root, 'custom/src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'custom/src/ClientReports.gs'), 'function clientWeeklyReport_() { return 1; }\n');
  let plan = planBuild(root);
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.added, ['ClientReports.gs']);
  writeBuild(root, plan);
  assert.ok(fs.existsSync(path.join(root, 'build/ClientReports.gs')) && fs.existsSync(path.join(root, 'build/Code.gs')));

  fs.writeFileSync(path.join(root, 'custom/src/Index.html'), '<p>client</p>');
  assert.match(planBuild(root).errors.join('\n'), /same name as a core file/);
  fs.rmSync(path.join(root, 'custom/src/Index.html'));
  recordOverride(root, 'Index.html', 'Client header');
  plan = planBuild(root);
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.replaced, ['Index.html']);

  fs.writeFileSync(path.join(root, 'custom/src/Sneaky.gs'), 'function api(route) { return null; }\n');
  assert.match(planBuild(root).errors.join('\n'), /both define "api"/);
  fs.rmSync(path.join(root, 'custom/src/Sneaky.gs'));

  fs.appendFileSync(path.join(root, 'core/src/Code.gs'), '\n// hand edit\n');
  assert.match(planBuild(root).errors.join('\n'), /edited by hand/);
});

test('update core: replaces core and tooling only, reports new permissions, stops on changed overrides', () => {
  const pkg = leadflowPackage();
  const root = newProject(pkg);
  recordOverride(root, 'Index.html', 'Client header');
  fs.appendFileSync(path.join(root, 'custom/src/Index.html'), '<!-- client -->');
  const customBefore = hashText(read(root, 'custom/src/Index.html'));
  fs.writeFileSync(path.join(root, 'tooling/stale.txt'), 'old');

  const next = nextPackage(pkg);
  const r = installPackage(root, next);
  assert.equal(r.to, '9.9.9');
  assert.deepEqual(r.diff.changed, ['Index.html']);
  assert.deepEqual(r.scopes.added, ['https://www.googleapis.com/auth/calendar']);
  assert.deepEqual(r.review, ['Index.html']);
  assert.match(r.buildErrors.join('\n'), /core changed Index\.html since it was overridden/);
  assert.equal(hashText(read(root, 'custom/src/Index.html')), customBefore, 'custom/ is never touched');
  assert.ok(!fs.existsSync(path.join(root, 'tooling/stale.txt')), 'tooling/ is replaced as a whole');
  assert.equal(JSON.parse(read(root, 'project.config.json')).core_version, '9.9.9');

  acceptOverride(root, 'Index.html');
  assert.deepEqual(planBuild(root).errors, []);

  assert.throws(() => installPackage(root, next), /already on/);
  assert.throws(() => installPackage(root, pkg), /older than the installed/);
  fs.appendFileSync(path.join(root, 'core/src/Code.gs'), '\n// hand edit\n');
  assert.throws(() => installPackage(root, nextPackage(next, { version: '10.0.0' })), /would lose those changes/);
  const other = { ...nextPackage(next, { version: '10.0.0' }), app: 'coaching-academy-manager', tag: 'coaching-academy-manager-v10.0.0' };
  assert.throws(() => installPackage(newProject(), other), /this repository is for sales-crm/);
});

test('production check: approval record for this exact version and a typed confirmation', () => {
  const root = newProject();
  const v = JSON.parse(read(root, 'project.config.json')).core_version;
  const go = (client, version) => checkProject(root, { forEnv: 'production', confirmClient: client, confirmVersion: version, now: '2026-11-06' }).errors.join('\n');
  assert.match(go('CLIENT-001', v), /approves version "", but core is/, 'the template ships a blank record');
  fs.rmSync(path.join(root, 'RELEASE_APPROVAL.json'));
  assert.match(go('CLIENT-001', v), /record the client's approval/);
  approve(root, '0.0.1');
  assert.match(go('CLIENT-001', v), /approves version "0\.0\.1"/);
  approve(root, v);
  assert.equal(go('CLIENT-001', v), '');
  assert.match(go('CLIENT-002', v), /this repository is CLIENT-001/);
  assert.match(go('CLIENT-001', '0.0.0'), /but core is/);
  assert.match(validateApproval({ version: v, approved_by: 'a@client-domain.in', approved_on: '2026-11-05', evidence: 'email' }, v).errors.join('\n'), /e-mail address/);
});

test('access register: secrets refused, expiry and rotation tracked, idle clasp logins flagged', () => {
  const base = { id: 'ACC-001', what: 'x', type: 'api-key', environment: 'production', owner: 'client', granted_to: 'Client admin', stored_in: 'Script Properties: RAZORPAY_KEY_SECRET', created_on: '2026-01-01', revoke_how: 'Provider dashboard > revoke', status: 'active' };
  const run = (items) => checkAccessRegister({ review_every_days: 90, last_reviewed: '2026-11-01', items }, { now: '2026-11-06' });
  assert.deepEqual(run([base]), { errors: [], warnings: [] });
  assert.match(run([{ ...base, expires_on: '2026-11-01' }]).errors.join('\n'), /expired on 2026-11-01 but is still marked active/);
  assert.match(run([{ ...base, expires_on: '2026-11-20' }]).warnings.join('\n'), /expires on 2026-11-20/);
  assert.match(run([{ ...base, rotate_by: '2026-11-10' }]).warnings.join('\n'), /due for rotation/);
  assert.match(run([{ ...base, value: 'abc' }]).errors.join('\n'), /never the secret/);
  assert.match(run([{ ...base, stored_in: 'key ' + 'sk-or-v1-' + 'a'.repeat(40) }]).errors.join('\n'), /OpenRouter/);
  assert.match(run([{ ...base, type: 'clasp-login', last_used_on: '2026-04-01' }]).warnings.join('\n'), /six months unused/);
  assert.match(run([{ ...base, status: 'revoked' }]).errors.join('\n'), /record revoked_on/);
  assert.equal(run([{ ...base, granted_to: 'dev@akceleratehq.com' }]).errors.length, 0, 'granted_to may name the account');
  assert.match(run([{ ...base, what: 'Owner: ravi@client-domain.in' }]).errors.join('\n'), /e-mail address/);
});

test('deploy (client): stages only build/, pushes, updates the same deployment, masks IDs in the log', () => {
  const root = newProject();
  writeBuild(root, planBuild(root));
  const fake = fakeClasp();
  const log = withEnv({ FAKE_CLASP_RECORD: fake.rec, SCRIPT_ID: SCRIPT_ID, DEPLOYMENT_ID: DEPLOYMENT_ID }, () =>
    deployProject(root, { env: 'test', claspCmd: fake.cmd, logFile: path.join(root, 'deployment-log.json') }));
  assert.equal(log.result, 'success');
  const calls = fake.calls();
  assert.deepEqual(calls.map((c) => c.command), ['push', 'update-deployment']);
  assert.deepEqual(calls[0].argv, ['push', '--force']);
  assert.equal(calls[0].clasp.scriptId, SCRIPT_ID, 'the staged .clasp.json targets this project only');
  assert.ok(calls[0].files.includes('Code.gs') && !calls[0].files.includes('BUILD.json'), 'only pushable files are staged');
  assert.equal(calls[1].argv[1], DEPLOYMENT_ID);
  assert.match(calls[1].argv[3], /^CLIENT-001 sales-crm v[\d.]+ \w+ \(test\)$/);
  const saved = read(root, 'deployment-log.json');
  assert.ok(!saved.includes(SCRIPT_ID) && !saved.includes(DEPLOYMENT_ID), 'the log never holds a full ID');

  const pushOnly = withEnv({ FAKE_CLASP_RECORD: fake.rec, SCRIPT_ID: SCRIPT_ID, DEPLOYMENT_ID: undefined }, () => deployProject(root, { env: 'test', claspCmd: fake.cmd }));
  assert.equal(pushOnly.result, 'pushed-only');
  const failed = withEnv({ FAKE_CLASP_RECORD: fake.rec, FAKE_CLASP_FAIL: 'push', SCRIPT_ID: SCRIPT_ID, DEPLOYMENT_ID: DEPLOYMENT_ID }, () => deployProject(root, { env: 'test', claspCmd: fake.cmd }));
  assert.equal(failed.result, 'failed');
  assert.equal(failed.steps.length, 1, 'stops at the first failure');
  const before = fake.calls().length;
  const dry = withEnv({ SCRIPT_ID: SCRIPT_ID, DEPLOYMENT_ID: DEPLOYMENT_ID }, () => deployProject(root, { env: 'test', dryRun: true, claspCmd: fake.cmd }));
  assert.equal(dry.result, 'dry-run');
  assert.equal(fake.calls().length, before, 'a dry run never calls clasp');

  assert.throws(() => withEnv({ SCRIPT_ID: 'nope' }, () => deployProject(root, { env: 'test', claspCmd: fake.cmd })), /no valid Script ID/);
  assert.throws(() => withEnv({ SCRIPT_ID: SCRIPT_ID }, () => deployProject(root, { env: 'production', confirmClient: 'CLIENT-001', claspCmd: fake.cmd })), /production deployment refused/);
  assert.throws(() => withEnv({ SCRIPT_ID: SCRIPT_ID }, () => deployProject(root, { env: 'staging', claspCmd: fake.cmd })), /--env must be one of/);
  const cfg = JSON.parse(read(root, 'project.config.json'));
  cfg.core_version = '9.9.9';
  fs.writeFileSync(path.join(root, 'project.config.json'), JSON.stringify(cfg));
  assert.throws(() => withEnv({ SCRIPT_ID: SCRIPT_ID }, () => deployProject(root, { env: 'test', claspCmd: fake.cmd })), /run node tooling\/build\.mjs again/);
});

test('deploy (master): one app to DEV only when configured; never LIVE, never apps with their own tool', () => {
  assert.throws(() => planAppDeploy({ appId: 'sales-crm', env: 'dev' }), /"not-configured"/);
  assert.throws(() => planAppDeploy({ appId: 'sales-crm', env: 'live' }), /DEV and DEMO only/);
  assert.throws(() => planAppDeploy({ appId: 'password-locker', env: 'dev' }), /deploys with its own tool/);
  assert.throws(() => planAppDeploy({ appId: 'nope', env: 'dev' }), /unknown app/);

  // A throwaway repository where demo-app's DEV is configured.
  const root = tmp('master-');
  const env = (status) => ({ enabled: true, status, scriptIdSecret: 'DEMO_APP_DEV_SCRIPT_ID' });
  const manifest = { apps: { 'demo-app': { name: 'Demo', path: 'apps/demo-app', srcDir: 'src', enabled: true, version: '1.2.3', secretPrefix: 'DEMO_APP', environments: { dev: env('configured'), demo: env('not-configured') } } } };
  fs.mkdirSync(path.join(root, 'deployment/manifests'), { recursive: true });
  fs.writeFileSync(path.join(root, 'deployment/manifests/apps.json'), JSON.stringify(manifest));
  fs.mkdirSync(path.join(root, 'apps/demo-app/src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'apps/demo-app/src/appsscript.json'), '{"runtimeVersion":"V8"}');
  fs.writeFileSync(path.join(root, 'apps/demo-app/src/Code.gs'), 'function hello() {}\n');
  fs.writeFileSync(path.join(root, 'apps/demo-app/src/README.md'), 'not pushed');
  assert.equal(planAppDeploy({ root, appId: 'demo-app', env: 'dev' }).prefix, 'DEMO_APP');
  const fake = fakeClasp();
  const log = withEnv({ FAKE_CLASP_RECORD: fake.rec }, () => deployApp({ root, appId: 'demo-app', env: 'dev', environ: { SCRIPT_ID: SCRIPT_ID, DEPLOYMENT_ID: DEPLOYMENT_ID }, claspCmd: fake.cmd }));
  assert.equal(log.result, 'success');
  assert.deepEqual(fake.calls()[0].files, ['Code.gs', 'appsscript.json'], 'README.md is not pushed');
  assert.match(fake.calls()[1].argv[3], /^demo-app v1\.2\.3 \S+ \(dev\)$/);
  assert.throws(() => planAppDeploy({ root, appId: 'demo-app', env: 'demo' }), /"not-configured"/);
});
