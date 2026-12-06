import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(adminUser = 'director@solarinstaller.in') {
  const env = loadGs(FILES, {
    activeUser: () => adminUser,
    effectiveUser: () => adminUser
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates sample projects, net meters, equipment, and AMC contracts', () => {
  const { run } = initApp();
  const seeded = run("api('admin.seed', {})");
  assert.equal(seeded.ok, true);

  const projects = run("api('projects.list', {})").data.projects;
  assert.ok(projects.length >= 4, 'at least 4 projects seeded');
  assert.equal(projects[0].customerName, 'Vikramaditya Singhania');

  const nm = run("api('netmetering.list', {})").data.netMetering;
  assert.ok(nm.length >= 3, 'at least 3 net metering records');

  const eq = run("api('equipment.list', {})").data.equipment;
  assert.ok(eq.length >= 4, 'at least 4 equipment records');

  const amc = run("api('amc.list', {})").data.amc;
  assert.ok(amc.length >= 1, 'at least 1 AMC contract');
});

test('project creation computes netCustomerCost after subsidies and stores site parameters', () => {
  const { run } = initApp();

  const created = run("api('projects.create', { customerName: 'Rajesh Sharma', phone: '9820011223', plantCapacityKw: 5, totalCost: 280000, subsidyAmount: 78000, siteAddress: 'Pune' })");
  assert.equal(created.ok, true);
  const p = created.data.project;
  assert.ok(p.id.startsWith('SLR-'));
  assert.equal(p.customerName, 'Rajesh Sharma');
  assert.equal(p.plantCapacityKw, 5);
  assert.equal(p.totalCost, 280000);
  assert.equal(p.subsidyAmount, 78000);
  assert.equal(p.netCustomerCost, 202000, 'net cost = 280k - 78k = 202k');
  assert.equal(p.stage, 'Survey & Design');
});

test('stage gates: cannot advance to Commissioned without synchronized DISCOM bi-directional net meter', () => {
  const { run } = initApp();

  const created = run("api('projects.create', { customerName: 'Gate Check User', phone: '9876543210', plantCapacityKw: 10, totalCost: 500000 })");
  const pId = created.data.project.id;

  // Attempting to commission directly without net meter sync should fail
  const failedAdvance = run("api('projects.updateStage', { id: '" + pId + "', stage: 'Commissioned & Handed Over' })");
  assert.equal(failedAdvance.ok, false);
  assert.match(failedAdvance.error.message, /Cannot commission plant without verified DISCOM/);

  // Add net meter sync record
  run("api('netmetering.create', { projectId: '" + pId + "', discomName: 'MSEDCL', feasibilityStatus: 'Net Meter Installed & Synchronized', netMeterSerialNo: 'LNT-998877' })");

  // Now commissioning must succeed
  const okAdvance = run("api('projects.updateStage', { id: '" + pId + "', stage: 'Commissioned & Handed Over' })");
  assert.equal(okAdvance.ok, true);
  assert.equal(okAdvance.data.project.stage, 'Commissioned & Handed Over');
});

test('net metering application creation and status update with meter serial number and sync date', () => {
  const { run } = initApp();

  const p = run("api('projects.create', { customerName: 'NM Test Client', phone: '9988776655', plantCapacityKw: 3 })").data.project;
  const nmCreated = run("api('netmetering.create', { projectId: '" + p.id + "', discomName: 'Tata Power', consumerNumber: 'TP-12345', applicationNumber: 'APP-99' })");
  assert.equal(nmCreated.ok, true);
  const nm = nmCreated.data.netMetering;
  assert.ok(nm.id.startsWith('NM-'));
  assert.equal(nm.feasibilityStatus, 'Applied');

  // Update status to synchronized
  const updated = run("api('netmetering.updateStatus', { id: '" + nm.id + "', feasibilityStatus: 'Net Meter Installed & Synchronized', netMeterSerialNo: 'SEC-88221' })");
  assert.equal(updated.ok, true);
  assert.equal(updated.data.netMetering.feasibilityStatus, 'Net Meter Installed & Synchronized');
  assert.equal(updated.data.netMetering.netMeterSerialNo, 'SEC-88221');
  assert.ok(updated.data.netMetering.syncDate.length >= 10, 'sync date populated');
});

test('equipment BOM logging with serial number and warranty tracking', () => {
  const { run } = initApp();

  const p = run("api('projects.create', { customerName: 'Equip Test Client', phone: '9123456780', plantCapacityKw: 15 })").data.project;
  const eqCreated = run("api('equipment.create', { projectId: '" + p.id + "', category: 'Solar On-Grid Inverter', makeBrand: 'Sungrow', modelRating: '15kW', serialNumber: 'SG15-8829' })");
  assert.equal(eqCreated.ok, true);
  const eq = eqCreated.data.equipment;
  assert.ok(eq.id.startsWith('EQP-'));
  assert.equal(eq.serialNumber, 'SG15-8829');
  assert.equal(eq.warrantyYears, 10, 'default 10 years for inverter');

  const list = run("api('equipment.list', { projectId: '" + p.id + "' })").data.equipment;
  assert.equal(list.length, 1);
  assert.equal(list[0].serialNumber, 'SG15-8829');
});

test('AMC contract activation and renewal extends contract years', () => {
  const { run } = initApp();

  const p = run("api('projects.create', { customerName: 'AMC Test Client', phone: '9123456789', plantCapacityKw: 20 })").data.project;
  const amcCreated = run("api('amc.create', { projectId: '" + p.id + "', contractYears: 1, annualFee: 15000, cleaningFrequency: 'Quarterly', nextScheduledDate: '2026-06-01' })");
  assert.equal(amcCreated.ok, true);
  const amc = amcCreated.data.amc;
  assert.ok(amc.id.startsWith('AMC-'));
  assert.equal(amc.contractYears, 1);

  // Renew AMC contract
  const renewed = run("api('amc.renew', { id: '" + amc.id + "', additionalYears: 2 })");
  assert.equal(renewed.ok, true);
  assert.equal(renewed.data.amc.contractYears, 3, '1 + 2 = 3 years');
  assert.equal(renewed.data.amc.contractStatus, 'Active');
});

test('maintenance visit records earthing resistance in ohms, flagging issues if > 5.0 ohms', () => {
  const { run } = initApp();

  const p = run("api('projects.create', { customerName: 'Visit Test Client', phone: '9000000000', plantCapacityKw: 5 })").data.project;

  // Good visit (< 5 Ohms)
  const v1 = run("api('maintenance.create', { projectId: '" + p.id + "', earthingResistanceOhms: 2.1, unitsGeneratedMtdKwh: 450 })").data.visit;
  assert.equal(v1.status, 'Completed');

  // High resistance visit (> 5 Ohms)
  const v2 = run("api('maintenance.create', { projectId: '" + p.id + "', earthingResistanceOhms: 6.8, unitsGeneratedMtdKwh: 420 })").data.visit;
  assert.equal(v2.status, 'Issues Flagged', 'high earthing resistance flags issues');
});

test('recording maintenance visit on active AMC advances nextScheduledDate by 90 days', () => {
  const { run } = initApp();

  const p = run("api('projects.create', { customerName: 'AMC Auto Advance User', phone: '9111111111', plantCapacityKw: 8 })").data.project;
  const amc = run("api('amc.create', { projectId: '" + p.id + "', contractYears: 1, nextScheduledDate: '2026-01-01' })").data.amc;

  run("api('maintenance.create', { projectId: '" + p.id + "', amcId: '" + amc.id + "', earthingResistanceOhms: 2.3 })");

  const refreshedAMC = run("api('amc.list', { projectId: '" + p.id + "' })").data.amc[0];
  assert.notEqual(refreshedAMC.nextScheduledDate, '2026-01-01', 'scheduled date was advanced');
});

test('getProject returns full linked profile with net metering, equipment BOM, AMC and visits', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const details = run("api('projects.get', { id: 'SLR-2026-001' })").data;
  assert.equal(details.project.id, 'SLR-2026-001');
  assert.ok(details.netMetering.length >= 1);
  assert.ok(details.equipment.length >= 2);
  assert.ok(details.amc.length >= 1);
  assert.ok(details.visits.length >= 1);
});

test('whatsapp templates generate valid pre-filled URLs and correct phone numbers', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const res = run("api('whatsapp.getTemplates', { projectId: 'SLR-2026-001' })").data;
  assert.equal(res.phone, '915550000101');

  const t = res.templates;
  assert.ok(t.feasibility.url.startsWith('https://wa.me/915550000101?text='));
  assert.ok(t.feasibility.text.includes('5.5 kW'));
  assert.ok(t.feasibility.text.includes('Net Investment'));

  assert.ok(t.commissioned.text.includes('COMMISSIONED'));
  assert.ok(t.amcReport.text.includes('preventive maintenance'));
});
