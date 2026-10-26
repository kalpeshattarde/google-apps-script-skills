// tools/create-app.mjs: every blueprint produces a project that loads, sets up and serves its
// pages on the in-memory fakes, with only the files, tables and OAuth scopes its pages need.
// Run: node --test tests/create-app.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadGs } from './lib/load-gs.mjs';
import { BLUEPRINTS, planApp, writeApp, normalize, projectFiles } from '../tools/lib/create-app.mjs';
import { pageActions } from '../tools/lib/kit-graph.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-apps-'));
after(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows locks */ } });
const SCOPE = (s) => 'https://www.googleapis.com/auth/' + s;

/** The generated project's .gs files, in a given order, loaded like Apps Script does. */
function loadApp(dir, order = (a) => a) {
  const files = fs.readdirSync(path.join(dir, 'src')).filter(f => f.endsWith('.gs')).map(f => path.join(dir, 'src', f));
  return loadGs(order(files), { activeUser: () => 'owner@example.com' });
}

test('the AI copilot page brings AiTools.gs, AiClient.gs, their scope and key — and loads in any order', () => {
  const plan = planApp({ blueprint: 'starter', name: 'Copilot Demo', pages: ['AiCopilot', 'Customers'], home: 'AiCopilot' });
  const names = plan.integrations.map(f => path.basename(f));
  assert.ok(names.includes('AiTools.gs') && names.includes('AiClient.gs'), names.join(', '));
  assert.ok(plan.scopes.includes(SCOPE('script.external_request')));
  assert.ok(plan.properties.required.includes('ANTHROPIC_API_KEY'));
  assert.match(plan.appRoutesCode, /function aiTools_\(/);
  const dir = path.join(tmp, 'copilot');
  const written = writeApp(plan, dir, { date: '2026-10-21' });
  assert.ok(written.includes('AGENTS.md') && written.includes('CLAUDE.md'));
  assert.match(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), /\.agents\/skills\/gas-\*\//);
  assert.ok(loadApp(dir, (f) => [...f].reverse()));
  const { run } = loadApp(dir);
  run('setupDatabase()');
  // No AGENT_TABLES allowlist in this app yet: a clear setup error, not an invented answer.
  const res = JSON.parse(JSON.stringify(run("api('ai.chat', { message: 'How many customers?' })")));
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'CONFIG');
});

// clasp create-script pulls its own appsscript.json and Code.gs into the folder it runs in (clasp 3.4.1 source), so the
// README must never have it run inside the project (that would replace the generated manifest: scopes, time zone, web app).
test('README: the clasp project is created in an empty folder next to the app, never over src/', () => {
  const plan = planApp({ blueprint: 'starter', name: 'Club "Desk"' });
  const readme = projectFiles(plan, { date: '2026-10-26' }).find(f => f.to === 'README.md').content;
  assert.match(readme, /in an empty folder next to this one/);
  assert.match(readme, /`mkdir \.\.\/club-desk-script`, then `cd \.\.\/club-desk-script`, then `clasp create-script --type sheets --title "Club Desk"`/);
  assert.match(readme, /paste the `scriptId` from `\.\.\/club-desk-script\/\.clasp\.json`/);
  assert.doesNotMatch(readme, /create-script[^\n]*--rootDir/, 'create-script must not target src/');
  assert.equal(JSON.parse(projectFiles(plan).find(f => f.to === '.clasp.json.example').content).rootDir, 'src');
});

for (const bp of BLUEPRINTS) {
  test(`blueprint ${bp.id}: generated project loads in any order, sets up, and serves every page with its branding`, () => {
    const plan = planApp({ blueprint: bp.id, name: 'Demo ' + bp.id, company: 'Demo Example Ltd', color: '#7c3aed', locale: 'en-US', currency: 'USD', timeZone: 'America/New_York' });
    const dir = path.join(tmp, bp.id);
    const written = writeApp(plan, dir, { date: '2026-10-19' });
    assert.ok(written.includes('src/appsscript.json') && written.includes('README.md') && written.includes('tests/app.test.mjs'));

    const reversed = loadApp(dir, (f) => [...f].reverse());
    assert.ok(reversed, 'no top-level cross-file references');
    const { run, state } = loadApp(dir, (f) => [...f].sort((a, b) => (a.length * 31 % 7) - (b.length * 31 % 7)));
    run('setupDatabase()');

    // Exactly the chosen pages, each answering, each action resolving to a route.
    assert.deepEqual(JSON.parse(JSON.stringify(run('Object.keys(KIT_PAGES)'))), bp.pages);
    state.htmlFiles = new Set(bp.pages.map(p => 'Page' + p));
    for (const spec of plan.specs) {
      for (const action of pageActions(spec)) assert.equal(run(`!!getRoute_(${JSON.stringify(action)})`), true, `${spec.name}: ${action} has a route`);
      const out = run(`doGet({ parameter: { page: ${JSON.stringify(spec.name)} } })`);
      assert.equal(state.lastTemplate.name, 'Page' + spec.name);
      assert.equal(out.title, spec.title + ' · Demo ' + bp.id);
      const boot = JSON.parse(state.lastTemplate.bootJson);
      assert.deepEqual([boot.brand.companyName, boot.brand.color, boot.brand.currency, boot.auth.mode], ['Demo Example Ltd', '#7c3aed', 'USD', bp.auth]);
    }
    run('doGet({ parameter: {} })');
    assert.equal(state.lastTemplate.name, 'Page' + bp.home, 'APP.HOME_PAGE opens without ?page=');

    // Every module's tables exist; only the planned tables do.
    assert.equal(run('kitModules_().every(m => (m.tables || []).every(t => !!SCHEMAS[t]))'), true);
    assert.deepEqual(JSON.parse(JSON.stringify(run('Object.keys(SCHEMAS)'))), plan.tables);

    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'src/appsscript.json'), 'utf8'));
    assert.equal(manifest.timeZone, 'America/New_York');
    assert.deepEqual(manifest.oauthScopes, plan.scopes);
    assert.equal(manifest.webapp.executeAs, 'USER_DEPLOYING');
    assert.equal(manifest.webapp.access, bp.auth === 'google' ? 'DOMAIN' : 'ANYONE_ANONYMOUS');
    const app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
    assert.equal(app.blueprint, bp.id);
  });
}

test('scopes follow the pages: no Calendar, Drive or URL Fetch unless a page needs them', () => {
  const starter = planApp({ blueprint: 'starter', name: 'S' }).scopes;
  for (const s of ['calendar', 'drive', 'script.external_request']) assert.ok(!starter.includes(SCOPE(s)), 'starter has no ' + s);
  assert.ok(planApp({ blueprint: 'crm', name: 'C' }).scopes.includes(SCOPE('calendar')), 'CRM books appointments');
  assert.ok(planApp({ blueprint: 'approvals', name: 'A' }).scopes.includes(SCOPE('drive')), 'file uploads');
  const custom = planApp({ blueprint: 'starter', name: 'S', pages: ['Customers', 'Users', 'Settings'], standalone: true });
  assert.ok(custom.scopes.includes(SCOPE('spreadsheets')) && !custom.scopes.includes(SCOPE('spreadsheets.currentonly')), 'standalone uses openById');
  assert.ok(custom.properties.optional.includes('SPREADSHEET_ID'));
  assert.equal(custom.options.home, 'Customers');
});

test('options are validated and the target folder is protected', () => {
  const bad = (o, re) => assert.throws(() => normalize(Object.assign({ blueprint: 'starter', name: 'App' }, o)), re);
  bad({ name: '' }, /--name is required/);
  bad({ name: '<script>' }, /no < >/);
  bad({ color: 'red' }, /#rrggbb/);
  bad({ logo: 'http://example.com/logo.png' }, /https/);
  bad({ locale: 'english' }, /language tag/);
  bad({ currency: 'rupees' }, /ISO 4217/);
  bad({ timeZone: 'Mars/Base' }, /IANA/);
  bad({ auth: 'password', access: 'DOMAIN' }, /ANYONE_ANONYMOUS/);
  bad({ pages: ['Nope'] }, /Unknown page/);
  bad({ blueprint: 'nope' }, /Unknown blueprint/);
  const plan = planApp({ blueprint: 'starter', name: 'Folder Test' });
  const dir = path.join(tmp, 'occupied');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'keep me');
  assert.throws(() => writeApp(plan, dir), /not empty/);
  writeApp(plan, dir, { force: true });
  assert.equal(fs.readFileSync(path.join(dir, 'notes.txt'), 'utf8'), 'keep me', '--force never deletes other files');
  assert.throws(() => writeApp(plan, path.join(ROOT, 'generated-app')), /outside the kit folder/);
});

test('a generated app runs its own tests (tests/app.test.mjs + copied tests/lib)', () => {
  const dir = path.join(tmp, 'own-tests');
  writeApp(planApp({ blueprint: 'portal', name: 'Own Tests Portal', auth: 'both' }), dir);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT; // otherwise the nested runner reports to this one instead of printing
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pass 4/);
});

test('deploy-app: validates project manifest, generates .claspignore, and executes dry run', async () => {
  const { runDeployWizard, validateProjectDirectory, ensureClaspIgnore } = await import('../tools/deploy-app.mjs');

  const testDir = path.join(tmp, 'deploy-target');
  fs.mkdirSync(testDir, { recursive: true });

  // 1. Fails without appsscript.json
  const invalidVal = validateProjectDirectory(testDir);
  assert.equal(invalidVal.ok, false);
  assert.match(invalidVal.error, /Missing appsscript\.json/);

  // 2. Add appsscript.json
  fs.writeFileSync(path.join(testDir, 'appsscript.json'), JSON.stringify({ timeZone: 'America/New_York' }), 'utf8');
  const validVal = validateProjectDirectory(testDir);
  assert.equal(validVal.ok, true);

  // 3. ensureClaspIgnore
  const ign = ensureClaspIgnore(testDir, false);
  assert.equal(ign.created, true);
  assert.ok(fs.existsSync(path.join(testDir, '.claspignore')));

  // 4. Run deploy wizard in dry-run mode
  const res = runDeployWizard({
    dir: testDir,
    title: 'Deployment Test App',
    type: 'sheets',
    dryRun: true,
    push: true,
    silent: true
  });

  assert.equal(res.success, true);
  assert.equal(res.type, 'sheets');
  assert.ok(res.logs.some(l => l.includes('Deployment setup complete')));
});

const OWN_TABLES = [
  { name: 'WorkOrders', fields: [{ name: 'num', type: 'autonumber', prefix: 'WO-', digits: 4 }, { name: 'title', type: 'string', required: true }, { name: 'customerEmail', type: 'email' }, { name: 'priority', type: 'enum', values: ['Low', 'High'] },
    { name: 'due', type: 'date' }, { name: 'cost', type: 'money' }, { name: 'done', type: 'boolean' }, { name: 'photo', type: 'image' }], ownRows: 'customerEmail' },
  { name: 'Vehicles', fields: [{ name: 'plate', type: 'string', unique: true }, { name: 'phone', type: 'phone' }, { name: 'site', type: 'url' }], access: { read: 'editor', write: 'admin', delete: 'admin' } }
];

test('own tables: written into Schemas.gs with the kit\'s field flags; the generated app tests them', () => {
  const dir = path.join(tmp, 'own-tables');
  const plan = planApp({ blueprint: 'starter', name: 'Field Ops', tables: OWN_TABLES });
  assert.deepEqual(plan.tables.slice(-2), ['WorkOrders', 'Vehicles']);
  writeApp(plan, dir);
  const schemas = fs.readFileSync(path.join(dir, 'src/Schemas.gs'), 'utf8');
  assert.match(schemas, /  WorkOrders: \{\n    key: 'id',\n    access: \{ read: 'viewer', write: 'editor', delete: 'admin', ownRows: \{ field: 'customerEmail', role: 'customer', ops: \['read'\] \} \},/);
  assert.match(schemas, /      num: \{ type: 'autonumber', prefix: 'WO-' \},/);
  assert.match(schemas, /      photo: \{ type: 'image' \},/);
  assert.match(schemas, /      priority: \{ type: 'enum', values: \['Low', 'High'\] \},/);
  assert.match(schemas, /      plate: \{ type: 'string', unique: true \},/);
  assert.match(schemas, /      archivedAt: \{ type: 'datetime', readOnly: true \}/);
  const { run } = loadGs(['src/Config.gs', ...plan.backend.filter(f => !f.endsWith('Config.gs')).map(f => 'src/' + path.basename(f)), 'src/Schemas.gs'].map(f => path.join(dir, f)), { activeUser: () => 'owner@example.com' });
  assert.deepEqual(JSON.parse(run('JSON.stringify(Object.keys(SCHEMAS.Vehicles.fields))')), ['id', 'plate', 'phone', 'site', 'createdAt', 'updatedAt', 'archivedAt']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8')).ownTables.map(t => t.name), ['WorkOrders', 'Vehicles']);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /your own tables: setupDatabase makes their sheets; an admin adds and lists a row/);
  assert.match(r.stdout, /pass 5/);
});

test('advanced options: own tables get pages, pages get settings and order, kit files are added; the generated app tests it all', () => {
  const dir = path.join(tmp, 'advanced');
  const plan = planApp({ blueprint: 'starter', name: 'Field Ops', add: ['I18n', 'EventBus', 'Stripe'],
    tables: [{ name: 'WorkOrders', page: true, ownRows: 'customerEmail', ownWrite: true, fields: [{ name: 'title', type: 'string', required: true, max: 80 },
      { name: 'customerEmail', type: 'email' }, { name: 'hours', type: 'number', min: 0, max: 24, default: 1 }, { name: 'status', type: 'enum', values: ['Open', 'Done'], default: 'Open' }] }],
    pages: ['WorkOrders', 'Customers', 'Users', 'Settings', 'Logs', 'Notifications'], home: 'WorkOrders',
    pageSettings: { Customers: { title: 'Clients', minRole: 'editor' }, WorkOrders: { title: 'Jobs', section: 'Work' } } });
  writeApp(plan, dir);
  const has = (f) => fs.existsSync(path.join(dir, f));
  assert.ok(has('src/RecordsPage.html') && has('src/I18n.gs') && has('src/EventBus.gs') && has('src/Stripe.gs') && has('src/Http.gs'), 'generic page and added files copied');
  const reg = fs.readFileSync(path.join(dir, 'src/KitPages.gs'), 'utf8');
  assert.match(reg, /const KIT_PAGES = \{\n  WorkOrders: \{ file: 'RecordsPage', title: 'Jobs', section: 'Work', icon: 'list', minRole: 'viewer', table: 'WorkOrders' \},\n  Customers: \{ file: 'PageCustomers', title: 'Clients', section: 'Records', icon: 'users', minRole: 'editor' \},/);
  const schemas = fs.readFileSync(path.join(dir, 'src/Schemas.gs'), 'utf8');
  assert.match(schemas, /ownRows: \{ field: 'customerEmail', role: 'customer', ops: \['read', 'write'\] \}/);
  assert.match(schemas, /      title: \{ type: 'string', required: true, max: 80 \},/);
  assert.match(schemas, /      hours: \{ type: 'number', min: 0, max: 24, default: 1 \},/);
  assert.match(schemas, /      status: \{ type: 'enum', values: \['Open', 'Done'\], default: 'Open' \},/);
  assert.match(fs.readFileSync(path.join(dir, 'src/Config.gs'), 'utf8'), /^  HOME_PAGE: 'WorkOrders'/m);
  const app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
  assert.deepEqual([app.pages[0], app.added, app.pageSettings.Customers], ['WorkOrders', ['EventBus', 'I18n', 'Stripe'], { title: 'Clients', minRole: 'editor' }]);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pass 5/);
});

test('field options reach the generated app: labels, help, list columns, server-only fields, formats (escaped, whole value) and page icons', () => {
  const dir = path.join(tmp, 'field-options');
  const tables = [{ name: 'Sites', page: true, fields: [
    { name: 'name', type: 'string', required: true, label: 'Site "name"', help: 'Where it is: O\'Brien\'s \\ office', list: true },
    { name: 'pin', type: 'string', required: true, pattern: '[0-9]{6}', patternMessage: 'Six digits', example: '411001', label: 'PIN', list: true },
    { name: 'code', type: 'string', pattern: '[A-Z]{2}\\d{2}\'?' }, // a backslash and a quote: must stay a string in Schemas.gs
    { name: 'secret', type: 'string', hidden: true, default: 'internal' },
    { name: 'score', type: 'integer', readOnly: true },
    { name: 'notes', type: 'text', example: 'Gate code at the back' }] }];
  const plan = planApp({ blueprint: 'starter', name: 'Field Ops', tables, pages: ['Sites', 'Users'], pageSettings: { Sites: { icon: 'box' }, Users: { icon: 'settings' } } });
  writeApp(plan, dir);
  const schemas = fs.readFileSync(path.join(dir, 'src/Schemas.gs'), 'utf8');
  assert.match(schemas, /      pin: \{ type: 'string', required: true, pattern: new RegExp\('\^\(\?:\[0-9\]\{6\}\)\$'\), patternMessage: 'Six digits', label: 'PIN', example: '411001', list: true \},/);
  assert.match(schemas, /      secret: \{ type: 'string', default: 'internal', hidden: true, readOnly: true \},/);
  assert.match(schemas, /      score: \{ type: 'integer', readOnly: true \},/);
  const reg = fs.readFileSync(path.join(dir, 'src/KitPages.gs'), 'utf8');
  assert.match(reg, /  Sites: \{ file: 'RecordsPage', title: 'Sites', section: 'Records', icon: 'box',/);
  assert.match(reg, /  Users: \{ file: 'PageUsers', title: '[^']+', section: '[^']+', icon: 'settings',/);

  const files = ['src/Config.gs'].concat(plan.backend.filter(f => !f.endsWith('Config.gs')).concat(plan.modules, plan.integrations).map(f => 'src/' + path.basename(f)), ['src/Schemas.gs', 'src/AppRoutes.gs', 'src/KitPages.gs']);
  const { run } = loadGs(files.map(f => path.join(dir, f)), { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const api = (action, payload) => JSON.parse(run('JSON.stringify(api(' + JSON.stringify(action) + ', ' + JSON.stringify(payload) + '))'));
  const wrong = api('records.create', { table: 'Sites', record: { name: 'A', pin: '4110011' } });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.error.details.pin, 'Six digits', 'the whole value must match, with the field\'s message');
  assert.equal(api('records.create', { table: 'Sites', record: { name: 'A', pin: '411001', code: 'ab12' } }).error.details.code, 'Invalid format.');
  const made = api('records.create', { table: 'Sites', record: { name: 'A', pin: '411001', code: "AB12'", secret: 'from a page', score: 99 } });
  assert.equal(made.ok, true, JSON.stringify(made.error));
  assert.ok(!('secret' in made.data) && made.data.score === null, 'a page can neither read nor set server-only fields');
  assert.equal(run(`Db.get('Sites', ${JSON.stringify(made.data.id)}).secret`), undefined, 'hidden from every read');
  assert.equal(run(`Db.rows_('Sites').records[0].secret`), 'internal', 'the default is stored');
  const schema = api('records.schema', { table: 'Sites' }).data;
  const by = Object.fromEntries(schema.fields.map(f => [f.name, f]));
  assert.ok(!by.secret, 'hidden fields are not described to pages');
  assert.deepEqual([by.name.label, by.name.help, by.name.list, by.pin.label, by.pin.example, by.pin.list, by.score.readOnly, by.notes.example],
    ['Site "name"', 'Where it is: O\'Brien\'s \\ office', true, 'PIN', '411001', true, true, 'Gate code at the back']);

  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pass 5/);
});

test('links between tables reach the generated app: ref fields in Schemas.gs, the linked kit table set up, and the app\'s tests seed a target', () => {
  const dir = path.join(tmp, 'links');
  const plan = planApp({ blueprint: 'starter', name: 'Field Links', pages: ['Customers', 'Users'],
    tables: [{ name: 'WorkOrders', page: true, fields: [{ name: 'title', type: 'string', required: true }, { name: 'productId', type: 'ref', ref: 'Products', required: true, list: true },
      { name: 'siteId', type: 'ref', ref: 'Sites', required: true }, { name: 'parentId', type: 'ref', ref: 'WorkOrders' }] },
    { name: 'Sites', page: true, fields: [{ name: 'name', type: 'string', required: true }] }] });
  assert.ok(plan.tables.includes('Products'), 'Products joins the plan because WorkOrders links to it');
  writeApp(plan, dir);
  const schemas = fs.readFileSync(path.join(dir, 'src/Schemas.gs'), 'utf8');
  assert.match(schemas, /      productId: \{ type: 'ref', required: true, ref: 'Products', list: true \},/);
  assert.match(schemas, /      parentId: \{ type: 'ref', ref: 'WorkOrders' \},/);
  assert.match(schemas, /^  Products: \{/m, 'the kit table definition is written too');
  const test = fs.readFileSync(path.join(dir, 'tests/app.test.mjs'), 'utf8');
  assert.match(test, /const LINK_TARGETS = \["Products","Sites","WorkOrders"\];/);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /your own tables: setupDatabase makes their sheets/);
});

test('sample rows reach the generated app: src/SampleRows.gs with the counts, a README step, and the app\'s tests fill the tables once', () => {
  const dir = path.join(tmp, 'samples');
  const plan = planApp({ blueprint: 'starter', name: 'Field Samples', pages: ['Customers', 'Users'],
    tables: [{ name: 'WorkOrders', page: true, samples: 6, fields: [{ name: 'title', type: 'string', required: true, unique: true, max: 6 },
      { name: 'siteId', type: 'ref', ref: 'Sites', required: true }, { name: 'productId', type: 'ref', ref: 'Products' }, { name: 'code', type: 'string', required: true, pattern: '[A-Z]{2}-[0-9]', example: 'WO-1' },
      { name: 'priority', type: 'enum', values: ['Low', 'High'], required: true }, { name: 'hours', type: 'number', min: 0, max: 8 }, { name: 'due', type: 'date' }, { name: 'contact', type: 'email' },
      { name: 'notes', type: 'text', min: 40, max: 60 }, { name: 'parentId', type: 'ref', ref: 'WorkOrders' }] },
    { name: 'Sites', samples: 3, fields: [{ name: 'name', type: 'string', required: true }, { name: 'zone', type: 'enum', values: ['North', 'South'], required: true, unique: true }] },
    { name: 'Vans', fields: [{ name: 'plate', type: 'string' }] },
    { name: 'Receipts', samples: 2, fields: [{ name: 'label', type: 'string', required: true }, { name: 'scan', type: 'image', required: true }] }] });
  writeApp(plan, dir);
  const code = fs.readFileSync(path.join(dir, 'src/SampleRows.gs'), 'utf8');
  assert.match(code, /^const SAMPLE_ROWS = \{\n  WorkOrders: 6,\n  Sites: 3,\n  Receipts: 2\n\};$/m, 'only the tables with sample rows');
  assert.ok(code.includes('function addSampleRows()'));
  assert.match(fs.readFileSync(path.join(dir, 'README.md'), 'utf8'), /run \*\*addSampleRows\*\* once \(`src\/SampleRows\.gs`\): WorkOrders 6, Sites 3, Receipts 2\./);
  const test = fs.readFileSync(path.join(dir, 'tests/app.test.mjs'), 'utf8');
  assert.match(test, /const SAMPLES = \[\["WorkOrders",6,true,false\],\["Sites",3,false,false\],\["Receipts",2,true,true\]\];/,
    'Sites has 2 choices for a unique required field; Receipts needs a real picture (sample rows make none)');
  assert.match(test, /const SAMPLE_SEED = \["Products"\];/);
  assert.match(test, /"src\/SampleRows\.gs"/);
  const env = Object.assign({}, process.env);
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/app.test.mjs'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /✔ sample rows: addSampleRows fills the empty tables with valid rows, once/);
  // without sample rows: no file, no step
  const none = projectFiles(planApp({ blueprint: 'starter', name: 'No Samples', tables: [{ name: 'Vans', fields: [{ name: 'plate', type: 'string' }] }] }));
  assert.ok(!none.some(f => f.to === 'src/SampleRows.gs'));
  assert.ok(!/addSampleRows/.test(none.find(f => f.to === 'README.md').content + none.find(f => f.to === 'tests/app.test.mjs').content));
});

test('create-app --answers and BRIEF.md: answers from JSON or a prompt, flags win, BRIEF.md is never overwritten', () => {
  const answers = path.join(tmp, 'field-ops-answers.json');
  fs.writeFileSync(answers, JSON.stringify({ format: 'gas-app-maker/1', blueprint: 'crm', name: 'Field Ops', company: 'Field Co', goal: 'Track every work order.', extras: ['chat'], tables: OWN_TABLES.slice(0, 1) }));
  const cli = (...a) => spawnSync(process.execPath, ['tools/create-app.mjs', ...a], { cwd: ROOT, encoding: 'utf8' });
  const dir = path.join(tmp, 'from-answers');
  let r = cli('--answers', answers, '--name', 'Field Ops Pro', '--out', dir);
  assert.equal(r.status, 0, r.stderr);
  const app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
  assert.equal(app.name, 'Field Ops Pro', 'the flag wins');
  assert.equal(app.blueprint, 'crm');
  assert.equal(app.company, 'Field Co');
  assert.deepEqual(app.ownTables.map(t => t.name), ['WorkOrders']);
  const brief = fs.readFileSync(path.join(dir, 'BRIEF.md'), 'utf8');
  assert.match(brief, /^\/gas:gas-app-blueprints\n\n# Field Ops Pro — project brief and build prompt/);
  assert.match(brief, /Written by `create-app` on \d{4}-\d{2}-\d{2} with this project/);
  assert.match(brief, /## 1\. Goal\n\nTrack every work order\./);
  assert.match(brief, /### WorkOrders \(your own table\)/);
  assert.match(brief, /\*\*Google Chat app\*\*/);
  assert.ok(brief.includes('node "' + ROOT.split(path.sep).join('/') + '/tools/gas-local.mjs" serve --project .'), 'kit tools by path');
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /`BRIEF\.md` \(written by create-app, when present\) is the brief for this app/);

  fs.writeFileSync(path.join(dir, 'BRIEF.md'), brief + '\nMy notes.\n');
  r = cli('--answers', answers, '--out', dir, '--force');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /kept your BRIEF\.md/);
  assert.match(fs.readFileSync(path.join(dir, 'BRIEF.md'), 'utf8'), /My notes\./);

  r = cli('--answers', path.join(dir, 'BRIEF.md'), '--dry-run'); // a prompt carries its answers
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Field Ops Pro — blueprint crm/);
  assert.match(r.stdout, /\(your own: WorkOrders\)/);
  r = cli('--answers', path.join(tmp, 'missing.json'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--answers: no file/);
  fs.writeFileSync(answers, JSON.stringify({ format: 'gas-app-maker/1', name: 'X', tables: [{ name: 'Customers', fields: [{ name: 'a' }] }] }));
  r = cli('--answers', answers, '--dry-run');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Table Customers: the kit already has a table with this name/);
});
