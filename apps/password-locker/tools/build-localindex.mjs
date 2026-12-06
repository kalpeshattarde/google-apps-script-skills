#!/usr/bin/env node
// Builds apps/password-locker/localindex.html: a double-click local preview that behaves like the live web app.
//   * the real server: every src/*.gs file, run in a fresh execution for each call, on the Google fakes
//     the tests use (tests/lib/gas-fakes.js: Sheets' value rules, Drive, mail, triggers, templates);
//   * the real page: src/Index.html rendered by the real doGet() on every load, shown in an iframe
//     as Apps Script serves it, with google.script.run wired to the server;
//   * a preview bar: Google account, spreadsheet menu, the sheet, mail, Drive & triggers, log, demo, reset.
// (The repo-root tools/build-localindex.mjs builds the other products; it only knows the 2-file layout.)
//
// Usage (from anywhere):
//   node apps/password-locker/tools/build-localindex.mjs           # build
//   node apps/password-locker/tools/build-localindex.mjs --check   # exit 1 if localindex.html is stale
//
// The output is deterministic, so rebuilding unchanged sources changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
export const ROOT = path.resolve(path.dirname(SELF), '..');
const TARGET = path.join(ROOT, 'localindex.html');

// Google services handed to the server code (the names the .gs files use).
const SERVICES = ['SpreadsheetApp', 'PropertiesService', 'CacheService', 'LockService', 'Utilities', 'Session',
  'ScriptApp', 'DriveApp', 'MailApp', 'HtmlService', 'Logger', 'console'];
// Server modules the preview uses directly (demo data).
const INTERNALS = ['Database', 'AuthService', 'CredentialService', 'OfficeAppService', 'SettingsService', 'CryptoService',
  'DepartmentService', 'BackupService', 'AuditService'];

const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const srcFiles = (ext) => fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith(ext)).sort();

/** Every file the output depends on, relative to apps/password-locker/. */
export function inputs() {
  return srcFiles('').map((f) => 'src/' + f).concat([
    'tests/lib/gas-fakes.js', 'tools/localindex/runtime.js', 'tools/localindex/panel.css',
    'tools/build-localindex.mjs', '../../tools/localindex/shims.js'
  ]);
}

export function sourceHash() {
  const h = crypto.createHash('sha256');
  inputs().forEach((rel) => h.update('--' + rel + '--\n' + read(path.join(ROOT, rel))));
  return h.digest('hex');
}

/** Embedded JS must not end its <script> element early or open an HTML comment. */
function scriptSafe(js) {
  return js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

function serverScript() {
  const files = srcFiles('.gs');
  const code = files.map((f) => '/* ===== src/' + f + ' ===== */\n' + read(path.join(ROOT, 'src', f))).join('\n;\n');
  SERVICES.forEach((n) => {
    if (new RegExp('^(?:const|let|class)\\s+' + n + '\\b', 'm').test(code)) throw new Error('src/ declares ' + n + ' at top level');
  });
  const fns = [...code.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]);
  const pick = (names, test) => names.map((n) => '\n    ' + JSON.stringify(n) + ': ' + test(n)).join(',');
  // No 'use strict': Apps Script runs .gs files in sloppy mode unless they opt in.
  return 'window.__PL_SERVER__ = function (' + SERVICES.join(', ') + ') {\n' + code + '\n;return {\n  fns: {' +
    pick(fns, (n) => 'typeof ' + n + " === 'function' ? " + n + ' : undefined') + '\n  },\n  internals: {' +
    pick(INTERNALS, (n) => 'typeof ' + n + " !== 'undefined' ? " + n + ' : undefined') + '\n  }\n};\n};';
}

function htmlFiles() {
  const files = {};
  srcFiles('.html').forEach((f) => { files[f.replace(/\.html$/, '')] = read(path.join(ROOT, 'src', f)); });
  return files;
}

export function render() {
  const manifest = JSON.parse(read(path.join(ROOT, 'src', 'appsscript.json')));
  const hash = sourceHash();
  const config = {
    appName: 'Password Locker',
    timeZone: manifest.timeZone || 'Etc/UTC',
    owner: 'owner@example.com',
    demoPassword: 'Preview#2026',
    latencyMs: 120,
    storageKey: 'passlocker:localindex:v1',
    services: SERVICES,
    source: hash.slice(0, 12)
  };
  const tag = (id, js) => '<script id="' + id + '">\n' + scriptSafe(js) + '\n</script>';
  return [
    '<!DOCTYPE html>',
    '<!--',
    '  GENERATED FILE: do not edit. Rebuild with: node apps/password-locker/tools/build-localindex.mjs',
    '  Local preview of Password Locker that behaves like the live web app: the production src/ code runs in this',
    '  browser on fake Google services (a spreadsheet with Google Sheets\' rules, Drive, mail, triggers).',
    '  First open = a fresh install with owner@example.com as the first super admin. Open it directly (double-click).',
    '  Not simulated: Google\'s own sign-in screen and consent, the HtmlService sandbox, real email delivery,',
    '  triggers firing on their own, quotas over days, and several people using it at once.',
    '-->',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="localindex-source" content="' + hash + '">',
    '<meta name="localindex-inputs" content="' + inputs().join(',') + '">',
    '<title>Password Locker · local preview</title>',
    '<style>\n' + read(path.join(ROOT, 'tools', 'localindex', 'panel.css')) + '</style>',
    '</head>',
    '<body>',
    tag('lp-config', 'window.__PL_CONFIG__ = ' + JSON.stringify(config, null, 2) + ';'),
    tag('lp-shims', read(path.join(ROOT, '..', '..', 'tools', 'localindex', 'shims.js'))),
    tag('lp-fakes', read(path.join(ROOT, 'tests', 'lib', 'gas-fakes.js'))),
    tag('lp-files', 'window.__PL_FILES__ = ' + JSON.stringify(htmlFiles()) + ';'),
    tag('lp-server', serverScript()),
    tag('lp-runtime', read(path.join(ROOT, 'tools', 'localindex', 'runtime.js'))),
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

/** '' when localindex.html matches the current sources, else the reason it is stale. */
export function isStale() {
  if (!fs.existsSync(TARGET)) return 'missing';
  const stamp = /<meta name="localindex-source" content="([0-9a-f]+)">/.exec(read(TARGET));
  if (!stamp) return 'no source stamp';
  return stamp[1] === sourceHash() ? '' : 'src/ (or the preview runtime) changed since it was built';
}

export function build() {
  const out = render();
  const before = fs.existsSync(TARGET) ? read(TARGET) : '';
  if (before !== out) fs.writeFileSync(TARGET, out);
  return { bytes: Buffer.byteLength(out), changed: before !== out };
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  if (process.argv.includes('--check')) {
    const why = isStale();
    if (why) {
      console.error('apps/password-locker/localindex.html is stale: ' + why + '\nRebuild: node apps/password-locker/tools/build-localindex.mjs');
      process.exit(1);
    }
    console.log('apps/password-locker/localindex.html is up to date');
  } else {
    const r = build();
    console.log((r.changed ? 'built    ' : 'unchanged') + '  apps/password-locker/localindex.html  ' + Math.round(r.bytes / 1024) + ' KB');
  }
}
