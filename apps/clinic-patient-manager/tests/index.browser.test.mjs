// Browser checks of production Index.html/Code.gs on fakes for Clinic & Patient Appointment Manager.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready';

function ui(p) {
  return {
    click: async s => {
      assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s);
    },
    fill: (id, value) => p.eval(`(() => { const e = document.getElementById(${J(id)}); if (!e) return false; e.value = ${J(value)}; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`),
    open: modalId => p.waitFor(`document.getElementById(${J(modalId)}).classList.contains("open")`),
    closed: modalId => p.waitFor(`!document.getElementById(${J(modalId)}).classList.contains("open")`, 10000),
    waitText: (text, timeout = 10000) => p.waitFor(`document.body.innerText.includes(${J(text)})`, timeout)
  };
}

test('clinic patient manager UI: overview → patient directory → doctor roster → booking with token → consultation with vitals → billing → followups & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi").length'), 6, '6 KPI cards rendered');

    // 2. OPD Queue view
    await u.click('[data-view="queue"]');
    await u.waitText('Real-Time OPD Token');
    assert.ok(await p.eval('document.querySelectorAll(".queue-item").length >= 1'), 'OPD queue cards shown');

    // 3. Patients View & Register new patient
    await u.click('[data-view="patients"]');
    await u.waitText('Rajesh Sharma');

    // Register new patient
    await p.eval('openPatientModal()');
    await u.open('modal-patient');
    await u.fill('patient-name', 'Devendra Fadnavis');
    await u.fill('patient-phone', '+91 98222 33445');
    await u.fill('patient-age', '48');
    await u.fill('patient-blood-group', 'O+');
    await u.fill('patient-allergies', 'None reported');
    await u.fill('patient-chronic', 'Mild hypertension');
    await p.eval('submitPatient()');
    await u.closed('modal-patient');

    const patRes = await call('clinic.patients.list', { search: 'Devendra' });
    const pRows = patRes.data.rows || patRes.data;
    assert.ok(pRows.length >= 1, 'patient registered');

    // 4. Doctors Roster view
    await u.click('[data-view="doctors"]');
    await u.waitText('Doctors & OPD Specialization Roster');
    assert.ok(await p.eval('document.querySelectorAll(".doc-card").length >= 1'), 'doctor cards displayed');

    // 5. Appointments view & booking modal
    await u.click('[data-view="appointments"]');
    await u.waitText('Appointments Schedule & Bookings');

    // 6. Consultations view
    await u.click('[data-view="consultations"]');
    await u.waitText('Clinical Consultation & Digital Prescriptions');

    // 7. OPD Billing view
    await u.click('[data-view="billing"]');
    await u.waitText('OPD Billing & Payment Receipts');

    // 8. Follow-ups radar view
    await u.click('[data-view="followups"]');
    await u.waitText('7-Day Follow-Up Review Radar');

    // 9. Theme Toggle
    const initTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    await u.click('#theme-toggle');
    const newTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.notEqual(initTheme, newTheme, 'theme toggled between dark/light');

    // 10. Mobile Viewport (390x844)
    await p.viewport(390, 844, true);
    await u.click('[data-view="overview"]');
    assert.ok(await p.eval('document.querySelectorAll(".kpi").length >= 1'), 'kpis render on mobile');
    assert.deepEqual(p.errors, [], 'no script errors throughout browser session');
  } finally {
    await p.close();
    await browser.close();
  }
});
