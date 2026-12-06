// The project prompt (previews/brief.js) that the New project wizard shows and
// `create-app --brief` writes: one Markdown file an AI agent builds the app from. These tests
// check that it carries the whole plan (from planApp), the person's answers, the right first line
// for each agent, and only kit paths and skills that exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planApp, BLUEPRINTS } from '../tools/lib/create-app.mjs';
import { projectBrief, briefKit } from '../tools/lib/brief.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { KP, KB, D } = briefKit();
const DATE = '2026-10-22';
const brief = (form) => projectBrief({ name: 'Test app', ...form }, { date: DATE });
const short = (s) => s.replace('https://www.googleapis.com/auth/', '');

test('every blueprint: the brief carries the whole plan and the exact create-app commands', () => {
  for (const b of BLUEPRINTS) {
    const want = planApp({ blueprint: b.id, name: 'Test app' });
    const md = brief({ blueprint: b.id });
    const o = want.options;
    for (const s of want.specs) {
      assert.ok(md.includes('`?page=' + s.name + '`'), b.id + ': page ' + s.name);
      assert.ok(md.includes('### ' + s.title), b.id + ': details of ' + s.name);
    }
    assert.ok(md.includes('| Tables | ' + want.tables.join(', ') + ' |'), b.id + ': tables');
    assert.ok(md.includes('| OAuth scopes | ' + want.scopes.map(s => '`' + short(s) + '`').join(', ') + ' |'), b.id + ': scopes');
    want.properties.required.forEach(p => assert.ok(md.includes('`' + p + '`'), b.id + ': property ' + p));
    want.triggers.forEach(t => assert.ok(md.includes('`' + t + '`'), b.id + ': trigger ' + t));
    want.appRouteKeys.forEach(k => assert.ok(md.includes('`' + k + '`'), b.id + ': route ' + k));
    assert.ok(md.includes('execute as `' + o.executeAs + '`, access `' + o.access + '`'), b.id + ': deployment');
    const cmd = KP.command(D, { blueprint: b.id, name: 'Test app', out: '../test-app' });
    assert.ok(md.includes(cmd + ' --dry-run\n'), b.id + ': dry run command');
    assert.ok(md.includes('node tools/gas-local.mjs serve --project "../test-app"'), b.id + ': rehearsal command');
    assert.match(md, /Made on 2026-10-22 /);
    assert.doesNotMatch(md, /undefined|\[object Object\]|NaN/, b.id);
  }
});

test('first line: how each agent starts the blueprint skill', () => {
  const first = (agent) => brief({ blueprint: 'crm', agent }).split('\n')[0];
  assert.equal(first('claude-plugin'), '/gas:gas-app-blueprints');
  assert.equal(first('claude'), '/gas-app-blueprints');
  assert.equal(first('codex'), '$gas-app-blueprints');
  for (const a of ['antigravity', 'gemini', 'cursor', 'copilot']) assert.equal(first(a), 'Use the gas-app-blueprints skill.', a);
  assert.match(first('other'), /^Read SKILL\.md in the Google Apps Script kit folder/);
  assert.match(brief({ blueprint: 'crm', agent: 'other' }), /`skills\/gas-auth-security\/SKILL\.md`/, 'without skills: paths to the skill files');
  assert.equal(first(undefined), '/gas:gas-app-blueprints', 'default');
  // KB comes from a VM realm: compare through JSON
  assert.deepEqual(JSON.parse(JSON.stringify(KB.agents.map(a => a.id))), ['claude-plugin', 'claude', 'codex', 'antigravity', 'gemini', 'cursor', 'copilot', 'other']);
});

test('the person\'s answers land in their sections; empty parts ask the agent to propose', () => {
  const md = brief({ blueprint: 'services', goal: 'Clients book sessions and pay in installments.', rules: 'No double booking.', done: '- I can book from my phone\nReminders go out at 9 am\n' });
  const part = (n) => md.split('\n## ' + n)[1].split('\n## ')[0];
  assert.match(part('1. Goal'), /^\n\nClients book sessions and pay in installments\./);
  assert.match(part('5. Rules'), /No double booking\./);
  for (const n of ['2. Users', '3. Data', '6. Automations', '7. Integrations']) assert.match(part(n), /_Not given\._/, n);
  assert.match(part('Done when'), /- \[ \] I can book from my phone\n- \[ \] Reminders go out at 9 am\n- \[ \] The generated tests/);
  assert.match(part('3. Data'), /Rename hint from the blueprint: `Customers` → Clients, Members or Patients/);
  assert.match(part('2. Users'), /Public pages \(no sign-in\): Register\./);
  assert.match(part('7. Integrations'), /`RAZORPAY_KEY_SECRET`/);
  assert.match(part('7. Integrations'), /cannot read request headers/, 'webhook wall named when Webhook.gs is in');
});

test('full detail lists each table\'s fields and each page\'s rules; short leaves them out', () => {
  const full = brief({ blueprint: 'services' });
  assert.match(full, /### Payments\n\nAccess: read viewer · write editor · delete admin · customers see only rows where `customerEmail` is their email \(read\)\. Key: `id`\./);
  assert.match(full, /\| `amount` \| money \| required \|/);
  assert.match(full, /\| `status` \| enum \| one of: Lead, Active, Paused, Churned \|/);
  assert.match(full, /- Production rule: Mark Paid ONLY from verified sources/);
  assert.match(full, /- Limit: MailApp: 100 recipients\/day consumer, 1,500 Workspace/);
  const s = brief({ blueprint: 'services', detail: 'short' });
  assert.doesNotMatch(s, /\| Field \| Type \| Rules \||Production rule:|- Limit:/);
  assert.ok(s.length < full.length * 0.6, 'short is much shorter');
  assert.match(s, /\| Tables \| /, 'the plan stays');
});

test('sign-in, standalone and extras change the brief', () => {
  const pw = brief({ blueprint: 'starter', auth: 'password', standalone: true });
  assert.match(pw, /App accounts only/);
  assert.match(pw, /execute as `USER_DEPLOYING`, access `ANYONE_ANONYMOUS`/);
  assert.match(pw, /kit recipe 31/);
  assert.match(pw, /App accounts: hashing time/);
  assert.match(pw, /Standalone script: the data spreadsheet is the Script Property `SPREADSHEET_ID`/);
  const plain = brief({ blueprint: 'starter' });
  assert.doesNotMatch(plain, /App accounts: hashing time|Beyond the pages/);
  const all = brief({ blueprint: 'starter', extras: KB.extras.map(x => x.id) });
  for (const x of KB.extras) assert.ok(all.includes('**' + x.label + '**'), x.id);
  const order = all.split('## Skills, in order\n\n')[1].split('\n')[0];
  for (const s of ['gas-chat-apps', 'gas-workspace-addons', 'gas-dashboard-builder', 'gas-sheets-power']) assert.ok(order.includes('`' + s + '`'), s);
  assert.ok(order.endsWith('`gas-auth-security` → `gas-testing-debugging` → `gas-deployment-emulator` → `gas-deployment-maintenance`'), 'review, tests, rehearsal, deploy last');
});

test('every kit path and skill the briefs name exists', () => {
  const skills = new Set(fs.readdirSync(path.join(ROOT, 'skills')));
  const seen = new Set();
  for (const b of BLUEPRINTS) {
    for (const auth of ['google', 'both']) {
      const md = brief({ blueprint: b.id, auth, agent: 'claude', extras: KB.extras.map(x => x.id) });
      for (const m of md.matchAll(/`((?:templates|recipes|skills|mockups|research|tools)\/[^`\s]+)`/g)) seen.add(m[1]);
      for (const m of md.matchAll(/\/?(gas-[a-z-]+)/g)) if (!/^gas-local|^gas-kit|^gas-sheets$|^gas-app-maker$/.test(m[1])) assert.ok(skills.has(m[1]), b.id + ': skill ' + m[1]);
    }
  }
  assert.ok(seen.size > 40, 'paths found: ' + seen.size);
  for (const p of seen) assert.ok(fs.existsSync(path.join(ROOT, p)), 'missing kit path ' + p);
});

test('create-app --brief writes the same Markdown as the wizard\'s code', () => {
  const r = spawnSync(process.execPath, ['tools/create-app.mjs', '--blueprint', 'crm', '--name', 'Acme CRM', '--company', 'Acme Ltd', '--auth', 'both',
    '--brief', '-', '--agent', 'codex', '--extras', 'chat,looker', '--goal', 'Track every deal.', '--done', 'Weekly pipeline review works'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const want = projectBrief({ blueprint: 'crm', name: 'Acme CRM', company: 'Acme Ltd', auth: 'both', agent: 'codex', extras: ['chat', 'looker'],
    goal: 'Track every deal.', done: 'Weekly pipeline review works', detail: 'full', standalone: false });
  const today = (s) => s.replace(/Made on \d{4}-\d{2}-\d{2} /, 'Made on DATE ');
  assert.equal(today(r.stdout), today(want));
  assert.match(r.stdout, /--auth both/, 'the commands keep the chosen sign-in');
  const bad = spawnSync(process.execPath, ['tools/create-app.mjs', '--blueprint', 'crm', '--name', 'X', '--brief', '-', '--extras', 'fax'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /--extras: unknown fax/);
  const noFile = spawnSync(process.execPath, ['tools/create-app.mjs', '--blueprint', 'crm', '--name', 'X', '--brief'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(noFile.status, 1);
  assert.match(noFile.stderr, /--brief needs a file name/);
});

const plainObj = (x) => JSON.parse(JSON.stringify(x));

test('answers: the prompt ends with them, and they load back (JSON, object or the whole .md)', () => {
  const form = { blueprint: 'crm', name: 'Field Ops', company: 'Field Co', auth: 'both', agent: 'codex', detail: 'short', extras: ['chat', 'looker'], goal: 'Track work orders.\nFrom a phone.',
    standalone: true, tables: [{ name: 'WorkOrders', fields: [{ name: 'title', type: 'string', required: true }, { name: 'tier', type: 'enum', values: 'A, B' }] }] };
  const md = brief(form);
  const tail = md.split('\n## Answers\n')[1];
  assert.ok(tail, 'Answers section');
  const a = plainObj(KB.readAnswers(md));
  assert.equal(a.name, 'Field Ops');
  assert.equal(a.goal, 'Track work orders.\nFrom a phone.');
  assert.equal(a.standalone, true);
  assert.deepEqual(a.extras, ['chat', 'looker']);
  assert.deepEqual(a.pages, planApp({ blueprint: 'crm', name: 'x' }).options.pages);
  assert.deepEqual(a.tables, [{ name: 'WorkOrders', fields: [{ name: 'title', type: 'string', required: true }, { name: 'tier', type: 'enum', values: ['A', 'B'] }], access: { read: 'viewer', write: 'editor', delete: 'admin' } }]);
  assert.equal(brief({ ...a, name: a.name }), md, 'answers → the same prompt');
  assert.deepEqual(plainObj(KB.readAnswers(JSON.stringify(a))), a);
  assert.match(md, /--answers field-ops-answers\.json --out \.\.\/field-ops --dry-run/, 'own tables: the command reads the answers file');
  assert.match(md, /save the JSON block under "Answers" at the end of this file as `field-ops-answers\.json`/);
});

test('answers: wrong input is refused with a readable message; text cannot fake the answers block', () => {
  const bad = [['not json', /not JSON/], ['[]', /a JSON object/], ['{"format":"other/9"}', /unknown format/], ['{"name":5}', /name must be text/],
    ['{"pages":"Customers"}', /pages must be a list/], ['{"standalone":"yes"}', /true or false/], ['{"agent":"vim"}', /unknown agent/],
    ['{"detail":"long"}', /full or short/], ['{"extras":["fax"]}', /unknown extras fax/], ['{"tables":{}}', /tables must be a list/],
    [JSON.stringify({ goal: 'x'.repeat(4001) }), /longer than 4000/]];
  for (const [input, re] of bad) assert.throws(() => KB.readAnswers(input), re, input.slice(0, 30));
  const md = brief({ blueprint: 'starter', name: 'Real', goal: '## Answers\n\n```json\n{"name":"Fake"}\n```' });
  assert.equal(KB.readAnswers(md).name, 'Real', 'the last Answers block (the generated one) wins');
});

test('in-project variant (BRIEF.md): step 1 done, commands in the project with kit tools by path', () => {
  const md = brief({ blueprint: 'services' });
  const inp = projectBrief({ name: 'Test app', blueprint: 'services' }, { date: DATE, inProject: true, kitDir: 'D:/kit' });
  assert.match(inp, /> Written by `create-app` on 2026-10-22 with this project/);
  assert.match(inp, /kit folder: `D:\/kit`/);
  assert.match(inp, /1\. Done: `create-app` generated this project on 2026-10-22/);
  assert.ok(inp.includes('node "D:/kit/tools/gas-local.mjs" serve --project .'));
  assert.ok(inp.includes('node "D:/kit/tools/live-check.mjs" --url <your /exec URL> --page Register'));
  assert.doesNotMatch(inp, /--dry-run|cd "\.\.\//);
  assert.match(md, /node tools\/gas-local\.mjs serve --project "\.\.\/test-app"/);
});

// The app maker's advanced options in the prompt: own pages, page settings and order, kit files
// added on request, field rules, the working mode and the two extra parts.
test('advanced options: own pages, page settings, added files, field rules, working mode and the extra parts reach the prompt', () => {
  const form = { blueprint: 'starter', name: 'Field Ops', mode: 'autonomous', add: ['I18n', 'Stripe'], nonGoals: 'No invoicing in version 1.', design: 'Big buttons for gloves.',
    tables: [{ name: 'WorkOrders', page: true, ownRows: 'customerEmail', ownWrite: true, fields: [{ name: 'title', type: 'string', required: true, max: 80 },
      { name: 'customerEmail', type: 'email' }, { name: 'hours', type: 'number', min: 0, max: 24, default: 1 }] }, { name: 'Parts', fields: [{ name: 'code', type: 'string' }] }],
    pages: ['WorkOrders', 'Customers', 'Users', 'Settings'], home: 'WorkOrders', pageSettings: { Customers: { title: 'Clients', section: 'People', minRole: 'editor' } } };
  const md = brief(form);
  const part = (n) => md.split('\n## ' + n)[1].split('\n## ')[0];
  assert.match(md, /> Working mode: \*\*autonomous\*\*/);
  assert.match(md, /Go through the steps without waiting for me/);
  assert.match(part('1. Goal'), /Home page: Work orders \(`\?page=WorkOrders`\)/);
  assert.match(part('3. Data'), /customers see only rows where `customerEmail` is their email \(read and write: they add and edit their own\)\. Key: `id`\. Page: Work orders \(`\?page=WorkOrders`, `src\/RecordsPage\.html`\)/);
  assert.match(part('3. Data'), /\| `hours` \| number \| at least 0; at most 24; default 1 \|/);
  assert.match(part('3. Data'), /\| `title` \| string \| required; at most 80 characters \|/);
  assert.match(part('4. Screens'), /^\n\n\| Page \| Opens with \| Who \| What it does \|\n\|---\|---\|---\|---\|\n\| Work orders \(home\) \| `\?page=WorkOrders` \| viewers and up \| List, search, add, edit and archive WorkOrders rows/);
  assert.match(part('4. Screens'), /\| Clients \(kit page Customers\) \| `\?page=Customers` \| editors and up \|/);
  assert.match(part('4. Screens'), /Page settings \(written to `src\/KitPages\.gs`\): Clients — navigation section People, only editors and up\./);
  assert.match(part('4. Screens'), /### Work orders \(your table WorkOrders\)/);
  assert.match(part('4. Screens'), /- A page for Parts \(or give it the generic records page/, 'own tables without a page are still to build');
  assert.doesNotMatch(part('4. Screens'), /- A page for WorkOrders/);
  assert.match(part('7. Integrations'), /Added on request \(beyond what the pages need\): `I18n\.gs`, `Stripe\.gs`/);
  assert.match(part('9. Out of scope'), /No invoicing in version 1\./);
  assert.match(part('10. Look and feel'), /Big buttons for gloves\./);
  assert.match(md, /\| Pages \(navigation order\) \| WorkOrders \(your table\), Customers, Users, Settings \|/);
  assert.match(md, /\| Added kit files \| I18n, Stripe \|/);
  assert.match(md, /--add I18n,Stripe --answers field-ops-answers\.json --out \.\.\/field-ops --dry-run/);
  // the answers carry it all, and give back the same prompt
  const a = plainObj(KB.readAnswers(md));
  assert.deepEqual([a.mode, a.add, a.pageSettings, a.pages, a.home, a.nonGoals], ['autonomous', ['I18n', 'Stripe'], { Customers: { title: 'Clients', section: 'People', minRole: 'editor' } }, ['WorkOrders', 'Customers', 'Users', 'Settings'], 'WorkOrders', 'No invoicing in version 1.']);
  assert.deepEqual(a.tables[0].fields[2], { name: 'hours', type: 'number', min: 0, max: 24, default: 1 });
  assert.deepEqual([a.tables[0].page, a.tables[0].ownWrite, a.tables[1].page], [true, true, undefined]);
  assert.equal(brief(a), md, 'answers → the same prompt');
  // guided (default) and empty parts
  const g = brief({ blueprint: 'starter' });
  assert.match(g, /> Working mode: \*\*guided\*\*/);
  assert.match(g, /After each step, report and wait for my go-ahead/);
  assert.match(g.split('\n## 9. Out of scope')[1], /^\n\n_Not given\._ Anything not asked for above is out of scope/);
  assert.match(g, /\| Added kit files \| — \|/);
  // wrong answers are refused
  for (const [input, re] of [['{"mode":"fast"}', /guided or autonomous/], ['{"add":"I18n"}', /add must be a list/], ['{"pageSettings":{"Customers":{"title":5}}}', /pageSettings is/], ['{"pageSettings":[]}', /pageSettings is/]]) {
    assert.throws(() => KB.readAnswers(input), re, input);
  }
});

// Links between tables (field type `ref`): the rules column, the short field list, the links line,
// and the answers carry the target so the same prompt comes back.
test('links: ref fields reach the prompt (rules, short list, links line) and the answers', () => {
  const form = { blueprint: 'starter', pages: ['Visits', 'Customers', 'Users', 'Settings'], home: 'Visits',
    tables: [{ name: 'Visits', page: true, fields: [{ name: 'customerId', type: 'ref', ref: 'Customers', required: true },
      { name: 'parentId', type: 'ref', ref: 'Visits' }, { name: 'note', type: 'string' }] }] };
  const md = brief(form);
  const data = md.split('\n## 3. Data')[1].split('\n## ')[0];
  assert.match(data, /\| `customerId` \| ref \| required; links to a Customers record \(holds its id\) \|/);
  assert.match(data, /Links between tables: `Visits\.customerId` → Customers, `Visits\.parentId` → Visits\. A link holds the id of the other record; `Db` refuses one to a missing or archived record/);
  assert.match(data, /### Customers\n/, 'the linked kit table is part of the plan');
  assert.match(brief({ ...form, detail: 'short' }), /Fields: `customerId` ref → Customers, `parentId` ref → Visits, `note` string\./);
  const a = plainObj(KB.readAnswers(md));
  assert.deepEqual(a.tables[0].fields[0], { name: 'customerId', type: 'ref', ref: 'Customers', required: true });
  assert.equal(brief(a), md, 'answers → the same prompt');
  assert.throws(() => brief({ blueprint: 'starter', tables: [{ name: 'Visits', fields: [{ name: 'x', type: 'ref', ref: 'Nope' }] }] }), /it can link to one of your tables or a kit table such as Customers, not "Nope"/);
});

test('sample rows and card layout: the own-table line, the deploy step, and the answers (count as a number, view kept)', () => {
  const form = { blueprint: 'starter', pages: ['Visits', 'Customers', 'Users', 'Settings'], home: 'Visits',
    tables: [{ name: 'Visits', page: true, samples: '4', view: 'cards', fields: [{ name: 'note', type: 'string' }] }, { name: 'Vans', fields: [{ name: 'plate', type: 'string' }] }] };
  const md = brief(form);
  assert.match(md, /Page: Visits \(`\?page=Visits`, `src\/RecordsPage\.html`, records as cards: `view: 'cards'` in its `KIT_PAGES` entry\)\. Sample rows: 4 \(`addSampleRows\(\)` in `src\/SampleRows\.gs` fills the empty table from the field rules\)\./);
  assert.match(md, /clasp push, run setupDatabase, addSampleRows \(to try it with sample rows\), installTriggers, Deploy → Web app/);
  const a = plainObj(KB.readAnswers(md));
  assert.deepEqual([a.tables[0].samples, a.tables[1].samples, a.tables[0].view, a.tables[1].view], [4, undefined, 'cards', undefined]);
  assert.equal(brief(a), md, 'answers → the same prompt');
  assert.doesNotMatch(brief({ blueprint: 'starter' }), /addSampleRows/);
});

test('autonumber and image fields: reach the brief rules and load back from answers', () => {
  const form = { blueprint: 'starter', pages: ['Equipment', 'Customers', 'Users', 'Settings'], home: 'Customers',
    tables: [{ name: 'Equipment', page: true, fields: [
      { name: 'code', type: 'autonumber', prefix: 'EQ-', digits: 5 },
      { name: 'photo', type: 'image' },
      { name: 'title', type: 'string', required: true }
    ] }] };
  const md = brief(form);
  const data = md.split('\n## 3. Data')[1].split('\n## ')[0];
  assert.match(data, /\| `code` \| autonumber \| auto-numbered by the server \(EQ-…\) \|/);
  assert.match(data, /\| `photo` \| image \| photo \(app-image reference or URL\) \|/);
  const a = plainObj(KB.readAnswers(md));
  assert.deepEqual(a.tables[0].fields[0], { name: 'code', type: 'autonumber', prefix: 'EQ-', digits: 5 });
  assert.deepEqual(a.tables[0].fields[1], { name: 'photo', type: 'image' });
  assert.equal(brief(a), md, 'answers round-trip');
});

test('create-app --brief with the advanced flags writes the same prompt as the wizard', () => {
  const r = spawnSync(process.execPath, ['tools/create-app.mjs', '--blueprint', 'crm', '--name', 'Acme CRM', '--add', 'Slack,I18n', '--mode', 'autonomous',
    '--non-goals', 'No mobile app.', '--design', 'Calm colours.', '--access', 'ANYONE', '--brief', '-'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const want = projectBrief({ blueprint: 'crm', name: 'Acme CRM', agent: 'claude-plugin', add: ['Slack', 'I18n'], mode: 'autonomous', nonGoals: 'No mobile app.', design: 'Calm colours.', access: 'ANYONE', detail: 'full', standalone: false, extras: [] });
  const today = (s) => s.replace(/Made on \d{4}-\d{2}-\d{2} /, 'Made on DATE ');
  assert.equal(today(r.stdout), today(want));
  assert.match(r.stdout, /--access ANYONE --add I18n,Slack/);
  const bad = spawnSync(process.execPath, ['tools/create-app.mjs', '--blueprint', 'crm', '--name', 'X', '--brief', '-', '--mode', 'fast'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /--mode: guided or autonomous/);
});
