import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'owner@example.com') {
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData creates sample enquiries, quotes, bookings, milestones, travellers, suppliers', () => {
  const { run } = setupApp();
  const res = run('seedSampleData()');
  assert.equal(res.enquiries, 3);
  assert.equal(res.quotations, 3);
  assert.equal(res.bookings, 2);
  assert.equal(res.payments, 6);
  assert.equal(res.travellers, 5);
  assert.equal(res.suppliers, 1);

  // Re-run should refuse because data already exists
  const rerun = run('seedSampleData()');
  assert.ok(rerun.message.includes('already exists'));
});

test('travel.dashboard returns aggregated GMV, collected, receivables, margins, and radar data', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const dashRes = run("api('travel.dashboard', {})");
  assert.equal(dashRes.ok, true);
  const d = dashRes.data;

  assert.equal(d.activeEnquiriesCount, 1); // Sample 3 is 'Quoted', Sample 1 & 2 are 'Won'
  assert.equal(d.confirmedBookingsCount, 2); // Sample 1 (Kashmir) & Sample 2 (Dubai)
  assert.equal(d.totalGmv, 128100 + 281400); // 4,09,500
  assert.equal(d.totalCollected, 128100 + 168840); // 2,96,940
  assert.equal(d.totalReceivable, 112560);
  assert.equal(d.grossMargin, 24000 + 48000); // Kashmir 24k + Dubai 48k = 72,000
  assert.ok(Array.isArray(d.upcomingDepartures));
  assert.ok(Array.isArray(d.pendingPayments));
});

test('enquiries CRUD, code generation, and search filtering', () => {
  const { run } = setupApp();

  const newEnqRes = run(`api('travel.enquiries.save', {
    record: {
      clientName: 'Aditya & Ritu Sen',
      clientPhone: '+91 98300 44556',
      clientEmail: 'aditya.sen@example.com',
      destination: 'Switzerland & Paris 8N/9D',
      preferredDate: '2026-11-20',
      durationDays: 9,
      adults: 2,
      children: 1,
      budget: 550000,
      tripType: 'Family Vacation',
      source: 'Website',
      specialRequests: 'Jungfraujoch Top of Europe, Lucerne lake cruise, Eiffel Tower summit tickets'
    }
  })`);

  assert.equal(newEnqRes.ok, true);
  const enq = newEnqRes.data;
  assert.equal(enq.enquiryCode, 'TRP-ENQ-001');
  assert.equal(enq.destination, 'Switzerland & Paris 8N/9D');
  assert.equal(enq.status, 'New');

  // Search enquiries
  const searchRes = run(`api('travel.enquiries.list', { search: 'Switzerland' })`);
  assert.equal(searchRes.ok, true);
  assert.equal(searchRes.data.rows.length, 1);
  assert.equal(searchRes.data.rows[0].clientName, 'Aditya & Ritu Sen');

  // Get enquiry details
  const getRes = run(`api('travel.enquiries.get', { id: '${enq.id}' })`);
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.enquiry.enquiryCode, 'TRP-ENQ-001');
  assert.equal(getRes.data.quotes.length, 0);
});

test('quotations calculation, price per adult, and enquiry status auto-update', () => {
  const { run } = setupApp();

  const enqRes = run(`api('travel.enquiries.save', {
    record: {
      clientName: 'Prashant Joshi',
      destination: 'Maldives Overwater Villa',
      adults: 2,
      budget: 300000
    }
  })`);
  const enqId = enqRes.data.id;
  assert.equal(enqRes.data.status, 'New');

  const quoteRes = run(`api('travel.quotations.save', {
    record: {
      enquiryId: '${enqId}',
      title: 'Romantic Maldives 4N Water Villa All-Inclusive',
      destination: 'Maldives',
      departureDate: '2026-12-15',
      returnDate: '2026-12-19',
      adults: 2,
      children: 0,
      netCost: 200000,
      marginAmount: 40000,
      gstTcsAmount: 12000,
      totalQuotedPrice: 252000,
      itineraryOverview: '4 Nights in Sunset Water Villa with private plunge pool and shared speedboat transfers'
    }
  })`);

  assert.equal(quoteRes.ok, true);
  const q = quoteRes.data;
  assert.ok(q.quoteCode.startsWith('QT-'));
  assert.equal(q.sellingPrice, 240000);
  assert.equal(q.pricePerAdult, 126000); // 252000 / 2

  // Verify enquiry status automatically transitioned to Quoted
  const updatedEnq = run(`api('travel.enquiries.get', { id: '${enqId}' })`).data.enquiry;
  assert.equal(updatedEnq.status, 'Quoted');

  // WhatsApp Proposal Draft
  const waRes = run(`api('travel.quotations.whatsappDraft', { quoteId: '${q.id}' })`);
  assert.equal(waRes.ok, true);
  assert.ok(waRes.data.draft.includes('Custom Holiday Itinerary Proposal'));
  assert.ok(waRes.data.draft.includes('Maldives'));
});

test('accept quotation converts to booking, creates 3 payment milestones, and allocates passenger slots', () => {
  const { run } = setupApp();

  const enqRes = run(`api('travel.enquiries.save', {
    record: {
      clientName: 'Karan Mehra',
      clientPhone: '+919876543210',
      clientEmail: 'karan.m@example.com',
      destination: 'Vietnam & Cambodia 7N/8D',
      adults: 2,
      children: 1
    }
  })`);
  const enqId = enqRes.data.id;

  const quoteRes = run(`api('travel.quotations.save', {
    record: {
      enquiryId: '${enqId}',
      title: 'Vietnam & Angkor Wat Heritage Tour 7N/8D',
      destination: 'Hanoi, Halong Bay & Siem Reap',
      departureDate: '2026-12-20',
      returnDate: '2026-12-28',
      adults: 2,
      children: 1,
      netCost: 150000,
      marginAmount: 30000,
      gstTcsAmount: 9000,
      totalQuotedPrice: 189000
    }
  })`);
  const quoteId = quoteRes.data.id;

  // Accept Quote
  const acceptRes = run(`api('travel.quotations.accept', { quoteId: '${quoteId}' })`);
  assert.equal(acceptRes.ok, true);
  const bkg = acceptRes.data.booking;
  assert.ok(bkg.bookingCode.startsWith('BKG-'));
  assert.equal(bkg.totalPackagePrice, 189000);
  assert.equal(bkg.advanceRequired, 56700); // 30%
  assert.equal(bkg.balanceDue, 189000);
  assert.equal(bkg.bookingStatus, 'Confirmed');

  // Verify Quote status updated to Accepted and Enquiry to Won
  const quoteCheck = run(`api('travel.quotations.get', { id: '${quoteId}' })`).data;
  assert.equal(quoteCheck.status, 'Accepted');
  const enqCheck = run(`api('travel.enquiries.get', { id: '${enqId}' })`).data.enquiry;
  assert.equal(enqCheck.status, 'Won');

  // Verify 3 milestone payments were auto-created
  const payments = acceptRes.data.payments;
  assert.equal(payments.length, 3);
  assert.equal(payments[0].milestoneTitle, 'Advance Booking Deposit (30%)');
  assert.equal(payments[0].amountDue, 56700);
  assert.equal(payments[1].milestoneTitle, 'Mid-Payment for Vouchers & Visas (40%)');
  assert.equal(payments[1].amountDue, 75600); // 40% of 189000
  assert.equal(payments[2].milestoneTitle, 'Final Balance Payment (30%)');
  assert.equal(payments[2].amountDue, 56700); // Remaining 30%

  // Verify passenger slots (2 adults + 1 child = 3 travellers)
  const travellers = acceptRes.data.travellers;
  assert.equal(travellers.length, 3);
  assert.equal(travellers[0].fullName, 'Karan Mehra');
  assert.equal(travellers[0].docsStatus, 'Pending');
});

test('payments recording updates booking balance atomically and generates WhatsApp draft', () => {
  const { run } = setupApp();

  // Create booking
  const bkgRes = run(`api('travel.bookings.save', {
    record: {
      clientName: 'Nitin Gadre',
      destination: 'Mauritius Beach Resort',
      totalPackagePrice: 200000,
      advanceRequired: 60000,
      totalCollected: 0,
      balanceDue: 200000
    }
  })`);
  const bkgId = bkgRes.data.id;

  // Add payment milestone
  const payRes = run(`({ ok: true, data: Db.create('Payments', {
      bookingId: '${bkgId}',
      stageNumber: 1,
      milestoneTitle: 'Advance Deposit',
      amountDue: 60000,
      amountPaid: 0,
      dueDate: '2026-11-20',
      status: 'Pending'
    }) })`);
  const payId = payRes.data.id;

  // Record receipt
  const receiptRes = run(`api('travel.payments.recordReceipt', {
    paymentId: '${payId}',
    amountPaid: 60000,
    paymentDate: '2026-11-15',
    paymentMode: 'UPI',
    transactionRef: 'UPI-NITIN-7788',
    receiptNotes: 'Token cleared'
  })`);
  assert.equal(receiptRes.ok, true);
  assert.equal(receiptRes.data.payment.status, 'Paid');
  assert.equal(receiptRes.data.totalCollected, 60000);

  // Verify Booking balance was atomically recalculated
  const bkgCheck = run(`api('travel.bookings.get', { id: '${bkgId}' })`).data.booking;
  assert.equal(bkgCheck.totalCollected, 60000);
  assert.equal(bkgCheck.balanceDue, 140000);

  // WhatsApp Payment Draft
  const payDraft = run(`api('travel.payments.whatsappDraft', { paymentId: '${payId}' })`);
  assert.equal(payDraft.ok, true);
  assert.ok(payDraft.data.draft.includes('Payment Milestone Due'));
  assert.ok(!payDraft.data.draft.includes('HDFC Bank'), 'no bank account written into the app (v0.3.1)');
});

test('traveller document verification and document checklist reminder draft', () => {
  const { run } = setupApp();

  const bkgRes = run(`api('travel.bookings.save', {
    record: {
      clientName: 'Deepak Chopra',
      destination: 'Singapore & Sentosa',
      totalPackagePrice: 150000,
      departureDate: '2026-12-01'
    }
  })`);
  const bkgId = bkgRes.data.id;

  const travRes = run(`api('travel.travellers.save', {
    record: {
      bookingId: '${bkgId}',
      fullName: 'Deepak Chopra',
      age: 38,
      idType: 'Passport',
      idNumber: 'V9988112',
      visaStatus: 'Applied',
      docsStatus: 'Pending'
    }
  })`);
  const travId = travRes.data.id;

  // Verify docs
  const verifyRes = run(`api('travel.travellers.verifyDocs', { travellerId: '${travId}', status: 'Verified' })`);
  assert.equal(verifyRes.ok, true);
  assert.equal(verifyRes.data.docsStatus, 'Verified');

  // WhatsApp Document Checklist Draft
  const docsDraft = run(`api('travel.travellers.whatsappDocsDraft', { bookingId: '${bkgId}' })`);
  assert.equal(docsDraft.ok, true);
  assert.ok(docsDraft.data.draft.includes('Traveller Documents Checklist Reminder'));
  assert.ok(docsDraft.data.draft.includes('Passport Front & Last Page'));
  assert.ok(docsDraft.data.draft.includes('Deepak Chopra'));
});

test('suppliers management and daily digest lease protection', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  // Supplier voucher creation
  const bkg = run(`api('travel.bookings.list', {})`).data.rows[0];
  const supRes = run(`api('travel.suppliers.save', {
    record: {
      bookingId: '${bkg.id}',
      supplierType: 'Transport / Cab',
      supplierName: 'Kashmir Luxury Cabs',
      confirmationRef: 'CAB-9921',
      costAmount: 18000,
      paidToSupplier: 18000,
      voucherStatus: 'Confirmed'
    }
  })`);
  assert.equal(supRes.ok, true);
  assert.equal(supRes.data.supplierName, 'Kashmir Luxury Cabs');

  // Daily digest
  assert.ok(run("Triggers.specs_().some(s => s.handler === 'travelDailyDigest' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const digestRes = run('travelDailyDigest_()');
  assert.equal(digestRes.ok, true);
  assert.equal(digestRes.sent, 1, 'delivered to the one admin (inbox + e-mail)');
  assert.ok(run("Db.all('Notifications').some(n => n.recipient === 'owner@example.com' && /Daily Travel Operations Digest/.test(n.title))"));
  assert.ok(digestRes.summary.totalGmv > 0);
  // The trigger's public handler: callable from the page by any visitor, so it returns no client data
  const again = run('travelDailyDigest()');
  assert.equal(again.reason, 'already_sent_today', 'a retried trigger sends nothing');
  assert.deepEqual(Object.keys(again).sort(), ['reason', 'sent']);
});

test('unified travel.whatsapp handles enquiry, quote, payment, and docs workflows with phone normalization', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const enqs = run("api('travel.enquiries.list', {})").data.rows;
  const quotes = run("api('travel.quotations.list', {})").data.rows;
  const bkgs = run("api('travel.bookings.list', {})").data.rows;
  const pays = run("api('travel.payments.list', {})").data.rows;

  // 1. Enquiry WhatsApp acknowledgement
  const enqDraft = run(`api('travel.whatsapp', { type: 'enquiry', id: '${enqs[0].id}' })`);
  assert.equal(enqDraft.ok, true);
  assert.ok(enqDraft.data.url.startsWith('https://wa.me/'));
  assert.ok(enqDraft.data.text.includes('Enquiry Acknowledgment'));
  assert.ok(enqDraft.data.text.includes(enqs[0].destination));

  // 2. Quote WhatsApp holiday proposal
  const quoteDraft = run(`api('travel.whatsapp', { type: 'quote', quoteId: '${quotes[0].id}' })`);
  assert.equal(quoteDraft.ok, true);
  assert.ok(quoteDraft.data.url.startsWith('https://wa.me/'));
  assert.ok(quoteDraft.data.text.includes('Holiday Itinerary Proposal'));
  assert.ok(quoteDraft.data.text.includes(quotes[0].title));

  // 3. Payment WhatsApp milestone reminder
  const payDraft = run(`api('travel.whatsapp', { type: 'payment', paymentId: '${pays[0].id}' })`);
  assert.equal(payDraft.ok, true);
  assert.ok(payDraft.data.url.startsWith('https://wa.me/'));
  assert.ok(payDraft.data.text.includes('Payment Milestone Due'));

  // 4. Docs WhatsApp checklist reminder
  const docsDraft = run(`api('travel.whatsapp', { type: 'docs', bookingId: '${bkgs[0].id}' })`);
  assert.equal(docsDraft.ok, true);
  assert.ok(docsDraft.data.url.startsWith('https://wa.me/'));
  assert.ok(docsDraft.data.text.includes('Traveller Documents Checklist Reminder'));

  // 5. Validation error on missing parameters
  const errRes = run("api('travel.whatsapp', {})");
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error.code, 'VALIDATION');
});
