// Tests for shared modules (shared/, tools/validate/lib/shared.mjs, tools/sync-shared.mjs) on a throwaway repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { sections, core, checkShared, syncShared, styleBlock, putStyleBlock, appsWithoutStyles, appsWithoutSkin, skinUse, skinsOf } from '../validate/lib/shared.mjs';
import { main as syncMain } from '../sync-shared.mjs';
import { run as validate } from '../validate/cli.mjs';
import { affectedApps } from '../validate/lib/schema.mjs';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const RULE = '// ' + '='.repeat(76);
const banner = (name) => `${RULE}\n// MODULE: ${name}.gs\n${RULE}\n`;
const SHARED_A = '/** A — shared. */\nfunction a_() {\n  return 1;\n}\n';
const SHARED_B = 'function b_() {\n  return 2;\n}\n';

/** two-file app (Code.gs sections), multi-file app (src/A.gs), and an app that uses no shared modules. */
function repo({ eol = '\n' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-'));
  const code = '/** Code.gs */\n\n' + banner('Config') + '\nconst APP = {};\n\n' + banner('A') + '\n' + SHARED_A + '\n' + banner('Own') + '\nfunction own() {}\n';
  const files = {
    'deployment/manifests/apps.json': JSON.stringify({
      apps: {
        one: { path: 'apps/one', srcDir: 'src', sharedPaths: ['shared/kit/core/'] },
        two: { path: 'apps/two', srcDir: 'src', sharedPaths: ['shared/kit/core/A.gs'] },
        three: { path: 'apps/three', srcDir: 'src', sharedPaths: [] },
      },
    }),
    'shared/kit/core/A.gs': SHARED_A,
    'shared/kit/optional/B.gs': SHARED_B,
    'apps/one/src/Code.gs': code.split('\n').join(eol),
    'apps/two/src/Code.gs': 'function main() { return a_(); }\n',
    'apps/two/src/A.gs': SHARED_A,
    'apps/three/src/Code.gs': '// MODULE: A.gs is mentioned in a comment only\nfunction other() {}\n',
  };
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const write = (root, rel, text) => fs.writeFileSync(path.join(root, rel), text);
const manifestOf = (root) => JSON.parse(read(root, 'deployment/manifests/apps.json'));

test('sections: finds banner-framed modules and ignores a MODULE line without rules', () => {
  const text = read(repo(), 'apps/one/src/Code.gs');
  assert.deepEqual(sections(text).map((s) => s.name), ['Config', 'A', 'Own']);
  assert.deepEqual(sections('// MODULE: A.gs\nfunction x() {}\n'), []);
  assert.equal(core('\n\n  x\n\n\n'), '  x', 'core keeps indentation, drops blank lines around the code');
});

test('checkShared: identical copies pass; an edited copy, a missing module and an unlisted copy are reported', () => {
  const root = repo();
  let res = checkShared(root, manifestOf(root));
  assert.deepEqual([res.problems, res.drift], [[], []]);
  assert.deepEqual(res.unused, ['shared/kit/optional/B.gs']);

  write(root, 'apps/one/src/Code.gs', read(root, 'apps/one/src/Code.gs').replace('return 1;', 'return 42;'));
  write(root, 'apps/two/src/A.gs', SHARED_A.replace('shared', 'edited'));
  res = checkShared(root, manifestOf(root));
  assert.deepEqual(res.drift.map((d) => [d.app, d.name, d.file]), [['one', 'A', 'apps/one/src/Code.gs'], ['two', 'A', 'apps/two/src/A.gs']]);

  const m = manifestOf(root);
  m.apps.two.sharedPaths.push('shared/kit/optional/B.gs'); // listed, but the app has no B
  m.apps.three.sharedPaths.push('shared/kit/optional/B.gs');
  write(root, 'apps/three/src/A.gs', SHARED_A); // three has its own A without listing the shared one
  res = checkShared(root, m);
  assert.ok(res.problems.some((p) => p.where === 'two' && /uses shared\/kit\/optional\/B\.gs but has neither/.test(p.message)), JSON.stringify(res.problems));
  assert.ok(res.problems.some((p) => p.where === 'three' && /own A module, but shared\/kit\/core\/A\.gs is a shared module/.test(p.message)), JSON.stringify(res.problems));
});

test('syncShared: rewrites only the differing module, keeping CRLF line endings and the rest of the file byte for byte', () => {
  const root = repo({ eol: '\r\n' });
  const before = read(root, 'apps/one/src/Code.gs');
  write(root, 'apps/one/src/Code.gs', before.replace('return 1;', 'return 42;'));
  write(root, 'apps/two/src/A.gs', 'function a_() { return 0; }\n');
  const res = syncShared(root, manifestOf(root));
  assert.deepEqual(res.written.map((w) => [w.app, w.file, w.modules]), [['one', 'apps/one/src/Code.gs', ['A']], ['two', 'apps/two/src/A.gs', ['A']]]);
  assert.equal(read(root, 'apps/one/src/Code.gs'), before, 'Back to the original bytes, CRLF included');
  assert.equal(read(root, 'apps/two/src/A.gs'), SHARED_A);
  assert.deepEqual(syncShared(root, manifestOf(root)).written, [], 'A second run changes nothing');
});

test('sync CLI: --check exits 1 on a difference; --from promotes one app\'s edit to every app; it refuses to overwrite other edits', () => {
  const root = repo();
  const out = [];
  const log = (s) => out.push(s);
  assert.equal(syncMain(['--check'], log, root), 0);

  write(root, 'apps/one/src/Code.gs', read(root, 'apps/one/src/Code.gs').replace('return 1;', 'return 7;'));
  assert.equal(syncMain(['--check'], log, root), 1);
  assert.match(out.join('\n'), /differs: apps\/one\/src\/Code\.gs \(A\)/);

  write(root, 'apps/two/src/A.gs', SHARED_A.replace('return 1;', 'return 9;'));
  assert.equal(syncMain(['--from', 'one'], log, root), 1, 'two has its own edit: refuse');
  assert.match(out.join('\n'), /Other apps have edits of their own/);
  assert.equal(read(root, 'shared/kit/core/A.gs'), SHARED_A, 'Nothing changed');

  write(root, 'apps/two/src/A.gs', SHARED_A);
  assert.equal(syncMain(['--from', 'one'], log, root), 0);
  assert.match(read(root, 'shared/kit/core/A.gs'), /return 7;/, 'shared/ now holds the edit');
  assert.match(read(root, 'apps/two/src/A.gs'), /return 7;/, 'and the other app got it');
  assert.equal(syncMain(['--check'], log, root), 0);
  assert.equal(syncMain(['--from'], log, root), 2);
});

test('npm run validate: the "shared" check fails on a hand-edited copy and names the fix', () => {
  const root = repo();
  const out = [];
  assert.equal(validate(['shared', '--root', root], (s) => out.push(s)), 0, out.join('\n'));
  write(root, 'apps/one/src/Code.gs', read(root, 'apps/one/src/Code.gs').replace('return 1;', 'return 3;'));
  out.length = 0;
  assert.equal(validate(['shared', '--root', root], (s) => out.push(s)), 1);
  assert.match(out.join('\n'), /apps\/one\/src\/Code\.gs: its A module differs from shared\/kit\/core\/A\.gs/);
  assert.match(out.join('\n'), /npm run shared:sync -- --from one/);
});

test('a change to a shared module affects exactly the apps that list it', () => {
  const m = manifestOf(repo());
  assert.deepEqual(affectedApps(m, ['shared/kit/core/A.gs']).apps.sort(), ['one', 'two']);
  assert.deepEqual(affectedApps(m, ['shared/kit/optional/B.gs']).apps, []);
});

// ---- The shared look: shared/ui/*.css, kept as a marked block in each app's src/Index.html.

const THEME = ':root { --ak-brand: var(--primary); }\n.card { border-radius: 16px; }\n';
const PAGE = '<!DOCTYPE html>\n<html>\n<head>\n<style>\n.card { border-radius: 4px; }\n</style>\n</head>\n<body>\n<div class="card"></div>\n</body>\n</html>\n';

/** The repo() above plus a stylesheet: app one lists it (through the folder), app two does not. */
function styledRepo({ eol = '\n' } = {}) {
  const root = repo();
  const m = manifestOf(root);
  m.apps.one.sharedPaths.push('shared/ui/');
  write(root, 'deployment/manifests/apps.json', JSON.stringify(m));
  fs.mkdirSync(path.join(root, 'shared/ui'), { recursive: true });
  write(root, 'shared/ui/theme.css', THEME);
  write(root, 'apps/one/src/Index.html', PAGE.split('\n').join(eol));
  write(root, 'apps/two/src/Index.html', PAGE);
  return root;
}

test('shared look: a listed stylesheet that is missing from the page is a difference; sync adds it before </head>', () => {
  const root = styledRepo({ eol: '\r\n' });
  let res = checkShared(root, manifestOf(root));
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.drift.map((d) => [d.app, d.name, d.file, d.kind, d.missing]), [['one', 'ui/theme.css', 'apps/one/src/Index.html', 'style', true]]);

  const written = syncShared(root, manifestOf(root)).written;
  assert.deepEqual(written.map((w) => [w.app, w.file, w.modules]), [['one', 'apps/one/src/Index.html', ['ui/theme.css']]]);
  const page = read(root, 'apps/one/src/Index.html');
  assert.ok(!/[^\r]\n/.test(page), 'CRLF line endings kept on every line');
  const lf = page.replace(/\r\n/g, '\n');
  assert.ok(lf.indexOf('</style>\n<!-- SHARED: ui/theme.css') > lf.indexOf('border-radius: 4px'), 'after the app\'s own <style>, so it wins at equal specificity');
  assert.match(lf, /<!-- SHARED: ui\/theme\.css \(edit shared\/ui\/theme\.css, then run: npm run shared:sync\) -->\n<style id="akc-theme">\n:root \{ --ak-brand: var\(--primary\); \}\n\.card \{ border-radius: 16px; \}\n<\/style>\n<!-- \/SHARED: ui\/theme\.css -->\n<\/head>/);
  assert.equal(core(styleBlock(page, 'shared/ui/theme.css').css), core(THEME));

  res = checkShared(root, manifestOf(root));
  assert.deepEqual([res.problems, res.drift], [[], []]);
  assert.deepEqual(syncShared(root, manifestOf(root)).written, [], 'A second run changes nothing');
  assert.equal(read(root, 'apps/two/src/Index.html'), PAGE, 'An app that does not list it is left alone');
});

test('shared look: an edited block is reported and put back; --from promotes it; an unlisted block is a problem', () => {
  const root = styledRepo();
  syncShared(root, manifestOf(root));
  const synced = read(root, 'apps/one/src/Index.html');

  write(root, 'apps/one/src/Index.html', synced.replace('border-radius: 16px', 'border-radius: 99px'));
  const out = [];
  assert.equal(validate(['shared', '--root', root], (s) => out.push(s)), 1);
  assert.match(out.join('\n'), /apps\/one\/src\/Index\.html: its "ui\/theme\.css" block differs from shared\/ui\/theme\.css/);
  syncShared(root, manifestOf(root));
  assert.equal(read(root, 'apps/one/src/Index.html'), synced, 'The hand edit is undone');

  write(root, 'apps/one/src/Index.html', synced.replace('border-radius: 16px', 'border-radius: 20px'));
  assert.equal(syncMain(['--from', 'one', '--no-preview'], () => {}, root), 0);
  assert.match(read(root, 'shared/ui/theme.css'), /border-radius: 20px/, 'shared/ now holds the edit');

  // A page that carries the block without listing the stylesheet would miss every later change.
  write(root, 'apps/two/src/Index.html', putStyleBlock(PAGE, 'shared/ui/theme.css', THEME));
  const res = checkShared(root, manifestOf(root));
  assert.ok(res.problems.some((p) => p.where === 'two' && /has the ui\/theme\.css block, but the app does not list shared\/ui\/theme\.css/.test(p.message)), JSON.stringify(res.problems));
});

test('shared look: a stylesheet change affects exactly the apps that list it; kit apps without it are named', () => {
  const root = styledRepo();
  const m = manifestOf(root);
  assert.deepEqual(affectedApps(m, ['shared/ui/theme.css']).apps, ['one']);
  assert.deepEqual(appsWithoutStyles(root, m), [], 'App two lists one module file, not the kit folder: not a kit app');
  m.apps.two.sharedPaths.push('shared/kit/core/');
  assert.deepEqual(appsWithoutStyles(root, m), [{ app: 'two', rel: 'shared/ui/theme.css' }]);
});

// ---- Identities: shared/ui/skins/<name>.css, one per kind of business, after the theme.

const SKIN_A = '.kpi { border-radius: 0; }\n';
const SKIN_B = '.kpi { border-radius: 30px; }\n';

function setPaths(root, app, paths) {
  const m = manifestOf(root);
  m.apps[app].sharedPaths = paths;
  write(root, 'deployment/manifests/apps.json', JSON.stringify(m));
}
/** styledRepo() plus two identities. App one lists the kit, `skins` (on purpose before the theme folder), the theme. */
function skinnedRepo(skins) {
  const root = styledRepo();
  fs.mkdirSync(path.join(root, 'shared/ui/skins'), { recursive: true });
  write(root, 'shared/ui/skins/a.css', SKIN_A);
  write(root, 'shared/ui/skins/b.css', SKIN_B);
  setPaths(root, 'one', ['shared/kit/core/', ...skins, 'shared/ui/']);
  return root;
}

test('identities: the block comes after the theme whatever the order in sharedPaths; the theme folder never pulls one in', () => {
  const root = skinnedRepo(['shared/ui/skins/a.css']);
  syncShared(root, manifestOf(root));
  const page = read(root, 'apps/one/src/Index.html');
  const theme = styleBlock(page, 'shared/ui/theme.css');
  const skin = styleBlock(page, 'shared/ui/skins/a.css');
  assert.ok(theme && skin, 'both blocks are written');
  assert.ok(skin.start > theme.end, 'the identity comes after the theme, so it wins at equal specificity');
  assert.match(page, /<style id="akc-a">/);
  assert.equal(styleBlock(page, 'shared/ui/skins/b.css'), null, 'a folder entry (shared/ui/) does not include shared/ui/skins/');
  assert.deepEqual(checkShared(root, manifestOf(root)).problems, []);
  assert.deepEqual(skinsOf(root, manifestOf(root).apps.one), ['shared/ui/skins/a.css']);
  assert.deepEqual(skinUse(root, manifestOf(root)), { 'shared/ui/skins/a.css': ['one'], 'shared/ui/skins/b.css': [] });
});

test('identities: switching removes the old block; two at once is a problem; an app without one is named', () => {
  const root = skinnedRepo(['shared/ui/skins/a.css']);
  syncShared(root, manifestOf(root));
  setPaths(root, 'one', ['shared/kit/core/', 'shared/ui/', 'shared/ui/skins/b.css']);
  const res = checkShared(root, manifestOf(root));
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.drift.map((d) => [d.name, !!d.missing, !!d.extra]).sort(), [['ui/skins/a.css', false, true], ['ui/skins/b.css', true, false]]);
  const out = [];
  assert.equal(validate(['shared', '--root', root], (s) => out.push(s)), 1);
  assert.match(out.join('\n'), /still has the "ui\/skins\/a\.css" identity block, but the app no longer lists shared\/ui\/skins\/a\.css/);
  syncShared(root, manifestOf(root));
  const page = read(root, 'apps/one/src/Index.html');
  assert.equal(styleBlock(page, 'shared/ui/skins/a.css'), null, 'the old identity is gone');
  assert.ok(styleBlock(page, 'shared/ui/skins/b.css'), 'the new one is in');
  assert.equal((page.match(/<!-- SHARED: ui\/skins\//g) || []).length, 1, 'one identity block');
  assert.deepEqual([checkShared(root, manifestOf(root)).drift, syncShared(root, manifestOf(root)).written], [[], []], 'nothing left to do');

  setPaths(root, 'one', ['shared/kit/core/', 'shared/ui/', 'shared/ui/skins/a.css', 'shared/ui/skins/b.css']);
  assert.ok(checkShared(root, manifestOf(root)).problems.some((p) => p.where === 'one' && /lists 2 identities \(a\.css, b\.css\): an app has exactly one/.test(p.message)));

  setPaths(root, 'one', ['shared/kit/core/', 'shared/ui/']);
  assert.deepEqual(appsWithoutSkin(root, manifestOf(root)), ['one']);
  const notes = [];
  validate(['shared', '--root', root], (s) => notes.push(s));
  assert.match(notes.join('\n'), /apps\/one: has the shared look but no identity, so it looks like every other app/);
});

test('shared look guards: a pasted second copy, an own <style> after the look, and an identity above the theme are problems', () => {
  const root = skinnedRepo(['shared/ui/skins/a.css']);
  syncShared(root, manifestOf(root));
  const good = read(root, 'apps/one/src/Index.html');
  const problemsFor = (text) => {
    write(root, 'apps/one/src/Index.html', text);
    return checkShared(root, manifestOf(root)).problems.filter((p) => p.where === 'one').map((p) => p.message);
  };
  assert.deepEqual(problemsFor(good), []);

  // A hand-pasted copy is never updated, and an own <style> after the look silently wins over it.
  const stray = good.replace('<head>\n', '<head>\n<!-- SHARED: ui/theme.css -->\n<style>\n.old { color: red; }\n</style>\n<!-- /SHARED: ui/theme.css -->\n');
  assert.ok(problemsFor(stray).some((m) => /has 2 copies of the ui\/theme\.css block/.test(m)), 'a second copy');
  const late = good.replace('</head>', '<style>\n.card { border-radius: 2px; }\n</style>\n</head>');
  assert.ok(problemsFor(late).some((m) => /has a <style> of its own after the shared look/.test(m)), 'an own style after the look');

  // The identity above the theme: the theme would win.
  const t = styleBlock(good, 'shared/ui/theme.css');
  const s = styleBlock(good, 'shared/ui/skins/a.css');
  const swapped = good.slice(0, t.start) + good.slice(s.start, s.end) + '\n' + good.slice(t.start, s.start) + good.slice(s.end);
  assert.deepEqual(problemsFor(swapped).filter((m) => /comes before the theme block/.test(m)).length, 1, 'the identity above the theme');
});

test('the real identities: every kit app has exactly one, and each is safe to embed in an Apps Script page', () => {
  const m = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
  const kit = Object.entries(m.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
  assert.ok(kit.length >= 20);
  for (const [id, a] of kit) assert.equal(skinsOf(REPO_ROOT, a).length, 1, id + ' has exactly one identity');
  const skins = Object.keys(skinUse(REPO_ROOT, m));
  assert.ok(skins.length >= 10, 'identities found: ' + skins.length);
  for (const rel of skins) {
    const css = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.ok(!css.includes('<'), rel + ': no angle bracket, not even in a comment (the preview builder looks for tags in the page)');
    assert.ok(!/@import|url\(/i.test(css), rel + ': nothing is loaded from outside the page');
    assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, rel + ': balanced braces');
    assert.match(css, /Identity: [A-Z]+ \(/, rel + ': its header says which businesses it is for');
  }
});

// ---- Shared page scripts: shared/ui/*.js, kept as a marked <script> block just before the page's </body>.

const INBOX = '(function () {\n  window.inboxLoaded = true;\n})();\n';

test('shared page script: listed through the folder, added just before </body>, reported when edited, then put back', () => {
  const root = styledRepo({ eol: '\r\n' });
  write(root, 'shared/ui/inbox.js', INBOX);
  let res = checkShared(root, manifestOf(root));
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.drift.map((d) => [d.app, d.name, d.missing]), [['one', 'ui/theme.css', true], ['one', 'ui/inbox.js', true]]);

  const written = syncShared(root, manifestOf(root)).written;
  assert.deepEqual(written.map((w) => [w.app, w.modules]), [['one', ['ui/theme.css', 'ui/inbox.js']]]);
  const page = read(root, 'apps/one/src/Index.html');
  assert.ok(!/[^\r]\n/.test(page), 'CRLF line endings kept on every line');
  const lf = page.replace(/\r\n/g, '\n');
  assert.match(lf, /<div class="card"><\/div>\n<!-- SHARED: ui\/inbox\.js \(edit shared\/ui\/inbox\.js, then run: npm run shared:sync\) -->\n<script id="akc-inbox">\n\(function \(\) \{\n  window\.inboxLoaded = true;\n\}\)\(\);\n<\/script>\n<!-- \/SHARED: ui\/inbox\.js -->\n<\/body>/, 'after the page markup, before </body>');
  assert.ok(lf.indexOf('<style id="akc-theme">') < lf.indexOf('</head>'), 'the stylesheet still goes in the head');
  assert.equal(core(styleBlock(page, 'shared/ui/inbox.js').css), core(INBOX));
  assert.equal(read(root, 'apps/two/src/Index.html'), PAGE, 'An app that does not list shared/ui/ is left alone');
  assert.deepEqual(syncShared(root, manifestOf(root)).written, [], 'A second run changes nothing');

  write(root, 'apps/one/src/Index.html', page.replace('inboxLoaded = true', 'inboxLoaded = false'));
  const out = [];
  assert.equal(validate(['shared', '--root', root], (s) => out.push(s)), 1);
  assert.match(out.join('\n'), /apps\/one\/src\/Index\.html: its "ui\/inbox\.js" block differs from shared\/ui\/inbox\.js/);
  syncShared(root, manifestOf(root));
  assert.equal(read(root, 'apps/one/src/Index.html'), page, 'The hand edit is undone');
});

test('the real repository: every kit app matches shared/', () => {
  const res = checkShared(REPO_ROOT, manifestOf(REPO_ROOT));
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.drift, []);
});

// The theme derives every colour from the app's brand colour, so white-label branding keeps working, and it
// must never end the <style> element or open an Apps Script scriptlet inside the page template.
test('the real shared look: brand-derived, and safe to embed in an Apps Script page template', () => {
  const css = read(REPO_ROOT, 'shared/ui/theme.css');
  assert.match(css, /--ak-brand: var\(--primary\b/, 'the brand colour comes from the app\'s --primary');
  // No "<" at all, comments included. A comment that said "<body>" once made tools/build-localindex.mjs take it
  // for the page's body tag and put the preview runtime inside the stylesheet: every preview stopped working.
  // It also rules out "</style" (ends the element) and "<?" (an Apps Script scriptlet).
  assert.ok(!css.includes('<'), 'no angle bracket anywhere in the stylesheet: ' + (css.split('\n').find((l) => l.includes('<')) || ''));
  assert.ok(!/@import|url\(\s*['"]?https?:/i.test(css), 'no external requests: the app must look the same offline and behind a firewall');
  const braces = (css.match(/\{/g) || []).length - (css.match(/\}/g) || []).length;
  assert.equal(braces, 0, 'balanced braces');
});

// The inbox script is written into every kit page: the same template rules as the theme, and it must never put
// server text into the page as markup.
test('the real shared page scripts: safe to embed in an Apps Script page template, text only, no outside requests', () => {
  const files = fs.readdirSync(path.join(REPO_ROOT, 'shared/ui')).filter((f) => f.endsWith('.js'));
  assert.ok(files.includes('inbox.js') && files.includes('settings.js'), JSON.stringify(files));
  for (const f of files) {
    const js = read(REPO_ROOT, 'shared/ui/' + f);
    assert.ok(!js.includes('<'), f + ': no less-than character anywhere (it opens a scriptlet in the template, and the preview builder looks for tags): ' + (js.split('\n').find((l) => l.includes('<')) || ''));
    assert.ok(!/\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(js), f + ': server text goes in as text only');
    assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|https?:\/\/[a-z]/i.test(js), f + ': no outside requests: it only calls the app\'s own server through google.script.run');
    assert.match(js, /\.api\(action, payload \|\| \{\}\)/, f + ': it calls the app through the api() entry point, so every route keeps its role check');
    assert.match(js, /^\(function \(\) \{\r?\n  'use strict';\r?\n  if \(window\.AKC_[A-Z]+\) return;/m, f + ': one IIFE that runs once per page');
    // The sync writes this file as <script id="akc-NAME">: an element of the widget with that id would be a duplicate,
    // and getElementById would find the script instead (found 2026-11-15: an opted-out page "had" a settings button).
    const blockId = 'akc-' + f.replace(/\.js$/, '');
    assert.ok(!new RegExp('(\\.id\\s*=|setAttribute\\(\\s*[\'"]id[\'"]\\s*,)\\s*[\'"]' + blockId + '[\'"]').test(js), f + ': never gives an element the id of its own block (' + blockId + ')');
    assert.doesNotThrow(() => new Function(js), f + ': it parses');
  }
});

// "Open app in dialog" is the first thing the owner of a copied template does. Until 2026-11-13 the dialog gave the
// page the branding only: no signed-in user, so pages that check the role told the owner "You do not have access yet",
// and Invoice Manager's template lacked the document engine its page prints.
test('the spreadsheet dialog gives the page the same data as the web app: the signed-in user, time zone and template values', async () => {
  const apps = Object.entries(manifestOf(REPO_ROOT).apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
  assert.ok(apps.length >= 9);
  for (const [id, app] of apps) {
    const lib = path.join(REPO_ROOT, app.path, 'tests', 'lib', 'load-gs.mjs');
    const { loadGs } = await import(pathToFileURL(lib).href);
    const owner = 'owner@example.com';
    const { run, state } = loadGs([path.join(REPO_ROOT, app.path, 'src', 'Code.gs')], { activeUser: () => owner, effectiveUser: () => owner });
    run('setupDatabase()');

    run('doGet({ parameter: {} })');
    const webKeys = Object.keys(state.lastTemplate).filter((k) => typeof state.lastTemplate[k] !== 'function').sort();
    const web = JSON.parse(state.lastTemplate.bootJson);

    run('showDialog()');
    assert.ok(state.dialog, `${id}: the dialog opened`);
    const dialogKeys = Object.keys(state.lastTemplate).filter((k) => typeof state.lastTemplate[k] !== 'function').sort();
    const boot = JSON.parse(state.lastTemplate.bootJson);
    assert.deepEqual(boot.user, { email: owner, role: 'admin' }, `${id}: the dialog knows who opened it`);
    assert.equal(boot.page, 'Dialog');
    assert.ok(boot.timeZone, `${id}: the dialog has the business time zone`);
    assert.deepEqual(Object.keys(boot).filter((k) => k !== 'minRole').sort(), Object.keys(web).filter((k) => k !== 'minRole').sort(), `${id}: same boot fields as the web app`);
    assert.deepEqual(dialogKeys, webKeys, `${id}: the dialog template is given every value the web app template is`);
  }
});

// Before WebApp.gs was shared, five apps' menus offered "Open app sidebar", which opens a Sidebar.html none of them has.
test('the shared spreadsheet menu only calls functions every kit app has, and opens no page an app lacks', () => {
  const web = read(REPO_ROOT, 'shared/kit/core/WebApp.gs');
  const start = web.indexOf('function onOpen()');
  const onOpen = web.slice(start, web.indexOf('\n}\n', start));
  const fns = [...onOpen.matchAll(/addItem\('[^']*', '([A-Za-z0-9_]+)'\)/g)].map((m) => m[1]);
  assert.ok(fns.length >= 4, 'menu items found: ' + fns.join(', '));
  const apps = Object.entries(manifestOf(REPO_ROOT).apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
  assert.ok(apps.length >= 9, 'the original kit apps and the registered template apps use the shared menu');
  for (const [id, app] of apps) {
    const code = read(REPO_ROOT, `${app.path}/src/Code.gs`);
    for (const fn of fns) assert.match(code, new RegExp('^function ' + fn + '\\(', 'm'), `${id}: the menu calls ${fn}(), which it does not define`);
    assert.match(code, /^ {2}MENU_LABEL: '[^']+',/m, `${id}: APP.MENU_LABEL names the spreadsheet menu`);
    assert.match(code, /^const PAGES = \{/m, `${id}: PAGES (its own pages) is defined in its Config section`);
    if (fns.includes('showSidebar')) assert.ok(fs.existsSync(path.join(REPO_ROOT, app.path, 'src', 'Sidebar.html')), `${id}: the menu opens Sidebar.html, which it lacks`);
  }
});
