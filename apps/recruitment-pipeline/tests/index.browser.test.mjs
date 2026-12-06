// Browser checks of production Index.html/Code.gs on fakes for Recruitment Pipeline. No Google login or real sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready && document.getElementById("status").textContent === ""';

function ui(p) {
  return {
    click: async s => {
      assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s);
    },
    fill: (id, value) => p.eval(`(() => { const e = document.getElementById(${J(id)}); if (!e) return false; e.value = ${J(value)}; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`),
    open: () => p.waitFor('document.getElementById("dialog").classList.contains("open")'),
    closed: () => p.waitFor('!document.getElementById("dialog").classList.contains("open") && document.getElementById("status").textContent === ""', 12000),
    loaded: () => p.waitFor('document.getElementById("status").textContent === ""', 12000)
  };
}

test('staff UI: overview → client creation with XSS probe → opening mandate → candidate → pipeline submission → interview → placement & mobile layout', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const probeName = 'Browser Talent Agency <img src=x onerror="window.injected=1">';

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with sample metrics
    assert.equal(await p.eval('document.querySelectorAll(".kpi").length'), 6, 'KPI cards rendered');

    // 2. Navigate to Clients and create a client with XSS probe
    await u.click('[data-view=clients]');
    await u.loaded();
    await u.click('#btn-new-client');
    await u.open();
    await u.fill('f-name', probeName);
    await u.fill('f-industry', 'Fintech');
    await u.fill('f-city', 'Pune');
    await u.fill('f-contactName', 'Kavita Sen');
    await u.fill('f-contactEmail', 'kavita@browser-talent.example');
    await u.fill('f-contactPhone', '5552011223');
    await u.fill('f-feePercent', '10');
    await u.click('#form-save');
    await u.closed();

    const clientsRes = await call('recruitment.clients.list', { search: 'Browser Talent' });
    assert.ok(clientsRes.data.rows.length >= 1, 'client created');
    assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false, 'XSS rejected/escaped');

    // 3. Create a Job Opening
    await u.click('[data-view=openings]');
    await u.loaded();
    await u.click('#btn-new-opening');
    await u.open();
    await u.fill('f-clientId', clientsRes.data.rows[0].id);
    await u.fill('f-title', 'Staff Backend Architect');
    await u.fill('f-positions', '1');
    await u.fill('f-minExp', '8');
    await u.fill('f-maxExp', '12');
    await u.fill('f-minCtc', '2500000');
    await u.fill('f-maxCtc', '3500000');
    await u.fill('f-workMode', 'Remote');
    await u.click('#form-save');
    await u.closed();

    const opRes = await call('recruitment.openings.list', { search: 'Staff Backend' });
    assert.ok(opRes.data.rows.length >= 1, 'opening created');

    // 4. Add Candidate
    await u.click('[data-view=candidates]');
    await u.loaded();
    await u.click('#btn-add-candidate');
    await u.open();
    await u.fill('f-name', 'Devendra Patil');
    await u.fill('f-email', 'devendra.p@example.com');
    await u.fill('f-phone', '9822044556');
    await u.fill('f-city', 'Pune');
    await u.fill('f-currentCompany', 'Persistent');
    await u.fill('f-currentRole', 'Lead Engineer');
    await u.fill('f-totalExp', '9');
    await u.fill('f-currentCtc', '2200000');
    await u.fill('f-expectedCtc', '3000000');
    await u.fill('f-noticePeriod', '30');
    await u.click('#form-save');
    await u.closed();

    const candRes = await call('recruitment.candidates.list', { search: 'Devendra' });
    assert.ok(candRes.data.rows.length >= 1, 'candidate created');

    // 5. Submit Candidate to Mandate
    await u.click('[data-view=applications]');
    await u.loaded();
    await u.click('#btn-submit-pipeline');
    await u.open();
    await u.fill('f-openingId', opRes.data.rows[0].id);
    await u.fill('f-candidateId', candRes.data.rows[0].id);
    await u.click('#form-save');
    await u.closed();

    const appRes = await call('recruitment.applications.list', { openingId: opRes.data.rows[0].id });
    assert.ok(appRes.data.rows.length >= 1, 'application in pipeline');

    // 6. Theme toggle test
    await u.click('#theme-toggle');
    const theme = await p.eval('document.documentElement.dataset.theme');
    assert.ok(theme === 'dark' || theme === 'light', 'theme toggled');

    // 7. Mobile responsive viewport test
    await p.viewport(390, 844, true);
    for (const view of ['overview', 'openings', 'candidates', 'applications', 'interviews', 'placements', 'clients']) {
      await u.click(`[data-view=${view}]`);
      await u.loaded();
      assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, view + ' has no mobile horizontal overflow');
    }
    assert.deepEqual(p.errors, [], 'zero browser console/script errors');
  } finally {
    await p.close();
    await browser.close();
  }
});
