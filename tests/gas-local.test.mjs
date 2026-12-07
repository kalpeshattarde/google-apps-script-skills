// tools/gas-local.mjs: the local deployment emulator answers like an Apps Script deployment —
// documented event object, one-time ContentService URLs, reserved parameters, access and identity
// from appsscript.json, versions vs saved code, google.script.run rules, scripts.run shapes, the
// time limit, fresh globals per execution — and runs generated kit apps end to end.
// Each test uses its own temporary project and port. Run: node --test tests/gas-local.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LocalProject, createLocalServer, STATE_DIR } from '../tools/lib/gas-local.mjs';
import { planApp, writeApp } from '../tools/lib/create-app.mjs';
import { checkDeployment } from '../tools/lib/live-check.mjs';
import { launch, findBrowser } from './lib/cdp.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-local-'));
const servers = [];
after(async () => {
  await Promise.all(servers.map(s => s.close()));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows file locks */ }
});

const CODE = String.raw`
var counter = 0; // a global: every execution starts fresh
const VERSION_LABEL = 'v1';
function doGet(e) {
  counter++;
  const p = e.parameter;
  if (p.who) return json_({ active: Session.getActiveUser().getEmail(), effective: Session.getEffectiveUser().getEmail() });
  if (p.page) {
    const t = HtmlService.createTemplateFromFile('Page');
    t.name = '<b>Bob</b>'; t.items = ['a', 'b'];
    return t.evaluate().setTitle('Fixture page').addMetaTag('viewport', 'width=device-width');
  }
  if (p.count) {
    const props = PropertiesService.getScriptProperties();
    const n = Number(props.getProperty('N') || 0) + 1;
    props.setProperty('N', String(n));
    return json_({ counter: counter, stored: n });
  }
  if (p.boom) throw new Error('kaput');
  if (p.spin) spin();
  if (p.nothing) return;
  return json_({ version: VERSION_LABEL, e: e, url: ScriptApp.getService().getUrl() });
}
function doPost(e) { return json_({ e: e }); }
function include(f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }
function echo(x) { return { got: x, version: VERSION_LABEL }; }
function returnsDate() { return { when: new Date() }; }
function boom() { throw new TypeError('bad thing'); }
function spin() { while (true) {} }
function hidden_() { return 'secret'; }
function addKick() { ScriptApp.newTrigger('kicked').timeBased().after(0).create(); }
function kicked() { PropertiesService.getScriptProperties().setProperty('KICKED', 'yes'); }
function callApi() { return UrlFetchApp.fetch('https://api.example.com/v1/thing').getContentText(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
`;
const PAGE = `<!DOCTYPE html>
<html><head><title>Ignored</title><meta name="viewport" content="x"></head>
<body data-name="<?= name ?>">
<h1>Hello <?= name ?></h1>
<ul><? for (var i = 0; i < items.length; i++) { ?><li><?= items[i] ?></li><? } ?></ul>
<script>var fromServer = <?= name ?>;</script>
<?!= include('Part'); ?>
</body></html>`;

/** A small clasp project: src/appsscript.json, Code.gs, Page.html, Part.html. */
function fixture(name, manifest = {}) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'appsscript.json'), JSON.stringify({
    timeZone: 'Asia/Kolkata', runtimeVersion: 'V8',
    webapp: { executeAs: 'USER_DEPLOYING', access: 'DOMAIN' }, executionApi: { access: 'MYSELF' }, ...manifest
  }));
  fs.writeFileSync(path.join(dir, 'src', 'Code.gs'), CODE);
  fs.writeFileSync(path.join(dir, 'src', 'Page.html'), PAGE);
  fs.writeFileSync(path.join(dir, 'src', 'Part.html'), '<p id="part">Part <?= \'not evaluated\' ?></p>');
  return dir;
}

async function serve(project) {
  const server = createLocalServer(project);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  project.baseUrl = base;
  const s = { base, close: () => new Promise(r => server.close(r)) };
  servers.push(s);
  return s;
}
const as = (user) => ({ 'X-Gas-Local-User': user || 'anonymous' });
const get = (url, user) => fetch(url, { headers: as(user), redirect: 'manual' });
/** GET or POST, then follow Google's one-time redirect with a GET, like a well-behaved client. */
async function call(url, user, init = {}) {
  const first = await fetch(url, { ...init, headers: { ...as(user), ...(init.headers || {}) }, redirect: 'manual' });
  if (first.status !== 302) return { first, res: first };
  const loc = new URL(first.headers.get('location'), url);
  return { first, res: await fetch(loc, { headers: as(user) }), location: loc.href };
}

test('doGet/doPost receive the documented event object; ContentService replies through a one-time URL', async () => {
  const p = new LocalProject(fixture('event'), { persist: false });
  const { base } = await serve(p);
  const { deployment } = p.deploy({ description: 'v1' });
  const exec = base + '/macros/s/' + deployment.id + '/exec';

  const g = await call(exec, 'owner@example.com');
  assert.equal(g.first.status, 302);
  assert.match(g.location, /\/macros\/echo\?user_content_key=/);
  assert.match(g.res.headers.get('content-type'), /application\/json/);
  const ge = (await g.res.json()).e;
  assert.equal(ge.queryString, null, 'no query string → null');
  assert.equal(ge.contentLength, -1, 'GET → -1');
  assert.equal(ge.contextPath, '');
  assert.equal(ge.postData, undefined);
  assert.equal((await fetch(g.location)).status, 404, 'the redirect target works once');

  const body = JSON.stringify({ hello: 'world' });
  const pjs = await call(exec + '/extra/path?x=1&x=2', 'owner@example.com', { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Signature': 'abc' } });
  const pe = (await pjs.res.json()).e;
  assert.equal(pe.parameter.x, '1', 'e.parameter keeps the first value');
  assert.deepEqual(pe.parameters.x, ['1', '2']);
  assert.equal(pe.pathInfo, 'extra/path');
  assert.equal(pe.queryString, 'x=1&x=2');
  assert.deepEqual(pe.postData, { length: body.length, type: 'application/json', contents: body, name: 'postData' });
  assert.equal(pe.contentLength, body.length);
  assert.ok(!JSON.stringify(pe).includes('X-Signature') && !('headers' in pe), 'request headers never reach doPost');

  const form = await call(exec, 'owner@example.com', { method: 'POST', body: 'a=1&b=two', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal((await form.res.json()).e.parameter.b, 'two');

  // A client that re-POSTs to the redirect target (curl -X POST -L) gets 405, though doPost ran.
  const again = await fetch(exec, { method: 'POST', body: '{}', headers: as('owner@example.com'), redirect: 'manual' });
  assert.equal((await fetch(new URL(again.headers.get('location'), exec), { method: 'POST', body: '{}' })).status, 405);

  assert.equal((await get(exec + '?sid=1', 'owner@example.com')).status, 405, 'reserved parameter');
  assert.equal((await get(exec + '?c=1', 'owner@example.com')).status, 405, 'reserved parameter');
  const thrown = await get(exec + '?boom=1', 'owner@example.com');
  assert.equal(thrown.status, 200, 'an uncaught error comes back as an error page with HTTP 200');
  assert.match(await thrown.text(), /Error: kaput/);
  assert.match(await (await get(exec + '?nothing=1', 'owner@example.com')).text(), /did not return anything/);
});

test('HtmlService templates: escaped and raw printing, loops, include(); ignored tags are reported', async () => {
  const p = new LocalProject(fixture('templates'), { persist: false });
  const { base } = await serve(p);
  const res = await get(base + '/macros/s/' + p.meta.head + '/dev?page=1', 'owner@example.com');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('data-name="&lt;b&gt;Bob&lt;/b&gt;"'), 'attribute escaped');
  assert.ok(html.includes('<h1>Hello &lt;b&gt;Bob&lt;/b&gt;</h1>'), 'text escaped');
  assert.ok(html.includes('<li>a</li><li>b</li>'), 'standard scriptlets loop');
  assert.ok(html.includes('var fromServer = "\\u003cb>Bob\\u003c/b>";'), 'inside <script> a JSON literal is printed');
  assert.ok(html.includes("<p id=\"part\">Part <?= 'not evaluated' ?></p>"), 'createHtmlOutputFromFile does not run scriptlets');
  assert.ok(html.includes('<title>Fixture page</title>') && !html.includes('Ignored'), 'setTitle wins; <title> in the file is ignored');
  assert.ok(html.includes('<meta name="viewport" content="width=device-width">') && !html.includes('content="x"'));
  assert.ok(html.includes('window.google.script'), 'google.script shim');
  assert.ok(html.includes('not a Google deployment'), 'emulator output is labelled');
  assert.ok(p.executions[0].logs.some(l => /ignored by Apps Script/.test(l.line)));
});

test('access and identity follow appsscript.json ("Who has access", "Execute as")', async () => {
  const domain = new LocalProject(fixture('domain'), { persist: false }); // USER_DEPLOYING + DOMAIN
  const d = await serve(domain);
  const exec = d.base + '/macros/s/' + domain.deploy().deployment.id + '/exec';
  const anon = await get(exec);
  assert.equal(anon.status, 302);
  assert.match(anon.headers.get('location'), /^\/__gas\/signin\?continue=/, 'anonymous → sign-in');
  assert.equal((await get(exec, 'outsider@other.example')).status, 403, 'another domain');
  assert.deepEqual(await (await call(exec + '?who=1', 'staff@example.com')).res.json(), { active: 'staff@example.com', effective: 'owner@example.com' });
  const dev = d.base + '/macros/s/' + domain.meta.head + '/dev';
  assert.equal((await get(dev, 'staff@example.com')).status, 403, '/dev is for editors only');
  assert.equal((await get(dev, 'owner@example.com')).status, 302, 'owner reaches /dev (JSON reply → redirect)');

  const consumer = new LocalProject(fixture('consumer', { webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE' } }), { persist: false, owner: 'owner@gmail.com' });
  const c = await serve(consumer);
  const cexec = c.base + '/macros/s/' + consumer.deploy().deployment.id + '/exec';
  assert.deepEqual(await (await call(cexec + '?who=1', 'friend@gmail.com')).res.json(), { active: '', effective: 'owner@gmail.com' }, 'outside a Workspace domain the visitor email is blank');
  assert.equal((await get(cexec)).status, 302, 'ANYONE still needs a signed-in account');

  const accessing = new LocalProject(fixture('accessing', { webapp: { executeAs: 'USER_ACCESSING', access: 'ANYONE' } }), { persist: false });
  const a = await serve(accessing);
  const aexec = a.base + '/macros/s/' + accessing.deploy().deployment.id + '/exec';
  assert.deepEqual(await (await call(aexec + '?who=1', 'friend@gmail.com')).res.json(), { active: 'friend@gmail.com', effective: 'friend@gmail.com' });
});

test('/exec keeps its version until the deployment is updated; /dev runs the saved code', async () => {
  const dir = fixture('versions');
  const p = new LocalProject(dir, { persist: false });
  const { base } = await serve(p);
  const { deployment } = p.deploy({ description: 'first' });
  const exec = base + '/macros/s/' + deployment.id + '/exec';
  const dev = base + '/macros/s/' + p.meta.head + '/dev';
  const version = async (url) => (await (await call(url, 'owner@example.com')).res.json()).version;
  assert.equal(await version(exec), 'v1');
  const first = await (await call(exec, 'owner@example.com')).res.json();
  assert.equal(first.url, exec, 'ScriptApp.getService().getUrl() is the deployment URL');

  const file = path.join(dir, 'src', 'Code.gs');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("VERSION_LABEL = 'v1'", "VERSION_LABEL = 'v2'"));
  assert.equal(await version(dev), 'v2', 'saved code');
  assert.equal(await version(exec), 'v1', 'deployment still on version 1');

  p.deploy({ deploymentId: deployment.id, description: 'second' });
  assert.equal(await version(exec), 'v2', 'same URL, new version');
  assert.equal(p.meta.deployments.length, 1);
  assert.deepEqual(p.meta.versions.map(v => v.number), [1, 2]);

  assert.throws(() => p.deploy({ deploymentId: 'local-nope' }), /No deployment local-nope/);
  fs.writeFileSync(file, 'function broken( {');
  assert.throws(() => p.deploy(), /Syntax error in Code\.gs/, 'like the editor, code that does not parse cannot become a version');
});

test('google.script.run: public functions only; a Date makes the result null; errors reach the page', async () => {
  const p = new LocalProject(fixture('run'), { persist: false });
  const { base } = await serve(p);
  const dep = p.deploy().deployment.id;
  const run = async (fn, args, user = 'owner@example.com') => (await fetch(base + '/__gas/run', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...as(user) }, body: JSON.stringify({ deployment: dep, mode: 'exec', fn, args })
  })).json();
  assert.deepEqual(await run('echo', ['x']), { ok: true, value: { got: 'x', version: 'v1' } });
  const priv = await run('hidden_', []);
  assert.equal(priv.ok, false);
  assert.match(priv.error.message, /private functions/);
  assert.deepEqual(await run('returnsDate', []), { ok: true, value: null });
  assert.ok(p.executions[0].logs.some(l => /contains a Date/.test(l.line)));
  const err = await run('boom', []);
  assert.equal(err.ok, false);
  assert.equal(err.error.name, 'TypeError');
  assert.equal(err.error.message, 'bad thing');
  assert.equal((await run('nope', [])).error.message, 'Script function not found: nope');
  assert.match((await run('echo', ['x'], 'anonymous')).error.message, /Authorization is required/);
});

test('Execution API (scripts.run): documented request and reply shapes', async () => {
  const p = new LocalProject(fixture('api'), { persist: false });
  const { base } = await serve(p);
  const dep = p.deploy().deployment.id;
  const run = (body, user = 'owner@example.com', id = dep) => fetch(base + '/v1/scripts/' + id + ':run', { method: 'POST', headers: { 'Content-Type': 'application/json', ...as(user) }, body: JSON.stringify(body) });

  const ok = await (await run({ function: 'echo', parameters: ['hi'] })).json();
  assert.equal(ok.done, true);
  assert.deepEqual(ok.response.result, { got: 'hi', version: 'v1' });
  assert.match(ok.response['@type'], /ExecutionResponse$/);

  const failed = await (await run({ function: 'boom' })).json();
  assert.equal(failed.done, true);
  assert.equal(failed.error.code, 3);
  const detail = failed.error.details[0];
  assert.equal(detail.errorMessage, 'bad thing');
  assert.equal(detail.errorType, 'TypeError');
  assert.equal(detail.scriptStackTraceElements[0].function, 'boom');
  assert.ok(detail.scriptStackTraceElements[0].lineNumber > 0);

  assert.equal((await run({ function: 'echo' }, 'anonymous')).status, 401);
  assert.equal((await run({ function: 'echo', devMode: true }, 'staff@example.com')).status, 403, 'devMode is for the owner');
  assert.equal((await run({ function: 'echo' }, 'staff@example.com')).status, 403, 'executionApi access MYSELF');
  assert.equal((await run({ function: 'echo' }, 'owner@example.com', 'local-nope')).status, 404);

  const plainApp = new LocalProject(fixture('no-api', { executionApi: undefined }), { persist: false });
  const other = await serve(plainApp);
  const notApi = await fetch(other.base + '/v1/scripts/' + plainApp.deploy().deployment.id + ':run', { method: 'POST', headers: as('owner@example.com'), body: '{"function":"echo"}' });
  assert.equal(notApi.status, 404, 'no "executionApi" in the manifest → not an API executable');
});

test('the execution time limit stops runaway code ("Exceeded maximum execution time")', async () => {
  const p = new LocalProject(fixture('limit'), { persist: false, timeLimitMs: 400 });
  const { base } = await serve(p);
  const dep = p.deploy().deployment.id;
  const viaApi = await (await fetch(base + '/v1/scripts/' + dep + ':run', { method: 'POST', headers: as('owner@example.com'), body: '{"function":"spin"}' })).json();
  assert.equal(viaApi.error.code, 10, 'SCRIPT_TIMEOUT');
  assert.equal(viaApi.error.details[0].errorMessage, 'Exceeded maximum execution time');
  const page = await get(base + '/macros/s/' + dep + '/exec?spin=1', 'owner@example.com');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Exceeded maximum execution time/);
  assert.equal(p.executions[0].status, 'Timed out');
});

test('fresh globals in every execution; sheets and properties persist, also across restarts', async () => {
  const dir = fixture('persist');
  const p = new LocalProject(dir);
  const { base } = await serve(p);
  const exec = base + '/macros/s/' + p.deploy().deployment.id + '/exec?count=1';
  assert.deepEqual(await (await call(exec, 'owner@example.com')).res.json(), { counter: 1, stored: 1 });
  assert.deepEqual(await (await call(exec, 'owner@example.com')).res.json(), { counter: 1, stored: 2 }, 'the global restarts, the property does not');
  const reopened = new LocalProject(dir);
  assert.equal(reopened.state.scriptProps.get('N'), '2', 'saved in .gas-local/state.json');
  assert.equal(reopened.meta.deployments.length, 1);
  assert.match(fs.readFileSync(path.join(dir, STATE_DIR, '.gitignore'), 'utf8'), /^\*$/m, 'emulator data is git-ignored');
});

test('triggers run as the owner on demand or when due; UrlFetchApp answers from fixtures, never the network', async () => {
  const dir = fixture('triggers');
  const p = new LocalProject(dir, { persist: false });
  p.runFunction('addKick');
  const [kick] = p.listTriggers();
  assert.equal(kick.handler, 'kicked');
  assert.deepEqual(p.tick(), [kick.id], 'an after(0) trigger is due at once');
  assert.equal(p.state.scriptProps.get('KICKED'), 'yes');
  assert.deepEqual(p.tick(), [], 'one-off triggers fire once');
  assert.equal(p.executions[0].kind, 'Trigger');
  assert.equal(p.executions[0].user, 'owner@example.com');

  assert.equal(p.runFunction('callApi'), '{}', 'default reply');
  fs.mkdirSync(path.join(dir, STATE_DIR), { recursive: true });
  fs.writeFileSync(path.join(dir, STATE_DIR, 'fetch-fixtures.json'), JSON.stringify([{ match: 'https://api.example.com/', body: { hello: 'fixture' } }]));
  assert.equal(p.runFunction('callApi'), '{"hello":"fixture"}');
  assert.equal(p.state.fetchCalls.length, 2);
  assert.ok(p.executions[0].logs.some(l => /not sent/.test(l.line)));
});

test('a generated kit app: pages, routes, webhooks into _Inbox, triggers; a domain-only app refuses anonymous webhooks', async () => {
  const appDir = path.join(tmp, 'services-app');
  writeApp(planApp({ blueprint: 'services', name: 'Studio Local', company: 'Studio Local Ltd' }), appDir, { date: '2026-10-21' });
  const p = new LocalProject(appDir, { persist: false });
  assert.ok(Array.isArray(p.firstRun()), 'setupDatabase() ran on first start');
  const { base } = await serve(p);
  const dep = p.deploy({ description: 'v1' }).deployment.id;
  const exec = base + '/macros/s/' + dep + '/exec';

  const page = await get(exec + '?page=Customers', 'owner@example.com');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-frame-options'), 'SAMEORIGIN', 'default blocks cross-origin iframe embedding');
  const html = await page.text();
  assert.ok(html.includes('data-boot="{&quot;') && html.includes('window.google.script') && !/<\?[=!]?/.test(html));
  assert.match(html, /<title>Customers · Studio Local<\/title>/);

  p.state.scriptProps.set('ALLOW_EMBED', 'true');
  const embedded = await get(exec + '?page=Customers', 'owner@example.com');
  assert.equal(embedded.status, 200);
  assert.equal(embedded.headers.get('x-frame-options'), null, 'ALLOW_EMBED emits ALLOWALL (no X-Frame-Options header) for Google Sites');
  p.state.scriptProps.delete('ALLOW_EMBED');

  const listed = await (await fetch(base + '/__gas/run', { method: 'POST', headers: { 'Content-Type': 'application/json', ...as('owner@example.com') }, body: JSON.stringify({ deployment: dep, mode: 'exec', fn: 'api', args: ['records.list', { table: 'Customers' }] }) })).json();
  assert.equal(listed.ok, true);
  assert.equal(listed.value.ok, true, JSON.stringify(listed.value.error));

  p.state.scriptProps.set('WEBHOOK_KEY_RAZORPAY', 'test-key');
  const hook = await call(exec + '?source=razorpay&key=test-key', null, { method: 'POST', body: JSON.stringify({ event: 'payment.captured', payload: {} }), headers: { 'Content-Type': 'application/json' } });
  assert.deepEqual(await hook.res.json(), { ok: true }, 'anonymous provider → this app allows "anyone, even anonymous"');
  const wrongKey = await call(exec + '?source=razorpay&key=nope', null, { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } });
  assert.equal(wrongKey.res.status, 200, 'Apps Script cannot answer 401');
  assert.equal((await wrongKey.res.json()).ok, false);

  p.runFunction('installTriggers');
  const handlers = p.listTriggers().map(t => t.handler);
  for (const h of ['runJobs', 'processInbox', 'dailyMaintenance']) assert.ok(handlers.includes(h), h);
  const inbox = p.state.spreadsheet.getSheetByName('_Inbox');
  assert.equal(inbox.getLastRow(), 2, 'one event queued');
  p.runTrigger(p.listTriggers().find(t => t.handler === 'processInbox').id);
  assert.equal(p.executions[0].status, 'Completed');

  const crmDir = path.join(tmp, 'crm-app');
  writeApp(planApp({ blueprint: 'crm', name: 'Sales Local' }), crmDir, { date: '2026-10-21' });
  const crm = new LocalProject(crmDir, { persist: false });
  crm.firstRun();
  const c = await serve(crm);
  const crmHook = await get(c.base + '/macros/s/' + crm.deploy().deployment.id + '/exec?source=razorpay&key=x');
  assert.equal(crmHook.status, 302, 'access DOMAIN: a provider without a Google account is sent to sign-in');
  assert.match(crmHook.headers.get('location'), /\/__gas\/signin/);
});

test('live-check reports what an outside client sees (run here against the emulator)', async () => {
  const pubDir = path.join(tmp, 'live-public');
  writeApp(planApp({ blueprint: 'services', name: 'Live Public' }), pubDir, { date: '2026-10-21' });
  const pub = new LocalProject(pubDir, { persist: false });
  pub.firstRun();
  pub.state.scriptProps.set('WEBHOOK_KEY_TEST', 'k-123');
  const s = await serve(pub);
  const url = s.base + '/macros/s/' + pub.deploy().deployment.id + '/exec';
  await assert.rejects(() => checkDeployment({ url }), /Only https URLs/);
  const r = await checkDeployment({ url, allowHttp: true, page: 'Customers', post: '{"event":"test"}', query: 'source=test&key=k-123', expectPublic: true });
  const by = Object.fromEntries(r.checks.map(c => [c.name, c]));
  assert.equal(r.ok, true, JSON.stringify(r.checks, null, 2));
  assert.match(by['Health (?health=1)'].detail, /JSON ok .*ContentService redirect/);
  assert.equal(by['Page Customers'].status, 'pass');
  assert.match(by['Page Customers'].detail, /Customers · Live Public/);
  assert.equal(by['POST (doPost)'].status, 'pass');
  assert.ok(!JSON.stringify(r).includes('k-123'), 'key values are masked');
  // An unknown deployment: the emulator shows Google's "does not exist" page, and live-check names it.
  const gone = await checkDeployment({ url: s.base + '/macros/s/no-such-deployment/exec', allowHttp: true });
  assert.match(gone.checks.find(c => c.name === 'Home page').detail, /^HTTP 404 — Google's "file does not exist" page/);
  assert.equal(gone.ok, false);

  const privDir = path.join(tmp, 'live-domain');
  writeApp(planApp({ blueprint: 'crm', name: 'Live Domain' }), privDir, { date: '2026-10-21' });
  const priv = new LocalProject(privDir, { persist: false });
  const t = await serve(priv);
  const privUrl = t.base + '/macros/s/' + priv.deploy().deployment.id + '/exec';
  const staff = await checkDeployment({ url: privUrl, allowHttp: true });
  assert.equal(staff.ok, true, 'sign-in is only a note for a staff app');
  assert.equal(staff.checks.find(c => c.name === 'Home page').status, 'info');
  const hook = await checkDeployment({ url: privUrl, allowHttp: true, expectPublic: true });
  assert.equal(hook.ok, false, 'a webhook receiver must not require sign-in');
});

test('live-check names Google\'s error pages once, and checks the link: Workspace domain URLs pass, /u/N/ fails', async () => {
  // The two Drive pages Google served on 2026-10-25 (research/sources.md), reduced to their text.
  const page = (text) => '<html><head><title>Page not found</title></head><body><p>Sorry, ' + text + '</p><p>Please check the address and try again.</p></body></html>';
  const reply = (status, body) => async () => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const by = (rep) => Object.fromEntries(rep.checks.map(c => [c.name, c]));
  const url = 'https://script.google.com/macros/s/AKfyc_TEST/exec';
  const unable = page('unable to open the file at present.');

  let r = await checkDeployment({ url, fetchImpl: reply(404, unable) });
  assert.equal(by(r)['Home page'].status, 'info', 'a staff app may refuse a signed-out check');
  assert.match(by(r)['Home page'].detail, /^HTTP 404 — Google's "Sorry, unable to open the file" page/);
  assert.match(by(r)['Health (?health=1)'].detail, /unable to open the file/);
  assert.equal(r.checks.filter(c => c.name === 'What it means').length, 1, 'explained once');
  assert.match(by(r)['What it means'].detail, /"Who has access" is not "Anyone".*several Google accounts.*gas-web-app-access/);
  assert.equal(r.ok, true);
  r = await checkDeployment({ url, fetchImpl: reply(404, unable), expectPublic: true });
  assert.equal(r.ok, false, 'an app everyone should open must not refuse');

  r = await checkDeployment({ url, fetchImpl: reply(404, page('the file you have requested does not exist.')) });
  assert.equal(by(r)['Home page'].status, 'fail');
  assert.match(by(r)['What it means'].detail, /No deployment with this id/);
  r = await checkDeployment({ url, fetchImpl: reply(500, '<p>Server error</p>') });
  assert.equal(by(r)['Home page'].detail, 'HTTP 500 text/html; charset=utf-8', 'other errors unchanged');
  assert.equal(by(r)['What it means'], undefined);

  const app = reply(200, '<title>App</title>');
  assert.equal(by(await checkDeployment({ url: 'https://script.google.com/a/macros/example.com/s/AKfyc_TEST/exec', fetchImpl: app })).URL.status, 'pass', 'Workspace form');
  const indexed = by(await checkDeployment({ url: 'https://script.google.com/macros/u/1/s/AKfyc_TEST/exec', fetchImpl: app })).URL;
  assert.equal(indexed.status, 'fail');
  assert.match(indexed.detail, /account index \(\/u\/N\/\)/);
  assert.match(by(await checkDeployment({ url: 'https://script.google.com/macros/s/AKfyc_TEST/dev', fetchImpl: app })).URL.detail, /only works for editors/);
});

test('in a browser, a generated page talks to the emulator through google.script.run', { skip: !findBrowser() && 'no Chrome or Edge installed' }, async () => {
  const appDir = path.join(tmp, 'browser-app');
  writeApp(planApp({ blueprint: 'inventory', name: 'Stock Local' }), appDir, { date: '2026-10-21' });
  const p = new LocalProject(appDir, { persist: false });
  p.firstRun();
  const { base } = await serve(p);
  const dep = p.deploy().deployment.id;
  const browser = await launch();
  try {
    const page = await browser.newPage({ width: 390, height: 844, mobile: true });
    await page.goto(base + '/__gas/', 300); // the dashboard signs this browser in as the owner
    await page.goto(base + '/macros/s/' + dep + '/exec?page=Inventory', 1500);
    const info = await page.eval(`({ shim: !!(window.google && google.script && google.script.run), errorStates: document.querySelectorAll('.error-state').length,
      overflow: document.documentElement.scrollWidth > window.innerWidth, title: document.title })`);
    assert.deepEqual(info, { shim: true, errorStates: 0, overflow: false, title: 'Inventory · Stock Local' });
    assert.deepEqual(page.errors.filter(e => !/favicon/.test(e)), []);
    assert.ok(p.executions.some(x => x.kind.startsWith('google.script.run') && x.status === 'Completed'), 'the page called the server');
    await page.close();
  } finally {
    await browser.close();
  }
});

// ------------------------------------------------------------ the bound spreadsheet, spreadsheet triggers, clock
const SHEET_CODE = String.raw`
function onOpen(e) {
  SpreadsheetApp.getUi().createMenu('Tools').addItem('Show sidebar', 'showSidebar').addItem('Ask', 'showDialog')
    .addSubMenu(SpreadsheetApp.getUi().createMenu('More').addItem('Toast', 'toastIt')).addToUi();
  PropertiesService.getScriptProperties().setProperty('OPEN_MODE', e.authMode + ' ' + e.user.getEmail());
}
function showSidebar() { SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutput('<p id="s">Side</p>').setTitle('Helper')); }
function showDialog() { SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<p>Dialog</p>').setWidth(320).setHeight(200), 'Ask'); }
function toastIt() { SpreadsheetApp.getActive().toast('Saved', 'Tools'); SpreadsheetApp.getUi().alert('Done'); }
function fromSidebar(x) { return 'got ' + x; }
function onEdit(e) {
  PropertiesService.getScriptProperties().setProperty('EDIT', e.range.getRow() + ',' + e.range.getColumn() + '=' + e.value + ' old=' + e.oldValue + ' ' + e.authMode);
  MailApp.sendEmail('team@example.com', 'edit', 'a simple trigger may not send this');
}
function installAll() {
  ScriptApp.newTrigger('everyFive').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('editedInstalled').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  ScriptApp.newTrigger('formIn').forSpreadsheet(SpreadsheetApp.getActive()).onFormSubmit().create();
}
function everyFive(e) { PropertiesService.getScriptProperties().setProperty('TICK', JSON.stringify(e)); }
function editedInstalled(e) { MailApp.sendEmail('team@example.com', 'edited', String(e.value)); }
function formIn(e) { PropertiesService.getScriptProperties().setProperty('FORM', JSON.stringify({ named: e.namedValues, values: e.values, row: e.range.getRow() })); }
function setup() { SpreadsheetApp.getActive().insertSheet('Data').appendRow(['Name', 'Score']); }
function doGet() { SpreadsheetApp.getUi(); }
function upload(form) { return { name: form.name, file: form.doc.getName(), type: form.doc.getContentType(), size: form.doc.getBytes().length }; }
`;
function sheetFixture(name) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'appsscript.json'), JSON.stringify({ timeZone: 'Asia/Kolkata', runtimeVersion: 'V8', webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' } }));
  fs.writeFileSync(path.join(dir, 'src', 'Code.gs'), SHEET_CODE);
  return dir;
}

test('bound spreadsheet: onOpen builds menus; menu items open sidebars/dialogs, alerts, toasts; getUi() only in the spreadsheet', async () => {
  const p = new LocalProject(sheetFixture('sheet-ui'), { persist: false });
  const { base } = await serve(p);
  const [open] = p.openSpreadsheet('staff@example.com');
  assert.equal(open.kind, 'Simple trigger');
  assert.equal(open.status, 'Completed');
  assert.equal(p.state.scriptProps.get('OPEN_MODE'), 'LIMITED staff@example.com');
  assert.deepEqual(p.menus.map(m => [m.name, m.items.map(i => i.caption)]), [['Tools', ['Show sidebar', 'Ask', 'More']]]);

  const side = p.menuItem('showSidebar');
  assert.equal(side.effects.sidebar.title, 'Helper');
  const sideHtml = await (await fetch(base + side.effects.sidebar.url)).text();
  assert.match(sideHtml, /<p id="s">Side<\/p>/);
  assert.match(sideHtml, /"mode":"container"/);
  const token = side.effects.sidebar.url.split('/').pop();
  const fromPage = await (await fetch(base + '/__gas/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deployment: token, mode: 'container', fn: 'fromSidebar', args: ['x'] }) })).json();
  assert.deepEqual([fromPage.ok, fromPage.value], [true, 'got x']);
  assert.equal(p.executions[0].kind, 'google.script.run (sidebar)');

  const dlg = p.menuItem('showDialog');
  assert.deepEqual([dlg.effects.dialog.title, dlg.effects.dialog.modal, dlg.effects.dialog.width, dlg.effects.dialog.height], ['Ask', true, 320, 200]);
  const toast = p.menuItem('toastIt');
  assert.deepEqual([toast.effects.toasts, toast.effects.alerts], [[{ title: 'Tools', message: 'Saved' }], ['Done']]);

  const dep = p.deploy().deployment.id;
  const web = await get(base + '/macros/s/' + dep + '/exec');
  assert.match(await web.text(), /Cannot call SpreadsheetApp\.getUi\(\) from this context/);
  assert.equal((await fetch(base + '/__gas/container/nope')).status, 404);
});

test('cell edits run simple onEdit (no authorized services, 30 s) and installable edit triggers; form responses; clock events', () => {
  const p = new LocalProject(sheetFixture('sheet-triggers'), { persist: false });
  p.runFunction('setup');
  const first = p.editCell('Data', 2, 2, 7);
  assert.equal(first.length, 1);
  assert.equal(first[0].status, 'Failed');
  assert.match(first[0].error, /permission to call MailApp\.sendEmail/);
  assert.equal(p.state.scriptProps.get('EDIT'), '2,2=7 old=undefined LIMITED', 'the change happened before the refused call');

  p.runFunction('installAll');
  const second = p.editCell('Data', 2, 2, 8);
  assert.deepEqual(second.map(r => [r.kind, r.status]), [['Simple trigger', 'Failed'], ['Trigger', 'Completed']]);
  assert.equal(p.state.scriptProps.get('EDIT'), '2,2=8 old=7 LIMITED');
  assert.equal(p.state.mail.length, 1, 'an installable trigger may send mail');

  const form = p.submitForm({ Name: 'Asha', Email: 'asha@example.com' });
  assert.equal(form.length, 1);
  const got = JSON.parse(p.state.scriptProps.get('FORM'));
  assert.deepEqual([got.named.Name, got.named.Email, got.values.length, got.row], [['Asha'], ['asha@example.com'], 3, 2]);

  assert.deepEqual(p.advanceClock(4), [], 'not due after 4 minutes');
  const fired = p.advanceClock(2);
  assert.equal(fired.length, 1);
  const ev = JSON.parse(p.state.scriptProps.get('TICK'));
  for (const k of ['authMode', 'day-of-month', 'day-of-week', 'hour', 'minute', 'month', 'second', 'timezone', 'triggerUid', 'week-of-year', 'year']) assert.ok(k in ev, k);
  assert.equal(ev.timezone, 'UTC');
  assert.equal(ev.triggerUid, fired[0]);
});

test('simple triggers get 30 seconds (Quotas page), other executions the configured limit', () => {
  const p = new LocalProject(sheetFixture('sheet-limit'), { persist: false, timeLimitMs: 90000 });
  assert.equal(p.limitMs(), 90000);
  p.current = { simple: true };
  assert.equal(p.limitMs(), 30000);
  p.current = null;
});

test('time-driven event object fields (Event objects guide)', async () => {
  const { clockEvent } = await import('../tools/lib/gas-local.mjs');
  assert.deepEqual(clockEvent(Date.UTC(2015, 11, 31, 23, 59, 59), 't1'), { authMode: 'FULL', 'day-of-month': 31, 'day-of-week': 4, hour: 23, minute: 59, month: 12, second: 59, timezone: 'UTC', triggerUid: 't1', 'week-of-year': 53, year: 2015 });
  assert.equal(clockEvent(Date.UTC(2026, 9, 25), 't')['day-of-week'], 7, 'Sunday is 7');
});

test('google.script.run: a form with a file arrives as a Blob', async () => {
  const p = new LocalProject(sheetFixture('sheet-upload'), { persist: false });
  const { base } = await serve(p);
  const dep = p.deploy().deployment.id;
  const r = await (await fetch(base + '/__gas/run', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deployment: dep, mode: 'exec', fn: 'upload', args: [{ name: 'Ravi', doc: { __blob: { name: 'a.txt', type: 'text/plain', b64: Buffer.from('hello').toString('base64') } } }] }) })).json();
  assert.deepEqual(r.value, { name: 'Ravi', file: 'a.txt', type: 'text/plain', size: 5 });
});

test('in a browser, the dashboard runs onOpen, opens a sidebar from the menu, and google.script.host.close() closes it', { skip: !findBrowser() && 'no Chrome or Edge installed' }, async () => {
  const p = new LocalProject(sheetFixture('sheet-browser'), { persist: false });
  const { base } = await serve(p);
  const browser = await launch();
  try {
    const page = await browser.newPage({ width: 1366, height: 800 });
    await page.goto(base + '/__gas/', 600);
    await page.eval(`document.getElementById('open-ss').click()`);
    await page.waitFor(`document.querySelector('#menus select')`, 5000);
    await page.eval(`(function () { var s = document.querySelector('#menus select'); s.value = 'showSidebar'; s.dispatchEvent(new Event('change')); })()`);
    await page.waitFor(`!document.getElementById('sidebar').hidden && document.getElementById('sidebar-frame').contentDocument && document.getElementById('sidebar-frame').contentDocument.getElementById('s')`, 5000);
    await page.eval(`document.getElementById('sidebar-frame').contentWindow.google.script.host.close()`);
    await page.waitFor(`document.getElementById('sidebar').hidden`, 3000);
    assert.deepEqual(page.errors.filter(e => !/favicon/.test(e)), []);
  } finally {
    await browser.close();
  }
});
