// Tests for tools/build-setup-guides.mjs: the one-page setup guide (HTML + PDF) of each app sold on Gumroad.
// The facts come from the app (manifest, Config, its listing, its automations.list in the local preview); the browser
// part runs the real previews on in-memory fakes in headless Chrome, so Google itself is not exercised.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, guideFacts, guideHtml, listingStep, pdfPages, REPO_ROOT } from '../build-setup-guides.mjs';
import { findBrowser } from '../../apps/order-manager/tests/lib/cdp.mjs';

const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const text = (html) => html.replace(/<style[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');

test('guide facts come from the app and its listing', () => {
  assert.equal(listingStep('### Setup in 3 steps\n\n1. One.\n2. Two.\n3. Three **bold**.\n', '### Setup in 3 steps', 3), 'Three **bold**.');
  assert.equal(listingStep('no such heading', '### Setup in 3 steps', 3), null);
  const f = guideFacts(REPO_ROOT, 'order-manager');
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
  assert.equal(f.title, manifest.apps['order-manager'].name);
  assert.equal(f.version, manifest.apps['order-manager'].version);
  assert.equal(f.menuStart, 'AKcelerateHQ Order Manager', 'the start of the menu, without its " — Orders" label');
  assert.match(f.step3, /⚙/);
  assert.equal(f.kit.setup, '⚡ Set up the app');
  assert.throws(() => guideFacts(REPO_ROOT, 'marketing-planner'), /not a product/);
});

test('the guide lists the automations as the app declares them, says which reach customers, and has no dashes', () => {
  const f = guideFacts(REPO_ROOT, 'invoice-manager');
  const html = guideHtml(f, [
    { id: 'housekeeping', title: 'Housekeeping', system: true, on: true, when: 'Every day at 03:00' },
    { id: 'a', title: 'Briefing <b>', audience: 'team', on: true, when: 'Every day at 08:00' },
    { id: 'b', title: 'Reminders', audience: 'customers', on: true, when: 'Every day at 09:00' },
    { id: 'c', title: 'Offers', audience: 'customers', on: false, when: 'Every Monday at 10:00' },
    { id: 'd', title: 'Raise rent', audience: 'data', on: false, when: 'On day 1 of every month at 07:00' },
  ], { desk: 'screens/app.png', automations: 'screens/automations.png' });
  assert.doesNotMatch(html, /Housekeeping/, 'the framework housekeeping is not the buyer\'s business');
  assert.match(html, /Briefing &lt;b&gt;/, 'escaped');
  assert.match(html, /Reminders<\/b><\/td><td>Every day at 09:00<\/td><td>on: it writes to your customers/);
  assert.match(html, /Offers[\s\S]*off: it writes to your customers, so you turn it on/);
  assert.match(html, /Raise rent[\s\S]*off until you turn it on/);
  assert.match(html, /Builder → Business profile/, 'step 3 from the listing, bold kept');
  assert.match(html, /Business Edition v0\.10\.0/);
  assert.match(html, /free Gmail account the app is for you alone/);
  assert.match(html, /src="screens\/automations\.png"/);
  assert.ok(!DASH.test(text(html)), 'no en or em dash in the guide (house copy rule)');
  assert.equal(pdfPages(Buffer.from('%PDF /Type /Pages /Type /Page x /Type /Page')), 2);
});

test('the guides are written outside the repository only', async () => {
  await assert.rejects(build({ ids: ['order-manager'], out: path.join(REPO_ROOT, 'dist', 'guides'), log: () => {} }), /outside this repository/);
});

test('build: one A4 page per app, its automations read from the app itself', { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 240000 }, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'akhq-guides-'));
  const [r] = await build({ ids: ['tenant-lease-manager'], out, log: () => {} });
  assert.equal(r.pages, 1, 'one page');
  const html = fs.readFileSync(path.join(r.dir, 'setup-guide.html'), 'utf8');
  for (const t of ['Rental briefing', 'Leases ending in 60 days', 'Repairs open for 3 days or more']) assert.ok(html.includes(t), t);
  assert.match(html, /Raise this month’s rent[\s\S]*?off until you turn it on/, 'the rent automation starts off, as the app says');
  for (const f of ['setup-guide.pdf', 'screens/app.png', 'screens/automations.png']) assert.ok(fs.statSync(path.join(r.dir, f)).size > 1000, f);
});
