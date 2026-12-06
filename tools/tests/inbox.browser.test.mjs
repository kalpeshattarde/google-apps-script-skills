// The shared in-app inbox (shared/ui/inbox.js) in the kit apps' local previews, in headless Chrome: the bell mounts,
// shows a new notification with its unread count, opens, marks it read on the server and follows its link.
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
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/ui/'));
const preview = (app) => fileUrl(path.join(REPO_ROOT, app.path, 'localindex.html')) + '?latency=0';
const READY = 'window.__localindex && window.__localindex.ready';
const MOUNTED = 'window.AKC_INBOX && AKC_INBOX.status().mounted';

test('in-app inbox: a new notification shows on the bell, opens, is marked read on the server and follows its link', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const call = (fn, args) => p.eval('JSON.stringify(window.__localindex.call(' + J(fn) + ', ' + J(args) + '))').then(JSON.parse);
  const status = () => p.eval('JSON.stringify(AKC_INBOX.status())').then(JSON.parse);
  try {
    await p.goto(preview(manifest.apps['order-manager']), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(MOUNTED, 10000);
    assert.equal(await p.eval('!!document.querySelector(".top-header #akc-inbox-ui")'), true, 'the bell sits in the page header');
    const before = (await status()).unread;
    assert.equal(await p.eval('document.querySelector(".akc-inbox-badge").hidden'), before === 0, 'no badge while nothing is unread');

    // A real notification: Order Manager's daily digest, delivered to every active editor and admin.
    const digest = await call('ordersDailyDigest', []);
    assert.ok(digest.sent >= 1, 'the digest reached the team: ' + J(digest));
    await p.eval('AKC_INBOX.open()');
    await p.waitFor('document.querySelectorAll(".akc-inbox-item.akc-unread").length === ' + (before + 1), 10000);
    const s = await status();
    assert.equal(s.open, true);
    assert.equal(s.unread, before + 1);
    const view = JSON.parse(await p.eval(`JSON.stringify({
      badge: document.querySelector('.akc-inbox-badge').textContent,
      label: document.querySelector('.akc-inbox-btn').getAttribute('aria-label'),
      title: document.querySelector('.akc-inbox-item.akc-unread .akc-inbox-title').textContent,
      body: document.querySelector('.akc-inbox-item.akc-unread .akc-inbox-body').textContent,
      bodyStyle: getComputedStyle(document.querySelector('.akc-inbox-item.akc-unread .akc-inbox-body')).whiteSpace })`));
    assert.equal(view.badge, String(before + 1));
    assert.equal(view.label, 'Notifications, ' + (before + 1) + ' unread');
    assert.equal(view.title, 'Orders needing action today');
    assert.ok(view.body.includes('\n'), 'the digest keeps one line per item');
    assert.equal(view.bodyStyle, 'pre-line');

    // Opening the item marks it read on the server, closes the panel and follows its link (#orders: the Orders view).
    await p.eval('document.querySelector(".akc-inbox-item.akc-unread").click()');
    await p.waitFor('AKC_INBOX.status().unread === ' + before + ' && !AKC_INBOX.status().open', 10000);
    await p.waitFor('JSON.stringify(window.__localindex.call("api", ["notifications.list", { show: "unread" }]).data.length) === ' + J(String(before)), 10000);
    assert.equal(await p.eval('!!document.querySelector(".nav-item.active[data-view=\\"orders\\"], .nav-item[data-view=\\"orders\\"].active")'), true, 'the Orders view is open');

    // "All" still lists it, now read.
    await p.eval('AKC_INBOX.open()');
    await p.eval('document.querySelector(".akc-inbox-seg button[data-show=\\"all\\"]").click()');
    await p.waitFor('[...document.querySelectorAll(".akc-inbox-item")].some(function (n) { return n.textContent.includes("Orders needing action today") && !n.classList.contains("akc-unread"); })', 10000);
    const stats = JSON.parse(await p.eval('JSON.stringify(window.__localindex.stats)'));
    assert.equal(stats.failures, 0, 'no failed server calls');
    assert.equal(stats.apiErrors, 0, 'no server-side errors');
  } finally {
    await browser.close();
  }
});

test('in-app inbox: a person turns off e-mail for follow-ups and digests; only that choice changes on the server', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const prefsOnServer = () => p.eval('JSON.stringify(window.__localindex.call("api", ["notifications.prefs.get", {}]).data)').then(JSON.parse);
  try {
    await p.goto(preview(manifest.apps['order-manager']), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(MOUNTED, 10000);
    const before = await prefsOnServer();
    assert.equal(before.followup.email, true, 'the default: digests and follow-ups also by e-mail');

    await p.eval('AKC_INBOX.open()');
    await p.eval('document.querySelector(".akc-inbox-gear").click()');
    await p.waitFor('document.querySelector(\'.akc-inbox-prefs input[data-ev="followup"][data-ch="email"]\')', 10000);
    const rows = JSON.parse(await p.eval('JSON.stringify([...document.querySelectorAll(".akc-inbox-prefs tbody tr")].map(function (tr) { return tr.firstChild.textContent; }))'));
    assert.ok(rows.includes('Follow-ups and daily digests'), J(rows));
    assert.equal(await p.eval('document.querySelectorAll(\'.akc-inbox-prefs input[data-ch="whatsapp"]\').length'), 0, 'no WhatsApp choice: the server does not send by WhatsApp');

    await p.eval('document.querySelector(\'.akc-inbox-prefs input[data-ev="followup"][data-ch="email"]\').click()');
    await p.eval('document.querySelector(".akc-inbox-save").click()');
    await p.waitFor('document.querySelector(".akc-inbox-actions span") && document.querySelector(".akc-inbox-actions span").textContent === "Saved."', 10000);
    const after = await prefsOnServer();
    assert.equal(after.followup.email, false, 'e-mail for follow-ups and digests is off');
    const expected = JSON.parse(J(before));
    expected.followup.email = false;
    assert.deepEqual(after, expected, 'every other event and channel, WhatsApp included, is as it was');

    await p.eval('document.querySelector(".akc-inbox-back").click()');
    await p.waitFor('!document.querySelector(".akc-inbox-prefs")', 5000);
    const stats = JSON.parse(await p.eval('JSON.stringify(window.__localindex.stats)'));
    assert.equal(stats.failures + stats.apiErrors, 0, 'no failed or erroring server calls');
  } finally {
    await browser.close();
  }
});

test('in-app inbox and business settings: every kit app preview mounts them without a failed or erroring server call', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1280, height: 860 });
  const problems = [];
  const placed = { header: [], floating: [] };
  try {
    for (const [id, app] of KIT_APPS) {
      await p.goto(preview(app), 200);
      try {
        await p.waitFor(READY, 15000);
        await p.waitFor(MOUNTED, 10000);
      } catch (e) {
        problems.push(`${id}: ${e.message}`);
        continue;
      }
      // The admin's business settings button (shared/ui/settings.js), unless the page has its own settings screen.
      const optOut = await p.eval('document.body.getAttribute("data-akc-settings") === "off"');
      if (optOut) {
        await p.wait(300);
        if (await p.eval('!!document.getElementById("akc-settings-ui")')) problems.push(`${id}: has its own settings screen but shows the settings button too`);
      } else {
        try { await p.waitFor('window.AKC_SETTINGS && AKC_SETTINGS.status().mounted', 10000); } catch (e) { problems.push(`${id}: no business settings button for the admin`); }
      }
      const r = JSON.parse(await p.eval(`JSON.stringify({ stats: window.__localindex.stats,
        floating: document.getElementById("akc-inbox-ui").classList.contains('akc-floating') })`));
      placed[r.floating ? 'floating' : 'header'].push(id);
      if (r.stats.failures || r.stats.apiErrors) problems.push(`${id}: ${r.stats.failures} failed and ${r.stats.apiErrors} erroring server calls`);
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
  assert.ok(placed.header.length >= 20, 'most pages have a header the bell joins: ' + J(placed));
});
