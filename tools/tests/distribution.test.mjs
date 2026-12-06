// Tests for the client-distribution checks (tools/validate/lib/distribution.mjs): the client registry, the client
// template, "no client projects inside the master repository", and the app lists in workflow files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../validate/cli.mjs';
import { REPO_ROOT } from '../validate/lib/core.mjs';
import { TEMPLATE_DIR, TEMPLATE_REQUIRED } from '../validate/lib/distribution.mjs';

const FAKE_ID = '1' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1eF3hJ5kL7nP';

const client = (edit = (c) => c) =>
  edit({
    client_id: 'CLIENT-001', label: 'Example (fictional)', application: 'demo-app', plan: 'middle',
    repository: { ownership: 'akceleratehq', owner: 'akhq-example', name: 'client-001-demo', transfer: 'never' },
    environments: {
      test: { github_environment: 'test', secret_prefix: 'TEST', google_owner: 'client', status: 'configured' },
      production: { github_environment: 'production', secret_prefix: 'PRODUCTION', google_owner: 'client', status: 'not-configured' },
    },
    deployed_version: { test: '1.0.0', production: null },
    last_release: { version: '1.0.0', status: 'deployed-test', date: '2026-11-06' },
    relationship: { status: 'active', maintenance: true, access_revoked_on: null },
    notes: '',
  });

/** A throwaway repository with one app, the real client template, and the given registry and extra files. */
function repo({ clients = [client()], files = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  const env = (e) => ({ enabled: true, status: 'not-configured', scriptIdSecret: `DEMO_APP_${e}_SCRIPT_ID` });
  const manifest = {
    schemaVersion: 1,
    environments: {},
    sharedInfrastructure: [],
    apps: { 'demo-app': { name: 'Demo', path: 'apps/demo-app', srcDir: 'src', enabled: true, version: '1.0.0', status: 'active', layout: 'standard', secretPrefix: 'DEMO_APP', tests: { none: 'x' }, dependencies: [], sharedPaths: [], environments: { dev: env('DEV'), demo: env('DEMO'), live: env('LIVE'), template: env('TEMPLATE') }, template: { enabled: false, standalone: false, library: false, sheetCopy: false, blockers: [] } } },
  };
  const base = {
    'deployment/manifests/apps.json': JSON.stringify(manifest),
    'deployment/manifests/clients.example.json': JSON.stringify({ schemaVersion: 1, clients }),
    'clients/README.md': '# Clients',
  };
  for (const f of TEMPLATE_REQUIRED) base[`${TEMPLATE_DIR}/${f}`] = fs.readFileSync(path.join(REPO_ROOT, TEMPLATE_DIR, f), 'utf8');
  // The real template uses sales-crm; this fixture's manifest only has demo-app.
  base[`${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`] = base[`${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`].replace('"sales-crm"', '"demo-app"');
  for (const [rel, content] of Object.entries({ ...base, ...files })) {
    if (content === null) continue;
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}
const check = (root, ...names) => {
  const lines = [];
  const code = run([...names, '--root', root], (l) => lines.push(l));
  return { code, out: lines.join('\n') };
};

test('clients: the real template and a valid registry pass', () => {
  const r = check(repo(), 'clients', 'workflows');
  assert.equal(r.code, 0, r.out);
});

test('clients: plan rules, client-owned production, no IDs, no personal data, revocation on exit', () => {
  const cases = [
    [(c) => ((c.repository.transfer = 'after-acceptance'), c), /Middle Plan: AKcelerateHQ keeps the repository/],
    [(c) => ((c.plan = 'master'), (c.repository.transfer = 'never'), c), /Master Plan: the repository is transferred/],
    [(c) => ((c.environments.production.google_owner = 'akceleratehq'), c), /production Google assets are owned by the client/],
    [(c) => ((c.notes = FAKE_ID), c), /looks like a Script\/Drive ID/],
    [(c) => ((c.notes = 'scriptId: ' + FAKE_ID), c), /Google Script or Drive file ID/],
    [(c) => ((c.notes = 'contact ravi@client-domain.in'), c), /e-mail address/],
    [(c) => ((c.relationship.status = 'ended'), c), /records access_revoked_on/],
    [(c) => ((c.application = 'nope'), c), /not in deployment\/manifests\/apps\.json/],
    [(c) => ((c.client_id = 'ACME'), c), /CLIENT-001/],
  ];
  for (const [edit, want] of cases) {
    const r = check(repo({ clients: [client(edit)] }), 'clients');
    assert.equal(r.code, 1, 'expected a failure for ' + want);
    assert.match(r.out, want);
  }
  assert.match(check(repo({ clients: [client(), client()] }), 'clients').out, /appears twice/);
  const longName = check(repo({ clients: [client((c) => ((c.repository.name = 'client-012-coaching-academy-manager'), c))] }), 'clients');
  assert.equal(longName.code, 0, 'a long lowercase repository name is a slug, not a Google ID\n' + longName.out);
});

test('clients: real client projects and generated folders never live in the master repository', () => {
  assert.match(check(repo({ files: { 'clients/acme-leadflow/project.config.json': '{}' } }), 'clients').out, /a real client project is its own private repository/);
  assert.match(check(repo({ files: { [`${TEMPLATE_DIR}/core/src/Code.gs`]: 'x' } }), 'clients').out, /must not be in the template/);
  assert.match(check(repo({ files: { [`${TEMPLATE_DIR}/HANDOVER_CHECKLIST.md`]: null } }), 'clients').out, /template file is missing/);
});

test('workflows: app pick-lists must match the manifest; secrets are never pasted into shell commands', () => {
  const wf = (opts) => `on:\n  workflow_dispatch:\n    inputs:\n      app:\n        type: choice\n        options: [${opts}]\n`;
  assert.equal(check(repo({ files: { '.github/workflows/x.yml': wf('demo-app') } }), 'workflows').code, 0);
  assert.match(check(repo({ files: { '.github/workflows/x.yml': wf('demo-app, ghost') } }), 'workflows').out, /remove: ghost/);
  assert.match(check(repo({ files: { '.github/workflows/x.yml': wf('') } }), 'workflows').out, /add: demo-app/);
  const echo = "steps:\n  - run: echo '${{ secrets.CLASPRC_JSON }}' > ~/.clasprc.json\n";
  assert.match(check(repo({ files: { '.github/workflows/y.yml': echo } }), 'workflows').out, /pasted straight into a shell command/);
});
