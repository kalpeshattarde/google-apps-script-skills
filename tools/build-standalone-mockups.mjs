#!/usr/bin/env node
// Builds self-contained, browser-openable HTML under dist/standalone/:
//   - one file PER MOCKUP (mockups/**), shared assets (ui.css + ui/charts/
//     mock/shell.js) inlined;
//   - one file per real FRONTEND TEMPLATE page (templates/frontend/Index.html
//     and Sidebar.html): the Apps Script include()/bootJson scriptlets are
//     resolved and a mock backend (mock.js + a google.script stub that routes
//     api() to MockServer) is injected, so the production pages run from disk
//     with simulated data — the kit normally says to iterate via the mockups,
//     this is a preview of the real templates;
//   - an index.html gallery linking everything.
// This is the per-page companion to tools/build-standalone.mjs (one explorer).
//
//   node tools/build-standalone-mockups.mjs          write dist/standalone/**
//   node tools/build-standalone-mockups.mjs --check  exit 1 if any file is missing or stale
//
// Why mockups keep their mockups/<area>/ path under dist/standalone/: a mockup's
// own cross-links use ../<area>/x.html and shell.js builds nav links as
// ../../mockups/<area>/x.html — writing each to dist/standalone/mockups/<area>/
// makes BOTH forms resolve to the sibling generated files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const exists = p => fs.existsSync(rel(p));
const CHECK = process.argv.includes('--check');
const OUT_DIR = 'dist/standalone';

/** Inline <script>/<style> content must not contain a sequence that ends the element early. */
function inlineSafe(name, text, kind) {
  const bad = kind === 'script' ? /<\/script|<!--/i : /<\/style/i;
  if (bad.test(text)) throw new Error(`${name}: contains "${text.match(bad)[0]}", which would end the inline <${kind}> early. Escape it in the source.`);
  return text;
}
function walk(dir, filter, out = []) {
  if (!exists(dir)) return out;
  for (const f of fs.readdirSync(rel(dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = dir + '/' + f.name;
    if (f.isDirectory()) walk(p, filter, out); else if (filter(p)) out.push(p);
  }
  return out;
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const titleOf = html => { const m = /<title>([^<]*)<\/title>/.exec(html); return m ? m[1].replace(/\s*[—-]\s*(Kit UI mockup|Kit mockup|web app page|Kit UI).*$/i, '').trim() : ''; };

// ------------------------------------------------------------ shared assets (inlined once, reused)
const SHARED = ['ui.css', 'ui.js', 'charts.js', 'mock.js', 'shell.js', 'quote-cash.js'];
const shared = {};
const themeTokensCss = read('templates/sharable-app-templates/ui-options/theme-tokens.css');
for (const f of SHARED) {
  if (f === 'ui.css') {
    const rawCss = read('mockups/shared/' + f).replace(/@import\s+["'][^"']*theme-tokens\.css["'];?\s*/g, '');
    shared[f] = inlineSafe('templates/sharable-app-templates/ui-options/theme-tokens.css', themeTokensCss, 'style') + '\n' + inlineSafe('mockups/shared/' + f, rawCss, 'style');
  } else {
    shared[f] = inlineSafe('mockups/shared/' + f, read('mockups/shared/' + f), f.endsWith('.css') ? 'style' : 'script');
  }
}

// ------------------------------------------------------------ mockups: inline shared assets
/** Same transform as previews/app.js standaloneMockup: swap ../shared/* tags for inline copies. */
function standaloneMockup(src, srcPath) {
  const out = src
    .replace(/<link rel="stylesheet" href="\.\.\/shared\/([\w-]+\.css)">/g, (all, f) => shared[f] !== undefined ? '<style>\n' + shared[f] + '</style>' : all)
    .replace(/<script src="\.\.\/shared\/([\w-]+\.js)"><\/script>/g, (all, f) => shared[f] !== undefined ? '<script>\n' + shared[f] + '</script>' : all);
  if (/\.\.\/shared\//.test(out)) throw new Error(`${srcPath}: a ../shared/ reference was not inlined (check the exact <link>/<script> tag form).`);
  return out;
}
const mockups = [];
for (const p of walk('mockups', p => p.endsWith('.html') && !p.startsWith('mockups/shared/'))) {
  const html = read(p);
  if (!html.includes('</body>')) throw new Error(`${p}: needs a literal </body>.`);
  mockups.push({ area: p.split('/')[1], out: `${OUT_DIR}/${p}`, href: p, html: standaloneMockup(html, p), title: titleOf(html) });
}

// ------------------------------------------------------------ frontend templates: resolve scriptlets + inject mock backend
// A browser backend the production pages' gasRun talks to: mock.js gives MockServer/MockData and
// the generic records.* routes; this harness adds the other routes the templates call and a
// google.script stub whose api() forwards to MockServer (so the google.script.run path in
// ui.js callServer runs, and Sidebar's google.script.host/showDialog calls are no-ops). No
// google.script.history is defined, so App.html's router uses location.hash.
const HARNESS = `(function (global) {
  'use strict';
  var MS = global.MockServer, MD = global.MockData;

  // --- google.script stub: .run routes api() to MockServer; other calls succeed with null.
  function makeRunner() {
    var ok = null, fail = null, r = {};
    r.withSuccessHandler = function (f) { ok = f; return r; };
    r.withFailureHandler = function (f) { fail = f; return r; };
    r.withUserObject = function () { return r; };
    r.api = function (action, payload, token) {
      MS.handle(action, payload || {}, token).then(function (env) { if (ok) ok(env); }, function (err) { if (fail) fail(err); });
    };
    r.showDialog = function () { if (ok) ok(null); };
    return r;
  }
  var script = { host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, origin: '', editor: { focus: function () {} } },
                 url: { getLocation: function (cb) { cb({ hash: '', parameter: {}, parameters: {} }); } } };
  Object.defineProperty(script, 'run', { get: makeRunner });
  global.google = global.google || {}; global.google.script = script;

  // --- Customers table (same fields/validation the records.* routes expect).
  var people = MD.people(40, 3);
  MS.table('Customers', {
    searchable: ['name', 'email', 'phone', 'city'],
    fields: {
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', unique: true },
      phone: { type: 'phone' },
      city: { type: 'string' },
      status: { type: 'enum', values: ['Lead', 'Active', 'Paused', 'Churned'], default: 'Lead' },
      notes: { type: 'text', max: 2000 },
      createdAt: { type: 'datetime', readOnly: true },
      updatedAt: { type: 'datetime', readOnly: true }
    },
    rows: people.map(function (p, i) {
      return { id: p.id, name: p.name, email: p.email, phone: p.phone, city: p.city,
        status: ['Lead', 'Active', 'Active', 'Paused', 'Churned'][i % 5], notes: i % 4 === 0 ? 'Prefers email.' : '',
        createdAt: MD.day(-(i * 2 + 3)), updatedAt: MD.day(-(i + 1)) };
    })
  });

  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  MS.routes({
    'session.get': function () { return { email: 'asha@example.com', role: 'admin' }; },
    'dashboard.kpis': function (p, flags) {
      var days = p.range === '7d' ? 7 : p.range === '90d' ? 90 : p.range === 'mtd' ? new Date().getDate() : 30;
      if (flags.empty) return { empty: true };
      var r1 = MD.rng(1 + days), r2 = MD.rng(2 + days);
      var cur = Array.from({ length: days }, function (_, i) { return Math.round((18000 + 9000 * Math.sin(i / 3) + r1() * 14000) / 100) * 100; });
      var prev = Array.from({ length: days }, function (_, i) { return Math.round((15000 + 8000 * Math.sin(i / 3) + r2() * 12000) / 100) * 100; });
      var inMonth = Math.min(new Date().getDate(), days);
      return { x: Array.from({ length: days }, function (_, i) { return MD.day(i - days + 1); }),
        collectedByDay: cur, previousByDay: prev,
        kpis: { collected: sum(cur), collectedPrev: sum(prev), due: 412000, dueCount: 38, overdue: 96500, overdueCount: 11, goal: 1500000, goalDone: sum(cur.slice(-inMonth)) } };
    },
    'jobs.list': function (p, flags) {
      if (flags.empty) return [];
      return [
        { id: 'j3', type: 'auditMissingEmails', status: 'DONE', percent: 100, processed: 240, message: 'Checked 240 customers; 6 missing emails.', createdBy: 'asha@example.com', createdAt: MD.day(0, 9) },
        { id: 'j2', type: 'recomputeTotals', status: 'FAILED', percent: null, processed: 85, message: 'Stopped: a source row had a bad date.', createdBy: 'asha@example.com', createdAt: MD.day(-1, 16) },
        { id: 'j1', type: 'auditMissingEmails', status: 'CANCELLED', percent: null, processed: 30, message: 'Cancelled by user.', createdBy: 'rahul@example.com', createdAt: MD.day(-2, 11) }
      ];
    },
    'jobs.start': function (p) { return { id: 'j' + (Date.now() % 100000), type: (p && p.type) || 'job', status: 'QUEUED', percent: 0, processed: 0, message: '', createdBy: 'asha@example.com', createdAt: new Date().toISOString() }; },
    'jobs.cancel': function (p) { return { id: p && p.id, status: 'CANCELLED' }; },
    'sheet.selection': function () {
      var rows = MS.tableRows('Customers');
      var rec = rows[4] || rows[0];
      if (!rec) return { reason: 'no_selection', sheet: 'Customers', row: 0, record: null };
      return { table: 'Customers', sheet: 'Customers', row: 6, reason: 'ok', record: JSON.parse(JSON.stringify(rec)) };
    },
    'auth.config': function () { return { allowReset: true, mode: 'google' }; },
    'auth.me': function () { return { user: null }; },
    'auth.logout': function () { return { ok: true }; }
  });
})(window);`;

const TEMPLATE_PAGES = [
  { file: 'Index.html', boot: { page: 'Index', appName: 'Kit Studio' }, label: 'Web app (SPA)', note: 'doGet → Index.html: dashboard, customers, background jobs.' },
  { file: 'Sidebar.html', boot: { page: 'Sidebar', appName: 'Kit Studio' }, label: 'Sheets sidebar', note: 'showSidebar → acts on the selected row (~300 px).' }
];
function buildTemplate(page) {
  const name = page.file;
  let html = read('templates/frontend/' + name);
  html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (all, inc) => {
    const f = 'templates/frontend/' + inc + '.html';
    if (!exists(f)) throw new Error(`${name}: include('${inc}') → ${f} not found`);
    let content = read(f); // UiKit/App have no scriptlets; included verbatim like HtmlService include()
    if (inc === 'UiKit') { // right after the design system, give body scripts their mock backend
      content += '\n<script>\n' + inlineSafe('mock.js', shared['mock.js'], 'script') + '\n</script>\n<script>\n' + inlineSafe('template harness', HARNESS, 'script') + '\n</script>';
    }
    return content;
  });
  html = html.replace(/<\?=\s*bootJson\s*\?>/g, esc(JSON.stringify(page.boot)));
  if (/<\?[=!]/.test(html)) throw new Error(`${name}: an Apps Script scriptlet was not resolved.`);
  return { out: `${OUT_DIR}/templates/${name}`, href: `templates/${name}`, html, title: titleOf(read('templates/frontend/' + name)) || name.replace('.html', ''), label: page.label, note: page.note };
}
const templates = TEMPLATE_PAGES.map(buildTemplate);

// ------------------------------------------------------------ index gallery (links to the generated files)
const areas = {};
for (const m of mockups) (areas[m.area] ||= []).push(m);
const tile = (href, name, sub) => `<a class="tile" href="${esc(href)}"><div class="name">${esc(name)}</div><div class="sub">${esc(sub)}</div></a>`;
const indexHtml = `<!doctype html>
<!-- GENERATED by tools/build-standalone-mockups.mjs. Do not edit; rebuild instead. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Apps Script UI — standalone pages</title>
<style>${shared['ui.css']}</style>
<style>
  body { margin: 0; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 32px 16px 64px; }
  h1 { margin: 0 0 4px; } .lede { color: var(--text-3); margin: 0 0 28px; }
  h2 { margin: 28px 0 10px; font-size: var(--fs-sm); text-transform: uppercase; letter-spacing: .04em; color: var(--text-3); }
  .grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); }
  a.tile { display: block; padding: 14px 16px; border: 1px solid var(--border); border-radius: var(--radius); color: inherit; text-decoration: none; background: var(--surface); }
  a.tile:hover { border-color: var(--accent); }
  a.tile .name { font-weight: 600; } a.tile .sub { color: var(--text-3); font-size: var(--fs-sm); margin-top: 2px; }
</style>
</head>
<body>
<main class="wrap">
  <h1>Apps Script UI — standalone pages</h1>
  <p class="lede">${mockups.length} mockups + ${templates.length} real template pages, each self-contained with simulated data. No server. Mock data only.</p>
  <section>
    <h2>Frontend templates (production pages, mock-backed)</h2>
    <div class="grid">
      ${templates.map(t => tile(t.href, t.title, t.label + ' — ' + t.note)).join('\n      ')}
    </div>
  </section>
  ${Object.keys(areas).sort().map(area => `<section>
    <h2>${esc(area)}</h2>
    <div class="grid">
      ${areas[area].map(m => tile(m.href, m.title || m.href.split('/').pop(), m.href.split('/').slice(1).join('/'))).join('\n      ')}
    </div>
  </section>`).join('\n  ')}
</main>
</body>
</html>
`;

// ------------------------------------------------------------ write / check
const files = [{ out: `${OUT_DIR}/index.html`, html: indexHtml },
  ...templates.map(t => ({ out: t.out, html: t.html })),
  ...mockups.map(m => ({ out: m.out, html: m.html }))];
let stale = 0, wrote = 0;
for (const f of files) {
  const current = exists(f.out) ? read(f.out) : null;
  if (current === f.html) continue;
  stale++;
  if (!CHECK) { fs.mkdirSync(path.dirname(rel(f.out)), { recursive: true }); fs.writeFileSync(rel(f.out), f.html); wrote++; }
}
if (CHECK) {
  if (stale) { console.error(`${OUT_DIR}/ is missing or stale (${stale} file(s)) — run node tools/build-standalone-mockups.mjs`); process.exit(1); }
  console.log(`${OUT_DIR}/ is up to date (${files.length} files)`);
} else {
  const total = (files.reduce((n, f) => n + Buffer.byteLength(f.html), 0) / 1024).toFixed(0);
  console.log(`${wrote ? 'wrote ' + wrote + '/' : 'unchanged '}${files.length} files to ${OUT_DIR}/ (${mockups.length} mockups + ${templates.length} templates + index, ${total} KB)`);
}
