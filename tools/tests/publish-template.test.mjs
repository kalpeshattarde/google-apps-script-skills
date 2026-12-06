// Tests for deployment/scripts/publish-template.mjs on a throwaway repository and an in-memory fake of the Drive v3 and
// Apps Script APIs. Local only: nothing here talks to Google.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  planPush, push, share, adopt, status, linkRows, renderLinks, main, connect, templateInfo, startHereCsv, guideHtml,
  loadCatalog, PATHS, copyUrl, kitMenuName, rootFolder, planEdition, editionRows, renderEditionLinks,
} from '../../deployment/scripts/publish-template.mjs';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const ok = () => 0;
const clean = () => ({ sha: 'abc1234', dirty: false });
const quiet = () => {};

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tpl-'));
  const files = {
    [PATHS.manifest]: JSON.stringify({
      apps: {
        shop: {
          name: 'AKcelerateHQ Shop', path: 'apps/shop', srcDir: 'src', enabled: true, version: '0.2.0',
          template: { enabled: true, standalone: false, library: false, sheetCopy: true, blockers: ['not live-verified'] },
          environments: { template: { enabled: true, status: 'not-configured' } },
        },
        locker: {
          name: 'AKcelerateHQ Locker', path: 'apps/locker', srcDir: 'src', enabled: true, version: '1.0.0', deployTool: 'apps/locker/deploy.mjs',
          template: { enabled: true, standalone: false, library: false, sheetCopy: true, blockers: [] },
          environments: { template: { enabled: true, status: 'pre-existing' } },
        },
      },
    }),
    [PATHS.catalog]: JSON.stringify({
      driveRoot: 'AKcelerateHQ Templates',
      support: { site: 'https://www.akceleratehq.com', email: 'help@akceleratehq.example' },
      kitMenu: { open: 'Open app in dialog', setup: 'Set up database sheets', sample: 'Seed sample data', triggers: 'Install triggers' },
      edition: { driveRoot: 'AKcelerateHQ Business Edition', licence: 'Licence for one business.', support: 'Setup questions for 14 days.', updates: 'Updates for 12 months.' },
      niches: { a: { folder: '01 Shops' }, b: { folder: '02 Traders' } },
      templates: {
        shop: { source: 'app', niche: 'a', alsoIn: ['b'], keyword: 'SHOP', summary: 'Orders in one sheet.', features: ['Orders', 'Stock'] },
        locker: { source: 'app', niche: 'b', keyword: 'VAULT' },
        ext: { source: 'external', niche: 'b', title: 'Expense Tracker', menu: '💸 Expense Tracker', steps: ['Run setup', 'Open tracker'] },
      },
    }),
    'apps/shop/src/Code.gs': 'function onOpen() {}\n',
    'apps/shop/src/Index.html': '<!doctype html><p>hi</p>\n',
    'apps/shop/src/appsscript.json': '{ "timeZone": "Asia/Kolkata", "runtimeVersion": "V8" }\n',
    [PATHS.products]: JSON.stringify({ schemaVersion: 1, products: { shop: { version: '0.2.0', status: 'checked', checked: { date: '2026-11-20', version: '0.2.0' } } } }),
  };
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}

function parseMultipart(body) {
  const parts = body.split(/--akhq[a-z0-9]+/).filter((s) => s.includes('Content-Type'));
  const meta = JSON.parse(parts[0].split('\r\n\r\n')[1].trim());
  const content = parts[1].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
  return { meta, content };
}

/** Just enough of Google: OAuth refresh + tokeninfo, Drive files/permissions/upload, Apps Script projects, signed-out pages. */
function fakeGoogle({ email = 'templates@example.com' } = {}) {
  const files = new Map();
  const scripts = new Map();
  let n = 0;
  const newId = (p) => p + String(++n).padStart(4, '0') + 'x'.repeat(30);
  const res = (status, body, location = '') => ({
    ok: status < 400, status, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    headers: { get: (h) => (h.toLowerCase() === 'location' ? location : '') },
  });
  const fetchFn = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    const u = new URL(url);
    if (u.host === 'oauth2.googleapis.com') return u.pathname === '/token' ? res(200, { access_token: 'tok' }) : res(200, { email });
    if (u.host === 'docs.google.com') {
      const f = files.get(u.pathname.split('/')[3]);
      return f && f.permissions.some((p) => p.type === 'anyone') ? res(200, '<title>Shop - Google Sheets</title>') : res(302, '', 'https://accounts.google.com/ServiceLogin');
    }
    if (u.host === 'script.googleapis.com') {
      const parts = u.pathname.split('/').filter(Boolean); // v1, projects, [id, content]
      if (method === 'POST' && parts.length === 2) {
        const body = JSON.parse(opts.body);
        if (!files.has(body.parentId)) return res(404, { error: { message: 'parent not found' } });
        const id = newId('script');
        scripts.set(id, { ...body, files: [] });
        return res(200, { scriptId: id });
      }
      if (method === 'PUT' && parts[3] === 'content') {
        const s = scripts.get(parts[2]);
        if (!s) return res(404, { error: { message: 'not found' } });
        s.files = JSON.parse(opts.body).files;
        return res(200, {});
      }
    }
    if (u.host === 'www.googleapis.com') {
      const isUpload = u.pathname.startsWith('/upload/');
      const seg = u.pathname.replace(/^\/(upload\/)?drive\/v3\/files\/?/, '').split('/').filter(Boolean);
      if (!seg.length && method === 'GET') {
        const qs = u.searchParams.get('q');
        const inParent = /'([^']+)' in parents/.exec(qs);
        const parent = inParent ? inParent[1] : null; // no parent clause = anywhere in Drive
        const mime = /mimeType = '([^']+)'/.exec(qs)[1];
        const mark = /value='([^']+)'/.exec(qs)[1];
        const hits = [...files.values()].filter((f) => !f.trashed && f.mimeType === mime && (!parent || f.parents.includes(parent)) && f.appProperties && f.appProperties.akhqTemplates === mark);
        return res(200, { files: hits.map((f) => ({ id: f.id, name: f.name })) });
      }
      if (!seg.length && method === 'POST') {
        const { meta, content } = isUpload ? parseMultipart(opts.body) : { meta: JSON.parse(opts.body), content: null };
        const id = newId('file');
        files.set(id, { id, name: meta.name, mimeType: meta.mimeType, parents: meta.parents || ['root'], trashed: false, appProperties: meta.appProperties, content, permissions: [], shortcutDetails: meta.shortcutDetails });
        return res(200, { id, name: meta.name });
      }
      const f = files.get(seg[0]);
      if (!f) return res(404, { error: { message: 'File not found' } });
      if (seg[1] === 'permissions') {
        if (method === 'POST') {
          f.permissions.push(JSON.parse(opts.body));
          return res(200, { id: 'anyoneWithLink' });
        }
        if (method === 'DELETE') {
          f.permissions = f.permissions.filter((p) => p.type !== 'anyone');
          return res(204, {});
        }
      }
      if (method === 'GET') return res(200, { id: f.id, name: f.name, mimeType: f.mimeType, trashed: f.trashed, parents: f.parents });
      if (method === 'PATCH') {
        const add = u.searchParams.get('addParents');
        const rem = u.searchParams.get('removeParents');
        if (rem) f.parents = f.parents.filter((x) => !rem.split(',').includes(x));
        if (add) f.parents.push(...add.split(','));
        const { meta, content } = isUpload ? parseMultipart(opts.body) : { meta: JSON.parse(opts.body || '{}'), content: f.content };
        if (meta.name) f.name = meta.name;
        f.content = content;
        return res(200, { id: f.id });
      }
    }
    return res(500, { error: { message: `fake: unhandled ${method} ${url}` } });
  };
  return { files, scripts, fetchFn };
}

const login = { client_id: 'c', client_secret: 's', refresh_token: 'r' };
const byName = (g, name) => [...g.files.values()].filter((f) => f.name === name);

test('planPush: blockers stop a release, --preview publishes them as a preview; other refusals', () => {
  const root = repo();
  assert.throws(() => planPush({ root, id: 'shop', validateFn: ok, gitFn: clean }), /template blockers:[\s\S]*not live-verified[\s\S]*--preview/);
  const p = planPush({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean });
  assert.equal(p.channel, 'preview');
  assert.deepEqual(p.files, ['Code.gs', 'Index.html', 'appsscript.json']);
  assert.throws(() => planPush({ root, id: 'nope', validateFn: ok, gitFn: clean }), /not in deployment\/templates\/catalog.json/);
  assert.throws(() => planPush({ root, id: 'ext', validateFn: ok, gitFn: clean }), /another repository[\s\S]*adopt ext/);
  assert.throws(() => planPush({ root, id: 'locker', validateFn: ok, gitFn: clean }), /its own tool[\s\S]*adopt locker/);
  assert.throws(() => planPush({ root, id: 'shop', preview: true, validateFn: () => 1, gitFn: clean }), /template\/secret checks fail/);
  assert.throws(() => planPush({ root, id: 'shop', preview: true, validateFn: ok, gitFn: () => ({ sha: 'abc1234', dirty: true }) }), /uncommitted changes/);
  assert.equal(planPush({ root, id: 'shop', preview: true, allowDirty: true, validateFn: ok, gitFn: () => ({ sha: 'abc1234', dirty: true }) }).commit, 'abc1234+dirty');
});

test('push builds root/niche/app folders, the Sheet with its bound script, the guide and shortcuts; a second push reuses them', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const e = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const [rootFolder] = byName(g, 'AKcelerateHQ Templates');
  const [niche] = byName(g, '01 Shops');
  const [app] = byName(g, 'AKcelerateHQ Shop').filter((f) => f.mimeType.endsWith('folder'));
  assert.deepEqual(rootFolder.parents, ['root']);
  assert.deepEqual(niche.parents, [rootFolder.id]);
  assert.deepEqual(app.parents, [niche.id]);
  const sheet = g.files.get(e.sheetId);
  assert.equal(sheet.mimeType, 'application/vnd.google-apps.spreadsheet');
  assert.deepEqual(sheet.parents, [app.id]);
  assert.match(sheet.content, /Set up database sheets/);
  assert.match(sheet.content, /AKcelerateHQ Shop → Open app in dialog/);
  const script = g.scripts.get(e.scriptId);
  assert.equal(script.parentId, e.sheetId, 'script is bound to the template Sheet');
  assert.deepEqual(script.files.map((f) => `${f.name}:${f.type}`), ['Code:SERVER_JS', 'Index:HTML', 'appsscript:JSON']);
  const guide = g.files.get(e.guideId);
  assert.equal(guide.mimeType, 'application/vnd.google-apps.document');
  assert.ok(guide.content.includes(copyUrl(e.sheetId)), 'the guide has the copy link');
  assert.match(guide.content, /Preview/);
  const [shortcut] = byName(g, 'AKcelerateHQ Shop').filter((f) => f.mimeType.endsWith('shortcut'));
  assert.equal(shortcut.shortcutDetails.targetId, app.id);
  assert.deepEqual(shortcut.parents, byName(g, '02 Traders').map((f) => f.id));
  assert.equal(sheet.permissions.length, 0, 'nothing is shared by push');

  const reg = JSON.parse(fs.readFileSync(path.join(root, PATHS.registry), 'utf8'));
  assert.equal(reg.templates.shop.sheetId, e.sheetId);
  assert.equal(reg.templates.shop.channel, 'preview');
  assert.equal(reg.templates.shop.version, '0.2.0');

  const before = g.files.size;
  fs.writeFileSync(path.join(root, 'apps/shop/src/Code.gs'), 'function onOpen() { /* v2 */ }\n');
  const again = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.equal(g.files.size, before, 'no new folders, Sheet, guide or shortcut');
  assert.equal(again.sheetId, e.sheetId);
  assert.equal(again.scriptId, e.scriptId);
  assert.match(g.scripts.get(e.scriptId).files[0].source, /v2/);
});

test('push recreates a template Sheet that was deleted, and finds its folders again without the registry', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const first = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  g.files.get(first.sheetId).trashed = true;
  fs.rmSync(path.join(root, PATHS.registry));
  const second = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.notEqual(second.sheetId, first.sheetId);
  assert.notEqual(second.scriptId, first.scriptId);
  assert.equal(second.folderId, first.folderId, 'the folders were found by their markers');
  assert.equal(byName(g, 'AKcelerateHQ Templates').length, 1);
});

test('the root folder is found after it was moved into another folder (registry lost); root renames, opens and closes it', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const first = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const tplRoot = byName(g, 'AKcelerateHQ Templates')[0];
  const workspace = (await (await g.fetchFn('https://www.googleapis.com/drive/v3/files', { method: 'POST', body: JSON.stringify({ name: 'AKcelerateHQ Workspace', mimeType: 'application/vnd.google-apps.folder', parents: ['root'] }) })).json());
  tplRoot.parents = [workspace.id]; // what the Drive organiser does
  fs.rmSync(path.join(root, PATHS.registry));
  const again = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.equal(again.folderId, first.folderId);
  assert.equal(byName(g, 'AKcelerateHQ Templates').length, 1, 'no second root folder was made in My Drive');

  const catalogFile = path.join(root, PATHS.catalog);
  const c = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  c.driveRoot = '04 Template';
  fs.writeFileSync(catalogFile, JSON.stringify(c));
  const opened = await rootFolder({ root, open: true, google, log: quiet, wait: 0, tries: 1 });
  assert.equal(opened.id, tplRoot.id);
  assert.equal(tplRoot.name, '04 Template', 'renamed to the catalog name');
  assert.deepEqual(tplRoot.permissions, [{ type: 'anyone', role: 'reader', allowFileDiscovery: false }]);
  assert.deepEqual(tplRoot.parents, [workspace.id], 'not moved back to My Drive');
  const closed = await rootFolder({ root, off: true, google, log: quiet, wait: 0, tries: 1 });
  assert.equal(closed.shared, false);
  assert.deepEqual(tplRoot.permissions, []);
});

test('connect refuses a clasp login that is not the template account', async () => {
  const g = fakeGoogle({ email: 'someone@example.com' });
  await assert.rejects(connect({ login, fetchFn: g.fetchFn }), /logged in as someone@example.com, not the template account templates@example.com/);
});

test('share opens the Sheet and its folder to anyone with the link (checked signed out); --off closes both', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const e = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const shared = await share({ root, id: 'shop', google, log: quiet, wait: 0 });
  assert.equal(shared.openToAnyone, true);
  for (const id of [e.sheetId, e.folderId]) assert.deepEqual(g.files.get(id).permissions, [{ type: 'anyone', role: 'reader', allowFileDiscovery: false }]);
  const reg = await status({ root, fetchFn: g.fetchFn, log: quiet });
  assert.equal(reg.templates.shop.openToAnyone, true);

  const closed = await share({ root, id: 'shop', off: true, sheetOnly: true, google, log: quiet, wait: 0 });
  assert.equal(closed.openToAnyone, false);
  for (const id of [e.sheetId, e.folderId]) assert.deepEqual(g.files.get(id).permissions, [], '--off closes the folder too');
  await assert.rejects(share({ root, id: 'ext', google, log: quiet }), /has no template yet/);
});

test('adopt moves a template made elsewhere into its folder without changing its id', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const made = await (await g.fetchFn('https://www.googleapis.com/drive/v3/files', { method: 'POST', body: JSON.stringify({ name: 'Expense Tracker — AKcelerateHQ', mimeType: 'application/vnd.google-apps.spreadsheet', parents: ['root'] }) })).json();
  const e = await adopt({ root, id: 'ext', sheet: made.id, google, log: quiet });
  assert.equal(e.sheetId, made.id);
  assert.deepEqual(g.files.get(made.id).parents, [e.folderId]);
  assert.deepEqual(g.files.get(e.folderId).parents, byName(g, '02 Traders').map((f) => f.id));
  assert.match(g.files.get(e.guideId).content, /💸 Expense Tracker → Run setup/);
  await assert.rejects(adopt({ root, id: 'ext', sheet: 'missing-id', google, log: quiet }), /Only Sheets that clasp/);
});

test('links: rows from the registry; --out must be outside the repository', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const e = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const rows = linkRows(root);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].copyLink, copyUrl(e.sheetId));
  assert.match(rows[0].folderLink, /\(private\)$/);
  const { md, csv } = renderLinks(rows, '2026-11-12');
  assert.match(md, /\| 01 Shops \| AKcelerateHQ Shop \| SHOP \| preview v0.2.0, shared: no \|/);
  assert.equal(csv.split('\n')[0], 'id,title,niche,keyword,channel,version,shared,copyLink,folderLink,guideLink');
  await assert.rejects(main(['links', '--out', path.join(root, 'out')], { root }), /outside this repository/);
});

test('the guide names the menu a kit app really adds (APP.NAME + " — " + MENU_LABEL); push refreshes the tab', async () => {
  const config = "// MODULE: Config.gs\nconst APP = Object.freeze({\n  NAME: 'AKcelerateHQ Shop',\n  MENU_LABEL: 'Orders', // menu\n});\n// MODULE: Other.gs\nconst X = { NAME: 'not this' };\n";
  assert.equal(kitMenuName(config, 'fallback'), 'AKcelerateHQ Shop — Orders');
  assert.equal(kitMenuName(config.replace("'Orders'", "''"), 'fallback'), 'AKcelerateHQ Shop');
  assert.equal(kitMenuName('', 'AKcelerateHQ Shop'), 'AKcelerateHQ Shop');

  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const e = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.match(g.files.get(e.sheetId).content, /menu named ""AKcelerateHQ Shop""/);
  fs.writeFileSync(path.join(root, 'apps/shop/src/Code.gs'), config);
  await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.match(g.files.get(e.sheetId).content, /menu named ""AKcelerateHQ Shop — Orders""/, 'the existing Sheet got the new tab');
  assert.match(g.files.get(e.guideId).content, /AKcelerateHQ Shop — Orders → Set up database sheets/);
});

test('the start-here tab and guide for an app with its own steps and a web app', () => {
  const root = repo();
  const catalog = loadCatalog(root);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, PATHS.manifest), 'utf8'));
  catalog.templates.locker.menu = '🔒 Locker';
  catalog.templates.locker.steps = ['⚡ Run setup'];
  catalog.templates.locker.webAppRequired = true;
  const info = templateInfo({ id: 'locker', catalog, manifest });
  const csv = startHereCsv(info);
  assert.match(csv, /"2\. 🔒 Locker → ⚡ Run setup\. Google asks for permission/);
  assert.match(csv, /Deploy → New deployment → Web app/);
  assert.doesNotMatch(csv, /sample data/, 'no kit sample-data step for an app with its own steps');
  assert.doesNotMatch(guideHtml(info), /Preview\./);
});

// ------------------------------------------------------------------ Business Edition (the paid copy, Gumroad)

const writeProducts = (root, products) => fs.writeFileSync(path.join(root, PATHS.products), JSON.stringify({ schemaVersion: 1, products }));

test('planEdition: only the version checked on a real copy, from committed code, for an app on sale; the free template blockers do not matter', async () => {
  const root = repo();
  const p = planEdition({ root, id: 'shop', validateFn: ok, gitFn: clean });
  assert.equal(p.channel, 'business');
  assert.deepEqual(p.checked, { date: '2026-11-20', version: '0.2.0' });
  assert.deepEqual(p.blockers, [], 'the "not live-verified" blocker of the free template is not the gate');

  assert.throws(() => planEdition({ root, id: 'shop', allowDirty: true, validateFn: ok, gitFn: clean }), /--allow-dirty is not for the Business Edition/);
  assert.throws(() => planEdition({ root, id: 'shop', validateFn: ok, gitFn: () => ({ sha: 'abc1234', dirty: true }) }), /uncommitted changes/);
  writeProducts(root, { shop: { version: '0.2.0', status: 'listing drafted', checked: null } });
  assert.throws(() => planEdition({ root, id: 'shop', validateFn: ok, gitFn: clean }), /has not passed the check on a real copy/);
  writeProducts(root, { shop: { version: '0.2.0', status: 'listed', checked: { date: '2026-11-01', version: '0.1.0' } } });
  assert.throws(() => planEdition({ root, id: 'shop', validateFn: ok, gitFn: clean }), /shop v0\.2\.0 has not passed the check on a real copy: "checked" covers v0\.1\.0/);
  writeProducts(root, {});
  assert.throws(() => planEdition({ root, id: 'shop', validateFn: ok, gitFn: clean }), /shop is not for sale/);

  const catalogFile = path.join(root, PATHS.catalog);
  const c = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  c.edition.driveRoot = c.driveRoot;
  fs.writeFileSync(catalogFile, JSON.stringify(c));
  assert.throws(() => planEdition({ root, id: 'shop', validateFn: ok, gitFn: clean }), /must not be the public template root/);
  await assert.rejects(main(['plan', 'shop', '--edition', '--preview'], { root }), /never a preview/);
});

test('push --edition: a private copy in its own root, apart from the free template, with the buyer\'s terms; a second push reuses it', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const free = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const freeBefore = JSON.stringify(free);
  const e = await push({ root, id: 'shop', edition: true, validateFn: ok, gitFn: clean, google, log: quiet });

  const [edRoot] = byName(g, 'AKcelerateHQ Business Edition');
  const [tplRoot] = byName(g, 'AKcelerateHQ Templates');
  assert.deepEqual(edRoot.parents, ['root'], 'its own root, not under the public template root');
  assert.deepEqual(g.files.get(e.folderId).parents, [edRoot.id]);
  assert.notEqual(e.sheetId, free.sheetId);
  assert.notEqual(e.scriptId, free.scriptId);
  const sheet = g.files.get(e.sheetId);
  assert.equal(sheet.name, 'AKcelerateHQ Shop (Business Edition)');
  assert.deepEqual(sheet.parents, [e.folderId]);
  assert.match(sheet.content, /AKcelerateHQ Shop \(Business Edition v0\.2\.0\)/);
  assert.match(sheet.content, /Licence for one business\./);
  assert.equal(g.scripts.get(e.scriptId).parentId, e.sheetId);
  const guide = g.files.get(e.guideId);
  assert.ok(guide.content.includes(copyUrl(e.sheetId)));
  assert.match(guide.content, /checked on a real Google account on 2026-11-20/);
  assert.match(guide.content, /Setup questions for 14 days\./);
  assert.doesNotMatch(guide.content, /\(free\)|Preview\./);
  for (const f of [sheet, guide, g.files.get(e.folderId), edRoot]) assert.equal(f.permissions.length, 0, 'nothing is shared by push');
  assert.equal(tplRoot.permissions.length, 0);

  const reg = JSON.parse(fs.readFileSync(path.join(root, PATHS.registry), 'utf8'));
  assert.equal(JSON.stringify(reg.templates.shop), freeBefore, 'the free template entry is not touched');
  assert.equal(reg.editions.shop.channel, 'business');
  assert.deepEqual(reg.editions.shop.checked, { date: '2026-11-20', version: '0.2.0' });
  assert.equal(reg.folders.editionRoot, edRoot.id);

  const before = g.files.size;
  fs.writeFileSync(path.join(root, 'apps/shop/src/Code.gs'), 'function onOpen() { /* v2 */ }\n');
  const again = await push({ root, id: 'shop', edition: true, validateFn: ok, gitFn: clean, google, log: quiet });
  assert.equal(g.files.size, before, 'no new folders, Sheet or guide');
  assert.equal(again.sheetId, e.sheetId);
  assert.match(g.scripts.get(e.scriptId).files[0].source, /v2/);
  assert.doesNotMatch(g.scripts.get(free.scriptId).files[0].source, /v2/, 'the free template keeps its code');
});

test('share --edition opens its Sheet and guide, never a folder; status and links keep the paid links out of the public list', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  const free = await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  await assert.rejects(share({ root, id: 'shop', edition: true, google, log: quiet }), /no Business Edition yet/);
  const e = await push({ root, id: 'shop', edition: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const shared = await share({ root, id: 'shop', edition: true, google, log: quiet, wait: 0 });
  assert.equal(shared.openToAnyone, true);
  const anyone = [{ type: 'anyone', role: 'reader', allowFileDiscovery: false }];
  assert.deepEqual(g.files.get(e.sheetId).permissions, anyone);
  assert.deepEqual(g.files.get(e.guideId).permissions, anyone);
  assert.deepEqual(g.files.get(e.folderId).permissions, [], 'the edition folder stays private');
  assert.deepEqual(byName(g, 'AKcelerateHQ Business Edition')[0].permissions, []);
  assert.deepEqual(g.files.get(free.sheetId).permissions, [], 'the free template is not shared by it');

  const lines = [];
  await status({ root, fetchFn: g.fetchFn, log: (l) => lines.push(l) });
  assert.match(lines.join('\n'), /Business Editions[\s\S]*✓ shop \(business, v0\.2\.0\): open to buyers/);

  assert.ok(!linkRows(root).some((r) => r.copyLink === copyUrl(e.sheetId)), 'the public list never holds a paid link');
  const rows = editionRows(root);
  assert.equal(rows[0].copyLink, copyUrl(e.sheetId));
  assert.match(renderEditionLinks(rows, '2026-11-20').md, /PRIVATE[\s\S]*\| AKcelerateHQ Shop \| v0\.2\.0 \| 2026-11-20 \| yes \|/);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tpl-links-'));
  await main(['links', '--out', out], { root });
  assert.ok(!fs.readFileSync(path.join(out, 'TEMPLATE-LINKS.md'), 'utf8').includes(e.sheetId));
  assert.ok(!fs.readFileSync(path.join(out, 'template-links.csv'), 'utf8').includes(e.sheetId));
  assert.ok(fs.readFileSync(path.join(out, 'BUSINESS-EDITION-LINKS (PRIVATE).md'), 'utf8').includes(copyUrl(e.sheetId)));

  await share({ root, id: 'shop', edition: true, off: true, google, log: quiet, wait: 0 });
  assert.deepEqual(g.files.get(e.sheetId).permissions, []);
  assert.deepEqual(g.files.get(e.guideId).permissions, []);
});

test('a Business Edition folder moved into the public template folder stops push --edition and root --share', async () => {
  const root = repo();
  const g = fakeGoogle();
  const google = await connect({ login, fetchFn: g.fetchFn });
  await push({ root, id: 'shop', preview: true, validateFn: ok, gitFn: clean, google, log: quiet });
  await push({ root, id: 'shop', edition: true, validateFn: ok, gitFn: clean, google, log: quiet });
  const [tplRoot] = byName(g, 'AKcelerateHQ Templates');
  const [edRoot] = byName(g, 'AKcelerateHQ Business Edition');
  const [niche] = byName(g, '01 Shops');
  edRoot.parents = [niche.id]; // two levels down in the public tree
  await assert.rejects(push({ root, id: 'shop', edition: true, validateFn: ok, gitFn: clean, google, log: quiet }), /inside the public template folder/);
  fs.rmSync(path.join(root, PATHS.registry)); // found by its marker too
  await assert.rejects(rootFolder({ root, open: true, google, log: quiet, wait: 0, tries: 1 }), /inside the public template folder/);
  assert.deepEqual(tplRoot.permissions, [], 'the public root was not opened');
  edRoot.parents = ['root'];
  const opened = await rootFolder({ root, open: true, google, log: quiet, wait: 0, tries: 1 });
  assert.equal(opened.shared, true);
});

test('the real catalog matches the manifest: every app template is a manifest app, every niche resolves', () => {
  const catalog = loadCatalog(REPO_ROOT);
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, PATHS.manifest), 'utf8'));
  const folders = Object.values(catalog.niches).map((n) => n.folder);
  assert.equal(new Set(folders).size, folders.length, 'niche folder names are unique');
  for (const id of Object.keys(catalog.templates)) {
    const info = templateInfo({ id, catalog, manifest });
    assert.ok(info.summary && info.features.length, `${id} has a summary and features for its guide`);
    assert.ok(info.keyword, `${id} has a DM keyword`);
    if (info.source === 'app') {
      assert.ok(manifest.apps[id].template.enabled, `${id}: template enabled in apps.json`);
    }
  }
  for (const [id, b] of Object.entries(catalog.backlog || {})) {
    if (id.startsWith('$')) continue;
    assert.ok(catalog.niches[b.niche], `backlog ${id}: niche ${b.niche}`);
    assert.ok(!catalog.templates[id], `backlog ${id} is already a template; remove it from the backlog`);
  }
});
