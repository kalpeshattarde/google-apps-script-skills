// Lead, listing-match, site-visit and booking tests for AKcelerateHQ Property Lead & Site Visit Tracker
// (src/Code.gs → PropertyModule) on in-memory fakes. Local verification only: no real Sheet, WhatsApp or e-mail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const J = JSON.stringify;

function env(user = 'owner@example.com') {
  const holder = { user };
  const e = loadGs(FILES, { activeUser: () => holder.user, effectiveUser: () => 'owner@example.com' });
  e.run('setupDatabase()');
  e.as = (u) => { holder.user = u; };
  e.api = (route, payload) => e.run(`JSON.parse(JSON.stringify(api(${J(route)}, ${J(payload || {})})))`);
  e.ok = (route, payload) => {
    const r = e.api(route, payload);
    assert.equal(r.ok, true, route + ': ' + J(r.error));
    return r.data;
  };
  /** 'yyyy-MM-ddTHH:mm' in the project time zone, hours from now. */
  e.when = (hours) => e.run(`formatDate_(new Date(Date.now() + ${Math.round(hours * 3600000)}), "yyyy-MM-dd'T'HH:mm")`);
  e.listing = (o) => e.run(`Db.create('Listings', ${J({ status: 'Available', city: 'Pune', ...o })}).id`);
  e.lead = (extra = {}) => e.ok('leads.create', { source: '99acres', name: 'Rohan Kulkarni', phone: '+91 55520 00001', intent: 'Buy', propertyType: 'Apartment', config: '2 BHK', locations: 'Baner, Balewadi', budgetMin: 7500000, budgetMax: 9000000, requirement: '2 BHK near Baner', ...extra });
  return e;
}

test('leads.create: number, owner = creator, budget checks, customer saved by phone', () => {
  const e = env();
  const a = e.lead();
  assert.equal(a.number, 'LEAD-00001');
  assert.equal(a.status, 'New');
  assert.equal(a.owner, 'owner@example.com');
  const b = e.lead({ phone: '5552000001', source: 'MagicBricks' });
  assert.equal(b.customerId, a.customerId, 'same buyer by phone');
  for (const [payload, field] of [[{ budgetMin: 9000000, budgetMax: 8000000 }, 'budgetMax'], [{ phone: '', email: '' }, 'phone'], [{ intent: 'Lease' }, 'intent'], [{ source: 'Fax' }, 'source'], [{ propertyType: 'Castle' }, 'propertyType']]) {
    const r = e.api('leads.create', { name: 'X', phone: '+91 55520 00009', ...payload });
    assert.equal(r.ok, false, J(payload));
    assert.ok(r.error.details[field], field + ': ' + J(r.error));
  }
  assert.equal(e.run("Db.all('Leads').length"), 2);
});

test('first contact stops the reply clock; notes do not count', () => {
  const e = env();
  const a = e.lead({ receivedAt: new Date(Date.now() - 40 * 60000).toISOString() });
  assert.equal(e.ok('leads.log', { id: a.id, type: 'Note', summary: 'Checked their area' }).status, 'New');
  const c = e.ok('leads.log', { id: a.id, type: 'WhatsApp', summary: 'Sent options' });
  assert.equal(c.status, 'Contacted');
  assert.ok(c.responseMinutes >= 39 && c.responseMinutes <= 41, String(c.responseMinutes));
  assert.equal(e.ok('leads.log', { id: a.id, type: 'Call', summary: 'Again' }).responseMinutes, c.responseMinutes);
});

test('matching: sale/rent and availability are hard rules; budget ±10 %, area, configuration and type score', () => {
  const e = env();
  const best = e.listing({ title: 'Skyline 2 BHK', intent: 'Sale', propertyType: 'Apartment', config: '2 bhk', price: 9800000, location: 'Baner' }); // budget +8.9 %
  const noArea = e.listing({ title: 'Wakad 2 BHK', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', price: 8000000, location: 'Wakad' });
  e.listing({ title: 'Too dear', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', price: 9950000, location: 'Kothrud' }); // over +10 % and wrong area: 2
  e.listing({ title: 'Rent one', intent: 'Rent', propertyType: 'Apartment', config: '2 BHK', price: 30000, location: 'Baner' });
  e.listing({ title: 'Sold one', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', price: 8500000, location: 'Baner', status: 'Sold' });
  const a = e.lead();
  const m = e.ok('leads.matches', { id: a.id });
  assert.deepEqual(m.map(x => x.title), ['Skyline 2 BHK', 'Wakad 2 BHK']);
  assert.deepEqual(m[0].why, ['type', 'budget', 'configuration', 'area']);
  assert.equal(m[1].score, 4);
  const renter = e.lead({ intent: 'Rent', budgetMin: '', budgetMax: 32000 });
  assert.deepEqual(e.ok('leads.matches', { id: renter.id }).map(x => x.title), ['Rent one']);
  void best; void noArea;
});

test('site visits: schedule moves the lead forward, no double booking of an agent, reschedule, done / no-show', () => {
  const e = env();
  e.run("Db.create('Users', { email: 'agent@example.com', role: 'editor', active: true })");
  const s = e.listing({ title: 'Skyline 2 BHK', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', price: 8500000, location: 'Baner' });
  const a = e.lead();
  assert.equal(e.api('visits.schedule', { leadId: a.id, scheduledAt: e.when(-3) }).error.details.scheduledAt, 'In the past.');
  const v = e.ok('visits.schedule', { leadId: a.id, listingId: s, scheduledAt: e.when(30) });
  const after = e.ok('leads.get', { id: a.id });
  assert.equal(after.status, 'Visit scheduled');
  assert.ok(after.firstContactAt, 'arranging a visit is a first contact');
  const b = e.lead({ phone: '+91 55520 00002' });
  const clash = e.api('visits.schedule', { leadId: b.id, scheduledAt: e.when(30.5) });
  assert.equal(clash.ok, false);
  assert.match(clash.error.message, /already has a visit at/);
  e.ok('visits.schedule', { leadId: b.id, scheduledAt: e.when(30.5), force: true });
  e.ok('visits.schedule', { leadId: b.id, scheduledAt: e.when(30.5), agent: 'agent@example.com' });
  assert.equal(e.api('visits.schedule', { leadId: b.id, scheduledAt: e.when(40), agent: 'stranger@example.com' }).ok, false, 'only active editors as agents');
  assert.equal(e.api('visits.reschedule', { id: v.id, scheduledAt: e.when(30.25) }).ok, false, 'moving onto another visit clashes');
  assert.equal(e.ok('visits.reschedule', { id: v.id, scheduledAt: e.when(34) }).rescheduled, 1);
  e.ok('visits.complete', { id: v.id, outcome: 'Done', feedback: 'Liked it', nextFollowUp: '2026-12-01' });
  const visited = e.ok('leads.get', { id: a.id });
  assert.equal(visited.status, 'Visited');
  assert.equal(visited.visits[0].feedback, 'Liked it');
  assert.equal(visited.visits[0].listingTitle, 'Skyline 2 BHK');
  assert.equal(e.api('visits.complete', { id: v.id, outcome: 'Done' }).ok, false, 'only once');
  const c = e.lead({ phone: '+91 55520 00003' });
  const cv = e.ok('visits.schedule', { leadId: c.id, scheduledAt: e.when(50) });
  e.ok('visits.complete', { id: cv.id, outcome: 'No-show' });
  assert.equal(e.ok('leads.get', { id: c.id }).status, 'Contacted', 'a no-show with no other visit goes back to Contacted');
  e.ok('leads.setStatus', { id: c.id, to: 'Lost', reason: 'No response' });
  assert.equal(e.api('visits.schedule', { leadId: c.id, scheduledAt: e.when(60) }).ok, false, 'no visits for a closed lead');
});

test('booked: deal value required, brokerage, listing marked sold or rented; lost needs a reason; reopen', () => {
  const e = env();
  const flat = e.listing({ title: 'Eon 2 BHK', intent: 'Rent', propertyType: 'Apartment', config: '2 BHK', price: 32000, location: 'Kharadi' });
  const a = e.lead({ intent: 'Rent' });
  assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Booked' }).error.details.value, 'Required.');
  const b = e.ok('leads.setStatus', { id: a.id, to: 'Booked', value: 32000, brokerage: 32000, listingId: flat });
  assert.equal(b.dealValue, 32000);
  assert.equal(b.brokerage, 32000);
  assert.equal(e.run(`Db.get('Listings', '${flat}').status`), 'Rented');
  assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Lost', reason: 'Location' }).ok, false, 'closed: only reopen');
  const r = e.ok('leads.setStatus', { id: a.id, to: 'Contacted' });
  assert.ok(!r.dealValue && !r.closedAt);
  assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Lost', reason: 'Because' }).ok, false);
  assert.equal(e.ok('leads.setStatus', { id: a.id, to: 'Lost', reason: 'Location' }).lostReason, 'Location');
  assert.ok(!e.ok('leads.get', { id: a.id }).nextFollowUp);
});

test('prices the way agents say them, and WhatsApp texts: reply, shortlist, visit confirmation, follow-up', () => {
  const e = env();
  const p = (n, i) => e.run(`PropertyModule.price_(${n}, ${J(i || 'Sale')})`);
  assert.equal(p(8500000), '₹85 L');
  assert.equal(p(11500000), '₹1.15 Cr');
  assert.equal(p(45000), '₹45,000');
  assert.equal(p(32000, 'Rent'), '₹32,000/month');
  e.listing({ title: 'Skyline 2 BHK', intent: 'Sale', propertyType: 'Apartment', config: '2 BHK', areaSqft: 1050, price: 8500000, location: 'Baner' });
  const a = e.lead();
  let w = e.ok('leads.whatsapp', { id: a.id, kind: 'reply' });
  assert.equal(w.phone, '915552000001');
  assert.match(w.text, /^Hello Rohan, thank you for your enquiry on 99acres for a 2 BHK apartment in Baner, Balewadi\. This is our office\./);
  e.ok('settings.save', { values: { businessName: 'Sahyadri Realty' } });
  e.ok('property.settings.save', { values: { rera: 'A51700000001', phone: '+91 55520 09999' } });
  w = e.ok('leads.whatsapp', { id: a.id, kind: 'shortlist' });
  assert.match(w.text, /as discussed, here is an option for a 2 BHK apartment in Baner, Balewadi:\n1\) Skyline 2 BHK, Baner: ₹85 L · 1050 sq ft/);
  assert.match(w.text, /— Sahyadri Realty \(RERA A51700000001\)$/);
  assert.equal(e.api('leads.whatsapp', { id: a.id, kind: 'visit' }).ok, false, 'no visit yet');
  e.ok('visits.schedule', { leadId: a.id, scheduledAt: e.when(30) });
  w = e.ok('leads.whatsapp', { id: a.id, kind: 'visit' });
  assert.match(w.text, /your site visit is confirmed on \w{3} \d{2} \w{3} at \d{1,2}:\d{2} (AM|PM)\. Call \+91 55520 09999 if you are running late\./);
  w = e.ok('leads.whatsapp', { id: a.id, kind: 'followup' });
  assert.match(w.text, /following up on your search for a 2 BHK apartment in Baner, Balewadi/);
  assert.equal(decodeURIComponent(w.url.split('?text=')[1]), w.text);
  assert.equal(e.state.mail.length, 0);
});

test('dashboard: late replies after 30 minutes, conversion and brokerage by source, no-show rate, areas', () => {
  const e = env();
  const old = (min) => new Date(Date.now() - min * 60000).toISOString();
  e.lead({ receivedAt: old(45) });
  e.lead({ receivedAt: old(10), phone: '+91 55520 00002', locations: 'Wakad' });
  const b = e.lead({ receivedAt: old(60), phone: '+91 55520 00003', source: 'NoBroker' });
  e.ok('leads.log', { id: b.id, type: 'Call', summary: 'ok' });
  e.ok('leads.setStatus', { id: b.id, to: 'Booked', value: 8000000, brokerage: 80000 });
  const n = e.lead({ receivedAt: old(20), phone: '+91 55520 00004' });
  const v1 = e.ok('visits.schedule', { leadId: n.id, scheduledAt: e.when(30) });
  e.run(`Db.setFields('Visits', '${v1.id}', { scheduledAt: new Date(Date.now() - 86400000) })`);
  e.ok('visits.complete', { id: v1.id, outcome: 'No-show' });
  const d = e.ok('leads.dashboard');
  assert.equal(d.total, 4);
  assert.equal(d.awaitingReply, 2);
  assert.equal(d.lateReply, 1);
  assert.equal(d.bookedThisMonth, 1);
  assert.equal(d.brokerageThisMonth, 80000);
  assert.equal(d.noShows30, 1);
  assert.equal(d.noShowRate, 100);
  assert.equal(d.conversion, 25);
  const nb = d.bySource.find(s => s.source === 'NoBroker');
  assert.deepEqual([nb.leads, nb.booked, nb.conversion, nb.brokerage], [1, 1, 100, 80000]);
  assert.deepEqual(d.topAreas[0], { area: 'Baner', count: 3 });
});

test('daily digest: each agent gets today\'s visits and leads; unassigned go to admins; once a day', () => {
  const e = env();
  assert.equal(e.run('propertyDailyDigest_().reason'), 'nothing_to_do');
  e.run("Db.create('Users', { email: 'agent@example.com', role: 'editor', active: true })");
  const a = e.lead();
  e.ok('leads.assign', { id: a.id, owner: 'agent@example.com' });
  e.ok('leads.log', { id: a.id, type: 'Call', summary: 'x' });
  const v = e.ok('visits.schedule', { leadId: a.id, scheduledAt: e.when(30), agent: 'agent@example.com' });
  e.run(`Db.setFields('Visits', '${v.id}', { scheduledAt: new Date() })`);
  const b = e.lead({ phone: '+91 55520 00002' });
  e.ok('leads.assign', { id: b.id, owner: '' });
  const r = e.run('JSON.parse(JSON.stringify(propertyDailyDigest_()))');
  assert.equal(r.sent, 2);
  const inbox = e.run("JSON.parse(JSON.stringify(Db.all('Notifications')))");
  assert.match(inbox.find(x => x.recipient === 'agent@example.com').body, /site visit: Rohan Kulkarni/);
  assert.match(inbox.find(x => x.recipient === 'owner@example.com').body, /LEAD-00002 Rohan Kulkarni: not answered yet \(99acres\)/);
  assert.equal(e.run('propertyDailyDigest_().reason'), 'already_sent_today');
  assert.equal(e.run('Triggers.allSpecs_().some(s => s.handler === "propertyDailyDigest_" && s.atHour === 8)'), true);
});

test('roles: viewers read, editors work, admins set office details; internal tables closed to records.*', () => {
  const e = env();
  const a = e.lead();
  e.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  e.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  e.as('viewer@example.com');
  assert.equal(e.ok('leads.list').length, 1);
  assert.equal(e.api('visits.schedule', { leadId: a.id, scheduledAt: e.when(30) }).error.code, 'FORBIDDEN');
  e.as('editor@example.com');
  e.ok('leads.log', { id: a.id, type: 'Call', summary: 'x' });
  assert.equal(e.api('property.settings.save', { values: { rera: 'X' } }).error.code, 'FORBIDDEN');
  for (const table of ['Leads', 'Visits', 'LeadActivities']) {
    assert.equal(e.api('records.update', { table, id: a.id, record: { status: 'Booked' } }).error.message, 'Unknown table.', table);
  }
  assert.equal(e.ok('records.create', { table: 'Listings', record: { title: 'New flat', price: 5000000, location: 'Aundh' } }).title, 'New flat', 'Listings is plain CRUD');
  e.as('stranger@example.com');
  assert.equal(e.api('leads.list').ok, false);
});

test('sample data: 10 leads in every stage, visits done / no-show / upcoming, a booking with brokerage; only into an empty store', () => {
  const e = env();
  const r = e.run('JSON.parse(JSON.stringify(seedSampleData()))');
  assert.equal(r.seeded.leads, 10);
  const leads = e.ok('leads.list');
  assert.deepEqual(leads.map(x => x.status).sort(), ['Booked', 'Contacted', 'Junk', 'Lost', 'Negotiation', 'New', 'New', 'Visit scheduled', 'Visit scheduled', 'Visited']);
  assert.ok(leads.every(x => /^9155520/.test(x.phone)), 'sample phones are not Indian mobile numbers');
  const visits = e.ok('visits.list', { scope: 'all' });
  assert.deepEqual(visits.map(v => v.status).sort(), ['Done', 'Done', 'Done', 'No-show', 'Scheduled', 'Scheduled']);
  const d = e.ok('leads.dashboard');
  assert.equal(d.bookedThisMonth, 1);
  assert.equal(d.brokerageThisMonth, 32000);
  assert.equal(d.avgResponseMinutes, Math.round((18 + 35 + 25 + 40 + 15 + 120 + 60) / 7));
  assert.equal(e.run(`Db.all('Listings').filter(l => l.status === 'Rented').length`), 1);
  const rohan = leads.find(x => x.name === 'Rohan Kulkarni');
  assert.ok(e.ok('leads.matches', { id: rohan.id }).length >= 2, 'the new Baner lead has matches to share');
  assert.match(e.run('seedSampleData().message'), /already exists/);
});

test('bookings and visits reject unavailable, archived or incompatible listings without changing the lead', () => {
  const e = env();
  const a = e.lead();
  const sale = e.listing({ title: 'Sale flat', intent: 'Sale', price: 8500000, location: 'Baner' });
  const rent = e.listing({ title: 'Rental flat', intent: 'Rent', price: 30000, location: 'Baner' });
  assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, listingId: rent }).ok, false);
  assert.equal(e.api('visits.schedule', { leadId: a.id, listingId: rent, scheduledAt: e.when(24) }).ok, false);
  for (const status of ['Sold', 'Rented', 'Withdrawn']) {
    e.run(`Db.setFields('Listings', ${J(sale)}, { status: ${J(status)} })`);
    assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, listingId: sale }).error.code, 'CONFLICT');
    assert.equal(e.api('visits.schedule', { leadId: a.id, listingId: sale, scheduledAt: e.when(24) }).error.code, 'CONFLICT');
  }
  e.run(`Db.setFields('Listings', ${J(sale)}, { status: 'Available', archivedAt: new Date() })`);
  assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, listingId: sale }).ok, false);
  assert.equal(e.ok('leads.get', { id: a.id }).status, 'New');
  assert.equal(e.run("Db.all('Visits').length"), 0);
  e.run(`Db.setFields('Listings', ${J(sale)}, { archivedAt: null })`);
  e.ok('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, listingId: sale });
  const b = e.lead({ phone: '+91 55520 00008' });
  assert.equal(e.api('leads.setStatus', { id: b.id, to: 'Booked', value: 8500000, listingId: sale }).error.code, 'CONFLICT');
});

test('closing a lead cancels outstanding visits and releases the agent slot', () => {
  const e = env();
  const a = e.lead();
  const when = e.when(24);
  const visit = e.ok('visits.schedule', { leadId: a.id, scheduledAt: when });
  e.ok('leads.setStatus', { id: a.id, to: 'Lost', reason: 'Plan dropped' });
  assert.equal(e.ok('visits.list', { scope: 'upcoming' }).length, 0);
  assert.equal(e.api('visits.reschedule', { id: visit.id, scheduledAt: e.when(48) }).ok, false);
  const b = e.lead({ phone: '+91 55520 00008' });
  assert.equal(e.ok('visits.schedule', { leadId: b.id, scheduledAt: when }).status, 'Scheduled');
});

test('sample data cannot enter an office that already has a real lead or contact but no listings', () => {
  for (const table of ['Leads', 'Customers']) {
    const e = env();
    if (table === 'Leads') e.lead();
    else e.run("Db.create('Customers', { name: 'Existing buyer' })");
    assert.match(e.run('seedSampleData().message'), /already exists/);
    assert.equal(e.run("Db.all('Listings').length"), 0);
    assert.equal(e.run("Db.all('Leads').length"), table === 'Leads' ? 1 : 0);
  }
});

test('digest trigger is private to Apps Script, and a lease prevents overlapping deliveries', () => {
  const e = env();
  e.lead();
  assert.equal(e.run('typeof propertyDailyDigest'), 'undefined');
  assert.equal(e.run("acquireLease_('property_digest', 60000)"), true);
  assert.equal(e.run('propertyDailyDigest_().reason'), 'already_running');
  assert.equal(e.state.mail.length, 0);
  e.run("releaseLease_('property_digest')");
  assert.equal(e.run('propertyDailyDigest_().sent'), 1);
  assert.equal(e.run("isLeaseActive_('property_digest')"), false);
});

test('non-finite or overflowing money never reaches trusted booking writes', () => {
  const e = env();
  const a = e.lead();
  for (const amount of ['Infinity', '1e308']) {
    for (const field of ['value', 'brokerage']) {
      assert.equal(e.api('leads.setStatus', { id: a.id, to: 'Booked', value: 8500000, [field]: amount }).ok, false);
    }
    assert.equal(e.api('leads.create', { name: 'Buyer', phone: '+91 55520 00009', budgetMax: amount }).ok, false);
  }
  assert.equal(e.ok('leads.get', { id: a.id }).status, 'New');
});

test('long digests fit the notification schema and report failed email separately', () => {
  const e = env();
  for (let i = 0; i < 25; i++) e.lead({ name: 'Buyer with a long requirement ' + i, phone: '+91 55520 ' + String(i).padStart(5, '0') });
  e.run("Messaging.sendEmail = function () { throw new Error('quota unavailable'); }");
  const out = e.run('propertyDailyDigest_()');
  assert.equal(out.sent, 1, 'one notification attempt');
  assert.equal(out.emailFailed, 1);
  const body = e.run("Db.all('Notifications')[0].body");
  assert.ok(body.length <= 1000);
  assert.match(body, /25 items in total/);
  assert.equal(e.run('propertyDailyDigest_().reason'), 'already_sent_today', 'failed mail is not retried automatically');
});
