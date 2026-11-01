// Headless browser tests (Chrome or Edge via tests/lib/cdp.mjs, no dependencies).
// Skipped automatically when no browser is installed (set BROWSER=/path/to/chrome).
//  - every mockup: no script errors, no horizontal overflow (1366 light, 390 dark)
//  - catalog browser: search, filters, theme, tabs, deep links
//  - detail page: demo frame, the 10 questions, prompt generator, copy
//  - standalone bundle: in-page details, mockup link bridge, docs
//  - templates/frontend (Index/App/Sidebar) rendered against the mock server
// Nothing here talks to Google: server calls go to MockServer.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { ROOT } from './lib/load-gs.mjs';
import { planApp } from '../tools/lib/create-app.mjs';
import { projectBrief } from '../tools/lib/brief.mjs';

const rel = (...p) => path.join(ROOT, ...p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const url = (p, query = '') => fileUrl(rel(p)) + query;
const HAS_BROWSER = !!findBrowser();
const opts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 180000 };

let browser;
let tmp;
before(async () => { if (HAS_BROWSER) browser = await launch(); tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-ui-')); });
after(async () => { if (browser) await browser.close(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows locks */ } });

async function page(width = 1366, height = 900, theme = 'light') {
  const p = await browser.newPage({ width, height, mobile: width < 600 });
  await p.setTheme(theme);
  return p;
}
// clientWidth, not innerWidth: on a phone-sized (mobile) page Chrome widens innerWidth to fit content that is too wide.
const overflow = p => p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
const clearStorage = p => p.eval('(() => { try { localStorage.clear(); } catch (e) {} return true; })()');

// ------------------------------------------------------------ mockups
const MOCKUPS = (function walk(dir, out = []) {
  for (const f of fs.readdirSync(rel(dir), { withFileTypes: true })) {
    const p = dir + '/' + f.name;
    if (f.isDirectory() && f.name !== 'shared') walk(p, out); else if (f.name.endsWith('.html')) out.push(p);
  }
  return out;
})('mockups').sort();

test(`all ${MOCKUPS.length} mockups load without errors or horizontal overflow (1366 light, 390 dark)`, opts, async () => {
  const problems = [];
  for (const [w, theme] of [[1366, 'light'], [390, 'dark']]) {
    const p = await page(w, 900, theme);
    for (const m of MOCKUPS) {
      p.errors.length = 0;
      await p.goto(url(m), 1100);
      const o = await overflow(p);
      const bar = await p.eval(`/STATIC MOCKUP/.test(document.body.textContent)`);
      // What UI.errors reported (client.error): also errors the browser raises as events, e.g. a ResizeObserver loop.
      const reported = await p.eval(`window.MockServer ? MockServer.clientErrors.map(function (r) { return r.kind + ': ' + r.message; }) : []`);
      if (p.errors.length) problems.push(`${m} @${w}: ${p.errors.join(' | ')}`);
      if (reported.length) problems.push(`${m} @${w}: the page reported ${reported.join(' | ')}`);
      if (o > 0) problems.push(`${m} @${w}: horizontal overflow ${o}px`);
      if (!bar) problems.push(`${m} @${w}: missing the STATIC MOCKUP dev bar`);
    }
    await p.close();
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

// ------------------------------------------------------------ sharable app templates
const SHARABLE_PAGES = ['boilerplate/Index.html', 'boilerplate/usersetup.html', 'core/CompanySetup.html',
  'examples/day-01-invoice-tracker/Index.html', 'examples/day-01-invoice-tracker/usersetup.html', 'examples/day-02-expense-tracker/Index.html']
  .map(f => 'sharable-app-templates/' + f);

test(`sharable app template pages load without errors or horizontal overflow (1366 light, 390 dark)`, opts, async () => {
  const problems = [];
  for (const [w, theme] of [[1366, 'light'], [390, 'dark']]) {
    const p = await page(w, 900, theme);
    for (const f of SHARABLE_PAGES) {
      p.errors.length = 0;
      await p.goto(url(f), 1100);
      const o = await overflow(p);
      if (p.errors.length) problems.push(`${f} @${w}: ${p.errors.join(' | ')}`);
      if (o > 0) problems.push(`${f} @${w}: horizontal overflow ${o}px`);
    }
    await p.close();
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

// ------------------------------------------------------------ catalog browser
test('catalog browser: search, filters, theme, tabs and deep links work', opts, async () => {
  const p = await page();
  await p.goto(url('previews/index.html'), 300);
  await clearStorage(p);
  await p.goto(url('previews/index.html'), 800);
  const total = await p.eval(`document.querySelectorAll('.pv-card').length`);
  assert.equal(total, JSON.parse(read('catalog/components.json')).count);

  const typeSearch = q => p.eval(`(() => { const i = document.getElementById('q'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input')); return true; })()`);
  await typeSearch('kanban');
  await p.wait(400);
  const kanban = await p.eval(`[...document.querySelectorAll('.pv-card h3')].map(x => x.textContent)`);
  assert.ok(kanban.length >= 1 && kanban.length < total, 'search narrows results');
  assert.ok(kanban.some(t => /kanban/i.test(t)), 'kanban card found: ' + kanban.join(', '));
  await typeSearch('zzzz-no-such-thing');
  await p.wait(400);
  assert.equal(await p.eval(`!!document.querySelector('.pv-grid .empty-state')`), true, 'empty state shown');
  await typeSearch('');
  await p.wait(400);

  // Category + implementation + context filters
  await p.eval(`document.querySelector('#filters input[value="dashboards"]').click()`);
  const dashboards = await p.eval(`document.querySelectorAll('.pv-card').length`);
  assert.ok(dashboards > 0 && dashboards < total);
  assert.equal(await p.eval(`[...document.querySelectorAll('.pv-card-meta span:first-child')].every(s => s.textContent === 'Dashboards & analytics')`), true);
  await p.eval(`(() => { const s = document.getElementById('ctx'); s.value = 'sidebar'; s.dispatchEvent(new Event('change')); return true; })()`);
  const sidebarOk = await p.eval(`document.querySelectorAll('.pv-card').length`);
  assert.ok(sidebarOk <= dashboards);
  assert.ok(await p.eval(`document.querySelectorAll('.pv-active-filters .tag').length`) >= 2, 'active filter chips');
  await p.eval(`[...document.querySelectorAll('#filters button')].find(b => /Clear all/.test(b.textContent)).click()`);
  assert.equal(await p.eval(`document.querySelectorAll('.pv-card').length`), total, 'clear restores all');

  // Theme cycles system → light → dark
  const before1 = await p.eval(`document.documentElement.getAttribute('data-theme')`);
  await p.eval(`document.querySelector('#theme-slot button').click()`);
  const after1 = await p.eval(`document.documentElement.getAttribute('data-theme')`);
  assert.notEqual(before1, after1);

  // Tabs and a deep link
  for (const tab of ['mapping', 'capabilities', 'integrations', 'skills']) {
    await p.eval(`document.getElementById('tab-${tab}').click()`);
    await p.wait(150);
    assert.equal(await p.eval(`!document.getElementById('panel-${tab}').hidden && document.querySelectorAll('#panel-${tab} .pv-item').length > 0`), true, tab);
  }
  await p.eval(`location.hash = 'mapping/save-record'`);
  await p.wait(300);
  assert.equal(await p.eval(`!!document.querySelector('#mapping-save-record.is-target details[open]')`), true, 'deep link opens the mapping');
  assert.equal(await overflow(p), 0);
  assert.deepEqual(p.errors, []);
  await p.close();

  const m = await page(390, 844, 'dark');
  await m.goto(url('previews/index.html'), 800);
  assert.equal(await overflow(m), 0, 'no overflow at 390 px');
  assert.deepEqual(m.errors, []);
  await m.close();
});

// ------------------------------------------------------------ detail page
test('detail page: demo, the 10 questions, prompt generator and copy', opts, async () => {
  const p = await page();
  await p.goto(url('previews/component-details.html', '?id=crud-data-table'), 300);
  await clearStorage(p);
  await p.goto(url('previews/component-details.html', '?id=crud-data-table'), 1800);
  const info = await p.eval(`({ h: [...document.querySelectorAll('.pv-q h2')].map(x => x.textContent), src: document.querySelector('.pv-demo iframe').getAttribute('src'), label: document.querySelector('.pv-demo-bar').textContent })`);
  assert.equal(info.h.length, 11);
  for (const q of ['What am I looking at?', 'What business problem does it solve?', 'When should I use it?', 'What will the user experience look like?',
    'Which Apps Script functions and services are involved?', 'Which HTML, CSS and JavaScript techniques are involved?', 'What files do I need?',
    'How do I connect the interface to Google Sheets or another Google service?', 'What changes make the mockup production-ready?',
    'What are the limitations, security risks and performance implications?']) assert.ok(info.h.some(t => t.includes(q)), q);
  assert.match(info.src, /mockups\/tables\/crud-data-table\.html\?kit-theme=/);
  assert.match(info.label, /not connected to Apps Script/);

  // Prompt generator: typed values flow into the prompt
  await p.eval(`(() => { const i = document.getElementById('p-project'); i.value = 'D:\\\\Projects\\\\studio-crm'; i.dispatchEvent(new Event('input')); return true; })()`);
  const prompt = await p.eval(`document.getElementById('p-out').value`);
  assert.match(prompt, /^\/gas:gas-ui-ux-builder crud-data-table D:\\Projects\\studio-crm/);
  assert.match(prompt, /Inspect my project first/);
  assert.match(prompt, /mockups\/tables\/crud-data-table\.html/);
  assert.doesNotMatch(prompt, /\{\{\w+\}\}/, 'all placeholders filled');

  // Copy shows feedback (clipboard or the execCommand fallback)
  await p.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Copy prompt')).click()`);
  await p.waitFor(`document.querySelector('.toast')`, 3000);

  // Device switch scales the frame
  await p.eval(`[...document.querySelectorAll('.pv-demo-bar button')].find(b => b.textContent.includes('Phone')).click()`);
  assert.equal(await p.eval(`document.querySelector('.pv-demo iframe').style.width`), '390px');
  assert.deepEqual(p.errors, []);

  // Unknown id and a pattern without a mockup
  await p.goto(url('previews/component-details.html', '?id=nope'), 500);
  assert.equal(await p.eval(`/Component not found/.test(document.body.textContent)`), true);
  await p.goto(url('previews/component-details.html', '?id=offline-pwa'), 600);
  assert.equal(await p.eval(`!document.querySelector('.pv-demo iframe') && /No interactive demo/.test(document.body.textContent)`), true);
  assert.deepEqual(p.errors, []);
  await p.close();
});

// ------------------------------------------------------------ standalone bundle
test('standalone bundle works from a single file', opts, async () => {
  const p = await page();
  await p.goto(url('dist/gas-kit-standalone.html'), 1200);
  assert.equal(await p.eval(`document.querySelectorAll('.pv-card').length`), JSON.parse(read('catalog/components.json')).count);
  await p.eval(`location.hash = 'c/crud-data-table'`);
  await p.waitFor(`(() => { const f = document.querySelector('#panel-detail iframe'); return f && f.contentDocument && f.contentDocument.querySelectorAll('#body tr').length > 3; })()`, 8000);
  // A navigation link inside the mockup is routed by the parent (no file needed)
  await p.eval(`(() => { const d = document.querySelector('#panel-detail iframe').contentDocument; [...d.querySelectorAll('a.nav-link')].find(a => /kanban/.test(a.getAttribute('href'))).click(); return true; })()`);
  await p.waitFor(`document.querySelector('#panel-detail iframe').getAttribute('data-mockup') === 'mockups/kanban/kanban-board.html'`, 4000);
  // A mockup's choices (MockServer.switches: ?view=, ?as=) reload its frame; the parent passes the query in.
  await p.eval(`location.hash = 'c/records-page'`);
  await p.waitFor(`(() => { const f = document.querySelector('#panel-detail iframe'); return f && f.getAttribute('data-mockup') === 'mockups/tables/records-page.html' && f.contentDocument && f.contentDocument.querySelectorAll('#rp-body tr').length > 3; })()`, 8000);
  await p.eval(`(() => { const d = document.querySelector('#panel-detail iframe').contentDocument; [...d.querySelectorAll('.mock-switches a')].find(a => a.textContent === 'Cards').click(); return true; })()`);
  await p.waitFor(`(() => { const f = document.querySelector('#panel-detail iframe'); return f.getAttribute('data-query') === '?view=cards' && f.contentDocument && f.contentDocument.querySelectorAll('#rp-cards .rp-item-title').length > 3; })()`, 8000);
  await p.eval(`location.hash = 'doc/recipes/09-locks-concurrency.md'`);
  await p.waitFor(`document.querySelectorAll('.pv-md pre').length > 0 && document.querySelectorAll('.pv-doc-nav .nav-link').length > 20`, 3000);
  assert.equal(await p.eval(`document.querySelectorAll('.pv-md script, .pv-md iframe').length`), 0, 'markdown is rendered as text, never as markup');
  const probe = await p.eval(`(() => {
    const host = document.createElement('div');
    PV.renderMarkdown('<img src=x onerror="window.__md=1"> <script>window.__md=2</' + 'script>\\n\\n[click](javascript:alert(1)) **<b>x</b>** | not a table', 'README.md').forEach(n => host.appendChild(n));
    return { tags: host.querySelectorAll('img, script, b').length, js: host.querySelectorAll('a[href^="javascript"]').length, text: host.textContent, flag: !!window.__md };
  })()`);
  assert.equal(probe.tags, 0, 'HTML in Markdown stays text');
  assert.equal(probe.js, 0, 'javascript: links are not created');
  assert.equal(probe.flag, false);
  assert.match(probe.text, /<img src=x/);
  assert.deepEqual(p.errors, []);
  await p.close();
});

// ------------------------------------------------------------ templates/frontend against the mock server
function renderTemplate(file, boot, setup) {
  const escapeAttr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let html = read('templates/frontend/' + file);
  // Stand-ins for what HtmlService does on the server. Web app pages get the viewport tag from
  // renderPage_ (addMetaTag); sidebars and dialogs don't.
  if (file !== 'Sidebar.html') html = html.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">');
  html = html.split("<?!= include('UiKit'); ?>").join(read('templates/frontend/UiKit.html') + '<script>' + read('mockups/shared/mock.js') + '</script>' +
    '<script>MockServer.settings.latency = 0;' + setup + '</script>');
  html = html.split("<?!= include('App'); ?>").join(fs.existsSync(rel('templates/frontend/App.html')) ? read('templates/frontend/App.html') : '');
  html = html.split('<?= bootJson ?>').join(escapeAttr(JSON.stringify(boot)));
  assert.ok(!html.includes('<?'), file + ': unhandled scriptlet');
  const out = path.join(tmp, file);
  fs.writeFileSync(out, html);
  return fileUrl(out);
}
const CUSTOMERS = `MockServer.table('Customers', {
  searchable: ['name', 'email', 'phone', 'city'],
  fields: { name: { type: 'string', required: true, max: 120 }, email: { type: 'email', unique: true }, phone: { type: 'phone' }, city: { type: 'string' },
    status: { type: 'enum', values: ['Lead', 'Active', 'Paused', 'Churned'], default: 'Lead' }, notes: { type: 'text' }, createdAt: { type: 'datetime', readOnly: true } },
  rows: [
    { id: 'c1', name: 'Asha Test', email: 'asha@example.com', phone: '919100000001', city: 'Pune', status: 'Active', notes: '', createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z' },
    { id: 'c2', name: 'Ravi Sample', email: 'ravi@example.com', phone: '919100000002', city: 'Indore', status: 'Lead', notes: '', createdAt: '2026-10-02T10:00:00.000Z', updatedAt: '2026-10-02T10:00:00.000Z' },
    // Hostile sheet data: must render as text, never as markup.
    { id: 'c3', name: '<img src=x onerror="window.__pwned=1">Eve', email: 'eve@example.com', phone: '', city: '<b>bold</b>', status: 'Lead', notes: '', createdAt: '2026-10-03T10:00:00.000Z', updatedAt: '2026-10-03T10:00:00.000Z' }
  ] });`;

test('UI.errors: an unhandled page error shows one calm message and is reported once; rejections and failed calls too; at most 5 per page', opts, async () => {
  const file = path.join(tmp, 'errors.html');
  fs.writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fileUrl(rel('mockups/shared/ui.css'))}"></head>
<body data-boot='{"page":"Demo"}'><main id="main"><button id="boom" type="button">Break</button></main>
<script src="${fileUrl(rel('mockups/shared/ui.js'))}"></script><script src="${fileUrl(rel('mockups/shared/mock.js'))}"></script>
<script>MockServer.settings.latency = 0; document.getElementById('boom').addEventListener('click', function () { var missing = null; missing.textContent = 'x'; });</script></body></html>`);
  const p = await page();
  await p.goto(fileUrl(file), 300);
  const reports = () => p.eval('JSON.parse(JSON.stringify(MockServer.clientErrors))');
  await p.eval(`document.getElementById('boom').click()`);
  await p.waitFor('MockServer.clientErrors.length === 1', 3000);
  let r = await reports();
  assert.equal(r[0].kind, 'error');
  assert.equal(r[0].page, 'Demo');
  assert.match(r[0].message, /Cannot set properties of null/);
  assert.ok(r[0].line > 0 && /errors\.html/.test(r[0].source));
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 1, 'one message for the person');
  await p.eval(`document.getElementById('boom').click()`);
  await p.wait(200);
  assert.equal((await reports()).length, 1, 'the same error is reported once');

  await p.eval(`(Promise.reject(new Error('lost promise')), true)`);
  await p.eval(`(gasRun('no.such.action'), true)`); // nobody catches its rejection
  await p.waitFor('MockServer.clientErrors.length === 3', 3000);
  r = await reports();
  assert.deepEqual(r.slice(1).map(x => [x.kind, x.message, x.code]).sort(), [['rejection', 'Unknown action "no.such.action" (no mock route).', 'NOT_FOUND'], ['rejection', 'lost promise', '']]);
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 1, 'still one message');

  // google.script.run's failure handler (6-minute limit, auth, multi-account): the page handles the error,
  // the report says which call failed; client.error itself goes through the same runner.
  await p.eval(`(function () {
    const runner = { withSuccessHandler: function (fn) { runner.ok = fn; return runner; }, withFailureHandler: function (fn) { runner.fail = fn; return runner; },
      api: function (action, payload) { const ok = runner.ok, fail = runner.fail;
        setTimeout(function () { if (action === 'client.error') { MockServer.clientErrors.push(payload); ok({ ok: true, data: { logged: true } }); } else fail(new Error('Exceeded maximum execution time')); }, 0); } };
    window.google = { script: { run: runner } };
    gasRun('records.list', { table: 'Customers' }).catch(function () {});
    return true;
  })()`);
  await p.waitFor('MockServer.clientErrors.length === 4', 3000);
  r = await reports();
  assert.deepEqual([r[3].kind, r[3].action, r[3].code, r[3].message], ['call', 'records.list', 'NETWORK', 'Exceeded maximum execution time']);
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 1, 'a failed call shows the page\'s own error, no extra message');

  await p.eval(`(window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' })), true)`);
  await p.wait(300);
  assert.equal((await reports()).length, 4, '"Script error." (a script of another origin: no details) is not reported');
  for (let i = 0; i < 6; i++) await p.eval(`(setTimeout(function () { throw new Error('distinct ${i}'); }), true)`);
  await p.wait(600);
  r = await reports();
  assert.equal(r.length, 5, 'at most 5 reports per page load; "Script error." (another origin) is skipped');

  // A ResizeObserver loop notice is an error event too (MDN: the layout settles a frame later): reported, no message.
  await p.goto(fileUrl(file), 300);
  await p.eval(`(window.dispatchEvent(new ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications.' })), true)`);
  await p.waitFor('MockServer.clientErrors.length === 1', 3000);
  assert.equal((await reports())[0].kind, 'resize');
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 0, 'nothing failed: no message for the person');
  await p.eval(`document.getElementById('boom').click()`);
  await p.waitFor('MockServer.clientErrors.length === 2', 3000);
  assert.equal(await p.eval(`document.querySelectorAll('.toast-danger').length`), 1, 'a real error after it still gets the message');
  await p.close();
});

test('templates/frontend Index + App render and work against the mock server', opts, async () => {
  const setup = CUSTOMERS + `
    const jobs = [];
    MockServer.routes({
      'session.get': () => ({ email: 'owner@example.com', role: 'admin', appName: 'Studio CRM', timeZone: 'Asia/Kolkata' }),
      'dashboard.kpis': () => ({ days: 2, x: ['2026-10-18T06:30:00.000Z', '2026-10-19T06:30:00.000Z'], collectedByDay: [3000, 5000], previousByDay: [2000, 0],
        kpis: { collected: 8000, collectedPrev: 2000, due: 40000, dueCount: 9, overdue: 12000, overdueCount: 3, goal: null, goalDone: 8000 }, byPlan: [], recent: [] }),
      'jobs.list': () => jobs,
      'jobs.start': (p) => { const j = { id: 'j' + (jobs.length + 1), type: p.type, status: 'DONE', processed: 3, total: 3, percent: 100, message: 'Done', createdBy: 'owner@example.com', createdAt: '2026-10-17T10:00:00.000Z' }; jobs.unshift(j); return j; },
      'jobs.cancel': (p) => jobs.find(j => j.id === p.id)
    });`;
  const p = await page();
  await p.goto(renderTemplate('Index.html', { page: 'Index', appName: 'Studio CRM' }, setup), 900);
  await p.waitFor(`document.querySelectorAll('.kpis .kpi').length === 4 && document.querySelector('.chart-host svg')`, 5000);
  assert.match(await p.eval(`document.getElementById('user-chip').textContent`), /owner@example\.com/);
  assert.equal(await p.eval(`document.getElementById('brand-name').textContent`), 'Studio CRM');

  await p.eval(`document.querySelector('.nav-link[data-route="customers"]').click()`);
  await p.waitFor(`document.querySelectorAll('#view tbody tr').length === 3`, 4000);
  const hostile = await p.eval(`({ img: document.querySelectorAll('#view tbody img, #view tbody b').length, pwned: !!window.__pwned, text: document.querySelector('#view tbody').textContent })`);
  assert.equal(hostile.img, 0, 'sheet data must not become markup');
  assert.equal(hostile.pwned, false);
  assert.match(hostile.text, /<img src=x onerror=/);
  await p.eval(`(() => { const i = document.querySelector('#view input[type=search]'); i.value = 'Asha'; i.dispatchEvent(new Event('input')); return true; })()`);
  await p.waitFor(`document.querySelectorAll('#view tbody tr').length === 1`, 4000);

  // Create through the drawer form; server-side style validation errors map to fields
  await p.eval(`[...document.querySelectorAll('#view button')].find(b => /New customer/.test(b.textContent)).click()`);
  await p.waitFor(`document.querySelector('.drawer form')`, 2000);
  await p.eval(`(() => { const f = document.querySelector('.drawer form'); f.elements.name.value = 'Meera Example'; f.elements.email.value = 'meera@example.com'; f.requestSubmit(); return true; })()`);
  await p.waitFor(`[...document.querySelectorAll('.toast')].some(t => /Created Meera Example/.test(t.textContent))`, 4000);

  await p.eval(`document.querySelector('.nav-link[data-route="jobs"]').click()`);
  await p.waitFor(`/No jobs yet/.test(document.getElementById('view').textContent)`, 4000);
  await p.eval(`[...document.querySelectorAll('#view button')].find(b => /Audit missing emails/.test(b.textContent)).click()`);
  await p.waitFor(`/auditMissingEmails/.test(document.getElementById('view').textContent)`, 4000);
  assert.deepEqual(p.errors, []);

  await p.viewport(390, 844, true);
  await p.wait(300);
  assert.equal(await overflow(p), 0, 'no overflow at 390 px');
  await p.close();

  // A signed-in user without a role sees the access message, not the app.
  const q = await page();
  await q.goto(renderTemplate('Index.html', { page: 'Index', appName: 'Studio CRM' }, CUSTOMERS + `MockServer.routes({ 'session.get': () => ({ email: 'visitor@example.com', role: 'none' }) });`), 900);
  await q.waitFor(`/don't have access yet/.test(document.body.textContent)`, 4000);
  assert.deepEqual(q.errors, []);
  await q.close();
});

test('templates/frontend Sidebar renders the selected row and saves a note', opts, async () => {
  const setup = CUSTOMERS + `
    window.google = { script: { host: { close: function () {}, editor: { focus: function () {} } } } }; // HtmlService client stub (no .run → MockServer)
    MockServer.routes({ 'sheet.selection': () => ({ sheet: 'Customers', row: 5, table: 'Customers', record: { id: 'c1', name: 'Asha Test', email: 'asha@example.com', status: 'Active', notes: '', updatedAt: '2026-10-01T10:00:00.000Z' }, reason: null }) });`;
  const p = await page(300, 760);
  await p.goto(renderTemplate('Sidebar.html', { page: 'Sidebar', appName: 'Studio CRM' }, setup), 900);
  await p.waitFor(`/Asha Test/.test(document.getElementById('record').textContent)`, 4000);
  assert.match(await p.eval(`document.getElementById('record').textContent`), /Customers · row 5/);
  await p.eval(`(() => { document.getElementById('note').value = 'Prefers mornings'; document.getElementById('note-form').requestSubmit(); return true; })()`);
  await p.waitFor(`[...document.querySelectorAll('.toast')].some(t => /Saved on row 5/.test(t.textContent))`, 4000);
  assert.equal(await overflow(p), 0, 'fits a 300 px sidebar');
  assert.deepEqual(p.errors, []);
  await p.close();
});

// ------------------------------------------------------------ branding
test('branding: any brand colour keeps 4.5:1 text contrast in both themes; Settings previews name, colour and logo live', opts, async () => {
  const p = await page(1366, 900, 'light');
  await p.goto(fileUrl(rel('mockups/admin/settings-configuration.html')), 600);
  await p.waitFor(`!!document.getElementById('s-brandColor')`, 4000);

  // UI.brand.palette: every token pair that carries text passes WCAG AA, whatever colour an admin picks.
  const bad = await p.eval(`(() => {
    const c = UI.brand.contrast, out = [];
    ['#ffff00', '#00ffff', '#ffffff', '#000000', '#7c3aed', '#ff0000', '#0f766e', '#22c55e'].forEach(hex => {
      const pal = UI.brand.palette(hex), L = pal.light, D = pal.dark;
      const checks = [
        ['light primary on white', c(L['--primary'], '#ffffff')], ['light primary on bg', c(L['--primary'], '#f5f6f8')],
        ['light ink on primary', c(L['--primary-ink'], L['--primary'])], ['light soft-ink on soft', c(L['--primary-soft-ink'], L['--primary-soft'])],
        ['dark primary on surface', c(D['--primary'], '#161a20')], ['dark primary on bg', c(D['--primary'], '#0e1115')],
        ['dark ink on primary', c(D['--primary-ink'], D['--primary'])], ['dark soft-ink on surface', c(D['--primary-soft-ink'], '#161a20')]
      ];
      checks.forEach(([name, r]) => { if (r < 4.5) out.push(hex + ' ' + name + ' ' + r.toFixed(2)); });
    });
    if (UI.brand.palette('red') !== null || UI.brand.palette('#12345') !== null) out.push('accepted a non-#rrggbb colour');
    return out;
  })()`);
  assert.deepEqual(bad, []);

  // Live preview: typing a name and picking a colour re-brands the shell before saving.
  await p.eval(`(() => {
    const name = document.getElementById('s-appName'); name.value = 'Acme Desk'; name.dispatchEvent(new Event('input', { bubbles: true }));
    const col = document.getElementById('s-brandColor'); col.value = '#ffe600'; col.dispatchEvent(new Event('input', { bubbles: true }));
    return true; })()`);
  assert.equal(await p.eval(`document.querySelector('.app-brand .brand-name').textContent`), 'Acme Desk');
  const primary = await p.eval(`getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()`);
  assert.ok(await p.eval(`UI.brand.contrast(${JSON.stringify(primary)}, '#ffffff') >= 4.5`), 'yellow is darkened for readable buttons: ' + primary);
  assert.match(await p.eval(`document.getElementById('color-help').textContent`), /4\.5:1/);
  await p.setTheme('dark');
  const dark = await p.eval(`getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()`);
  assert.ok(await p.eval(`UI.brand.contrast(${JSON.stringify(dark)}, '#161a20') >= 4.5`), 'dark theme gets its own readable shade: ' + dark);
  await p.setTheme('light');

  // Logo upload: a tiny PNG through the real FileReader path → shell logo becomes the uploaded image.
  await p.eval(`(() => {
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), ch => ch.charCodeAt(0));
    const input = document.querySelector('#sec-branding input[type=file]');
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'logo.png', { type: 'image/png' }));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    return true; })()`);
  await p.waitFor(`((document.querySelector('.app-brand img.logo-img') || {}).src || '').startsWith('data:image/png;base64,')`, 4000);
  assert.equal(await p.eval(`document.querySelector('.app-brand img.logo-img').getAttribute('alt')`), '', 'decorative: the app name is next to it');

  await p.viewport(390, 844, true);
  await p.wait(150);
  assert.equal(await overflow(p), 0, 'settings fit 390 px');
  assert.deepEqual(p.errors, []);
  await p.close();
});

// ------------------------------------------------------------ sign-in (password accounts)
test('sign-in mockup: forgot password with a code, forced change of a temporary password, sign out; fits 390 px dark', opts, async () => {
  const p = await page(390, 844, 'dark');
  await p.goto(fileUrl(rel('mockups/admin/sign-in.html')), 600);
  await p.waitFor(`!!document.getElementById('si-login')`, 4000);
  assert.equal(await p.eval(`document.querySelector('.devbar').hasAttribute('inert')`), false, 'mock bar stays usable');
  assert.equal(await p.eval(`document.getElementById('si-password').getAttribute('autocomplete')`), 'current-password', 'password managers can fill it');
  assert.equal(await overflow(p), 0, 'sign-in fits 390 px');

  const fill = (id, v) => p.eval(`(() => { const i = document.getElementById(${JSON.stringify(id)}); i.value = ${JSON.stringify(v)}; return true; })()`);
  const submit = () => p.eval(`(() => { document.querySelector('.signin form').requestSubmit(); return true; })()`);

  // Forgot password → code (mock shows it in a toast) → new password → back to sign-in.
  await fill('si-login', 'demo@example.com');
  await p.eval(`[...document.querySelectorAll('.signin button')].find(b => /Forgot/.test(b.textContent)).click()`);
  await p.waitFor(`/Email me a code/.test(document.querySelector('.signin').textContent)`, 3000);
  await submit();
  await p.waitFor(`!!document.getElementById('si-code')`, 4000);
  const mockCode = await p.eval(`((document.querySelector('.toast-region').textContent.match(/code is ([0-9]{8})/)) || [])[1]`);
  assert.match(mockCode, /^[0-9]{8}$/);
  await fill('si-code', mockCode);
  await fill('si-password', 'short');
  await fill('si-confirm', 'short');
  await submit();
  await p.waitFor(`/15 characters/.test(document.querySelector('.signin').textContent)`, 3000);
  await fill('si-password', 'orchard-pebble-ribbon-8');
  await fill('si-confirm', 'orchard-pebble-ribbon-9');
  await submit();
  assert.match(await p.eval(`document.querySelector('.signin').textContent`), /do not match/);
  await fill('si-confirm', 'orchard-pebble-ribbon-8');
  await submit();
  await p.waitFor(`/Password changed/.test(document.querySelector('.signin').textContent)`, 4000);
  await fill('si-password', 'orchard-pebble-ribbon-8');
  await submit();
  await p.waitFor(`!document.querySelector('.signin') && /Demo Staff/.test(document.getElementById('session').textContent)`, 4000);

  // Sign out → a temporary-password account must choose its own password.
  await p.eval(`[...document.querySelectorAll('#session button')].find(b => /Sign out/.test(b.textContent)).click()`);
  await p.waitFor(`!!document.getElementById('si-login')`, 4000);
  await fill('si-login', 'newhire');
  await fill('si-password', 'Tmp7kQ2xR9wPfAhD');
  await submit();
  await p.waitFor(`!!document.getElementById('si-confirm')`, 4000);
  await fill('si-password', 'lantern-maple-copper-3');
  await fill('si-confirm', 'lantern-maple-copper-3');
  await submit();
  await p.waitFor(`!document.querySelector('.signin') && /New Hire/.test(document.getElementById('session').textContent)`, 4000);
  assert.equal(await overflow(p), 0);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('users mockup: add a person with an app password shows the temporary password once; account actions', opts, async () => {
  const p = await page(1366, 900, 'light');
  await p.goto(fileUrl(rel('mockups/admin/user-management.html')), 600);
  await p.waitFor(`/Locked/.test(document.getElementById('panel').textContent)`, 4000);
  await p.eval(`document.getElementById('invite').click()`);
  await p.eval(`(() => { document.getElementById('u-email').value = 'field.agent@example.com'; document.getElementById('u-name').value = 'Field Agent';
    document.querySelector('input[name=signIn][value=password]').checked = true;
    [...document.querySelectorAll('.modal button')].find(b => /Add user/.test(b.textContent)).click(); return true; })()`);
  await p.waitFor(`[...document.querySelectorAll('.modal')].some(m => /Temporary password/.test(m.textContent))`, 4000);
  const temp = await p.eval(`document.querySelector('.modal code').textContent`);
  assert.match(temp, /^[A-HJ-NP-Za-km-z2-9]{16}$/);
  await p.eval(`[...document.querySelectorAll('.modal button')].find(b => /Done/.test(b.textContent)).click()`);
  await p.waitFor(`/field.agent@example.com/.test(document.getElementById('panel').textContent)`, 4000);
  const row = await p.eval(`[...document.querySelectorAll('#panel tr')].find(r => /field.agent/.test(r.textContent)).textContent`);
  assert.match(row, /Password/);
  assert.match(row, /Temporary/);
  await p.viewport(390, 844, true);
  await p.wait(150);
  assert.equal(await overflow(p), 0, 'users table stacks at 390 px');
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('New project tab: deep link from a component, blueprint switch, live plan equal to planApp, command, 390 px dark bundle', opts, async () => {
  const comp = JSON.parse(read('catalog/components.json')).items.find(c => c.mockup === 'mockups/business/payment-tracker.html');
  assert.ok(comp, 'a component uses the payment-tracker mockup');
  const want = planApp({ blueprint: 'crm', name: 'Acme CRM', pages: [...planApp({ blueprint: 'crm', name: 'x' }).options.pages, 'Payments'] });
  for (const [file, w, theme] of [['previews/index.html', 1366, 'light'], ['dist/gas-kit-standalone.html', 390, 'dark']]) {
    const p = await page(w, 900, theme);
    await p.goto(url(file), 600);
    await clearStorage(p);
    if (file.startsWith('previews')) { // the component page links to the wizard with its page preselected
      await p.goto(url('previews/component-details.html', '?id=' + encodeURIComponent(comp.id)), 600);
      const href = await p.eval(`(function () { var a = [...document.querySelectorAll('a.btn')].find(function (x) { return /Start a project/.test(x.textContent); }); return a && a.getAttribute('href'); })()`);
      assert.equal(href, 'index.html#project/Payments');
    }
    await p.goto(url(file, '#project/Payments'), 900);
    assert.equal(await p.eval(`document.getElementById('tab-project').getAttribute('aria-selected')`), 'true', file);
    await p.eval(`document.querySelector('input[name=pv-bp][value=crm]').click()`);
    await p.eval(`(function () { var n = document.getElementById('pj-name'); n.value = 'Acme CRM'; n.dispatchEvent(new Event('input')); })()`);
    await p.wait(150);
    assert.equal(await p.eval(`document.querySelector('#panel-project input[type=checkbox][value=Payments]').checked`), true, 'the linked page survives the blueprint switch');
    const stats = await p.eval(`Object.fromEntries([...document.querySelectorAll('.pv-stat')].map(function (s) { return [s.querySelector('.muted').textContent, Number(s.querySelector('strong').textContent)]; }))`);
    assert.deepEqual(stats, { Pages: want.options.pages.length, 'Server modules': want.modules.length, Tables: want.tables.length, 'Google permissions': want.scopes.length,
      'Script Properties': want.properties.required.length + want.properties.optional.length, Triggers: want.triggers.length }, file);
    const cmd = await p.eval(`document.querySelector('.pv-cmd').textContent`);
    assert.match(cmd, /--dry-run/);
    assert.ok(cmd.trim().endsWith('node tools/create-app.mjs --blueprint crm --name "Acme CRM" --pages ' + want.options.pages.join(',') + ' --out ../acme-crm'), cmd);
    assert.equal(await p.eval(`[...document.querySelectorAll('#panel-project a.btn')].find(function (a) { return /own page/.test(a.textContent); }).getAttribute('href')`), file.startsWith('previews') ? 'app-maker.html' : 'gas-app-maker.html', 'link to the app maker page');

    // The project prompt: the same Markdown as create-app --brief (tools/lib/brief.mjs), and a .md download
    await p.eval(`(function () {
      var g = document.getElementById('pj-b-goal'); g.value = 'Track every deal.'; g.dispatchEvent(new Event('input'));
      document.querySelector('#panel-project input[type=checkbox][value=chat]').click();
      var a = document.getElementById('pj-agent'); a.value = 'codex'; a.dispatchEvent(new Event('change'));
    })()`);
    await p.wait(150);
    const shown = await p.eval(`document.querySelector('.pv-brief').textContent`);
    const expected = projectBrief({ blueprint: 'crm', name: 'Acme CRM', company: '', color: '#0f766e', logo: '', locale: 'en-IN', currency: 'INR', timeZone: 'Asia/Kolkata', supportEmail: '',
      pages: want.options.pages, standalone: false, agent: 'codex', detail: 'full', extras: ['chat'], goal: 'Track every deal.' });
    const today = (s) => s.replace(/Made on \d{4}-\d{2}-\d{2} /, 'Made on DATE ');
    assert.equal(today(shown), today(expected), file + ': wizard prompt = create-app --brief');
    const saved = await p.eval(`(function () { var got = null; var keep = UI.download; UI.download = function (n, t, m) { got = [n, t.length, m]; };
      [...document.querySelectorAll('#panel-project button')].find(function (b) { return /Download \\.md/.test(b.textContent); }).click(); UI.download = keep; return got; })()`);
    assert.deepEqual(saved, ['acme-crm-brief.md', expected.length, 'text/markdown;charset=utf-8'], file + ': download');

    await p.eval(`(function () { var s = document.getElementById('pj-auth'); s.value = 'password'; s.dispatchEvent(new Event('change')); })()`);
    assert.match(await p.eval(`document.querySelector('#panel-project .pv-review-block').textContent`), /ANYONE_ANONYMOUS/, 'app accounts → anyone, even anonymous');
    assert.match(await p.eval(`document.querySelector('.pv-cmd').textContent`), /--auth password/);
    await p.eval(`(function () { var c = document.getElementById('pj-currency'); c.value = 'rupees'; c.dispatchEvent(new Event('input')); })()`);
    assert.match(await p.eval(`document.querySelector('#panel-project .alert-warning').textContent`), /Currency/);
    assert.equal(await overflow(p), 0, file + ' horizontal overflow');
    assert.deepEqual(p.errors, [], file);
    await clearStorage(p);
    await p.close();
  }
});

test('App maker on its own page: own tables, answers load and save, deep link, 390 px dark bundle', opts, async () => {
  const answers = { format: 'gas-app-maker/1', blueprint: 'starter', name: 'Field Ops', goal: 'Track work orders.', agent: 'codex',
    tables: [{ name: 'WorkOrders', fields: [{ name: 'title', type: 'string', required: true }, { name: 'priority', type: 'enum', values: ['Low', 'High'] }] }] };
  for (const [file, w, theme, catalog] of [['previews/app-maker.html', 1366, 'light', 'index.html'], ['dist/gas-app-maker.html', 390, 'dark', 'gas-kit-standalone.html#components']]) {
    const p = await page(w, 900, theme);
    await p.goto(url(file), 600);
    await clearStorage(p);
    await p.goto(url(file, '#Payments'), 900); // deep link: #<Page> adds that page
    assert.equal(await p.eval(`document.querySelector('#maker input[type=checkbox][value=Payments]').checked`), true, file + ': deep link');
    assert.equal(await p.eval(`document.querySelector('a.btn-ghost[href]').getAttribute('href')`), catalog, file + ': link to the catalog');
    assert.equal(await p.eval(`KitProjectPage.load(${JSON.stringify(answers)})`), true, file + ': load');
    await p.wait(150);
    assert.equal(await p.eval(`document.getElementById('pj-name').value`), 'Field Ops');
    assert.equal(await p.eval(`document.getElementById('pj-b-goal').value`), 'Track work orders.');
    assert.equal(await p.eval(`document.getElementById('pj-agent').value`), 'codex');
    assert.equal(await p.eval(`document.querySelector('.pv-tb input[aria-label="Table name"]').value`), 'WorkOrders');
    assert.equal(await p.eval(`document.querySelector('.pv-tb-values').value`), 'Low, High');
    const shown = await p.eval(`document.querySelector('.pv-brief').textContent`);
    assert.equal(shown.split('\n')[0], '$gas-app-blueprints');
    assert.match(shown, /### WorkOrders \(your own table\)/);
    assert.match(await p.eval(`document.querySelector('.pv-cmd').textContent`), /--answers field-ops-answers\.json --out \.\.\/field-ops/);
    // a bad field name is explained next to the tables, and the prompt waits for a fix
    await p.eval(`(function () { var i = document.querySelector('.pv-tb-field input[aria-label="Field name"]'); i.value = 'Bad Name'; i.dispatchEvent(new Event('input')); })()`);
    assert.match(await p.eval(`document.querySelector('#maker .alert-danger').textContent`), /Table WorkOrders, field Bad Name: a name like fullName/);
    await p.eval(`(function () { var i = document.querySelector('.pv-tb-field input[aria-label="Field name"]'); i.value = 'title'; i.dispatchEvent(new Event('input')); })()`);
    const saved = await p.eval(`(function () { var got = null; var keep = UI.download; UI.download = function (n, t, m) { got = [n, JSON.parse(t), m]; };
      [...document.querySelectorAll('#maker button')].find(function (b) { return /Save answers/.test(b.textContent); }).click(); UI.download = keep; return got; })()`);
    assert.equal(saved[0], 'field-ops-answers.json');
    assert.equal(saved[2], 'application/json;charset=utf-8');
    assert.deepEqual(saved[1].tables, [{ name: 'WorkOrders', fields: [{ name: 'title', type: 'string', required: true }, { name: 'priority', type: 'enum', values: ['Low', 'High'] }], access: { read: 'viewer', write: 'editor', delete: 'admin' } }]);
    assert.ok(saved[1].pages.includes('Payments'));
    assert.equal(await overflow(p), 0, file + ' horizontal overflow');
    // Narrow screens: the step list scrolls sideways. A step that shrinks lets its label spill over the next one.
    assert.equal(await p.eval(`[...document.querySelectorAll('.pv-nav-list .t')].filter(function (e) { return e.scrollWidth > e.clientWidth + 1; }).length`), 0, file + ': step labels fit');
    assert.deepEqual(p.errors, [], file);
    await clearStorage(p);
    await p.close();
  }
});

test('App maker: field options, field order, menu icons and a table from a spreadsheet (1366 light, bundle at 390 dark)', opts, async () => {
  const answers = { format: 'gas-app-maker/1', blueprint: 'starter', name: 'Field Ops',
    tables: [{ name: 'Sites', page: true, fields: [{ name: 'name', type: 'string', required: true }, { name: 'pin', type: 'string' }, { name: 'notes', type: 'text' }] }] };
  const sheet = ['Member ID\tFull Name\tEmail ID\tPlan', 'M-1\tAsha Rao\tasha@example.com\tGold', 'M-2\tRavi K\travi@example.com\tSilver', 'M-3\tMeena S\tmeena@example.com\tGold', 'M-4\tJohn D\tjohn@example.com\tGold'].join('\n');
  for (const [file, w, theme] of [['previews/app-maker.html', 1366, 'light'], ['dist/gas-app-maker.html', 390, 'dark']]) {
    const p = await page(w, 900, theme);
    await p.goto(url(file), 600);
    await clearStorage(p);
    await p.goto(url(file), 600);
    assert.equal(await p.eval(`KitProjectPage.load(${JSON.stringify(answers)})`), true, file + ': load');
    await p.eval(`[...document.querySelectorAll('#maker .segmented button')].find(b => b.textContent === 'Advanced').click()`);
    await p.wait(100);
    const fieldNames = `[...document.querySelectorAll('.pv-tb-field input[aria-label="Field name"]')].map(i => i.value)`;
    const set = (sel, value) => p.eval(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input')); })()`);

    // order: move "notes" up, focus stays on its button
    await p.eval(`(function () { var b = document.querySelector('button[aria-label="Move notes up"]'); b.focus(); b.click(); })()`); // as a keyboard user would
    assert.deepEqual(await p.eval(fieldNames), ['name', 'notes', 'pin'], file + ': field moved');
    assert.equal(await p.eval(`document.activeElement.getAttribute('aria-label')`), 'Move notes up', file + ': focus follows the field');

    // options of "pin": label, list column, a format with its message and example
    const row = (n) => `[...document.querySelectorAll('.pv-tb-field')].find(r => r.querySelector('input[aria-label="Field name"]').value === '${n}')`;
    const tick = (n, re) => p.eval(`[...${row(n)}.querySelectorAll('.pv-tb-more label.check')].find(l => ${re}.test(l.textContent)).querySelector('input').click()`);
    await set('input[aria-label="Label of pin"]', 'PIN code');
    await tick('pin', '/List column/');
    await set('input[aria-label="Format (regular expression, whole value) of pin"]', '[0-9]{6}');
    await set('input[aria-label="Message when the format is wrong of pin"]', 'Six digits');
    await set('input[aria-label="Example (placeholder) of pin"]', '4110');
    assert.match(await p.eval(`document.querySelector('#maker .alert-danger').textContent`), /field pin: the example doesn't match the format/, file + ': the same check as create-app');
    await set('input[aria-label="Example (placeholder) of pin"]', '411001');
    assert.equal(await p.eval(`!!document.querySelector('#maker .alert-danger')`), false, file + ': fixed');

    // hidden: clears "required" and disables it
    await tick('name', '/Hidden/');
    assert.deepEqual(await p.eval(`(function () { var r = ${row('name')}; var req = [...r.querySelectorAll('label.check')].find(l => /^Required$/.test(l.textContent)).querySelector('input'); return [req.checked, req.disabled]; })()`), [false, true], file + ': hidden means not required');

    // the menu icon of the table's page
    await set('select[aria-label="Menu icon of Sites"]', 'box');
    assert.equal(await p.eval(`document.querySelector('[data-key="icon-Sites"]').closest('.pv-order-row').querySelector('.pv-order-icon svg') !== null`), true);

    // a link to a record: "notes" becomes a link; it needs a target; a link to this table follows a rename
    await set('select[aria-label="Type of notes"]', 'ref');
    assert.equal(await p.eval(`document.querySelector('select[aria-label="Type of notes"]').selectedOptions[0].textContent`), 'link to a record');
    assert.match(await p.eval(`document.querySelector('#maker .alert-danger').textContent`), /Table Sites, field notes: choose the table it links to/, file + ': a link needs its table');
    const targets = `(function () { var s = document.querySelector('select[aria-label="Table that notes links to"]'); return [...s.querySelectorAll('optgroup')].map(g => [g.label, [...g.children].map(o => o.value)]); })()`;
    const groups = await p.eval(targets);
    assert.deepEqual(groups[0], ['Your tables', ['Sites']]);
    assert.ok(groups[1][1].includes('Customers') && groups[1][1].includes('Users') && !groups[1][1].includes('Sessions') && !groups[1][1].includes('Notifications'), file + ': kit tables, not internal ones');
    await set('select[aria-label="Table that notes links to"]', 'Sites');
    assert.equal(await p.eval(`!!document.querySelector('#maker .alert-danger')`), false, file + ': a record of the same table (a parent) is fine');
    const rename = (n) => p.eval(`(function () { var i = document.querySelector('.pv-tb input[aria-label="Table name"]'); i.value = ${JSON.stringify(n)}; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()`);
    await rename('Places');
    assert.equal(await p.eval(`document.querySelector('select[aria-label="Table that notes links to"]').value`), 'Places', file + ': the link follows the rename');
    await rename('Sites');
    await set('select[aria-label="Table that notes links to"]', 'Customers');
    assert.match(await p.eval(`document.querySelector('.pv-brief').textContent`), /\| `notes` \| ref \| links to a Customers record \(holds its id\) \|/, file + ': the prompt names the link');

    // sample rows for the table: a count from 0 to 20; out of range is explained
    await set('input[aria-label="Sample rows for Sites, 0 to 20"]', '25');
    assert.match(await p.eval(`document.querySelector('#maker .alert-danger').textContent`), /Table Sites: sample rows are a whole number from 1 to 20/, file + ': the same check as create-app');
    await set('input[aria-label="Sample rows for Sites, 0 to 20"]', '3');
    assert.match(await p.eval(`document.querySelector('.pv-brief').textContent`), /Sample rows: 3 \(`addSampleRows\(\)`/, file + ': the prompt names the sample rows');

    // the page layout: cards (Sites has a page)
    await set('select[aria-label="Page layout of Sites"]', 'cards');
    assert.match(await p.eval(`document.querySelector('.pv-brief').textContent`), /records as cards: `view: 'cards'`/, file + ': the prompt names the layout');

    // a table from a spreadsheet
    await p.eval(`[...document.querySelectorAll('#maker button')].find(b => /From a spreadsheet/.test(b.textContent)).click()`);
    await p.waitFor(`document.getElementById('pj-sheet-text')`);
    assert.equal(await p.eval(`document.activeElement.id`), 'pj-sheet-text', file + ': focus in the paste box');
    await set('#pj-sheet-text', sheet);
    await set('#pj-sheet-name', 'members');
    assert.match(await p.eval(`document.querySelector('.pv-sheet-fields').textContent`), /emailId · email · label "Email ID"/);
    assert.match(await p.eval(`document.querySelector('.pv-sheet-fields').textContent`), /plan · enum \(Gold, Silver\)/);
    if (w === 390) assert.equal(await overflow(p), 0, file + ': dialog at 390 px');
    await p.eval(`[...document.querySelectorAll('.modal-footer button')].find(b => b.textContent === 'Add table').click()`);
    await p.wait(150);
    assert.deepEqual(await p.eval(`[...document.querySelectorAll('.pv-tb input[aria-label="Table name"]')].map(i => i.value)`), ['Sites', 'Members2'], file + ': table added; the kit has a Members table already');

    // saved answers carry it all
    const saved = await p.eval(`(function () { var got = null; var keep = UI.download; UI.download = function (n, t) { got = JSON.parse(t); };
      [...document.querySelectorAll('#maker button')].find(function (b) { return /Save answers/.test(b.textContent); }).click(); UI.download = keep; return got; })()`);
    assert.deepEqual(saved.tables[0].fields.map(f => f.name), ['name', 'notes', 'pin']);
    assert.deepEqual(saved.tables[0].fields[2], { name: 'pin', type: 'string', label: 'PIN code', pattern: '[0-9]{6}', patternMessage: 'Six digits', example: '411001', list: true });
    assert.deepEqual(saved.tables[0].fields[0], { name: 'name', type: 'string', hidden: true, readOnly: true }, 'hidden = server only, so read-only too');
    assert.deepEqual(saved.tables[0].fields[1], { name: 'notes', type: 'ref', ref: 'Customers' });
    assert.equal(saved.tables[0].samples, 3);
    assert.equal(saved.tables[0].view, 'cards');
    await p.eval(`[...document.querySelector('section[aria-label="Own table Members2"]').querySelectorAll('label.check')].find(l => /Give it a page/.test(l.textContent)).querySelector('input').click()`);
    assert.equal(await p.eval(`document.querySelector('select[aria-label="Page layout of Members2"]').disabled`), true, file + ': no page, no layout');
    assert.deepEqual(saved.pageSettings, { Sites: { icon: 'box' } });
    assert.equal(saved.tables[1].fields.find(f => f.name === 'emailId').type, 'email');
    assert.match(await p.eval(`document.querySelector('.pv-brief').textContent`), /format \(the whole value\) "\[0-9\]\{6\}", message "Six digits"/, file + ': the prompt lists the format');
    assert.equal(await overflow(p), 0, file + ' horizontal overflow');
    assert.deepEqual(p.errors, [], file);
    await clearStorage(p);
    await p.close();
  }
});

// The page preview (previews/preview.js): the generated records page, run by the kit's real server
// files on the in-memory fakes, with sample rows. Checked in the source page and the offline bundle.
test('App maker: page preview runs the real server code — sample rows, field errors, link pickers, cards, roles, phone width (1366 light, bundle at 390 dark)', opts, async () => {
  const answers = { format: 'gas-app-maker/1', blueprint: 'starter', name: 'Field Ops', color: '#7c3aed',
    tables: [
      { name: 'WorkOrders', page: true, samples: 5, fields: [{ name: 'title', type: 'string', required: true }, { name: 'siteId', type: 'ref', ref: 'Sites', required: true, list: true },
        { name: 'customerId', type: 'ref', ref: 'Customers', list: true }, { name: 'priority', type: 'enum', values: ['Low', 'High'], list: true },
        { name: 'pin', type: 'string', pattern: '[0-9]{6}', patternMessage: 'Six digits', example: '411001' }] },
      { name: 'Sites', page: true, view: 'cards', fields: [{ name: 'name', type: 'string', required: true }, { name: 'zone', type: 'enum', values: ['North', 'South'], list: true }] }] };
  for (const [file, w, theme] of [['previews/app-maker.html', 1366, 'light'], ['dist/gas-app-maker.html', 390, 'dark']]) {
    const p = await page(w, 900, theme);
    await p.goto(url(file), 600);
    await clearStorage(p);
    await p.goto(url(file), 600);
    assert.equal(await p.eval(`KitProjectPage.load(${JSON.stringify(answers)})`), true, file + ': load');
    await p.wait(150);
    const F = `document.querySelector('.pv-preview-page').contentDocument`;
    const inFrame = (js) => p.eval(`(function (d) { return ${js}; })(${F})`);
    const rows = `d.querySelectorAll('#rp-body td.col-actions').length ? [...d.querySelectorAll('#rp-body tr')].map(r => r.cells[0].textContent) : []`;
    await p.eval(`[...document.querySelectorAll('.pv-tb')].find(s => /WorkOrders/.test(s.getAttribute('aria-label'))).querySelector('button[aria-haspopup="dialog"]').click()`);
    await p.waitFor(`document.querySelector('.pv-preview-page') && ${F} && ${F}.querySelectorAll('#rp-body td.col-actions').length === 5`, 20000);
    assert.match(await p.eval(`document.querySelector('.pv-preview-modal .alert').textContent`), /Preview, sample data only/, file + ': labelled as sample data');
    assert.deepEqual((await inFrame(rows)).sort(), ['Site 1', 'Site 2', 'Site 3', 'Site 4', 'Site 5'], file + ': link columns show the sample sites by name');
    assert.match(await inFrame(`d.title`), /Field Ops$/, file + ': the app\'s name from the form');

    // Add a record: the real Validate.gs message for the format, then a valid one through the link picker
    await inFrame(`d.getElementById('rp-new').click()`);
    await p.waitFor(`${F}.getElementById('rp-f-siteId') && !${F}.getElementById('rp-f-siteId').disabled`, 8000);
    await inFrame(`(function () { var f = d.querySelector('.drawer form'); f.elements.title.value = 'Fix the gate'; f.elements.pin.value = '12'; d.querySelector('.drawer-footer .btn-primary').click(); })()`);
    await p.waitFor(`${F}.querySelector('.drawer .error-text')`, 8000);
    const errs = await inFrame(`[...d.querySelectorAll('.drawer .field.has-error')].map(x => x.textContent)`);
    assert.ok(errs.some(x => /Six digits/.test(x)) && errs.some(x => /Site/.test(x)), file + ': ' + JSON.stringify(errs));
    await p.waitFor(`!${F}.querySelector('.drawer-footer .btn-primary').disabled`, 8000);
    await inFrame(`(function () { var f = d.querySelector('.drawer form'); f.elements.pin.value = '411001'; var s = d.getElementById('rp-f-siteId'); s.value = s.options[1].value; s.dispatchEvent(new Event('change')); d.querySelector('.drawer-footer .btn-primary').click(); })()`);
    await p.waitFor(`!${F}.querySelector('.drawer') && ${F}.querySelectorAll('#rp-body td.col-actions').length === 6`, 8000);

    // Another table's page: cards; a nav link to it switches the preview, a kit page gets a note
    await p.eval(`(function () { var s = document.getElementById('pv-preview-page'); s.value = 'Sites'; s.dispatchEvent(new Event('change')); })()`);
    await p.waitFor(`${F} && ${F}.querySelectorAll('#rp-cards .rp-item h3').length === 6`, 20000);
    assert.equal(await inFrame(`d.getElementById('rp-table').hidden`), true, file + ': the cards layout');
    if (w === 1366) {
      await inFrame(`[...d.querySelectorAll('a[href]')].find(a => /page=WorkOrders/.test(a.getAttribute('href'))).click()`);
      await p.waitFor(`document.getElementById('pv-preview-page').value === 'WorkOrders'`, 4000);
      await p.waitFor(`${F} && ${F}.querySelectorAll('#rp-body td.col-actions').length === 6`, 20000);
      await inFrame(`[...d.querySelectorAll('a[href]')].find(a => /page=Customers/.test(a.getAttribute('href'))).click()`);
      await p.waitFor(`/kit page/.test(document.querySelector('.toast') ? document.querySelector('.toast').textContent : '')`, 4000);
    }

    // View as a viewer: no "New"; the data stays
    await p.eval(`(function () { var s = document.getElementById('pv-preview-role'); s.value = 'viewer'; s.dispatchEvent(new Event('change')); })()`);
    await p.waitFor(`${F} && ${F}.querySelectorAll('${w === 1366 ? '#rp-body td.col-actions' : '#rp-cards .rp-item h3'}').length === 6`, 20000);
    assert.equal(await inFrame(`d.getElementById('rp-new').hidden`), true, file + ': a viewer cannot add');

    if (w === 390) {
      await p.eval(`[...document.querySelectorAll('.pv-preview-bar button')].find(b => /Phone/.test(b.textContent)).click()`);
      assert.equal(await p.eval(`document.querySelector('.pv-preview-holder').classList.contains('is-phone')`), true);
      assert.ok(await inFrame(`d.documentElement.scrollWidth <= d.documentElement.clientWidth`), file + ': no horizontal scroll inside the page');
      assert.equal(await overflow(p), 0, file + ' horizontal overflow');
    }
    await p.eval(`document.querySelector('.pv-preview-modal .modal-header button, .pv-preview-modal button[aria-label="Close"]').click()`);
    await p.waitFor(`!document.querySelector('.pv-preview-modal') && !document.querySelector('iframe[title="Preview server"]')`, 4000);
    assert.deepEqual(p.errors, [], file);
    await clearStorage(p);
    await p.close();
  }
});

// A photo-sized picture drawn in the page (no files): resolves a File.
const PHOTO_JS = (w, h, type) => `(async function () {
  const c = document.createElement('canvas'); c.width = ${w}; c.height = ${h};
  const g = c.getContext('2d');
  for (let i = 0; i < 900; i++) { g.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,' + (20 + i % 60) + '%)'; g.fillRect((i * 97) % ${w}, (i * 53) % ${h}, ${w} / 12, ${h} / 12); }
  const blob = await new Promise(r => c.toBlob(r, '${type}', 0.95));
  return new File([blob], 'photo.${type === 'image/png' ? 'png' : 'jpg'}', { type: '${type}' });
})()`;

test('Pictures: UI.prepareImage shrinks photos; UI.image shows only safe references; logo upload takes any photo; image library works at 390 px dark', opts, async () => {
  const p = await page(1366, 900, 'light');
  await p.goto(url('mockups/forms/image-library.html'), 900);
  await clearStorage(p);
  // prepareImage: a 4000x3000 photo fits 900 KB at 1600 px; a small PNG is kept as it is; other types refused
  const big = await p.eval(`(async function () { const f = await ${PHOTO_JS(4000, 3000, 'image/jpeg')}; const r = await UI.prepareImage(f, { maxSide: 1600, maxBytes: 900 * 1024 });
    return { inKB: Math.round(f.size / 1024), bytes: r.bytes, w: r.width, h: r.height, type: r.mimeType, resized: r.resized, b64: r.base64.length > 100 && r.dataUrl.indexOf('data:' + r.mimeType + ';base64,') === 0 }; })()`);
  assert.ok(big.bytes <= 900 * 1024, JSON.stringify(big));
  assert.equal(Math.max(big.w, big.h), 1600);
  assert.equal(big.resized, true);
  assert.equal(big.b64, true);
  const small = await p.eval(`(async function () { const f = await ${PHOTO_JS(200, 100, 'image/png')}; const r = await UI.prepareImage(f); return [r.resized, r.mimeType, r.bytes === f.size, r.width]; })()`);
  assert.deepEqual(small, [false, 'image/png', true, 200], 'a picture that fits is kept');
  assert.equal(await p.eval(`UI.prepareImage(new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' })).then(function () { return 'accepted'; }, function (e) { return e.code + ': ' + e.message; })`),
    'VALIDATION: Use a PNG, JPEG, WebP or GIF picture.');
  const tiny = await p.eval(`(async function () { const f = await ${PHOTO_JS(1200, 1200, 'image/png')}; const r = await UI.prepareImage(f, { maxSide: 512, maxBytes: 48 * 1024, types: ['image/png', 'image/jpeg', 'image/webp'] }); return [r.bytes <= 48 * 1024, Math.max(r.width, r.height) <= 512]; })()`);
  assert.deepEqual(tiny, [true, true], 'logo size');
  // UI.image: https and data:image shown; javascript:, http:, SVG data refused (fallback tile); app-image resolved through images.get
  const kinds = await p.eval(`(function () {
    const kind = function (s) { const b = UI.image(s, { label: 'Asha Rao' }); return b.querySelector('img') ? 'img' : (b.textContent || 'tile'); };
    return [kind('https://example.com/a.png'), kind('data:image/png;base64,iVBORw0KGgo='), kind('javascript:alert(1)'), kind('http://example.com/a.png'),
      kind('data:image/svg+xml;base64,PHN2Zy8+'), kind('app-image:../../x'), kind('')];
  })()`);
  assert.deepEqual(kinds, ['img', 'img', 'AR', 'AR', 'AR', 'AR', 'AR']);
  const resolved = await p.eval(`(async function () { const b = UI.image('app-image:img_1', { alt: 'x' }); document.body.appendChild(b); await new Promise(r => setTimeout(r, 1500)); const i = b.querySelector('img'); const out = i ? i.src.slice(0, 22) : 'none'; b.remove(); return out; })()`);
  assert.equal(resolved, 'data:image/png;base64,', 'private picture through images.get');
  // the library page: upload a big photo, it is resized, listed, can be made public
  await p.eval(`(async function () {
    const f = await ${PHOTO_JS(3000, 2000, 'image/jpeg')};
    const keep = UI.pickImage; UI.pickImage = function (o) { UI.pickImage = keep; return UI.prepareImage(f, o); };
    document.getElementById('add').click();
  })()`);
  await p.waitFor(`!document.getElementById('new').hidden`, 8000);
  assert.match(await p.eval(`document.getElementById('new-info').textContent`), /^Resized to 1600×1067 · \d+ KB/);
  await p.eval(`(function () { const a = document.getElementById('new-alt'); a.value = 'Shop at night'; document.getElementById('new-save').click(); })()`);
  await p.waitFor(`document.querySelectorAll('.img-card').length === 4`, 8000);
  assert.equal(await p.eval(`document.querySelector('.img-card h3').textContent`), 'photo');
  assert.equal(await p.eval(`document.querySelector('.img-card .alt').textContent`), 'Shop at night');
  await p.eval(`[...document.querySelectorAll('.img-card')][0].querySelector('.actions .btn-ghost').click()`); // Make public
  await p.waitFor(`(function () { const c = document.querySelector('.img-card'); return !!c && /Public link/.test(c.textContent); })()`, 8000);
  assert.deepEqual(p.errors, []);
  // Settings → Branding: a 4000x3000 photo becomes the logo (used to be refused above 48 KB)
  await p.goto(url('mockups/admin/settings-configuration.html'), 1500);
  await p.eval(`(async function () { const input = document.querySelector('input[type=file]'); const f = await ${PHOTO_JS(4000, 3000, 'image/jpeg')};
    const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; input.dispatchEvent(new Event('change')); })()`);
  await p.waitFor(`[...document.querySelectorAll('.toast')].some(function (t) { return /Logo updated/.test(t.textContent); })`, 10000);
  assert.match(await p.eval(`document.querySelector('.logo-img').src`), /^data:image\/(webp|jpeg|png);base64,/);
  assert.deepEqual(p.errors, []);
  await p.close();
  for (const file of ['mockups/forms/image-library.html', 'dist/standalone/mockups/forms/image-library.html']) {
    const m = await page(390, 844, 'dark');
    await m.goto(url(file), 1500);
    await m.waitFor(`document.querySelectorAll('.img-card').length === 3`, 8000);
    assert.equal(await overflow(m), 0, file + ' at 390 px');
    assert.deepEqual(m.errors, [], file);
    await m.close();
  }
});

test('UI kit: charts say "no data" instead of drawing NaN; UI.copy is honest when the clipboard is blocked; UI.tabs keys; calendar dates', opts, async () => {
  const p = await page(1366, 900, 'light');
  await p.goto(url('mockups/charts/chart-gallery.html'), 600);
  p.errors.length = 0;
  // Every chart type with nothing to draw (e.g. the Dashboard's "7 days" with no plans) — charts draw after ResizeObserver.
  const charts = await p.eval(`new Promise(function (done) {
    const cases = {
      line: function (el) { Charts.line(el, { x: [], series: [{ name: 'A', values: [] }] }); },
      bar: function (el) { Charts.bar(el, { categories: [], series: [{ name: 'A', values: [] }] }); },
      hbar: function (el) { Charts.bar(el, { horizontal: true, categories: [], series: [{ name: 'A', values: [] }] }); },
      donut: function (el) { Charts.donut(el, { items: [{ label: 'a', value: 0 }] }); },
      scatter: function (el) { Charts.scatter(el, { series: [{ name: 'A', points: [] }] }); },
      funnel: function (el) { Charts.funnel(el, { stages: [] }); },
      spark: function (el) { Charts.sparkline(el, [], {}); }
    };
    const els = {};
    Object.keys(cases).forEach(function (k) { const el = document.createElement('div'); el.style.width = '500px'; document.body.appendChild(el); cases[k](el); els[k] = el; });
    setTimeout(function () {
      const out = {};
      Object.keys(els).forEach(function (k) {
        const el = els[k];
        const bad = [].some.call(el.querySelectorAll('*'), function (n) { return [].some.call(n.attributes, function (a) { return /NaN|Infinity/.test(a.value); }); });
        out[k] = (bad ? 'NaN' : 'clean') + (k === 'spark' || /No data for this period/.test(el.textContent) ? ' + says no data' : '');
        el.remove();
      });
      done(out);
    }, 250);
  })`);
  for (const [k, v] of Object.entries(charts)) assert.equal(v, 'clean + says no data', k);
  assert.deepEqual(p.errors, [], 'no SVG attribute errors');

  // UI.copy: allowed → toast and true; blocked twice → a dialog with the text selected and false (never a false "Copied").
  const copy = await p.eval(`(async function () {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function () { return Promise.resolve(); } } });
    const ok = await UI.copy('alpha', { success: 'Email copied' });
    const toast = [].map.call(document.querySelectorAll('.toast'), function (t) { return t.textContent; }).join('|');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function () { return Promise.reject(new Error('blocked')); } } });
    document.execCommand = function () { return false; };
    const blocked = await UI.copy('beta-123', { label: 'Copy the code' });
    const ta = document.querySelector('.modal textarea');
    const r = { ok: ok, toast: /Email copied/.test(toast), blocked: blocked, dialog: !!ta && ta.value === 'beta-123' && /Copy the code/.test(document.querySelector('.modal h2').textContent) };
    document.querySelector('.modal-footer .btn').click();
    return r;
  })()`);
  assert.deepEqual(copy, { ok: true, toast: true, blocked: false, dialog: true });

  // gasRun: permission/authorization failures (several signed-in Google accounts) get Google's fix; others don't.
  const failures = await p.eval(`(async function () {
    const failWith = function (message) {
      const run = { withSuccessHandler: function () { return run; }, withFailureHandler: function (fn) { run.fail = fn; return run; },
        api: function () { setTimeout(function () { run.fail(new Error(message)); }, 0); } };
      window.google = { script: { run: run } };
    };
    const msg = async function (m) { failWith(m); try { await gasRun('records.list', {}); return 'resolved'; } catch (e) { return e.code + ': ' + e.message; } };
    const out = {
      storage: await msg("We're sorry, a server error occurred while reading from storage. Error code PERMISSION_DENIED."),
      auth: await msg('Authorization is required to perform that action.'),
      other: await msg('Exceeded maximum execution time')
    };
    delete window.google;
    return out;
  })()`);
  assert.match(failures.storage, /^NETWORK: We're sorry.*PERMISSION_DENIED\. If you are signed in to more than one Google account, open this page in a private window/);
  assert.match(failures.auth, /^NETWORK: Authorization is required to perform that action\. If you are signed in to more than one Google account/);
  assert.equal(failures.other, 'NETWORK: Exceeded maximum execution time');

  // UI.tabs: one tab in the Tab order; arrow keys, Home and End move and select.
  const tabs = await p.eval(`(function () {
    const list = UI.h('div', { role: 'tablist' }, ['a', 'b', 'c'].map(function (n, i) { return UI.h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === 0), dataset: { tab: n } }, n); }));
    document.body.appendChild(list);
    const seen = [];
    UI.tabs(list, function (n) { seen.push(n); });
    const tab = function (n) { return list.querySelector('[data-tab="' + n + '"]'); };
    const key = function (k) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); };
    const order = [].map.call(list.children, function (t) { return t.tabIndex; }).join(',');
    tab('a').focus(); key('ArrowRight'); key('End'); key('ArrowRight'); key('ArrowLeft'); key('Home');
    tab('b').click();
    const r = { order: order, seen: seen.join(','), selected: list.querySelector('[aria-selected="true"]').dataset.tab, focusable: [].filter.call(list.children, function (t) { return t.tabIndex === 0; }).length };
    list.remove();
    return r;
  })()`);
  assert.deepEqual(tabs, { order: '0,-1,-1', seen: 'b,c,a,c,a,b', selected: 'b', focusable: 1 });

  // A bare yyyy-MM-dd is a calendar date: the same day in every time zone.
  assert.equal(await p.eval(`UI.format.date('2026-11-02', { day: 'numeric', month: 'numeric', year: 'numeric' }) === new Date(2026, 10, 2).toLocaleDateString(UI.format.locale(), { day: 'numeric', month: 'numeric', year: 'numeric' })`), true);
  await p.close();
});
