// The shared business settings (shared/ui/settings.js) in the kit apps' local previews, in headless Chrome: an admin
// sets the business name, the server validates and stores only what changed, and customer messages use it; viewers
// and pages with their own settings screen get no button.
// Browser verification on the previews' in-memory fakes (tools/build-localindex.mjs): not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../validate/lib/core.mjs';
import { launch, findBrowser, fileUrl } from '../../apps/order-manager/tests/lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };
const J = JSON.stringify;
const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const preview = (id) => fileUrl(path.join(REPO_ROOT, manifest.apps[id].path, 'localindex.html')) + '?latency=0';
const READY = 'window.__localindex && window.__localindex.ready';
const SETTINGS = 'window.AKC_SETTINGS && AKC_SETTINGS.status().mounted';
const INBOX = 'window.AKC_INBOX && AKC_INBOX.status().mounted';

test('business settings: an admin sets the business name; only changed fields are stored; customer messages use it', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const call = (fn, args) => p.eval('JSON.stringify(window.__localindex.call(' + J(fn) + ', ' + J(args) + '))').then(JSON.parse);
  const prop = (name) => p.eval('window.__localindex.services.PropertiesService.getScriptProperties().getProperty(' + J(name) + ') || null');
  const set = (id, value) => p.eval('document.getElementById(' + J(id) + ').value = ' + J(value));
  try {
    // Coworking: a page without boot data (the button learns the role from session.get) and without its own screen.
    await p.goto(preview('coworking-space-manager'), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(SETTINGS + ' && ' + INBOX, 10000);
    assert.equal(await p.eval('document.getElementById("akc-settings-ui").nextElementSibling === document.getElementById("akc-inbox-ui")'), true, 'the settings button sits just before the bell');

    await p.eval('AKC_SETTINGS.open()');
    await p.waitFor('!document.querySelector(".akc-settings-save").disabled', 10000);
    assert.equal(await p.eval('document.getElementById("akc-settings-businessName").value'), '', 'the app\'s own name is never offered as the business name');
    assert.match(await p.eval('document.getElementById("akc-settings-appName").value'), /^AKcelerateHQ Coworking/, 'the app name shows what the pages are called today');

    // A wrong e-mail: the server's message shows under that field, and nothing is stored.
    await set('akc-settings-supportEmail', 'not-an-email');
    await p.eval('document.querySelector(".akc-settings-save").click()');
    await p.waitFor('document.getElementById("akc-settings-supportEmail-error").textContent.length > 0', 10000);
    assert.equal(await p.eval('document.querySelector("#akc-settings-supportEmail").closest(".akc-settings-field").classList.contains("akc-invalid")'), true);
    assert.equal(await prop('SETTING_SUPPORT_EMAIL'), null);

    // A valid business name and e-mail: stored, and nothing the admin did not touch.
    await set('akc-settings-businessName', 'Hub & Co Workspaces');
    await set('akc-settings-supportEmail', 'desk@hubco.example');
    await p.eval('document.querySelector(".akc-settings-save").click()');
    await p.waitFor('document.querySelector(".akc-settings-foot span").textContent.indexOf("Saved.") === 0', 10000);
    assert.equal(await prop('SETTING_BUSINESS_NAME'), 'Hub & Co Workspaces');
    assert.equal(await prop('SETTING_SUPPORT_EMAIL'), 'desk@hubco.example');
    for (const untouched of ['SETTING_APP_NAME', 'SETTING_BRAND_COLOR', 'SETTING_COMPANY_ADDRESS', 'SETTING_SENDER_NAME', 'SETTING_REPLY_TO']) {
      assert.equal(await prop(untouched), null, untouched + ' was not touched, so it is not stored');
    }
    assert.equal(await p.eval('document.getElementById("akc-settings-businessName").value'), 'Hub & Co Workspaces', 'the form keeps what was saved');

    // Customer messages use the business's own name now.
    const wa = await call('api', ['whatsapp.getTemplates', { memberId: 'MBR-001' }]);
    assert.ok(wa.data.templates.dayPassWelcome.text.includes('Welcome to Hub & Co Workspaces'), wa.data.templates.dayPassWelcome.text);

    // Escape closes it.
    await p.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    assert.equal(await p.eval('AKC_SETTINGS.status().open'), false);
    const stats = JSON.parse(await p.eval('JSON.stringify(window.__localindex.stats)'));
    assert.equal(stats.failures, 0, 'no failed server calls');
    assert.equal(stats.apiErrors, 1, 'one refused save: the wrong e-mail');
  } finally {
    await browser.close();
  }
});

test('business settings: no button for a viewer, nor on a page with its own settings screen', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const reloadVia = async (expr, extra) => {
    await p.eval('window.__oldDocument = true');
    await p.eval('setTimeout(function () { ' + expr + '; }, 0)');
    await p.waitFor('!window.__oldDocument && ' + READY + ' && ' + extra, 15000);
  };
  try {
    await p.goto(preview('coworking-space-manager'), 300);
    await p.waitFor(READY, 15000);
    await reloadVia('__localindex.setRole("viewer")', 'window.__localindex.role === "viewer"');
    await p.waitFor(INBOX, 10000); // a viewer has an inbox
    await p.wait(600); // the settings button decides after its own session.get
    assert.equal(await p.eval('!!document.getElementById("akc-settings-ui")'), false, 'no settings button for a viewer');

    await p.goto(preview('order-manager'), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(INBOX, 10000);
    await p.wait(600);
    assert.equal(await p.eval('document.body.getAttribute("data-akc-settings")'), 'off', 'Order Manager has its own Store settings');
    assert.equal(await p.eval('!!document.getElementById("akc-settings-ui")'), false, 'so no second settings button');
  } finally {
    await browser.close();
  }
});
