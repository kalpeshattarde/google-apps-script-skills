import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(adminUser = 'director@securityagency.in') {
  const env = loadGs(FILES, {
    activeUser: () => adminUser,
    effectiveUser: () => adminUser
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates sample guard profiles, client facilities, duty shifts, incidents, and invoices', () => {
  const { run } = initApp();
  const seeded = run("api('admin.seed', {})");
  assert.equal(seeded.ok, true);

  const guards = run("api('guards.list', {})").data.guards;
  assert.ok(guards.length >= 3, 'at least 3 guards seeded');
  assert.equal(guards[0].fullName, 'Havildar Rameshwar Yadav (Retd)');
  assert.equal(guards[0].guardRole, 'Head Guard');

  const sites = run("api('sites.list', {})").data.sites;
  assert.ok(sites.length >= 2, 'at least 2 client sites seeded');
  assert.equal(sites[0].clientName, 'Mindspace IT Parks Pvt Ltd');

  const deployments = run("api('deployments.list', {})").data.deployments;
  assert.ok(deployments.length >= 3, 'at least 3 deployments seeded');

  const incidents = run("api('incidents.list', {})").data.incidents;
  assert.ok(incidents.length >= 1, 'at least 1 incident seeded');

  const invoices = run("api('invoices.list', {})").data.invoices;
  assert.ok(invoices.length >= 1, 'at least 1 invoice seeded');
});

test('guard profile creation validates PSARA license, Aadhaar UID, ex-serviceman status, and uniform issue', () => {
  const { run } = initApp();

  const created = run("api('guards.create', { fullName: 'Virendra Pratap Singh', phone: '9820011223', aadhaarNo: 'XXXX-XXXX-9912', psaraLicenseNumber: 'PSARA-MH-2026-0019', guardRole: 'Armed Security Guard', exServiceman: 'Yes', uniformIssued: 'Full Kit Issued', dailyShiftRate: 900 })");
  assert.equal(created.ok, true);
  const g = created.data.guard;
  assert.ok(g.id.startsWith('GRD-'));
  assert.equal(g.fullName, 'Virendra Pratap Singh');
  assert.equal(g.guardRole, 'Armed Security Guard');
  assert.equal(g.exServiceman, 'Yes');
  assert.equal(g.dailyShiftRate, 900);
  assert.equal(g.status, 'Active On-Duty');
});

test('guard status updates between Active On-Duty, On Leave, Relieved, and Suspended', () => {
  const { run } = initApp();

  const g = run("api('guards.create', { fullName: 'Status Test Guard', phone: '9811122233' })").data.guard;
  assert.equal(g.status, 'Active On-Duty');

  const updated = run("api('guards.updateStatus', { id: '" + g.id + "', status: 'On Leave' })");
  assert.equal(updated.ok, true);
  assert.equal(updated.data.guard.status, 'On Leave');
});

test('client facility registration configures required day/night guard headcount and shift duration', () => {
  const { run } = initApp();

  const created = run("api('sites.create', { clientName: 'Equinox Tech Park', siteName: 'Tower 4 & 5 Commercial Campus', siteAddress: 'BKC, Mumbai', contactPerson: 'Arun Varma', contactPhone: '9820556677', requiredGuardsDay: 4, requiredGuardsNight: 3, shiftDurationHours: 12, billingRatePerGuardMonth: 26000 })");
  assert.equal(created.ok, true);
  const s = created.data.site;
  assert.ok(s.id.startsWith('STE-'));
  assert.equal(s.clientName, 'Equinox Tech Park');
  assert.equal(s.requiredGuardsDay, 4);
  assert.equal(s.requiredGuardsNight, 3);
  assert.equal(s.shiftDurationHours, 12);
  assert.equal(s.billingRatePerGuardMonth, 26000);
  assert.equal(s.status, 'Active Retainer');
});

test('duty deployment scheduling and shift post allocation across day, night, and general windows', () => {
  const { run } = initApp();

  const s = run("api('sites.create', { clientName: 'Deployment Site', siteName: 'Main Campus' })").data.site;
  const g = run("api('guards.create', { fullName: 'Muster Guard', phone: '9877788899' })").data.guard;

  const created = run("api('deployments.create', { siteId: '" + s.id + "', guardId: '" + g.id + "', deploymentDate: '2026-03-20', shiftType: 'Night Shift (20:00 - 08:00)', postLocation: 'Perimeter Boundary East', attendanceStatus: 'Present' })");
  assert.equal(created.ok, true);
  const dep = created.data.deployment;
  assert.ok(dep.id.startsWith('DEP-'));
  assert.equal(dep.siteId, s.id);
  assert.equal(dep.guardId, g.id);
  assert.equal(dep.shiftType, 'Night Shift (20:00 - 08:00)');
  assert.equal(dep.postLocation, 'Perimeter Boundary East');
  assert.equal(dep.attendanceStatus, 'Present');
});

test('attendance tracking records Present, Late, Absent, and Reliever Deployed with supervisor remarks', () => {
  const { run } = initApp();

  const s = run("api('sites.create', { clientName: 'Attendance Site', siteName: 'West Wing' })").data.site;
  const g = run("api('guards.create', { fullName: 'Reliever Test Guard', phone: '9899900011' })").data.guard;
  const dep = run("api('deployments.create', { siteId: '" + s.id + "', guardId: '" + g.id + "', attendanceStatus: 'Present' })").data.deployment;

  // Update attendance to Reliever Deployed
  const updated = run("api('deployments.updateAttendance', { id: '" + dep.id + "', attendanceStatus: 'Reliever Deployed', supervisorRemarks: 'Primary guard absent; Reliever GRD-002 dispatched at 20:15.' })");
  assert.equal(updated.ok, true);
  assert.equal(updated.data.deployment.attendanceStatus, 'Reliever Deployed');
  assert.match(updated.data.deployment.supervisorRemarks, /Reliever GRD-002 dispatched/);
});

test('incident logging records severity levels, evidence details, action taken, and reported by guard', () => {
  const { run } = initApp();

  const s = run("api('sites.create', { clientName: 'Incident Site', siteName: 'Warehouse Zone' })").data.site;
  const incCreated = run("api('incidents.create', { siteId: '" + s.id + "', reportedDate: '2026-03-21', incidentType: 'Material Theft Attempt', severity: 'Critical Emergency', incidentDetails: 'Attempted theft of raw copper spools from rear delivery bay.', actionTaken: 'Guard challenged intruder, detained suspect and informed facility manager.', reportedByGuard: 'GRD-001 (Havildar Rameshwar Yadav)' })");
  assert.equal(incCreated.ok, true);
  const inc = incCreated.data.incident;
  assert.ok(inc.id.startsWith('INC-'));
  assert.equal(inc.severity, 'Critical Emergency');
  assert.equal(inc.incidentType, 'Material Theft Attempt');
  assert.equal(inc.status, 'Reported');

  // Resolve incident
  const resolved = run("api('incidents.updateStatus', { id: '" + inc.id + "', status: 'Action Resolved', actionTaken: 'Suspect handed over to local police. CCTV footage archived.' })");
  assert.equal(resolved.ok, true);
  assert.equal(resolved.data.incident.status, 'Action Resolved');
});

test('monthly staffing invoice calculation computes base shifts, overtime, and statutory 18% GST', () => {
  const { run } = initApp();

  const s = run("api('sites.create', { clientName: 'Billing Site', siteName: 'HQ Facility' })").data.site;
  const invCreated = run("api('invoices.create', { siteId: '" + s.id + "', billingMonth: '2026-03', totalShiftsBilled: 60, baseStaffingAmount: 100000, overtimeAmount: 10000 })");
  assert.equal(invCreated.ok, true);
  const inv = invCreated.data.invoice;
  assert.ok(inv.id.startsWith('INV-'));
  assert.equal(inv.totalShiftsBilled, 60);
  assert.equal(inv.baseStaffingAmount, 100000);
  assert.equal(inv.overtimeAmount, 10000);
  assert.equal(inv.gstAmount, 19800, '18% GST on (100000 + 10000) = 19800');
  assert.equal(inv.grossInvoiceAmount, 129800, 'Gross = 110000 + 19800 = 129800');
  assert.equal(inv.paymentStatus, 'Generated');

  // Mark as Paid in Full
  const paid = run("api('invoices.updateStatus', { id: '" + inv.id + "', paymentStatus: 'Paid in Full' })");
  assert.equal(paid.ok, true);
  assert.equal(paid.data.invoice.paymentStatus, 'Paid in Full');
  assert.ok(paid.data.invoice.paymentDate.length >= 10);
});

test('getSite returns full linked facility profile with duty deployments, incidents, and invoices', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const details = run("api('sites.get', { id: 'STE-001' })").data;
  assert.equal(details.site.id, 'STE-001');
  assert.ok(details.deployments.length >= 1, 'linked deployments found');
  assert.ok(details.incidents.length >= 1, 'linked incidents found');
  assert.ok(details.invoices.length >= 1, 'linked invoices found');
});

test('whatsapp templates generate valid pre-filled URLs and recipient contact numbers', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const res = run("api('whatsapp.getTemplates', { siteId: 'STE-001' })").data;
  assert.equal(res.phone, '915550000105');

  const t = res.templates;
  assert.ok(t.musterRoll.url.startsWith('https://wa.me/915550000105?text='));
  assert.ok(t.musterRoll.text.includes('Daily Guard Duty Muster Roll') || t.musterRoll.text.includes('muster'));
  assert.ok(t.incidentAlert.text.includes('URGENT SECURITY ALERT') || t.incidentAlert.text.includes('SECURITY ALERT'));
  assert.ok(t.invoiceNotice.text.includes('Monthly security staffing invoice') || t.invoiceNotice.text.includes('18% GST'));
});

test('guardDailyDigest: scheduled at 8 AM, reaches the team once a day', () => {
  const { run, state } = initApp();
  run("api('admin.seed', {})");

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'guardDailyDigest' && s.type === 'daily' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const result = run('guardDailyDigest()');
  assert.equal(result.sent, 1, 'delivered to the one admin');
  assert.equal(run("Db.all('Notifications').length"), 1, 'inbox notification');
  assert.equal(state.mail.length, 1, 'daily briefing email dispatched');
  const mail = state.mail[0];
  assert.match(mail.subject, /Security Guard Force & Staffing Operations Digest/);
  assert.match(mail.body, /Active Guard Personnel On-Duty/);
  assert.match(mail.body, /Today's Post Deployments: \d+/);

  assert.equal(run('guardDailyDigest()').reason, 'already_sent_today', 'a retried trigger sends nothing');
  assert.equal(state.mail.length, 1);
});
