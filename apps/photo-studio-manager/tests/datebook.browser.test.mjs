// "Date Book" and the same-day booking check on the real page (localindex.html: production Index.html and Code.gs on
// fakes) in headless Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const api = (p, action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${JSON.stringify(action)}, ${JSON.stringify(payload || {})}]).data)`).then(JSON.parse);

test('date book: booked days, "is a date free?", and a second shoot that day only when staff say so', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m)); window.__confirms = []; window.__confirmAnswer = false; window.confirm = (m) => { window.__confirms.push(String(m)); return window.__confirmAnswer; };');
    await p.eval("document.querySelector('.nav-tab[data-tab=\"datebook\"]').click()");
    await p.waitFor("document.querySelectorAll('#dbk-days .dbk-day').length > 0", 10000);
    const book = await api(p, 'shoots.dateBook');
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#dbk-days .dbk-day')].map((d) => d.getAttribute('data-date')))")), book.booked.map((d) => d.date));

    // Is the first booked day free? The answer names who is free and who is booked.
    const first = book.booked[0];
    await p.eval(`(() => { const i = document.getElementById('dbk-date'); i.value = ${JSON.stringify(first.date)}; i.dispatchEvent(new Event('change')); })()`);
    await p.waitFor("document.getElementById('dbk-answer').textContent.length > 0", 8000);
    const answer = await p.eval("document.getElementById('dbk-answer').textContent");
    first.free.forEach((name) => assert.ok(answer.includes(name), 'free: ' + name));
    first.shoots.forEach((x) => assert.ok(answer.includes(x.lead), 'booked: ' + x.lead));

    // Book the same photographer that day: asked first; "no" books nothing, "yes" books a second shoot.
    const lead = first.shoots[0].lead;
    const fill = `(() => {
      const set = (id, v) => { document.getElementById(id).value = v; };
      set('shoot-client-name', 'Sample Second Client'); set('shoot-client-phone', '+91 55500 06555'); set('shoot-date', ${JSON.stringify(first.date)});
      set('shoot-location', 'Sample Studio'); set('shoot-lead', ${JSON.stringify(lead)}); set('shoot-total-fee', '15000'); set('shoot-advance', '0');
    })()`;
    const count = async () => (await api(p, 'shoots.list')).length;
    const before = await count();
    await p.eval(fill);
    await p.eval('submitNewShoot()');
    await p.waitFor('window.__confirms.length === 1 && window.__alerts.length === 1', 8000);
    assert.match(await p.eval('window.__confirms[0]'), new RegExp(lead.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' is already booked on'));
    assert.equal(await count(), before, 'nothing booked without a yes');
    await p.eval('window.__confirmAnswer = true;');
    await p.eval(fill);
    await p.eval('submitNewShoot()');
    await p.waitFor('window.__confirms.length === 2', 8000);
    await p.waitFor(`__localindex.call('api', ['shoots.list', {}]).data.length === ${before + 1}`, 8000);
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
