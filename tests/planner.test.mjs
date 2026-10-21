// The browser's project wizard (previews/planner.js over GAS_CATALOG.planner) must work out the
// same project as tools/create-app.mjs planApp(): same modules, files, tables, scopes, Script
// Properties and triggers. If this fails after a kit change, the wizard would show a wrong list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { planApp, BLUEPRINTS } from '../tools/lib/create-app.mjs';
import { plannerData } from '../tools/lib/planner-data.mjs';
import { PAGE_SPECS } from '../tools/lib/pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'previews/planner.js'), 'utf8'), ctx, { filename: 'planner.js' });
const P = ctx.KitPlanner;
const D = plannerData();
const plain = (x) => JSON.parse(JSON.stringify(x));

function same(opts, label) {
  const want = planApp({ name: 'Test app', ...opts });
  const got = plain(P.plan(D, opts));
  for (const k of ['actions', 'modules', 'integrations', 'backend', 'appRouteKeys', 'tables', 'scopes', 'properties', 'triggers']) {
    assert.deepEqual(got[k], want[k], label + ': ' + k);
  }
  for (const k of ['auth', 'executeAs', 'access', 'pages', 'home', 'standalone']) assert.deepEqual(got.options[k], want.options[k], label + ': options.' + k);
}

test('planner matches planApp for every blueprint, sign-in mode and standalone flag', () => {
  for (const b of BLUEPRINTS) {
    for (const auth of ['google', 'password', 'both']) {
      for (const standalone of [false, true]) same({ blueprint: b.id, auth, standalone }, `${b.id}/${auth}/${standalone}`);
    }
  }
});

test('planner matches planApp for custom page sets (seeded random, plus each page alone)', () => {
  let seed = 20261021;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const names = PAGE_SPECS.map(s => s.name);
  names.forEach(n => same({ blueprint: 'starter', pages: [n], auth: 'google' }, 'only ' + n));
  for (let i = 0; i < 60; i++) {
    const pages = names.filter(() => rnd() < 0.35);
    if (!pages.length) continue;
    const b = BLUEPRINTS[Math.floor(rnd() * BLUEPRINTS.length)].id;
    const auth = ['google', 'password', 'both'][Math.floor(rnd() * 3)];
    same({ blueprint: b, pages, auth, standalone: rnd() < 0.3 }, `random ${i} ${b} ${auth} [${pages}]`);
  }
});

test('planner rejects the same bad options as create-app', () => {
  assert.throws(() => P.plan(D, { blueprint: 'nope' }), /Unknown blueprint/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', auth: 'password', access: 'DOMAIN' }), /ANYONE_ANONYMOUS/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', pages: ['Nope'] }), /Unknown page/);
  assert.throws(() => P.plan(D, { blueprint: 'starter', pages: ['Customers'], home: 'Users' }), /home page/);
});

test('create-app command only adds flags that differ from the blueprint defaults', () => {
  const bp = BLUEPRINTS.find(b => b.id === 'crm');
  assert.equal(P.command(D, { blueprint: 'crm', name: 'Acme CRM', pages: bp.pages, auth: bp.auth }),
    'node tools/create-app.mjs --blueprint crm --name "Acme CRM" --out ../acme-crm');
  const cmd = P.command(D, { blueprint: 'crm', name: 'Acme "Best" CRM', company: 'Acme Ltd', color: '#1D4ED8', auth: 'both', pages: ['Pipeline', 'Users'], home: 'Users', standalone: true });
  assert.match(cmd, /--name "Acme \\"Best\\" CRM"/);
  assert.match(cmd, /--color #1D4ED8 --auth both --pages Pipeline,Users --home Users --standalone --out \.\.\/acme-best-crm$/);
});

test('build-catalog embeds the current planner data', () => {
  const text = fs.readFileSync(path.join(ROOT, 'previews/catalog-data.js'), 'utf8');
  const G = JSON.parse(text.slice(text.indexOf('=') + 1).trim().replace(/;$/, ''));
  assert.deepEqual(G.planner, plain(D));
});
