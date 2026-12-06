// Browser checks of production Index.html/Code.gs on fakes for Gym & Studio Membership Manager.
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

test('gym membership manager UI: overview → member registration with XSS probe → desk check-in console → new plan → subscription pass → payment receipt → renewals radar & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const probeName = 'Bespoke Athlete <img src=x onerror="window.injected=1">';

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with sample metrics
    assert.equal(await p.eval('document.querySelectorAll(".kpi").length'), 6, '6 KPI cards rendered');

    // 2. Member registration with XSS probe
    await u.click('[data-view=members]');
    await u.loaded();
    await u.click('#btn-add-member');
    await u.open();
    await u.fill('f-fullName', probeName);
    await u.fill('f-phone', '+919988771122');
    await u.fill('f-email', 'athlete@example.com');
    await u.fill('f-gender', 'Male');
    await u.fill('f-bloodGroup', 'O+');
    await u.fill('f-emergencyContact', 'Dr. Verma (+919988770000)');
    await u.fill('f-medicalNotes', 'No heavy deadlifts due to old lower back strain');
    await u.click('#form-save');
    await u.closed();

    const memRes = await call('membership.members.list', { search: 'Athlete' });
    assert.ok(memRes.data.rows.length >= 1, 'member created');
    const createdMember = memRes.data.rows[0];
    assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false, 'XSS rejected/escaped');

    // 3. Desk Check-In Console. A new member has no pass yet: the desk is told not to let them in, and there is
    // no "Check In Now" button...
    const door = () => p.eval('(document.getElementById("door-verdict") || {}).innerText || ""');
    await u.click('[data-view=checkin]');
    await u.loaded();
    await u.fill('checkin-query', createdMember.fullName);
    await p.waitFor('/do not let in/i.test((document.getElementById("door-verdict") || {}).innerText || "")', 8000);
    assert.match(await door(), /No pass yet\. Issue one to let them in\./);
    assert.equal(await p.eval('!!document.getElementById("btn-do-checkin")'), false, 'no Check In Now without a valid pass');
    assert.equal(await p.eval('!!document.getElementById("btn-door-renew")'), true, 'the desk is offered to issue a pass');
    // ...unless the desk writes why it lets them in once: recorded with the reason.
    await u.fill('door-override-reason', 'Trial session agreed by the manager');
    await u.click('#btn-let-in-once');
    await u.loaded();
    const attRes = await call('membership.attendance.list', {});
    const visit = attRes.data.rows.find((a) => a.memberId === createdMember.id);
    assert.ok(visit, 'attendance check-in logged');
    assert.equal(visit.status, 'Let in without a valid pass');
    assert.match(visit.notes, /Trial session agreed by the manager/);
    // A member with a valid pass gets the green light, the pass and its end date, and the Check In Now button.
    await u.fill('checkin-query', 'MEM-001');
    await p.waitFor('/✅ let in/i.test((document.getElementById("door-verdict") || {}).innerText || "") && !!document.getElementById("btn-do-checkin")', 8000);
    assert.match(await door(), /Annual All-Access Membership · valid until \d{1,2} [A-Z][a-z]{2} \d{4}/);

    // 4. Create new plan
    await u.click('[data-view=plans]');
    await u.loaded();
    await u.click('#btn-add-plan');
    await u.open();
    await u.fill('f-name', 'Pilates Reformer Studio 12-Class Pack');
    await u.fill('f-category', 'Yoga & Pilates');
    await u.fill('f-durationDays', '60');
    await u.fill('f-sessionCount', '12');
    await u.fill('f-price', '9500');
    await u.fill('f-description', 'Reformer machine core training with certified instructor');
    await u.click('#form-save');
    await u.closed();

    const plansRes = await call('membership.plans.list', {});
    assert.ok(plansRes.data.rows.some(p => p.name.includes('Pilates Reformer')), 'plan added to catalogue');
    const newPlan = plansRes.data.rows.find(p => p.name.includes('Pilates Reformer'));

    // 5. Issue Subscription Pass
    await u.click('[data-view=subscriptions]');
    await u.loaded();
    await u.click('#btn-add-sub');
    await u.open();
    // Select the member and the plan in dropdowns
    await p.eval(`(() => {
      const mSel = document.getElementById('f-memberId');
      if (mSel) { mSel.value = ${J(createdMember.id)}; mSel.dispatchEvent(new Event('change', {bubbles:true})); }
      const pSel = document.getElementById('f-planId');
      if (pSel) { pSel.value = ${J(newPlan.id)}; pSel.dispatchEvent(new Event('change', {bubbles:true})); }
    })()`);
    await u.click('#form-save');
    await u.closed();

    const subList = await call('membership.subscriptions.list', { memberId: createdMember.id });
    assert.ok(subList.data.rows.length >= 1, 'subscription pass issued');
    assert.equal(subList.data.rows[0].planName, newPlan.name);

    // 6. Fee Payment Receipt
    await u.click('[data-view=payments]');
    await u.loaded();
    await u.click('#btn-add-pay');
    await u.open();
    await p.eval(`(() => {
      const mSel = document.getElementById('f-memberId');
      if (mSel) { mSel.value = ${J(createdMember.id)}; mSel.dispatchEvent(new Event('change', {bubbles:true})); }
    })()`);
    await u.fill('f-amount', '9500');
    await u.fill('f-paymentMode', 'UPI');
    await u.fill('f-transactionRef', 'UPI-TXN-99887766');
    await u.click('#form-save');
    await u.closed();

    const payList = await call('membership.payments.list', { memberId: createdMember.id });
    assert.ok(payList.data.rows.length >= 1, 'payment recorded');

    // 7. Renewals Radar
    await u.click('[data-view=renewals]');
    await u.loaded();
    assert.ok(await p.eval('document.body.innerText.includes("Expiring in Next 14 Days")'), 'renewals radar loaded');
    assert.ok(await p.eval('document.body.innerText.includes("Lapsed Members")'), 'lapsed win-back loaded');

    // 8. Theme Toggle Test
    const initialTheme = await p.eval('document.documentElement.dataset.theme');
    await u.click('#theme-toggle');
    const newTheme = await p.eval('document.documentElement.dataset.theme');
    assert.notEqual(initialTheme, newTheme, 'theme toggled');

    // 9. Mobile Viewport (390x844 iPhone)
    await p.viewport(390, 844, true);
    await u.click('[data-view=overview]');
    await u.loaded();
    assert.ok(await p.eval('document.querySelectorAll(".kpi").length >= 1'), 'kpis visible on mobile');
    assert.deepEqual(p.errors, [], 'no script errors throughout browser session');
  } finally {
    await p.close();
    await browser.close();
  }
});
