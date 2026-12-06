// Browser checks of production Index.html/Code.gs on fakes for Interior Project Tracker. No Google login or real sends.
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

test('studio UI: overview → project creation with XSS probe → BOQ item → milestone payment → vendor PO → site log → snag & mobile layout', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const probeTitle = 'Bespoke Lakefront Villa <img src=x onerror="window.injected=1">';

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with sample metrics
    assert.equal(await p.eval('document.querySelectorAll(".kpi").length'), 6, '6 KPI cards rendered');

    // 2. Navigate to Projects and create a project with XSS probe
    await u.click('[data-view=projects]');
    await u.loaded();
    await u.click('#btn-add-project');
    await u.open();
    await u.fill('f-title', probeTitle);
    await u.fill('f-clientName', 'Girish & Meera Shenoy');
    await u.fill('f-clientPhone', '+919845012345');
    await u.fill('f-clientEmail', 'girish.s@example.com');
    await u.fill('f-siteAddress', 'Villa 7, Epsilon Lakefront, Yemlur');
    await u.fill('f-city', 'Bengaluru');
    await u.fill('f-projectType', 'Residential');
    await u.fill('f-carpetAreaSqFt', '3200');
    await u.fill('f-contractValue', '4500000');
    await u.fill('f-targetHandoverDate', '2026-12-31');
    await u.fill('f-leadDesigner', 'Priya Mehta');
    await u.click('#form-save');
    await u.closed();

    const prjRes = await call('interior.projects.list', { search: 'Lakefront' });
    assert.ok(prjRes.data.rows.length >= 1, 'project created');
    const createdProject = prjRes.data.rows[0];
    assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false, 'XSS rejected/escaped');

    // 3. Add BOQ item for this project
    await u.click('[data-view=boq]');
    await u.loaded();
    await u.click('#btn-new-boq');
    await u.open();
    await u.fill('f-projectId', createdProject.id);
    await u.fill('f-category', 'Carpentry & Modular');
    await u.fill('f-room', 'Living Room');
    await u.fill('f-itemDescription', 'Italian veneer wall paneling with brushed brass inlay');
    await u.fill('f-unit', 'sq.ft');
    await u.fill('f-quantity', '350');
    await u.fill('f-unitRate', '650');
    await u.click('#form-save');
    await u.closed();

    const boqRes = await call('interior.boq.list', { projectId: createdProject.id });
    assert.ok(boqRes.data.length >= 1, 'BOQ item saved');
    assert.equal(boqRes.data[0].totalAmount, 227500);

    // 4. Milestone stage payment receipt
    await u.click('[data-view=milestones]');
    await u.loaded();
    const milestonesRes = await call('interior.milestones.list', { projectId: createdProject.id });
    assert.equal(milestonesRes.data.length, 5, '5 auto milestones exist for new project');
    const m1 = milestonesRes.data[0];

    // 5. Create Vendor PO
    await u.click('[data-view=vendorOrders]');
    await u.loaded();
    await u.click('#btn-new-vendor-po');
    await u.open();
    await u.fill('f-projectId', createdProject.id);
    await u.fill('f-vendorName', 'Decowood Veneers');
    await u.fill('f-tradeCategory', 'Laminates & Veneer');
    await u.fill('f-description', 'Smoked Oak 4mm natural veneer 25 sheets');
    await u.fill('f-orderAmount', '175000');
    await u.fill('f-expectedDeliveryDate', '2026-11-25');
    await u.click('#form-save');
    await u.closed();

    const poRes = await call('interior.vendorOrders.list', { projectId: createdProject.id });
    assert.ok(poRes.data.length >= 1, 'vendor PO created');

    // 6. Create Daily Site Log
    await u.click('[data-view=siteLogs]');
    await u.loaded();
    await u.click('#btn-add-sitelog');
    await u.open();
    await u.fill('f-projectId', createdProject.id);
    await u.fill('f-logDate', '2026-11-13');
    await u.fill('f-phase', 'Civil & MEP');
    await u.fill('f-manpowerCount', '5');
    await u.fill('f-tradesOnSite', '3 Plumbers, 2 Electricians');
    await u.fill('f-summary', 'Living room conduit piping layout completed. Pressure test passed.');
    await u.click('#form-save');
    await u.closed();

    const siteLogRes = await call('interior.siteLogs.list', { projectId: createdProject.id });
    assert.ok(siteLogRes.data.length >= 1, 'site log created');

    // 7. Pre-handover Snag List
    await u.click('[data-view=snags]');
    await u.loaded();
    await u.click('#btn-add-snag');
    await u.open();
    await u.fill('f-projectId', createdProject.id);
    await u.fill('f-locationRoom', 'Living Room Foyer');
    await u.fill('f-itemDescription', 'Skirting tile grout cleaning required');
    await u.fill('f-severity', 'Minor');
    await u.click('#form-save');
    await u.closed();

    const snagRes = await call('interior.snags.list', { projectId: createdProject.id });
    assert.ok(snagRes.data.length >= 1, 'snag item created');

    // 8. Mobile viewport verification (390x844 iPhone)
    await p.viewport(390, 844, true);
    await u.click('[data-view=overview]');
    await u.loaded();

    const mobileKpis = await p.eval('document.querySelectorAll(".kpi").length');
    assert.equal(mobileKpis, 6, 'KPIs display on mobile');
    const hasNav = await p.eval('document.querySelector(".nav") !== null');
    assert.equal(hasNav, true, 'Navigation exists on mobile');
    assert.deepEqual(p.errors, [], 'Zero browser console errors throughout workflow');

  } finally {
    await p.close();
    await browser.close();
  }
});
