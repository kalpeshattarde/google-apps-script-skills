// Browser checks of production Index.html/Code.gs on fakes for Travel Booking Tracker. No Google login or real sends.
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

test('travel agency UI: overview → enquiry creation with XSS probe → quote creation → quote accept & booking → passenger docs & mobile layout', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const probeName = 'Bespoke Explorer <img src=x onerror="window.injected=1">';

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with sample metrics
    assert.equal(await p.eval('document.querySelectorAll(".kpi").length'), 6, '6 KPI cards rendered');

    // 2. Navigate to Enquiries and create an enquiry with XSS probe
    await u.click('[data-view=enquiries]');
    await u.loaded();
    await u.click('#btn-add-enquiry');
    await u.open();
    await u.fill('f-clientName', probeName);
    await u.fill('f-clientPhone', '+919876500000');
    await u.fill('f-clientEmail', 'explorer@example.com');
    await u.fill('f-destination', 'Ladakh Bike Expedition 7N/8D');
    await u.fill('f-preferredDate', '2026-12-15');
    await u.fill('f-durationDays', '8');
    await u.fill('f-adults', '2');
    await u.fill('f-budget', '120000');
    await u.fill('f-specialRequests', 'Royal Enfield 500cc bikes with mechanic backup van');
    await u.click('#form-save');
    await u.closed();

    const enqRes = await call('travel.enquiries.list', { search: 'Ladakh' });
    assert.ok(enqRes.data.rows.length >= 1, 'enquiry created');
    const createdEnquiry = enqRes.data.rows[0];
    assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false, 'XSS rejected/escaped');

    // 3. Create Quotation for this enquiry
    await u.click('[data-view=quotations]');
    await u.loaded();
    await u.click('#btn-create-quote');
    await u.open();
    await u.fill('f-enquiryId', createdEnquiry.id);
    await u.fill('f-title', 'Ladakh Winter Expedition & Pangong Tso 7N/8D');
    await u.fill('f-destination', 'Leh Ladakh');
    await u.fill('f-departureDate', '2026-12-15');
    await u.fill('f-returnDate', '2026-12-22');
    await u.fill('f-adults', '2');
    await u.fill('f-netCost', '80000');
    await u.fill('f-marginAmount', '20000');
    await u.fill('f-gstTcsAmount', '5000');
    await u.fill('f-itineraryOverview', 'Day 1: Leh acclimatization. Day 2: Sham Valley. Day 3-4: Nubra Valley via Khardung La. Day 5: Pangong Tso Lake stay. Day 6: Hemis & Thiksey Monastery. Day 7: Leh departure.');
    await u.fill('f-hotelDetails', 'Grand Dragon Leh (Deluxe Room) + Luxury Swiss Tents at Nubra and Pangong (MAP Plan)');
    await u.click('#form-save');
    await u.closed();

    const quoteRes = await call('travel.quotations.list', { enquiryId: createdEnquiry.id });
    assert.ok(quoteRes.data.rows.length >= 1, 'quotation saved');
    assert.equal(quoteRes.data.rows[0].totalQuotedPrice, 105000);

    // 4. Accept quotation and convert to booking
    const acceptRes = await call('travel.quotations.accept', { quoteId: quoteRes.data.rows[0].id });
    assert.equal(acceptRes.ok, true, 'quotation accepted');
    const createdBooking = acceptRes.data.booking;
    assert.equal(createdBooking.totalPackagePrice, 105000);
    assert.equal(createdBooking.bookingStatus, 'Confirmed');

    // 5. Check Bookings view
    await u.click('[data-view=bookings]');
    await u.loaded();
    assert.ok(await p.eval(`document.body.innerText.includes(${J(createdBooking.bookingCode)})`), 'booking code displayed');

    // 6. Record payment on the booking milestone
    const payListRes = await call('travel.payments.list', { bookingId: createdBooking.id });
    assert.equal(payListRes.data.rows.length, 3, '3 milestones created');
    const pay1 = payListRes.data.rows[0];

    const payReceiptRes = await call('travel.payments.recordReceipt', {
      paymentId: pay1.id,
      amountPaid: pay1.amountDue,
      paymentDate: '2026-11-14',
      paymentMode: 'UPI',
      transactionRef: 'UPI-TEST-10029',
      receiptNotes: 'Token payment received via UPI'
    });
    assert.equal(payReceiptRes.ok, true);

    // 7. Check Travellers view
    await u.click('[data-view=travellers]');
    await u.loaded();
    await u.click('#btn-add-pax');
    await u.open();
    // Select the first booking from the dropdown options
    await p.eval('(() => { const sel = document.getElementById("f-bookingId"); sel.selectedIndex = 0; sel.dispatchEvent(new Event("change", {bubbles:true})); })()');
    await u.fill('f-fullName', 'Aditi Verma');
    await u.fill('f-age', '28');
    await u.fill('f-idType', 'Passport');
    await u.fill('f-idNumber', 'T8899221');
    await u.click('#form-save');
    await u.closed();

    const paxList = await call('travel.travellers.list', { search: 'Aditi' });
    assert.ok(paxList.data.rows.length >= 1, 'passenger added');

    // 8. Mobile viewport verification (390x844 iPhone)
    await p.viewport(390, 844, true);
    await u.click('[data-view=overview]');
    await u.loaded();

    const mobileKpis = await p.eval('document.querySelectorAll(".kpi").length');
    assert.equal(mobileKpis, 6, 'KPIs display on mobile');
    const hasNav = await p.eval('document.querySelector(".nav") !== null');
    assert.equal(hasNav, true, 'Navigation exists on mobile');
    assert.deepEqual(p.errors, [], 'no client-side JS runtime errors');
  } finally {
    await p.close();
    await browser.close();
  }
});
