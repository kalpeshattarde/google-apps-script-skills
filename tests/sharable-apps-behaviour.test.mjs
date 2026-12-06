// Behaviour of the sharable app templates' server code (sharable-app-templates/examples/day-NN-*), run on the
// in-memory Apps Script fakes as the people who really call them: an anonymous visitor of an
// "Execute as me / Anyone" web app, a signed-in stranger, a customer holding their ticket key, and an agent.
// The older template tests only check that files and strings exist; these call the functions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const plain = v => JSON.parse(JSON.stringify(v));
const HAS_BROWSER = !!findBrowser();
const browserOpts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 180000 };
// Optional: SHOTS=<folder> saves screenshots of the template pages for a visual review.
const SHOTS = process.env.SHOTS || '';

/** google.script.run in the page → window.__gasCall({ fn, args }) → the template's server code in Node. */
const RUNNER_STUB = `(function () {
  function makeRunner(h) {
    h = h || {};
    return new Proxy({}, { get: function (t, prop) {
      if (prop === 'withSuccessHandler') return function (fn) { return makeRunner({ s: fn, f: h.f }); };
      if (prop === 'withFailureHandler') return function (fn) { return makeRunner({ s: h.s, f: fn }); };
      if (prop === 'withUserObject') return function () { return makeRunner(h); };
      return function () {
        var args = Array.prototype.slice.call(arguments);
        window.__gasCall({ fn: prop, args: args }).then(function (res) {
          if (res && res.__error) { if (h.f) h.f(new Error(res.__error)); } else if (h.s) h.s(res);
        });
      };
    } });
  }
  window.google = { script: { run: makeRunner() } };
})();`;

/** Opens a template page with its real server code behind google.script.run. */
async function openTemplatePage(browser, env, file, { width = 1366, height = 900, theme = 'light' } = {}) {
  const p = await browser.newPage({ width, height });
  await p.setTheme(theme);
  await p.expose('__gasCall', async ({ fn, args }) => {
    try { return plain(env.run(`${fn}(...${JSON.stringify(args)})`)); } catch (err) { return { __error: String(err && err.message || err) }; }
  });
  await p.addScript(RUNNER_STUB);
  await p.goto(fileUrl(path.join(ROOT, file)), 800);
  return p;
}
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot(path.join(SHOTS, name + '.png')); } };
const overflow = p => p.eval('document.documentElement.scrollWidth - window.innerWidth');
const DAY10 = ['sharable-app-templates/examples/day-10-helpdesk-sla-portal/HelpdeskService.gs', 'sharable-app-templates/examples/day-10-helpdesk-sla-portal/Code.gs'];

/** A Day 10 app after setup by its owner. `as(email)` switches who is signed in ('' = anonymous). */
function helpdesk() {
  let who = 'owner@example.com';
  const env = loadGs(DAY10, { activeUser: () => who, effectiveUser: 'owner@example.com' });
  env.run('autoSetupAllAtOnce()');
  const call = (action, payload) => plain(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`));
  const ok = res => { assert.equal(res.ok, true, JSON.stringify(res.error)); return res.data; };
  return {
    env, call, ok,
    as(email) { who = email; return this; },
    rows: name => plain(env.run(`readRows_(${JSON.stringify(name)})`))
  };
}

test('day 10: setup makes the owner an agent; an anonymous visitor gets the customer surface only', () => {
  const app = helpdesk();
  assert.ok(app.rows('Agents').some(a => a.email === 'owner@example.com' && a.status === 'Active'), 'owner seeded as an active agent');
  assert.equal(app.ok(app.call('helpdesk.whoami')).agent.email, 'owner@example.com');

  app.as('');
  assert.equal(app.ok(app.call('helpdesk.whoami')).agent, null);
  assert.ok(app.ok(app.call('helpdesk.categories')).length >= 1);
  const created = app.ok(app.call('helpdesk.create', { customerName: 'Asha', customerEmail: 'asha@example.com', subject: 'Cannot log in', category: 'Product Question', initialMessage: 'Error on login' }));
  assert.match(created.ticketNumber, /^TKT-\d{4}-0001$/);
  assert.match(created.accessKey, /^[0-9a-f-]{36}$/);
  assert.equal(created.id, undefined, 'customers do not get the internal id');

  for (const action of ['helpdesk.list', 'helpdesk.get', 'helpdesk.reply', 'helpdesk.assign', 'helpdesk.resolve', 'helpdesk.agents']) {
    const res = app.call(action, { id: 'x', ticketId: 'x', body: 'x', agentName: 'Owner' });
    assert.equal(res.ok, false, action + ' must be refused');
    assert.equal(res.error.code, 'FORBIDDEN', action);
  }
  app.as('stranger@gmail.example');
  assert.equal(app.call('helpdesk.list').error.code, 'FORBIDDEN', 'a signed-in account that is not in Agents is not an agent');

  // doPost goes through the same check (an anonymous POST to /exec).
  app.as('');
  const post = plain(app.env.run(`JSON.parse(doPost({ postData: { contents: JSON.stringify({ action: 'helpdesk.list', payload: {} }) } }).getContent())`));
  assert.equal(post.ok, false);
  assert.equal(post.error.code, 'FORBIDDEN');
  assert.equal(app.call('helpdesk.nope').error.code, 'NOT_FOUND');
  assert.equal(app.call('constructor').error.code, 'NOT_FOUND', 'inherited object keys are not routes');
});

test('day 10: a customer sees only their own ticket with the right key, never internal notes', () => {
  const app = helpdesk();
  app.as('');
  const t = app.ok(app.call('helpdesk.create', { customerEmail: 'ravi@example.com', subject: 'Invoice wrong', category: 'Billing & Invoicing', initialMessage: 'Amount differs' }));
  const other = app.ok(app.call('helpdesk.create', { customerEmail: 'meera@example.com', subject: 'Other person', initialMessage: 'private' }));

  assert.equal(app.call('helpdesk.track', { ticketNumber: t.ticketNumber, accessKey: other.accessKey }).error.code, 'NOT_FOUND', 'another ticket\'s key does not open this one');
  assert.equal(app.call('helpdesk.track', { ticketNumber: t.ticketNumber, accessKey: '' }).error.code, 'NOT_FOUND');
  const mine = app.ok(app.call('helpdesk.track', { ticketNumber: t.ticketNumber.toLowerCase(), accessKey: t.accessKey }));
  assert.equal(mine.subject, 'Invoice wrong');
  assert.equal(mine.messages.length, 1);
  assert.equal(mine.accessKeyHash, undefined);
  assert.equal(mine.customerEmail, undefined);

  app.as('owner@example.com');
  const list = app.ok(app.call('helpdesk.list'));
  assert.equal(list.length, 2);
  assert.ok(list.every(r => r.accessKeyHash === undefined), 'the key hash never leaves the server');
  const full = app.ok(app.call('helpdesk.get', { id: t.ticketNumber }));
  app.ok(app.call('helpdesk.reply', { ticketId: full.ticket.id, body: 'Customer seems upset; check refund', isInternal: true, sender: 'Fake Name', senderType: 'customer' }));
  app.ok(app.call('helpdesk.reply', { ticketId: full.ticket.id, body: 'We are checking your invoice.' }));
  const after = app.ok(app.call('helpdesk.get', { id: full.ticket.id }));
  assert.equal(after.ticket.status, 'Waiting Customer');
  assert.ok(after.ticket.firstRespondedAt);
  const internal = after.messages.find(m => m.body.startsWith('Customer seems'));
  assert.equal(internal.sender, 'Owner', 'the sender is the signed-in agent, not a name from the page');
  assert.equal(internal.senderType, 'agent');

  app.as('');
  const seen = app.ok(app.call('helpdesk.track', { ticketNumber: t.ticketNumber, accessKey: t.accessKey }));
  assert.deepEqual(seen.messages.map(m => m.body), ['Amount differs', 'We are checking your invoice.'], 'internal note hidden from the customer');
  app.ok(app.call('helpdesk.customerReply', { ticketNumber: t.ticketNumber, accessKey: t.accessKey, body: 'Thanks' }));
  assert.equal(app.ok(app.call('helpdesk.track', { ticketNumber: t.ticketNumber, accessKey: t.accessKey })).status, 'Open', 'a customer answer re-opens a waiting ticket');
  assert.equal(app.call('helpdesk.customerReply', { ticketNumber: t.ticketNumber, accessKey: other.accessKey, body: 'x' }).error.code, 'NOT_FOUND');
});

test('day 10: customers cannot choose priority or assignee; agents can set priority; assignment needs a real agent', () => {
  const app = helpdesk();
  app.as('');
  const c = app.ok(app.call('helpdesk.create', { customerEmail: 'a@example.com', subject: 'Question', category: 'Product Question', priority: 'P1', assignedTo: 'Me' }));
  assert.equal(c.priority, 'P3', 'the category decides, not the customer');
  const row = app.rows('Tickets').find(r => r.ticketNumber === c.ticketNumber);
  assert.equal(row.assignedTo, 'Ananya Patel');

  app.as('owner@example.com');
  const a = app.ok(app.call('helpdesk.create', { customerEmail: 'b@example.com', subject: 'Site down', priority: 'P1' }));
  assert.equal(a.priority, 'P1');
  assert.equal(app.call('helpdesk.assign', { ticketId: a.id, agentName: 'Nobody Real' }).error.code, 'VALIDATION');
  assert.equal(app.ok(app.call('helpdesk.assign', { ticketId: a.id, agentName: 'rahul verma' })).assignedTo, 'Rahul Verma');
  app.ok(app.call('helpdesk.resolve', { ticketId: a.id }));
  const r = app.rows('Tickets').find(x => x.id === a.id);
  assert.equal(r.status, 'Resolved');
  assert.ok(r.resolvedAt);
});

test('day 10: input is validated, formula text is stored as text, the public form is throttled', () => {
  const app = helpdesk();
  app.as('');
  assert.equal(app.call('helpdesk.create', { customerEmail: 'not-an-email', subject: 'Hello' }).error.code, 'VALIDATION');
  assert.equal(app.call('helpdesk.create', { customerEmail: 'x@example.com', subject: 'Hi' }).error.code, 'VALIDATION');
  const t = app.ok(app.call('helpdesk.create', { customerEmail: 'f@example.com', customerName: '=HYPERLINK("https://example.com","x")', subject: '=1+1 sum', initialMessage: '@SUM(A1)' }));
  // A leading apostrophe makes Sheets store text; it is not part of the value read back (like the fake).
  const row = app.rows('Tickets').find(r => r.ticketNumber === t.ticketNumber);
  assert.equal(row.subject, '=1+1 sum');
  const noFormulas = name => plain(app.env.run(`(function () { var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(${JSON.stringify(name)}); return s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getFormulas(); })()`)).every(r => r.every(f => f === ''));
  assert.ok(noFormulas('Tickets'), 'no ticket cell became a formula');
  assert.ok(noFormulas('Messages'), 'no message cell became a formula');

  for (let i = 0; i < 4; i++) app.ok(app.call('helpdesk.create', { customerEmail: 'f@example.com', subject: 'Again ' + i }));
  const limited = app.call('helpdesk.create', { customerEmail: 'f@example.com', subject: 'Sixth' });
  assert.equal(limited.error.code, 'RATE_LIMIT', 'six requests from one address in ten minutes');
  app.as('owner@example.com');
  app.ok(app.call('helpdesk.create', { customerEmail: 'f@example.com', subject: 'Agent on the phone' }));
});

test('day 10: ticket numbers never repeat, even after a row is deleted or setup runs again', () => {
  const app = helpdesk();
  app.as('');
  const n1 = app.ok(app.call('helpdesk.create', { customerEmail: 'a@example.com', subject: 'One' })).ticketNumber;
  const n2 = app.ok(app.call('helpdesk.create', { customerEmail: 'b@example.com', subject: 'Two' })).ticketNumber;
  app.env.run(`SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tickets').deleteRow(3)`);
  app.as('owner@example.com');
  app.env.run('autoSetupAllAtOnce()');
  app.as('');
  const n3 = app.ok(app.call('helpdesk.create', { customerEmail: 'c@example.com', subject: 'Three' })).ticketNumber;
  assert.deepEqual([n1, n2, n3].map(n => n.slice(-4)), ['0001', '0002', '0003']);
  assert.equal(app.rows('Agents').filter(a => a.email === 'owner@example.com').length, 1, 'setup again does not add the owner twice');
});

test('day 10 page: a visitor gets the customer view and can send and follow a request; an agent gets the queue', browserOpts, async () => {
  const app = helpdesk();
  const PAGE = 'sharable-app-templates/examples/day-10-helpdesk-sla-portal/Index.html';
  const browser = await launch();
  try {
    app.as('');
    for (const [w, h, theme] of [[1366, 900, 'light'], [390, 844, 'dark']]) {
      const p = await openTemplatePage(browser, app.env, PAGE, { width: w, height: h, theme });
      await p.waitFor('!document.getElementById("customer-view").hidden');
      assert.equal(await p.eval('document.getElementById("agent-view").hidden'), true, 'no queue for a visitor');
      assert.ok(await p.eval('document.getElementById("c-category").options.length') >= 1);
      await p.eval(`(() => { const v = (id, x) => { document.getElementById(id).value = x; };
        v('c-email', 'visitor${w}@example.com'); v('c-subject', 'Printer offline'); v('c-message', 'It shows error 42');
        document.getElementById('btn-submit').click(); return true; })()`);
      await p.waitFor('!document.getElementById("track-ticket").hidden', 8000);
      assert.match(await p.eval('document.getElementById("new-result").textContent'), /access key/);
      assert.match(await p.eval('document.getElementById("tr-thread").textContent'), /error 42/);
      assert.ok(await overflow(p) <= 0, `no sideways scroll at ${w}px`);
      await shot(p, `day10-customer-${w}-${theme}`);
      assert.deepEqual(p.errors, [], 'no page errors');
      await p.close();
    }

    app.as('owner@example.com');
    const p = await openTemplatePage(browser, app.env, PAGE, { width: 1366, height: 900 });
    await p.waitFor('!document.getElementById("agent-view").hidden');
    await p.waitFor('document.querySelectorAll("#ticket-list .ticket-card").length === 2', 8000);
    await p.eval('document.querySelector("#ticket-list .ticket-card").click()');
    await p.waitFor('document.getElementById("ticket-detail").style.display === "flex"');
    assert.match(await p.eval('document.getElementById("who").textContent'), /Signed in as agent Owner/);
    await shot(p, 'day10-agent-1366-light');
    assert.deepEqual(p.errors, []);
    await p.close();
  } finally {
    await browser.close();
  }
});

// ------------------------------------------------------------------ Day 7: appointment booking
const DAY7 = ['sharable-app-templates/examples/day-07-appointment-booking/BookingService.gs', 'sharable-app-templates/examples/day-07-appointment-booking/Code.gs'];

function bookingApp() {
  let who = 'owner@example.com';
  const env = loadGs(DAY7, { activeUser: () => who, effectiveUser: 'owner@example.com' });
  assert.equal(plain(env.run('autoSetupAllAtOnce()')).status, 'success');
  const call = (action, payload) => plain(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`));
  const day = n => env.run(`Utilities.formatDate(new Date(Date.now() + ${n} * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd')`);
  return { env, call, day, as(email) { who = email; return this; }, rows: () => plain(env.run('readBookingRows_()')) };
}
const client = { serviceId: 'SRV-03', staffId: 'STF-01', clientName: 'Ravi Kumar', clientEmail: 'ravi@example.com', clientPhone: '+919100000001' };
const eventOf = (app, id) => app.env.run(`CalendarApp.getDefaultCalendar().getEventById(${JSON.stringify(id)})`);

test('day 7: visitors book and cancel their own booking; only staff list bookings; data functions are private', () => {
  const app = bookingApp().as('');
  assert.equal(app.env.run('typeof getBookingsList'), 'undefined', 'no public function returns all bookings');
  assert.equal(app.env.run('typeof bookAppointment_'), 'function');
  assert.equal(app.call('booking.adminList').code, 'FORBIDDEN');
  assert.equal(plain(app.env.run('autoSetupAllAtOnce()')).code, 'FORBIDDEN', 'setup is not for visitors');
  assert.ok(app.call('staff.list').data.every(s => s.email === undefined), 'staff emails stay private');

  const date = app.day(3);
  const free = app.call('slots.available', { serviceId: 'SRV-03', staffId: 'STF-01', date }).data;
  assert.ok(free.length > 3);
  const res = app.call('booking.create', Object.assign({ date, startTime: free[1].start, notes: '=HYPERLINK("https://example.com")' }, client));
  assert.equal(res.status, 'success', res.message);
  assert.match(res.booking.id, /^BK-\d{8}-[0-9A-F]{8}$/);
  assert.match(res.booking.cancellationToken, /^[0-9a-f]{32}$/);
  assert.equal(res.calendarSynced, true);

  const row = app.rows().find(r => r.id === res.booking.id);
  assert.ok(eventOf(app, row.calendarEventId), 'the event is linked to the row');
  const expectedStart = app.env.run(`Utilities.parseDate(${JSON.stringify(date + 'T' + free[1].start)}, 'Asia/Kolkata', "yyyy-MM-dd'T'HH:mm").getTime()`);
  assert.equal(app.env.run(`CalendarApp.getDefaultCalendar().getEventById(${JSON.stringify(row.calendarEventId)}).getStartTime().getTime()`), expectedStart, 'event time is the wall-clock time in the script time zone');

  assert.ok(!app.call('slots.available', { serviceId: 'SRV-03', staffId: 'STF-01', date }).data.some(s => s.start === free[1].start), 'the slot is gone');
  assert.equal(app.call('booking.create', Object.assign({ date, startTime: free[1].start }, client)).status, 'error', 'no double booking');
  const formulas = plain(app.env.run(`(function () { var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings'); return s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getFormulas(); })()`));
  assert.ok(formulas.every(r => r.every(f => f === '')), 'client text never becomes a formula');

  assert.equal(app.call('booking.details', { bookingId: res.booking.id, cancellationToken: 'nope' }).status, 'error');
  assert.equal(app.call('booking.cancel', { bookingId: res.booking.id, cancellationToken: 'nope' }).status, 'error');
  assert.equal(app.call('booking.details', { bookingId: res.booking.id, cancellationToken: res.booking.cancellationToken }).booking.clientName, 'Ravi Kumar');
  assert.equal(app.call('booking.cancel', { bookingId: res.booking.id, cancellationToken: res.booking.cancellationToken }).status, 'success');
  assert.equal(eventOf(app, row.calendarEventId), null, 'the calendar event is removed');
  assert.ok(app.call('slots.available', { serviceId: 'SRV-03', staffId: 'STF-01', date }).data.some(s => s.start === free[1].start), 'the slot is free again');

  app.as('owner@example.com');
  const list = app.call('booking.adminList').data;
  assert.ok(list.length >= 2 && list.every(b => b.cancellationToken === undefined), 'staff see bookings, never the codes');
});

test('day 7: the server only books slots it offers — not outside hours, in the past, or for unknown services', () => {
  const app = bookingApp().as('');
  const date = app.day(4);
  for (const [why, p] of [
    ['3 AM', { date, startTime: '03:00' }],
    ['off the slot grid', { date, startTime: '09:07' }],
    ['yesterday', { date: app.day(-1), startTime: '10:00' }],
    ['unknown service', { date, startTime: '09:00', serviceId: 'SRV-XX' }],
    ['bad email', { date, startTime: '09:00', clientEmail: 'ravi' }]
  ]) {
    const res = app.call('booking.create', Object.assign({}, client, p));
    assert.equal(res.status, 'error', why);
  }
  assert.equal(app.rows().length, 1, 'only the sample booking exists');
});

test('day 7: a Calendar failure keeps the booking without an orphan event; date and time cells that Sheets converted still block the slot', () => {
  const app = bookingApp().as('');
  const date = app.day(5);
  app.env.run(`CalendarApp = { getDefaultCalendar: function () { return { createEvent: function () { throw new Error('Calendar quota'); }, getEventById: function () { return null; } }; } }`);
  const res = app.call('booking.create', Object.assign({ date, startTime: '09:00' }, client));
  assert.equal(res.status, 'success');
  assert.equal(res.calendarSynced, false, 'the page can say the calendar was not updated');
  assert.equal(app.rows().filter(r => r.id === res.booking.id).length, 1);

  // A row whose date and times Sheets stored as date values (an older sheet without the text format).
  const tz = app.env.run('SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone()');
  app.env.run(`(function () {
    var d = Utilities.parseDate(${JSON.stringify(date)}, ${JSON.stringify(tz)}, 'yyyy-MM-dd');
    var t1 = Utilities.parseDate('1899-12-30T11:00', ${JSON.stringify(tz)}, "yyyy-MM-dd'T'HH:mm");
    var t2 = Utilities.parseDate('1899-12-30T11:30', ${JSON.stringify(tz)}, "yyyy-MM-dd'T'HH:mm");
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings').appendRow(['BK-OLD-1', 'SRV-03', 'STF-01', 'Old', 'old@example.com', '', d, t1, t2, 'confirmed', '', 'x', '', '']);
  })()`);
  const free = app.call('slots.available', { serviceId: 'SRV-03', staffId: 'STF-01', date }).data.map(s => s.start);
  assert.ok(!free.includes('11:00'), 'a booking stored as date values still blocks its slot');
});

test('day 7 page: a visitor books through the wizard, sees the code (no false "email sent"), and cancels with it', browserOpts, async () => {
  const app = bookingApp().as('');
  const PAGE = 'sharable-app-templates/examples/day-07-appointment-booking/Index.html';
  const browser = await launch();
  const clickText = (p, text) => p.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(text)})); if (!b) return false; b.click(); return true; })()`);
  try {
    for (const [w, h, theme] of [[1366, 900, 'light'], [390, 844, 'dark']]) {
      const p = await openTemplatePage(browser, app.env, PAGE, { width: w, height: h, theme });
      await p.waitFor('document.querySelectorAll(".select-card").length > 0', 8000);
      assert.equal(await p.eval('document.body.innerText.includes("Preview with sample data")'), false, 'connected: no preview label');
      await p.eval('document.querySelector(".select-card").click()');
      assert.ok(await clickText(p, 'Continue to Specialist'));
      await p.waitFor('document.querySelectorAll(".select-card").length > 0');
      await p.eval('document.querySelector(".select-card").click()');
      assert.ok(await clickText(p, 'Select Date & Time'));
      await p.waitFor('document.querySelectorAll(".slot-chip").length > 0', 8000);
      await p.eval('document.querySelector(".slot-chip").click()');
      await p.waitFor('document.querySelector(".slot-chip.selected") !== null');
      assert.ok(await clickText(p, 'Confirm Details'));
      await p.waitFor('document.querySelectorAll("input[type=email]").length === 1');
      await p.eval(`(() => { const set = (sel, v) => { const i = document.querySelector(sel); i.value = v; }; set('input[type=text]', 'Asha ${w}'); set('input[type=email]', 'asha${w}@example.com'); return true; })()`);
      assert.ok(await clickText(p, 'Complete Booking'));
      await p.waitFor('document.body.innerText.includes("Cancellation code")', 8000);
      const text = await p.eval('document.body.innerText');
      assert.doesNotMatch(text, /invitation and confirmation have been sent/i);
      const code = /Cancellation code: ([0-9a-f]{32})/.exec(text)[1];
      const id = await p.eval('document.querySelector(".booking-id-tag").textContent');
      assert.ok(await overflow(p) <= 0, `no sideways scroll at ${w}px`);
      await shot(p, `day7-confirmed-${w}-${theme}`);

      assert.ok(await clickText(p, 'Book Another Appointment'));
      await p.waitFor('document.getElementById("cancel-id") !== null');
      await p.eval(`(() => { window.confirm = () => true; document.getElementById('cancel-id').value = ${JSON.stringify(id)}; document.getElementById('cancel-code').value = ${JSON.stringify(code)}; return true; })()`);
      assert.ok(await clickText(p, 'Cancel booking'));
      await p.waitFor('document.getElementById("alert-box").textContent.includes("cancelled")', 8000);
      assert.equal(app.rows().find(r => r.id === id).status, 'cancelled');
      assert.deepEqual(p.errors, [], 'no page errors');
      await p.close();
    }
  } finally {
    await browser.close();
  }
});

// ------------------------------------------------------------------ Day 8: clinic
const DAY8 = ['sharable-app-templates/examples/day-08-clinic-patient-manager/ClinicService.gs', 'sharable-app-templates/examples/day-08-clinic-patient-manager/Code.gs'];

function clinicApp() {
  let who = 'owner@example.com';
  const env = loadGs(DAY8, { activeUser: () => who, effectiveUser: 'owner@example.com' });
  assert.equal(plain(env.run('autoSetupAllAtOnce()')).status, 'success');
  const call = (action, payload) => plain(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`));
  return { env, call, as(email) { who = email; return this; }, rows: name => plain(env.run(`readRows_(${JSON.stringify(name)})`)) };
}

test('day 8: only clinic staff reach patient data (owner, someone running as themselves, or CLINIC_STAFF)', () => {
  const app = clinicApp();
  for (const who of ['', 'stranger@gmail.example']) {
    app.as(who);
    for (const action of ['clinic.patients', 'clinic.patientHistory', 'clinic.savePatient', 'clinic.saveVisitAndRx', 'clinic.medicines']) {
      assert.equal(app.call(action, { patientId: 'PT-0001' }).code, 'FORBIDDEN', `${who || 'anonymous'} → ${action}`);
    }
  }
  assert.equal(app.env.run('typeof getPatientsList'), 'undefined', 'data functions are private');
  app.env.run(`PropertiesService.getScriptProperties().setProperty('CLINIC_STAFF', 'nurse@example.com, doctor@example.com')`);
  app.as('nurse@example.com');
  assert.equal(app.call('clinic.patients').status, 'success', 'a listed staff member is allowed');
});

test('day 8: a consultation stores only what was entered; quantities for known codes only; categories for adults only', () => {
  const app = clinicApp();
  const adult = app.call('clinic.savePatient', { name: 'Meera Rao', age: 44, gender: 'Female', phone: '+919100000003' });
  assert.equal(adult.patientId, 'PT-0003', 'ids continue after the sample patients');
  const child = app.call('clinic.savePatient', { name: 'Kabir', age: 12, phone: '+919100000004' }).patientId;
  const noAge = app.call('clinic.savePatient', { name: '=cmd|x', phone: '+919100000005' }).patientId;
  assert.equal(app.rows('Patients').find(p => p.id === noAge).age, '', 'a missing age is not stored as 0');
  assert.equal(app.call('clinic.savePatient', { id: 'PT-9999', name: 'Ghost', phone: '1' }).status, 'error', 'an unknown id is refused, not created');

  // QID = 4 a day; SOS has no calculation → the clinician must enter the quantity.
  const preview = app.call('clinic.previewRx', { items: [{ medicine: 'Amoxicillin 500mg', dosage: 'QID', days: 5 }, { medicine: 'Paracetamol 650mg', dosage: 'SOS', days: 3 }] });
  assert.equal(preview.status, 'error');
  assert.equal(preview.items[0].totalQty, 20);
  assert.match(preview.errors[0], /Line 2: "SOS" is not a frequency the calculator knows/);

  const saved = app.call('clinic.saveVisitAndRx', {
    patientId: adult.patientId, diagnosis: 'Viral fever', weightKg: 70, heightCm: 175, bp: '150/95',
    items: [{ medicine: 'Amoxicillin 500mg', dosage: 'QID', days: 5 }, { medicine: 'Paracetamol 650mg', dosage: 'SOS', days: 3, totalQty: 6 }]
  });
  assert.equal(saved.status, 'success', saved.message);
  assert.equal(saved.visitId, 'VST-0002');
  assert.equal(saved.prescriptionId, 'RX-0002');
  assert.deepEqual(saved.items.map(i => [i.totalQty, i.quantitySource]), [[20, 'calculated'], [6, 'entered']]);
  assert.equal(saved.bmi, 22.9);
  assert.equal(saved.bmiCategory, 'Normal');
  assert.equal(saved.bpCategory, 'Hypertension Stage 2');
  assert.match(saved.categoriesNote, /not a diagnosis/);

  const visit = app.rows('Visits').find(v => v.id === 'VST-0002');
  assert.deepEqual([visit.pulse, visit.tempF], ['', ''], 'vitals that were not measured stay empty (never 72 / 98.6)');
  assert.equal(visit.visitDate, app.env.run(`Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')`), 'the visit date is today in the script time zone');

  const kid = app.call('clinic.saveVisitAndRx', { patientId: child, diagnosis: 'Check-up', weightKg: 40, heightCm: 150, bp: '110/70' });
  assert.equal(kid.status, 'success');
  assert.equal(kid.bmiCategory, null, 'no adult BMI category for a 12-year-old');
  assert.equal(kid.bpCategory, null, 'no adult BP category for a 12-year-old');
  assert.equal(kid.prescriptionId, '', 'a visit without medicines has no prescription');

  assert.equal(app.call('clinic.saveVisitAndRx', { patientId: adult.patientId, diagnosis: 'x', bp: '80/120' }).status, 'error', 'implausible BP is refused');
  assert.equal(app.call('clinic.saveVisitAndRx', { patientId: adult.patientId, diagnosis: 'x', pulse: 900 }).status, 'error');
  assert.equal(app.call('clinic.saveVisitAndRx', { patientId: 'PT-9999', diagnosis: 'x' }).status, 'error');

  const hist = app.call('clinic.patientHistory', { patientId: adult.patientId }).data;
  assert.equal(hist.visits.length, 1);
  assert.equal(hist.visits[0].pulse, '');
  assert.equal(hist.prescriptions[0].items.length, 2);
  const formulas = plain(app.env.run(`(function () { var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Patients'); return s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getFormulas(); })()`));
  assert.ok(formulas.every(r => r.every(f => f === '')), 'patient text never becomes a formula');
});

test('day 8 page: register a patient, prescribe with checked quantities, save, and see it in the history; visitors are refused', browserOpts, async () => {
  const app = clinicApp();
  const PAGE = 'sharable-app-templates/examples/day-08-clinic-patient-manager/Index.html';
  const clickText = (p, text) => p.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); return true; })()`);
  const setVal = (p, sel, v) => p.eval(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('change')); return true; })()`);
  const browser = await launch();
  try {
    for (const [w, h, theme] of [[1366, 900, 'light'], [390, 844, 'dark']]) {
      const p = await openTemplatePage(browser, app.env, PAGE, { width: w, height: h, theme });
      await p.waitFor('document.querySelectorAll(".patient-card").length >= 2', 8000);
      assert.ok(await clickText(p, '+ Register New Patient'));
      await p.waitFor('document.getElementById("np-name") !== null');
      await setVal(p, '#np-name', 'Asha ' + w);
      await setVal(p, '#np-age', '35');
      await setVal(p, '#np-phone', '+919100000099');
      assert.ok(await clickText(p, 'Save patient'));
      await p.waitFor('document.getElementById("notice").innerText.includes("registered")', 8000);
      await p.eval(`[...document.querySelectorAll('.patient-card')].find(c => c.innerText.includes('Asha ${w}')).click()`);
      await p.waitFor('document.getElementById("c-diagnosis") !== null');
      assert.equal(await p.eval('document.getElementById("v-bp").value'), '', 'no pre-filled vitals');
      await setVal(p, '#c-diagnosis', 'Tonsillitis');
      await setVal(p, '#v-weight', '60');
      await setVal(p, '#v-height', '165');
      await setVal(p, '.rx-line [data-k=medicine]', 'Amoxicillin 500mg (Amoxil)');
      await setVal(p, '.rx-line [data-k=dosage]', 'QID');
      await setVal(p, '.rx-line [data-k=days]', '5');
      assert.ok(await clickText(p, 'Check quantities'));
      await p.waitFor('document.querySelector(".rx-line [data-k=totalQty]").value === "20"', 8000);
      assert.equal(await p.eval('document.getElementById("v-weight").value'), '60', 'checking quantities keeps the vitals typed so far');
      assert.equal(await p.eval('document.getElementById("c-diagnosis").value'), 'Tonsillitis');
      assert.ok(await clickText(p, 'Save consultation'));
      await p.waitFor('document.getElementById("notice").innerText.includes("Saved visit")', 8000);
      const msg = await p.eval('document.getElementById("notice").innerText');
      assert.doesNotMatch(msg, /sent to patient/i);
      assert.match(msg, /not a diagnosis/);
      assert.equal(await p.eval('document.querySelectorAll(".rx-line").length'), 1, 'the pad offers an empty medicine line for the next consultation');
      assert.equal(await p.eval('document.getElementById("c-diagnosis").value'), '', 'the next consultation starts empty');
      assert.ok(await overflow(p) <= 0, `no sideways scroll at ${w}px`);
      await shot(p, `day8-saved-${w}-${theme}`);
      await p.eval(`document.querySelector('[data-tab="history"]').click()`);
      await p.waitFor('document.querySelectorAll(".visit").length === 1', 8000);
      assert.match(await p.eval('document.querySelector(".visit").innerText'), /Tonsillitis[\s\S]*20/);
      assert.deepEqual(p.errors, [], 'no page errors');
      await p.close();
    }
    app.as('');
    const p = await openTemplatePage(browser, app.env, PAGE, { width: 1366, height: 900 });
    await p.waitFor('document.getElementById("notice").innerText.includes("clinic staff")', 8000);
    assert.equal(await p.eval('document.querySelectorAll(".patient-card").length'), 0, 'a visitor sees no patients');
    await p.close();
  } finally {
    await browser.close();
  }
});

// ------------------------------------------------------------------ Day 9: property tracker
const DAY9 = [
  'sharable-app-templates/examples/day-09-property-lead-tracker/PropertyService.gs',
  'sharable-app-templates/examples/day-09-property-lead-tracker/Code.gs'
];

function propertyApp() {
  let who = 'owner@example.com';
  const env = loadGs(DAY9, { activeUser: () => who, effectiveUser: 'owner@example.com' });
  assert.equal(plain(env.run('autoSetupAllAtOnce()')).status, 'success');
  const call = (action, payload) => plain(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`));
  return {
    env,
    call,
    as(email) { who = email; return this; },
    rows: name => plain(env.run(`readRows_(${JSON.stringify(name)})`))
  };
}

test('day 9: only staff reach property data and operations; data functions are private', () => {
  const app = propertyApp();
  for (const who of ['', 'stranger@gmail.example']) {
    app.as(who);
    for (const action of ['property.properties', 'property.leads', 'property.saveLead', 'property.scheduleVisit', 'property.recordToken', 'property.kpis']) {
      const res = app.call(action, {});
      assert.equal(res.status, 'error', `${who || 'anonymous'} -> ${action} should error`);
      assert.equal(res.code, 'FORBIDDEN', `${who || 'anonymous'} -> ${action}`);
    }
  }
  assert.equal(app.env.run('typeof getPropertiesList'), 'undefined', 'data functions are private');
  assert.equal(app.env.run('typeof getLeadsList'), 'undefined');
  assert.equal(app.env.run('typeof recordTokenDeposit'), 'undefined');

  app.env.run(`PropertiesService.getScriptProperties().setProperty('CRM_STAFF', 'sales@example.com, broker@example.com')`);
  app.as('sales@example.com');
  assert.equal(app.call('property.properties').status, 'success', 'CRM_STAFF member allowed');
  assert.equal(app.call('property.leads').status, 'success');
});

test('day 9: buyer pipeline, counter ids, formula sanitization, stage advancement, and atomic token locks', () => {
  const app = propertyApp();

  // 1. Counter IDs & formula protection
  const lead = app.call('property.saveLead', {
    name: '=SUM(1,2)',
    phone: '+919876500099',
    email: 'newbuyer@example.com',
    budgetPaise: 1500000000,
    preferredType: '3BHK',
    assignedAgent: 'Agent Ray'
  });
  assert.equal(lead.status, 'success');
  assert.equal(lead.leadId, 'LEAD-0003');

  const leadRow = app.rows('Leads').find(r => r.id === 'LEAD-0003');
  assert.equal(leadRow.name, '=SUM(1,2)', 'formula injected name is stored as text');
  assert.equal(leadRow.stage, 'New Inquiry');

  // Verify formula check on spreadsheet range
  const formulas = plain(app.env.run(`(function () { var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Leads'); return s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getFormulas(); })()`));
  assert.ok(formulas.every(r => r.every(f => f === '')), 'lead values never evaluate as formulas');

  // 2. Schedule site visit: stage advances to "Site Visit Scheduled"
  const tomorrow = plain(app.env.run(`Utilities.formatDate(new Date(Date.now() + 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd')`));
  const visit = app.call('property.scheduleVisit', {
    leadId: 'LEAD-0003',
    propertyId: 'PROP-01',
    scheduledDate: tomorrow,
    timeSlot: '02:00 PM',
    agentName: 'Agent Ray',
    notes: 'Buyer interested in higher floor'
  });
  assert.equal(visit.status, 'success');
  assert.equal(visit.visitId, 'VIS-0002');

  const updatedLead = app.rows('Leads').find(r => r.id === 'LEAD-0003');
  assert.equal(updatedLead.stage, 'Site Visit Scheduled', 'stage auto-advanced upon scheduling visit');

  // Refuses past date
  const pastVisit = app.call('property.scheduleVisit', {
    leadId: 'LEAD-0003',
    propertyId: 'PROP-01',
    scheduledDate: '2020-01-01',
    timeSlot: '02:00 PM'
  });
  assert.equal(pastVisit.status, 'error');
  assert.match(pastVisit.message, /in the past/);

  // 3. Token deposit: atomic lock, unit status to "Tokened", lead stage to "Token Received", commission math
  // Unit PROP-01 is Available at 1200000000 paise (₹1.20 Cr)
  const token = app.call('property.recordToken', {
    leadId: 'LEAD-0003',
    propertyId: 'PROP-01',
    tokenAmountPaise: 50000000, // ₹5 Lakhs
    paymentMode: 'Bank Transfer',
    commissionRate: 2.0 // 2%
  });
  assert.equal(token.status, 'success');
  assert.equal(token.tokenId, 'TOK-0002');
  assert.equal(token.commissionPaise, 24000000, '2% of 1200000000 is 24000000 paise');
  assert.equal(token.remainingPaise, 1150000000, '1200000000 - 50000000 is 1150000000 paise');

  const unitAfter = app.rows('Properties').find(r => r.id === 'PROP-01');
  assert.equal(unitAfter.status, 'Tokened', 'property unit is now locked/tokened');

  const leadAfterToken = app.rows('Leads').find(r => r.id === 'LEAD-0003');
  assert.equal(leadAfterToken.stage, 'Token Received');

  // Attempting to record token on already tokened unit must fail
  const doubleToken = app.call('property.recordToken', {
    leadId: 'LEAD-0001',
    propertyId: 'PROP-01',
    tokenAmountPaise: 50000000
  });
  assert.equal(doubleToken.status, 'error');
  assert.match(doubleToken.message, /no longer available/);
});

test('day 9 page: view pipeline, add lead, schedule visit, and record token; strangers refused', browserOpts, async () => {
  const app = propertyApp();
  const PAGE = 'sharable-app-templates/examples/day-09-property-lead-tracker/Index.html';
  const clickText = (p, text) => p.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); return true; })()`);
  const setVal = (p, sel, v) => p.eval(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('change')); return true; })()`);
  const browser = await launch();
  try {
    for (const [w, h, theme] of [[1366, 900, 'light'], [390, 844, 'dark']]) {
      const p = await openTemplatePage(browser, app.env, PAGE, { width: w, height: h, theme });
      await p.waitFor('document.querySelectorAll(".item-card").length >= 2', 8000);

      // Add a buyer lead
      assert.ok(await clickText(p, '+ Add Buyer Lead'));
      await p.waitFor('document.querySelector(".card-title").textContent.includes("Add a buyer lead")');
      await p.eval(`(() => {
        const fields = document.querySelectorAll('.field input');
        fields[0].value = 'Sunil Mehta ${w}';
        fields[1].value = '+919876543299';
        fields[2].value = 'sunil@example.com';
        fields[3].value = '8000000';
      })()`);
      assert.ok(await clickText(p, 'Save lead'));
      await p.waitFor('document.getElementById("notice").innerText.includes("saved")', 8000);

      // Switch to Inventory tab
      await p.eval(`document.querySelector('[data-tab="properties"]').click()`);
      await p.waitFor('document.querySelectorAll(".item-card").length >= 3', 8000);

      // Switch to Scheduler tab
      await p.eval(`document.querySelector('[data-tab="scheduler"]').click()`);
      await p.waitFor('document.getElementById("sv-lead") !== null');
      assert.ok(await clickText(p, 'Record Site Visit'));
      await p.waitFor('document.getElementById("notice").innerText.includes("recorded")', 8000);

      // Switch to Token Deposits tab
      await p.eval(`document.querySelector('[data-tab="tokens"]').click()`);
      await p.waitFor('document.getElementById("tk-amount") !== null');
      await setVal(p, '#tk-amount', '200000');
      assert.ok(await clickText(p, 'Record token'));
      await p.waitFor('document.getElementById("notice").innerText.includes("Token recorded")', 8000);

      assert.ok(await overflow(p) <= 0, `no sideways scroll at ${w}px`);
      await shot(p, `day9-pipeline-${w}-${theme}`);
      assert.deepEqual(p.errors, [], 'no page errors');
      await p.close();
    }

    // Stranger refused
    app.as('');
    const p = await openTemplatePage(browser, app.env, PAGE, { width: 1366, height: 900 });
    await p.waitFor('document.getElementById("notice").innerText.includes("sales team")', 8000);
    await p.close();
  } finally {
    await browser.close();
  }
});

