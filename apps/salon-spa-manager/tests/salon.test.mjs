// Tests for AKcelerateHQ Salon & Spa Appointment Manager domain logic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'owner@example.com') {
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData creates stylists, services, clients, appointments, packages, and bills', () => {
  const { run } = setupApp();
  const res = run('seedSampleData()');
  assert.equal(res.success, true);

  const stylists = run("Db.all('Stylists')");
  assert.equal(stylists.length, 4);
  assert.equal(stylists[0].stylistCode, 'STY-001');

  const services = run("Db.all('Services')");
  assert.equal(services.length, 6);
  assert.equal(services[0].serviceCode, 'SRV-001');

  const clients = run("Db.all('Clients')");
  assert.equal(clients.length, 4);
  assert.equal(clients[0].clientCode, 'CLI-001');

  const appointments = run("Db.all('Appointments')");
  assert.equal(appointments.length, 4);
  assert.equal(appointments[0].appointmentCode, 'APT-2026-001');

  const packages = run("Db.all('Packages')");
  assert.equal(packages.length, 2);
  assert.equal(packages[0].packageCode, 'PKG-2026-001');

  const bills = run("Db.all('Bills')");
  assert.ok(bills.length >= 1);
  assert.equal(bills[0].billNumber, 'INV-2026-001');
});

test('dashboard returns radar metrics and today stats', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const dash = run('salonDashboard_()');
  assert.ok(dash.todayAppointmentsCount >= 4);
  assert.equal(dash.waitingLoungeCount, 1);
  assert.equal(dash.inServiceCount, 1);
  assert.equal(dash.completedTodayCount, 1);
  assert.ok(dash.activeChairs >= 1);
  assert.ok(dash.totalStylists >= 4);
  assert.ok(dash.upcomingToday.length >= 4);
});

test('clients CRUD and beauty profile management', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const client = run(`saveClient_({
    name: 'Kavita Iyer',
    phone: '+91 99887 76655',
    email: 'kavita.iyer@example.com',
    hairType: 'Frizzy / Curly / Dry',
    skinType: 'Sensitive',
    allergiesNotes: 'Severe ammonia and synthetic dye allergy',
    preferredStylist: 'Aanya Sen'
  })`);

  assert.equal(client.name, 'Kavita Iyer');
  assert.equal(client.clientCode, 'CLI-005');
  assert.equal(client.allergiesNotes, 'Severe ammonia and synthetic dye allergy');

  const found = run("listClients_('Kavita')");
  assert.equal(found.length, 1);
  assert.equal(found[0].phone, '+91 99887 76655');

  const profile = run(`getClient_('${client.id}')`);
  assert.equal(profile.client.name, 'Kavita Iyer');
  assert.equal(profile.appointments.length, 0);
});

test('stylist roster and chair status lifecycle', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const stylist = run(`saveStylist_({
    name: 'Tanya Kapoor',
    phone: '+91 98777 66554',
    specialization: 'Bridal Make-Up Artist & Hair Couture',
    chairStation: 'Bridal Suite #1',
    commissionPct: 20
  })`);

  assert.equal(stylist.stylistCode, 'STY-005');
  assert.equal(stylist.status, 'Available');

  const updated = run(`updateStylistStatus_('${stylist.id}', 'In Service')`);
  assert.equal(updated.status, 'In Service');

  assert.throws(() => {
    run(`updateStylistStatus_('${stylist.id}', 'Sleeping')`);
  }, /Invalid stylist status/);
});

test('appointment booking and chair lifecycle synchronization', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const stylists = run("Db.all('Stylists')");
  const stylist = stylists[1]; // Meera Joshi (Available)

  const appt = run(`bookAppointment_({
    clientName: 'Sanjana Patel',
    clientPhone: '+91 98999 11223',
    serviceName: 'Hydra-Facial Glow Therapy',
    serviceCategory: 'Skin & Facials',
    durationMinutes: 45,
    stylistId: '${stylist.id}',
    stylistName: '${stylist.name}',
    chairStation: '${stylist.chairStation}',
    appointmentDate: new Date().toISOString().slice(0, 10),
    startTime: '03:30 PM',
    price: 2800,
    discount: 300
  })`);

  assert.equal(appt.appointmentCode, 'APT-2026-005');
  assert.equal(appt.finalAmount, 2500);
  assert.equal(appt.endTime, '4:15 PM');
  assert.equal(appt.status, 'Scheduled');

  // Seat in chair -> Stylist status becomes 'In Service'
  run(`updateAppointmentStatus_('${appt.id}', 'In Service')`);
  const sAfterSeat = run(`Db.get('Stylists', '${stylist.id}')`);
  assert.equal(sAfterSeat.status, 'In Service');

  // Complete treatment -> Stylist status released back to 'Available'
  run(`updateAppointmentStatus_('${appt.id}', 'Completed')`);
  const sAfterComplete = run(`Db.get('Stylists', '${stylist.id}')`);
  assert.equal(sAfterComplete.status, 'Available');
});

test('prepaid package purchase and session redemption', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const clients = run("Db.all('Clients')");
  const client = clients[1]; // Ananya Verma

  const pkg = run(`buyPackage_({
    clientId: '${client.id}',
    packageName: 'Relax & Rejuvenate Spa Pass (4 Sessions)',
    totalSessions: 4,
    pricePaid: 6999
  })`);

  assert.equal(pkg.packageCode, 'PKG-' + run("Utilities.formatDate(new Date(), tz_(), 'yyyy')") + '-003', "this year's series, after the two sample packages");
  assert.equal(pkg.totalSessions, 4);
  assert.equal(pkg.sessionsRemaining, 4);
  assert.equal(pkg.status, 'Active');

  const clientAfterBuy = run(`Db.get('Clients', '${client.id}')`);
  assert.equal(clientAfterBuy.packageBalance, 4);

  // Redeem 1 session
  const red1 = run(`redeemPackageSession_('${pkg.id}')`);
  assert.equal(red1.sessionsRemaining, 3);
  assert.equal(red1.status, 'Active');

  // Redeem remaining 3 sessions to exhaust
  run(`redeemPackageSession_('${pkg.id}')`);
  run(`redeemPackageSession_('${pkg.id}')`);
  const red4 = run(`redeemPackageSession_('${pkg.id}')`);
  assert.equal(red4.sessionsRemaining, 0);
  assert.equal(red4.status, 'Exhausted');

  // Further redemption rejected
  assert.throws(() => {
    run(`redeemPackageSession_('${pkg.id}')`);
  }, /has no sessions left \(Exhausted\)/);
});

test('billing and official receipt checkout', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const clients = run("Db.all('Clients')");
  const appts = run("Db.all('Appointments')");

  const unbilledAppt = appts.find(a => a.billingStatus === 'Unbilled');
  assert.ok(unbilledAppt);

  const bill = run(`createBill_({
    clientId: '${clients[0].id}',
    appointmentId: '${unbilledAppt.id}',
    itemsSummary: 'Keratin Hair Spa & Treatment (SRV-001)',
    subtotal: 2499,
    discount: 200,
    totalAmount: 2299,
    stylistTip: 200,
    paymentMode: 'UPI'
  })`);

  assert.ok(bill.billNumber.startsWith('INV-2026-'));
  assert.equal(bill.totalAmount, 2299);
  assert.equal(bill.paymentMode, 'UPI');

  const apptAfterBill = run(`Db.get('Appointments', '${unbilledAppt.id}')`);
  assert.equal(apptAfterBill.billingStatus, 'Paid');
  assert.equal(apptAfterBill.billId, bill.id);
});

test('WhatsApp draft formatting', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const appts = run("Db.all('Appointments')");
  const waBooking = run(`whatsappBooking_('${appts[0].id}')`);
  // The salon's own name, never ours: neutral until the business name is set in Settings
  assert.ok(waBooking.text.includes('Salon & Spa — Appointment Confirmed'));
  assert.ok(!/AKcelerateHQ/.test(waBooking.text));
  run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Glow Studio')");
  assert.ok(run(`whatsappBooking_('${appts[0].id}')`).text.includes('Glow Studio — Appointment Confirmed'));
  run("PropertiesService.getScriptProperties().deleteProperty('SETTING_BUSINESS_NAME')");
  assert.ok(waBooking.text.includes(appts[0].clientName));
  assert.ok(waBooking.waLink.startsWith('https://wa.me/'));

  const waReminder = run(`whatsappReminder_('${appts[0].id}')`);
  assert.ok(waReminder.text.includes('Visit Reminder'));

  const bills = run("Db.all('Bills')");
  const waReceipt = run(`whatsappBillReceipt_('${bills[0].id}')`);
  assert.ok(waReceipt.text.includes('— Receipt*'), 'a receipt, not a tax invoice: the app works out no tax');
  assert.ok(!/Tax/.test(waReceipt.text));
  assert.ok(waReceipt.text.includes(bills[0].billNumber));

  const clients = run("Db.all('Clients')");
  const waFollowup = run(`whatsappFollowup_('${clients[0].id}')`);
  assert.ok(waFollowup.text.includes('How Is Your Hair & Skin Feeling?'));
  assert.ok(!/GLOW300|OFF/.test(waFollowup.text), 'no discount the salon never offered');
});

test('automated daily digest runs with lease protection', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'salonDailyDigest' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const digest = run('salonDailyDigest()');
  assert.equal(digest.sent, 1, 'delivered to the one admin (inbox + e-mail)');
  const inbox = run("Db.all('Notifications')");
  assert.equal(inbox.length, 1);
  assert.ok(inbox[0].title.includes('Morning Operations Briefing'));
  assert.ok(inbox[0].body.includes('Appointments Booked Today'));

  // Second run on same day sends nothing: once a day
  const second = run('salonDailyDigest()');
  assert.equal(second.reason, 'already_sent_today');
  assert.equal(run("Db.all('Notifications').length"), 1);
});
