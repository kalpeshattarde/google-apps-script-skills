import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(adminUser = 'director@coworkhub.in') {
  const env = loadGs(FILES, {
    activeUser: () => adminUser,
    effectiveUser: () => adminUser
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates sample desks, member companies, bookings, meetings, and invoices', () => {
  const { run } = initApp();
  const seeded = run("api('admin.seed', {})");
  assert.equal(seeded.ok, true);

  const desks = run("api('desks.list', {})").data.desks;
  assert.ok(desks.length >= 4, 'at least 4 desks seeded');
  assert.equal(desks[0].deskNumber, 'Hot Desk Bay A-01 to A-08');

  const members = run("api('members.list', {})").data.members;
  assert.ok(members.length >= 2, 'at least 2 members seeded');
  assert.equal(members[0].companyName, 'ZeptoLogix AI Solutions Pvt Ltd');

  const bookings = run("api('bookings.list', {})").data.bookings;
  assert.ok(bookings.length >= 2, 'at least 2 bookings seeded');

  const meetings = run("api('meetings.list', {})").data.meetings;
  assert.ok(meetings.length >= 1, 'at least 1 meeting seeded');

  const invoices = run("api('invoices.list', {})").data.invoices;
  assert.ok(invoices.length >= 1, 'at least 1 invoice seeded');
});

test('desk creation validates desk type, rates, floor zone, and amenities', () => {
  const { run } = initApp();

  const created = run("api('desks.create', { deskNumber: 'Cabin C-09 (8-Seater)', deskType: 'Private Cabin', floorZone: '3rd Floor Penthouse Suite', dailyPassRate: 0, monthlyRetainerRate: 72000, hourlyMeetingRate: 0, amenities: 'Private Balcony, Soundproof Glass, 8 Ergonomic Chairs' })");
  assert.equal(created.ok, true);
  const d = created.data.desk;
  assert.ok(d.id.startsWith('DSK-'));
  assert.equal(d.deskNumber, 'Cabin C-09 (8-Seater)');
  assert.equal(d.deskType, 'Private Cabin');
  assert.equal(d.monthlyRetainerRate, 72000);
  assert.equal(d.status, 'Available');
});

test('desk status: the owner sets Available or Under Maintenance; "Occupied / Reserved" follows the leases (v0.2.0)', () => {
  const { run } = initApp();

  const d = run("api('desks.create', { deskNumber: 'Hot Desk H-99', deskType: 'Hot Desk' })").data.desk;
  assert.equal(d.status, 'Available');

  const maint = run("api('desks.updateStatus', { id: '" + d.id + "', status: 'Under Maintenance' })");
  assert.equal(maint.ok, true);
  assert.equal(maint.data.desk.status, 'Under Maintenance');
  assert.equal(run("api('desks.updateStatus', { id: '" + d.id + "', status: 'Available' })").data.desk.status, 'Available');
  const byHand = run("api('desks.updateStatus', { id: '" + d.id + "', status: 'Occupied / Reserved' })");
  assert.equal(byHand.ok, false, 'occupied is what the leases say, not a switch');
});

test('member company registration configures active desks count, plan tier, and security deposit', () => {
  const { run } = initApp();

  const created = run("api('members.create', { companyName: 'CyberPulse Tech LLP', brandName: 'CyberPulse', primaryContact: 'Kavita Menon', contactPhone: '9820556677', contactEmail: 'kavita@cyberpulse.io', gstin: '27AABCC8899D1Z4', planType: 'Dedicated Team Desk', activeDesksCount: 4, securityDepositAmount: 38000 })");
  assert.equal(created.ok, true);
  const m = created.data.member;
  assert.ok(m.id.startsWith('MBR-'));
  assert.equal(m.companyName, 'CyberPulse Tech LLP');
  assert.equal(m.activeDesksCount, 4);
  assert.equal(m.securityDepositAmount, 38000);
  assert.equal(m.status, 'Active Member');
});

test('desk booking creates valid day pass or monthly lease and updates desk occupancy', () => {
  const { run } = initApp();

  const d = run("api('desks.create', { deskNumber: 'Hot Desk HD-01', deskType: 'Hot Desk', dailyPassRate: 450 })").data.desk;
  const m = run("api('members.create', { companyName: 'Freelance Designer', primaryContact: 'Anita Rao', contactPhone: '9811223344' })").data.member;

  const bkg = run("api('bookings.create', { memberId: '" + m.id + "', deskId: '" + d.id + "', bookingType: 'Day Pass', startTime: '10:00', endTime: '18:00', visitorName: 'Anita Rao', paymentStatus: 'Paid via UPI' })");
  assert.equal(bkg.ok, true);
  const b = bkg.data.booking;
  assert.ok(b.id.startsWith('BKG-'));
  assert.equal(b.visitorName, 'Anita Rao');
  assert.equal(b.paymentStatus, 'Paid via UPI');
  assert.equal(b.bookingStatus, 'Confirmed');

  // Check in visitor
  const checkedIn = run("api('bookings.updateStatus', { id: '" + b.id + "', bookingStatus: 'Checked In' })");
  assert.equal(checkedIn.ok, true);
  assert.equal(checkedIn.data.booking.bookingStatus, 'Checked In');
});

test('meeting room reservation computes duration hours and charges correctly', () => {
  const { run } = initApp();

  const room = run("api('desks.create', { deskNumber: 'Podcast Studio P-1', deskType: 'Meeting Room', hourlyMeetingRate: 800 })").data.desk;
  const m = run("api('members.create', { companyName: 'Media Podcaster', primaryContact: 'Vikram Seth', contactPhone: '9899001122' })").data.member;

  const mtg = run("api('meetings.create', { deskId: '" + room.id + "', memberId: '" + m.id + "', reservationDate: '2026-03-25', timeSlot: '11:00 - 13:00', meetingTitle: 'Episode 42 Recording', durationHours: 2 })");
  assert.equal(mtg.ok, true);
  const res = mtg.data.meeting;
  assert.ok(res.id.startsWith('MTG-'));
  assert.equal(res.durationHours, 2);
  assert.equal(res.amountCharged, 1600, '2 hours * 800/h = 1600');
  assert.equal(res.status, 'Booked');
});

test('slot conflict detection blocks double-booking of same meeting room on same date and time slot', () => {
  const { run } = initApp();

  const room = run("api('desks.create', { deskNumber: 'Boardroom Alpha', deskType: 'Meeting Room', hourlyMeetingRate: 1500 })").data.desk;
  const m1 = run("api('members.create', { companyName: 'Team One', primaryContact: 'First User', contactPhone: '9810011111' })").data.member;
  const m2 = run("api('members.create', { companyName: 'Team Two', primaryContact: 'Second User', contactPhone: '9810022222' })").data.member;

  const firstBooking = run("api('meetings.create', { deskId: '" + room.id + "', memberId: '" + m1.id + "', reservationDate: '2026-03-26', timeSlot: '10:00 - 11:00', meetingTitle: 'Client Review' })");
  assert.equal(firstBooking.ok, true);

  // Second booking for identical slot must fail with CONFLICT
  const conflicting = run("api('meetings.create', { deskId: '" + room.id + "', memberId: '" + m2.id + "', reservationDate: '2026-03-26', timeSlot: '10:00 - 11:00', meetingTitle: 'Competing Standup' })");
  assert.equal(conflicting.ok, false);
  assert.equal(conflicting.error.code, 'CONFLICT');
  assert.match(conflicting.error.message, /^Boardroom Alpha is booked 10:00 to 11:00 on 2026-03-26 \(MTG-\d{4}-\d{3}\)\.$/);
});

test('cancelMeetingReservation marks reservation as Cancelled freeing the slot', () => {
  const { run } = initApp();

  const room = run("api('desks.create', { deskNumber: 'Boardroom Beta', deskType: 'Meeting Room', hourlyMeetingRate: 1000 })").data.desk;
  const m1 = run("api('members.create', { companyName: 'Team Free Slot', primaryContact: 'Slot Booker', contactPhone: '9820033333' })").data.member;

  const bkg = run("api('meetings.create', { deskId: '" + room.id + "', memberId: '" + m1.id + "', reservationDate: '2026-03-27', timeSlot: '15:00 - 16:00', meetingTitle: 'Provisional Slot' })").data.meeting;

  // Cancel reservation
  const cancelled = run("api('meetings.cancel', { id: '" + bkg.id + "' })");
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.data.meeting.status, 'Cancelled');

  // Now the same slot can be booked by someone else
  const rebooked = run("api('meetings.create', { deskId: '" + room.id + "', memberId: '" + m1.id + "', reservationDate: '2026-03-27', timeSlot: '15:00 - 16:00', meetingTitle: 'Rebooked Slot' })");
  assert.equal(rebooked.ok, true);
});

test('monthly invoice calculation computes subtotal + statutory 18% GST = gross total', () => {
  const { run } = initApp();
  // GST only for a business with a GSTIN (⚙ "GSTIN / tax ID"), v0.2.0.
  run("PropertiesService.getScriptProperties().setProperty('SETTING_TAX_ID', '27AAAAA0000A1Z5')");

  const m = run("api('members.create', { companyName: 'Invoice Test Co', primaryContact: 'Billing Admin', contactPhone: '9820044444' })").data.member;
  const invCreated = run("api('invoices.create', { memberId: '" + m.id + "', billingMonth: '2026-03', deskRentalAmount: 50000, meetingRoomAddonAmount: 4000, printingCafeteriaAmount: 1000 })");
  assert.equal(invCreated.ok, true);
  const inv = invCreated.data.invoice;
  assert.ok(inv.id.startsWith('INV-'));
  assert.equal(inv.subtotalAmount, 55000, '50000 + 4000 + 1000 = 55000');
  assert.equal(inv.gstAmount, 9900, '18% GST on 55000 = 9900');
  assert.equal(inv.grossTotalAmount, 64900, '55000 + 9900 = 64900');
  assert.equal(inv.paymentStatus, 'Generated');

  // Settle invoice
  const paid = run("api('invoices.updateStatus', { id: '" + inv.id + "', paymentStatus: 'Paid in Full' })");
  assert.equal(paid.ok, true);
  assert.equal(paid.data.invoice.paymentStatus, 'Paid in Full');
  assert.ok(paid.data.invoice.paymentDate.length >= 10);
});

test('getMember returns linked company profile with bookings, meetings, and invoices', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const details = run("api('members.get', { id: 'MBR-001' })").data;
  assert.equal(details.member.id, 'MBR-001');
  assert.ok(details.bookings.length >= 1, 'linked bookings found');
  assert.ok(details.meetings.length >= 1, 'linked meetings found');
  assert.ok(details.invoices.length >= 1, 'linked invoices found');
});

test('whatsapp templates generate valid pre-filled URLs and recipient contact numbers', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const res = run("api('whatsapp.getTemplates', { memberId: 'MBR-001' })").data;
  assert.equal(res.phone, '915550000101');

  const t = res.templates;
  assert.ok(t.meetingConfirm.url.startsWith('https://wa.me/915550000101?text='));
  // The space's own name, never ours: neutral until the business name is set in Settings
  assert.ok(t.meetingConfirm.text.includes('meeting room booking at our coworking space is confirmed'));
  assert.ok(!/AKcelerateHQ/.test(t.meetingConfirm.text + t.dayPassWelcome.text));
  assert.ok(t.meetingConfirm.text.includes('WiFi'));
  // The sample member's only invoice is paid: nothing to send (v0.1.0 asked every member to pay "with 18% GST").
  assert.ok(t.invoiceDemand.text.includes('no unpaid invoice'));
  assert.equal(t.invoiceDemand.url, '');
  assert.ok(/day pass/i.test(t.dayPassWelcome.text));

  // No WiFi set: real visitors are pointed to the front desk, never sent a made-up network or password
  for (const k of ['meetingConfirm', 'dayPassWelcome']) {
    assert.ok(t[k].text.includes('front desk will share the WiFi details'), k + ' without WiFi settings');
    assert.ok(!/AKcelerate-Guest|Cowork@2026/.test(t[k].text), k + ' carries no placeholder credentials');
  }
  run("PropertiesService.getScriptProperties().setProperty('WIFI_SSID', 'Hub-Guest')");
  run("PropertiesService.getScriptProperties().setProperty('WIFI_DEFAULT_KEY', 'hub-key-123')");
  const t2 = run("api('whatsapp.getTemplates', { memberId: 'MBR-001' })").data.templates;
  assert.ok(t2.meetingConfirm.text.includes('SSID: Hub-Guest | Passkey: hub-key-123'), 'the owner\'s WiFi once set');
  assert.ok(t2.dayPassWelcome.text.includes('SSID: Hub-Guest | Passkey: hub-key-123'));
});

test('coworkDailyDigest: scheduled at 8 AM, reaches the team once a day', () => {
  const { run, state } = initApp();
  run("api('admin.seed', {})");

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'coworkDailyDigest' && s.type === 'daily' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const result = run('coworkDailyDigest()');
  assert.equal(result.sent, 1, 'delivered to the one admin');
  assert.equal(run("Db.all('Notifications').length"), 1, 'inbox notification');
  assert.equal(state.mail.length, 1, 'daily briefing email dispatched');
  const mail = state.mail[0];
  assert.match(mail.subject, /Coworking Operations & Desk Booking Digest/);
  assert.match(mail.body, /Active Workspace Occupancy/);

  assert.equal(run('coworkDailyDigest()').reason, 'already_sent_today', 'a retried trigger sends nothing');
  assert.equal(state.mail.length, 1);
});
