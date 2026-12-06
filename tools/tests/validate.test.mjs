// Tests for tools/validate: every check must catch what it is for, on a small throwaway repository.
// Fake secrets and IDs are assembled at runtime, so this file never trips the scanner itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../validate/cli.mjs';
import { REGISTRY_STATUS, affectedApps } from '../validate/lib/schema.mjs';

const FAKE_ID = '1' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1eF3hJ5kL7nP'; // 43 chars, mixed case + digits, like a Drive ID

function manifest(edit = (m) => m) {
  const env = (e) => ({ enabled: true, status: 'not-configured', scriptIdSecret: `DEMO_APP_${e}_SCRIPT_ID`, deploymentIdSecret: `DEMO_APP_${e}_DEPLOYMENT_ID` });
  return edit({
    schemaVersion: 1,
    environments: {
      dev: { githubEnvironment: 'dev', account: null, data: 'synthetic', requiresApproval: false, branches: ['develop'] },
      demo: { githubEnvironment: 'demo', account: null, data: 'synthetic', requiresApproval: false, branches: ['develop', 'main'] },
      live: { githubEnvironment: 'live', account: 'live@example.com', data: 'production', requiresApproval: true, branches: ['main'] },
      template: { githubEnvironment: 'template', account: 'templates@example.com', data: 'none', requiresApproval: true, branches: ['main'], source: 'approved-release' },
    },
    sharedInfrastructure: ['deployment/manifests/apps.json'],
    apps: {
      'demo-app': {
        name: 'Demo App', path: 'apps/demo-app', srcDir: 'src', enabled: true, version: '1.0.0', status: 'active', layout: 'standard', secretPrefix: 'DEMO_APP',
        tests: { run: ['node', '--test', 'tests/*.test.js'] }, dependencies: [], sharedPaths: [],
        environments: { dev: env('DEV'), demo: env('DEMO'), live: env('LIVE'), template: env('TEMPLATE') },
        template: { enabled: true, standalone: false, library: false, sheetCopy: true, blockers: [] },
      },
    },
  });
}

/** A minimal repository that passes every check; `files` adds or replaces files (null deletes one). */
function repo(files = {}, m = manifest()) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-'));
  const base = {
    'deployment/manifests/apps.json': JSON.stringify(m),
    'docs/migration/migration-registry.json': JSON.stringify({ schemaVersion: 1, updated: '2026-11-06', statusValues: REGISTRY_STATUS, migrations: [] }),
    'tools/validate/allowlist.json': JSON.stringify({ entries: [] }),
    'apps/demo-app/README.md': '# Demo',
    'apps/demo-app/docs/README.md': 'docs',
    'apps/demo-app/src/appsscript.json': JSON.stringify({ timeZone: 'Asia/Kolkata', runtimeVersion: 'V8' }),
    'apps/demo-app/src/Code.gs': 'function hello() { return "hi"; }\n',
    'apps/demo-app/tests/a.test.js': '// test\n',
    'apps/demo-app/app.config.json': JSON.stringify({ id: 'demo-app', version: '1.0.0', srcDir: 'src' }),
    'apps/demo-app/config/defaults.json': JSON.stringify({ app: 'demo-app', settings: { TEST_MODE: 'TRUE', LIMIT: '10' } }),
    'apps/demo-app/config/dev.json': JSON.stringify({ environment: 'dev', data: 'synthetic', allowRealSends: false, settings: { TEST_MODE: 'TRUE' } }),
    'apps/demo-app/config/demo.json': JSON.stringify({ environment: 'demo', data: 'synthetic', allowRealSends: false, settings: {} }),
    'apps/demo-app/config/live.json': JSON.stringify({ environment: 'live', data: 'production', allowRealSends: true, settings: {} }),
  };
  for (const [rel, content] of Object.entries({ ...base, ...files })) {
    if (content === null) continue;
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}

function check(root, ...args) {
  const lines = [];
  const code = run([...args, '--root', root], (l) => lines.push(l));
  return { code, out: lines.join('\n') };
}

test('a well-formed repository passes every check', () => {
  const r = check(repo(), 'all');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /0 error\(s\), 0 warning\(s\)/);
});

test('manifest: the architecture decisions are enforced', () => {
  const cases = [
    [(m) => ((m.environments.live.account = 'someone@example.com'), m), /must be live@example\.com/],
    [(m) => ((m.environments.template.account = 'live@example.com'), m), /must be templates@example\.com/],
    [(m) => ((m.environments.live.requiresApproval = false), m), /requiresApproval must be true \(decision #11\)/],
    [(m) => ((m.environments.live.branches = ['develop']), m), /LIVE ships approved releases from main only/],
    [(m) => ((m.environments.demo.data = 'production'), m), /must be "synthetic" \(decision #8\)/],
    [(m) => (delete m.environments.template, m), /environments\.template is missing/],
    [(m) => ((m.environments.template.source = 'develop'), m), /approved-release/],
  ];
  for (const [edit, want] of cases) {
    const r = check(repo({}, manifest(edit)), 'manifest');
    assert.equal(r.code, 1, 'expected a failure for ' + want);
    assert.match(r.out, want);
  }
});

test('manifest: secret fields hold names, never IDs, and names follow the convention', () => {
  const withId = check(repo({}, manifest((m) => ((m.apps['demo-app'].environments.live.scriptIdSecret = FAKE_ID), m))), 'manifest');
  assert.equal(withId.code, 1);
  assert.match(withId.out, /looks like a Script\/Drive ID/);
  const badName = check(repo({}, manifest((m) => ((m.apps['demo-app'].environments.dev.scriptIdSecret = 'DEV_ID'), m))), 'manifest');
  assert.match(badName.out, /must be named DEMO_APP_DEV_SCRIPT_ID/);
  const unknownDep = check(repo({}, manifest((m) => ((m.apps['demo-app'].dependencies = ['nope']), m))), 'manifest');
  assert.match(unknownDep.out, /dependency "nope" is not another app/);
});

test('registry: statuses, lifecycle rules and the archive-after-acceptance rule', () => {
  const entry = {
    application: 'Demo App', slug: 'demo-app', sourceRepository: 'https://github.com/o/r', sourceVisibility: 'private', sourceBranch: 'main', sourceCommit: null,
    sourcePath: null, targetDirectory: 'apps/demo-app', migrationStatus: 'pending', migrationMethod: 'undecided', securityAuditStatus: 'not-started', testStatus: 'not-run',
    devStatus: 'not-configured', demoStatus: 'not-configured', liveCompatibilityStatus: 'not-assessed', rollbackStatus: 'not-prepared', legacyRepositoryStatus: 'active',
    approvalStatus: 'not-requested', migrationDate: null, importDate: null, records: null, blockers: [], notes: 'n',
  };
  const reg = (m) => ({ 'docs/migration/migration-registry.json': JSON.stringify({ schemaVersion: 1, updated: '2026-11-06', statusValues: REGISTRY_STATUS, migrations: [m] }) });
  assert.equal(check(repo(reg(entry)), 'registry').code, 0);
  assert.match(check(repo(reg({ ...entry, testStatus: 'green' })), 'registry').out, /testStatus "green" is not one of/);
  assert.match(check(repo(reg({ ...entry, migrationStatus: 'accepted', migrationDate: '2026-11-06' })), 'registry').out, /accepted migration needs approvalStatus = approved/);
  assert.match(check(repo(reg({ ...entry, legacyRepositoryStatus: 'archived' })), 'registry').out, /must not be archived before the migration is accepted/);
  assert.match(check(repo(reg({ ...entry, migrationStatus: 'imported' })), 'registry').out, /records the exact source commit/);
  const drift = { 'docs/migration/migration-registry.json': JSON.stringify({ schemaVersion: 1, updated: '2026-11-06', statusValues: { migrationStatus: ['pending'] }, migrations: [] }) };
  assert.match(check(repo(drift), 'registry').out, /statusValues must equal REGISTRY_STATUS/);
});

test('apps: unregistered projects, stray folders and missing standard files are caught', () => {
  assert.match(check(repo({ 'other/src/appsscript.json': '{}' }), 'apps').out, /other\/src\/appsscript\.json: Apps Script project not registered/);
  assert.match(check(repo({ 'apps/stray/README.md': 'x' }), 'apps').out, /apps\/stray: folder under apps\/ is not in the manifest/);
  assert.match(check(repo({ 'apps/demo-app/config/live.json': null }), 'apps').out, /config\/live\.json is missing/);
  assert.match(check(repo({ 'apps/demo-app/app.config.json': JSON.stringify({ id: 'demo-app', version: '2.0.0', srcDir: 'src' }) }), 'apps').out, /version 2\.0\.0 differs from the manifest/);
  assert.match(check(repo({ 'apps/demo-app/tests/a.test.js': null }), 'apps').out, /test pattern tests\/\*\.test\.js matches no files/);
  const utcDay = check(repo({ 'apps/demo-app/src/Index.html': '<script>const today = new Date().toISOString().slice(0, 10);</script>' }), 'apps');
  assert.match(utcDay.out, /src\/Index\.html:1: a calendar date taken from toISOString\(\) is the UTC day/);
});

test('env: DEV/DEMO never send for real, settings must be known, secrets and IDs stay out', () => {
  const real = check(repo({ 'apps/demo-app/config/dev.json': JSON.stringify({ environment: 'dev', data: 'synthetic', allowRealSends: true, settings: {} }) }), 'env');
  assert.match(real.out, /"allowRealSends" must be false outside LIVE/);
  const unknown = check(repo({ 'apps/demo-app/config/demo.json': JSON.stringify({ environment: 'demo', data: 'synthetic', allowRealSends: false, settings: { NEW_KEY: '1' } }) }), 'env');
  assert.match(unknown.out, /settings\.NEW_KEY is not a key in defaults\.json/);
  const secret = check(repo({ 'apps/demo-app/config/defaults.json': JSON.stringify({ app: 'demo-app', settings: { API_KEY: '' } }) }), 'env');
  assert.match(secret.out, /settings\.API_KEY looks like a secret/);
  const id = check(repo({ 'apps/demo-app/config/live.json': JSON.stringify({ environment: 'live', data: 'production', allowRealSends: true, settings: {}, spreadsheetId: FAKE_ID }) }), 'env');
  assert.match(id.out, /IDs go in deployment targets or GitHub secrets/);
});

test('secrets: credentials, forbidden files, data files and personal data fail; allowlisting is explicit', () => {
  const key = '-----BEGIN ' + 'PRIVATE KEY-----\nabc\n';
  assert.match(check(repo({ 'apps/demo-app/src/key.gs': key }), 'secrets').out, /a private key .*\[private-key\]/);
  assert.match(check(repo({ 'apps/demo-app/.clasp.json': '{}' }), 'secrets').out, /\[clasp-project-file\]/);
  assert.match(check(repo({ 'apps/demo-app/.env': 'A=1' }), 'secrets').out, /\[env-file\]/);
  assert.equal(check(repo({ 'apps/demo-app/.env.example': 'A=' }), 'secrets').code, 0);
  assert.match(check(repo({ 'apps/demo-app/data/leads.csv': 'name,email' }), 'secrets').out, /\[data-file\]/);
  assert.match(check(repo({ 'apps/demo-app/deployments/live.json': '{}' }), 'secrets').out, /\[deployment-target\]/);

  const people = Array.from({ length: 30 }, (_, i) => `person${i}@company${i}.in`).join('\n');
  assert.match(check(repo({ 'apps/demo-app/tests/people.txt': people }), 'secrets').out, /30 distinct real-looking e-mail addresses/);
  const reserved = Array.from({ length: 30 }, (_, i) => `person${i}@shop${i}.example`).join('\n');
  assert.equal(check(repo({ 'apps/demo-app/tests/people.txt': reserved }), 'secrets').code, 0, 'reserved domains are fine');

  const allow = (entries) => ({ 'tools/validate/allowlist.json': JSON.stringify({ entries }) });
  const ok = check(repo({ 'apps/demo-app/tests/people.txt': people, ...allow([{ path: 'apps/demo-app/tests/people.txt', rules: ['personal-data'], reason: 'invented', reviewed: '2026-11-06' }]) }), 'secrets');
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /1 allowlisted finding/);
  const stale = check(repo(allow([{ path: 'nowhere.txt', rules: ['*'], reason: 'old', reviewed: '2026-11-06' }])), 'secrets');
  assert.match(stale.out, /matched nothing; remove it/);
  const noReason = check(repo(allow([{ path: 'x', rules: ['*'] }])), 'secrets');
  assert.match(noReason.out, /needs path, rules, reason and a reviewed date/);
});

test('templates: environment IDs in source fail; blockers become errors only when publishing', () => {
  const pinned = check(repo({ 'apps/demo-app/src/Config.gs': `var SHEET = SpreadsheetApp.openById('${FAKE_ID}');\n` }), 'templates');
  assert.equal(pinned.code, 1);
  assert.match(pinned.out, /a copy would point at that environment/);
  const blocked = manifest((m) => ((m.apps['demo-app'].template.blockers = ['not verified']), m));
  assert.equal(check(repo({}, blocked), 'templates').code, 0);
  const publish = check(repo({}, blocked), 'templates', '--publish', 'demo-app');
  assert.equal(publish.code, 1);
  assert.match(publish.out, /template not publishable: not verified/);
  assert.match(publish.out, /environments\.template status is not-configured/);
});

test('deps: lockfile drift, a root "type": "module" and scripts pointing at missing files fail', () => {
  const pkg = JSON.stringify({ dependencies: { xlsx: '^0.18.5' }, scripts: { go: 'node scripts/missing.js' } });
  const lock = JSON.stringify({ lockfileVersion: 3, packages: { '': { dependencies: { xlsx: '^0.18.4' } } } });
  const r = check(repo({ 'apps/demo-app/package.json': pkg, 'apps/demo-app/package-lock.json': lock, 'package.json': JSON.stringify({ type: 'module' }) }), 'deps');
  assert.match(r.out, /out of sync with package\.json for xlsx/);
  assert.match(r.out, /script "go" runs scripts\/missing\.js, which does not exist/);
  assert.match(r.out, /"type": "module" at the root/);
  assert.match(check(repo({ 'apps/demo-app/package.json': pkg.replace('scripts/missing.js', 'x.js') }), 'deps').out, /no package-lock\.json/);
});

test('changed apps: own folder, shared paths, dependents, and shared infrastructure', () => {
  const m = manifest((x) => {
    x.apps.b = { ...x.apps['demo-app'], path: 'apps/b', dependencies: ['demo-app'], sharedPaths: [] };
    x.apps.c = { ...x.apps['demo-app'], path: 'apps/c', dependencies: [], sharedPaths: ['tools/localindex/'] };
    return x;
  });
  assert.deepEqual(affectedApps(m, ['apps/demo-app/src/Code.gs']).apps, ['demo-app', 'b']);
  assert.deepEqual(affectedApps(m, ['tools/localindex/runtime.js']).apps, ['c']);
  assert.deepEqual(affectedApps(m, ['apps/b/README.md']).apps, ['b']);
  assert.deepEqual(affectedApps(m, ['docs/CHANGES.md']).apps, []);
  const infra = affectedApps(m, ['deployment/manifests/apps.json']);
  assert.equal(infra.all, true);
  assert.deepEqual(infra.apps.sort(), ['b', 'c', 'demo-app']);
});

test('gumroad: products match the manifest and the apps; listed means checked; listings stay public-safe', () => {
  const products = (p) => ({ 'deployment/gumroad/products.json': JSON.stringify({ schemaVersion: 1, products: p }) });
  const good = { version: '1.0.0', automations: null, status: 'listing drafted', listing: 'deployment/gumroad/listings/demo-app.md' };
  const listing = (text) => ({ 'deployment/gumroad/listings/demo-app.md': text });
  const ok = check(repo({ ...products({ 'demo-app': good }), ...listing('# Demo App\n\nPlain words: no dashes.\n') }), 'gumroad');
  assert.equal(ok.code, 0, ok.out);
  assert.equal(check(repo(), 'gumroad').code, 0, 'no products.json, nothing to check');

  const bad = (p, files = listing('# Demo\n')) => check(repo({ ...products({ 'demo-app': { ...good, ...p } }), ...files }), 'gumroad').out;
  assert.match(bad({ version: '0.9.0' }), /version 0\.9\.0 differs from the manifest's 1\.0\.0/);
  assert.match(bad({ automations: 3 }), /automations 3 differs from the app's APP_AUTOMATIONS \(null\)/);
  assert.match(bad({ status: 'on sale' }), /status must be one of/);
  assert.match(bad({ status: 'gumroad draft' }, {}), /listings\/demo-app\.md is missing/, 'a Gumroad draft needs its listing');
  assert.match(bad({ category: 'Business & Money' }), /category must be a Gumroad category path/);
  assert.equal(check(repo({ ...products({ 'demo-app': { ...good, category: 'business-and-money/accounting' } }), ...listing('# Demo\n') }), 'gumroad').code, 0);
  assert.match(bad({ status: 'listed' }), /status "listed" needs "checked"/);
  const listed = (checked) => check(repo({ ...products({ 'demo-app': { ...good, status: 'listed', checked } }), ...listing('# Demo\n') }), 'gumroad');
  const fine = listed({ date: '2026-11-20', version: '1.0.0' });
  assert.equal(fine.code, 0, fine.out);
  assert.match(fine.out, /0 warning/);
  assert.match(listed('2026-11-20').out, /checked must be null or \{ "date": "YYYY-MM-DD", "version": "x\.y\.z" \}/);
  const stale = listed({ date: '2026-11-20', version: '0.9.0' });
  assert.equal(stale.code, 0, 'a release after the check is a warning: buyers keep the checked version');
  assert.match(stale.out, /v1\.0\.0 has not been checked on a real copy \(checked covers v0\.9\.0\)/);
  assert.match(bad({}, {}), /deployment\/gumroad\/listings\/demo-app\.md is missing/);
  assert.match(check(repo({ ...products({ 'other-app': good }) }), 'gumroad').out, /is not an app in deployment\/manifests\/apps\.json/);
  const proto = manifest((m) => ((m.apps['demo-app'].status = 'prototype'), m));
  assert.match(check(repo({ ...products({ 'demo-app': good }), ...listing('# Demo\n') }, proto), 'gumroad').out, /only active apps are for sale/);

  // APP_AUTOMATIONS is counted from the app's own source.
  const autos = "const APP_AUTOMATIONS = [\n  {\n    id: 'a', schedule: 'daily'\n  },\n  {\n    id: 'b', schedule: 'weekly'\n  }\n];\n";
  assert.equal(check(repo({ 'apps/demo-app/src/AppAutomations.gs': autos, ...products({ 'demo-app': { ...good, automations: 2 } }), ...listing('# Demo\n') }), 'gumroad').code, 0);

  // Listings: the house copy rule and nothing that would give the paid edition away. Built at runtime.
  const dash = String.fromCharCode(0x2014);
  assert.match(bad({}, listing(`# Demo\n\nFast ${dash} and simple.\n`)), /listings\/demo-app\.md:3: an en or em dash/);
  assert.match(bad({}, listing('Buy: https://akhq.' + 'gumroad.com/l/' + 'demoapp\n')), /a Gumroad product link .*\[gumroad-link\]/);
  const key = ['A1B2C3D4', 'E5F60718', '293A4B5C', '6D7E8F90'].join('-');
  assert.match(bad({}, listing(`Key: ${key}\n`)), /a licence key .*\[licence-key\]/);
  assert.match(bad({}, listing(`Copy: https://docs.google.com/spreadsheets/d/${FAKE_ID}/copy\n`)), /a Google Script or Drive file ID .*\[environment-id\]/);
  assert.match(bad({}, { ...listing('# Demo\n'), 'deployment/gumroad/listings/stray.md': '# Stray\n' }), /stray\.md: is not the listing of a product/);
});
