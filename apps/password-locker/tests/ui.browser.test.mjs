// Headless-browser test of the branded UI. src/Index.html is rendered the way doGet() serves it
// (Styles and App included, the public branding JSON and title printed), and google.script.run is
// wired to the real server code running in Node on the in-memory database. Screenshots are written
// to <tmp>/passlocker-ui for a human look. Needs Chrome or Edge; skipped when neither is installed.
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { launch, fileUrl, findBrowser } from './lib/cdp.mjs';

const require = createRequire(import.meta.url);
const { loadServer, seedCompany, PW, TINY_PNG_BASE64 } = require('./lib/fixture.js');

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const SHOTS = path.join(os.tmpdir(), 'passlocker-ui');
const SKIP = findBrowser() ? false : 'No Chrome or Edge found (set BROWSER=/path/to/chrome)';

const RUNNER_STUB = `(function () {
  function makeRunner(h) { h = h || {};
    return new Proxy({}, { get: function (t, prop) {
      if (prop === 'withSuccessHandler') return function (fn) { return makeRunner(Object.assign({}, h, { success: fn })); };
      if (prop === 'withFailureHandler') return function (fn) { return makeRunner(Object.assign({}, h, { failure: fn })); };
      return function () { var args = Array.prototype.slice.call(arguments);
        window.__gasCall({ fn: prop, args: args }).then(function (res) {
          if (res && res.__error) { if (h.failure) h.failure(new Error(res.__error)); }
          else { if (h.success) h.success(res); }
        }, function (err) { if (h.failure) h.failure(err); }); };
    } });
  }
  window.google = { script: { run: makeRunner() } };
})();`;

const Code = loadServer();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'passlocker-page-'));
fs.mkdirSync(SHOTS, { recursive: true });

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** src/Index.html as doGet() serves it right now (branding read from the database at request time). */
function renderIndex() {
  const read = (name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8');
  const brand = Code.publicBranding_();
  const html = read('Index')
    .replace(/<\?!=\s*include\('(\w+)'\);?\s*\?>/g, (_, name) => read(name))
    .replace(/<\?!=\s*brandJson\s*\?>/g, () => Code.jsonForScript_(brand))
    .replace(/<\?=\s*pageTitle\s*\?>/g, () => escHtml(Code.pageTitle_(brand)));
  assert(!html.includes('<?'), 'Every template scriptlet is rendered');
  const file = path.join(tmpDir, 'Index-' + Date.now() + '.html');
  fs.writeFileSync(file, html, 'utf8');
  return file;
}

async function openPage(browser, opts) {
  const p = await browser.newPage(opts || { width: 1366, height: 900 });
  await p.expose('__gasCall', async ({ fn, args }) => {
    if (fn !== 'apiDispatch') return { __error: 'Unknown server function ' + fn };
    return JSON.parse(JSON.stringify(Code.apiDispatch(args[0], args[1], args[2])));
  });
  await p.addScript(RUNNER_STUB);
  await p.goto(fileUrl(renderIndex()), 300);
  return p;
}

async function signIn(p, email) {
  await p.eval(`(function () {
    document.getElementById('login-email').value = ${JSON.stringify(email)};
    document.getElementById('login-password').value = ${JSON.stringify(PW)};
    document.querySelector('[data-form="login"]').requestSubmit();
  })()`);
  await p.waitFor("!document.getElementById('screen-app').hidden", 20000);
}

const text = (p, selector) => p.eval(`(document.querySelector(${JSON.stringify(selector)}) || {}).textContent || ''`);
const bg = (p, selector) => p.eval(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).backgroundColor`);
// Buttons animate background-color (0.15s), so wait for the colour to settle before comparing.
async function expectBg(p, selector, expected) {
  try {
    await p.waitFor('getComputedStyle(document.querySelector(' + JSON.stringify(selector) + ')).backgroundColor === ' + JSON.stringify(expected), 3000);
  } catch (e) {
    assert.strictEqual(await bg(p, selector), expected, selector);
  }
}
const toastSays = (p, words) => p.waitFor(`document.getElementById('toasts').textContent.indexOf(${JSON.stringify(words)}) !== -1`, 20000);

async function setField(p, name, value) {
  await p.eval(`(function () {
    var el = document.getElementById('company-form').elements.namedItem(${JSON.stringify(name)});
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
}

test('branded sign-in page, company profile editing, logo upload and permissions', { skip: SKIP }, async () => {
  seedCompany();
  const browser = await launch();
  try {
    // 1. Fresh install: neutral sign-in page
    let p = await openPage(browser);
    await p.waitFor("!document.getElementById('screen-auth').hidden");
    assert.strictEqual(await text(p, '.auth-brand h1'), 'Password Locker');
    assert.strictEqual(await text(p, '.auth-brand p'), 'Company password vault');
    assert.strictEqual(await text(p, '.auth-brand .brand-mark'), 'PL');
    assert.strictEqual(await p.eval("document.getElementById('login-email').placeholder"), 'name@company.com');
    assert.strictEqual(await p.eval("document.getElementById('auth-help').hidden"), true);
    await expectBg(p, '[data-form="login"] .btn-primary', 'rgb(10, 111, 168)');
    await p.screenshot(path.join(SHOTS, '1-signin-default.png'));

    // 2. The owner signs in: setup banner, Company profile in the menu
    await signIn(p, 'owner@acme.example');
    assert.strictEqual(await text(p, '.sidebar .brand-name'), 'Password Locker');
    assert.strictEqual(await p.eval("document.getElementById('setup-banner').hidden"), false);
    assert.strictEqual(await p.eval("document.querySelector('.nav-item[data-view=\"company\"]').hidden"), false);
    await p.eval("document.querySelector('#setup-banner [data-view=\"company\"]').click()");
    await p.waitFor("!document.getElementById('view-company').hidden && document.getElementById('company-form')");
    assert.strictEqual(await p.eval("document.getElementById('setup-banner').hidden"), true, 'No banner on the page it points to');

    // 3. Typing updates the preview; the colour previews live across the app
    await setField(p, 'organizationName', 'Acme Consulting');
    await setField(p, 'appName', 'Acme Vault');
    await setField(p, 'supportEmail', 'it@acme.example');
    await setField(p, 'emailDomain', 'acme.example');
    await setField(p, 'brandColor', '#b91c1c');
    assert.strictEqual(await text(p, '#brand-preview h1'), 'Acme Consulting');
    assert.strictEqual(await text(p, '#brand-preview .auth-brand p'), 'Acme Vault · Company password vault');
    assert.strictEqual(await text(p, '#preview-mark'), 'AC');
    assert.strictEqual(await p.eval("document.querySelector('#brand-preview input').placeholder"), 'name@acme.example');
    await expectBg(p, '#company-form button[type="submit"]', 'rgb(185, 28, 28)');
    assert.strictEqual(await p.eval("document.getElementById('company-form').elements.namedItem('brandColorPicker').value"), '#b91c1c');

    // 4. Upload a logo (a real PNG file through the file input)
    await p.eval(`(function () {
      var bin = atob(${JSON.stringify(TINY_PNG_BASE64)});
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var dt = new DataTransfer();
      dt.items.add(new File([bytes], 'logo.png', { type: 'image/png' }));
      var input = document.getElementById('logo-file');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await toastSays(p, 'Logo uploaded');
    await p.waitFor("document.querySelector('.sidebar .brand-mark img') && document.querySelector('#preview-mark img')");
    assert(String(await p.eval("document.querySelector('.sidebar .brand-mark img').src")).startsWith('data:image/png;base64,'));
    assert.strictEqual(await p.eval("!!document.querySelector('[data-action=\"remove-logo\"]')"), true);
    await expectBg(p, '#company-form button[type="submit"]', 'rgb(185, 28, 28)');

    // 5. A rejected file never reaches the server
    await p.eval(`(function () {
      var dt = new DataTransfer();
      dt.items.add(new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' }));
      var input = document.getElementById('logo-file');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await toastSays(p, 'SVG is not accepted');

    // 6. Save: sidebar, banner and server all follow
    await p.eval("document.getElementById('company-form').requestSubmit()");
    await toastSays(p, 'Company profile saved');
    await p.waitFor("document.querySelector('.sidebar .brand-name').textContent === 'Acme Consulting'");
    assert.strictEqual(await text(p, '.sidebar .brand-sub'), 'Acme Vault');
    assert.strictEqual(await p.eval("document.getElementById('setup-banner').hidden"), true);
    const saved = SettingsService.getBranding();
    assert.strictEqual(saved.organizationName, 'Acme Consulting');
    assert.strictEqual(saved.brandColor, '#b91c1c');
    assert.strictEqual(saved.logoUploaded, true);
    await p.screenshot(path.join(SHOTS, '2-company-profile.png'), { fullPage: true });

    // 7. An unsaved colour is dropped when leaving the page
    await setField(p, 'brandColor', '#15803d');
    await expectBg(p, '#company-form button[type="submit"]', 'rgb(21, 128, 61)');
    await p.eval("document.querySelector('.nav-item[data-view=\"vault\"]').click()");
    await p.waitFor("!document.getElementById('view-vault').hidden");
    assert.strictEqual(await p.eval("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()"), '#b91c1c');

    // 8. Night mode derives readable colours from the same brand colour
    await p.eval("document.querySelector('.topbar [data-action=\"toggle-theme\"]').click()");
    assert.strictEqual(await p.eval("document.documentElement.getAttribute('data-theme')"), 'night');
    const nightText = await p.eval("getComputedStyle(document.documentElement).getPropertyValue('--accent-text').trim()");
    assert.notStrictEqual(nightText, '#7cc6f2', 'Night accent text comes from the brand colour, not the default');
    await p.wait(600); // let the colour transitions finish before the screenshot
    await p.screenshot(path.join(SHOTS, '3-vault-night.png'));
    await p.eval("document.querySelector('.topbar [data-action=\"toggle-theme\"]').click()");
    assert.deepStrictEqual(p.errors, [], 'No script errors while editing the company profile');
    await p.close();

    // 9. A fresh visit: the sign-in page now carries the company branding
    p = await openPage(browser);
    await p.waitFor("!document.getElementById('screen-auth').hidden");
    assert.strictEqual(await p.eval('document.title'), 'Acme Vault · Acme Consulting');
    assert.strictEqual(await text(p, '.auth-brand h1'), 'Acme Consulting');
    assert.strictEqual(await text(p, '.auth-brand p'), 'Acme Vault · Company password vault');
    assert(String(await p.eval("document.querySelector('.auth-brand .brand-mark img').src")).startsWith('data:image/png;base64,'));
    assert.strictEqual(await p.eval("document.getElementById('login-email').placeholder"), 'name@acme.example');
    assert.strictEqual(await text(p, '.auth-foot span'), 'Approved Acme Consulting staff only. Every access is logged.');
    assert.strictEqual(await p.eval("document.querySelector('#auth-help a').getAttribute('href')"), 'mailto:it@acme.example');
    await expectBg(p, '[data-form="login"] .btn-primary', 'rgb(185, 28, 28)');
    await p.screenshot(path.join(SHOTS, '4-signin-branded.png'));

    // 10. A member cannot see or open Company profile
    await signIn(p, 'member@acme.example');
    assert.strictEqual(await p.eval("document.querySelector('.nav-item[data-view=\"company\"]').hidden"), true);
    assert.strictEqual(await p.eval("document.getElementById('setup-banner').hidden"), true);
    await p.eval("go('company')");
    assert.strictEqual(await p.eval('PL.route.view'), 'vault', 'Members are sent back to the vault');
    assert.strictEqual(await text(p, '.sidebar .brand-name'), 'Acme Consulting');
    assert.deepStrictEqual(p.errors, [], 'No script errors on the member pages');

    // 11. Phone width still shows the branded sign-in card
    const phone = await openPage(browser, { width: 390, height: 844, mobile: true });
    await phone.waitFor("!document.getElementById('screen-auth').hidden");
    assert.strictEqual(await text(phone, '.auth-brand h1'), 'Acme Consulting');
    await phone.screenshot(path.join(SHOTS, '5-signin-phone.png'));
    assert.deepStrictEqual(phone.errors, []);
  } finally {
    await browser.close();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* Windows file locks */ }
  }
});
