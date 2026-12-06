// One unit, one buyer: the rule an agency's bookings live by, on AKcelerateHQ Property Lead & Site Visit Tracker
// (src/Code.gs → PropertyModule) with in-memory Google fakes, through the same api() entry point the page uses.
// Found in the pass before sale (v0.3.0): each test fails on v0.2.0. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function office() {
  const holder = { user: 'owner@example.com' };
  const e = loadGs(['src/Code.gs'], { activeUser: () => holder.user, effectiveUser: () => 'owner@example.com' });
  e.run('setupDatabase()');
  e.api = (route, payload) => e.run(`JSON.parse(JSON.stringify(api(${J(route)}, ${J(payload || {})})))`);
  e.ok = (route, payload) => {
    const r = e.api(route, payload);
    assert.equal(r.ok, true, route + ': ' + J(r.error));
    return r.data;
  };
  e.listing = (o) => e.run(`Db.create('Listings', ${J({ status: 'Available', city: 'Pune', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', location: 'Baner', ...o })}).id`);
  e.status = (id) => e.run(`Db.get('Listings', ${J(id)}).status`);
  let n = 0;
  e.lead = (extra = {}) => e.ok('leads.create', { source: '99acres', name: 'Buyer ' + (++n), phone: '+91 55520 0000' + n, intent: 'Buy', propertyType: 'Apartment', config: '2 BHK', locations: 'Baner', budgetMin: 7500000, budgetMax: 9000000, ...extra });
  return e;
}

test('a deal that falls through gives the unit back: reopening a booked lead puts its listing on the market again', () => {
  const e = office();
  const flat = e.listing({ title: 'Skyline 2 BHK', price: 8500000 });
  const a = e.lead();
  e.ok('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, brokerage: 170000, listingId: flat });
  assert.equal(e.status(flat), 'Sold');

  e.ok('leads.setStatus', { id: a.id, to: 'Contacted', note: 'Loan not approved' });
  assert.equal(e.status(flat), 'Available', 'the unit is for sale again (it stayed "Sold" with no buyer)');
  const said = e.ok('leads.get', { id: a.id }).activities.map((x) => x.summary).join(' | ');
  assert.match(said, /Skyline 2 BHK is available again/, 'the lead says what happened to the unit: ' + said);

  const b = e.lead();
  assert.equal(e.ok('leads.setStatus', { id: b.id, to: 'Booked', value: 8400000, listingId: flat }).bookedListingId, flat, 'the next buyer books it');
  assert.equal(e.status(flat), 'Sold');

  // A unit the owner withdrew in the meantime is not put back on the market by a reopen.
  const villa = e.listing({ title: 'Lake Villa', price: 8900000 });
  const c = e.lead();
  e.ok('leads.setStatus', { id: c.id, to: 'Booked', value: 8900000, listingId: villa });
  e.ok('records.update', { table: 'Listings', id: villa, patch: { status: 'Withdrawn' } });
  e.ok('leads.setStatus', { id: c.id, to: 'Contacted' });
  assert.equal(e.status(villa), 'Withdrawn');
});

test('one unit, one buyer: a unit another booked lead holds cannot be booked again, even after its status was changed by hand', () => {
  const e = office();
  const flat = e.listing({ title: 'Skyline 2 BHK', price: 8500000 });
  const a = e.lead();
  e.ok('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, listingId: flat });

  // Listings are edited on their page (records.update): someone sets the sold unit back to Available.
  e.ok('records.update', { table: 'Listings', id: flat, patch: { status: 'Available' } });
  const b = e.lead();
  const r = e.api('leads.setStatus', { id: b.id, to: 'Booked', value: 8400000, listingId: flat });
  assert.equal(r.ok, false, 'a second buyer on the same unit');
  assert.equal(r.error.code, 'CONFLICT');
  assert.match(r.error.message, new RegExp(a.number), 'says which lead holds it: ' + r.error.message);
  assert.equal(e.ok('leads.get', { id: b.id }).status, 'New', 'the second lead is unchanged');
});

test('a shortlist offers only units still on the market, of the kind the buyer wants, whatever the page sends', () => {
  const e = office();
  const open = e.listing({ title: 'Skyline 2 BHK', price: 8500000 });
  const sold = e.listing({ title: 'Sold Tower 2 BHK', price: 8400000, status: 'Sold' });
  const rent = e.listing({ title: 'Rent Court 2 BHK', price: 32000, intent: 'Rent' });
  const a = e.lead();

  const w = e.ok('leads.whatsapp', { id: a.id, kind: 'shortlist', listingIds: [open, sold, rent] });
  assert.match(w.text, /Skyline 2 BHK/);
  assert.doesNotMatch(w.text, /Sold Tower|Rent Court/, 'no sold unit and no rental to a buyer: ' + w.text);
  assert.match(w.text, /here is an option for/, 'counted after the filter');

  const none = e.api('leads.whatsapp', { id: a.id, kind: 'shortlist', listingIds: [sold] });
  assert.equal(none.ok, false, 'nothing left to offer');
});

test('an edited listing is saved: the page sends its changes as patch', () => {
  const e = office();
  const flat = e.listing({ title: 'Skyline 2 BHK', price: 8500000 });
  // What the listing form sends since v0.3.0 (it sent `record`, which the route ignored).
  e.ok('records.update', { table: 'Listings', id: flat, patch: { title: 'Skyline 2 BHK, 9th floor', price: 8750000, status: 'On hold' } });
  const x = e.run(`(function () { var s = Db.get('Listings', ${J(flat)}); return { title: s.title, price: s.price, status: s.status }; })()`);
  assert.deepEqual(JSON.parse(J(x)), { title: 'Skyline 2 BHK, 9th floor', price: 8750000, status: 'On hold' });
});
