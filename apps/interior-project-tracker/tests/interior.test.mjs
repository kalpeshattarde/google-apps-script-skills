import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'owner@example.com') {
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData creates 3 projects with milestones, BOQ, POs, logs, and snags', () => {
  const { run } = setupApp();
  const res = run('seedSampleData()');
  assert.equal(res.projects, 3);
  assert.equal(res.boqItems, 3);
  assert.equal(res.milestones, 5);
  assert.equal(res.vendorOrders, 2);
  assert.equal(res.siteLogs, 2);
  assert.equal(res.snags, 2);

  // Re-run should refuse because data already exists
  const rerun = run('seedSampleData()');
  assert.ok(rerun.message.includes('already exists'));
});

test('interior.dashboard returns aggregated financials, margins, and radar data', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const dashRes = run("api('interior.dashboard', {})");
  assert.equal(dashRes.ok, true);
  const d = dashRes.data;

  assert.equal(d.activeProjectsCount, 3);
  assert.equal(d.totalContractValue, 2850000 + 4200000 + 1800000); // 88,50,000
  assert.ok(d.totalCollected > 0);
  assert.ok(d.totalVendorCommitted > 0);
  assert.ok(d.grossMarginEstimate > 0);
  assert.ok(Array.isArray(d.upcomingMilestones));
  assert.ok(Array.isArray(d.recentLogs));
});

test('projects CRUD and auto-generation of 5 default milestones', () => {
  const { run } = setupApp();

  const newPrjRes = run(`api('interior.projects.save', {
    record: {
      title: 'Green Glen Villa Interior',
      clientName: 'Sunil & Kavita Rao',
      clientPhone: '+91 98450 11223',
      clientEmail: 'sunil.rao@example.com',
      siteAddress: 'Villa 14, Green Glen Layout, Bellandur',
      city: 'Bengaluru',
      projectType: 'Residential',
      carpetAreaSqFt: 1800,
      contractValue: 3000000,
      targetHandoverDate: '2026-12-30',
      leadDesigner: 'Priya Mehta'
    }
  })`);

  assert.equal(newPrjRes.ok, true);
  const prj = newPrjRes.data;
  assert.equal(prj.projectCode, 'PRJ-001');
  assert.equal(prj.contractValue, 3000000);

  // Verify 5 default milestones were auto-created
  const mListRes = run(`api('interior.milestones.list', { projectId: '${prj.id}' })`);
  assert.equal(mListRes.ok, true);
  const milestones = mListRes.data;
  assert.equal(milestones.length, 5);
  assert.equal(milestones[0].percentage, 10);
  assert.equal(milestones[0].amount, 300000); // 10% of 30L
  assert.equal(milestones[1].amount, 600000); // 20% of 30L
  assert.equal(milestones[2].amount, 900000); // 30% of 30L
  assert.equal(milestones[3].amount, 750000); // 25% of 30L
  assert.equal(milestones[4].amount, 450000); // 15% of 30L
});

test('BOQ items management and total calculation', () => {
  const { run } = setupApp();

  const prjRes = run(`api('interior.projects.save', {
    record: { title: 'Studio Apartment', clientName: 'Amit Verma', contractValue: 800000 }
  })`);
  const prjId = prjRes.data.id;

  const boqRes = run(`api('interior.boq.save', {
    record: {
      projectId: '${prjId}',
      category: 'Carpentry & Modular',
      room: 'Living Room',
      itemDescription: 'TV Console unit with fluted oak finish',
      unit: 'r.ft',
      quantity: 12,
      unitRate: 1400
    }
  })`);

  assert.equal(boqRes.ok, true);
  assert.equal(boqRes.data.totalAmount, 16800);

  const listRes = run(`api('interior.boq.list', { projectId: '${prjId}' })`);
  assert.equal(listRes.ok, true);
  assert.equal(listRes.data.length, 1);

  // Delete BOQ item
  const delRes = run(`api('interior.boq.delete', { id: '${boqRes.data.id}' })`);
  assert.equal(delRes.ok, true);

  const listAfterDel = run(`api('interior.boq.list', { projectId: '${prjId}' })`);
  assert.equal(listAfterDel.data.length, 0);
});

test('stage payment receipt and WhatsApp payment request draft', () => {
  const { run } = setupApp();

  const prjRes = run(`api('interior.projects.save', {
    record: { title: 'Modern Flat', clientName: 'Deepak Joshi', clientPhone: '+919820055443', contractValue: 1000000 }
  })`);
  const prjId = prjRes.data.id;

  const mListRes = run(`api('interior.milestones.list', { projectId: '${prjId}' })`);
  const m1 = mListRes.data[0]; // Stage 1 (10% = 1,00,000)

  // Record partial payment
  const partPayRes = run(`api('interior.milestones.recordPayment', {
    id: '${m1.id}',
    amount: 60000,
    paidDate: '2026-11-13',
    paymentMode: 'UPI Transfer',
    paymentRef: 'UPI-REF-001'
  })`);
  assert.equal(partPayRes.ok, true);
  assert.equal(partPayRes.data.paidAmount, 60000);
  assert.equal(partPayRes.data.status, 'Partially Paid');

  // WhatsApp draft for balance due
  const draftRes = run(`api('interior.milestones.whatsappDraft', { milestoneId: '${m1.id}' })`);
  assert.equal(draftRes.ok, true);
  assert.equal(draftRes.data.dueAmount, 40000);
  assert.ok(draftRes.data.message.includes('40,000'));
  assert.ok(draftRes.data.whatsappUrl.includes('wa.me'));

  // Complete full balance payment
  const fullPayRes = run(`api('interior.milestones.recordPayment', {
    id: '${m1.id}',
    amount: 40000,
    paymentRef: 'UPI-REF-002'
  })`);
  assert.equal(fullPayRes.ok, true);
  assert.equal(fullPayRes.data.status, 'Paid');
  assert.equal(fullPayRes.data.paidAmount, 100000);
});

test('vendor purchase orders delivery and payments', () => {
  const { run } = setupApp();

  const prjRes = run(`api('interior.projects.save', {
    record: { title: 'Luxury Penthouse', clientName: 'Tarun Shah', contractValue: 5000000 }
  })`);
  const prjId = prjRes.data.id;

  const poRes = run(`api('interior.vendorOrders.save', {
    record: {
      projectId: '${prjId}',
      vendorName: 'Royal Marble Co',
      tradeCategory: 'Marble, Granite & Tiles',
      description: 'Statuario Italian Marble 1200 sq.ft',
      orderAmount: 480000,
      expectedDeliveryDate: '2026-11-20'
    }
  })`);
  assert.equal(poRes.ok, true);
  const po = poRes.data;
  assert.equal(po.poNumber, 'PO-001');
  assert.equal(po.paymentStatus, 'Pending');

  // Record vendor payment
  const payRes = run(`api('interior.vendorOrders.recordPayment', {
    id: '${po.id}',
    amount: 240000,
    paymentRef: 'NEFT-MARBLE-01'
  })`);
  assert.equal(payRes.ok, true);
  assert.equal(payRes.data.paymentStatus, 'Partially Paid');

  // Update delivery
  const delivRes = run(`api('interior.vendorOrders.updateDelivery', {
    id: '${po.id}',
    deliveryStatus: 'Delivered at Site'
  })`);
  assert.equal(delivRes.ok, true);
  assert.equal(delivRes.data.deliveryStatus, 'Delivered at Site');
});

test('daily site logs and WhatsApp client update draft', () => {
  const { run } = setupApp();

  const prjRes = run(`api('interior.projects.save', {
    record: { title: 'Bespoke Bungalow', clientName: 'Kunal Kapoor', clientPhone: '+919811099887', contractValue: 6000000 }
  })`);
  const prjId = prjRes.data.id;

  const logRes = run(`api('interior.siteLogs.save', {
    record: {
      projectId: '${prjId}',
      phase: 'False Ceiling & POP',
      summary: 'Gypsum ceiling framing finished in living & dining area.',
      manpowerCount: 6,
      tradesOnSite: '4 POP Masons, 2 Electricians',
      issuesBlockers: 'Client approval needed for cove lighting Kelvin temperature.',
      mediaFolderUrl: 'https://drive.google.com/open?id=test_site_photos'
    }
  })`);
  assert.equal(logRes.ok, true);
  const logId = logRes.data.id;

  const draftRes = run(`api('interior.siteLogs.whatsappDraft', { logId: '${logId}' })`);
  assert.equal(draftRes.ok, true);
  assert.ok(draftRes.data.message.includes('Daily Site Progress Update'));
  assert.ok(draftRes.data.message.includes('6 workers'));
  assert.ok(draftRes.data.message.includes('Gypsum ceiling framing finished'));
  assert.ok(draftRes.data.whatsappUrl.includes('wa.me/919811099887'));
});

test('snag items lifecycle and resolution', () => {
  const { run } = setupApp();

  const prjRes = run(`api('interior.projects.save', {
    record: { title: 'Row House Renovation', clientName: 'Pooja Hegde', contractValue: 2000000 }
  })`);
  const prjId = prjRes.data.id;

  const snagRes = run(`api('interior.snags.save', {
    record: {
      projectId: '${prjId}',
      locationRoom: 'Master Toilet',
      itemDescription: 'Shower mixer plate loose',
      severity: 'Minor',
      assignedVendor: 'Plumbing Contractor'
    }
  })`);
  assert.equal(snagRes.ok, true);
  const snagId = snagRes.data.id;
  assert.equal(snagRes.data.status, 'Open');

  // Resolve snag
  const resolveRes = run(`api('interior.snags.resolve', {
    id: '${snagId}',
    notes: 'Tightened and waterproof silicone applied.'
  })`);
  assert.equal(resolveRes.ok, true);
  assert.equal(resolveRes.data.status, 'Resolved');
  assert.ok(resolveRes.data.resolvedDate);
});

test('interiorDailyDigest lease protection and summary metrics', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const digest1 = run('interiorDailyDigest_()');
  assert.equal(digest1.status, 'sent');
  assert.ok(digest1.summary);

  // Immediate rerun on the same day should skip due to lease. interiorDailyDigest() is public, so any page
  // visitor can call it: it returns only the outcome, never the project summary.
  const digest2 = run('interiorDailyDigest()');
  assert.equal(digest2.status, 'skipped');
  assert.equal(digest2.reason, 'already_run_today');
  assert.deepEqual(Object.keys(digest2).sort(), ['reason', 'status']);
});
