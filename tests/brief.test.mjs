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
  assert.ok(s.length < full.length / 2, 'short is much shorter');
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
      for (const m of md.matchAll(/\/?(gas-[a-z-]+)/g)) if (!/^gas-local|^gas-kit|^gas-sheets$/.test(m[1])) assert.ok(skills.has(m[1]), b.id + ': skill ' + m[1]);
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
