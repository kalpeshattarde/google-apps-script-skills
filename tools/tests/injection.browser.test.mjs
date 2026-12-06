// What people type is shown as text and never runs, in every kit app. In each app's local preview (production
// Index.html and Code.gs on in-memory fakes, tools/build-localindex.mjs), a name with markup, quotes and an apostrophe
// is added to every human-entered text cell of every table (names, notes, venues, purposes…); then every view is
// opened. Fails when injected code runs, an injected element appears, or a button's inline handler stops parsing.
// Browser verification in headless Chrome: not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../validate/lib/core.mjs';
import { launch, findBrowser, fileUrl } from '../../apps/order-manager/tests/lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 900000 };
const J = JSON.stringify;
const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/ui/'));
const preview = (app) => fileUrl(path.join(REPO_ROOT, app.path, 'localindex.html')) + '?latency=0';
const READY = 'window.__localindex && window.__localindex.ready';
const NAV = '[data-view],[data-tab],[data-page],.nav-tab,.nav-btn,.nav-links .nav-item,.sidebar-nav .nav-item,.nav-menu .nav-item > button,.app-sidebar .nav-item,.layout > .sidebar .nav-item';

// Appends the hostile text to every human-entered text cell (not ids, codes, dates, e-mails, phones, statuses).
const POISON = `(() => {
  const H = ' <img src=x onerror="window.__xss=(window.__xss||0)+1">D\\'Souza "& Co"';
  const HUMAN = /name|title|note|desc|address|purpose|venue|location|remark|reason|company|client|customer|member|tenant|property|site|project|service|item|model|complaint|summary|comment|label|goods|city|zone|room|bench|court|counsel|specialization|category|occasion|requirement|subject|message|feedback|brand/i;
  const NOT = /(^id$|Id$|Code$|code$|Number$|number$|Date$|Day$|At$|At_|email|phone|status|stage|state|type$|url|link|key|role|token|hash|time$)/i;
  let n = 0;
  window.__localindex.state.spreadsheet.sheets.forEach((sheet, name) => {
    if (String(name).startsWith('_')) return;
    const head = (sheet.rows[0] || []).map((c) => String(c && c.v));
    sheet.rows.slice(1).forEach((row) => row.forEach((cell, i) => {
      const h = head[i] || '';
      if (!cell || typeof cell.v !== 'string' || !cell.v.trim() || cell.f || !HUMAN.test(h) || NOT.test(h)) return;
      if (/^[A-Z]{2,5}-[0-9-]+$/.test(cell.v) || /^\\d{4}-\\d{2}-\\d{2}/.test(cell.v) || /@/.test(cell.v)) return;
      cell.v = cell.v + H; n++;
    }));
  });
  return n;
})()`;

// Markup the page meant to draw, shown as text instead (over-escaping), or entities escaped twice. innerText: what is
// on screen (textContent would also read the source of the scripts in the page).
const RAW_MARKUP = String.raw`(() => {
  const m = document.body.innerText.match(/<(span|div|td|tr|b|strong|br|button|option|small|em|p|li|svg|img)\b[^>]{0,40}>?|&(amp|lt|gt|quot|#39);/);
  return m ? m[0] : '';
})()`;

const CHECK_HANDLERS = `JSON.stringify([...document.querySelectorAll('*')].flatMap((el) => [...el.attributes]
  .filter((a) => /^on/i.test(a.name)).map((a) => { try { new Function(a.value); return null; } catch (e) { return a.name + ': ' + a.value.slice(0, 90); } })
  .filter(Boolean)))`;

test('every kit app: names with markup, quotes or an apostrophe are shown as text on every view and never run', opts, async () => {
  const browser = await launch();
  const problems = [];
  try {
    for (const [id, app] of KIT_APPS) {
      const p = await browser.newPage({ width: 1366, height: 900 });
      try {
        await p.goto(preview(app), 300);
        await p.waitFor(READY, 20000);
        // First, on the plain sample data: no view shows markup as text (escaping what the page meant to draw).
        const plainViews = await p.eval(`document.querySelectorAll(${J(NAV)}).length`);
        for (let i = 0; i < Math.min(plainViews, 14); i++) {
          await p.eval(`(() => { const el = document.querySelectorAll(${J(NAV)})[${i}]; if (el) el.click(); })()`);
          await p.wait(250);
          const rawText = await p.eval(RAW_MARKUP);
          if (rawText) { problems.push(`${id}: view ${i} shows markup as text: ${rawText}`); break; }
        }
        const poisoned = await p.eval(POISON);
        if (!poisoned) { problems.push(id + ': no sample text to test (load sample data in the preview)'); continue; }
        await p.eval("window.__localindex.call('api', ['session.get', {}])"); // any call saves the preview's data
        await p.eval('location.reload()').catch(() => {});
        await p.wait(700);
        await p.waitFor(READY, 20000);
        await p.wait(700);
        const views = await p.eval(`document.querySelectorAll(${J(NAV)}).length`);
        const broken = new Set();
        const SHOWN = `document.body.textContent.includes(${J('<img src=x onerror=')})`;
        let shown = await p.eval(SHOWN);
        for (let i = 0; i < Math.min(views, 14); i++) {
          await p.eval(`(() => { const el = document.querySelectorAll(${J(NAV)})[${i}]; if (el) el.click(); })()`);
          await p.wait(400);
          JSON.parse(await p.eval(CHECK_HANDLERS)).forEach((b) => broken.add(b));
          shown = shown || await p.eval(SHOWN); // pages that show one view at a time keep only the last one
        }
        const ran = await p.eval('window.__xss || 0');
        const injected = await p.eval('document.querySelectorAll(\'img[src="x"]\').length');
        if (ran) problems.push(`${id}: injected code ran ${ran} time(s)`);
        if (injected) problems.push(`${id}: ${injected} injected element(s) on the page`);
        if (broken.size) problems.push(`${id}: ${broken.size} inline handler(s) no longer parse, e.g. ${[...broken][0]}`);
        if (!ran && !injected && !shown) problems.push(`${id}: the test text is not on any view (${poisoned} cells changed): check the views opened`);
      } catch (e) {
        problems.push(`${id}: ${String(e.message).slice(0, 160)}`);
      } finally {
        await p.close();
      }
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});
