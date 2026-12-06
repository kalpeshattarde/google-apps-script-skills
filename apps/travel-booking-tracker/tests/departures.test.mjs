// Departure readiness in AKcelerateHQ Travel Enquiry & Booking Tracker (src/Code.gs, TravelBookingsModule) on in-memory
// fakes, through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function agency() {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run('TravelBookingsModule.today_()');
  const day = (n) => env.run(`TravelBookingsModule.addDays_(${J(today)}, ${n})`);
  let n = 0;
  const trip = (o) => ok('travel.bookings.save', { record: Object.assign({ clientName: 'Sample Family ' + (++n), clientPhone: '+91 55500 07' + String(100 + n), destination: 'Sample Destination ' + n,
    departureDate: day(10), returnDate: day(15), totalPackagePrice: 100000, totalCollected: 100000, bookingStatus: 'Confirmed' }, o) });
  const traveller = (b, o) => ok('travel.travellers.save', { record: Object.assign({ bookingId: b.id, fullName: 'Traveller ' + (++n), idType: 'Passport', idNumber: 'S' + (1000000 + n),
    passportExpiry: day(1000), visaStatus: 'Approved', docsStatus: 'Verified' }, o) });
  const board = (days) => ok('travel.departures.list', days ? { days } : {});
  return { env, api, ok, today, day, trip, traveller, board };
}

test('dashboard: a trip leaving today counts as departing this week (dates were compared as UTC text)', () => {
  const a = agency();
  const b = a.trip({ departureDate: a.today, returnDate: a.day(4) });
  a.traveller(b, { docsStatus: 'Submitted' });
  const d = a.ok('travel.dashboard');
  assert.equal(d.departuresNext7Days, 1);
  assert.equal(d.urgentDocReminders, 1, 'its unverified traveller counts as urgent');
  assert.equal(d.upcomingDepartures[0].departureDate, a.today, 'shown as the day, not a timestamp');
});

test('readiness: passports valid for the trip and 6 months after it, visas, documents and payment; soonest trip first', () => {
  const a = agency();
  const ready = a.trip({ destination: 'All Good' });
  a.traveller(ready);
  const passport = a.trip({ destination: 'Passport Trouble', departureDate: a.day(20), returnDate: a.day(26) });
  a.traveller(passport, { fullName: 'Runs Out', passportExpiry: a.day(24) });
  a.traveller(passport, { fullName: 'Too Short', passportExpiry: a.day(100) });
  a.traveller(passport, { fullName: 'No Details', idNumber: '', passportExpiry: '' });
  const visa = a.trip({ destination: 'Visa Trouble', departureDate: a.day(25), returnDate: a.day(30), totalCollected: 60000 });
  a.traveller(visa, { fullName: 'Not Applied', visaStatus: 'Required - Pending', docsStatus: 'Pending' });
  a.traveller(visa, { fullName: 'Waiting', visaStatus: 'Applied' });
  const later = a.trip({ destination: 'Far Away', departureDate: a.day(40), returnDate: a.day(45) });
  a.traveller(later, { fullName: 'Plenty Of Time', visaStatus: 'Required - Pending' });
  a.trip({ destination: 'Outside The Window', departureDate: a.day(60), returnDate: a.day(62) });
  a.trip({ destination: 'Cancelled', bookingStatus: 'Cancelled' });

  const trips = a.board().trips;
  assert.deepEqual(trips.map((t) => [t.destination, t.status]), [
    ['All Good', 'Ready'], ['Passport Trouble', 'At risk'], ['Visa Trouble', 'At risk'], ['Far Away', 'Needs attention']
  ], 'soonest first; 45 days ahead; cancelled trips left out');
  const p = trips[1].issues.map((i) => [i.traveller, i.severity, i.text.split(':')[0].split(',')[0]]);
  assert.deepEqual(p, [
    ['Runs Out', 'block', 'Passport expires ' + a.env.run(`TravelBookingsModule.niceDay_(${J(a.day(24))})`)],
    ['Too Short', 'block', 'Passport valid only until ' + a.env.run(`TravelBookingsModule.niceDay_(${J(a.day(100))})`)],
    ['No Details', 'warn', 'Passport number not recorded'], ['No Details', 'warn', 'Passport expiry not recorded']
  ]);
  const v = trips[2].issues.map((i) => [i.traveller, i.severity, i.text]);
  assert.deepEqual(v, [
    ['Not Applied', 'block', 'Visa not applied for yet'], ['Not Applied', 'warn', 'Documents not verified yet'],
    ['Waiting', 'warn', 'Visa applied, not approved yet'], ['', 'warn', 'Balance ₹40,000 not paid yet']
  ], 'a visa not applied for within 30 days of departure puts the trip at risk');
  assert.equal(trips[3].issues[0].severity, 'warn', '40 days out, an unapplied visa is a warning');
  assert.equal(a.board(70).trips.length, 5, 'the window can be widened');

  const soon = a.trip({ destination: 'Leaves Soon', departureDate: a.day(5), returnDate: a.day(9), totalCollected: 90000 });
  a.traveller(soon);
  assert.deepEqual(a.board().trips.find((t) => t.destination === 'Leaves Soon').issues.map((i) => [i.severity, i.text]), [['block', 'Balance ₹10,000 not paid yet']],
    'an unpaid balance in the last week puts the trip at risk');
});

test('WhatsApp: asks the client only for what they can do, per traveller, in the agency\'s own name', () => {
  const a = agency();
  a.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Holidays')");
  const b = a.trip({ clientName: 'Kapoor Family', destination: 'Sample Isles', departureDate: a.day(20), returnDate: a.day(26), totalCollected: 70000 });
  a.traveller(b, { fullName: 'Ravi', passportExpiry: a.day(60) });
  a.traveller(b, { fullName: 'Mira', visaStatus: 'Applied' });
  const w = a.ok('travel.departures.whatsapp', { bookingId: b.id });
  assert.match(w.text, /^Dear Kapoor Family,\n\nYour Sample Isles trip leaves on /);
  assert.match(w.text, /please send us:\n- Ravi: a renewed passport\n- the balance of ₹30,000 before departure/);
  assert.match(w.text, /In progress on our side:\n- Mira: visa applied, not approved yet/);
  assert.match(w.text, /Thank you,\nSample Holidays$/);
  assert.equal(w.url, 'https://wa.me/' + w.phone + '?text=' + encodeURIComponent(w.text));
  const fine = a.trip({ destination: 'Nothing Needed' });
  a.traveller(fine);
  assert.match(a.api('travel.departures.whatsapp', { bookingId: fine.id }).error.message, /Nothing is needed from the client/);

  const refused = a.trip({ destination: 'Visa Refused', totalCollected: 50000 });
  a.traveller(refused, { fullName: 'Neel', visaStatus: 'Rejected' });
  const board = a.board().trips;
  const flags = (id) => { const t = board.find((x) => x.bookingId === id); return [t.status, t.mustCall, t.canMessage]; };
  assert.deepEqual(flags(b.id), ['At risk', false, true], "Ravi's passport is the risk, and the client can fix it");
  assert.deepEqual(flags(fine.id), ['Ready', false, false]);
  assert.deepEqual(flags(refused.id), ['At risk', true, false], 'a rejected visa is a phone call, not a list of documents');
  assert.match(a.api('travel.departures.whatsapp', { bookingId: refused.id }).error.message, /Neel's visa was rejected: call the client/);
});
