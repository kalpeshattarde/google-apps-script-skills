#!/usr/bin/env node
// Publishes an app as a copyable TEMPLATE on the template account (templates@example.com): a Google Sheet with the
// app's code bound to it (code only: no setup is run, no data is written), in its own Drive folder, so that each app's
// folder and "Make a copy" link can be shared on their own. Guide: docs/templates/README.md.
//
//   node deployment/scripts/publish-template.mjs plan  <id> [--preview] [--allow-dirty]   checks only; changes nothing
//   node deployment/scripts/publish-template.mjs push  <id> [--preview] [--allow-dirty]   create or update (stays private)
//   node deployment/scripts/publish-template.mjs share <id> [--off] [--sheet-only]        anyone with the link: view + copy
//   node deployment/scripts/publish-template.mjs adopt <id> --sheet <spreadsheetId>       move a template made by another
//                                                                                        tool into the folder tree
//   node deployment/scripts/publish-template.mjs root [--share | --off]                   the template root folder ("04 Template"):
//                                                                                        rename to the catalog name; open it to anyone with the link
//   node deployment/scripts/publish-template.mjs status                                   signed-out check of every link
//   node deployment/scripts/publish-template.mjs links [--out <folder outside the repo>]  copy/folder/guide links (md + csv)
//
// Business Edition (the paid copy sold on Gumroad; docs/gumroad/GUMROAD_PLAN.md section 8): a second, private copy of an
// app, made only from the version that passed the check on a real copy (deployment/gumroad/products.json "checked").
//   node deployment/scripts/publish-template.mjs plan  <id> --edition    checks only
//   node deployment/scripts/publish-template.mjs push  <id> --edition    create or update its Sheet, script and guide
//   node deployment/scripts/publish-template.mjs share <id> --edition [--off]   the Sheet and its guide only, never a folder
// It lives in its own root folder (catalog.edition.driveRoot), never inside the public template root: push --edition
// and root --share refuse if it is. `links --out` writes its copy links to a separate private file: deliver them
// through Gumroad only, never post them. The free template of the same app is not touched.
//
// Folder tree on the template account's Drive:  <catalog.driveRoot, "04 Template"> / <niche folder> / <app title> /
//   <app title>                  the template Sheet ("Start here" tab + the app's script)
//   <app title> — setup guide    a Google Doc with the copy link and the first steps
// An app listed in more than one niche gets a shortcut to its folder in the other niche folders.
//
// What it refuses: apps not in deployment/templates/catalog.json; apps whose manifest template entry is disabled or has
// blockers (unless --preview, the owner's 2026-11-12 decision); a repository that fails `validate templates secrets`;
// uncommitted changes in the app (unless --allow-dirty); a clasp login that is not the template account; any Drive file
// this tool did not create (its folders carry a private appProperties marker, and the drive.file scope reaches nothing else).
//
// IDs: deployment/templates/deployments/registry.json (git-ignored). Links are printed, and written by `links --out` to a
// folder outside the repository (the repository is public; docs/RULES.md keeps IDs out of code and docs).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fail, isInside, parseArgs, pushableFiles, readJson, runCli, writeJson, writeText } from '../tooling/lib/common.mjs';
import { run as runValidator } from '../../tools/validate/cli.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TEMPLATE_ACCOUNT = 'templates@example.com';
export const PATHS = {
  catalog: 'deployment/templates/catalog.json',
  registry: 'deployment/templates/deployments/registry.json',
  manifest: 'deployment/manifests/apps.json',
  products: 'deployment/gumroad/products.json',
};
const MIME = {
  folder: 'application/vnd.google-apps.folder',
  sheet: 'application/vnd.google-apps.spreadsheet',
  doc: 'application/vnd.google-apps.document',
  shortcut: 'application/vnd.google-apps.shortcut',
};
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const SCRIPT = 'https://script.googleapis.com/v1/projects';
/** Private to this OAuth client: marks the folders and files this tool made, so it never writes into anything else. */
const MARK = 'akhqTemplates';

export const copyUrl = (id) => `https://docs.google.com/spreadsheets/d/${id}/copy`;
export const sheetUrl = (id) => `https://docs.google.com/spreadsheets/d/${id}/edit`;
export const folderUrl = (id) => `https://drive.google.com/drive/folders/${id}`;
export const docUrl = (id) => `https://docs.google.com/document/d/${id}/edit`;

// ------------------------------------------------------------------ catalog, registry, checks (no network)

export function loadCatalog(root = REPO_ROOT) {
  return readJson(path.join(root, PATHS.catalog), 'deployment/templates/catalog.json');
}

export function loadRegistry(root = REPO_ROOT) {
  const file = path.join(root, PATHS.registry);
  const reg = fs.existsSync(file) ? readJson(file, 'the template registry') : {};
  return { account: TEMPLATE_ACCOUNT, folders: { root: null, niches: {} }, templates: {}, editions: {}, ...reg };
}

export function saveRegistry(root, reg) {
  const sorted = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
  const out = {
    $comment: 'Written by deployment/scripts/publish-template.mjs. Git-ignored: Drive and Apps Script IDs of the published templates and Business Editions.',
    account: reg.account,
    folders: reg.folders,
    templates: sorted(reg.templates),
    editions: sorted(reg.editions),
  };
  writeJson(path.join(root, PATHS.registry), out);
}

/**
 * The spreadsheet menu a kit app adds (shared WebApp.gs onOpen): APP.NAME, plus " — " + APP.MENU_LABEL when set.
 * Read from the app's own Config section so the guide names the menu exactly as the copier sees it.
 */
export function kitMenuName(code, fallback) {
  const config = String(code || '').split(/\/\/ MODULE: (?!Config\.gs)/)[0];
  const name = /^\s*NAME:\s*'([^']+)'/m.exec(config);
  const label = /^\s*MENU_LABEL:\s*'([^']*)'/m.exec(config);
  const base = name ? name[1] : fallback;
  return label && label[1] ? base + ' — ' + label[1] : base;
}

function appCode(root, app) {
  const file = app && path.join(root, app.path, app.srcDir || 'src', 'Code.gs');
  return file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

/** Everything the guide, the "Start here" tab and the folder names need to know about one template. */
export function templateInfo({ id, catalog, manifest, code = '' }) {
  const t = catalog.templates && catalog.templates[id];
  if (!t) fail(`"${id}" is not in ${PATHS.catalog}. Templates: ${Object.keys(catalog.templates || {}).join(', ')}`);
  const niche = catalog.niches[t.niche];
  if (!niche) fail(`${id}: niche "${t.niche}" is not in the catalog's niches`);
  for (const n of t.alsoIn || []) if (!catalog.niches[n] || n === t.niche) fail(`${id}: alsoIn "${n}" is not another niche in the catalog`);
  const app = t.source === 'app' ? manifest.apps && manifest.apps[id] : null;
  if (t.source === 'app' && !app) fail(`${id}: source is "app" but ${PATHS.manifest} has no such app`);
  if (!['app', 'external'].includes(t.source)) fail(`${id}: source must be "app" or "external"`);
  const title = t.title || (app && app.name) || id;
  const kit = catalog.kitMenu || {};
  return {
    id,
    title,
    source: t.source,
    niche: t.niche,
    nicheFolder: niche.folder,
    alsoIn: t.alsoIn || [],
    keyword: t.keyword || '',
    summary: t.summary || '',
    features: t.features || [],
    menu: t.menu || kitMenuName(code, title),
    steps: t.steps || [kit.setup, kit.open].filter(Boolean),
    sample: t.steps ? null : kit.sample || null,
    triggers: t.steps ? null : kit.triggers || null,
    webAppRequired: !!t.webAppRequired,
    version: app ? app.version : null,
    app,
    support: catalog.support || {},
    edition: catalog.edition || {},
  };
}

function gitState(root, rel) {
  const sha = spawnSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim() || 'nogit';
  const dirty = spawnSync('git', ['status', '--porcelain', '--', rel], { cwd: root, encoding: 'utf8' }).stdout.trim() !== '';
  return { sha, dirty };
}

/**
 * Checks before anything is created or pushed. Returns what push would send. Throws (fail) on the first problem.
 * validateFn: runs the repository's template and secret checks; gitFn: { sha, dirty } for the app folder.
 */
export function planPush({ root = REPO_ROOT, id, preview = false, allowDirty = false, validateFn, gitFn } = {}) {
  const catalog = loadCatalog(root);
  const manifest = readJson(path.join(root, PATHS.manifest), 'apps.json');
  const info = templateInfo({ id, catalog, manifest, code: appCode(root, manifest.apps && manifest.apps[id]) });
  if (info.source !== 'app') fail(`${id} is built in another repository; move its template into the folders with: adopt ${id} --sheet <spreadsheetId>`);
  const app = info.app;
  if (!app.enabled) fail(`${id} is disabled in apps.json`);
  if (app.deployTool) fail(`${id} pushes with its own tool (node ${app.deployTool} template); move its template into the folders with: adopt ${id} --sheet <spreadsheetId>`);
  if (!app.template || !app.template.enabled || !app.template.sheetCopy) fail(`${id}: apps.json template.enabled and template.sheetCopy must be true`);
  const env = app.environments && app.environments.template;
  if (!env || !env.enabled) fail(`${id}: environments.template is not enabled in apps.json`);
  const blockers = app.template.blockers || [];
  if (blockers.length && !preview) {
    fail(`${id} has template blockers:\n  - ${blockers.join('\n  - ')}\nPublish it as a preview with --preview (owner decision 2026-11-12, docs/templates/README.md), or clear the blockers first.`);
  }
  const src = path.join(root, app.path, app.srcDir || 'src');
  const files = pushableFiles(src);
  if (!files.includes('appsscript.json') || !files.some((f) => /\.(gs|js)$/.test(f))) fail(`${id}: ${app.path}/${app.srcDir} has no appsscript.json or no .gs file`);
  const lines = [];
  const code = (validateFn || ((args) => runValidator([...args, '--root', root], (l) => lines.push(l))))(['templates', 'secrets']);
  if (code !== 0) fail(`the repository's template/secret checks fail; fix them first:\n${lines.filter((l) => /error/i.test(l)).join('\n')}`);
  const git = (gitFn || gitState)(root, app.path);
  if (git.dirty && !allowDirty) fail(`${app.path} has uncommitted changes. Commit them first, or pass --allow-dirty (the registry then records the commit as ${git.sha}+dirty).`);
  return {
    id,
    info,
    src,
    files,
    channel: blockers.length ? 'preview' : 'release',
    blockers,
    commit: git.sha + (git.dirty ? '+dirty' : ''),
  };
}

/**
 * Checks before a Business Edition push. The gate is the real-copy check, not the free template's blockers: only the
 * version recorded in products.json "checked" goes to buyers, from committed code, for an active app on sale.
 */
export function planEdition({ root = REPO_ROOT, id, allowDirty = false, validateFn, gitFn } = {}) {
  if (allowDirty) fail('--allow-dirty is not for the Business Edition: buyers get committed code only. Commit first.');
  const catalog = loadCatalog(root);
  const ed = catalog.edition || {};
  if (!ed.driveRoot) fail(`${PATHS.catalog} has no edition.driveRoot: the private root folder of the Business Editions`);
  if (ed.driveRoot === catalog.driveRoot) fail('edition.driveRoot must not be the public template root folder');
  const plan = planPush({ root, id, preview: true, validateFn, gitFn });
  const { info } = plan;
  if (info.app.status && info.app.status !== 'active') fail(`${id} is ${info.app.status} in apps.json: only active apps are for sale`);
  const file = path.join(root, PATHS.products);
  const products = fs.existsSync(file) ? readJson(file, PATHS.products).products || {} : {};
  const p = products[id];
  if (!p) fail(`${id} is not for sale: it has no entry in ${PATHS.products}`);
  const c = p.checked;
  if (!c || !c.version) {
    fail(`${id} has not passed the check on a real copy (${PATHS.products} "checked" is empty). Do the 5-minute check first ` +
      '(docs/gumroad/GUMROAD_PLAN.md section 3), then record { "date", "version" }.');
  }
  if (c.version !== info.version) {
    fail(`${id} v${info.version} has not passed the check on a real copy: "checked" covers v${c.version}. ` +
      `Check v${info.version} on a real copy first; buyers keep v${c.version} meanwhile.`);
  }
  return { ...plan, channel: 'business', blockers: [], checked: { date: c.date, version: c.version } };
}

// ------------------------------------------------------------------ text the copier reads

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const csvCell = (s) => '"' + String(s).replace(/"/g, '""') + '"';

/** First steps, shared by the "Start here" tab and the guide. */
export function firstSteps(info) {
  const m = info.menu;
  const steps = [
    `Reload this page. A menu named "${m}" appears at the top, next to Help (it can take a few seconds).`,
    `${m} → ${info.steps[0]}. Google asks for permission: pick your account, then Advanced → Go to … (unsafe). That warning is normal for your own copy of a script.`,
  ];
  for (const s of info.steps.slice(1)) steps.push(`${m} → ${s}.`);
  if (info.webAppRequired) {
    steps.push('Extensions → Apps Script → Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone with a Google account (or Only myself). Open the web app link once.');
  }
  return steps;
}

export function startHereCsv(info, { channel = 'release' } = {}) {
  const business = channel === 'business';
  const rows = [
    business ? `${info.title} (Business Edition v${info.version})` : info.title,
    'This is your own copy. Nothing in it is shared with AKcelerateHQ or anyone else.',
    '',
    'Get started (about 2 minutes)',
    ...firstSteps(info).map((s, i) => `${i + 1}. ${s}`),
  ];
  if (info.sample) rows.push('', `Try it with sample data first: ${info.menu} → ${info.sample}. Delete the sample rows before you add real ones.`);
  if (info.triggers) rows.push(`Daily reminder e-mails: ${info.menu} → ${info.triggers}.`);
  if (business) {
    rows.push('', ...[info.edition.licence, info.edition.support, info.edition.updates].filter(Boolean));
    rows.push(`Setup questions: ${info.support.email || ''}. Changes for your business: our setup service, ${info.support.site || ''}`);
  } else {
    rows.push('', `Help, custom features and set-up for your team: ${info.support.site || ''} · ${info.support.email || ''}`);
  }
  return rows.map(csvCell).join('\r\n') + '\r\n';
}

export function guideHtml(info, { copyLink = '(the copy link appears here once the template is shared)', channel = 'release', checked = null } = {}) {
  const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
  const business = channel === 'business';
  const lead = channel === 'preview'
    ? '<p><b>Preview.</b> This is a first public version. If anything does not work in your copy, write to us and we fix it.</p>'
    : business
      ? `<p><b>Business Edition v${esc(info.version)}.</b>${checked && checked.date ? ` This version was checked on a real Google account on ${esc(checked.date)} before it went on sale.` : ''}</p>`
      : '';
  const yours = business
    ? `<h2>Your licence, support and updates</h2><ul>${li([info.edition.licence, info.edition.support, info.edition.updates].filter(Boolean))}</ul>
<p>Setup questions: ${esc(info.support.email || '')}. Changes for your business, your branding and set-up for your team are our setup service: <a href="${esc(info.support.site || '')}">${esc(info.support.site || '')}</a></p>`
    : `<h2>Need more?</h2>
<p>Custom features, your branding, WhatsApp or payment integrations, and set-up for your team: <a href="${esc(info.support.site || '')}">${esc(info.support.site || '')}</a> · ${esc(info.support.email || '')}</p>`;
  return `<html><head><meta charset="utf-8"></head><body>
<h1>${esc(info.title)}${business ? ' (Business Edition)' : ''}</h1>
<p>${esc(info.summary)}</p>
${lead}
<h2>What it does</h2><ul>${li(info.features)}</ul>
<h2>${business ? 'Get your own copy' : 'Get your own copy (free)'}</h2>
<p><b>Copy link:</b> <a href="${esc(copyLink)}">${esc(copyLink)}</a></p>
<ol><li>Open the copy link while signed in to the Google account that should own the app, and click <b>Make a copy</b>.</li>${li(firstSteps(info))}</ol>
${info.sample ? `<p>Try it with sample data first: <b>${esc(info.menu)} → ${esc(info.sample)}</b>. Delete the sample rows before you add real ones.</p>` : ''}
${info.triggers ? `<p>Daily reminder e-mails: <b>${esc(info.menu)} → ${esc(info.triggers)}</b>.</p>` : ''}
<h2>Your data stays yours</h2>
<p>Your copy has its own Sheet, script and settings in your Google Drive. Nothing is shared with the original or with AKcelerateHQ. Copies made earlier keep their code; a new copy gets the latest version.</p>
${yours}
</body></html>`;
}

// ------------------------------------------------------------------ Google (Drive v3 + Apps Script API, clasp's login)

/** clasp's saved login (~/.clasprc.json). Its secrets are never printed. */
export function claspLogin(file = process.env.clasp_config_auth || path.join(os.homedir(), '.clasprc.json'), user = 'default') {
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, '.clasprc.json');
  const login = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).tokens || {})[user] : null;
  if (!login || !login.refresh_token) fail(`clasp is not logged in as ${TEMPLATE_ACCOUNT}: run npx -y @google/clasp@3.4.1 login`);
  return login;
}

export async function connect({ login, fetchFn = fetch, account = TEMPLATE_ACCOUNT } = {}) {
  login = login || claspLogin();
  let token = login.access_token;
  if (!token || !(login.expiry_date > Date.now() + 120000)) {
    const res = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: login.client_id, client_secret: login.client_secret, refresh_token: login.refresh_token, grant_type: 'refresh_token' }).toString(),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.access_token) fail(`clasp's login could not be refreshed (${j.error_description || j.error || res.status}): run npx -y @google/clasp@3.4.1 login`);
    token = j.access_token;
  }
  const who = await (await fetchFn('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token))).json().catch(() => ({}));
  if (who.email !== account) fail(`clasp is logged in as ${who.email || 'an unknown account'}, not the template account ${account}`);
  const call = async (method, url, { json, body, headers } = {}) => {
    const res = await fetchFn(url, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(json ? { 'Content-Type': 'application/json' } : {}), ...(headers || {}) },
      body: json ? JSON.stringify(json) : body,
    });
    if (res.status === 204) return {};
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error(`${method} ${url.replace(/\?.*$/, '')}: ${(j.error && j.error.message) || res.status}`);
      e.status = res.status;
      throw e;
    }
    return j;
  };
  return { call, fetchFn, account: who.email };
}

const q = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function getFile(g, id, fields = 'id,name,mimeType,trashed,parents') {
  if (!id) return null;
  try {
    return await g.call('GET', `${DRIVE}/${id}?fields=${fields}&supportsAllDrives=true`);
  } catch (e) {
    if (e.status === 404 || e.status === 403) return null;
    throw e;
  }
}

/** A child this tool made (by marker), else null. parentId null = anywhere in Drive (the root folder may have been moved). */
async function findMine(g, parentId, mark, mimeType) {
  const where = parentId ? `'${q(parentId)}' in parents and ` : '';
  const query = `${where}trashed = false and mimeType = '${mimeType}' and appProperties has { key='${MARK}' and value='${q(mark)}' }`;
  const j = await g.call('GET', `${DRIVE}?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive&pageSize=10`);
  return (j.files || [])[0] || null;
}

/** The folder this tool made for `mark` under parentId (renamed if its name changed), created if missing. */
async function ensureFolder(g, parentId, name, mark, knownId, log) {
  const known = await getFile(g, knownId);
  // A root folder is found wherever it now lives (the Drive organiser moves it into "AKcelerateHQ Workspace").
  const anywhere = mark === 'root' || mark === 'edition-root';
  let f = known && !known.trashed && known.mimeType === MIME.folder ? known : await findMine(g, anywhere ? null : parentId, mark, MIME.folder);
  if (!f) {
    f = await g.call('POST', `${DRIVE}?fields=id,name`, { json: { name, mimeType: MIME.folder, parents: [parentId], appProperties: { [MARK]: mark } } });
    log(`  + folder "${name}"`);
  } else if (f.name !== name) {
    await g.call('PATCH', `${DRIVE}/${f.id}?fields=id`, { json: { name } });
    log(`  ~ folder renamed to "${name}"`);
  }
  return f.id;
}

async function upload(g, { id, metadata, mime, content, addParents }) {
  const boundary = 'akhq' + Math.random().toString(36).slice(2);
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: ${mime}; charset=UTF-8\r\n\r\n${content}\r\n--${boundary}--\r\n`;
  const params = `uploadType=multipart&fields=id${addParents ? '&addParents=' + addParents : ''}`;
  return g.call(id ? 'PATCH' : 'POST', id ? `${UPLOAD}/${id}?${params}` : `${UPLOAD}?${params}`, {
    body,
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
  });
}

/** Root, niche and app folders (and shortcuts for alsoIn), reusing what the registry and the markers know. */
async function ensureTree(g, catalog, reg, info, log) {
  reg.folders.root = await ensureFolder(g, 'root', catalog.driveRoot, 'root', reg.folders.root, log);
  const nicheId = async (n) => {
    reg.folders.niches[n] = await ensureFolder(g, reg.folders.root, catalog.niches[n].folder, 'niche:' + n, reg.folders.niches[n], log);
    return reg.folders.niches[n];
  };
  const entry = (reg.templates[info.id] = reg.templates[info.id] || {});
  const parent = await nicheId(info.niche);
  entry.folderId = await ensureFolder(g, parent, info.title, 'app:' + info.id, entry.folderId, log);
  // Moving an app to another niche: a folder the registry knows keeps its id; put it under the right niche.
  const folder = await getFile(g, entry.folderId);
  if (folder && folder.parents && !folder.parents.includes(parent)) {
    await g.call('PATCH', `${DRIVE}/${entry.folderId}?addParents=${parent}&removeParents=${folder.parents.join(',')}&fields=id`, { json: {} });
    log(`  ~ moved "${info.title}" to ${catalog.niches[info.niche].folder}`);
  }
  entry.shortcuts = entry.shortcuts || {};
  for (const n of info.alsoIn) {
    const pid = await nicheId(n);
    const known = await getFile(g, entry.shortcuts[n]);
    if (known && !known.trashed) continue;
    const hit = await findMine(g, pid, 'shortcut:' + info.id, MIME.shortcut);
    entry.shortcuts[n] = hit ? hit.id : (await g.call('POST', `${DRIVE}?fields=id`, {
      json: { name: info.title, mimeType: MIME.shortcut, parents: [pid], shortcutDetails: { targetId: entry.folderId }, appProperties: { [MARK]: 'shortcut:' + info.id } },
    })).id;
    if (!hit) log(`  + shortcut in ${catalog.niches[n].folder}`);
  }
  return entry;
}

/** True when folderId is ancestorId or lies under it (walks up the parents this login can see). */
async function inDriveFolder(g, folderId, ancestorId) {
  if (!folderId || !ancestorId) return false;
  const seen = new Set();
  let ids = [folderId];
  for (let depth = 0; ids.length && depth < 12; depth++) {
    const next = [];
    for (const id of ids) {
      if (id === ancestorId) return true;
      if (seen.has(id) || id === 'root') continue;
      seen.add(id);
      const f = await getFile(g, id);
      if (f && f.parents) next.push(...f.parents);
    }
    ids = next;
  }
  return false;
}

/** The public template root, from the registry or by its marker; null when there is none yet. */
async function publicRootId(g, reg) {
  if (reg.folders.root) return reg.folders.root;
  const hit = await findMine(g, null, 'root', MIME.folder);
  return hit ? hit.id : null;
}

const EDITION_INSIDE_PUBLIC = (name, pub) => `the Business Edition folder "${name}" is inside the public template folder "${pub}": ` +
  'anyone with that folder\'s link could copy the paid editions. Move it out (for example to "AKcelerateHQ Workspace") first.';

/** The private Business Edition root and the app's folder in it. Refuses a root that sits inside the public one. */
async function ensureEditionTree(g, catalog, reg, info, log) {
  reg.folders.editionRoot = await ensureFolder(g, 'root', catalog.edition.driveRoot, 'edition-root', reg.folders.editionRoot, log);
  if (await inDriveFolder(g, reg.folders.editionRoot, await publicRootId(g, reg))) fail(EDITION_INSIDE_PUBLIC(catalog.edition.driveRoot, catalog.driveRoot));
  const entry = (reg.editions[info.id] = reg.editions[info.id] || {});
  entry.folderId = await ensureFolder(g, reg.folders.editionRoot, info.title, 'edition:' + info.id, entry.folderId, log);
  return entry;
}

async function writeGuide(g, info, entry, channel, log, { checked = null } = {}) {
  const business = channel === 'business';
  const html = guideHtml(info, { copyLink: entry.sheetId ? copyUrl(entry.sheetId) : undefined, channel, checked });
  const name = business ? `${info.title} (Business Edition) setup guide` : `${info.title} — setup guide`;
  const known = await getFile(g, entry.guideId);
  if (known && !known.trashed) {
    await upload(g, { id: entry.guideId, metadata: { name }, mime: 'text/html', content: html });
    log('  ~ setup guide updated');
  } else {
    const mark = (business ? 'edition-guide:' : 'guide:') + info.id;
    entry.guideId = (await upload(g, { metadata: { name, mimeType: MIME.doc, parents: [entry.folderId], appProperties: { [MARK]: mark } }, mime: 'text/html', content: html })).id;
    entry.guideShared = false;
    log('  + setup guide (Google Doc)');
  }
}

export function scriptFiles(src, files) {
  return files.map((rel) => {
    const source = fs.readFileSync(path.join(src, rel), 'utf8');
    if (rel === 'appsscript.json') return { name: 'appsscript', type: 'JSON', source };
    const name = rel.replace(/\.(gs|js|html)$/, '');
    return { name, type: /\.html$/.test(rel) ? 'HTML' : 'SERVER_JS', source };
  });
}

// ------------------------------------------------------------------ commands

export async function push({ root = REPO_ROOT, id, preview, edition = false, allowDirty, validateFn, gitFn, google, log = console.log, now = () => new Date() } = {}) {
  const plan = edition ? planEdition({ root, id, allowDirty, validateFn, gitFn }) : planPush({ root, id, preview, allowDirty, validateFn, gitFn });
  const { info } = plan;
  const g = google || (await connect());
  const catalog = loadCatalog(root);
  const reg = loadRegistry(root);
  const where = edition ? `${catalog.edition.driveRoot} / ${info.title}` : `${catalog.driveRoot} / ${info.nicheFolder} / ${info.title}`;
  log(`${info.title} → ${where}  (${plan.channel}, v${info.version}, ${plan.commit})`);
  const entry = edition ? await ensureEditionTree(g, catalog, reg, info, log) : await ensureTree(g, catalog, reg, info, log);
  saveRegistry(root, reg); // folders exist now: keep their ids even if a later step fails

  const sheetName = edition ? `${info.title} (Business Edition)` : info.title;
  const csv = startHereCsv(info, { channel: plan.channel });
  const sheet = await getFile(g, entry.sheetId);
  if (!sheet || sheet.trashed) {
    if (entry.sheetId) log(`  ! the registered ${edition ? 'Business Edition' : 'template'} Sheet is gone or in the bin: making a new one (its old copy link stops working)`);
    entry.sheetId = (await upload(g, {
      metadata: { name: sheetName, mimeType: MIME.sheet, parents: [entry.folderId], appProperties: { [MARK]: (edition ? 'edition-sheet:' : 'sheet:') + info.id } },
      mime: 'text/csv',
      content: csv,
    })).id;
    entry.scriptId = null;
    entry.sheetShared = false;
    log(`  + ${edition ? 'Business Edition' : 'template'} Sheet with a "Start here" tab`);
    saveRegistry(root, reg);
  } else if (sheet.mimeType !== MIME.sheet) {
    fail(`registry sheetId for ${id} is not a Google Sheet ("${sheet.name}")`);
  } else {
    // A template holds only the "Start here" tab, so re-importing it replaces nothing else. The bound script
    // belongs to the file id and stays (checked on Google 2026-11-12, docs/templates/README.md).
    await upload(g, { id: entry.sheetId, metadata: { name: sheetName }, mime: 'text/csv', content: csv });
    log('  ~ "Start here" tab refreshed');
  }
  if (!entry.scriptId) {
    entry.scriptId = (await g.call('POST', SCRIPT, { json: { title: sheetName, parentId: entry.sheetId } })).scriptId;
    log('  + Apps Script project bound to the Sheet');
    saveRegistry(root, reg);
  }
  await g.call('PUT', `${SCRIPT}/${entry.scriptId}/content`, { json: { files: scriptFiles(plan.src, plan.files) } });
  log(`  ↑ pushed ${plan.files.join(', ')}`);
  Object.assign(entry, {
    title: info.title,
    ...(edition ? { checked: plan.checked } : { niche: info.niche }),
    source: 'app',
    channel: plan.channel,
    version: info.version,
    commit: plan.commit,
    pushedAt: now().toISOString(),
  });
  await writeGuide(g, info, entry, plan.channel, log, { checked: plan.checked });
  saveRegistry(root, reg);
  const flag = edition ? ' --edition' : '';
  log(`${edition ? 'Business Edition' : 'Template'} ready${entry.sheetShared ? '' : ' (private until shared)'}: ${sheetUrl(entry.sheetId)}`);
  if (!entry.sheetShared) log(`Next: node deployment/scripts/publish-template.mjs share ${id}${flag}`);
  if (edition) log('Its copy link is the paid product: deliver it through Gumroad only, never post it. The free template was not touched.');
  log(`Never run setup or add data in the ${edition ? 'Business Edition' : 'template'} itself: it must stay code only. Copies made earlier keep their old code.`);
  return entry;
}

/** Moves a template Sheet made by another tool (clasp-created, so drive.file reaches it) into the tree; adds the guide. */
export async function adopt({ root = REPO_ROOT, id, sheet, google, log = console.log, now = () => new Date() } = {}) {
  if (!sheet) fail('adopt needs --sheet <spreadsheetId>');
  const catalog = loadCatalog(root);
  const manifest = readJson(path.join(root, PATHS.manifest), 'apps.json');
  const info = templateInfo({ id, catalog, manifest, code: appCode(root, manifest.apps && manifest.apps[id]) });
  const g = google || (await connect());
  const file = await getFile(g, sheet);
  if (!file) fail(`Drive cannot open ${sheet} with clasp's login. Only Sheets that clasp (this OAuth client) created can be adopted.`);
  if (file.mimeType !== MIME.sheet || file.trashed) fail(`${sheet} ("${file.name}") is not an untrashed Google Sheet`);
  const reg = loadRegistry(root);
  const entry = await ensureTree(g, catalog, reg, info, log);
  if (!(file.parents || []).includes(entry.folderId)) {
    await g.call('PATCH', `${DRIVE}/${sheet}?addParents=${entry.folderId}${file.parents && file.parents.length ? '&removeParents=' + file.parents.join(',') : ''}&fields=id`, { json: {} });
    log(`  ~ moved "${file.name}" into ${info.nicheFolder} / ${info.title} (its links do not change)`);
  }
  Object.assign(entry, { sheetId: sheet, title: info.title, niche: info.niche, source: info.source, channel: entry.channel || 'release', adoptedAt: now().toISOString() });
  entry.openToAnyone = await isOpenToAnyone(sheetUrl(sheet), g.fetchFn); // a template made elsewhere may be shared already
  if (entry.openToAnyone) entry.sheetShared = true;
  await writeGuide(g, info, entry, entry.channel, log);
  saveRegistry(root, reg);
  return entry;
}

/** Signed out, can anyone open it? true / false / null (could not tell). */
export async function isOpenToAnyone(url, fetchFn = fetch) {
  try {
    const res = await fetchFn(url, { redirect: 'manual' });
    if (res.status === 200) return /<title>[^<]*(Google Sheets|Google Drive|Google Docs)[^<]*<\/title>/.test(await res.text()) ? true : null;
    const to = (res.headers && res.headers.get && res.headers.get('location')) || '';
    if (res.status >= 300 && res.status < 400 && /accounts\.google\.com|ServiceLogin/.test(to)) return false;
    if ([401, 403, 404].includes(res.status)) return false;
  } catch {
    /* offline */
  }
  return null;
}

export async function share({ root = REPO_ROOT, id, off = false, sheetOnly = false, edition = false, google, log = console.log, wait = 4000, tries = 8 } = {}) {
  const reg = loadRegistry(root);
  const entry = (edition ? reg.editions : reg.templates)[id];
  if (!entry || !entry.sheetId) fail(edition ? `${id} has no Business Edition yet: push ${id} --edition first` : `${id} has no template yet: push ${id} (or adopt ${id} --sheet <id>) first`);
  const g = google || (await connect());
  const targets = [['sheet', entry.sheetId, 'sheetShared']];
  // A Business Edition opens its Sheet and its guide (the buyer's two links), never a folder.
  if (edition && entry.guideId) targets.push(['guide', entry.guideId, 'guideShared']);
  else if (!edition && entry.folderId && (!sheetOnly || off)) targets.push(['folder', entry.folderId, 'folderShared']); // --off: both private
  for (const [what, fileId, flag] of targets) {
    const file = await getFile(g, fileId);
    if (!file || file.trashed) fail(`the ${what} of ${id} is gone or in the bin; push again`);
    if (off) {
      try {
        await g.call('DELETE', `${DRIVE}/${fileId}/permissions/anyoneWithLink?supportsAllDrives=true`);
      } catch (e) {
        if (e.status !== 404) throw e;
      }
      entry[flag] = false;
    } else {
      await g.call('POST', `${DRIVE}/${fileId}/permissions?supportsAllDrives=true&fields=id`, { json: { type: 'anyone', role: 'reader', allowFileDiscovery: false } });
      entry[flag] = true;
    }
    log(off ? `✓ ${what} of ${entry.title || id} is private again` : `✓ ${what} of ${entry.title || id}: anyone with the link can view${what === 'sheet' ? ' and make a copy' : ''} (not searchable)`);
  }
  saveRegistry(root, reg);
  let open = null;
  for (let i = 0; i < tries; i++) {
    open = await isOpenToAnyone(sheetUrl(entry.sheetId), g.fetchFn);
    if (open === !off) break;
    if (wait) await new Promise((ok) => setTimeout(ok, wait)); // Google takes a moment
  }
  entry.openToAnyone = open;
  entry.checkedAt = new Date().toISOString();
  saveRegistry(root, reg);
  if (!off) log(open ? `Copy link (checked signed out): ${copyUrl(entry.sheetId)}` : `Shared, but the signed-out check said ${open === false ? 'no' : 'nothing'} yet; run status in a minute. Copy link: ${copyUrl(entry.sheetId)}`);
  if (!off && edition) log('Paid copy link: put it in the Gumroad product\'s content only; never post it or put it in this repository.');
  return entry;
}

/**
 * The template root folder (catalog.driveRoot, "04 Template"): found wherever it lives, renamed if needed.
 * open: anyone with the link can view it (browse every category, app folder, Sheet and guide); off: private again.
 * It holds only what this tool put there (templates are code only), so opening it publishes nothing else.
 */
export async function rootFolder({ root = REPO_ROOT, open = false, off = false, google, log = console.log, wait = 4000, tries = 8 } = {}) {
  const catalog = loadCatalog(root);
  const reg = loadRegistry(root);
  const g = google || (await connect());
  reg.folders.root = await ensureFolder(g, 'root', catalog.driveRoot, 'root', reg.folders.root, log);
  const id = reg.folders.root;
  if (off) {
    try {
      await g.call('DELETE', `${DRIVE}/${id}/permissions/anyoneWithLink?supportsAllDrives=true`);
    } catch (e) {
      if (e.status !== 404) throw e;
    }
    reg.folders.rootShared = false;
  } else if (open) {
    // Opening the public root opens everything under it: never while the paid editions sit inside.
    const ed = reg.folders.editionRoot || ((await findMine(g, null, 'edition-root', MIME.folder)) || {}).id;
    if (await inDriveFolder(g, ed, id)) fail(EDITION_INSIDE_PUBLIC((catalog.edition || {}).driveRoot || 'Business Edition', catalog.driveRoot));
    await g.call('POST', `${DRIVE}/${id}/permissions?supportsAllDrives=true&fields=id`, { json: { type: 'anyone', role: 'reader', allowFileDiscovery: false } });
    reg.folders.rootShared = true;
  }
  saveRegistry(root, reg);
  let checked = null;
  if (open || off) {
    for (let i = 0; i < tries; i++) {
      checked = await isOpenToAnyone(folderUrl(id), g.fetchFn);
      if (checked === !off) break;
      if (wait) await new Promise((ok) => setTimeout(ok, wait));
    }
  }
  log(`"${catalog.driveRoot}": ${folderUrl(id)}${open ? (checked ? ' (anyone with the link can view; checked signed out)' : ' (shared; the signed-out check did not confirm yet)') : off ? ' (private)' : ''}`);
  return { id, shared: !!reg.folders.rootShared, openToAnyone: checked };
}

export async function status({ root = REPO_ROOT, fetchFn = fetch, log = console.log } = {}) {
  const reg = loadRegistry(root);
  const ids = Object.keys(reg.templates);
  if (!ids.length) log('No templates yet: node deployment/scripts/publish-template.mjs push <id>');
  for (const id of ids) {
    const e = reg.templates[id];
    if (!e.sheetId) {
      log(`… ${id}: folder only, no Sheet yet`);
      continue;
    }
    e.openToAnyone = await isOpenToAnyone(sheetUrl(e.sheetId), fetchFn);
    e.checkedAt = new Date().toISOString();
    if (e.openToAnyone !== null) e.sheetShared = e.openToAnyone;
    const mark = e.openToAnyone === true ? '✓' : e.openToAnyone === false ? '✗' : '?';
    log(`${mark} ${id} (${e.channel || 'release'}${e.version ? ', v' + e.version : ''}): ${e.openToAnyone ? copyUrl(e.sheetId) : e.openToAnyone === false ? 'not shared — share ' + id : 'could not check (offline?)'}`);
  }
  const eds = Object.entries(reg.editions || {}).filter(([, e]) => e.sheetId);
  if (eds.length) log('Business Editions (paid copy links: Gumroad only, never post):');
  for (const [id, e] of eds) {
    e.openToAnyone = await isOpenToAnyone(sheetUrl(e.sheetId), fetchFn);
    e.checkedAt = new Date().toISOString();
    if (e.openToAnyone !== null) e.sheetShared = e.openToAnyone;
    const mark = e.openToAnyone === true ? '✓' : e.openToAnyone === false ? '✗' : '?';
    log(`${mark} ${id} (business, v${e.version}): ${e.openToAnyone ? 'open to buyers with the link' : e.openToAnyone === false ? 'not shared: share ' + id + ' --edition' : 'could not check (offline?)'}`);
  }
  saveRegistry(root, reg);
  return reg;
}

/** The Business Editions' links, for the owner to paste into Gumroad. Never part of the public template list. */
export function editionRows(root = REPO_ROOT) {
  const reg = loadRegistry(root);
  return Object.entries(reg.editions || {}).filter(([, e]) => e.sheetId).map(([id, e]) => ({
    id,
    title: e.title || id,
    version: e.version || '',
    checked: e.checked && e.checked.date ? e.checked.date : '',
    shared: e.sheetShared ? (e.openToAnyone === false ? 'shared (check failed)' : 'yes') : 'no',
    copyLink: copyUrl(e.sheetId),
    guideLink: e.guideId ? docUrl(e.guideId) + (e.guideShared ? '' : ' (private)') : '',
  })).sort((a, b) => a.title.localeCompare(b.title));
}

export function renderEditionLinks(rows, date = new Date().toISOString().slice(0, 10)) {
  const md = [
    `# AKcelerateHQ Business Edition links (${date}): PRIVATE`,
    '',
    'Generated by `node deployment/scripts/publish-template.mjs links` in google-apps-script-skills. These are the paid products: put each link only in its Gumroad product\'s content. Never post them, never put them in a repository, a template, a DM or the template list.',
    '',
    '| Product | Version | Checked on a real copy | Shared | Copy link | Setup guide |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.title} | v${r.version} | ${r.checked} | ${r.shared} | ${r.copyLink} | ${r.guideLink} |`),
    '',
  ].join('\n');
  const cols = ['id', 'title', 'version', 'checked', 'shared', 'copyLink', 'guideLink'];
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
  return { md, csv };
}

export function linkRows(root = REPO_ROOT) {
  const catalog = loadCatalog(root);
  const reg = loadRegistry(root);
  return Object.entries(reg.templates).filter(([, e]) => e.sheetId).map(([id, e]) => {
    const t = catalog.templates[id] || {};
    const n = catalog.niches[e.niche || t.niche] || {};
    return {
      id,
      title: e.title || t.title || id,
      niche: n.folder || '',
      keyword: t.keyword || '',
      channel: e.channel || 'release',
      version: e.version || '',
      shared: e.sheetShared ? (e.openToAnyone === false ? 'shared (check failed)' : 'yes') : 'no',
      copyLink: copyUrl(e.sheetId),
      folderLink: e.folderId ? folderUrl(e.folderId) + (e.folderShared ? '' : ' (private)') : '',
      guideLink: e.guideId ? docUrl(e.guideId) : '',
    };
  }).sort((a, b) => a.niche.localeCompare(b.niche) || a.title.localeCompare(b.title));
}

export function renderLinks(rows, date = new Date().toISOString().slice(0, 10)) {
  const md = [
    `# AKcelerateHQ template links (${date})`,
    '',
    'Generated by `node deployment/scripts/publish-template.mjs links` in google-apps-script-skills. Copy links make a private copy for whoever opens them; post these, never a live web app or a data sheet.',
    '',
    '| Category | Template | DM keyword | Status | Copy link | Folder | Setup guide |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.niche} | ${r.title} | ${r.keyword} | ${r.channel}${r.version ? ' v' + r.version : ''}, shared: ${r.shared} | ${r.copyLink} | ${r.folderLink} | ${r.guideLink} |`),
    '',
  ].join('\n');
  const cols = ['id', 'title', 'niche', 'keyword', 'channel', 'version', 'shared', 'copyLink', 'folderLink', 'guideLink'];
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
  return { md, csv };
}

export async function main(argv, { root = REPO_ROOT } = {}) {
  const a = parseArgs(argv, { preview: 'boolean', edition: 'boolean', 'allow-dirty': 'boolean', off: 'boolean', 'sheet-only': 'boolean', share: 'boolean', sheet: 'string', out: 'string' });
  const [cmd, id] = a._;
  if (a.edition && a.preview) fail('--edition and --preview do not go together: a Business Edition is a checked version, never a preview');
  if (cmd === 'plan' && a.edition) {
    const p = planEdition({ root, id, allowDirty: !!a['allow-dirty'] });
    console.log(`${p.info.title}: business, v${p.info.version} (checked on a real copy ${p.checked.date}), ${p.commit}\n` +
      `  folder: ${loadCatalog(root).edition.driveRoot} / ${p.info.title} (private; only its Sheet and guide are ever shared)\n  files: ${p.files.join(', ')}`);
    return 0;
  }
  if (cmd === 'plan') {
    const p = planPush({ root, id, preview: !!a.preview, allowDirty: !!a['allow-dirty'] });
    console.log(`${p.info.title}: ${p.channel}, v${p.info.version}, ${p.commit}\n  folder: ${loadCatalog(root).driveRoot} / ${p.info.nicheFolder} / ${p.info.title}` +
      `${p.info.alsoIn.length ? '\n  shortcuts in: ' + p.info.alsoIn.map((n) => loadCatalog(root).niches[n].folder).join(', ') : ''}\n  files: ${p.files.join(', ')}` +
      `${p.blockers.length ? '\n  preview because:\n    - ' + p.blockers.join('\n    - ') : ''}`);
    return 0;
  }
  if (cmd === 'push') return (await push({ root, id, preview: !!a.preview, edition: !!a.edition, allowDirty: !!a['allow-dirty'] })) && 0;
  if (cmd === 'share') return (await share({ root, id, off: !!a.off, sheetOnly: !!a['sheet-only'], edition: !!a.edition })) && 0;
  if (cmd === 'adopt') return (await adopt({ root, id, sheet: a.sheet })) && 0;
  if (cmd === 'status') return (await status({ root })) && 0;
  if (cmd === 'root') return (await rootFolder({ root, open: !!a.share, off: !!a.off })) && 0;
  if (cmd === 'links') {
    // The public list (copy links to post) and the private one (paid links for Gumroad) never share a file.
    const { md, csv } = a.edition ? renderEditionLinks(editionRows(root)) : renderLinks(linkRows(root));
    if (!a.out) {
      console.log(md);
      return 0;
    }
    const out = path.resolve(a.out);
    if (isInside(root, out)) fail('--out must be a folder outside this repository (the links hold Drive IDs; the repository is public)');
    if (a.edition) fail('links --edition only prints; with --out both lists are written, each to its own file');
    writeText(path.join(out, 'TEMPLATE-LINKS.md'), md);
    writeText(path.join(out, 'template-links.csv'), csv);
    console.log(`Wrote ${path.join(out, 'TEMPLATE-LINKS.md')} and template-links.csv`);
    const eds = editionRows(root);
    if (eds.length) {
      const e = renderEditionLinks(eds);
      writeText(path.join(out, 'BUSINESS-EDITION-LINKS (PRIVATE).md'), e.md);
      writeText(path.join(out, 'business-edition-links (private).csv'), e.csv);
      console.log('Wrote BUSINESS-EDITION-LINKS (PRIVATE).md and its csv: paid links, for Gumroad only. Keep that file out of anything you post or share.');
    }
    return 0;
  }
  console.log('Usage: publish-template.mjs plan|push|share|adopt|root|status|links … (see the top of this file)');
  return 1;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
