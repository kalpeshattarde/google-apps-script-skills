// End-to-end page tests: generated production pages (templates/frontend/pages/)
// run in headless Chrome/Edge against the real Apps Script backend modules on
// in-memory fakes (tests/lib/gas-mocks.mjs).
//
// For every page in PAGE_SPECS (tools/lib/pages.mjs):
//   1. Stub google.script.run via CDP bridge to api() running in the VM
//   2. Render page with UiKit, AppShell and boot data at 1366 px
//   3. Assert:
//      - no script errors (exceptions or console.error)
//      - no failed api() calls on load (envelope ok: false)
//      - no .error-state DOM nodes rendered
//      - no horizontal overflow at 390 px width
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { ROOT, loadGs, BACKEND_FILES, MODULE_FILES, INTEGRATION_FILES } from './lib/load-gs.mjs';
import { PAGE_SPECS, buildPage } from '../tools/lib/pages.mjs';

const HAS_BROWSER = !!findBrowser();
const opts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };

// KitPages.gs (generated KIT_PAGES) belongs to a project that uses the generated pages: the nav comes from it.
const ALL = [...BACKEND_FILES, ...INTEGRATION_FILES, ...MODULE_FILES, 'templates/frontend/pages/KitPages.gs'];
const UI_KIT = fs.readFileSync(path.join(ROOT, 'templates/frontend/UiKit.html'), 'utf8');
const APP_SHELL = fs.readFileSync(path.join(ROOT, 'templates/frontend/AppShell.html'), 'utf8');

const RUNNER_STUB = `(function () {
  function makeRunner(handlers) {
    const h = handlers || { success: null, failure: null, userObject: null };
    return new Proxy({}, {
      get: function (target, prop) {
        if (prop === 'withSuccessHandler') {
          return function (fn) { return makeRunner({ success: fn, failure: h.failure, userObject: h.userObject }); };
        }
        if (prop === 'withFailureHandler') {
          return function (fn) { return makeRunner({ success: h.success, failure: fn, userObject: h.userObject }); };
        }
        if (prop === 'withUserObject') {
          return function (obj) { return makeRunner({ success: h.success, failure: h.failure, userObject: obj }); };
        }
        return function () {
          const args = Array.prototype.slice.call(arguments);
          window.__gasCall({ fn: prop, args: args }).then(function (res) {
            if (res && res.__error) {
              if (h.failure) h.failure(new Error(res.__error), h.userObject);
            } else {
              if (h.success) h.success(res, h.userObject);
            }
          }, function (err) {
            if (h.failure) h.failure(err, h.userObject);
          });
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = makeRunner();
  window.google.script.host = window.google.script.host || { close: function () {}, editor: { focus: function () {} } };
  window.google.script.url = window.google.script.url || { getLocation: function (fn) { fn({ hash: '', parameter: {}, parameters: {} }); } };
  window.google.script.history = window.google.script.history || { push: function () {}, replace: function () {}, setChangeHandler: function () {} };
})();`;

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function seedDatabase(env) {
  env.run('setupDatabase()');

  // Additional users
  env.run(`
    Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true, name: 'Editor Staff' });
    Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true, name: 'Viewer Staff' });
    Db.create('Users', { email: 'customer@example.com', role: 'customer', active: true, name: 'Customer User' });
    Auth.invalidate();
  `);

  // Settings & config in Script Properties
  env.run(`
    PropertiesService.getScriptProperties().setProperty('ACCOUNT_TYPE', 'workspace');
    PropertiesService.getScriptProperties().setProperty('WHATSAPP_DAILY_LIMIT', '1000');
    PropertiesService.getScriptProperties().setProperty('SETTING_APP_NAME', 'Studio CRM');
    PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Studio Example Ltd');
    PropertiesService.getScriptProperties().setProperty('SETTING_BRAND_COLOR', '#7c3aed'); // non-default: every page renders re-branded
    PropertiesService.getScriptProperties().setProperty('SETTING_CURRENCY', 'INR');
    PropertiesService.getScriptProperties().setProperty('UPLOAD_FOLDER_ID', 'uploads');
    PropertiesService.getScriptProperties().setProperty('GRAPH_API_VERSION', 'v21.0');
    Branding.invalidate(); // seeding Payments already read (and cached) the default branding
  `);

  // Customers
  env.run(`
    Db.create('Customers', { id: 'c1', name: 'Asha Sharma', email: 'asha@example.com', phone: '919876543210', city: 'Pune', status: 'Active', plan: 'Yoga Annual', source: 'Website', whatsappOptIn: true, emailOptIn: true });
    Db.create('Customers', { id: 'c2', name: 'Ravi Kumar', email: 'ravi@example.com', phone: '919876543211', city: 'Mumbai', status: 'Lead', plan: 'Meditation Basics', source: 'Referral', whatsappOptIn: false, emailOptIn: true });
    Db.create('Customers', { id: 'c3', name: 'Customer User', email: 'customer@example.com', phone: '919876543212', city: 'Bengaluru', status: 'Active', plan: 'Wellness Pro', source: 'WhatsApp', whatsappOptIn: true, emailOptIn: true });
    Db.create('Customers', { id: 'c0', name: 'Admin User', email: 'owner@example.com', phone: '919876543219', city: 'Mumbai', status: 'Active', plan: 'Staff', source: 'Direct', whatsappOptIn: true, emailOptIn: true });
  `);

  // Orders
  env.run(`
    Db.create('Orders', { id: 'ORD-52001', customer: 'Aarav Sharma', city: 'Pune', plan: 'Monthly coaching', channel: 'Website', status: 'Paid', amount: 4999, orderDate: '2026-10-15' });
    Db.create('Orders', { id: 'ORD-52002', customer: 'Diya Patel', city: 'Mumbai', plan: 'Quarterly program', channel: 'WhatsApp', status: 'Due', amount: 7999, orderDate: '2026-10-16' });
    Db.create('Orders', { id: 'ORD-52003', customer: 'Rohan Mehta', city: 'Bengaluru', plan: 'Group sessions', channel: 'Referral', status: 'Overdue', amount: 12999, orderDate: '2026-09-20' });
  `);

  // Payments
  env.run(`
    Db.create('Payments', { id: 'p1', invoiceNo: 'INV-2026-001', customerId: 'c1', customerName: 'Asha Sharma', customerEmail: 'asha@example.com', plan: 'Yoga Annual', installmentNo: 1, amount: 15000, currency: 'INR', dueDate: '2026-10-15', status: 'Paid', paidAt: '2026-10-14T10:00:00.000Z', method: 'UPI' });
    Db.create('Payments', { id: 'p2', invoiceNo: 'INV-2026-002', customerId: 'c2', customerName: 'Ravi Kumar', customerEmail: 'ravi@example.com', plan: 'Meditation Basics', installmentNo: 1, amount: 5000, currency: 'INR', dueDate: '2026-10-25', status: 'Due' });
    Db.create('Payments', { id: 'p3', invoiceNo: 'INV-2026-003', customerId: 'c3', customerName: 'Customer User', customerEmail: 'customer@example.com', plan: 'Wellness Pro', installmentNo: 1, amount: 8000, currency: 'INR', dueDate: '2026-10-01', status: 'Overdue' });
    Db.create('Payments', { id: 'p4', invoiceNo: 'INV-2026-004', customerId: 'c0', customerName: 'Admin User', customerEmail: 'owner@example.com', plan: 'Staff', installmentNo: 1, amount: 1000, currency: 'INR', dueDate: '2026-10-20', status: 'Due' });
  `);

  // Products & inventory
  env.run(`
    Db.create('Products', { id: 'pr1', sku: 'YGM-001', name: 'Eco Yoga Mat', category: 'Equipment', price: 1200, stock: 25, reorderLevel: 5, status: 'Active' });
    Db.create('Products', { id: 'pr2', sku: 'BLS-002', name: 'Meditation Bolster', category: 'Props', price: 800, stock: 3, reorderLevel: 5, status: 'Active' });
    Db.create('StockMovements', { productId: 'pr1', type: 'in', quantity: 25, before: 0, after: 25, reason: 'Initial batch', by: 'owner@example.com' });
  `);

  // Tasks
  env.run(`
    Db.create('Tasks', { id: 't1', title: 'Prepare Q4 retreat schedule', status: 'In progress', priority: 'High', assignee: 'editor@example.com', dueDate: '2026-10-22', labels: 'retreat,schedule', position: 1000 });
    Db.create('Tasks', { id: 't2', title: 'Audit missing emails', status: 'To do', priority: 'Medium', assignee: 'owner@example.com', dueDate: '2026-10-25', labels: 'ops', position: 2000 });
    Db.create('Tasks', { id: 't3', title: 'Review feedback forms', status: 'Done', priority: 'Low', assignee: 'viewer@example.com', dueDate: '2026-10-18', labels: 'feedback', position: 3000 });
  `);

  // Deals & activities
  env.run(`
    Db.create('Deals', { id: 'd1', title: 'Corporate Wellness - TechCorp', customerId: 'c1', customerName: 'Asha Sharma', stage: 'Proposal', value: 120000, probability: 60, owner: 'editor@example.com', expectedClose: '2026-11-15' });
    Db.create('Deals', { id: 'd2', title: 'Annual Studio Pass - Ravi', customerId: 'c2', customerName: 'Ravi Kumar', stage: 'Qualified', value: 25000, probability: 40, owner: 'owner@example.com', expectedClose: '2026-10-30' });
    Db.create('Activities', { dealId: 'd1', type: 'Note', note: 'Sent proposal by email', by: 'editor@example.com' });
  `);

  // Appointments
  env.run(`
    Db.create('Appointments', { id: 'a1', customerName: 'Customer User', customerEmail: 'customer@example.com', service: 'Consultation', coach: 'Coach Priya', start: '2026-10-25T10:00:00.000Z', end: '2026-10-25T11:00:00.000Z', status: 'Confirmed' });
    Db.create('Appointments', { id: 'a2', customerName: 'Asha Sharma', customerEmail: 'asha@example.com', service: 'Follow-up', coach: 'Coach Rahul', start: '2026-10-20T14:00:00.000Z', end: '2026-10-20T15:00:00.000Z', status: 'Booked' });
    Db.create('Appointments', { id: 'a3', customerName: 'Customer User', customerEmail: 'customer@example.com', service: 'Group session', coach: 'Coach Priya', start: '2026-10-10T10:00:00.000Z', end: '2026-10-10T11:00:00.000Z', status: 'Completed' });
  `);

  // Requests
  env.run(`
    Db.create('Requests', { id: 'r1', title: 'New Sound Bowls', type: 'Purchase', amount: 15000, requester: 'editor@example.com', details: 'Tibetan singing bowls set for studio 2', status: 'Submitted' });
    Db.create('Requests', { id: 'r2', title: 'Workshop Fee Refund', type: 'Refund', amount: 2500, requester: 'viewer@example.com', details: 'Customer cancellation within policy', status: 'Submitted' });
  `);

  // Attendance
  env.run(`
    Db.create('Attendance', { id: 'at1', email: 'editor@example.com', name: 'Editor Staff', date: '2026-10-19', inAt: '2026-10-19T09:00:00.000Z' });
  `);

  // FormDefinitions
  env.run(`
    Db.create('FormDefinitions', { id: 'f1', title: 'Client Intake Form', version: 1, fields: JSON.stringify([{ id: 'goal', type: 'text', label: 'Primary Goal' }]), updatedBy: 'owner@example.com' });
  `);

  // Notifications & preferences
  env.run(`
    Db.create('Notifications', { recipient: 'owner@example.com', event: 'system', kind: 'info', title: 'System initialized', body: 'Database and modules ready.', link: '#settings' });
    Db.create('Notifications', { recipient: 'customer@example.com', event: 'booking', kind: 'success', title: 'Session Confirmed', body: 'Consultation with Coach Priya on Oct 25.', link: '?page=Portal' });
    Db.create('NotificationPrefs', { email: 'owner@example.com', prefs: JSON.stringify({ email: true, whatsapp: true, lowStock: true }) });
    Db.create('NotificationPrefs', { email: 'customer@example.com', prefs: JSON.stringify({ email: true, whatsapp: false }) });
  `);

  // Campaigns
  env.run(`
    Db.create('Campaigns', { id: 'cmp1', template: 'workshop_announce', lang: 'en', filters: JSON.stringify({ city: 'Pune' }), variables: JSON.stringify({ name: 'Member' }), total: 1, createdBy: 'editor@example.com' });
    Db.create('CampaignSends', { campaignId: 'cmp1', customerId: 'c1', channel: 'WHATSAPP', status: 'accepted', at: '2026-10-19T08:00:00.000Z' });
  `);

  // Reports
  env.run(`
    Db.create('ReportSchedules', { owner: 'owner@example.com', config: JSON.stringify({ dataset: 'payments', from: '2026-10-01', to: '2026-10-19', groupBy: 'plan', metric: 'revenue' }), frequency: 'weekly', recipients: 'reports@example.com', active: true });
  `);

  // Seed sample file in uploads folder
  env.run(`
    DriveApp.getFolderById('uploads').createFile(Utilities.newBlob('Sample PDF Content', 'application/pdf', 'sample-doc.pdf'));
  `);

  // Seed logs
  env.run(`
    Log.info('system', 'System startup completed', { env: 'test' });
    Log.flush();
  `);
}

let browser;
let tmpDir;
let env;
let currentUser = 'owner@example.com';

before(async () => {
  if (HAS_BROWSER) browser = await launch();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-pages-'));

  env = loadGs(ALL, { activeUser: () => currentUser });
  seedDatabase(env);
});

after(async () => {
  if (browser) await browser.close();
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* Windows locks */ }
});

// clientWidth, not innerWidth: on a phone-sized (mobile) page Chrome widens innerWidth to fit content that is too wide.
const overflow = p => p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');

test('all 21 generated pages render and work end-to-end against real server modules', opts, async () => {
  const problems = [];
  const p = await browser.newPage({ width: 1366, height: 900 });

  let inFlight = 0;
  let currentCalls = [];
  await p.expose('__gasCall', async ({ fn, args }) => {
    inFlight++;
    try {
      if (fn === 'api') {
        const action = args[0];
        const payload = args[1] || {};
        const token = typeof args[2] === 'string' ? args[2] : ''; // session token (password sign-in)
        const res = env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload)}, ${JSON.stringify(token)})`);
        const plainRes = JSON.parse(JSON.stringify(res));
        currentCalls.push({ action, payload, res: plainRes });
        return plainRes;
      }
      const res = env.run(`${fn}(...${JSON.stringify(args)})`);
      const plainRes = JSON.parse(JSON.stringify(res));
      currentCalls.push({ fn, args, res: plainRes });
      return plainRes;
    } catch (err) {
      const errRes = { ok: false, error: { code: 'INTERNAL', message: String(err && err.message || err) } };
      currentCalls.push({ fn, args, res: errRes });
      return errRes;
    } finally {
      inFlight--;
    }
  });
  await p.addScript(RUNNER_STUB);

  for (const spec of PAGE_SPECS) {
    const isCustomerPage = spec.name === 'Portal';
    currentUser = isCustomerPage ? 'customer@example.com' : 'owner@example.com';
    const testUser = isCustomerPage
      ? { email: 'customer@example.com', role: 'customer' }
      : { email: 'owner@example.com', role: 'admin' };

    // The boot object exactly as WebApp.gs builds it (nav for this role, branding, sign-in mode).
    const baseUrl = 'https://script.google.com/macros/s/TEST/exec';
    const boot = JSON.parse(JSON.stringify(env.run(`pageBoot_({ page: ${JSON.stringify(spec.name)} }, ${JSON.stringify(testUser)})`)));
    boot.baseUrl = baseUrl;

    const pagePath = path.join(ROOT, 'templates/frontend/pages', 'Page' + spec.name + '.html');
    let html = fs.readFileSync(pagePath, 'utf8');
    // WebApp.gs renderPage_ adds this with addMetaTag; without it a 390 px browser lays the page out 980 px wide.
    html = html.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">');
    html = html.replace("<?!= include('UiKit'); ?>", () => UI_KIT);
    html = html.replace("<?!= include('AppShell'); ?>", () => APP_SHELL);
    html = html.replace(/<\?=\s*baseUrl\s*\?>/g, () => baseUrl);
    html = html.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));

    const tempFile = path.join(tmpDir, 'Page' + spec.name + '.html');
    fs.writeFileSync(tempFile, html, 'utf8');

    p.errors.length = 0;
    currentCalls = [];
    inFlight = 0;

    await p.viewport(1366, 900, false);
    await p.goto(fileUrl(tempFile), 200);

    // Wait until in-flight API calls settle
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      if (inFlight === 0) {
        await p.wait(150);
        if (inFlight === 0) break;
      } else {
        await p.wait(50);
      }
    }

    // Collect problems at 1366 px
    if (p.errors.length) {
      problems.push(`${spec.name}: script errors -> ${p.errors.join(' | ')}`);
    }

    const failedCalls = currentCalls.filter(c => c.res && c.res.ok === false);
    if (failedCalls.length) {
      problems.push(`${spec.name}: failed api calls -> ${failedCalls.map(c => c.action + ' (' + c.res.error.code + ': ' + c.res.error.message + ')').join(', ')}`);
    }

    const errorStateText = await p.eval(`(() => {
      const err = document.querySelector('.error-state');
      return err ? (err.textContent || '').trim().replace(/\\s+/g, ' ') : null;
    })()`);
    if (errorStateText) {
      problems.push(`${spec.name}: error-state rendered -> "${errorStateText}"`);
    }

    // A page that reads a field the server does not send shows these words instead of failing.
    const brokenText = await p.eval(`((document.body.innerText.match(/[^\\n]{0,40}\\b(undefined|NaN|Infinity|Invalid Date|\\[object Object\\])\\b[^\\n]{0,40}/g)) || []).slice(0, 3)`);
    if (brokenText.length) {
      problems.push(`${spec.name}: page/route data mismatch -> ${brokenText.map(t => JSON.stringify(t.trim())).join(' | ')}`);
    }

    // Branding from Script Properties reached the page: colour tokens and (where the shell or a header shows it) the name.
    const branded = await p.eval(`(() => {
      const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
      const text = document.body.innerText;
      return { primary, named: /Studio CRM|Studio Example Ltd/.test(text) };
    })()`);
    if (!/^#[0-9a-f]{6}$/i.test(branded.primary) || branded.primary.toLowerCase() === '#0f766e') {
      problems.push(`${spec.name}: brand colour not applied (--primary = ${branded.primary})`);
    }
    if (!branded.named) problems.push(`${spec.name}: app or company name from Settings not shown`);

    // Pages with the app shell list the pages this role may open, linking to the /exec URL.
    const nav = await p.eval(`[...document.querySelectorAll('.app-sidebar a.nav-link')].map(a => a.getAttribute('href'))`);
    const hasShell = await p.eval(`!!document.querySelector('.app-sidebar')`);
    if (hasShell && (nav.length < 2 || !nav.every(h => h.startsWith(baseUrl + '?page=')))) {
      problems.push(`${spec.name}: navigation missing or not linked to the web app URL -> ${JSON.stringify(nav.slice(0, 3))}`);
    }

    // Check 390 px overflow
    await p.viewport(390, 844, true);
    await p.wait(100);
    const o = await overflow(p);
    if (o > 0) {
      problems.push(`${spec.name} @390px: horizontal overflow ${o}px`);
    }
  }

  await p.close();
  assert.deepEqual(problems, [], 'Page issues found:\n' + problems.join('\n'));
});

// Password sign-in (modules/Accounts.gs) on a generated page: the page waits behind the sign-in
// screen, the temporary password must be replaced, then the page loads its data for the role.
test('password sign-in: the Users page waits for sign-in, forces a new password, then works for the role', opts, async () => {
  const penv = loadGs(ALL, { activeUser: () => 'nobody@example.com' });
  penv.run(`setupDatabase(); Db.create('Users', { email: 'boss@example.com', role: 'admin', name: 'Boss Example' }); Auth.invalidate();`);
  penv.state.scriptProps.set('AUTH_PBKDF2_ITERATIONS', '1000');
  const temp = penv.run(`AccountsModule.adminSetPassword_({ email: 'boss@example.com' }).tempPassword`);
  penv.state.scriptProps.set('AUTH_MODE', 'password');

  const calls = [];
  const p = await browser.newPage({ width: 1366, height: 900 });
  await p.expose('__gasCall', async ({ fn, args }) => {
    const res = JSON.parse(JSON.stringify(penv.run(`api(${JSON.stringify(args[0])}, ${JSON.stringify(args[1] || {})}, ${JSON.stringify(typeof args[2] === 'string' ? args[2] : '')})`)));
    calls.push({ action: args[0], token: !!args[2], res });
    return res;
  });
  await p.addScript(RUNNER_STUB);

  const baseUrl = 'https://script.google.com/macros/s/TEST/exec';
  penv.run(`var __page = doGet({ parameter: { page: 'Users' } })`); // the server renders it for a visitor
  const boot = JSON.parse(penv.state.lastTemplate.bootJson);
  boot.baseUrl = baseUrl;
  let html = fs.readFileSync(path.join(ROOT, 'templates/frontend/pages/PageUsers.html'), 'utf8');
  html = html.replace("<?!= include('UiKit'); ?>", () => UI_KIT).replace("<?!= include('AppShell'); ?>", () => APP_SHELL)
    .replace(/<\?=\s*baseUrl\s*\?>/g, () => baseUrl).replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));
  const file = path.join(tmpDir, 'PageUsers-password.html');
  fs.writeFileSync(file, html, 'utf8');
  await p.goto(fileUrl(file), 300);

  await p.waitFor(`!!document.querySelector('.signin #si-login')`, 4000);
  assert.ok(calls.every(c => String(c.action).startsWith('auth.')), 'no data call before sign-in: ' + calls.map(c => c.action).join(','));
  assert.equal(await p.eval(`document.querySelector('.app').hasAttribute('inert')`), true, 'the page behind is inert');

  const fill = (id, v) => p.eval(`(() => { const i = document.getElementById(${JSON.stringify(id)}); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const submit = () => p.eval(`(() => { document.querySelector('.signin form').requestSubmit(); return true; })()`);
  await fill('si-login', 'boss@example.com');
  await fill('si-password', 'wrong-password-123');
  await submit();
  await p.waitFor(`/incorrect/.test((document.querySelector('.signin [role=alert]') || {}).textContent || '')`, 4000);

  await fill('si-password', temp);
  await submit();
  await p.waitFor(`!!document.getElementById('si-confirm')`, 4000);
  await fill('si-password', 'granite-sparrow-3390');
  await fill('si-confirm', 'granite-sparrow-3390');
  await submit();
  await p.waitFor(`!document.querySelector('.signin')`, 4000);
  await p.waitFor(`/boss@example.com/.test(document.getElementById('panel').textContent)`, 4000);

  const nav = await p.eval(`[...document.querySelectorAll('.app-sidebar a.nav-link')].map(a => a.textContent.trim())`);
  assert.ok(nav.includes('Users & roles') && nav.includes('Settings'), 'nav redrawn for the admin: ' + nav.join(', '));
  const dataCalls = calls.filter(c => !String(c.action).startsWith('auth.'));
  assert.ok(dataCalls.length && dataCalls.every(c => c.token && c.res.ok), 'data calls carry the token and succeed: ' + JSON.stringify(dataCalls.map(c => [c.action, c.res.ok])));
  assert.equal(await p.eval(`document.querySelector('.app').hasAttribute('inert')`), false);
  assert.equal(await p.eval(`!!document.querySelector('.app-header [aria-haspopup=menu]')`), true, 'account menu for an app-password user');
  assert.deepEqual(p.errors, []);
  await p.close();
});

// With app accounts the server can't see who opens a page, so it renders any page; after sign-in the shell
// says "No access" when the account's role is too low. The page's own code still runs: its calls come back
// refused and must find their elements, or the person gets "Something went wrong" on top.
test('password sign-in: an account below the page\'s role sees "No access to this page" and no page error', opts, async () => {
  const penv = loadGs(ALL, { activeUser: () => 'nobody@example.com' });
  penv.run(`setupDatabase(); Db.create('Users', { email: 'staff@example.com', role: 'viewer', name: 'Staff Example' }); Auth.invalidate();`);
  penv.state.scriptProps.set('AUTH_PBKDF2_ITERATIONS', '1000');
  const temp = penv.run(`AccountsModule.adminSetPassword_({ email: 'staff@example.com' }).tempPassword`);
  penv.state.scriptProps.set('AUTH_MODE', 'password');

  const calls = [];
  const p = await browser.newPage({ width: 390, height: 844, mobile: true });
  await p.expose('__gasCall', async ({ args }) => {
    const res = JSON.parse(JSON.stringify(penv.run(`api(${JSON.stringify(args[0])}, ${JSON.stringify(args[1] || {})}, ${JSON.stringify(typeof args[2] === 'string' ? args[2] : '')})`)));
    calls.push({ action: args[0], res });
    return res;
  });
  await p.addScript(RUNNER_STUB);
  const baseUrl = 'https://script.google.com/macros/s/TEST/exec';
  penv.run(`var __page = doGet({ parameter: { page: 'Users' } })`);
  const boot = JSON.parse(penv.state.lastTemplate.bootJson);
  boot.baseUrl = baseUrl;
  let html = fs.readFileSync(path.join(ROOT, 'templates/frontend/pages/PageUsers.html'), 'utf8');
  html = html.replace("<?!= include('UiKit'); ?>", () => UI_KIT).replace("<?!= include('AppShell'); ?>", () => APP_SHELL)
    .replace(/<\?=\s*baseUrl\s*\?>/g, () => baseUrl).replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));
  const file = path.join(tmpDir, 'PageUsers-viewer.html');
  fs.writeFileSync(file, html, 'utf8');
  await p.goto(fileUrl(file), 300);

  const fill = (id, v) => p.eval(`(() => { const i = document.getElementById(${JSON.stringify(id)}); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const submit = () => p.eval(`(() => { document.querySelector('.signin form').requestSubmit(); return true; })()`);
  await p.waitFor(`!!document.querySelector('.signin #si-login')`, 4000);
  await fill('si-login', 'staff@example.com');
  await fill('si-password', temp);
  await submit();
  await p.waitFor(`!!document.getElementById('si-confirm')`, 4000);
  await fill('si-password', 'granite-sparrow-3390');
  await fill('si-confirm', 'granite-sparrow-3390');
  await submit();
  await p.waitFor(`!document.querySelector('.signin')`, 4000);
  await p.waitFor(`/No access to this page/.test(document.getElementById('main').textContent)`, 4000);
  await p.wait(1200); // the page's own calls come back refused
  const refused = calls.filter(c => !String(c.action).startsWith('auth.') && c.action !== 'client.error');
  assert.ok(refused.length && refused.every(c => c.res.error && c.res.error.code === 'FORBIDDEN'), 'the page\'s calls are refused by the server: ' + JSON.stringify(refused.map(c => [c.action, c.res.ok])));
  assert.deepEqual(p.errors, [], 'no script error when the refusals come back');
  assert.deepEqual(calls.filter(c => c.action === 'client.error').map(c => c.res), [], 'nothing for UI.errors to report');
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 0, 'no "Something went wrong" on top of the message');
  const shown = await p.eval(`document.getElementById('main').innerText`);
  assert.match(shown, /No access to this page/);
  assert.doesNotMatch(shown, /Users & roles/, 'the page itself stays hidden behind the message');
  await p.close();
});

// The page generator refuses what breaks inside the HtmlService frame (<base target="_top">) and
// drops demo-only markup.
test('page generator: drops MOCKUP ONLY markup; refuses # placeholders, in-page links without target _self, and reloads', () => {
  const mockup = (markup, logic) => '<!doctype html><html><head><style>.x { color: red; }</style></head><body>\n<main id="main">' + markup + '</main>\n' +
    '<script type="application/json" id="gas-notes">{}</script>\n<script>\n/* ---------------- MOCK ROUTES ---------------- */\n/* ---------------- PAGE LOGIC ---------------- */\n' + (logic || '') + '\n</script></body></html>';
  const spec = { mockup: 'test/page.html', name: 'Test' };
  const page = buildPage(spec, mockup('<p>kept</p>\n  <!-- MOCKUP ONLY: demo -->\n  <section id="demo">demo</section>\n  <!-- /MOCKUP ONLY -->\n<a href="#sec" target="_self">jump</a>',
    "h('a', { href: '#top', target: '_self' }, 'Top');"));
  assert.ok(page.includes('<p>kept</p>') && !page.includes('demo') && !page.includes('MOCKUP ONLY'), 'demo-only markup is left out');
  const refuses = (markup, logic, why) => assert.throws(() => buildPage(spec, mockup(markup, logic)), why);
  refuses('<a href="#">Work</a>', '', /href="#" placeholder/);
  refuses('<a href="#sec">jump</a>', '', /in-page link without target="_self"/);
  refuses('', "h('a', { class: 'x', href: '#sec-' + id }, 'Go');", /in-page link without target: '_self'/);
  refuses('', 'location.reload();', /location\.reload/);
  refuses('<!-- MOCKUP ONLY --><p>x</p>', '', /unbalanced/);
});

// RecordsPage.html: the page create-app makes for an own table, built from records.schema. Tried on a
// kit table (Products) against the real modules: add (with a field error first), edit, archive, search,
// a viewer's read-only view, and 390 px dark.
test('RecordsPage: list, add with field errors, edit, archive and search from the schema; viewers read only; 390 px dark', opts, async () => {
  let who = 'owner@example.com';
  const renv = loadGs(ALL, { activeUser: () => who });
  renv.run(`setupDatabase(); Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Auth.invalidate();
    Db.create('Products', { sku: 'MAT-1', name: 'Cork mat', category: 'Mats', price: 1200, stock: 4 });
    Db.create('Products', { sku: 'BLK-2', name: 'Foam block', category: 'Props', price: 300, stock: 9 });`);
  const baseUrl = 'https://script.google.com/macros/s/TEST/exec';
  const render = (user, name) => {
    who = user;
    const role = renv.run(`Auth.roleFor(${JSON.stringify(user)})`);
    const boot = JSON.parse(JSON.stringify(renv.run(`pageBoot_({ page: 'Products', minRole: 'viewer', table: 'Products' }, ${JSON.stringify({ email: user, role })})`)));
    boot.baseUrl = baseUrl;
    let html = fs.readFileSync(path.join(ROOT, 'templates/frontend/RecordsPage.html'), 'utf8');
    html = html.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">')
      .replace("<?!= include('UiKit'); ?>", () => UI_KIT).replace("<?!= include('AppShell'); ?>", () => APP_SHELL)
      .replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));
    assert.ok(!/<\?/.test(html), 'no scriptlet left');
    const file = path.join(tmpDir, name);
    fs.writeFileSync(file, html);
    return fileUrl(file);
  };
  const p = await browser.newPage({ width: 1366, height: 900 });
  await p.expose('__gasCall', async ({ args }) => JSON.parse(JSON.stringify(renv.run(`api(${JSON.stringify(args[0])}, ${JSON.stringify(args[1] || {})})`))));
  await p.addScript(RUNNER_STUB);
  await p.goto(render('owner@example.com', 'RecordsPage-owner.html'), 300);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 2 && /Cork mat/.test(document.getElementById('rp-body').textContent)`, 5000);
  assert.deepEqual(await p.eval(`[...document.querySelectorAll('#rp-head th')].map(t => t.textContent)`), ['Sku', 'Name', 'Category', 'Price', 'Stock', 'Actions']);
  assert.equal(await p.eval(`document.getElementById('rp-filter').options.length`), 3, 'the choice field (status) becomes a filter');

  // Add: the server's field errors show next to the fields, then a valid row is added
  await p.eval(`document.getElementById('rp-new').click()`);
  await p.waitFor(`document.querySelector('.drawer form')`);
  assert.equal(await p.eval(`document.getElementById('rp-f-stock').value`), '0', 'defaults prefill a new row');
  await p.eval(`(() => { const f = document.querySelector('.drawer form'); f.elements.sku.value = 'bad sku'; f.elements.name.value = 'Bolster'; f.elements.price.value = '450'; document.querySelector('.drawer-footer .btn-primary').click(); })()`);
  await p.waitFor(`document.querySelector('.drawer .error-text')`, 4000);
  assert.match(await p.eval(`document.querySelector('.drawer .field.has-error').textContent`), /A–Z, 0–9 and dashes/);
  await p.eval(`(() => { const f = document.querySelector('.drawer form'); f.elements.sku.value = 'BOL-3'; document.querySelector('.drawer-footer .btn-primary').click(); })()`);
  await p.waitFor(`!document.querySelector('.drawer') && document.querySelectorAll('#rp-body tr').length === 3`, 4000);
  assert.equal(renv.run(`Db.all('Products').filter(r => r.sku === 'BOL-3').length`), 1);

  // Edit the newest row (first: newest first), then archive it
  await p.eval(`document.querySelector('#rp-body tr .col-actions button').click()`);
  await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /Edit/.test(b.textContent)).click()`);
  await p.waitFor(`document.querySelector('.drawer form')`);
  await p.eval(`(() => { const f = document.querySelector('.drawer form'); f.elements.name.value = 'Round bolster'; document.querySelector('.drawer-footer .btn-primary').click(); })()`);
  await p.waitFor(`/Round bolster/.test(document.getElementById('rp-body').textContent)`, 4000);
  await p.eval(`document.querySelector('#rp-body tr .col-actions button').click()`);
  await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /Archive/.test(b.textContent)).click()`);
  await p.waitFor(`document.querySelector('.modal')`);
  await p.eval(`document.querySelector('.modal-footer .btn-danger').click()`);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 2`, 4000);

  // Search
  await p.eval(`(() => { const s = document.getElementById('rp-search'); s.value = 'foam'; s.dispatchEvent(new Event('input')); })()`);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 1 && /Foam block/.test(document.getElementById('rp-body').textContent)`, 4000);
  assert.deepEqual(p.errors, []);

  // A viewer: no New, view-only rows; 390 px dark without overflow
  await p.setTheme('dark');
  await p.viewport(390, 844, true);
  await p.goto(render('view@example.com', 'RecordsPage-viewer.html'), 300);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 2`, 5000);
  assert.equal(await p.eval(`document.getElementById('rp-new').hidden`), true);
  await p.eval(`document.querySelector('#rp-body tr .col-actions button').click()`);
  assert.deepEqual(await p.eval(`[...document.querySelectorAll('.menu button')].map(b => b.textContent)`), ['View']);
  assert.equal(await overflow(p), 0, 'no horizontal scroll at 390 px');
  assert.deepEqual(p.errors, []);

  // The app maker's field options: labels, list columns, a help line and a placeholder, all from the schema
  renv.run(`Object.assign(SCHEMAS.Products.fields.name, { label: 'Product name', list: true });
    Object.assign(SCHEMAS.Products.fields.price, { list: true });
    Object.assign(SCHEMAS.Products.fields.sku, { help: 'Letters, digits and dashes', example: 'MAT-1' });`);
  await p.goto(render('owner@example.com', 'RecordsPage-options.html'), 300);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 2`, 5000);
  assert.deepEqual(await p.eval(`[...document.querySelectorAll('#rp-head th')].map(t => t.textContent)`), ['Product name', 'Price', 'Actions'], 'list columns, in field order');
  await p.eval(`document.getElementById('rp-new').click()`);
  await p.waitFor(`document.querySelector('.drawer form')`);
  assert.deepEqual(await p.eval(`(() => { const i = document.getElementById('rp-f-sku'); return [i.placeholder, i.getAttribute('aria-describedby'), document.getElementById('rp-f-sku-help').textContent, document.querySelector('label[for=rp-f-name]').textContent]; })()`),
    ['MAT-1', 'rp-f-sku-help', 'Letters, digits and dashes', 'Product name*']);
  const submitBad = `(() => { const f = document.querySelector('.drawer form'); f.elements.sku.value = 'bad sku'; f.elements.name.value = 'X'; f.elements.price.value = '1'; document.querySelector('.drawer-footer .btn-primary').click(); })()`;
  await p.eval(submitBad);
  await p.waitFor(`document.querySelector('.drawer .error-text')`, 4000);
  const first = await p.eval(`document.getElementById('rp-f-sku').getAttribute('aria-describedby')`);
  assert.match(first, /^rp-f-sku-help \S+$/, 'the error is announced with the help line, not instead of it');
  await p.waitFor(`!document.querySelector('.drawer-footer .btn-primary').disabled`, 4000);
  await p.eval(submitBad);
  await p.waitFor(`document.getElementById('rp-f-sku').getAttribute('aria-describedby') !== ${JSON.stringify(first)}`, 4000);
  assert.match(await p.eval(`document.getElementById('rp-f-sku').getAttribute('aria-describedby')`), /^rp-f-sku-help \S+$/, 'clearing errors keeps the help line');
  assert.equal(await p.eval(`document.querySelectorAll('.drawer .error-text').length`), 1);
  assert.equal(await overflow(p), 0, 'no horizontal scroll at 390 px');
  assert.deepEqual(p.errors, []);
  await p.close();
});

// A link field (type 'ref', what the app maker writes for "link to a record"): the list shows the
// linked record's name, the form picks one by name with a search box once there are more than fit,
// a link outside the first page of choices stays selected, and viewers see the name read only.
test('RecordsPage: link fields show names and pick a record by name, with search when there are many; 390 px', opts, async () => {
  let who = 'owner@example.com';
  const renv = loadGs(ALL, { activeUser: () => who });
  renv.run(`SCHEMAS.Restocks = { key: 'id', access: { read: 'viewer', write: 'editor', delete: 'admin' }, fields: {
      id: { type: 'id' }, productId: { type: 'ref', ref: 'Products', required: true, list: true }, qty: { type: 'integer', min: 1, list: true },
      createdAt: { type: 'datetime', auto: 'create' }, updatedAt: { type: 'datetime', auto: 'update' }, archivedAt: { type: 'datetime', readOnly: true } } };
    setupDatabase(); Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Auth.invalidate();
    var parts = []; for (var i = 0; i < 101; i++) parts.push({ sku: 'P-' + i, name: 'Part ' + ('00' + i).slice(-3), price: 1 });
    Db.createMany('Products', parts);`);
  const cork = renv.run(`Db.create('Products', { sku: 'MAT-1', name: 'Cork mat', price: 1200 }).id`);
  const foam = renv.run(`Db.create('Products', { sku: 'BLK-2', name: 'Foam block', price: 300 }).id`);
  const last = renv.run(`Db.all('Products').filter(function (r) { return r.name === 'Part 100'; })[0].id`);
  renv.run(`Db.create('Restocks', { productId: ${JSON.stringify(cork)}, qty: 2 }); Db.create('Restocks', { productId: ${JSON.stringify(last)}, qty: 5 });`);
  const render = (user, name) => {
    who = user;
    const role = renv.run(`Auth.roleFor(${JSON.stringify(user)})`);
    const boot = JSON.parse(JSON.stringify(renv.run(`pageBoot_({ page: 'Restocks', minRole: 'viewer', table: 'Restocks' }, ${JSON.stringify({ email: user, role })})`)));
    boot.baseUrl = 'https://script.google.com/macros/s/TEST/exec';
    let html = fs.readFileSync(path.join(ROOT, 'templates/frontend/RecordsPage.html'), 'utf8');
    html = html.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">')
      .replace("<?!= include('UiKit'); ?>", () => UI_KIT).replace("<?!= include('AppShell'); ?>", () => APP_SHELL)
      .replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));
    const file = path.join(tmpDir, name);
    fs.writeFileSync(file, html);
    return fileUrl(file);
  };
  const p = await browser.newPage({ width: 1366, height: 900 });
  const calls = [];
  await p.expose('__gasCall', async ({ args }) => { calls.push(args[0]); return JSON.parse(JSON.stringify(renv.run(`api(${JSON.stringify(args[0])}, ${JSON.stringify(args[1] || {})})`))); });
  await p.addScript(RUNNER_STUB);
  await p.goto(render('owner@example.com', 'RecordsPage-links.html'), 300);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 2`, 5000);
  assert.deepEqual(await p.eval(`[...document.querySelectorAll('#rp-head th')].map(t => t.textContent)`), ['Product', 'Qty', 'Actions'], 'a link column is named after the record, not "id"');
  assert.deepEqual(await p.eval(`[...document.querySelectorAll('#rp-body tr')].map(r => r.cells[0].textContent).sort()`), ['Cork mat', 'Part 100'], 'names, not ids');
  assert.equal(calls.filter(c => c === 'records.options').length, 1, 'one name lookup for the page of rows');

  // New: the picker lists products by name; there are more than fit, so a search box narrows them
  await p.eval(`document.getElementById('rp-new').click()`);
  await p.waitFor(`!document.getElementById('rp-f-productId').disabled`, 4000);
  assert.deepEqual(await p.eval(`(() => { const s = document.getElementById('rp-f-productId'); return [s.options.length, s.options[1].textContent, document.getElementById('rp-f-productId-find').hidden, document.getElementById('rp-f-productId-status').textContent]; })()`),
    [101, 'Cork mat', false, 'Showing the first 100. Search to find others.']);
  await p.eval(`document.querySelector('.drawer form').elements.qty.value = '3'; document.querySelector('.drawer-footer .btn-primary').click()`);
  await p.waitFor(`document.querySelector('.drawer .field.has-error #rp-f-productId')`, 4000);
  await p.waitFor(`!document.querySelector('.drawer-footer .btn-primary').disabled`, 4000);
  await p.eval(`(() => { const s = document.getElementById('rp-f-productId-find'); s.value = 'foam'; s.dispatchEvent(new Event('input')); })()`);
  await p.waitFor(`document.getElementById('rp-f-productId').options.length === 2`, 4000);
  assert.equal(await p.eval(`document.getElementById('rp-f-productId').options[1].textContent`), 'Foam block');
  assert.equal(await p.eval(`document.getElementById('rp-f-productId-find').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`), false,
    'Enter in the search box is kept from submitting the form');
  await p.eval(`(() => { const s = document.getElementById('rp-f-productId'); s.value = ${JSON.stringify(foam)}; s.dispatchEvent(new Event('change')); document.querySelector('.drawer-footer .btn-primary').click(); })()`);
  await p.waitFor(`!document.querySelector('.drawer') && document.querySelectorAll('#rp-body tr').length === 3`, 4000);
  assert.match(await p.eval(`document.getElementById('rp-body').textContent`), /Foam block/);
  assert.equal(renv.run(`Db.all('Restocks').filter(function (r) { return r.qty === 3; })[0].productId`), foam, 'the link is stored as the record id');

  // Edit a row whose product sorts past the first 100 choices: it stays selected, by name
  await p.eval(`[...document.querySelectorAll('#rp-body tr')].find(r => /Part 100/.test(r.textContent)).querySelector('.col-actions button').click()`);
  await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /Edit/.test(b.textContent)).click()`);
  await p.waitFor(`document.getElementById('rp-f-productId') && !document.getElementById('rp-f-productId').disabled`, 4000);
  assert.deepEqual(await p.eval(`(() => { const s = document.getElementById('rp-f-productId'); return [s.value, s.selectedOptions[0].textContent]; })()`), [last, 'Part 100']);
  await p.eval(`document.querySelector('.drawer-footer .btn').click()`);
  assert.deepEqual(p.errors, []);

  // A viewer at 390 px: the link reads as a name in a disabled control; no horizontal scroll
  await p.viewport(390, 844, true);
  await p.goto(render('view@example.com', 'RecordsPage-links-viewer.html'), 300);
  await p.waitFor(`document.querySelectorAll('#rp-body tr').length === 3 && /Cork mat/.test(document.getElementById('rp-body').textContent)`, 5000);
  await p.eval(`[...document.querySelectorAll('#rp-body tr')].find(r => /Cork mat/.test(r.textContent)).querySelector('.col-actions button').click()`);
  await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /View/.test(b.textContent)).click()`);
  await p.waitFor(`document.getElementById('rp-f-productId') && document.getElementById('rp-f-productId').selectedOptions[0].textContent === 'Cork mat'`, 4000);
  assert.equal(await p.eval(`document.getElementById('rp-f-productId').disabled`), true);
  assert.equal(await overflow(p), 0, 'no horizontal scroll at 390 px');
  assert.deepEqual(p.errors, []);
  await p.close();
});

// view: 'cards' in the page's KIT_PAGES entry (the app maker's "Page layout: Cards"): the records as
// cards — the name as the heading, choices as badges, other list fields as lines — with the same menu,
// empty state and paging; one column at 390 px.
test('RecordsPage: the card layout shows names, badges and lines, edits and archives from the menu; 1366 light, 390 dark', opts, async () => {
  const renv = loadGs(ALL, { activeUser: () => 'owner@example.com' });
  renv.run(`setupDatabase();
    ['name', 'status', 'category', 'price'].forEach(function (f) { SCHEMAS.Products.fields[f].list = true; });
    Db.create('Products', { sku: 'MAT-1', name: 'Cork mat', category: 'Mats', price: 1200, stock: 4 });
    Db.create('Products', { sku: 'BLK-2', name: 'Foam block with a very long name that has to wrap inside its card', category: 'Props', price: 300, stock: 9, status: 'Discontinued' });
    Db.create('Products', { sku: 'STR-3', name: 'Strap', price: 150 });`);
  const render = (name) => {
    const boot = JSON.parse(JSON.stringify(renv.run(`pageBoot_({ page: 'Products', minRole: 'viewer', table: 'Products', view: 'cards' }, { email: 'owner@example.com', role: 'admin' })`)));
    boot.baseUrl = 'https://script.google.com/macros/s/TEST/exec';
    let html = fs.readFileSync(path.join(ROOT, 'templates/frontend/RecordsPage.html'), 'utf8');
    html = html.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">')
      .replace("<?!= include('UiKit'); ?>", () => UI_KIT).replace("<?!= include('AppShell'); ?>", () => APP_SHELL)
      .replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));
    const file = path.join(tmpDir, name);
    fs.writeFileSync(file, html);
    return fileUrl(file);
  };
  for (const [w, theme] of [[390, 'dark'], [1366, 'light']]) { // the desktop pass edits and archives, so it runs last
    const p = await browser.newPage({ width: w, height: 900, mobile: w < 500 });
    await p.setTheme(theme);
    await p.expose('__gasCall', async ({ args }) => JSON.parse(JSON.stringify(renv.run(`api(${JSON.stringify(args[0])}, ${JSON.stringify(args[1] || {})})`))));
    await p.addScript(RUNNER_STUB);
    await p.goto(render('RecordsPage-cards-' + w + '.html'), 300);
    await p.waitFor(`document.querySelectorAll('#rp-cards .rp-item h3').length === 3`, 5000);
    assert.deepEqual(await p.eval(`[document.getElementById('rp-table').hidden, document.getElementById('rp-cards').hidden]`), [true, false], w + ': cards, not the table');
    const cards = await p.eval(`[...document.querySelectorAll('#rp-cards .rp-item')].map(c => ({ title: c.querySelector('h3').textContent,
      badges: [...c.querySelectorAll('.rp-item-badges .badge')].map(b => b.textContent), meta: [...c.querySelectorAll('dt')].map(d => d.textContent + ': ' + d.nextElementSibling.textContent),
      menu: c.querySelector('.rp-item-head button').getAttribute('aria-label') }))`);
    const cork = cards.find(c => c.title === 'Cork mat');
    assert.deepEqual(cork.badges, ['Active']);
    assert.equal(cork.meta[0], 'Category: Mats');
    assert.match(cork.meta[1], /^Price: .*1,200/);
    assert.equal(cork.menu, 'Actions for Cork mat', 'the menu is named after the record (its name field)');
    assert.equal(cards.find(c => c.title === 'Strap').meta[0], 'Category: —');
    if (w === 390) {
      assert.equal(await p.eval(`getComputedStyle(document.getElementById('rp-cards')).gridTemplateColumns.split(' ').length`), 1, 'one column on phones');
      assert.equal(await overflow(p), 0, 'no horizontal scroll at 390 px');
    } else {
      assert.ok(await p.eval(`getComputedStyle(document.getElementById('rp-cards')).gridTemplateColumns.split(' ').length`) >= 3, 'several columns on a desktop');
      // Edit from a card's menu, then archive
      await p.eval(`[...document.querySelectorAll('#rp-cards .rp-item')].find(c => /Strap/.test(c.textContent)).querySelector('.rp-item-head button').click()`);
      await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /Edit/.test(b.textContent)).click()`);
      await p.waitFor(`document.querySelector('.drawer form')`);
      await p.eval(`(() => { const f = document.querySelector('.drawer form'); f.elements.name.value = 'Yoga strap'; document.querySelector('.drawer-footer .btn-primary').click(); })()`);
      await p.waitFor(`[...document.querySelectorAll('#rp-cards h3')].some(h => h.textContent === 'Yoga strap')`, 4000);
      await p.eval(`[...document.querySelectorAll('#rp-cards .rp-item')].find(c => /Yoga strap/.test(c.textContent)).querySelector('.rp-item-head button').click()`);
      await p.eval(`[...document.querySelectorAll('.menu button')].find(b => /Archive/.test(b.textContent)).click()`);
      await p.waitFor(`document.querySelector('.modal')`);
      await p.eval(`document.querySelector('.modal-footer .btn-danger').click()`);
      await p.waitFor(`document.querySelectorAll('#rp-cards .rp-item h3').length === 2`, 4000);
      // A search with no match: the empty state spans the grid
      await p.eval(`(() => { const s = document.getElementById('rp-search'); s.value = 'zzz'; s.dispatchEvent(new Event('input')); })()`);
      await p.waitFor(`document.querySelector('#rp-cards .rp-cards-msg')`, 4000);
      assert.match(await p.eval(`document.querySelector('#rp-cards .rp-cards-msg').textContent`), /No matching records/);
    }
    assert.deepEqual(p.errors, [], w + ' ' + theme);
    await p.close();
  }
});
