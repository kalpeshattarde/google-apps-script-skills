#!/usr/bin/env node
// Builds apps/<app>/localindex.html — a local, double-click preview of the production app:
//   * the production UI: src/Index.html, rendered by the product's real doGet() (so every
//     template value — boot JSON, the AKcelerateHQ Invoice Manager engine source — is what production prints);
//   * the production server: src/Code.gs, embedded verbatim and run in the browser on the
//     product's own in-memory Google fakes (tests/lib/gas-mocks.mjs) via tools/localindex/;
//   * prefilled with the app's seedSampleData(), signed in as admin (switchable to editor/viewer).
//
// Usage (from the repo root):
//   node tools/build-localindex.mjs                 # every 2-file app under apps/
//   node tools/build-localindex.mjs invoice-manager     # just one (or several)
//   node tools/build-localindex.mjs --check         # exit 1 if any localindex.html is stale
//
// The output is deterministic (no timestamps), so rebuilding unchanged sources is a no-op in git.
// Each product's tests/localindex.test.mjs fails when its localindex.html no longer matches src/.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const TOOLS = path.dirname(SELF);
const ROOT = path.resolve(TOOLS, '..');
const APPS_DIR = path.join(ROOT, 'apps'); // every app lives in apps/<app-id>/
const INPUTS = ['src/Code.gs', 'src/Index.html', 'src/appsscript.json', 'tests/lib/gas-mocks.mjs'];
// Apps Script services handed to Code.gs (names must match the fakes' globals).
const SERVER_PARAMS = ['SpreadsheetApp', 'LockService', 'PropertiesService', 'CacheService', 'Utilities', 'Session',
  'Logger', 'console', 'UrlFetchApp', 'ContentService', 'HtmlService', 'ScriptApp', 'MailApp', 'CalendarApp', 'DriveApp', 'Buffer'];
// Server internals the runtime needs (seeding preview users, AppError for blocked calls, log sheet name).
const INTERNALS = ['AppError', 'APP', 'Auth', 'Db', 'Log'];
const LATENCY_MS = 150;

const read = p => fs.readFileSync(p, 'utf8');
const lf = s => s.replace(/\r\n/g, '\n');
const SHIMS = lf(read(path.join(TOOLS, 'localindex', 'shims.js')));
const RUNTIME = lf(read(path.join(TOOLS, 'localindex', 'runtime.js')));
const VERSION = crypto.createHash('sha256').update(SHIMS + RUNTIME + lf(read(SELF))).digest('hex').slice(0, 12);

/** Same algorithm as tests/localindex.test.mjs in every product. */
function sourceHash(dir, version) {
  const h = crypto.createHash('sha256').update(version + '\n');
  INPUTS.forEach(rel => h.update('--' + rel + '--\n' + lf(read(path.join(dir, rel)))));
  return h.digest('hex');
}

/** Embedded JS must not end the <script> element early or open an HTML comment. */
function scriptSafe(js) {
  return js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

const escHtml = v => String(v === undefined || v === null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const raw = v => (v === undefined || v === null ? '' : String(v));

/** Apps Script template → JS: <?= x ?> prints escaped, <?!= x ?> prints raw, <? code ?> runs. */
function compileTemplate(tpl) {
  const re = /<\?(!?=)?([\s\S]*?)\?>/g;
  let code = 'var __o = "";\n';
  let last = 0;
  let m;
  while ((m = re.exec(tpl))) {
    code += '__o += ' + JSON.stringify(tpl.slice(last, m.index)) + ';\n';
    const body = m[2].trim().replace(/;\s*$/, '');
    if (m[1] === '!=') code += '__o += __raw(' + body + ');\n';
    else if (m[1] === '=') code += '__o += __esc(' + body + ');\n';
    else code += m[2] + '\n';
    last = re.lastIndex;
  }
  return code + '__o += ' + JSON.stringify(tpl.slice(last)) + ';\nreturn __o;';
}

function htmlOutput(content) {
  const o = {
    content, title: '',
    getContent: () => o.content, setTitle(t) { o.title = String(t); return o; }, getTitle: () => o.title,
    addMetaTag() { return o; }, setXFrameOptionsMode() { return o; }, setFaviconUrl() { return o; },
    setSandboxMode() { return o; }, setWidth() { return o; }, setHeight() { return o; }
  };
  return o;
}

/** Renders the production page the way Apps Script would: the real doGet → renderPage_ → template. */
async function productionHtml(dir, manifest) {
  const { loadGs } = await import(pathToFileURL(path.join(dir, 'tests', 'lib', 'load-gs.mjs')).href);
  // The preview's admin is also the owner the script runs as (owner-only set-up functions).
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'admin@example.com', effectiveUser: () => 'admin@example.com', timeZone: manifest.timeZone });
  const file = name => path.join(dir, 'src', name + '.html');
  let captured = null;
  env.ctx.HtmlService = {
    createTemplateFromFile(name) {
      if (!fs.existsSync(file(name))) throw new Error('No HTML file named ' + name + ' was found.');
      const t = {
        evaluate() {
          const props = Object.assign({}, t);
          delete props.evaluate;
          captured = { name, props };
          return htmlOutput('');
        }
      };
      return t;
    },
    createHtmlOutputFromFile(name) {
      if (!fs.existsSync(file(name))) throw new Error('No HTML file named ' + name + ' was found.');
      return htmlOutput(read(file(name)));
    },
    createHtmlOutput: html => htmlOutput(html),
    XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' }
  };
  env.run('setupDatabase()');
  const page = env.run('doGet({ parameter: {} })');
  if (!captured) throw new Error('doGet() did not render an HTML template: ' + (page && page.getContent ? page.getContent().slice(0, 200) : ''));
  const render = vm.runInContext('(function (__props, __esc, __raw) { with (__props) {\n' + compileTemplate(lf(read(file(captured.name)))) + '\n} })', env.ctx);
  return { html: render(captured.props, escHtml, raw), title: page.title || '' };
}

function serverScript(code) {
  // Top-level const/let/class with a service's name would collide with the wrapper's parameters.
  SERVER_PARAMS.forEach(n => {
    if (new RegExp('^(?:const|let|class)\\s+' + n + '\\b', 'm').test(code)) throw new Error('src/Code.gs declares ' + n + ' at top level');
  });
  const fns = [...code.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]).filter(n => !n.endsWith('_'));
  const pick = (names, test) => names.map(n => `\n    ${JSON.stringify(n)}: ${test(n)}`).join(',');
  // No 'use strict' around Code.gs: Apps Script runs files in sloppy mode unless they opt in.
  return 'window.__LOCALINDEX_SERVER__ = function (' + SERVER_PARAMS.join(', ') + ') {\n' +
    '/* ===== src/Code.gs (verbatim) ===== */\n' + code + '\n/* ===== end src/Code.gs ===== */\n' +
    ';return {\n  fns: {' + pick(fns, n => `typeof ${n} === 'function' ? ${n} : undefined`) + '\n  },\n' +
    '  internals: {' + pick(INTERNALS, n => `typeof ${n} !== 'undefined' ? ${n} : undefined`) + '\n  }\n};\n};';
}

function fakesScript(mocks) {
  let src = mocks.replace(/^import\s+crypto\s+from\s+['"]node:crypto['"];?[ \t]*$/m, '');
  src = src.replace(/^export\s+function\s+createGasEnvironment\b/m, 'function createGasEnvironment');
  if (/^\s*(?:import|export)\s/m.test(src) || /\brequire\s*\(/.test(src)) {
    throw new Error('tests/lib/gas-mocks.mjs has imports/exports the browser build does not know how to replace');
  }
  return 'window.__LOCALINDEX_FAKES__ = (function (crypto, Buffer) {\n\'use strict\';\n' +
    '/* ===== tests/lib/gas-mocks.mjs (the same fakes the tests use) ===== */\n' + src +
    '\n/* ===== end gas-mocks ===== */\nreturn { createGasEnvironment: createGasEnvironment };\n})(LocalShims.crypto, LocalShims.Buffer);';
}

async function build(project) {
  const dir = path.join(APPS_DIR, project);
  const manifest = JSON.parse(read(path.join(dir, 'src', 'appsscript.json')));
  const code = lf(read(path.join(dir, 'src', 'Code.gs')));
  const mocks = lf(read(path.join(dir, 'tests', 'lib', 'gas-mocks.mjs')));
  const hash = sourceHash(dir, VERSION);
  const { html, title } = await productionHtml(dir, manifest);
  const appName = (/NAME:\s*'([^']+)'/.exec(code) || [])[1] || project;

  const config = {
    project, appName, timeZone: manifest.timeZone || 'Etc/UTC', latencyMs: LATENCY_MS,
    serverParams: SERVER_PARAMS, source: VERSION + ':' + hash.slice(0, 12)
  };
  const tag = (id, js) => '<script id="' + id + '">\n' + scriptSafe(js) + '\n</script>';
  const runtime = [
    '<!-- ===== localindex: LOCAL PREVIEW runtime, generated by tools/build-localindex.mjs. Not part of the production app. ===== -->',
    tag('localindex-config', 'window.__LOCALINDEX_CONFIG__ = ' + JSON.stringify(config) + ';'),
    tag('localindex-shims', SHIMS),
    tag('localindex-fakes', fakesScript(mocks)),
    tag('localindex-server', serverScript(code)),
    tag('localindex-runtime', RUNTIME),
    '<!-- ===== end of localindex runtime: the production src/Index.html continues below ===== -->'
  ].join('\n');

  let out = lf(html);
  const body = /<body\b[^>]*>/i.exec(out);
  const head = /<head\b[^>]*>/i.exec(out);
  if (!body || !head) throw new Error('src/Index.html has no <head>/<body> tag');
  out = out.slice(0, body.index + body[0].length) + '\n' + runtime + out.slice(body.index + body[0].length);
  out = out.slice(0, head.index + head[0].length) +
    '\n<meta name="localindex-source" content="' + VERSION + ':' + hash + '">' +
    '\n<meta name="localindex-inputs" content="' + INPUTS.join(',') + '">' +
    out.slice(head.index + head[0].length);
  const notice = '<!--\n  GENERATED FILE: do not edit. Rebuild with: node tools/build-localindex.mjs ' + project + '\n' +
    '  Local preview of ' + appName + ': production src/Index.html + src/Code.gs running in this browser on fake\n' +
    '  Google services, prefilled with sample data, signed in as admin. Open it directly (double-click).\n' +
    '  Not simulated: real email/WhatsApp/payments, PDF rendering, triggers, Google sign-in, quotas.\n-->\n';
  const doctype = /^\s*<!DOCTYPE html>\s*\n?/i.exec(out);
  out = doctype ? doctype[0].trimEnd() + '\n' + notice + out.slice(doctype[0].length) : notice + out;

  const target = path.join(dir, 'localindex.html');
  const before = fs.existsSync(target) ? read(target) : '';
  if (before !== out) fs.writeFileSync(target, out);
  return { project, bytes: Buffer.byteLength(out), changed: before !== out, title };
}

function isStale(project) {
  const dir = path.join(APPS_DIR, project);
  const target = path.join(dir, 'localindex.html');
  if (!fs.existsSync(target)) return 'missing';
  const meta = /<meta name="localindex-source" content="([0-9a-f]+):([0-9a-f]+)">/.exec(read(target));
  if (!meta) return 'no source stamp';
  if (meta[1] !== VERSION) return 'built by an older tools/localindex runtime';
  return meta[2] === sourceHash(dir, meta[1]) ? '' : 'src/ changed since it was built';
}

function products() {
  return fs.readdirSync(APPS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
    .map(d => d.name)
    .filter(n => ['src/Code.gs', 'src/Index.html', 'src/appsscript.json', 'tests/lib/gas-mocks.mjs', 'tests/lib/load-gs.mjs']
      .every(rel => fs.existsSync(path.join(APPS_DIR, n, rel))))
    .sort();
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const wanted = args.filter(a => !a.startsWith('--'));
const all = products();
const unknown = wanted.filter(w => !all.includes(w));
if (unknown.length) {
  console.error('Not a 2-file app under apps/: ' + unknown.join(', ') + '. Known: ' + all.join(', '));
  process.exit(2);
}
const list = wanted.length ? wanted : all;

if (check) {
  const stale = list.map(p => [p, isStale(p)]).filter(x => x[1]);
  stale.forEach(([p, why]) => console.error('apps/' + p + '/localindex.html is stale: ' + why));
  if (stale.length) { console.error('Rebuild: node tools/build-localindex.mjs ' + stale.map(x => x[0]).join(' ')); process.exit(1); }
  console.log('localindex.html up to date for: ' + list.join(', '));
} else {
  for (const p of list) {
    const r = await build(p);
    console.log((r.changed ? 'built    ' : 'unchanged') + '  apps/' + p + '/localindex.html  ' + Math.round(r.bytes / 1024) + ' KB');
  }
}
