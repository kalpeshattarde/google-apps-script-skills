// Domain unit tests for AKcelerateHQ Recruitment Pipeline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setup() {
  const user = 'recruiter.admin@example.com';
  const ctx = loadGs(FILES, { activeUser: () => user, effectiveUser: () => user });
  ctx.run('setupDatabase()');
  return ctx;
}

test('client creation, validation and retrieval', () => {
  const { run } = setup();

  // Valid client
  const res = run(`api('recruitment.clients.save', {
    record: {
      name: 'Starlight Fintech Pvt Ltd',
      industry: 'Fintech',
      city: 'Bengaluru',
      contactName: 'Sneha Roy',
      contactEmail: 'sneha@starlight.example',
      contactPhone: '5552011223',
      feePercent: 10,
      guaranteeDays: 90,
      notes: 'Series A startup'
    }
  })`);
  assert.equal(res.ok, true, 'client saved');
  assert.equal(res.data.name, 'Starlight Fintech Pvt Ltd');
  assert.equal(res.data.contactPhone, '915552011223');
  assert.equal(res.data.feePercent, 10);
  assert.equal(res.data.guaranteeDays, 90);

  // Missing name fails
  const missingName = run(`api('recruitment.clients.save', { record: { city: 'Pune' } })`);
  assert.equal(missingName.ok, false);
  assert.equal(missingName.error.code, 'VALIDATION');

  // Search clients
  const list = run(`api('recruitment.clients.list', { search: 'starlight' })`);
  assert.equal(list.ok, true);
  assert.equal(list.data.total, 1);
  assert.equal(list.data.rows[0].name, 'Starlight Fintech Pvt Ltd');

  // Get client details
  const getRes = run(`api('recruitment.clients.get', { id: '${res.data.id}' })`);
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.client.id, res.data.id);
  assert.ok(Array.isArray(getRes.data.openings));
});

test('job openings creation and validation', () => {
  const { run } = setup();

  const client = run(`api('recruitment.clients.save', {
    record: { name: 'Acme Software', city: 'Pune' }
  })`).data;

  // Valid opening
  const op = run(`api('recruitment.openings.save', {
    record: {
      clientId: '${client.id}',
      title: 'Senior Frontend Engineer',
      department: 'Engineering',
      positions: 2,
      minExp: 4,
      maxExp: 7,
      minCtc: 1500000,
      maxCtc: 2200000,
      workMode: 'Remote',
      primarySkills: 'React, TypeScript, CSS',
      targetDate: '2026-12-31'
    }
  })`);
  assert.equal(op.ok, true);
  assert.equal(op.data.title, 'Senior Frontend Engineer');
  assert.equal(op.data.clientName, 'Acme Software');
  assert.equal(op.data.positions, 2);
  assert.equal(op.data.minCtc, 1500000);
  assert.equal(op.data.maxCtc, 2200000);

  // Missing client fails
  const badClient = run(`api('recruitment.openings.save', { record: { title: 'Backend Dev' } })`);
  assert.equal(badClient.ok, false);
  assert.equal(badClient.error.code, 'VALIDATION');

  // Missing title fails
  const badTitle = run(`api('recruitment.openings.save', { record: { clientId: '${client.id}' } })`);
  assert.equal(badTitle.ok, false);
  assert.equal(badTitle.error.code, 'VALIDATION');

  // List openings
  const list = run(`api('recruitment.openings.list', { clientId: '${client.id}' })`);
  assert.equal(list.ok, true);
  assert.equal(list.data.total, 1);
  assert.equal(list.data.rows[0].title, 'Senior Frontend Engineer');
});

test('candidate creation and applications pipeline lifecycle', () => {
  const { run } = setup();

  // Create client and opening
  const client = run(`api('recruitment.clients.save', {
    record: { name: 'CloudScale Corp', feePercent: 8.33, guaranteeDays: 90 }
  })`).data;

  const opening = run(`api('recruitment.openings.save', {
    record: { clientId: '${client.id}', title: 'DevOps Engineer', minCtc: 1800000, maxCtc: 2500000 }
  })`).data;

  // Create candidate
  const candidate = run(`api('recruitment.candidates.save', {
    record: {
      name: 'Rohan Deshpande',
      email: 'rohan.d@example.com',
      phone: '9822112233',
      city: 'Pune',
      currentCompany: 'TCS',
      currentRole: 'Cloud Engineer',
      totalExp: 5.5,
      currentCtc: 1400000,
      expectedCtc: 2000000,
      noticePeriod: 30,
      primarySkills: 'AWS, Kubernetes, Terraform'
    }
  })`).data;

  assert.equal(candidate.name, 'Rohan Deshpande');
  assert.equal(candidate.phone, '919822112233');

  // Submit candidate to opening
  const appRes = run(`api('recruitment.applications.save', {
    record: {
      openingId: '${opening.id}',
      candidateId: '${candidate.id}',
      stage: 'Submitted',
      rating: 4,
      notes: 'Profile submitted to hiring manager'
    }
  })`);
  assert.equal(appRes.ok, true);
  assert.equal(appRes.data.stage, 'Submitted');
  assert.equal(appRes.data.candidateName, 'Rohan Deshpande');
  assert.equal(appRes.data.openingTitle, 'DevOps Engineer');

  // Duplicate submission for same opening is prevented
  const dup = run(`api('recruitment.applications.save', {
    record: {
      openingId: '${opening.id}',
      candidateId: '${candidate.id}'
    }
  })`);
  assert.equal(dup.ok, false);
  assert.equal(dup.error.code, 'DUPLICATE');

  // Schedule an interview
  const interviewRes = run(`api('recruitment.interviews.save', {
    record: {
      applicationId: '${appRes.data.id}',
      roundName: 'Technical Round 1',
      scheduledDate: '2026-11-20',
      scheduledTime: '14:00',
      mode: 'Video Call',
      meetingLink: 'https://meet.google.com/test-meet',
      interviewer: 'Lead Architect'
    }
  })`);
  assert.equal(interviewRes.ok, true);
  assert.equal(interviewRes.data.roundName, 'Technical Round 1');
  assert.ok(interviewRes.data.scheduledDate);

  // Check that application stage auto-advanced to Interviewing
  const appCheck = run(`api('recruitment.applications.list', { openingId: '${opening.id}' })`).data.rows[0];
  assert.equal(appCheck.stage, 'Interviewing');

  // Complete interview with positive feedback
  const intUpdate = run(`api('recruitment.interviews.status', {
    id: '${interviewRes.data.id}',
    status: 'Completed',
    outcome: 'Pass',
    rating: 5,
    feedback: 'Excellent Kubernetes hands-on knowledge'
  })`);
  assert.equal(intUpdate.ok, true);
  assert.equal(intUpdate.data.status, 'Completed');
  assert.equal(intUpdate.data.outcome, 'Pass');

  // Move candidate to Joined -> Placement billing record must be automatically created
  const joinMove = run(`api('recruitment.applications.move', {
    id: '${appRes.data.id}',
    stage: 'Joined',
    offeredCtc: 2100000,
    joiningDate: '2026-11-25'
  })`);
  assert.equal(joinMove.ok, true);
  assert.equal(joinMove.data.stage, 'Joined');
  assert.equal(joinMove.data.offeredCtc, 2100000);

  // Verify Placements table has recorded the placement with accurate fee calculation
  const placements = run(`api('recruitment.placements.list', { clientId: '${client.id}' })`).data;
  assert.equal(placements.total, 1);
  const p = placements.rows[0];
  assert.equal(p.candidateName, 'Rohan Deshpande');
  assert.equal(p.offeredCtc, 2100000);
  assert.equal(p.feePercent, 8.33);
  // Expected fee: 2100000 * 0.0833 = 174930
  assert.equal(p.feeAmount, 174930);
  assert.equal(p.status, 'Pending Invoice');
  assert.equal(p.guaranteeDays, 90);
  assert.ok(p.guaranteeExpiryDate);

  // Update placement invoice number and payment
  const billUpdate = run(`api('recruitment.placements.save', {
    id: '${p.id}',
    record: {
      invoiceNumber: 'INV-2026-001',
      invoicedDate: '2026-11-26',
      dueDate: '2026-12-26',
      status: 'Invoiced'
    }
  })`);
  assert.equal(billUpdate.ok, true);
  assert.equal(billUpdate.data.invoiceNumber, 'INV-2026-001');
  assert.equal(billUpdate.data.status, 'Invoiced');

  // Verify candidate status updated to Placed
  const candCheck = run(`api('recruitment.candidates.get', { id: '${candidate.id}' })`).data.candidate;
  assert.equal(candCheck.status, 'Placed');
});

test('dashboard metrics and staff daily digest execution', () => {
  const { run } = setup();

  // Run seedSampleData
  const seed = run('seedSampleData()');
  assert.ok(seed.clients >= 3);
  assert.ok(seed.openings >= 4);

  // Fetch dashboard
  const dash = run("api('recruitment.dashboard', {})");
  assert.equal(dash.ok, true);
  assert.ok(dash.data.activeClients >= 3);
  assert.ok(dash.data.activeOpenings >= 3);
  assert.ok(dash.data.candidatesInPipeline >= 3);
  assert.ok(dash.data.totalPlacementsCount >= 1);
  assert.ok(dash.data.totalPlacementFees > 0);

  // Execute daily digest
  const digestRes = run('recruitmentDailyDigest_()');
  assert.equal(digestRes.ok, true);

  // Second run on same day is skipped by lease
  const digestRepeat = run('recruitmentDailyDigest_()');
  assert.equal(digestRepeat.skipped, true);
  assert.equal(digestRepeat.reason, 'already_run');
});

test('whatsapp workflows: interview invite, offer alert, and client chase', () => {
  const { run } = setup();
  run('seedSampleData()');

  // 1. WhatsApp Interview invite
  const interviews = run("api('recruitment.interviews.list', {})").data.rows;
  assert.ok(interviews.length > 0, 'interviews found');
  const iv = interviews[0];

  const waIv = run(`api('recruitment.whatsapp', { interviewId: '${iv.id}' })`);
  assert.equal(waIv.ok, true);
  assert.equal(waIv.data.type, 'interview');
  assert.ok(waIv.data.text.includes(iv.candidateName));
  assert.ok(waIv.data.text.includes(iv.roundName));
  assert.ok(waIv.data.text.includes('Interview Schedule:'));
  assert.ok(waIv.data.url.startsWith('https://wa.me/'));

  // 2. WhatsApp Job Offer
  const apps = run("api('recruitment.applications.list', {})").data.rows;
  assert.ok(apps.length > 0, 'applications found');
  const app = apps[0];

  // Set offered stage
  run(`api('recruitment.applications.move', { id: '${app.id}', stage: 'Offered', offeredCtc: 2400000, joiningDate: '2026-12-01' })`);

  const waOffer = run(`api('recruitment.whatsapp', { applicationId: '${app.id}' })`);
  assert.equal(waOffer.ok, true);
  assert.equal(waOffer.data.type, 'offer');
  assert.ok(waOffer.data.text.includes('Congratulations!'));
  assert.ok(waOffer.data.text.includes('24,00,000'));
  assert.ok(waOffer.data.text.includes('2026-12-01'));
  assert.ok(waOffer.data.url.startsWith('https://wa.me/'));

  // 3. WhatsApp Client Chase for feedback
  const waChase = run(`api('recruitment.whatsapp', { applicationId: '${app.id}', type: 'client_chase' })`);
  assert.equal(waChase.ok, true);
  assert.equal(waChase.data.type, 'client_chase');
  assert.ok(waChase.data.text.includes('Following up'));
  assert.ok(waChase.data.text.includes(app.candidateName));
});
