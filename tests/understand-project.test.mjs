// tools/understand-project.mjs: the mental model of an Apps Script project (graph, report, dashboard, compare).
// 1. The kit's own templates: tables, routes, pages, entry points, layers and tour come out of a real multi-file project.
// 2. A single-file app split at `// MODULE:` markers (the sister repo's layout): virtual files, route → handler,
//    writes with and without a lock, trigger → function, page → route, includes, services and properties.
// 3. The dashboard loads in headless Chrome without errors, draws every non-file node, answers a click and a search,
//    and has no sideways scroll at 390 px.
// 4. compareGraphs reports a removed route and the page that still calls it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { analyzeProject, generateMarkdownReport, generateMermaidDiagram, renderDashboardHtml, compareGraphs, renderComparisonMd, splitSections } from '../tools/understand-project.mjs';

const HAS_BROWSER = !!findBrowser();
const browserOpts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 120000 };
let tmp;
before(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-understand-')); });
after(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows locks */ } });

const FIXTURE_CODE = `// ============================================================================
// MODULE: Config.gs
// ============================================================================
const APP = Object.freeze({ NAME: 'Fixture' });
const SCHEMAS = {
  Orders: { key: 'id', fields: { id: { type: 'id' }, total: { type: 'number' } } },
  Customers: { key: 'id', fields: { id: { type: 'id' }, name: { type: 'string' } } }
};
function kitModules_() { return [typeof OrdersModule !== 'undefined' ? OrdersModule : null].filter(Boolean); }

// ============================================================================
// MODULE: Orders.gs
// ============================================================================
const OrdersModule = {
  name: 'orders',
  tables: ['Orders'],
  routes: {
    'orders.list': { role: 'viewer', handler: (p, ctx) => Db.query('Orders', p.query || {}, ctx) },
    'orders.create': { role: 'editor', handler: (p, ctx) => OrdersModule.create_(p, ctx) }
  },
  triggers: [{ handler: 'sendReminders', everyHours: 1 }],
  create_: function (p, ctx) {
    return Db.withLock_(function () { return Db.create('Orders', p, ctx); });
  },
  remind_: function () {
    var token = PropertiesService.getScriptProperties().getProperty('MAIL_TOKEN');
    UrlFetchApp.fetch('https://api.example.com/v1/send', { headers: { Authorization: 'Bearer ' + token } });
    return helper_(token);
  }
};

// ============================================================================
// MODULE: Main.gs
// ============================================================================
function doGet(e) {
  return HtmlService.createTemplateFromFile('Index').evaluate();
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }
function sendReminders() {
  OrdersModule.remind_();
}
function installTriggers() {
  ScriptApp.newTrigger('sendReminders').timeBased().everyHours(1).create();
}
function quickFix() {
  Db.update('Orders', 'ORD-1', { total: 0 });
}
function helper_(x) { return String(x || ''); }
`;
const FIXTURE_INDEX = `<!doctype html><html><head><?!= include('UiKit'); ?></head><body><main id="main"></main>
<script>
gasRun('orders.list', {}).then(function (r) { render(r); });
document.getElementById('main').addEventListener('click', function () { gasRun('orders.create', { total: 1 }); });
google.script.run.withSuccessHandler(function () {}).installTriggers();
</script></body></html>`;
const FIXTURE_MANIFEST = JSON.stringify({ timeZone: 'Asia/Kolkata', runtimeVersion: 'V8', oauthScopes: ['https://www.googleapis.com/auth/spreadsheets.currentonly'], webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE' } });

function writeFixture(dir, { withCreateRoute = true } = {}) {
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  const code = withCreateRoute ? FIXTURE_CODE : FIXTURE_CODE.replace(/\n\s*'orders\.create':.*\n/, '\n');
  fs.writeFileSync(path.join(dir, 'src', 'Code.gs'), code);
  fs.writeFileSync(path.join(dir, 'src', 'Index.html'), FIXTURE_INDEX);
  fs.writeFileSync(path.join(dir, 'src', 'UiKit.html'), '<style>body{margin:0}</style>');
  fs.writeFileSync(path.join(dir, 'src', 'appsscript.json'), FIXTURE_MANIFEST);
  fs.writeFileSync(path.join(dir, 'localindex.html'), '<html><script>gasRun("ghost.action")</script></html>');
  return dir;
}
const ids = (g, type) => g.nodes.filter(n => n.type === type).map(n => n.id);
const edge = (g, source, target, type) => g.edges.find(e => e.source === source && e.target === target && (!type || e.type === type));

test('the kit templates produce tables, routes, pages, entry points, layers and a tour', () => {
  const model = analyzeProject(path.join(ROOT, 'templates'));
  const g = model.graph;
  assert.ok(model.tables.includes('Customers') && model.declaredTables.includes('Customers'), 'Customers from Schemas.gs');
  assert.ok(model.routes.includes('records.list') && model.routes.includes('session.get'), 'core routes');
  assert.ok(model.htmlTemplates.includes('Index.html'));
  assert.ok(model.publicFunctions.includes('doGet') && model.publicFunctions.includes('api'));
  assert.ok(g.nodes.some(n => n.type === 'module' && n.name === 'Db'), 'Db module');
  const ids_ = new Set(g.nodes.map(n => n.id));
  for (const e of g.edges) assert.ok(ids_.has(e.source) && ids_.has(e.target), `edge end exists: ${e.source} → ${e.target}`);
  assert.ok(g.layers.length >= 6 && g.layers.every(l => Array.isArray(l.nodeIds)));
  assert.ok(g.tour.length >= 4 && g.tour.every(s => s.nodeIds.length > 0 && s.title && s.description));
  assert.ok(g.edges.some(e => e.type === 'handles') && g.edges.some(e => e.type === 'calls') && g.edges.some(e => e.type === 'writes'));
  assert.match(generateMermaidDiagram(model), /^flowchart TD/);
  const md = generateMarkdownReport(model);
  for (const m of md.matchAll(/`(skills\/gas-[a-z0-9-]+\/SKILL\.md)`/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), `report names an existing skill: ${m[1]}`);
  for (const m of md.matchAll(/`(recipes\/[0-9]+-[a-z0-9-]+\.md)`/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), `report names an existing recipe: ${m[1]}`);
  assert.match(md, /## 3\. Tables/);
});

test('a single-file app split at // MODULE: markers: virtual files, handlers, locks, triggers, pages, services, properties', () => {
  const dir = writeFixture(path.join(tmp, 'fixture'));
  const model = analyzeProject(dir);
  const g = model.graph;
  assert.equal(splitSections(FIXTURE_CODE).map(s => s.name).join(','), 'Config.gs,Orders.gs,Main.gs');
  assert.ok(model.units.includes('src/Code.gs › Orders.gs') && model.units.includes('src/Code.gs › Main.gs'), 'virtual files');
  assert.ok(model.skipped.includes('localindex.html'), 'generated preview skipped');
  assert.deepEqual(model.declaredTables, ['Customers', 'Orders']);
  assert.deepEqual(model.routes, ['orders.create', 'orders.list']);
  assert.equal(g.nodes.find(n => n.id === 'route:orders.create').role, 'editor');
  assert.ok(edge(g, 'route:orders.create', 'method:OrdersModule.create_', 'handles'), 'route → handler method');
  assert.ok(edge(g, 'method:OrdersModule.create_', 'table:Orders', 'writes'), 'create_ writes Orders');
  assert.ok(edge(g, 'route:orders.list', 'table:Orders', 'reads') || edge(g, 'route:orders.list', 'module:OrdersModule', 'handles') || g.edges.some(e => e.target === 'table:Orders' && e.type === 'reads'), 'a read of Orders is seen');
  assert.deepEqual(model.unlockedWrites.map(w => w.name), ['quickFix'], 'only the unlocked writer is flagged');
  assert.ok(g.nodes.find(n => n.id === 'method:OrdersModule.create_').tags.includes('lock'));
  assert.ok(edge(g, 'trigger:sendReminders', 'function:src/Code.gs › Main.gs:sendReminders', 'triggers'), 'trigger → function');
  assert.ok(edge(g, 'function:src/Code.gs › Main.gs:sendReminders', 'method:OrdersModule.remind_', 'calls'), 'function → method call');
  assert.ok(edge(g, 'method:OrdersModule.remind_', 'function:src/Code.gs › Main.gs:helper_', 'calls'), 'method → private function call');
  assert.ok(edge(g, 'method:OrdersModule.remind_', 'service:api.example.com', 'depends_on'), 'external service');
  assert.ok(edge(g, 'method:OrdersModule.remind_', 'property:MAIL_TOKEN', 'reads'), 'script property');
  assert.ok(edge(g, 'page:Index.html', 'route:orders.list', 'calls') && edge(g, 'page:Index.html', 'route:orders.create', 'calls'), 'page → routes');
  assert.ok(edge(g, 'page:Index.html', 'function:src/Code.gs › Main.gs:installTriggers', 'calls'), 'page → google.script.run function');
  assert.ok(edge(g, 'page:Index.html', 'page:UiKit.html', 'includes'), 'include partial');
  assert.ok(g.nodes.find(n => n.id === 'config:appsscript.json'), 'manifest node');
  assert.equal(model.manifest.timeZone, 'Asia/Kolkata');
  assert.ok(g.nodes.find(n => n.id === 'function:src/Code.gs › Main.gs:doGet').tags.includes('entry-point'));
  assert.equal(g.nodes.find(n => n.id === 'function:src/Code.gs › Main.gs:doGet').line, FIXTURE_CODE.split('\n').findIndex(l => l.startsWith('function doGet')) + 1, 'line numbers are absolute within the real file');
  const md = generateMarkdownReport(model);
  assert.match(md, /Writes without a lock marker \(review candidates\):\*\* `quickFix` → `Orders`/);
  assert.match(md, /Code\.gs › Orders\.gs/);
});

test('the dashboard renders in headless Chrome: every node drawn, click and search work, no sideways scroll at 390 px', browserOpts, async () => {
  const dir = writeFixture(path.join(tmp, 'dash'));
  const g = analyzeProject(dir).graph;
  const html = renderDashboardHtml(g);
  assert.doesNotMatch(html, /\.innerHTML\s*=|insertAdjacentHTML|document\.write/);
  assert.doesNotMatch(html, /https?:\/\/(cdn|unpkg|cdnjs|jsdelivr)/, 'no CDN');
  const file = path.join(tmp, 'dashboard.html');
  fs.writeFileSync(file, html);
  const browser = await launch();
  try {
    const p = await browser.newPage({ width: 1366, height: 900 });
    await p.goto(fileUrl(file), 600);
    const drawn = g.nodes.filter(n => n.type !== 'file').length;
    assert.equal(await p.eval('document.querySelectorAll("[data-node]").length'), drawn, 'every non-file node is drawn');
    assert.deepEqual(p.errors, [], 'no page errors');
    await p.eval(`document.querySelector('[data-node="route:orders.create"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await p.wait(100);
    assert.match(await p.eval('document.getElementById("side").textContent'), /orders\.create[\s\S]*role editor[\s\S]*Outgoing/);
    await p.eval(`(() => { const i = document.getElementById('q'); i.value = 'remind'; i.dispatchEvent(new Event('input')); return true; })()`);
    await p.wait(100);
    assert.match(await p.eval('document.getElementById("side").textContent'), /Search: \d+ match/);
    assert.ok(await p.eval('document.querySelectorAll(".node.match").length') >= 2, 'matches highlighted');
    await p.eval(`document.getElementById('tourBtn').click()`);
    await p.wait(100);
    assert.match(await p.eval('document.getElementById("side").textContent'), /Tour 1 of \d+/);
    for (const width of [1366, 390]) {
      for (const theme of ['light', 'dark']) {
        await p.viewport(width, 844, width === 390);
        await p.setTheme(theme);
        assert.ok(await p.eval('document.documentElement.scrollWidth - window.innerWidth') <= 0, `no sideways page scroll at ${width} ${theme}`);
      }
    }
    await p.eval(`document.querySelector('#toggles input').click()`);
    assert.equal(await p.eval('Array.from(document.querySelectorAll("[data-node]")).filter(n => n.getAttribute("data-node").startsWith("page:")).length'), 0, 'layer toggle hides UI nodes');
    await p.eval(`document.querySelector('#toggles input').click()`);
    await p.eval(`document.querySelector('[data-node="route:orders.create"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    assert.equal(await p.eval('document.activeElement.getAttribute("data-node")'), 'route:orders.create', 'keyboard focus survives redraw');
    assert.deepEqual(p.errors, [], 'still no page errors');
    await p.close();
  } finally {
    await browser.close();
  }
});

test('compareGraphs: a removed route is reported together with the page that still calls it', () => {
  const before_ = analyzeProject(writeFixture(path.join(tmp, 'before'))).graph;
  const after_ = analyzeProject(writeFixture(path.join(tmp, 'after'), { withCreateRoute: false })).graph;
  assert.ok(!after_.nodes.some(n => n.id === 'route:orders.create') || after_.edges.some(e => e.source === 'page:Index.html' && e.target === 'route:orders.create'), 'the route node may survive only as a page call');
  const diff = compareGraphs(before_, after_);
  const md = renderComparisonMd(diff);
  assert.match(md, /# Changes between two mental models/);
  // The route still exists as a page call (Index.html names it), so the handler edge is what disappeared: the
  // handler method keeps the lock tag and the comparison shows the route's summary changed.
  const changedRoute = diff.changed.find(c => c.id === 'route:orders.create');
  assert.ok(changedRoute, 'the route changed from a declared route to a page-only call');
  assert.ok(diff.impacted.some(i => i.currentReference && i.removed === 'orders.create' && i.stillReferencedBy === 'Index.html'));
  assert.ok(diff.removedEdges.some(e => e.source === 'route:orders.create' && e.type === 'handles'));
  const removedEverything = compareGraphs(before_, { nodes: before_.nodes.filter(n => n.type === 'page'), edges: [] });
  assert.ok(removedEverything.impacted.some(i => i.stillReferencedBy === 'Index.html' && i.removed === 'orders.create'), 'impact: Index.html still calls the removed route');
});

test('inline handlers retain nested operations, and declarations win regardless of file order', () => {
  const dir = writeFixture(path.join(tmp, 'inline'));
  fs.renameSync(path.join(dir, 'src', 'Index.html'), path.join(dir, 'src', 'AIndex.html'));
  fs.appendFileSync(path.join(dir, 'src', 'Code.gs'), `
const APP_ROUTES = {
  'orders.sync': { role: 'admin', handler: (p) => {
    const payload = { nested: { value: '}' } };
    const key = getSecret_('SYNC_KEY');
    UrlFetchApp.fetch('https://sync.example.com/push', { payload: payload });
    Db.withLock_(() => Db.update('Orders', p.id, { total: 10 }));
    return PropertiesService.getScriptProperties().getProperty('SYNC_STATUS');
  } }
};
function onChange() {}
function onFormSubmit() {}
`);
  const g = analyzeProject(dir).graph;
  const route = g.nodes.find(n => n.id === 'route:orders.create');
  assert.equal(route.declared, true);
  assert.equal(route.role, 'editor');
  assert.match(route.summary, /for role editor/);
  assert.ok(route.tags.includes('called-from-page') && route.tags.includes('role:editor'));
  for (const [target, op] of [['table:Orders', 'writes'], ['property:SYNC_KEY', 'reads'], ['property:SYNC_STATUS', 'reads'], ['service:sync.example.com', 'depends_on']]) assert.ok(edge(g, 'route:orders.sync', target, op), target);
  assert.ok(!g.nodes.some(n => n.id === 'trigger:onChange' || n.id === 'trigger:onFormSubmit'), 'names alone do not imply installed triggers');
});

test('one MODULE marker preserves preamble code and original line numbers', () => {
  const dir = path.join(tmp, 'preamble');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'Code.gs'), "function before_() {}\n// MODULE: Only.gs\nfunction after_() {}\n");
  const model = analyzeProject(dir);
  assert.equal(model.fileCount, 1);
  assert.equal(model.unitCount, 2);
  assert.equal(model.graph.nodes.find(n => n.name === 'before_').line, 1);
  assert.equal(model.graph.nodes.find(n => n.name === 'after_').line, 3);
});

test('comparison detects role and relationship changes without claiming old callers still reference removed code', () => {
  const g = analyzeProject(writeFixture(path.join(tmp, 'compare-role'))).graph;
  const changed = structuredClone(g);
  changed.nodes.find(n => n.id === 'route:orders.list').role = 'admin';
  changed.edges = changed.edges.filter(e => e.target !== 'table:Orders');
  const diff = compareGraphs(g, changed);
  assert.ok(diff.changed.some(n => n.id === 'route:orders.list'));
  assert.ok(diff.removedEdges.length > 0);
  assert.equal(diff.impacted.length, 0, 'removed edge alone is not a missing declaration');
  assert.equal(compareGraphs(g, structuredClone(g)).changed.length, 0);
});

test('Mermaid uses observed graph relationships and does not invent a router or storage', () => {
  const dir = path.join(tmp, 'mermaid');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'Code.gs'), 'function independent_() {}');
  const diagram = generateMermaidDiagram(analyzeProject(dir));
  assert.match(diagram, /independent_/);
  assert.doesNotMatch(diagram, /-->|api\(\) router|Spreadsheet/);
  const model = analyzeProject(writeFixture(path.join(tmp, 'mermaid-relations')));
  const observed = new Set(model.graph.edges.map(e => e.type));
  for (const match of generateMermaidDiagram(model).matchAll(/-->\|([^|]+)\|/g)) assert.ok(observed.has(match[1]));
});

test('CLI writes Markdown, graph and dashboard and compares saved graphs', () => {
  const dir = writeFixture(path.join(tmp, 'cli'));
  const script = path.join(ROOT, 'tools', 'understand-project.mjs');
  const json = path.join(tmp, 'cli.json'), html = path.join(tmp, 'cli.html'), md = path.join(tmp, 'cli.md');
  const run = (...args) => spawnSync(process.execPath, [script, dir, ...args], { encoding: 'utf8' });
  const result = run('--json', json, '--html', html, '--out', md);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(JSON.parse(fs.readFileSync(json, 'utf8')).nodes.length > 0);
  assert.match(fs.readFileSync(html, 'utf8'), /id="graph-data"/);
  assert.match(fs.readFileSync(md, 'utf8'), /Heuristic scan/);
  const compared = run('--compare', json);
  assert.equal(compared.status, 0, compared.stderr);
  assert.match(compared.stdout, /0 added; 0 removed/);
  assert.ok(JSON.parse(run('--json').stdout).nodes.length > 0, 'stdout JSON is parseable');
  assert.equal(run('--html').status, 1, 'missing output path fails');
});

test('dashboard treats script delimiters and unusual node IDs as data; empty projects work', browserOpts, async () => {
  const g = analyzeProject(writeFixture(path.join(tmp, 'hostile'))).graph;
  g.project.name = '<!-- </script><script>window.injected = true</script>';
  const table = g.nodes.find(n => n.id === 'table:Orders');
  const oldId = table.id;
  table.id = 'table:Orders["special\\name"]';
  g.edges.forEach(e => { if (e.source === oldId) e.source = table.id; if (e.target === oldId) e.target = table.id; });
  const file = path.join(tmp, 'hostile.html');
  fs.writeFileSync(file, renderDashboardHtml(g));
  const browser = await launch();
  try {
    const p = await browser.newPage({ width: 390 });
    await p.goto(fileUrl(file));
    assert.equal(await p.eval('window.injected === true'), false);
    assert.equal(await p.eval('document.getElementById("title").textContent'), 'Mental model: ' + g.project.name);
    await p.eval(`Array.from(document.querySelectorAll('[data-node]')).find(n => n.getAttribute('data-node') === ${JSON.stringify(table.id)}).dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    assert.match(await p.eval('document.getElementById("side").textContent'), /Orders/);
    assert.deepEqual(p.errors, []);
    const empty = path.join(tmp, 'empty');
    fs.mkdirSync(empty);
    const emptyFile = path.join(tmp, 'empty.html');
    fs.writeFileSync(emptyFile, renderDashboardHtml(analyzeProject(empty).graph));
    await p.goto(fileUrl(emptyFile));
    await p.eval('document.getElementById("tourBtn").click()');
    assert.deepEqual(p.errors, []);
    await p.close();
  } finally { await browser.close(); }
});
