// Shared code (shared/): one source for the framework modules and the visual theme that several apps use.
//
// An app lists what it uses in its manifest sharedPaths (a folder = every .gs, .css and .js file in it), so a change
// to a shared file tests exactly the apps that use it (tools/validate/changed-apps.mjs).
//
// Modules (.gs). In the app, each shared module is either
//   - a section of src/Code.gs between `// MODULE: <Name>.gs` banners (the two-file layout), or
//   - a file src/<Name>.gs (the multi-file layout).
//
// Stylesheets (.css, e.g. shared/ui/theme.css: the look every kit app shares). In the app, a shared stylesheet is
// a block in src/Index.html, just before </head> so it comes after the app's own <style>:
//   <!-- SHARED: ui/theme.css (edit shared/ui/theme.css, then run: npm run shared:sync) -->
//   <style id="akc-theme"> … </style>
//   <!-- /SHARED: ui/theme.css -->
//
// Page scripts (.js, e.g. shared/ui/inbox.js: the in-app notification inbox). In the app, a shared script is a block
// in src/Index.html, just before </body>, so the page's own markup exists when it runs:
//   <!-- SHARED: ui/inbox.js (edit shared/ui/inbox.js, then run: npm run shared:sync) -->
//   <script id="akc-inbox"> … </script>
//   <!-- /SHARED: ui/inbox.js -->
// Stylesheets and page scripts are both "page files": the same checks and sync apply to them.
//
// Identities (shared/ui/skins/<name>.css): the theme gives every app the same quality; an identity makes an app
// look like its own kind of business (a clinic, a court diary, a workshop). An app lists exactly ONE of them, by
// file (a folder entry such as "shared/ui/" never includes sub-folders), and its block comes after the theme's.
//
// Apps Script cannot import code from another project at build time, so every app keeps a complete copy
// (that is what gets pushed and released). This file keeps those copies identical to shared/:
// checkShared() finds differences (npm run validate), syncShared() rewrites the copies (npm run shared:sync).
import fs from 'node:fs';
import path from 'node:path';
import { toPosix } from './core.mjs';

export const SHARED_DIR = 'shared/';
/** One stylesheet per kind of business. A kit app lists exactly one of them (by file) in sharedPaths. */
export const SKINS_DIR = 'shared/ui/skins/';
export const isSkin = (rel) => rel.startsWith(SKINS_DIR);
/** The page that holds an app's copies of the shared stylesheets. */
export const PAGE_FILE = 'Index.html';

const BANNER_RULE = /^\/\/ =+\s*$/;
const BANNER_NAME = /^\/\/ MODULE: ([A-Za-z0-9_]+)\.gs\b/;

const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');
const toLf = (text) => text.replace(/\r\n/g, '\n');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The module's code without leading/trailing blank lines: what must match between copies. */
export function core(text) {
  return toLf(text).replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '');
}

/** Shared files with extension `ext` that an app uses: [{ name, rel }] from its sharedPaths entries under shared/. */
function sharedFilesOf(root, app, ext) {
  const out = [];
  for (const p of (app && app.sharedPaths) || []) {
    if (typeof p !== 'string' || !p.startsWith(SHARED_DIR)) continue;
    const abs = path.join(root, p);
    if (!fs.existsSync(abs)) continue; // the manifest check reports missing paths
    const files = fs.statSync(abs).isDirectory()
      ? fs.readdirSync(abs).filter((f) => f.endsWith(ext)).sort().map((f) => toPosix(path.join(p, f)))
      : p.endsWith(ext) ? [p] : [];
    for (const rel of files) if (!out.some((m) => m.rel === rel)) out.push({ name: path.basename(rel, ext), rel });
  }
  return out;
}

/** Every file with extension `ext` under shared/: [{ name, rel }]. */
function allSharedFiles(root, ext) {
  const out = [];
  const walk = (rel) => {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) return;
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const child = toPosix(path.join(rel, e.name));
      if (e.isDirectory()) walk(child);
      else if (e.name.endsWith(ext)) out.push({ name: path.basename(e.name, ext), rel: child });
    }
  };
  walk(SHARED_DIR.replace(/\/$/, ''));
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

/** Shared module files an app uses: [{ name, rel }] from its sharedPaths entries under shared/. */
export function sharedModulesOf(root, app) {
  return sharedFilesOf(root, app, '.gs');
}

/** Every .gs file under shared/: [{ name, rel }]. */
export function allSharedModules(root) {
  return allSharedFiles(root, '.gs');
}

/**
 * Shared stylesheets an app uses: [{ name, rel }] from its sharedPaths entries under shared/. Identities come
 * last, whatever the order in sharedPaths: a later block wins, and an identity is meant to win over the theme.
 */
export function sharedStylesOf(root, app) {
  return sharedFilesOf(root, app, '.css').sort((a, b) => Number(isSkin(a.rel)) - Number(isSkin(b.rel)));
}

/** The identities an app lists (it should be exactly one): [rel]. */
export function skinsOf(root, app) {
  return sharedStylesOf(root, app).filter((s) => isSkin(s.rel)).map((s) => s.rel);
}

/** Every .css file under shared/: [{ name, rel }]. */
export function allSharedStyles(root) {
  return allSharedFiles(root, '.css');
}

/** Shared page files an app uses (stylesheets in sharedStylesOf order, then page scripts): [{ name, rel }]. */
export function sharedPageFilesOf(root, app) {
  return [...sharedStylesOf(root, app), ...sharedFilesOf(root, app, '.js')];
}

/** Every page file (.css or .js) under shared/: [{ name, rel }]. */
export function allSharedPageFiles(root) {
  return [...allSharedFiles(root, '.css'), ...allSharedFiles(root, '.js')];
}

/**
 * The `// MODULE: <Name>.gs` sections of a Code.gs: [{ name, from, to }] as LF line indexes; the body is lines
 * [from, to). A banner is the MODULE line with a `// ====` rule on the line before and after it.
 */
export function sections(text) {
  const lines = toLf(text).split('\n');
  const found = [];
  for (let i = 1; i < lines.length - 1; i++) {
    const m = BANNER_NAME.exec(lines[i]);
    if (m && BANNER_RULE.test(lines[i - 1]) && BANNER_RULE.test(lines[i + 1])) found.push({ name: m[1], banner: i - 1, from: i + 2 });
  }
  return found.map((s, k) => ({ name: s.name, from: s.from, to: k + 1 < found.length ? found[k + 1].banner : lines.length }));
}

/** Replaces one section's code with `newCore`, keeping its surrounding blank lines and the file's line endings. */
export function replaceSection(text, section, newCore) {
  const eol = eolOf(text);
  const lines = toLf(text).split('\n');
  const body = lines.slice(section.from, section.to);
  let lead = 0;
  while (lead < body.length && !body[lead].trim()) lead++;
  let trail = 0;
  while (trail < body.length - lead && !body[body.length - 1 - trail].trim()) trail++;
  const next = [...lines.slice(0, section.from), ...body.slice(0, lead), ...toLf(newCore).split('\n'), ...body.slice(body.length - trail), ...lines.slice(section.to)];
  return next.join('\n').split('\n').join(eol);
}

// ---------------------------------------------------------------- stylesheets

/** 'shared/ui/theme.css' → 'ui/theme.css': how the block names its source. */
export const styleKey = (rel) => rel.slice(SHARED_DIR.length);
/** 'shared/ui/theme.css' → 'akc-theme', 'shared/ui/inbox.js' → 'akc-inbox': the id of the element. */
export const styleId = (rel) => 'akc-' + path.basename(rel).replace(/\.(css|js)$/, '');
/** The element a page file is written as: <style> for a stylesheet, <script> for a page script. */
const blockTag = (rel) => (rel.endsWith('.js') ? 'script' : 'style');

/**
 * The page's copy of a shared page file: { start, end, css } (offsets in the LF text; `css` holds the content,
 * a stylesheet's or a script's), or null when it has none.
 */
export function styleBlock(text, rel) {
  const key = escapeRe(styleKey(rel));
  const tag = blockTag(rel);
  const re = new RegExp('<!-- SHARED: ' + key + '(?: [^>]*)?-->\\n<' + tag + ' id="' + escapeRe(styleId(rel)) + '">\\n([\\s\\S]*?)\\n</' + tag + '>\\n<!-- /SHARED: ' + key + ' -->');
  const m = re.exec(toLf(text));
  return m ? { start: m.index, end: m.index + m[0].length, css: m[1] } : null;
}

/** The block as it is written into a page (LF). */
export function renderStyleBlock(rel, css) {
  const key = styleKey(rel);
  const tag = blockTag(rel);
  return `<!-- SHARED: ${key} (edit ${rel}, then run: npm run shared:sync) -->\n<${tag} id="${styleId(rel)}">\n${core(css)}\n</${tag}>\n<!-- /SHARED: ${key} -->`;
}

/**
 * Writes a page file into the page: replaces its block, or adds one. A stylesheet goes just before </head> (after
 * the app's own <style>, so it wins at equal specificity); a page script just before the last </body> (after the
 * page's markup and scripts). Keeps the file's line endings.
 */
export function putStyleBlock(text, rel, css) {
  const eol = eolOf(text);
  const lfText = toLf(text);
  const block = renderStyleBlock(rel, css);
  const found = styleBlock(lfText, rel);
  let next;
  if (found) {
    next = lfText.slice(0, found.start) + block + lfText.slice(found.end);
  } else {
    const end = blockTag(rel) === 'script' ? '</body>' : '</head>';
    const at = blockTag(rel) === 'script' ? lfText.toLowerCase().lastIndexOf(end) : lfText.toLowerCase().indexOf(end);
    if (at < 0) throw new Error(`the page has no ${end} to put ${rel} before`);
    const before = lfText.slice(0, at);
    next = before + (before.endsWith('\n') ? '' : '\n') + block + '\n' + lfText.slice(at);
  }
  return next.split('\n').join(eol);
}

// -------------------------------------------------------------------- modules

/** Where an app keeps a module: { mode: 'file'|'section', file, section? } or null. */
function locate(srcAbs, name, codeText) {
  const file = path.join(srcAbs, name + '.gs');
  const sec = codeText === null ? undefined : sections(codeText).find((s) => s.name === name);
  if (fs.existsSync(file) && name !== 'Code') return { mode: 'file', file, also: !!sec };
  if (sec) return { mode: 'section', file: path.join(srcAbs, 'Code.gs'), section: sec };
  return null;
}

function copyText(loc, codeText) {
  if (loc.mode === 'file') return fs.readFileSync(loc.file, 'utf8');
  return toLf(codeText).split('\n').slice(loc.section.from, loc.section.to).join('\n');
}

const readIfThere = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

/**
 * Compares every app's copies of its shared modules and stylesheets with shared/.
 * @return {{ problems: {where:string, message:string}[],
 *            drift: {app:string, name:string, rel:string, file:string, kind:'module'|'style', missing?:boolean}[],
 *            unused: string[] }}
 */
export function checkShared(root, manifest) {
  const problems = [];
  const drift = [];
  const apps = (manifest && manifest.apps) || {};
  const everyShared = allSharedModules(root);
  const everyPageFile = allSharedPageFiles(root);
  const used = new Set();
  for (const [id, app] of Object.entries(apps)) {
    const mods = sharedModulesOf(root, app);
    const styles = sharedStylesOf(root, app);
    const pageFiles = sharedPageFilesOf(root, app);
    const srcAbs = path.join(root, app.path || '', app.srcDir || 'src');
    const srcRel = toPosix(path.relative(root, srcAbs));
    const pagePath = path.join(srcAbs, PAGE_FILE);
    const pageRel = toPosix(path.relative(root, pagePath));
    const pageText = everyPageFile.length ? readIfThere(pagePath) : null;

    // Page files (stylesheets and scripts): the page's block must equal the shared file. A missing block is a
    // difference too (npm run shared:sync adds it).
    for (const s of pageFiles) {
      used.add(s.rel);
      if (pageText === null) {
        problems.push({ where: `${id}`, message: `uses ${s.rel} but has no ${srcRel}/${PAGE_FILE} to hold it` });
        continue;
      }
      const block = styleBlock(pageText, s.rel);
      if (!block || core(block.css) !== core(fs.readFileSync(path.join(root, s.rel), 'utf8'))) {
        drift.push({ app: id, name: styleKey(s.rel), rel: s.rel, file: pageRel, kind: 'style', missing: !block });
      }
    }
    // A block the app does not list would silently miss every later change to the shared file.
    if (pageText !== null) {
      const listedStyles = new Set(pageFiles.map((s) => s.rel));
      for (const s of everyPageFile) {
        if (listedStyles.has(s.rel) || !styleBlock(pageText, s.rel)) continue;
        // An identity the app no longer lists (it switched to another): the sync removes the old block.
        if (isSkin(s.rel)) drift.push({ app: id, name: styleKey(s.rel), rel: s.rel, file: pageRel, kind: 'style', extra: true });
        else problems.push({ where: `${id}`, message: `${pageRel} has the ${styleKey(s.rel)} block, but the app does not list ${s.rel} in sharedPaths: list it, or remove the block` });
      }
      // The identity must come after the theme: a later block wins at equal specificity.
      const theme = styles.find((s) => !isSkin(s.rel) && styleBlock(pageText, s.rel));
      const themeEnd = theme ? styleBlock(pageText, theme.rel).end : -1;
      for (const s of styles.filter((x) => isSkin(x.rel))) {
        const block = styleBlock(pageText, s.rel);
        if (block && block.start < themeEnd) problems.push({ where: `${id}`, message: `${pageRel}: the ${styleKey(s.rel)} block comes before the theme block, so the theme would win. Delete that block from the page, then run "npm run shared:sync" (it puts it back in the right place)` });
      }
      // One copy of each block, and nothing of the page's own after it inside the head. A hand-pasted second
      // copy never gets updated; an own <style> that comes later wins over the shared look (that is how a page
      // ends up with white numbers on white tiles).
      const lf = toLf(pageText);
      const headEnd = lf.search(/<\/head>/i);
      for (const s of everyPageFile) {
        const marks = lf.split('<!-- SHARED: ' + styleKey(s.rel)).length - 1;
        if (marks > 1) problems.push({ where: `${id}`, message: `${pageRel} has ${marks} copies of the ${styleKey(s.rel)} block: delete the hand-pasted one (the real block starts with <style id="${styleId(s.rel)}">)` });
      }
      const blocks = styles.map((s) => styleBlock(pageText, s.rel)).filter(Boolean);
      if (blocks.length && headEnd > 0) {
        const firstEnd = Math.min(...blocks.map((b) => b.end));
        let rest = lf.slice(firstEnd, headEnd);
        // Every shared block is set aside, listed or not: an identity the app just stopped listing is the sync's to remove.
        for (const b of everyPageFile.filter((s) => s.rel.endsWith('.css')).map((s) => styleBlock(pageText, s.rel)).filter(Boolean)) if (b.start >= firstEnd) rest = rest.replace(lf.slice(b.start, b.end), '');
        if (/<style\b/i.test(rest)) {
          problems.push({ where: `${id}`, message: `${pageRel} has a <style> of its own after the shared look, so its rules win over the theme. Move that <style> above the "<!-- SHARED: …" block: the shared blocks stay last, just before </head>` });
        }
      }
    }
    const skins = styles.filter((s) => isSkin(s.rel));
    if (skins.length > 1) problems.push({ where: `${id}`, message: `lists ${skins.length} identities (${skins.map((s) => path.posix.basename(s.rel)).join(', ')}): an app has exactly one. Keep one ${SKINS_DIR}… entry in its sharedPaths` });

    if (!mods.length) continue; // only apps that use shared modules are checked below
    const codePath = path.join(srcAbs, 'Code.gs');
    const codeText = readIfThere(codePath);
    for (const m of mods) {
      used.add(m.rel);
      const loc = locate(srcAbs, m.name, codeText);
      if (!loc) {
        problems.push({ where: `${id}`, message: `uses ${m.rel} but has neither ${srcRel}/${m.name}.gs nor a "// MODULE: ${m.name}.gs" section in ${srcRel}/Code.gs` });
        continue;
      }
      if (loc.also) problems.push({ where: `${id}`, message: `has ${m.name} twice: ${srcRel}/${m.name}.gs and a section in ${srcRel}/Code.gs` });
      const shared = fs.readFileSync(path.join(root, m.rel), 'utf8');
      if (core(copyText(loc, codeText)) !== core(shared)) drift.push({ app: id, name: m.name, rel: m.rel, file: toPosix(path.relative(root, loc.file)), kind: 'module' });
    }
    // An unlisted module with a shared module's name would silently miss shared fixes.
    const listed = new Set(mods.map((m) => m.name));
    const own = new Set([
      ...(codeText === null ? [] : sections(codeText).map((s) => s.name)),
      ...(fs.existsSync(srcAbs) ? fs.readdirSync(srcAbs).filter((f) => f.endsWith('.gs')).map((f) => path.basename(f, '.gs')) : []),
    ]);
    for (const s of everyShared) {
      if (own.has(s.name) && !listed.has(s.name)) problems.push({ where: `${id}`, message: `has its own ${s.name} module, but ${s.rel} is a shared module: list it in sharedPaths, or rename the app's module` });
    }
  }
  const unused = [...everyShared, ...everyPageFile].filter((s) => !used.has(s.rel)).map((s) => s.rel).sort();
  return { problems, drift, unused };
}

/** Kit apps (they list shared/kit/core/) whose page does not carry a shared stylesheet yet: [{ app, rel }]. */
export function appsWithoutStyles(root, manifest) {
  const out = [];
  const everyStyle = allSharedStyles(root);
  for (const [id, app] of Object.entries((manifest && manifest.apps) || {})) {
    if (!((app.sharedPaths || []).includes(SHARED_DIR + 'kit/core/'))) continue;
    if (!fs.existsSync(path.join(root, app.path || '', app.srcDir || 'src', PAGE_FILE))) continue;
    const listed = new Set(sharedStylesOf(root, app).map((s) => s.rel));
    for (const s of everyStyle) if (!isSkin(s.rel) && !listed.has(s.rel)) out.push({ app: id, rel: s.rel });
  }
  return out;
}

/** Kit apps that have the shared look but no identity yet (they all look alike): [appId]. */
export function appsWithoutSkin(root, manifest) {
  const out = [];
  if (!allSharedStyles(root).some((s) => isSkin(s.rel))) return out;
  for (const [id, app] of Object.entries((manifest && manifest.apps) || {})) {
    if (!((app.sharedPaths || []).includes(SHARED_DIR + 'kit/core/'))) continue;
    const styles = sharedStylesOf(root, app);
    if (styles.length && !styles.some((s) => isSkin(s.rel))) out.push(id);
  }
  return out;
}

/** Which apps use each identity: { 'shared/ui/skins/x.css': [appId] }. */
export function skinUse(root, manifest) {
  const use = {};
  for (const s of allSharedStyles(root)) if (isSkin(s.rel)) use[s.rel] = [];
  for (const [id, app] of Object.entries((manifest && manifest.apps) || {})) for (const rel of skinsOf(root, app)) (use[rel] = use[rel] || []).push(id);
  return use;
}

/** The "shared" check of npm run validate. */
export function checkSharedModules(ctx, r) {
  if (!ctx.manifest) return;
  const { problems, drift, unused } = checkShared(ctx.root, ctx.manifest);
  for (const p of problems) r.error('shared', p.where, p.message);
  for (const d of drift) {
    if (d.kind === 'style' && d.extra) {
      r.error('shared', d.file, `still has the "${d.name}" identity block, but the app no longer lists ${d.rel}. Run "npm run shared:sync" to remove it.`);
      continue;
    }
    if (d.kind === 'style') {
      r.error('shared', d.file, d.missing
        ? `the app lists ${d.rel}, but its page has no "${d.name}" block yet. Run "npm run shared:sync" to add it.`
        : `its "${d.name}" block differs from ${d.rel}. Shared page files (the look, the inbox) are edited in ${d.rel}, then "npm run shared:sync" updates every app. ` +
          `To make this app's edited copy the shared version instead: npm run shared:sync -- --from ${d.app}`);
      continue;
    }
    r.error('shared', d.file, `its ${d.name} module differs from ${d.rel}. Shared modules are edited in shared/, then "npm run shared:sync" updates every app. ` +
      `To make this app's edited copy the shared version instead: npm run shared:sync -- --from ${d.app}`);
  }
  for (const u of unused) r.notice('shared', u, 'not used by any app (no sharedPaths entry lists it)');
  for (const m of appsWithoutStyles(ctx.root, ctx.manifest)) {
    r.notice('shared', `apps/${m.app}`, `a kit app without the shared look: add "${path.posix.dirname(m.rel)}/" to its sharedPaths in deployment/manifests/apps.json, then run "npm run shared:sync"`);
  }
  for (const id of appsWithoutSkin(ctx.root, ctx.manifest)) {
    r.notice('shared', `apps/${id}`, `has the shared look but no identity, so it looks like every other app: add one "${SKINS_DIR}NAME.css" to its sharedPaths (see shared/README.md), then run "npm run shared:sync"`);
  }
}

/**
 * Rewrites app copies from shared/. With `from` (an app id), that app's differing copies first become the shared
 * version. Returns { promoted: [rel], written: [{ app, file, modules: [name] }] }. `dryRun` writes nothing.
 */
export function syncShared(root, manifest, { from = null, dryRun = false } = {}) {
  const apps = (manifest && manifest.apps) || {};
  const promoted = [];
  if (from) {
    if (!apps[from]) throw new Error(`Unknown app "${from}"`);
    const { drift } = checkShared(root, manifest);
    for (const d of drift.filter((x) => x.app === from)) {
      const app = apps[from];
      const srcAbs = path.join(root, app.path, app.srcDir || 'src');
      if (d.kind === 'style') {
        if (d.missing || d.extra) continue; // nothing in the app to promote: the sync below adds or removes the block
        const block = styleBlock(fs.readFileSync(path.join(srcAbs, PAGE_FILE), 'utf8'), d.rel);
        if (!dryRun) fs.writeFileSync(path.join(root, d.rel), core(block.css) + '\n');
        promoted.push(d.rel);
        continue;
      }
      const codePath = path.join(srcAbs, 'Code.gs');
      const codeText = readIfThere(codePath);
      const loc = locate(srcAbs, d.name, codeText);
      if (!dryRun) fs.writeFileSync(path.join(root, d.rel), core(copyText(loc, codeText)) + '\n');
      promoted.push(d.rel);
    }
  }
  const written = [];
  for (const [id, app] of Object.entries(apps)) {
    const mods = sharedModulesOf(root, app);
    const styles = sharedPageFilesOf(root, app); // stylesheets, then page scripts
    if (!mods.length && !styles.length) continue;
    const srcAbs = path.join(root, app.path || '', app.srcDir || 'src');
    const codePath = path.join(srcAbs, 'Code.gs');
    let codeText = readIfThere(codePath);
    const changedSections = [];
    for (const m of mods) {
      const shared = core(fs.readFileSync(path.join(root, m.rel), 'utf8'));
      const loc = locate(srcAbs, m.name, codeText);
      if (!loc || core(copyText(loc, codeText)) === shared) continue;
      if (loc.mode === 'file') {
        const old = fs.readFileSync(loc.file, 'utf8');
        if (!dryRun) fs.writeFileSync(loc.file, (shared + '\n').split('\n').join(eolOf(old)));
        written.push({ app: id, file: toPosix(path.relative(root, loc.file)), modules: [m.name] });
      } else {
        codeText = replaceSection(codeText, loc.section, shared);
        changedSections.push(m.name);
      }
    }
    if (changedSections.length) {
      if (!dryRun) fs.writeFileSync(codePath, codeText);
      written.push({ app: id, file: toPosix(path.relative(root, codePath)), modules: changedSections });
    }

    const pagePath = path.join(srcAbs, PAGE_FILE);
    let pageText = styles.length ? readIfThere(pagePath) : null;
    if (pageText === null) continue; // no page: checkShared reports it
    const changedStyles = [];
    for (const s of styles) {
      const shared = core(fs.readFileSync(path.join(root, s.rel), 'utf8'));
      const block = styleBlock(pageText, s.rel);
      if (block && core(block.css) === shared) continue;
      pageText = putStyleBlock(pageText, s.rel, shared);
      changedStyles.push(styleKey(s.rel));
    }
    const listedStyles = new Set(styles.map((s) => s.rel));
    for (const s of allSharedStyles(root)) {
      if (!isSkin(s.rel) || listedStyles.has(s.rel)) continue;
      const old = styleBlock(pageText, s.rel);
      if (!old) continue;
      const eol = eolOf(pageText);
      const lf = toLf(pageText);
      pageText = (lf.slice(0, old.start) + lf.slice(old.end).replace(/^\n/, '')).split('\n').join(eol);
      changedStyles.push('removed ' + styleKey(s.rel));
    }
    if (changedStyles.length) {
      if (!dryRun) fs.writeFileSync(pagePath, pageText);
      written.push({ app: id, file: toPosix(path.relative(root, pagePath)), modules: changedStyles });
    }
  }
  return { promoted, written };
}
