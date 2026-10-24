// The app maker's page preview (previews/preview.js) runs the kit's REAL server code in the browser:
// the .gs files a generated app gets for its records pages, on the same in-memory fakes of the Google
// services the tests use (tests/lib/gas-mocks.mjs). This builds previews/page-preview.js, the data the
// preview needs: those sources as text, and RecordsPage.html with its includes resolved.
// tools/build-catalog.mjs writes it (and --check compares it); nothing here runs in the browser.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** Server files, in load order (any order works: no top-level cross-file references). */
export const PREVIEW_SERVER_FILES = ['Config', 'Utils', 'Branding', 'Validate', 'Auth', 'Log', 'Db', 'Http', 'Api', 'WebApp']
  .map(n => 'templates/backend/' + n + '.gs')
  .concat(['templates/data/Schemas.gs', 'templates/data/SampleRows.gs', 'templates/modules/Images.gs']);

// Browser stand-ins for the two Node globals gas-mocks.mjs uses. HMAC and digests stay unavailable
// (the records routes don't need them); bytes and base64 work, for pictures.
const SHIMS = `const crypto = {
  randomUUID: function () {
    if (globalThis.crypto && globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  },
  createHmac: function () { throw new Error('Not available in the page preview.'); },
  createHash: function () { throw new Error('Not available in the page preview.'); }
};
function bytesOf_(u8) {
  u8.toString = function (enc) {
    if (enc === 'base64') { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
    return new TextDecoder().decode(u8);
  };
  return u8;
}
const Buffer = {
  from: function (v, enc) {
    if (typeof v === 'string') {
      if (enc === 'base64') { const bin = atob(v); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return bytesOf_(a); }
      return bytesOf_(new TextEncoder().encode(v));
    }
    return bytesOf_(Uint8Array.from(v));
  }
};
`;

/** tests/lib/gas-mocks.mjs as a classic script: window.__createGasEnvironment(options) → { globals, state }. */
export function browserGasMocks() {
  let src = read('tests/lib/gas-mocks.mjs');
  const imp = "import crypto from 'node:crypto';\n";
  if (src.split(imp).length !== 2) throw new Error('tests/lib/gas-mocks.mjs: expected one ' + imp.trim());
  src = src.replace(imp, '');
  if (/^\s*import\s/m.test(src)) throw new Error('tests/lib/gas-mocks.mjs: another import; give it a browser shim in tools/lib/page-preview.mjs.');
  if (/\bprocess\.|\brequire\(/.test(src)) throw new Error('tests/lib/gas-mocks.mjs: uses process or require, which the browser lacks.');
  const exp = 'export function createGasEnvironment(';
  if (src.split(exp).length !== 2) throw new Error('tests/lib/gas-mocks.mjs: expected one ' + exp);
  src = src.replace(exp, 'function createGasEnvironment(');
  if (/^\s*export\s/m.test(src)) throw new Error('tests/lib/gas-mocks.mjs: another export; the preview only reads createGasEnvironment.');
  return '(function () {\n' + SHIMS + src + '\nwindow.__createGasEnvironment = createGasEnvironment;\n})();\n';
}

/**
 * RecordsPage.html as HtmlService would serve it, with two markers the preview fills in:
 * <!--PREVIEW-STUB--> (its google.script stand-in, right after the UI kit) and __PREVIEW_BOOT__
 * (the boot data, as an attribute value).
 * @param {string} uiKit the UiKit.html text (from this build run, so it is never stale)
 */
export function previewPage(uiKit) {
  let html = read('templates/frontend/RecordsPage.html');
  html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (all, inc) => {
    if (inc === 'UiKit') return uiKit + '\n<!--PREVIEW-STUB-->';
    if (inc === 'AppShell') return read('templates/frontend/AppShell.html');
    throw new Error('RecordsPage.html: include(\'' + inc + '\') is not known to the page preview.');
  });
  html = html.replace(/<\?=\s*bootJson\s*\?>/g, '__PREVIEW_BOOT__');
  if (/<\?[=!]/.test(html)) throw new Error('RecordsPage.html: a scriptlet the page preview does not resolve.');
  // renderPage_ adds this with addMetaTag; without it a phone-width frame lays out at 980 px.
  return html.replace('<head>', '<head>\n<meta name="viewport" content="width=device-width, initial-scale=1">');
}

/** A JS string literal that is safe inside an inline <script> of the standalone bundles. */
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029); // JSON allows them raw; old JS parsers did not
const lit = (s) => JSON.stringify(s).split('</').join('<\\/').split('<!--').join('<\\!--').split(LS).join('\\u2028').split(PS).join('\\u2029');

/** The text of previews/page-preview.js. */
export function buildPagePreview(uiKit) {
  const server = [{ name: 'tests/lib/gas-mocks.mjs (browser build)', code: browserGasMocks() }]
    .concat(PREVIEW_SERVER_FILES.map(f => ({ name: f, code: read(f) })));
  return '// GENERATED by tools/build-catalog.mjs (tools/lib/page-preview.mjs) — do not edit.\n' +
    '// The kit\'s real server files and the records page, for the app maker\'s page preview (previews/preview.js).\n' +
    'window.KitPagePreview = {\n' +
    '  server: [\n' + server.map(s => '    { name: ' + lit(s.name) + ', code: ' + lit(s.code) + ' }').join(',\n') + '\n  ],\n' +
    '  page: ' + lit(previewPage(uiKit)) + '\n' +
    '};\n';
}
