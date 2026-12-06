// Every button reaches something real: in each kit app, an inline handler (onclick="fn(…)") calls a function the page
// defines, and a page action (callApi / apiCall / gas / callServer with a literal name) has a route of that name in the
// app's Code.gs. Found on 2026-11-16: Jewellery's metal, payment and gemstone buttons called functions that did not
// exist, and Legal, Jewellery and Garage asked the server for actions it did not have. Static check of the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
const GLOBALS = new Set(['if', 'return', 'event', 'this', 'confirm', 'alert', 'window', 'document', 'history', 'location', 'setTimeout',
  'Number', 'String', 'JSON', 'encodeURIComponent', 'navigator', 'console', 'parseInt', 'parseFloat', 'Math', 'Object', 'Array', 'Promise', 'print']);

function sources(app) {
  const dir = path.join(REPO_ROOT, app.path, 'src');
  const html = fs.readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  return { html, code: fs.readFileSync(path.join(dir, 'Code.gs'), 'utf8') };
}

test('every inline handler calls a function the page defines', () => {
  const dead = [];
  for (const [id, app] of KIT_APPS) {
    const { html } = sources(app);
    const defined = new Set();
    for (const m of html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)) defined.add(m[1]);
    for (const m of html.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) defined.add(m[1]);
    for (const m of html.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) defined.add(m[1]);
    for (const m of html.matchAll(/\bon(?:click|change|input|submit|keyup|keydown)\s*=\s*["']\s*(?:return\s+)?(?:await\s+)?([A-Za-z_$][\w$]*)\s*\(/g)) {
      if (m[1].length > 1 && !GLOBALS.has(m[1]) && !defined.has(m[1])) dead.push(id + ': ' + m[1]);
    }
  }
  assert.deepEqual([...new Set(dead)], [], 'buttons that do nothing when clicked');
});

test('every page action has a server route of that name', () => {
  const missing = [];
  for (const [id, app] of KIT_APPS) {
    const { html, code } = sources(app);
    const routes = new Set([...code.matchAll(/^\s*'([A-Za-z][\w.]*)':\s*\{/gm)].map((m) => m[1]));
    for (const m of html.matchAll(/\b(?:callApi|apiCall|gas|callServer)\(\s*'([A-Za-z][\w.]*)'/g)) {
      if (!routes.has(m[1])) missing.push(id + ': ' + m[1]);
    }
  }
  assert.deepEqual([...new Set(missing)], [], 'actions the server answers with NOT_FOUND');
});

// An edit saved through the generic route must send its changes as `patch`: Api.gs's records.update reads p.patch and
// answers ok with no change when it is missing. Found on 2026-11-20: Property's listing form and Enquiry's product form
// sent `record`, so the page said "saved" while a new price, a GST rate or a withdrawn unit never reached the sheet.
test('every records.update call sends its changes as patch', () => {
  const wrong = [];
  for (const [id, app] of KIT_APPS) {
    const { html } = sources(app);
    for (const m of html.matchAll(/['"]records\.update['"]\s*,\s*\{([\s\S]*?)\}\s*\)/g)) {
      if (!/\bpatch\s*:/.test(m[1])) wrong.push(id + ': {' + m[1].replace(/\s+/g, ' ').slice(0, 80) + '}');
    }
  }
  assert.deepEqual(wrong, [], 'edits the server ignores (the route reads `patch`)');
});
