#!/usr/bin/env node
// One-page setup guide (HTML + PDF, A4) for each app sold on Gumroad: what a buyer does in the first 10 minutes.
// Every fact comes from the app itself, never from memory: its name and version (the manifest), its menu (its Config),
// the kit's menu items (deployment/templates/catalog.json), its automations as the ⚡ panel lists them (the app's own
// automations.list route, run in its local preview on the in-memory fakes), its setup step 3 and the buyer's terms
// (its listing and catalog.edition). Two screenshots come from the same preview, with its sample data.
//
//   node tools/build-setup-guides.mjs [<app-id> ...] [--out <folder outside this repository>]
//
// Default ids: every product in deployment/gumroad/products.json that has a listing. Default out:
// ../AKcelerateHQ-Template-Apps/Gumroad (next to this repository). Writes <out>/<app-id>/setup-guide.html, .pdf and
// screens/. Never inside the repository: the PDFs and screenshots are product assets, not source.
// Needs Chrome or Edge (BROWSER=/path/to/chrome). Rebuild after an app's release, with its listing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { kitMenuName } from '../deployment/scripts/publish-template.mjs';
import { launch, findBrowser, fileUrl } from '../apps/order-manager/tests/lib/cdp.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const json = (root, rel) => JSON.parse(read(root, rel));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The listing's Markdown emphasis (**bold**) as HTML, everything else escaped. */
const md = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

/** Item `n` (1-based) of the numbered list under `heading` in a listing. */
export function listingStep(text, heading, n) {
  const at = text.indexOf(heading);
  if (at === -1) return null;
  const m = new RegExp('^' + n + '\\. (.+)$', 'm').exec(text.slice(at));
  return m ? m[1].trim() : null;
}

/** Everything the guide says that does not need the browser. */
export function guideFacts(root, id) {
  const manifest = json(root, 'deployment/manifests/apps.json');
  const app = manifest.apps[id];
  if (!app) throw new Error(`${id} is not in deployment/manifests/apps.json`);
  const products = json(root, 'deployment/gumroad/products.json').products || {};
  const p = products[id];
  if (!p) throw new Error(`${id} is not a product in deployment/gumroad/products.json`);
  if (!p.listing) throw new Error(`${id} has no listing yet: the guide takes its setup step from it`);
  const listing = read(root, p.listing);
  const step3 = listingStep(listing, '### Setup in 3 steps', 3);
  if (!step3) throw new Error(`${p.listing}: no step 3 under "### Setup in 3 steps"`);
  const catalog = json(root, 'deployment/templates/catalog.json');
  const code = read(root, path.join(app.path, app.srcDir || 'src', 'Code.gs'));
  return {
    id,
    title: app.name,
    version: app.version,
    // The menu reads "<name> — <label>"; the guide names its start, so buyer copy carries no dash.
    menuStart: kitMenuName(code, app.name).split(' — ')[0],
    kit: catalog.kitMenu || {},
    step3,
    support: catalog.support || {},
    edition: catalog.edition || {},
    preview: path.join(root, app.path, 'localindex.html'),
  };
}

const ON_TEXT = (a) => (a.audience === 'customers'
  ? (a.on ? 'on: it writes to your customers' : 'off: it writes to your customers, so you turn it on')
  : a.on ? 'on' : 'off until you turn it on');

/** The guide's HTML (A4, one page). shots: { desk, automations } file names next to the HTML; automations from the app. */
export function guideHtml(f, automations, shots = {}) {
  const rows = automations.filter((a) => !a.system).map((a) =>
    `<tr><td><b>${esc(a.title)}</b></td><td>${esc(a.when)}</td><td>${esc(ON_TEXT(a))}</td></tr>`).join('');
  const img = (file, alt) => (file ? `<figure><img src="${esc(file)}" alt="${esc(alt)}"><figcaption>${esc(alt)}</figcaption></figure>` : '');
  const terms = [f.edition.licence, f.edition.support, f.edition.updates].filter(Boolean).map(esc).join(' ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(f.title)}: setup guide</title>
<style>
@page { size: A4; margin: 12mm 13mm; }
* { box-sizing: border-box; }
body { font: 9.6pt/1.42 -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #1f2937; margin: 0; }
h1 { font-size: 16pt; margin: 0 0 1mm; color: #111827; }
.sub { color: #4b5563; margin: 0 0 3mm; }
ol { margin: 0; padding-left: 5mm; }
li { margin: 0 0 2mm; }
li b.h { color: #111827; }
table { border-collapse: collapse; width: 100%; margin: 1.2mm 0 1mm; font-size: 8.8pt; }
td { border-top: 1px solid #e5e7eb; padding: 1mm 1.5mm; vertical-align: top; }
.shots { display: flex; gap: 4mm; margin: 2.5mm 0 2mm; }
figure { margin: 0; flex: 1; }
img { width: 100%; border: 1px solid #d1d5db; border-radius: 2mm; display: block; }
figcaption { font-size: 8pt; color: #6b7280; margin-top: 0.8mm; }
.foot { border-top: 2px solid #111827; padding-top: 2mm; margin-top: 2mm; font-size: 8.8pt; color: #374151; }
</style></head><body>
<h1>${esc(f.title)}: setup guide</h1>
<p class="sub">Business Edition v${esc(f.version)}. About 10 minutes, once. Your copy, its data and its settings stay in your own Google Drive.</p>
<ol>
<li><b class="h">Make your copy.</b> Open the copy link from your purchase while signed in to the Google account that should own the app, and choose <b>Make a copy</b>.</li>
<li><b class="h">Set it up.</b> Reload your copy. A menu that starts with <b>${esc(f.menuStart)}</b> appears next to Help (it can take a few seconds). Choose <b>${esc(f.kit.setup || 'Set up the app')}</b>. Google asks for permission: pick your account, then <b>Advanced</b> and <b>Go to … (unsafe)</b>. That warning is normal for your own copy of a script. The app makes its sheets, makes you its admin, turns on its hourly check and opens. Later, open it from the same menu: <b>${esc(f.kit.open || 'Open app')}</b>.</li>
<li><b class="h">Your details.</b> ${md(f.step3)}</li>
<li><b class="h">Try it first, if you like.</b> Make a second copy and choose <b>${esc(f.kit.sample || 'Seed sample data')}</b> there to see the app full of sample records. Keep your own copy for real records.</li>
<li><b class="h">What it does by itself.</b> Click <b>⚡</b> at the top of the app (on a phone: <b>⚙</b>, then <b>⚡ Automations</b>). Choose which of these run, on which day and at what hour; each runs within the hour you choose, and <b>Run now</b> tries one straight away.
<table>${rows}</table>
The same window shows Google's daily limits: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace.</li>
<li><b class="h">Your team.</b> With Google Workspace: in your copy, <b>Extensions</b>, <b>Apps Script</b>, <b>Deploy</b>, <b>New deployment</b>, type <b>Web app</b>, execute as <b>Me</b>, access <b>Anyone within</b> your domain. Share the web app link, and add each person on the app's <b>Users</b> page as a viewer, editor or admin. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it.</li>
</ol>
<div class="shots">${img(shots.desk, 'The app with its sample data (from its preview)')}${img(shots.automations, 'The ⚡ window: what the app does by itself, and Google\'s limits')}</div>
<div class="foot">${terms} Write to <b>${esc(f.support.email || '')}</b>. Changes for your business are our setup service: ${esc(f.support.site || '')}</div>
</body></html>`;
}

/** Number of pages in a PDF Chrome printed. */
export function pdfPages(buf) {
  return (buf.toString('latin1').match(/\/Type\s*\/Page(?!s)\b/g) || []).length;
}

async function capture(browser, f, dir) {
  const p = await browser.newPage({ width: 1280, height: 760 });
  try {
    await p.goto(fileUrl(f.preview) + '?latency=0', 300);
    await p.waitFor('window.__localindex && window.__localindex.ready', 15000);
    await p.waitFor('window.AKC_AUTOMATIONS && AKC_AUTOMATIONS.status().mounted', 10000);
    const res = JSON.parse(await p.eval('JSON.stringify(window.__localindex.call("api", ["automations.list", {}]))'));
    const list = res && res.ok ? res.data : res;
    if (!list || !Array.isArray(list.automations)) throw new Error(`${f.id}: automations.list gave no list: ${JSON.stringify(res).slice(0, 200)}`);
    await p.eval('(function () { var x = document.querySelector("localindex-panel"); if (x) x.style.display = "none"; document.querySelectorAll(".toast, .toasts").forEach(function (t) { t.style.display = "none"; }); })()');
    await p.wait(500);
    const shots = { desk: 'screens/app.png', automations: 'screens/automations.png' };
    await p.screenshot(path.join(dir, shots.desk));
    await p.eval('AKC_AUTOMATIONS.open()');
    await p.waitFor('document.querySelectorAll(".akc-auto-item").length > 0', 10000);
    // Show the window as a buyer sees it after ⚡ Set up the app: the hourly check on (the preview's fake triggers).
    await p.eval('(function () { var s = document.querySelector(".akc-auto-sched"); if (s && !s.classList.contains("akc-on")) s.querySelector("button").click(); })()');
    await p.waitFor('document.querySelector(".akc-auto-sched").classList.contains("akc-on")', 10000);
    await p.wait(400);
    await p.screenshot(path.join(dir, shots.automations));
    return { automations: list.automations, shots };
  } finally {
    await p.close();
  }
}

function printPdf(htmlFile, pdfFile) {
  const browser = findBrowser();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'akhq-guide-'));
  const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, '--no-pdf-header-footer',
    `--print-to-pdf=${pdfFile}`, fileUrl(htmlFile)], { encoding: 'utf8', timeout: 120000 });
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* Windows keeps a lock for a moment */ }
  if (!fs.existsSync(pdfFile)) throw new Error(`Chrome did not print ${pdfFile}: ${(r.stderr || r.error || '').toString().slice(0, 300)}`);
  return fs.readFileSync(pdfFile);
}

export async function build({ root = REPO_ROOT, ids, out, log = console.log } = {}) {
  const outDir = path.resolve(out || path.join(root, '..', 'AKcelerateHQ-Template-Apps', 'Gumroad'));
  const rel = path.relative(root, outDir);
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('--out must be a folder outside this repository: the PDFs and screenshots are product assets');
  if (!findBrowser()) throw new Error('No Chrome or Edge found (set BROWSER=/path/to/chrome)');
  const products = json(root, 'deployment/gumroad/products.json').products || {};
  const list = ids && ids.length ? ids : Object.keys(products).filter((id) => products[id].listing);
  const browser = await launch();
  const done = [];
  try {
    for (const id of list) {
      const f = guideFacts(root, id);
      const dir = path.join(outDir, id);
      fs.mkdirSync(dir, { recursive: true });
      const { automations, shots } = await capture(browser, f, dir);
      const htmlFile = path.join(dir, 'setup-guide.html');
      fs.writeFileSync(htmlFile, guideHtml(f, automations, shots));
      const pages = pdfPages(printPdf(htmlFile, path.join(dir, 'setup-guide.pdf')));
      log(`${pages === 1 ? '✓' : '!'} ${id} v${f.version}: ${path.join(dir, 'setup-guide.pdf')} (${pages} page${pages === 1 ? '' : 's'}, ${automations.filter((a) => !a.system).length} automations)`);
      done.push({ id, dir, pages });
    }
  } finally {
    await browser.close();
  }
  return done;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--out');
  const out = i === -1 ? undefined : args.splice(i, 2)[1];
  build({ ids: args, out }).then((d) => { process.exitCode = d.every((x) => x.pages === 1) ? 0 : 1; }, (e) => { console.error('✖ ' + e.message); process.exitCode = 2; });
}
