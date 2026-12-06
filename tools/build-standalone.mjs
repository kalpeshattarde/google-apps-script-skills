#!/usr/bin/env node
// Builds ONE self-contained HTML file with the visual catalog, all mockups and
// the kit's Markdown docs — no other files, no server, works offline — and a
// second, small one with only the app maker (previews/app-maker.html).
//
//   node tools/build-standalone.mjs          write dist/gas-kit-standalone.html and dist/gas-app-maker.html
//   node tools/build-standalone.mjs --check  exit 1 if either is missing or stale
//
// Inputs:  previews/{index.html,app-maker.html,styles.css,app.js,planner.js,brief.js,preview.js,page-preview.js,project.js,catalog-data.js,assets/icon.svg},
//          mockups/**/*.html, mockups/shared/*, *.md docs (see DOCS below).
// Run node tools/build-catalog.mjs first when catalog sources changed.
//
// How it works: index.html's <link>/<script> tags are replaced by inline
// copies; window.GAS_STANDALONE = { mockups, shared, docs } switches
// previews/app.js into standalone mode (details at #c/<id>, mockups in iframe
// srcdoc with shared assets inlined at runtime, Docs tab).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const exists = p => fs.existsSync(rel(p));
const CHECK = process.argv.includes('--check');
const OUT = 'dist/gas-kit-standalone.html';

/** Inline <script>/<style> content must not contain a sequence that ends the element early. */
function inlineSafe(name, text, kind) {
  const bad = kind === 'script' ? /<\/script|<!--/i : /<\/style/i;
  if (bad.test(text)) throw new Error(`${name}: contains "${text.match(bad)[0]}", which would end the inline <${kind}> early. Escape it in the source (e.g. '<' + '/script>').`);
  return text;
}
/** JSON that is safe inside <script>: "<" can never form a closing tag or comment. */
// Escapes are built from char codes so no editor or tool can turn them into raw characters.
const BS = String.fromCharCode(92); // backslash
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const safeJson = v => JSON.stringify(v).split('<').join(BS + 'u003c').split(LS).join(BS + 'u2028').split(PS).join(BS + 'u2029');
/** Replaces exactly one occurrence (split/join: "$" in code is never a pattern). */
function replaceOnce(html, needle, replacement, label) {
  const n = html.split(needle).length - 1;
  if (n !== 1) throw new Error(`previews/index.html: expected exactly one ${label || needle}, found ${n}. Update tools/build-standalone.mjs.`);
  return html.split(needle).join(replacement);
}
function walk(dir, filter, out = []) {
  if (!exists(dir)) return out;
  for (const f of fs.readdirSync(rel(dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = dir + '/' + f.name;
    if (f.isDirectory()) walk(p, filter, out); else if (filter(p)) out.push(p);
  }
  return out;
}

// ------------------------------------------------------------ shared assets + mockups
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

const mockups = {};
for (const p of walk('mockups', p => p.endsWith('.html') && !p.startsWith('mockups/shared/'))) {
  const html = read(p);
  // Every shared reference must use the exact tag forms previews/app.js replaces at runtime.
  const refs = (html.match(/\.\.\/shared\/[\w-]+\.\w+/g) || []);
  const tags = (html.match(/<link rel="stylesheet" href="\.\.\/shared\/[\w-]+\.css">|<script src="\.\.\/shared\/[\w-]+\.js"><\/script>/g) || []);
  if (refs.length !== tags.length) throw new Error(`${p}: shared assets must be referenced as <link rel="stylesheet" href="../shared/x.css"> or <script src="../shared/x.js"></script>.`);
  for (const r of refs) if (!shared[r.slice('../shared/'.length)]) throw new Error(`${p}: unknown shared asset ${r}`);
  if (!html.includes('<head>') || !html.includes('</body>')) throw new Error(`${p}: needs literal <head> and </body> for runtime injection.`);
  mockups[p] = html;
}

// ------------------------------------------------------------ docs (Markdown, rendered by app.js)
const DOCS = [
  'README.md', 'USER-GUIDE.md', 'APP-FLOWS.md', 'AGENT-SETUP.md', 'PROMPT-GUIDE.md', 'PROJECT-STRUCTURE.md', 'CONTEXT.md', 'AGENTS.md', 'CONTINUATION.md', 'CHANGES.md', 'MEMORY.md', 'VALIDATION-REPORT.md',
  'SKILL.md', 'App Script Skills.md', 'templates/README.md'
].filter(exists)
  .concat(walk('skills', p => p.endsWith('.md')))
  .concat(walk('recipes', p => p.endsWith('.md')))
  .concat(walk('research', p => p.endsWith('.md')));
const docs = {};
for (const p of DOCS) docs[p] = read(p);

// ------------------------------------------------------------ catalog data (re-serialized safely)
const catalogText = read('previews/catalog-data.js');
const catalog = JSON.parse(catalogText.slice(catalogText.indexOf('{'), catalogText.lastIndexOf('}') + 1));

// ------------------------------------------------------------ page
const icon = 'data:image/svg+xml,' + encodeURIComponent(read('previews/assets/icon.svg').trim());
let html = read('previews/index.html');
html = replaceOnce(html, '<!doctype html>', '<!doctype html>\n<!-- GENERATED by tools/build-standalone.mjs from previews/, mockups/, the catalog and the kit docs. Do not edit; rebuild instead. -->');
html = replaceOnce(html, '<title>Apps Script UI Catalog</title>', '<title>Apps Script UI Kit (standalone)</title>');
html = replaceOnce(html, '<link rel="icon" href="assets/icon.svg" type="image/svg+xml">', `<link rel="icon" href="${icon}" type="image/svg+xml">`);
html = replaceOnce(html, '<img src="assets/icon.svg" alt="">', `<img src="${icon}" alt="">`);
html = replaceOnce(html, 'class="pv-brand" href="index.html"', 'class="pv-brand" href="#components"', 'brand link');
html = replaceOnce(html, '<link rel="stylesheet" href="../mockups/shared/ui.css">', '<style>\n' + shared['ui.css'] + '</style>', 'ui.css link');
html = replaceOnce(html, '<link rel="stylesheet" href="styles.css">', '<style>\n' + inlineSafe('previews/styles.css', read('previews/styles.css'), 'style') + '</style>', 'styles.css link');
html = replaceOnce(html, '<script src="../mockups/shared/ui.js"></script>', '<script>\n' + shared['ui.js'] + '</script>', 'ui.js script');
html = replaceOnce(html, '<script src="catalog-data.js"></script>',
  '<script>\nwindow.GAS_STANDALONE = ' + safeJson({ builtFrom: 'google-apps-script-skills', mockups, shared, docs }) + ';\n</script>\n' +
  '<script>\nwindow.GAS_CATALOG = ' + safeJson(catalog) + ';\n</script>', 'catalog-data.js script');
html = replaceOnce(html, '<script src="planner.js"></script>', '<script>\n' + inlineSafe('previews/planner.js', read('previews/planner.js'), 'script') + '</script>', 'planner.js script');
html = replaceOnce(html, '<script src="brief.js"></script>', '<script>\n' + inlineSafe('previews/brief.js', read('previews/brief.js'), 'script') + '</script>', 'brief.js script');
for (const f of ['page-preview.js', 'preview.js']) html = replaceOnce(html, '<script src="' + f + '"></script>', '<script>\n' + inlineSafe('previews/' + f, read('previews/' + f), 'script') + '</script>', f + ' script');
html = replaceOnce(html, '<script src="project.js"></script>', '<script>\n' + inlineSafe('previews/project.js', read('previews/project.js'), 'script') + '</script>', 'project.js script');
html = replaceOnce(html, '<script src="app.js"></script>', '<script>\n' + inlineSafe('previews/app.js', read('previews/app.js'), 'script') + '</script>', 'app.js script');

/** Nothing may still point at a local file the single file cannot carry (`allowed`: links that are rewritten or harmless). */
function noLeftovers(page, allowed) {
  const markup = page.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, ''); // scan markup, not inlined code
  const leftovers = (markup.match(/(?:src|href)="(?!#|https:|data:|mailto:)[^"]*"/g) || []).filter(a => !allowed.test(a));
  if (leftovers.length) throw new Error('Unresolved local references: ' + leftovers.join(', '));
}
noLeftovers(html, /README\.md|reference\/components\.md/);

// ------------------------------------------------------------ the app maker on its own (dist/gas-app-maker.html)
// previews/app-maker.html with its scripts inlined and only the planner part of the catalog data, so it
// is small and works offline. Its "Component catalog" link points at the bundle next to it.
const MAKER = 'dist/gas-app-maker.html';
let maker = read('previews/app-maker.html');
const swap = (needle, replacement, label) => { maker = replaceOnce(maker, needle, replacement, label + ' (previews/app-maker.html)'); };
swap('<!doctype html>', '<!doctype html>\n<!-- GENERATED by tools/build-standalone.mjs from previews/app-maker.html, project.js, brief.js, planner.js and the catalog data. Do not edit; rebuild instead. -->', 'doctype');
swap('<link rel="icon" href="assets/icon.svg" type="image/svg+xml">', `<link rel="icon" href="${icon}" type="image/svg+xml">`, 'icon link');
swap('<img src="assets/icon.svg" alt="">', `<img src="${icon}" alt="">`, 'brand image');
swap('class="pv-brand" href="app-maker.html"', 'class="pv-brand" href="#"', 'brand link');
swap('data-catalog="index.html"', 'data-catalog="gas-kit-standalone.html#components"', 'catalog attribute');
swap('<a class="btn btn-ghost btn-sm" href="index.html">', '<a class="btn btn-ghost btn-sm" href="gas-kit-standalone.html#components">', 'catalog link');
swap('<link rel="stylesheet" href="../mockups/shared/ui.css">', '<style>\n' + shared['ui.css'] + '</style>', 'ui.css link');
swap('<link rel="stylesheet" href="styles.css">', '<style>\n' + inlineSafe('previews/styles.css', read('previews/styles.css'), 'style') + '</style>', 'styles.css link');
swap('<script src="../mockups/shared/ui.js"></script>', '<script>\n' + shared['ui.js'] + '</script>', 'ui.js script');
swap('<script src="catalog-data.js"></script>', '<script>\nwindow.GAS_CATALOG = ' + safeJson({ verified: catalog.verified, planner: catalog.planner }) + ';\n</script>', 'catalog-data.js script');
for (const f of ['planner.js', 'brief.js', 'page-preview.js', 'preview.js', 'project.js']) swap('<script src="' + f + '"></script>', '<script>\n' + inlineSafe('previews/' + f, read('previews/' + f), 'script') + '</script>', f + ' script');
noLeftovers(maker, /^href="gas-kit-standalone\.html#components"$/);

// ------------------------------------------------------------ write / check
let stale = false;
for (const [file, page, summary] of [
  [OUT, html, () => `${Object.keys(mockups).length} mockups · ${catalog.components.length} components · ${Object.keys(docs).length} docs`],
  [MAKER, maker, () => `${catalog.planner.blueprints.length} blueprints · ${catalog.planner.pages.length} pages`]
]) {
  const current = exists(file) ? read(file) : null;
  if (CHECK) {
    if (current !== page) { console.error(`${file} is missing or stale (run node tools/build-standalone.mjs)`); stale = true; } else console.log(`${file} is up to date`);
  } else {
    fs.mkdirSync(rel('dist'), { recursive: true });
    if (current !== page) fs.writeFileSync(rel(file), page);
    console.log(`${current === page ? 'unchanged' : 'wrote'} ${file}: ${(Buffer.byteLength(page) / 1024).toFixed(0)} KB · ${summary()}`);
  }
}
if (stale) process.exit(1);
