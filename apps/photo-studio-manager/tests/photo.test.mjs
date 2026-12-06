import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'photographer@example.com', role = 'admin') {
  const env = loadGs(FILES, {
    activeUser: () => user,
    effectiveUser: () => 'photographer@example.com'
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates shoots, gear, shots, proofing and payments', () => {
  const { run } = setupApp();
  const res = run('PhotoModule.seedSampleData({ email: "photographer@example.com", role: "admin" })');

  assert.equal(res.shoots, 3);
  assert.equal(res.gear, 6);
  assert.equal(res.shots, 5);
  assert.equal(res.proofing, 2);
  assert.equal(res.payments, 5);

  const dash = run('api("dashboard.get")');
  assert.ok(dash.ok);
  assert.ok(dash.data.kpis.activeShoots >= 2);
  assert.ok(dash.data.kpis.pendingProofing >= 1);
  assert.ok(dash.data.kpis.totalOutstanding > 0);
  assert.ok(Array.isArray(dash.data.shootsToday));
  assert.ok(Array.isArray(dash.data.pendingProofing));
});

test('shoots lifecycle: create, list, get and update', () => {
  const { run } = setupApp();

  const created = run(`api('shoots.create', {
    clientName: 'Kunal & Riya Engagement',
    clientPhone: '+919876543210',
    clientEmail: 'kunal@example.com',
    shootType: 'Pre-Wedding',
    shootDate: '2026-12-15',
    callTime: '06:00 AM',
    location: 'Fort Aguada, Goa',
    totalPackageFee: 80000,
    advanceDeposit: 24000,
    assignedLead: 'Tara Dsouza',
    notes: 'Drone beach sunrise session'
  })`);

  assert.ok(created.ok);
  assert.ok(created.data.id.startsWith('SHT-'));
  assert.equal(created.data.clientName, 'Kunal & Riya Engagement');
  assert.equal(created.data.totalPackageFee, 80000);
  assert.equal(created.data.advanceDeposit, 24000);
  assert.equal(created.data.balanceDue, 56000);
  assert.equal(created.data.stage, 'Booked');

  // Verify milestone payments
  const pmts = run(`api('payments.list', { shootId: '${created.data.id}' })`);
  assert.ok(pmts.ok);
  assert.equal(pmts.data.length, 3);

  // Verify gear checklist items
  const gear = run(`api('gear.list', { shootId: '${created.data.id}' })`);
  assert.ok(gear.ok);
  assert.ok(gear.data.length >= 6);

  // List with search
  const list = run(`api('shoots.list', { search: 'Fort Aguada' })`);
  assert.ok(list.ok);
  assert.equal(list.data.length, 1);

  // Get details
  const details = run(`api('shoots.get', { id: '${created.data.id}' })`);
  assert.ok(details.ok);
  assert.equal(details.data.shoot.clientName, 'Kunal & Riya Engagement');
  assert.ok(details.data.gallery);
});

test('stage workflow: advancing to Delivered enforces balanceDue zero', () => {
  const { run } = setupApp();

  const created = run(`api('shoots.create', {
    clientName: 'Test Brand Commercial',
    clientPhone: '+919876543210',
    shootType: 'Product Commercial',
    shootDate: '2026-11-20',
    location: 'Studio 1',
    totalPackageFee: 50000,
    advanceDeposit: 15000
  })`);
  assert.ok(created.ok);

  // Advancing to Culling, Proofing, Retouching succeeds
  const s1 = run(`api('shoots.updateStage', { id: '${created.data.id}', stage: 'Shot Completed' })`);
  assert.ok(s1.ok);

  const s2 = run(`api('shoots.updateStage', { id: '${created.data.id}', stage: 'Retouching' })`);
  assert.ok(s2.ok);

  // Advancing to Delivered while balanceDue = 35000 fails with BALANCE_DUE error
  const sFailed = run(`api('shoots.updateStage', { id: '${created.data.id}', stage: 'Delivered' })`);
  assert.equal(sFailed.ok, false);
  assert.equal(sFailed.error.code, 'BALANCE_DUE');

  // Force delivery override succeeds
  const sDelivered = run(`api('shoots.updateStage', { id: '${created.data.id}', stage: 'Delivered', forceDelivery: true, reason: 'Trusted repeat client' })`);
  assert.ok(sDelivered.ok);
  assert.equal(sDelivered.data.stage, 'Delivered');
});

test('gear checklists and shot lists: add, toggle and update', () => {
  const { run } = setupApp();

  // Add gear
  const gear = run(`api('gear.add', {
    shootId: 'SHT-2026-001',
    gearName: 'Godox AD600 Pro Strobe',
    category: 'Lighting & Modifiers',
    serialNo: 'GDX-001'
  })`);
  assert.ok(gear.ok);
  assert.equal(gear.data.preDepartureCheck, false);

  // Toggle pre-departure check
  const toggled = run(`api('gear.toggle', { id: '${gear.data.id}', type: 'pre' })`);
  assert.ok(toggled.ok);
  assert.equal(toggled.data.preDepartureCheck, true);

  // Add shot
  const shot = run(`api('shots.add', {
    shootId: 'SHT-2026-001',
    scene: 'Grand Fireworks Behind Couple Stage',
    priority: 'Mandatory',
    propsStyling: 'Wide angle 14mm, tripod'
  })`);
  assert.ok(shot.ok);
  assert.equal(shot.data.status, 'Pending');

  // Update shot status
  const updatedShot = run(`api('shots.updateStatus', { id: '${shot.data.id}', status: 'Captured' })`);
  assert.ok(updatedShot.ok);
  assert.equal(updatedShot.data.status, 'Captured');
});

test('proofing workflow: edit quota and lock picks advancing stage to Retouching', () => {
  const { run } = setupApp();
  run('PhotoModule.seedSampleData({ email: "photographer@example.com", role: "admin" })');

  // SHT-2026-002 is in Client Proofing
  const shootBefore = run(`api('shoots.get', { id: 'SHT-2026-002' })`);
  assert.equal(shootBefore.data.shoot.stage, 'Client Proofing');

  // Lock picks
  const locked = run(`api('proofing.lock', { shootId: 'SHT-2026-002', clientSelectedCount: 50 })`);
  assert.ok(locked.ok);
  assert.equal(locked.data.selectionStatus, 'Locked for Edit');
  assert.equal(locked.data.clientSelectedCount, 50);

  // Shoot stage advanced to Retouching
  const shootAfter = run(`api('shoots.get', { id: 'SHT-2026-002' })`);
  assert.equal(shootAfter.data.shoot.stage, 'Retouching');
});

test('milestone billing: record payment recalculates shoot balanceDue', () => {
  const { run } = setupApp();
  run('PhotoModule.seedSampleData({ email: "photographer@example.com", role: "admin" })');

  const before = run(`api('shoots.get', { id: 'SHT-2026-001' })`);
  const initialBal = Number(before.data.shoot.balanceDue); // 175000

  // Record shoot day payment PMT-2026-002 (100,000)
  const paid = run(`api('payments.record', {
    id: 'PMT-2026-002',
    amount: 100000,
    paymentDate: '2026-11-14',
    paymentMode: 'NEFT/RTGS',
    notes: 'Reception conclusion installment'
  })`);
  assert.ok(paid.ok);
  assert.equal(paid.data.paymentStatus, 'Paid');

  // Parent shoot balance recalculated
  const after = run(`api('shoots.get', { id: 'SHT-2026-001' })`);
  assert.equal(Number(after.data.shoot.balanceDue), initialBal - 100000);
});

test('whatsapp templates and daily digest briefing', () => {
  const { run, state } = setupApp();
  run('PhotoModule.seedSampleData({ email: "photographer@example.com", role: "admin" })');

  // WhatsApp templates
  const bookingWA = run(`api('whatsapp.template', { refId: 'SHT-2026-001', type: 'booking' })`);
  assert.ok(bookingWA.ok);
  // The studio's own name, never ours: neutral until the business name is set
  assert.ok(bookingWA.data.text.includes('Thank you for booking with us!'));
  assert.ok(!/AKcelerateHQ/.test(bookingWA.data.text));
  assert.ok(bookingWA.data.text.includes('SHT-2026-001'));
  run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Lens & Light Studio')");
  const namedWA = run(`api('whatsapp.template', { refId: 'SHT-2026-001', type: 'booking' })`).data.text;
  assert.ok(namedWA.includes('Thank you for booking with Lens & Light Studio!'));
  assert.ok(namedWA.includes('Best regards,\nLens & Light Studio'));
  run("PropertiesService.getScriptProperties().deleteProperty('SETTING_BUSINESS_NAME')");

  const proofingWA = run(`api('whatsapp.template', { refId: 'SHT-2026-002', type: 'proofing' })`);
  assert.ok(proofingWA.ok);
  assert.ok(proofingWA.data.text.includes('ready for proofing'));

  const deliveryWA = run(`api('whatsapp.template', { refId: 'SHT-2026-003', type: 'delivery' })`);
  assert.ok(deliveryWA.ok);
  assert.ok(deliveryWA.data.text.includes('master retouched photos'));

  // Daily digest trigger
  const res1 = run('PhotoModule.photoDailyDigest_({ email: "photographer@example.com", role: "admin" })');
  assert.equal(res1.success, true);
  assert.ok(state.mail && state.mail.length > 0);
  assert.ok(state.mail[0].subject.includes('Studio Shoot Briefing'));

  // Lease protection
  const res2 = run('PhotoModule.photoDailyDigest_({ email: "photographer@example.com", role: "admin" })');
  assert.equal(res2.skipped, true);
  assert.equal(res2.reason, 'already_sent_today');
});
