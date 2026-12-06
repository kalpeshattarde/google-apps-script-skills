// The ⚡ Automations panel (shared/ui/automations.js) in the kit apps' local previews, in headless Chrome: an admin
// sees what the app does by itself, turns the hourly check on, turns one automation off, moves another, runs one now,
// and reads Google's limits; viewers get no button. Every kit app's panel opens without a failed server call.
// Browser verification on the previews' in-memory fakes (tools/build-localindex.mjs): not a live deployment, so
// Google's real trigger timing and quotas are not exercised here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../validate/lib/core.mjs';
import { launch, findBrowser, fileUrl } from '../../apps/order-manager/tests/lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 300000 };
const J = JSON.stringify;
const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/')).map(([id]) => id);
const preview = (id) => fileUrl(path.join(REPO_ROOT, manifest.apps[id].path, 'localindex.html')) + '?latency=0';
const READY = 'window.__localindex && window.__localindex.ready';
const MOUNTED = 'window.AKC_AUTOMATIONS && AKC_AUTOMATIONS.status().mounted';
const LOADED = 'document.querySelectorAll(".akc-auto-item").length > 0';
const status = 'document.querySelector(".akc-auto-foot span").textContent';

test('automations: an admin turns them on, turns one off, moves one, runs one now, and sees Google\'s limits', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const prop = (name) => p.eval('window.__localindex.services.PropertiesService.getScriptProperties().getProperty(' + J(name) + ') || null');
  const item = (id) => 'document.querySelector(\'[data-automation="' + id + '"]\')';
  try {
    await p.goto(preview('tenant-lease-manager'), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(MOUNTED, 10000);
    assert.equal(await p.eval('document.getElementById("akc-automations-ui").nextElementSibling.id'), 'akc-settings-ui', 'the ⚡ button sits just before the settings button');

    await p.eval('AKC_AUTOMATIONS.open()');
    await p.waitFor(LOADED, 10000);
    const ids = JSON.parse(await p.eval('JSON.stringify([].map.call(document.querySelectorAll(".akc-auto-item"), function (n) { return n.getAttribute("data-automation"); }))'));
    assert.deepEqual(ids, ['housekeeping', 'morning-briefing', 'raise-rent', 'lease-ends', 'repairs-open']);
    assert.equal(await p.eval(item('housekeeping') + '.querySelector("input").disabled'), true, 'housekeeping is always on');
    assert.equal(await p.eval(item('raise-rent') + '.querySelector("input").checked'), false, 'raising the rent by itself waits for an admin to turn it on');
    assert.match(await p.eval('document.querySelector(".akc-auto-sched span").textContent'), /not running yet/, 'a copy without the hourly trigger says so');
    const limits = await p.eval('document.querySelector(".akc-auto-limits").textContent');
    for (const words of ['of 20 used', 'Run time today', 'E-mails left today', 'stops after 6 minutes', 'between 08:00 and 09:00']) {
      assert.ok(limits.includes(words), 'the limits explain: ' + words);
    }

    // Turn on: the hourly trigger is installed, once.
    await p.eval('document.querySelector(".akc-auto-sched button").click()');
    await p.waitFor('document.querySelector(".akc-auto-sched").classList.contains("akc-on")', 10000);
    assert.equal(await p.eval('window.__localindex.services.ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join()'), 'runAutomations');
    assert.match(await p.eval(item('lease-ends') + '.querySelector(".akc-auto-next").textContent'), /^Next: (today|tomorrow|Mon [0-9]+ [A-Z][a-z]+), between 09:00 and 10:00$/);

    // Turn the repairs reminder off; move the lease-end list to Wednesday 07:00.
    await p.eval(item('repairs-open') + '.querySelector("input").click()');
    await p.waitFor(status + ' === "Saved."', 10000);
    assert.equal(JSON.parse(await prop('AUTOMATION_repairs-open')).on, false);
    assert.equal(await p.eval(item('repairs-open') + '.classList.contains("akc-off")'), true);
    await p.eval('var s = ' + item('lease-ends') + '.querySelectorAll("select"); s[0].value = "3"; s[0].dispatchEvent(new Event("change"));');
    await p.waitFor(status + ' === "Saved."', 10000);
    await p.eval('var s = ' + item('lease-ends') + '.querySelectorAll("select"); s[1].value = "7"; s[1].dispatchEvent(new Event("change"));');
    await p.waitFor('JSON.parse(window.__localindex.services.PropertiesService.getScriptProperties().getProperty("AUTOMATION_lease-ends") || "{}").hour === 7', 10000);
    assert.deepEqual(JSON.parse(await prop('AUTOMATION_lease-ends')), { on: true, hour: 7, day: 3 });
    assert.match(await p.eval(item('lease-ends') + '.querySelector(".akc-auto-ctl").textContent'), /Every.*at/);

    // Run now: the team gets the list; the panel shows what happened.
    await p.eval(item('lease-ends') + '.querySelector(".akc-auto-run").click()');
    await p.waitFor(status + '.indexOf("Leases ending in 60 days: ") === 0', 10000);
    assert.match(await p.eval(status), /^Leases ending in 60 days: \d+ leases?: sent to \d+ (person|people)$|: Nothing to report$/);
    assert.match(await p.eval(item('lease-ends') + '.querySelector(".akc-auto-last").textContent'), /^Last run .* \(by hand\): /);

    // Pause all: the trigger stays (for housekeeping); the banner says paused.
    await p.eval('document.querySelector(".akc-auto-sched button").click()');
    await p.waitFor('/paused/.test(document.querySelector(".akc-auto-sched span").textContent)', 10000);
    assert.equal(await prop('AUTOMATIONS'), 'off');
    assert.equal(await p.eval('window.__localindex.services.ScriptApp.getProjectTriggers().length'), 1);

    await p.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    assert.equal(await p.eval('AKC_AUTOMATIONS.status().open'), false);
    const stats = JSON.parse(await p.eval('JSON.stringify(window.__localindex.stats)'));
    assert.equal(stats.failures, 0, 'no failed server calls');
    assert.equal(stats.apiErrors, 0, 'no refused server calls');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});

test('automations on a phone: no ⚡ in the crowded header; the settings dialog opens them instead, within the screen', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 390, height: 844, mobile: true });
  try {
    await p.goto(preview('clinic-patient-manager'), 300);
    await p.waitFor(READY, 15000);
    await p.waitFor(MOUNTED + ' && window.AKC_SETTINGS && AKC_SETTINGS.status().mounted', 10000);
    assert.equal(await p.eval('getComputedStyle(document.getElementById("akc-automations-ui")).display'), 'none');
    // A page a little wider than the phone (Clinic's header is, with Linux fonts): the fixed backdrops widen with it,
    // and a dialog sized or centred by them slides off the screen's right edge.
    await p.eval('var wide = document.createElement("div"); wide.style.cssText = "width:470px;height:1px"; document.body.appendChild(wide);');
    const within = async (selector) => {
      const box = JSON.parse(await p.eval('JSON.stringify(document.querySelector(' + J(selector) + ').getBoundingClientRect())'));
      assert.ok(box.left >= 0 && box.right <= 390, selector + ' fits the screen: ' + J(box));
    };
    await p.eval('AKC_SETTINGS.open()');
    await p.waitFor('!!document.querySelector(".akc-settings-link")', 10000);
    await within('.akc-settings-dialog');
    assert.equal(await p.eval('document.querySelector(".akc-settings-link").textContent'), '⚡ Automations');
    await p.eval('document.querySelector(".akc-settings-link").click()');
    await p.waitFor(LOADED, 10000);
    assert.equal(await p.eval('AKC_SETTINGS.status().open'), false, 'the settings dialog closed');
    await within('.akc-auto-dialog');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});

test('automations: every kit app\'s panel opens for an admin without a failed server call; a viewer has no ⚡ button', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const problems = [];
  try {
    for (const id of KIT_APPS) {
      await p.goto(preview(id), 300);
      await p.waitFor(READY, 15000);
      try {
        await p.waitFor(MOUNTED, 10000);
      } catch (e) {
        problems.push(id + ': no ⚡ button for the admin');
        continue;
      }
      await p.eval('AKC_AUTOMATIONS.open()');
      try {
        await p.waitFor(LOADED + ' && !!document.querySelector(".akc-auto-limits")', 10000);
      } catch (e) {
        problems.push(id + ': the panel did not load: ' + await p.eval(status));
        continue;
      }
      const n = await p.eval('document.querySelectorAll(".akc-auto-item").length');
      if (n < 3) problems.push(id + ': only ' + n + ' automations (housekeeping and at least two for the trade)');
      const stats = JSON.parse(await p.eval('JSON.stringify(window.__localindex.stats)'));
      if (stats.failures || stats.apiErrors) problems.push(id + ': ' + J(stats));
    }
    await p.goto(preview('coworking-space-manager'), 300);
    await p.waitFor(READY, 15000);
    await p.eval('window.__oldDocument = true; setTimeout(function () { __localindex.setRole("viewer"); }, 0)');
    await p.waitFor('!window.__oldDocument && ' + READY + ' && window.__localindex.role === "viewer"', 15000);
    await p.wait(800); // the button decides after its own session.get (this page has no boot data)
    if (await p.eval('!!document.getElementById("akc-automations-ui")')) problems.push('a viewer has the ⚡ button');
    assert.deepEqual(problems, [], '\n' + problems.join('\n'));
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
