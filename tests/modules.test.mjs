// Tests for the feature modules in templates/modules/ and their wiring into
// Api.gs (routes), Jobs.gs (job types) and Triggers.gs (trigger specs).
// Runs on the in-memory fakes (tests/lib/gas-mocks.mjs). Run: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGs, BACKEND_FILES, MODULE_FILES, INTEGRATION_FILES } from './lib/load-gs.mjs';

const ALL = [...BACKEND_FILES, ...INTEGRATION_FILES, ...MODULE_FILES];
const ok = (res) => { assert.equal(res.ok, true, JSON.stringify(res.error)); return res.data; };
const plain = (v) => JSON.parse(JSON.stringify(v)); // values from the vm realm → this realm, for deepEqual

/** Full app with every module; `user` can be switched between calls. */
function app(options = {}) {
  const who = { email: options.user || 'owner@example.com' };
  const env = loadGs(options.files || ALL, Object.assign({ activeUser: () => who.email }, options));
  env.run('setupDatabase()');                       // owner@example.com becomes admin
  env.as = (email) => { who.email = email; return env; };
  env.addUser = (email, role) => env.run(`Db.create('Users', { email: ${JSON.stringify(email)}, role: ${JSON.stringify(role)} }); Auth.invalidate();`);
  env.api = (action, payload) => env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`);
  return env;
}

// ------------------------------------------------------------ wiring
test('module files load in any order, together with the core', () => {
  assert.doesNotThrow(() => loadGs([...ALL].reverse()));
  assert.doesNotThrow(() => loadGs([...MODULE_FILES, ...INTEGRATION_FILES, ...BACKEND_FILES]));
});

test('every module file is listed in kitModules_() and route keys are unique', () => {
  const { run } = loadGs(ALL);
  const names = run('kitModules_().map(m => m.name)');
  assert.equal(names.length, MODULE_FILES.length, 'each file in templates/modules defines one module listed in Config.gs kitModules_()');
  const keys = run(`[].concat(Object.keys(API_ROUTES), Object.keys(APP_ROUTES), ...kitModules_().map(m => Object.keys(m.routes || {})))`);
  const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepEqual(plain(dupes), [], 'duplicate route keys');
  for (const k of keys) assert.match(k, /^[a-z][a-zA-Z]*(\.[a-zA-Z]+)+$/, 'route key format area.action: ' + k);
  run(`kitModules_().forEach(m => Object.keys(m.routes || {}).forEach(k => {
    const r = m.routes[k];
    if (typeof r.handler !== 'function') throw new Error(k + ': no handler');
    Auth.atLeast('admin', r.role); // throws CONFIG for an unknown role
  }))`);
});

// Mockup actions that deliberately have no server route:
// - projects.list: app-shell's navigation demo data
// - skills.list: skills-panel's navigation demo data (production uses SkillPanel.gs)
// - vault.*: encrypted-vault mockup demo actions (production uses gas-encrypted-vault & Recipe 42)
// - outreach.*: cold-email-portal mockup demo actions (production uses gas-cold-email-engine & Recipe 41)
// - attendance.todayLog, attendance.scanPunch, attendance.getBadge, attendance.syncOffline: qr-attendance kiosk actions (production uses gas-qr-attendance & Recipe 43)
// - coaching.*: coaching-management mockup demo actions (production uses day-05 coaching hub & Recipe 44)
// - booking.*: appointment-booking mockup demo actions (production uses day-07 appointment booking & Recipe 46)
// - clinic.*: clinic-patient-manager mockup demo actions (production uses day-08 clinic patient manager & Recipe 47)
// - property.*: property-lead-tracker mockup demo actions (production uses day-09 property lead tracker & Recipe 48)
// - helpdesk.create/get/list/resolve: helpdesk-sla-portal mockup demo actions (production uses day-10 helpdesk portal & Recipe 49)
const MOCK_ONLY = [
  'projects.list',
  'skills.list',
  'vault.list',
  'vault.reveal',
  'vault.save',
  'vault.delete',
  'vault.audit',
  'outreach.list',
  'outreach.replies',
  'outreach.sendBatch',
  'outreach.suppress',
  'attendance.todayLog',
  'attendance.scanPunch',
  'attendance.getBadge',
  'attendance.syncOffline',
  'coaching.batches',
  'coaching.admissions',
  'coaching.calculateFees',
  'coaching.saveAttendance',
  'coaching.sendReminder',
  'booking.adminList',
  'booking.cancel',
  'booking.create',
  'booking.services',
  'booking.staff',
  'clinic.medicines',
  'clinic.patients',
  'clinic.saveVisitAndRx',
  'property.leads',
  'property.properties',
  'helpdesk.create',
  'helpdesk.get',
  'helpdesk.list',
  'helpdesk.resolve'
];
test("every table a module declares exists in SCHEMAS, so trimming Schemas.gs too far fails here, not in production", () => {
  const { run } = loadGs(ALL);
  const missing = plain(run(`kitModules_().reduce((out, m) => out.concat((m.tables || []).filter(t => !Object.prototype.hasOwnProperty.call(SCHEMAS, t)).map(t => m.name + ':' + t)), [])`));
  assert.deepEqual(missing, []);
  assert.ok(run(`kitModules_().every(m => Array.isArray(m.tables))`), 'each module lists its tables');
});

// A new mockup action without a server route fails this test: add the route
// (templates/modules or AppRoutes.gs) or, if it is demo-only, list it in MOCK_ONLY with a reason.
test('every mockup action has a server route (except documented mock-only ones)', () => {
  const actions = new Set();
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(d + '/' + f.name) : [d + '/' + f.name]);
  for (const f of walk('mockups').filter(f => f.endsWith('.html'))) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/gasRun\('([a-zA-Z]+\.[a-zA-Z.]+)'/g)) actions.add(m[1]);
  }
  const { run } = loadGs(ALL);
  // Day 6 is an isolated bound-sheet template with its own authenticated gateway.
  const day6 = loadGs(['sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/Code.gs']);
  const day6Actions = plain(day6.run('Object.keys(APP_ROUTES)'));
  const missing = [...actions].filter(a => !MOCK_ONLY.includes(a) && !day6Actions.includes(a) && !run(`!!getRoute_(${JSON.stringify(a)})`)).sort();
  assert.deepEqual(missing, [], 'mockup actions without a server route');
});

test('Triggers install only specs whose handler function exists', () => {
  const core = BACKEND_FILES.filter(f => !/\/(Jobs|Webhook)\.gs$/.test(f));
  const { run, state } = loadGs(core);
  run('setupDatabase(); installTriggers()');
  assert.deepEqual(plain(state.triggers.map(t => t.getHandlerFunction()).sort()), ['dailyMaintenance'], 'runJobs/processInbox skipped without Jobs.gs/Webhook.gs');
  const full = loadGs(ALL);
  full.run('setupDatabase(); installTriggers()');
  const handlers = full.state.triggers.map(t => t.getHandlerFunction());
  assert.ok(handlers.includes('runJobs') && handlers.includes('processInbox') && handlers.includes('dailyMaintenance'));
  full.run(`kitModules_().forEach(m => (m.triggers || []).forEach(s => { if (typeof globalThis[s.handler] !== 'function') throw new Error('module trigger without handler: ' + s.handler); }))`);
});

test('Jobs.types lists built-in and module job types with labels', () => {
  const { run } = loadGs(ALL);
  const types = plain(run('Jobs.types()'));
  assert.ok(types.some(t => t.type === 'auditMissingEmails' && t.label === 'Audit missing emails' && t.clientCanStart));
});

// ------------------------------------------------------------ Ops.gs
test('ops.quota: exact email quota, measured kit trigger time, URL Fetch not invented; admin only', () => {
  const env = app();
  env.state.mailQuota = 1287;
  env.state.scriptProps.set('ACCOUNT_TYPE', 'workspace');
  env.run(`runJobs(); usageAdd_('TRIGGER_MS', 90000)`);
  const q = ok(env.api('ops.quota'));
  assert.equal(q.emailsLeft, 1287);
  assert.equal(q.emailsTotal, 1500);
  assert.equal(q.account, 'Workspace');
  assert.equal(q.accountGuessed, false);
  assert.ok(q.triggerMinutes >= 1.5 && q.triggerMinutes < 2, 'measured: ' + q.triggerMinutes);
  assert.equal(q.triggerMinutesTotal, 360);
  assert.equal(q.urlFetch, null, 'no API for URL Fetch usage');
  env.state.scriptProps.delete('ACCOUNT_TYPE');
  assert.equal(ok(env.api('ops.quota')).accountGuessed, true);
  env.addUser('ed@example.com', 'editor');
  assert.equal(env.as('ed@example.com').api('ops.quota').error.code, 'FORBIDDEN');
});

test('ops.jobTypes lists startable job types with labels', () => {
  const env = app();
  const types = plain(ok(env.api('ops.jobTypes')));
  assert.ok(types.some(t => t.type === 'auditMissingEmails' && t.label === 'Audit missing emails'));
  const noJobs = app({ files: ALL.filter(f => !f.endsWith('/Jobs.gs')) });
  assert.deepEqual(plain(ok(noJobs.api('ops.jobTypes'))), []);
});

test('usage counters are pruned after a week', () => {
  const env = app();
  env.state.scriptProps.set('USAGE_TRIGGER_MS_20200101', '500');
  env.run(`usageAdd_('TRIGGER_MS', 1000); usagePrune_(7)`);
  assert.equal(env.state.scriptProps.has('USAGE_TRIGGER_MS_20200101'), false);
  assert.ok(env.run(`usageGet_('TRIGGER_MS')`) >= 1000);
});

// ------------------------------------------------------------ Payments.gs
function paymentsApp(files) {
  const env = app(files ? { files } : {});
  const day = (n) => env.run(`formatDate_(new Date(Date.now() + (${n}) * 86400000), 'yyyy-MM-dd')`);
  env.state.scriptProps.set('WABA_TOKEN', 't'); env.state.scriptProps.set('WABA_PHONE_ID', '123');
  env.state.scriptProps.set('RAZORPAY_KEY_ID', 'rzp_test_x'); env.state.scriptProps.set('RAZORPAY_KEY_SECRET', 's');
  env.run(`Db.createMany('Customers', [
    { name: 'Asha Opted', email: 'asha@example.com', phone: '9100000001', whatsappOptIn: true },
    { name: 'Ravi Email', email: 'ravi@example.com', phone: '9100000002', whatsappOptIn: false }])`);
  const ids = env.run(`Db.createMany('Payments', [
    { invoiceNo: 'INV-1', customerName: 'Asha Opted', customerEmail: 'asha@example.com', plan: 'Quarterly', amount: 6499, dueDate: '${day(-10)}', status: 'Paid', paidAt: '${day(0)}T09:00', method: 'UPI' },
    { invoiceNo: 'INV-2', customerName: 'Asha Opted', customerEmail: 'asha@example.com', plan: 'Quarterly', amount: 6499, dueDate: '${day(3)}' },
    { invoiceNo: 'INV-3', customerName: 'Ravi Email', customerEmail: 'ravi@example.com', plan: 'Monthly', amount: 4999, dueDate: '${day(-1)}' },
    { invoiceNo: 'INV-4', customerName: 'Ravi Email', customerEmail: 'ravi@example.com', plan: 'Monthly', amount: 4999, dueDate: '${day(-30)}', status: 'Overdue' },
    { invoiceNo: 'INV-5', customerName: 'Ravi Email', customerEmail: 'ravi@example.com', plan: 'Monthly', amount: 4999, dueDate: '${day(20)}' }
  ]).map(r => r.id)`);
  env.inv = (n) => ids[n - 1];
  env.addUser('ed@example.com', 'editor'); env.addUser('view@example.com', 'viewer');
  env.addUser('asha@example.com', 'customer'); env.addUser('ravi@example.com', 'customer');
  return env;
}

test('payments.summary: collected this month, due within 7 days, overdue (incl. Due past its date); viewer+', () => {
  const env = paymentsApp();
  const s = ok(env.as('view@example.com').api('payments.summary'));
  assert.deepEqual(plain(s), { collected: 6499, dueSoon: 6499, dueSoonCount: 1, overdue: 9998, overdueCount: 2 });
  assert.equal(env.as('asha@example.com').api('payments.summary').error.code, 'FORBIDDEN');
});

test('payments.record: validates, marks Paid with recordedBy, refuses twice; editor+', () => {
  const env = paymentsApp();
  const bad = env.as('ed@example.com').api('payments.record', { id: env.inv(2), amount: '6000', method: '', paidAt: '' });
  assert.equal(bad.error.code, 'VALIDATION');
  assert.deepEqual(Object.keys(bad.error.details).sort(), ['amount', 'method', 'paidAt']);
  const saved = ok(env.api('payments.record', { id: env.inv(2), amount: '6,499', method: 'Cash', paidAt: env.run(`formatDate_(new Date(), "yyyy-MM-dd'T'HH:mm")`), reference: '=HYPERLINK("x")' }));
  assert.equal(saved.status, 'Paid');
  assert.equal(saved.recordedBy, 'ed@example.com');
  assert.equal(env.api('payments.record', { id: env.inv(2), amount: 6499, method: 'Cash', paidAt: '2026-01-01' }).error.code, 'CONFLICT');
  assert.equal(env.as('view@example.com').api('payments.record', { id: env.inv(3) }).error.code, 'FORBIDDEN');
});

test('payments.remind: WhatsApp only with opt-in, else email; once per day; rolled back when no channel accepts', () => {
  const env = paymentsApp();
  env.state.fetchResponder = () => ({ status: 200, body: { messages: [{ id: 'wamid.1' }] } });
  env.as('ed@example.com');
  const wa = ok(env.api('payments.remind', { id: env.inv(2) }));
  assert.equal(wa.channel, 'WHATSAPP');
  assert.equal(JSON.parse(env.state.fetchCalls[0].params.payload).to, '919100000001');
  assert.equal(env.api('payments.remind', { id: env.inv(2) }).error.code, 'CONFLICT', 'second reminder the same day');
  const mail = ok(env.api('payments.remind', { id: env.inv(3) }));
  assert.equal(mail.channel, 'EMAIL', 'no WhatsApp opt-in → email');
  assert.equal(env.state.fetchCalls.length, 1, 'WhatsApp not called for the customer without opt-in');
  assert.match(env.state.mail[0].htmlBody, /INV-3/);
  env.state.mailQuota = 0;
  assert.equal(env.api('payments.remind', { id: env.inv(4) }).error.code, 'UPSTREAM');
  env.state.mailQuota = 100;
  assert.equal(ok(env.api('payments.remind', { id: env.inv(4) })).channel, 'EMAIL', 'marker rolled back after the failure, so a retry works');
  assert.equal(env.api('payments.remind', { id: env.inv(1) }).error.code, 'CONFLICT', 'paid invoice');
  const noMessaging = paymentsApp(ALL.filter(f => !f.endsWith('/Messaging.gs')));
  assert.equal(noMessaging.as('ed@example.com').api('payments.remind', { id: noMessaging.inv(2) }).error.code, 'CONFIG');
});

test('payments.link: own unpaid invoice only, link reused from cache, Razorpay optional', () => {
  const env = paymentsApp();
  env.state.fetchResponder = (url) => (/payment_links/.test(url) ? { status: 200, body: { id: 'plink_1', short_url: 'https://rzp.io/i/abc' } } : { status: 404, body: {} });
  env.as('asha@example.com');
  const res = ok(env.api('payments.link', { paymentId: env.inv(2) }));
  assert.equal(res.url, 'https://rzp.io/i/abc');
  assert.equal(res.amount, 6499);
  const sent = JSON.parse(env.state.fetchCalls[0].params.payload);
  assert.equal(sent.reference_id, env.inv(2), 'reference_id is the Payments row id (webhook matches on it)');
  assert.equal(sent.amount, 649900, 'paise');
  ok(env.api('payments.link', { paymentId: env.inv(2) }));
  assert.equal(env.state.fetchCalls.length, 1, 'second click reuses the cached link');
  assert.equal(env.api('payments.link', { paymentId: env.inv(3) }).error.code, 'CONFLICT', "another customer's invoice is invisible");
  assert.equal(env.api('payments.link', { paymentId: env.inv(1) }).error.code, 'CONFLICT', 'paid');
  const noRzp = paymentsApp(ALL.filter(f => !f.endsWith('/Razorpay.gs')));
  assert.equal(noRzp.as('asha@example.com').api('payments.link', { paymentId: noRzp.inv(2) }).error.code, 'CONFIG');
});

test('markOverduePayments trigger flips Due rows past their date to Overdue', () => {
  const env = paymentsApp();
  env.run('markOverduePayments()');
  const status = plain(env.run(`Db.all('Payments').map(r => r.invoiceNo + ':' + r.status)`));
  assert.deepEqual(status, ['INV-1:Paid', 'INV-2:Due', 'INV-3:Overdue', 'INV-4:Overdue', 'INV-5:Due']);
  env.run('installTriggers()');
  assert.ok(env.state.triggers.some(t => t.getHandlerFunction() === 'markOverduePayments'), 'module trigger installed');
});

test('sendOverdueReminders job: reminds every overdue invoice once, skips failures, safe to re-run', () => {
  const env = paymentsApp();
  env.state.fetchResponder = () => ({ status: 200, body: { messages: [{ id: 'wamid.1' }] } });
  env.run(`Db.create('Payments', { invoiceNo: 'INV-6', customerName: 'Nobody', amount: 100, dueDate: '2026-01-01' })`); // no channel → fails
  const job = ok(env.as('ed@example.com').api('jobs.start', { type: 'sendOverdueReminders' }));
  assert.equal(job.label, 'Overdue reminders');
  env.run('runJobs()');
  const done = ok(env.api('jobs.get', { id: job.id }));
  assert.equal(done.status, 'DONE', done.message);
  assert.equal(done.message, '2 reminders sent (0 WhatsApp, 2 email), 1 failed — see _Logs');
  assert.equal(env.state.mail.length, 2);
  const again = ok(env.api('jobs.start', { type: 'sendOverdueReminders' }));
  env.run('runJobs()');
  assert.equal(ok(env.api('jobs.get', { id: again.id })).message, '0 reminders sent (0 WhatsApp, 0 email), 1 failed — see _Logs', 'nothing sent twice');
  assert.equal(env.state.mail.length, 2);
});

// ------------------------------------------------------------ People.gs
test('users.list / users.save: admin only, validation, isNew rules, last active admin protected', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor');
  assert.equal(env.as('ed@example.com').api('users.list').error.code, 'FORBIDDEN');
  env.as('owner@example.com');
  assert.deepEqual(plain(ok(env.api('users.list')).map(u => u.email + ':' + u.role)), ['owner@example.com:admin', 'ed@example.com:editor']);
  const bad = env.api('users.save', { email: 'not-an-email', role: 'boss', isNew: true });
  assert.deepEqual(Object.keys(bad.error.details).sort(), ['email', 'role']);
  const added = ok(env.api('users.save', { email: 'New.Person@Example.com', name: 'New Person', role: 'viewer', active: true, isNew: true }));
  assert.equal(added.email, 'new.person@example.com');
  assert.equal(env.api('users.save', { email: 'new.person@example.com', role: 'viewer', isNew: true }).error.code, 'VALIDATION');
  assert.equal(env.api('users.save', { email: 'ghost@example.com', role: 'viewer', isNew: false }).error.code, 'NOT_FOUND');
  assert.equal(env.api('users.save', { email: 'owner@example.com', role: 'editor', active: true, isNew: false }).error.code, 'CONFLICT');
  ok(env.api('users.save', { email: 'ed@example.com', role: 'admin', active: true, isNew: false }));
  assert.equal(env.as('ed@example.com').api('users.list').ok, true, 'role change applies immediately (cache cleared)');
  ok(env.as('owner@example.com').api('users.save', { email: 'owner@example.com', role: 'editor', active: true, isNew: false }));
});

test('permissions.matrix mirrors SCHEMAS access rules', () => {
  const env = app();
  const m = plain(ok(env.api('permissions.matrix')));
  assert.deepEqual(m.roles, ['customer', 'viewer', 'editor', 'admin']);
  const pay = m.tables.find(t => t.table === 'Payments');
  assert.deepEqual(pay, { table: 'Payments', read: 'viewer', write: 'editor', delete: 'admin', own: { role: 'customer', ops: ['read'] } });
  assert.ok(!m.tables.some(t => t.table === 'Users' && t.read !== 'admin'));
});

test('attendance: server-time check-in once per day; today lists active staff only', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('cust@example.com', 'customer');
  env.run(`Db.setFields('Users', 'ed@example.com', { name: 'Ed Editor' }); Db.create('Users', { email: 'gone@example.com', role: 'viewer', active: false }); Auth.invalidate();`);
  const me = ok(env.as('ed@example.com').api('attendance.checkIn'));
  assert.equal(me.name, 'Ed Editor');
  assert.ok(Math.abs(new Date(me.inAt) - Date.now()) < 60000, 'server clock');
  assert.equal(env.api('attendance.checkIn').error.code, 'CONFLICT');
  const today = plain(ok(env.api('attendance.today')));
  assert.deepEqual(today.map(a => a.email).sort(), ['ed@example.com', 'owner@example.com'], 'no customers, no inactive users');
  assert.ok(today.find(a => a.email === 'ed@example.com').inAt);
  assert.equal(today.find(a => a.email === 'owner@example.com').inAt, null);
  assert.equal(env.as('cust@example.com').api('attendance.checkIn').error.code, 'FORBIDDEN');
});

// ------------------------------------------------------------ Settings.gs
test('settings: get never returns secret values; save validates an allowlist and feeds Messaging defaults', () => {
  const env = app();
  env.state.scriptProps.set('WABA_TOKEN', 'EAAG-super-secret-token');
  const got = plain(ok(env.api('settings.get')));
  assert.equal(got.timeZone, 'Asia/Kolkata');
  assert.deepEqual(got.secrets.WABA_TOKEN, { set: true, updatedAt: null });
  assert.equal(got.secrets.RAZORPAY_KEY_SECRET.set, false);
  assert.ok(!JSON.stringify(got).includes('super-secret'), 'secret value never leaves the server');
  const bad = env.api('settings.save', { values: { businessName: '', supportEmail: 'nope', openHour: '18:00', closeHour: '09:00', remindDaysBefore: 99, whatsappPhoneId: 'abc' } });
  assert.deepEqual(Object.keys(bad.error.details).sort(), ['businessName', 'closeHour', 'remindDaysBefore', 'supportEmail', 'whatsappPhoneId']);
  const saved = ok(env.api('settings.save', { values: { businessName: 'Kit Wellness', senderName: 'Kit Team', replyTo: 'hello@example.com', whatsappPhoneId: '100000000000000', evil: 'x', SPREADSHEET_ID: 'y' } }));
  assert.equal(saved.businessName, 'Kit Wellness');
  assert.equal(env.state.scriptProps.get('WABA_PHONE_ID'), '100000000000000', 'stored where WhatsApp.gs reads it');
  assert.equal(env.state.scriptProps.has('evil'), false);
  assert.notEqual(env.state.scriptProps.get('SPREADSHEET_ID'), 'y', 'only allowlisted keys are written (setup pinned its own id)');
  env.run(`Messaging.sendEmail('a@example.com', 'Hi', '<p>x</p>')`);
  assert.equal(env.state.mail[0].name, 'Kit Team');
  assert.equal(env.state.mail[0].replyTo, 'hello@example.com');
  env.addUser('ed@example.com', 'editor');
  assert.equal(env.as('ed@example.com').api('settings.get').error.code, 'FORBIDDEN');
});

test('settings: branding fields validate, saving re-brands at once, new payments take the company currency', () => {
  const env = app();
  const bad = env.api('settings.save', { values: { appName: '', brandColor: 'blue', themePreset: 'Invalid Theme!', logoUrl: 'http://example.com/logo.png', locale: 'english', currency: 'rupees' } });
  assert.deepEqual(Object.keys(bad.error.details).sort(), ['appName', 'brandColor', 'currency', 'locale', 'logoUrl', 'themePreset']);
  env.run('getBranding_()'); // warm the 10-minute cache
  ok(env.api('settings.save', { values: { appName: 'Acme Desk', businessName: 'Acme Ltd', brandColor: '#1d4ed8', themePreset: 'aurora-executive', locale: 'en-US', currency: 'USD', taxId: 'EIN 00-0000000', companyAddress: '1 Example Street' } }));
  const got = plain(ok(env.api('settings.get')));
  assert.equal(got.brand.appName, 'Acme Desk', 'save clears the branding cache');
  assert.deepEqual([got.brand.companyName, got.brand.color, got.brand.themePreset, got.brand.locale, got.brand.currency, got.brand.taxId], ['Acme Ltd', '#1d4ed8', 'aurora-executive', 'en-US', 'USD', 'EIN 00-0000000']);
  assert.equal(got.values.appName, 'Acme Desk');
  assert.equal(got.logoUploaded, false);
  assert.equal(env.run('defaultValue_(SCHEMAS.Payments.fields.currency)'), 'USD', 'Payments.currency default follows Settings → Branding');
  env.run(`Messaging.sendEmail('a@example.com', 'Hi', '<p>x</p>')`);
  assert.equal(env.state.mail[0].name, 'Acme Ltd', 'email sender name falls back to the company name');
});

test('settings.uploadLogo: PNG/JPEG/WebP by content, 48 KB, stored in chunks in _Assets, served as data URI, removable, admin only', () => {
  const env = app();
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(30000, 0xfb)]);
  const b64 = png.toString('base64'); // 40,012 characters → 3 chunks of ≤ 20,000
  assert.equal(env.api('settings.uploadLogo', { mimeType: 'image/svg+xml', base64: b64 }).error.code, 'VALIDATION', 'SVG can carry script');
  assert.equal(env.api('settings.uploadLogo', { mimeType: 'image/jpeg', base64: b64 }).error.code, 'VALIDATION', 'content must match the type');
  assert.equal(env.api('settings.uploadLogo', { mimeType: 'image/png', base64: Buffer.concat([png, Buffer.alloc(20000)]).toString('base64') }).error.code, 'VALIDATION', 'over 48 KB');
  const up = ok(env.api('settings.uploadLogo', { mimeType: 'image/png', base64: b64 }));
  assert.equal(up.bytes, png.length);
  assert.equal(up.brand.logo, 'data:image/png;base64,' + b64);
  const cells = plain(env.run(`(() => { const s = getSpreadsheet_().getSheetByName('_Assets'); return s.getRange(2, 1, s.getLastRow() - 1, 4).getValues(); })()`));
  assert.equal(cells.length, 3);
  assert.ok(cells.every(r => r[0] === 'logo' && String(r[3]).startsWith('b64:') && String(r[3]).length <= 20004), 'chunks are prefixed text, never formulas');
  assert.equal(ok(env.api('settings.uploadLogo', { mimeType: 'image/png', base64: b64 })).bytes, png.length, 'replacing keeps one copy');
  assert.equal(env.run(`getSpreadsheet_().getSheetByName('_Assets').getLastRow()`), 4);
  assert.equal(plain(ok(env.api('settings.get'))).logoUploaded, true);
  env.addUser('ed@example.com', 'editor');
  assert.equal(env.as('ed@example.com').api('settings.uploadLogo', { mimeType: 'image/png', base64: b64 }).error.code, 'FORBIDDEN');
  env.as('owner@example.com');
  const rm = ok(env.api('settings.removeLogo'));
  assert.equal(rm.brand.logo, '');
  assert.equal(env.run(`getSpreadsheet_().getSheetByName('_Assets').getLastRow()`), 1);
});

test('settings.setSecret: allowlisted names, write-only, timestamp kept, value not logged', () => {
  const env = app();
  assert.equal(env.api('settings.setSecret', { name: 'SPREADSHEET_ID', value: 'abcdefghij' }).error.code, 'FORBIDDEN');
  assert.equal(env.api('settings.setSecret', { name: 'WABA_TOKEN', value: 'short' }).error.code, 'VALIDATION');
  const meta = ok(env.api('settings.setSecret', { name: 'WABA_TOKEN', value: 'EAAG-new-token-123' }));
  assert.equal(meta.set, true);
  assert.equal(env.state.scriptProps.get('WABA_TOKEN'), 'EAAG-new-token-123');
  assert.ok(ok(env.api('settings.get')).secrets.WABA_TOKEN.updatedAt);
  assert.ok(!JSON.stringify(env.state.logs).includes('EAAG-new-token-123'), 'value never logged');
  assert.ok(!JSON.stringify(env.run(`getSpreadsheet_().getSheetByName('_Logs').getDataRange().getValues()`)).includes('EAAG-new-token-123'));
});

test('settings.testIntegration: reports missing keys, accepted and rejected credentials without echoing secrets', () => {
  const env = app();
  assert.deepEqual(plain(ok(env.api('settings.testIntegration', { name: 'whatsapp' }))), { ok: false, detail: 'WhatsApp access token is not set.' });
  env.state.scriptProps.set('WABA_TOKEN', 'EAAG-token-xyz'); env.state.scriptProps.set('WABA_PHONE_ID', '123456');
  env.state.fetchResponder = (url) => (/graph\.facebook\.com\/v25\.0\/123456$/.test(url) ? { status: 200, body: { display_phone_number: '+91 00000 00000' } } : { status: 404, body: '' });
  const wa = ok(env.api('settings.testIntegration', { name: 'whatsapp' }));
  assert.equal(wa.ok, true);
  assert.match(wa.detail, /\+91 00000 00000/);
  env.state.scriptProps.set('RAZORPAY_KEY_ID', 'rzp_test_abc'); env.state.scriptProps.set('RAZORPAY_KEY_SECRET', 'secret-value-1');
  env.state.fetchResponder = () => ({ status: 401, body: { error: { description: 'secret-value-1 is wrong' } } });
  const rz = ok(env.api('settings.testIntegration', { name: 'razorpay' }));
  assert.deepEqual(plain(rz), { ok: false, detail: 'Razorpay rejected the credentials (HTTP 401).' });
  assert.equal(env.api('settings.testIntegration', { name: 'stripe' }).error.code, 'VALIDATION');
});

// ------------------------------------------------------------ Notifications.gs
test('notifications: notify() respects prefs; list/markRead only touch the caller\'s rows; unsafe links dropped', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('cust@example.com', 'customer');
  const r1 = plain(env.run(`NotificationsModule.notify('Ed@Example.com', 'approval', { title: 'Approval needed', body: '<b>Ravi</b> asked', link: '#requests', kind: 'info' })`));
  assert.deepEqual(r1, { inapp: true, email: 'accepted' }, 'approval defaults: in-app + email');
  assert.equal(env.state.mail[0].htmlBody, '<p>&lt;b&gt;Ravi&lt;/b&gt; asked</p>', 'email body escaped');
  env.run(`NotificationsModule.notify('ed@example.com', 'payment', { title: 'Paid', link: 'javascript:alert(1)' })`);
  env.run(`NotificationsModule.notify('cust@example.com', 'booking', { title: 'Booked', link: 'https://example.com/x' })`);
  assert.throws(() => env.run(`NotificationsModule.notify('ed@example.com', 'nope', { title: 'x' })`), /Unknown notification event/);
  env.as('ed@example.com');
  const list = plain(ok(env.api('notifications.list', { show: 'unread' })));
  assert.deepEqual(list.map(n => n.title).sort(), ['Approval needed', 'Paid']);
  assert.equal(list.find(n => n.title === 'Paid').link, '', 'javascript: link removed');
  const custId = env.run(`Db.all('Notifications').find(n => n.recipient === 'cust@example.com').id`);
  assert.equal(ok(env.api('notifications.markRead', { ids: [list[0].id, custId] })).unread, 1, "another user's id is ignored");
  assert.ok(!env.run(`Db.all('Notifications').find(n => n.id === '${custId}').readAt`), "other user's row stays unread");
  assert.equal(ok(env.api('notifications.markRead', { all: true })).unread, 0);
  assert.equal(plain(ok(env.api('notifications.list', { show: 'all' }))).length, 2);
  assert.equal(env.api('notifications.markRead', {}).error.code, 'VALIDATION');
  assert.equal(env.as('cust@example.com').api('notifications.list', { show: 'all' }).data.length, 1);
});

test('notification prefs: defaults, cleaned on save, per user (not UserProperties), honoured by notify()', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('cust@example.com', 'customer');
  env.as('ed@example.com');
  assert.deepEqual(plain(ok(env.api('notifications.prefs.get'))).jobFailed, { inapp: true, email: true, whatsapp: false });
  const saved = plain(ok(env.api('notifications.prefs.save', { prefs: { approval: { inapp: false, email: 'yes', whatsapp: true }, hacked: { inapp: true } } })));
  assert.deepEqual(saved.approval, { inapp: false, email: false, whatsapp: true }, 'non-boolean values become false');
  assert.equal(saved.hacked, undefined);
  assert.deepEqual(plain(ok(env.api('notifications.prefs.get'))).approval, { inapp: false, email: false, whatsapp: true });
  assert.deepEqual(plain(ok(env.as('cust@example.com').api('notifications.prefs.get'))).approval, { inapp: true, email: true, whatsapp: false }, 'other users unaffected');
  const r = plain(env.run(`NotificationsModule.notify('ed@example.com', 'approval', { title: 'x' })`));
  assert.deepEqual(r, { inapp: false, email: 'skipped' });
  assert.equal(env.as('nobody@example.com').api('notifications.list').error.code, 'FORBIDDEN');
});

test('pruneNotifications deletes read notifications older than 90 days only', () => {
  const env = app();
  env.run(`Db.createMany('Notifications', [
    { recipient: 'a@example.com', title: 'old read' }, { recipient: 'a@example.com', title: 'old unread' }, { recipient: 'a@example.com', title: 'new read' }])`);
  env.run(`(() => { const old = new Date(Date.now() - 100 * 86400000);
    Db.updateWhere('Notifications', r => { if (r.title.indexOf('old') === 0) r.at = old; if (r.title.indexOf('read') !== -1 && r.title.indexOf('unread') === -1) r.readAt = new Date(); }); })()`);
  env.run('pruneNotifications()');
  assert.deepEqual(plain(env.run(`Db.all('Notifications').map(n => n.title).sort()`)), ['new read', 'old unread']);
});

// ------------------------------------------------------------ Portal.gs
function portalApp() {
  const env = app();
  env.addUser('cust@example.com', 'customer'); env.addUser('other@example.com', 'customer'); env.addUser('ed@example.com', 'editor');
  const at = (hours) => env.run(`formatDate_(new Date(Date.now() + (${hours}) * 3600000), "yyyy-MM-dd'T'HH:mm")`);
  env.run(`Db.create('Customers', { name: 'Ravi Menon', email: 'cust@example.com', phone: '9100000001', city: 'Kochi', plan: 'Quarterly program', whatsappOptIn: true })`);
  const ids = env.run(`Db.createMany('Appointments', [
    { customerName: 'Ravi', customerEmail: 'cust@example.com', service: 'Follow-up', coach: 'Asha', start: '${at(72)}', end: '${at(73)}', status: 'Confirmed' },
    { customerName: 'Ravi', customerEmail: 'cust@example.com', service: 'Assessment', coach: 'Asha', start: '${at(5)}', end: '${at(6)}', status: 'Booked' },
    { customerName: 'Ravi', customerEmail: 'cust@example.com', service: 'Follow-up', coach: 'Meera', start: '${at(-300)}', end: '${at(-299)}', status: 'Completed' },
    { customerName: 'Other', customerEmail: 'other@example.com', service: 'Follow-up', start: '${at(100)}', end: '${at(101)}', status: 'Confirmed' }
  ]).map(r => r.id)`);
  env.run(`(() => { const ev = CalendarApp.getDefaultCalendar().createEvent('Follow-up — Ravi', new Date(Date.now() + 72 * 3600000), new Date(Date.now() + 73 * 3600000));
    Db.setFields('Appointments', '${ids[0]}', { calendarEventId: ev.getId() }); })()`);
  env.run(`Db.createMany('Payments', [
    { customerName: 'Ravi', customerEmail: 'cust@example.com', plan: 'Quarterly program', amount: 6499, dueDate: '2026-12-01', status: 'Due' },
    { customerName: 'Ravi', customerEmail: 'cust@example.com', plan: 'Quarterly program', amount: 6499, dueDate: '2026-09-01', status: 'Overdue' },
    { customerName: 'Ravi', customerEmail: 'cust@example.com', plan: 'Quarterly program', amount: 6499, dueDate: '2026-08-01', status: 'Paid' },
    { customerName: 'Other', customerEmail: 'other@example.com', amount: 1, dueDate: '2026-12-01', status: 'Due' }])`);
  env.appt = (n) => ids[n - 1];
  return env;
}

test('portal.overview/sessions/payments return only the caller\'s data', () => {
  const env = portalApp().as('cust@example.com');
  const o = plain(ok(env.api('portal.overview')));
  assert.equal(o.profile.name, 'Ravi Menon');
  assert.deepEqual(o.profile.reminders, { whatsapp: true, email: true });
  assert.equal(o.nextSession.service, 'Assessment', 'soonest upcoming session');
  assert.deepEqual(o.progress, { done: 1, total: 3 });
  assert.deepEqual(o.dues.map(d => d.status).sort(), ['Due', 'Overdue']);
  const sessions = plain(ok(env.api('portal.sessions')));
  assert.equal(sessions.length, 3);
  assert.ok(sessions.every(s => s.calendarEventId === undefined), 'hidden field never sent');
  assert.equal(plain(ok(env.api('portal.payments'))).length, 3);
  const other = plain(ok(env.as('other@example.com').api('portal.overview')));
  assert.equal(other.profile.registered, false, 'no Customers row → minimal profile');
  assert.equal(other.dues.length, 1);
  assert.equal(env.as('nobody@example.com').api('portal.overview').error.code, 'FORBIDDEN');
});

test('portal.saveProfile: own contact details and consent only, phone validated', () => {
  const env = portalApp().as('cust@example.com');
  assert.equal(env.api('portal.saveProfile', { phone: '12', city: 'Kochi' }).error.details.phone, 'Enter a valid phone number.');
  const p = plain(ok(env.api('portal.saveProfile', { phone: '098765 43210', city: 'Thrissur', email: 'on', name: 'Hacker', plan: 'Free' })));
  assert.equal(p.phone, '919876543210');
  assert.equal(p.city, 'Thrissur');
  assert.deepEqual(p.reminders, { whatsapp: false, email: true }, 'unchecked box withdraws WhatsApp consent');
  assert.equal(p.name, 'Ravi Menon', 'name is staff-managed');
  assert.equal(p.plan, 'Quarterly program');
  assert.equal(env.as('other@example.com').api('portal.saveProfile', { phone: '9100000009' }).error.code, 'NOT_FOUND');
});

test('appointments.cancel: own sessions only, 24-hour rule for customers, calendar event removed; staff any time', () => {
  const env = portalApp();
  env.as('cust@example.com');
  assert.equal(env.api('appointments.cancel', { id: env.appt(2) }).error.code, 'VALIDATION', 'starts in 5 h');
  assert.equal(env.api('appointments.cancel', { id: env.appt(4) }).error.code, 'NOT_FOUND', "another customer's session is invisible");
  assert.equal(env.api('appointments.cancel', { id: env.appt(3) }).error.code, 'CONFLICT', 'completed');
  assert.equal(env.state.calendarEvents.length, 1);
  assert.equal(ok(env.api('appointments.cancel', { id: env.appt(1) })).status, 'Cancelled');
  assert.equal(env.state.calendarEvents.length, 0, 'calendar event deleted');
  assert.equal(env.api('appointments.cancel', { id: env.appt(1) }).error.code, 'CONFLICT');
  assert.equal(ok(env.as('ed@example.com').api('appointments.cancel', { id: env.appt(2) })).status, 'Cancelled', 'staff are not bound by the 24-hour rule');
});

// ------------------------------------------------------------ Inventory.gs
test('inventory.adjust: server computes stock under the lock, refuses negatives, keeps the formula, logs a movement', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('view@example.com', 'viewer');
  const id = env.run(`Db.create('Products', { sku: 'BLK-CORK', name: 'Cork block', price: 699, stock: 12, reorderLevel: 10 }).id`);
  env.as('ed@example.com');
  const bad = env.api('inventory.adjust', { productId: id, type: 'out', quantity: '0', reason: '' });
  assert.deepEqual(Object.keys(bad.error.details).sort(), ['quantity', 'reason']);
  assert.equal(env.api('inventory.adjust', { productId: id, type: 'out', quantity: 13, reason: 'Sold' }).error.details.quantity, 'Only 12 in stock.');
  const res = ok(env.api('inventory.adjust', { productId: id, type: 'out', quantity: '3', reason: 'Workshop kits', stock: 999 }));
  assert.equal(res.product.stock, 9);
  assert.deepEqual([res.movement.before, res.movement.after, res.movement.by], [12, 9, 'ed@example.com']);
  ok(env.api('inventory.adjust', { productId: id, type: 'in', quantity: 20, reason: 'Delivery #4411' }));
  assert.equal(ok(env.api('inventory.adjust', { productId: id, type: 'set', quantity: 0, reason: 'Stock count' })).product.stock, 0);
  const sheet = env.run(`getSpreadsheet_().getSheetByName('Products')`);
  const col = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('stockValue') + 1;
  assert.equal(sheet.getRange(2, col).getFormulas()[0][0], '=E2*F2', 'formula column untouched');
  const moves = plain(ok(env.as('view@example.com').api('inventory.movements', { productId: id })));
  assert.deepEqual(moves.map(m => m.type), ['set', 'in', 'out'], 'newest first');
  assert.equal(env.api('inventory.adjust', { productId: id, type: 'in', quantity: 1, reason: 'x' }).error.code, 'FORBIDDEN');
  assert.equal(env.api('inventory.movements', { productId: 'nope' }).error.code, 'NOT_FOUND');
  assert.equal(env.as('ed@example.com').api('inventory.adjust', { productId: 'nope', type: 'in', quantity: 1, reason: 'x' }).error.code, 'NOT_FOUND');
});

test('inventory: crossing the reorder level notifies editors and admins once', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('view@example.com', 'viewer');
  const id = env.run(`Db.create('Products', { sku: 'MAT-PRO', name: 'Yoga mat', price: 2499, stock: 12, reorderLevel: 10 }).id`);
  env.as('ed@example.com');
  ok(env.api('inventory.adjust', { productId: id, type: 'out', quantity: 1, reason: 'Sold' }));
  assert.equal(env.run(`Db.all('Notifications').length`), 0, 'still above the reorder level');
  ok(env.api('inventory.adjust', { productId: id, type: 'out', quantity: 2, reason: 'Sold' }));
  ok(env.api('inventory.adjust', { productId: id, type: 'out', quantity: 1, reason: 'Sold' }));
  const sent = plain(env.run(`Db.all('Notifications').map(n => n.recipient + ':' + n.event)`)).sort();
  assert.deepEqual(sent, ['ed@example.com:lowStock', 'owner@example.com:lowStock'], 'once, staff only');
  assert.match(env.run(`Db.all('Notifications')[0].body`), /Yoga mat is down to 9/);
});

// ------------------------------------------------------------ Analytics.gs
function analyticsApp() {
  const env = app();
  env.addUser('view@example.com', 'viewer'); env.addUser('ed@example.com', 'editor');
  const day = (n, time) => env.run(`formatDate_(new Date(Date.now() + (${n}) * 86400000), 'yyyy-MM-dd')`) + (time ? 'T' + time : '');
  env.day = day;
  env.run(`Db.createMany('Customers', [
    { name: 'Asha', email: 'asha@example.com', city: 'Kochi', plan: 'Quarterly', source: 'Referral' },
    { name: 'Ravi', email: 'ravi@example.com', city: 'Pune', plan: 'Monthly', source: 'Website' }])`);
  env.run(`Db.createMany('Payments', [
    { customerName: 'Asha', customerEmail: 'asha@example.com', plan: 'Quarterly', installmentNo: 1, amount: 6000, dueDate: '${day(-150)}', status: 'Paid', paidAt: '${day(-150, '10:00')}', method: 'UPI' },
    { customerName: 'Asha', customerEmail: 'asha@example.com', plan: 'Quarterly', installmentNo: 2, amount: 6000, dueDate: '${day(-20)}', status: 'Paid', paidAt: '${day(-20, '10:00')}', method: 'UPI' },
    { customerName: 'Ravi', customerEmail: 'ravi@example.com', plan: 'Monthly', installmentNo: 1, amount: 5000, dueDate: '${day(-10)}', status: 'Paid', paidAt: '${day(-10, '10:00')}', method: 'Card' },
    { customerName: 'Ravi', customerEmail: 'ravi@example.com', plan: 'Monthly', installmentNo: 2, amount: 5000, dueDate: '${day(5)}', status: 'Due' }])`);
  env.run(`Db.create('Deals', { title: 'Corporate', stage: 'Won', value: 90000, expectedClose: '${day(-3)}', owner: 'ed@example.com' })`);
  env.run(`Db.create('Appointments', { customerName: 'Ravi', customerEmail: 'ravi@example.com', service: 'Assessment', start: '${day(-12, '10:00')}', end: '${day(-12, '11:00')}', status: 'Completed' })`);
  return env.as('view@example.com');
}

test('reports.run: allowlisted datasets, groupings (incl. joined city/channel), metrics and status filter', () => {
  const env = analyticsApp();
  const byStatus = plain(ok(env.api('reports.run', { dataset: 'Payments', groupBy: 'status', metric: 'sum', statuses: [] })));
  assert.deepEqual(byStatus.rows.map(r => [r.key, r.value, r.count]), [['Paid', 17000, 3], ['Due', 5000, 1]]);
  assert.equal(byStatus.total, 4);
  const byCity = plain(ok(env.api('reports.run', { dataset: 'Payments', groupBy: 'city', metric: 'count', statuses: ['Paid'] })));
  assert.deepEqual(byCity.rows.map(r => r.key + ':' + r.value), ['Kochi:2', 'Pune:1']);
  const byChannel = plain(ok(env.api('reports.run', { dataset: 'Payments', groupBy: 'channel', metric: 'avg', from: env.day(-30), to: env.day(10) })));
  assert.deepEqual(byChannel.rows.map(r => r.key + ':' + r.value), ['Website:5000', 'Referral:6000']);
  const months = plain(ok(env.api('reports.run', { dataset: 'Payments', groupBy: 'month', metric: 'sum' }))).rows.map(r => r.key);
  assert.deepEqual(months, [...months].sort(), 'months ascending');
  assert.deepEqual(plain(ok(env.api('reports.run', { dataset: 'Deals', groupBy: 'stage', metric: 'sum' }))).rows, [{ key: 'Won', value: 90000, count: 1 }]);
  assert.equal(env.api('reports.run', { dataset: 'Deals', groupBy: 'city', metric: 'sum' }).error.details.groupBy, 'Deals cannot be grouped by "city".');
  assert.equal(env.api('reports.run', { dataset: 'Orders', groupBy: 'month', metric: 'sum' }).error.code, 'VALIDATION');
  assert.equal(env.api('reports.run', { dataset: 'Payments', groupBy: 'month', metric: 'median' }).error.code, 'VALIDATION');
  assert.equal(env.api('reports.run', { dataset: 'Payments', groupBy: 'month', metric: 'sum', from: '2026-10-10', to: '2026-10-01' }).error.details.from, 'Must be before To.');
  assert.equal(env.as('nobody@example.com').api('reports.run', { dataset: 'Payments', groupBy: 'month', metric: 'sum' }).error.code, 'FORBIDDEN');
});

test('analytics.summary: revenue, prior period, new vs renewal, funnel, segments; plan/channel filters; empty', () => {
  const env = analyticsApp();
  const s = plain(ok(env.api('analytics.summary', { days: 90, plan: '', channel: '' })));
  const kpi = Object.fromEntries(s.kpis.map(k => [k.label, k]));
  assert.equal(kpi.Revenue.value, 11000);
  assert.equal(kpi.Revenue.prev, 6000, 'the payment 150 days ago is in the previous 90 days');
  assert.equal(kpi.Orders.value, 2);
  assert.equal(kpi['Average order'].value, 5500);
  assert.equal(kpi['New customers'].value, 1, 'Asha first paid 150 days ago; only Ravi is new');
  assert.ok(kpi.Revenue.spark.length >= 4 && kpi.Revenue.spark.length <= 12);
  assert.equal(s.weekly.reduce((t, w) => t + w.newRev + w.renewalRev, 0), 11000);
  assert.equal(s.weekly.reduce((t, w) => t + w.renewalRev, 0), 6000, 'installment 2 counts as renewal');
  assert.deepEqual(s.methods, [{ label: 'UPI', value: 6000 }, { label: 'Card', value: 5000 }]);
  assert.deepEqual(s.funnel.map(f => f.value), [2, 1, 2, 1], 'leads, trial, paid, renewed');
  assert.deepEqual(s.segments.map(g => g.name), ['Quarterly', 'Monthly']);
  assert.deepEqual(s.segments[0].points, [{ x: 5, y: 12000, label: 'Asha' }]);
  assert.equal(plain(ok(env.api('analytics.summary', { days: 90, plan: 'Monthly' }))).kpis[0].value, 5000);
  assert.equal(plain(ok(env.api('analytics.summary', { days: 90, channel: 'Website' }))).kpis[0].value, 5000, 'channel = Customers.source');
  assert.deepEqual(plain(ok(env.api('analytics.summary', { days: 7 }))), { empty: true });
});

test('analytics.drill lists paid invoices in the chosen week', () => {
  const env = analyticsApp();
  const rows = plain(ok(env.api('analytics.drill', { weekStart: env.day(-13), plan: '', channel: '' })));
  assert.deepEqual(rows.map(r => [r.customer, r.type, r.amount]), [['Ravi', 'New', 5000]]);
  assert.equal(env.api('analytics.drill', { weekStart: 'last week' }).error.code, 'VALIDATION');
});

test('reports.schedule + runScheduledReports: validated, emailed when due with escaped HTML, owner rights re-checked', () => {
  const env = analyticsApp();
  const config = { dataset: 'Payments', groupBy: 'plan', metric: 'sum', statuses: ['Paid'] };
  assert.equal(env.as('view@example.com').api('reports.schedule', { config, frequency: 'weekly', recipients: 'a@example.com' }).error.code, 'FORBIDDEN');
  env.as('ed@example.com');
  assert.equal(env.api('reports.schedule', { config, frequency: 'weekly', recipients: 'a@example.com, nope' }).error.details.recipients, 'Invalid: nope');
  assert.equal(env.api('reports.schedule', { config: { dataset: 'Orders' }, frequency: 'weekly', recipients: 'a@example.com' }).error.code, 'VALIDATION');
  const res = ok(env.api('reports.schedule', { config, frequency: 'daily', recipients: 'a@example.com b@example.com' }));
  assert.ok(new Date(res.nextRunAt) > new Date());
  assert.match(res.next, /8:00–9:00$/);
  env.run('runScheduledReports()');
  assert.equal(env.state.mail.length, 0, 'not due yet');
  env.run(`Db.create('Payments', { customerName: 'X', customerEmail: 'x@example.com', plan: '<b>Evil</b>', amount: 1, dueDate: '2026-01-01', status: 'Paid', paidAt: '2026-01-01T10:00' })`);
  env.run(`Db.setFields('ReportSchedules', '${res.id}', { nextRunAt: new Date(Date.now() - 60000) })`);
  env.run('runScheduledReports()');
  assert.equal(env.state.mail.length, 1);
  assert.match(env.state.mail[0].htmlBody, /&lt;b&gt;Evil&lt;\/b&gt;/);
  assert.ok(!/<b>Evil/.test(env.state.mail[0].htmlBody), 'values escaped');
  assert.ok(new Date(env.run(`Db.get('ReportSchedules', '${res.id}').nextRunAt`)) > new Date(), 'rescheduled');
  env.run(`Db.setFields('Users', 'ed@example.com', { active: false }); Auth.invalidate(); Db.setFields('ReportSchedules', '${res.id}', { nextRunAt: new Date(Date.now() - 60000) })`);
  env.run('runScheduledReports()');
  assert.equal(env.state.mail.length, 1, 'owner lost access → not sent');
  assert.match(env.run(`Db.get('ReportSchedules', '${res.id}').lastError`), /no longer has access/);
});

// ------------------------------------------------------------ Campaigns.gs
function campaignsApp() {
  const env = app();
  env.addUser('ed@example.com', 'editor'); env.addUser('view@example.com', 'viewer');
  env.state.scriptProps.set('WABA_TOKEN', 't'); env.state.scriptProps.set('WABA_PHONE_ID', '123');
  env.run(`Db.createMany('Customers', [
    { name: 'Asha Rao', email: 'asha@example.com', phone: '9100000001', city: 'Kochi', status: 'Active', plan: 'Quarterly', tags: 'vip, renewal-due', whatsappOptIn: true },
    { name: 'Ravi Menon', email: 'ravi@example.com', phone: '9100000002', city: 'Pune', status: 'Active', plan: 'Monthly', whatsappOptIn: true },
    { name: 'Meera Iyer', email: 'meera@example.com', phone: '9100000003', city: 'Kochi', status: 'Active', plan: 'Monthly', whatsappOptIn: true },
    { name: 'No Consent', email: 'nc@example.com', phone: '9100000004', city: 'Kochi', status: 'Active' },
    { name: 'No Phone', email: 'np@example.com', city: 'Kochi', status: 'Active', whatsappOptIn: true },
    { name: 'Lead Person', email: 'lead@example.com', phone: '9100000005', city: 'Delhi', status: 'Lead', whatsappOptIn: true }])`);
  const day = (n) => env.run(`formatDate_(new Date(Date.now() + (${n}) * 86400000), 'yyyy-MM-dd')`);
  env.run(`Db.createMany('Payments', [
    { customerName: 'Asha Rao', customerEmail: 'asha@example.com', plan: 'Quarterly', amount: 6000, dueDate: '${day(12)}', status: 'Due' },
    { customerName: 'Ravi Menon', customerEmail: 'ravi@example.com', plan: 'Monthly', amount: 5000, dueDate: '${day(-5)}', status: 'Paid', paidAt: '${day(-5)}T10:00' }])`);
  let n = 0;
  env.state.fetchResponder = (url, params) => {
    const to = JSON.parse(params.payload || '{}').to;
    if (to === '919100000003') return { status: 400, body: { error: { message: 'Recipient not on WhatsApp' } } };
    return { status: 200, body: { messages: [{ id: 'wamid.' + (++n) }] } };
  };
  return env.as('ed@example.com');
}
const campaignPayload = (extra) => Object.assign({
  filters: { status: 'Active', city: '', tag: '', notPaidDays: '' }, template: 'renewal_reminder',
  variables: [{ type: 'field', value: 'name' }, { type: 'field', value: 'plan' }, { type: 'field', value: 'renewalDate' }],
  email: { subject: 'Renewal, {{name}}', body: 'Hi {{name}},\nYour {{plan}} renews soon.' }, when: 'now', at: '', rate: '60'
}, extra || {});

test('campaigns: templates, cities, audience (consent + phone required, filters), quota; editor only', () => {
  const env = campaignsApp();
  assert.deepEqual(plain(ok(env.api('campaigns.templates'))).map(t => t.name), ['renewal_reminder', 'payment_due']);
  assert.deepEqual(plain(ok(env.api('campaigns.cities'))), ['Delhi', 'Kochi', 'Pune']);
  const all = plain(ok(env.api('campaigns.audienceCount', { filters: { status: 'Active' } })));
  assert.deepEqual([all.count, all.excludedOptOut], [3, 2], 'no consent and no phone are excluded');
  assert.equal(plain(ok(env.api('campaigns.audienceCount', { filters: { city: 'Kochi', tag: 'VIP' } }))).count, 1);
  assert.equal(plain(ok(env.api('campaigns.audienceCount', { filters: { status: 'Active', notPaidDays: 30 } }))).count, 2, 'Ravi paid 5 days ago');
  assert.equal(env.api('campaigns.audienceCount', { filters: { notPaidDays: -1 } }).error.code, 'VALIDATION');
  assert.deepEqual(plain(ok(env.api('campaigns.quota'))), { emailsLeft: 100, whatsappTierPerDay: 1000, sentToday: 0 });
  assert.equal(env.as('view@example.com').api('campaigns.templates').error.code, 'FORBIDDEN');
});

test('campaigns.launch: validates template, variables, audience, daily limit and schedule', () => {
  const env = campaignsApp();
  assert.equal(env.api('campaigns.launch', campaignPayload({ template: 'nope' })).error.details.template, 'Required.');
  assert.match(env.api('campaigns.launch', campaignPayload({ variables: [{ type: 'field', value: 'name' }, { type: 'text', value: '' }] })).error.message, /missing \{\{2\}\}, \{\{3\}\}/);
  assert.match(env.api('campaigns.launch', campaignPayload({ variables: [{ type: 'field', value: 'password' }, { type: 'field', value: 'plan' }, { type: 'field', value: 'city' }] })).error.message, /missing \{\{1\}\}/, 'only allowlisted fields');
  assert.equal(env.api('campaigns.launch', campaignPayload({ filters: { city: 'Nowhere' } })).error.message, 'The audience is empty.');
  env.state.scriptProps.set('WHATSAPP_DAILY_LIMIT', '2');
  assert.equal(env.api('campaigns.launch', campaignPayload()).error.code, 'RATE_LIMIT');
  env.state.scriptProps.delete('WHATSAPP_DAILY_LIMIT');
  assert.equal(env.api('campaigns.launch', campaignPayload({ when: 'later', at: '2020-01-01T10:00' })).error.details.at, 'Must be in the future.');
});

test('sendCampaign: one message per recipient, email fallback, stats from webhook statuses, re-run sends nothing', () => {
  const env = campaignsApp();
  const res = ok(env.api('campaigns.launch', campaignPayload()));
  assert.equal(res.total, 3);
  env.run('runJobs()');
  const wa = env.state.fetchCalls.map(c => JSON.parse(c.params.payload));
  assert.equal(wa.length, 3, 'three WhatsApp attempts');
  const asha = wa.find(b => b.to === '919100000001');
  assert.deepEqual(asha.template.components[0].parameters.map(p => p.text).slice(0, 2), ['Asha', 'Quarterly']);
  assert.ok(asha.template.components[0].parameters[2].text, 'renewalDate from the next unpaid invoice');
  assert.equal(env.state.mail.length, 1, 'Meera: WhatsApp failed → email fallback');
  assert.match(env.state.mail[0].htmlBody, /Hi Meera,<br>Your Monthly renews soon\./);
  let s = plain(ok(env.api('campaigns.stats', { campaignId: res.campaignId })));
  assert.deepEqual([s.status, s.total, s.queued, s.accepted, s.emailFallbacks, s.failed, s.delivered, s.read], ['DONE', 3, 0, 2, 1, 0, 0, 0]);
  env.run(`WhatsApp.applyStatuses_({ entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.1', status: 'read', timestamp: '1760000000' }, { id: 'wamid.2', status: 'delivered', timestamp: '1760000000' }] } }] }] })`);
  s = plain(ok(env.api('campaigns.stats', { campaignId: res.campaignId })));
  assert.deepEqual([s.delivered, s.read], [2, 1], 'delivered includes read');
  ok(env.api('jobs.start', { type: 'auditMissingEmails' })); // unrelated job, just to run the runner again
  env.run(`Jobs.enqueue('sendCampaign', { campaignId: '${res.campaignId}' }, null)`);
  env.run('runJobs()');
  assert.equal(env.state.fetchCalls.length, 3, 'nobody messaged twice for the same campaign');
  assert.equal(ok(env.api('campaigns.quota')).sentToday, 2);
  assert.equal(env.api('jobs.start', { type: 'sendCampaign', params: { campaignId: res.campaignId } }).error.code, 'FORBIDDEN', 'only via campaigns.launch');
});

test('scheduled campaign waits for its time without kick triggers, then sends', () => {
  const env = campaignsApp();
  const at = env.run(`formatDate_(new Date(Date.now() + 2 * 86400000), "yyyy-MM-dd'T'HH:mm")`);
  const res = ok(env.api('campaigns.launch', campaignPayload({ when: 'later', at: at })));
  assert.equal(res.scheduledFor, at);
  assert.equal(ok(env.api('campaigns.stats', { campaignId: res.campaignId })).status, 'SCHEDULED');
  env.run('runJobs()');
  assert.equal(env.state.fetchCalls.length, 0, 'not before its time');
  assert.equal(env.state.triggers.length, 0, 'no one-off kick triggers while only a scheduled job waits');
  env.run(`(() => { const f = Jobs.find_('${res.jobId}'); Jobs.setFields_(f.row, { leaseUntil: Date.now() - 1000 }); })()`);
  env.run(`Db.setFields('Campaigns', '${res.campaignId}', { scheduledFor: new Date(Date.now() - 1000) })`);
  env.run('runJobs()');
  assert.equal(env.state.fetchCalls.length, 3);
});

// ------------------------------------------------------------ Forms.gs
test('forms.saveDefinition: validated, cleaned, versioned; schemaFor() validates submissions; admin only', () => {
  const env = app();
  env.addUser('ed@example.com', 'editor');
  const fields = [
    { id: 1, type: 'section', label: 'About you' },
    { id: 2, type: 'string', label: 'Full name', name: 'fullName', required: true, onclick: 'alert(1)' },
    { id: 3, type: 'email', label: 'Email', name: 'email', required: true },
    { id: 4, type: 'enum', label: 'Source', name: 'source', options: ['Instagram', ' Friend ', ''] },
    { id: 5, type: 'boolean', label: 'WhatsApp OK', name: 'whatsappOptIn' }
  ];
  assert.equal(env.api('forms.saveDefinition', { title: '', fields }).error.details.title, 'Required.');
  assert.equal(env.api('forms.saveDefinition', { title: 'Intake', fields: [fields[0]] }).error.message, 'Add at least one field.');
  assert.match(env.api('forms.saveDefinition', { title: 'Intake', fields: [{ type: 'script', label: 'x', name: 'x' }] }).error.message, /unsupported type/);
  assert.match(env.api('forms.saveDefinition', { title: 'Intake', fields: [fields[1], Object.assign({}, fields[2], { name: 'fullName' })] }).error.message, /used twice/);
  assert.match(env.api('forms.saveDefinition', { title: 'Intake', fields: [Object.assign({}, fields[1], { name: 'Full Name!' })] }).error.message, /field name must start/);
  const v1 = ok(env.api('forms.saveDefinition', { title: 'Intake', fields }));
  assert.equal(v1.version, 1);
  const v2 = ok(env.api('forms.saveDefinition', { id: v1.id, title: 'Intake v2', fields }));
  assert.deepEqual([v2.id, v2.version], [v1.id, 2], 'same form, new version');
  assert.equal(env.api('forms.saveDefinition', { id: 'nope', title: 'x', fields }).error.code, 'NOT_FOUND');
  const stored = JSON.parse(env.run(`Db.get('FormDefinitions', '${v1.id}').fields`));
  assert.equal(stored[1].onclick, undefined, 'unknown properties dropped');
  assert.deepEqual(stored[3].options, ['Instagram', 'Friend']);
  const good = plain(env.run(`(() => { const s = FormsModule.schemaFor(Db.get('FormDefinitions', '${v1.id}')); return Validate.record(s, { fullName: 'Asha', email: 'asha@example.com', source: 'Friend', whatsappOptIn: 'on' }); })()`));
  assert.deepEqual(good, { fullName: 'Asha', email: 'asha@example.com', source: 'Friend', whatsappOptIn: true });
  const bad = plain(env.run(`(() => { const s = FormsModule.schemaFor(Db.get('FormDefinitions', '${v1.id}'));
    try { Validate.record(s, { email: 'nope', source: 'TV' }); return null; } catch (e) { return { code: e.code, details: e.details }; } })()`));
  assert.equal(bad.code, 'VALIDATION');
  assert.deepEqual(Object.keys(bad.details).sort(), ['email', 'fullName', 'source']);
  assert.equal(env.as('ed@example.com').api('forms.saveDefinition', { title: 'x', fields }).error.code, 'FORBIDDEN');
});

// ------------------------------------------------------------ Helpdesk
test('helpdesk: create ticket, SLA calculation, replies, assignment, SLA audit and close', () => {
  const { api, as } = app();

  // 1. Create ticket
  const ticket = ok(api('helpdesk.createTicket', {
    subject: 'Cannot login to account',
    customerEmail: 'user@example.com',
    customerName: 'Sam User',
    priority: 'Urgent',
    body: 'I get a 403 error whenever I try to log in.'
  }));
  assert.equal(ticket.subject, 'Cannot login to account');
  assert.match(ticket.ticketNumber, /^TCK-\d+/);
  assert.equal(ticket.priority, 'Urgent');
  assert.equal(ticket.slaHours, 4);
  assert.equal(ticket.status, 'Open');
  assert.ok(ticket.slaDueAt);

  // 2. Reply to ticket
  const comment = ok(api('helpdesk.reply', {
    ticketId: ticket.id,
    body: 'We are investigating the 403 error on your account.'
  }));
  assert.equal(comment.ticketId, ticket.id);
  assert.equal(comment.body, 'We are investigating the 403 error on your account.');

  // 3. Assign ticket to agent
  const assigned = ok(api('helpdesk.assign', {
    ticketId: ticket.id,
    assignedTo: 'agent@example.com'
  }));
  assert.equal(assigned.assignedTo, 'agent@example.com');

  // 4. SLA audit
  const audit = ok(api('helpdesk.slaAudit', {}));
  assert.ok(audit.audited >= 1);

  // 5. Close ticket
  const closed = ok(api('helpdesk.close', {
    ticketId: ticket.id,
    resolutionNotes: 'Reset password link sent.'
  }));
  assert.equal(closed.status, 'Closed');
  assert.ok(closed.resolvedAt);
});

// ------------------------------------------------------------ HR
test('hr: employee onboarding, leave requests, manager decision and quota balance tracking', () => {
  const { api } = app();

  // 1. Onboard employee
  const emp = ok(api('hr.onboard', {
    name: 'Devon Miles',
    email: 'devon@example.com',
    department: 'Engineering',
    role: 'Lead Architect',
    quota: 15
  }));
  assert.equal(emp.name, 'Devon Miles');
  assert.equal(emp.email, 'devon@example.com');
  assert.equal(emp.annualLeaveQuota, 15);
  assert.equal(emp.leaveUsed, 0);

  // 2. Request leave
  const req = ok(api('hr.requestLeave', {
    employeeEmail: 'devon@example.com',
    leaveType: 'Vacation',
    startDate: '2026-11-01',
    endDate: '2026-11-05',
    days: 5,
    reason: 'Family trip'
  }));
  assert.equal(req.employeeEmail, 'devon@example.com');
  assert.equal(req.days, 5);
  assert.equal(req.status, 'Pending');

  // 3. Manager approves leave
  const decided = ok(api('hr.decideLeave', {
    requestId: req.id,
    decision: 'Approved',
    notes: 'Have a great trip!'
  }));
  assert.equal(decided.status, 'Approved');

  // 4. Verify balance updated
  const bal = ok(api('hr.getBalance', { employeeEmail: 'devon@example.com' }));
  assert.equal(bal.quota, 15);
  assert.equal(bal.used, 5);
  assert.equal(bal.remaining, 10);

  // 5. Requesting more than remaining fails
  const over = api('hr.requestLeave', {
    employeeEmail: 'devon@example.com',
    leaveType: 'Vacation',
    startDate: '2026-12-01',
    endDate: '2026-12-20',
    days: 15
  });
  assert.equal(over.ok, false);
  assert.equal(over.error.code, 'VALIDATION');
});

test('hr: a viewer requests leave only for themselves; an editor may file it for someone else', () => {
  const env = app();
  env.addUser('vee@example.com', 'viewer');
  env.addUser('ed@example.com', 'editor');
  ok(env.api('hr.onboard', { name: 'Vee Viewer', email: 'vee@example.com' }));
  ok(env.api('hr.onboard', { name: 'Devon Miles', email: 'devon@example.com' }));
  const leave = { leaveType: 'Sick', startDate: '2026-11-02', endDate: '2026-11-02', days: 1 };

  const own = ok(env.as('vee@example.com').api('hr.requestLeave', leave)); // no email: the caller
  assert.equal(own.employeeEmail, 'vee@example.com');
  assert.equal(env.api('hr.requestLeave', Object.assign({ employeeEmail: 'devon@example.com' }, leave)).error.code, 'FORBIDDEN');
  const filed = ok(env.as('ed@example.com').api('hr.requestLeave', Object.assign({ employeeEmail: 'devon@example.com' }, leave)));
  assert.equal(filed.employeeEmail, 'devon@example.com');

  const bad = env.as('vee@example.com').api('hr.requestLeave', Object.assign({}, leave, { days: 0 }));
  assert.equal(bad.error.code, 'VALIDATION');
  assert.ok(bad.error.details.days, 'the page can highlight the days field');
});

test('viewer routes work for a viewer even where the table is editor-only (helpdesk, events)', () => {
  const env = app();
  env.addUser('vee@example.com', 'viewer');
  const ev = ok(env.api('events.create', { title: 'Open day', date: '2026-12-01', capacity: 5, location: 'Pune' }));
  env.as('vee@example.com');
  const ticket = ok(env.api('helpdesk.createTicket', { subject: 'Cannot sign in', customerEmail: 'c@example.com', body: 'Help' }));
  const reply = ok(env.api('helpdesk.reply', { ticketId: ticket.id, body: 'Looking into it' }));
  assert.equal(reply.authorEmail, 'vee@example.com');
  const att = ok(env.api('events.register', { eventId: ev.id, name: 'Guest One', email: 'guest@example.com' }));
  assert.ok(att.ticketCode);
  // The editor-only actions stay editor-only.
  assert.equal(env.api('helpdesk.close', { ticketId: ticket.id }).error.code, 'FORBIDDEN');
  assert.equal(env.api('events.checkIn', { ticketCode: att.ticketCode }).error.code, 'FORBIDDEN');
});

// ------------------------------------------------------------ Events
test('events: create event, capacity limit, ticket generation, check-in scanner and stats', () => {
  const { api } = app();

  // 1. Create event with capacity 2
  const evt = ok(api('events.create', {
    title: 'Annual Tech Summit',
    eventDate: '2026-12-15T09:00:00Z',
    capacity: 2,
    location: 'Convention Center'
  }));
  assert.equal(evt.title, 'Annual Tech Summit');
  assert.equal(evt.capacity, 2);
  assert.equal(evt.registeredCount, 0);

  // 2. Register attendee 1
  const att1 = ok(api('events.register', {
    eventId: evt.id,
    name: 'Attendee One',
    email: 'att1@example.com'
  }));
  assert.equal(att1.name, 'Attendee One');
  assert.match(att1.ticketCode, /^EVT-[A-Z0-9]+-\d+/);

  // 3. Register attendee 2 (event becomes sold out)
  const att2 = ok(api('events.register', {
    eventId: evt.id,
    name: 'Attendee Two',
    email: 'att2@example.com'
  }));
  assert.ok(att2.ticketCode);

  // 4. Register attendee 3 should fail (sold out)
  const att3 = api('events.register', {
    eventId: evt.id,
    name: 'Attendee Three',
    email: 'att3@example.com'
  });
  assert.equal(att3.ok, false);
  assert.equal(att3.error.code, 'CONFLICT');

  // 5. Check in attendee 1
  const check1 = ok(api('events.checkIn', { ticketCode: att1.ticketCode }));
  assert.equal(check1.success, true);
  assert.equal(check1.alreadyCheckedIn, false);
  assert.equal(check1.attendee.checkedIn, true);

  // 6. Double check-in attempt
  const checkAgain = ok(api('events.checkIn', { ticketCode: att1.ticketCode }));
  assert.equal(checkAgain.success, false);
  assert.equal(checkAgain.alreadyCheckedIn, true);

  // 7. Event stats
  const stats = ok(api('events.stats', { eventId: evt.id }));
  assert.equal(stats.capacity, 2);
  assert.equal(stats.registered, 2);
  assert.equal(stats.checkedIn, 1);
  assert.equal(stats.percentCheckedIn, 50);
});

// ------------------------------------------------------------ images (modules/Images.gs)
function imageApp() {
  const env = app();
  env.run(`PropertiesService.getScriptProperties().setProperty('IMAGES_FOLDER_ID', 'uploads')`);
  return env;
}
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2000, 0x7f)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x10, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(500, 1)]);

test('images.upload: PNG/JPEG/WebP/GIF by content, size cap, editor+, name cleaned, private by default, no orphan on failure', () => {
  const env = imageApp();
  const b64 = PNG.toString('base64');
  assert.equal(env.api('images.upload', { name: 'x.svg', mimeType: 'image/svg+xml', base64: b64 }).error.code, 'VALIDATION', 'SVG can carry script');
  assert.equal(env.api('images.upload', { name: 'x.jpg', mimeType: 'image/jpeg', base64: b64 }).error.code, 'VALIDATION', 'content must match the type');
  assert.equal(env.api('images.upload', { name: 'x.webp', mimeType: 'image/webp', base64: Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(20)]).toString('base64') }).error.code, 'VALIDATION', 'RIFF but not WEBP');
  assert.equal(env.api('images.upload', { name: 'big.png', mimeType: 'image/png', base64: Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]).toString('base64') }).error.code, 'VALIDATION', 'over 2 MB');
  const pic = plain(ok(env.api('images.upload', { name: '../../etc/Shop front.PNG', mimeType: 'image/png', base64: b64, alt: '  Our shop  ', width: 640, height: 480 })));
  assert.equal(pic.name, '.._.._etc_Shop front.png', 'path characters stripped; extension matches the checked type');
  assert.equal(pic.alt, 'Our shop');
  assert.equal(pic.bytes, PNG.length);
  assert.deepEqual([pic.width, pic.height, pic.shared, pic.src, pic.ref], [640, 480, false, '', 'app-image:' + pic.id]);
  assert.equal(pic.fileId, undefined, 'the Drive file id never reaches the browser');
  assert.equal(env.state.driveFiles.size, 1);
  assert.ok(plain(ok(env.api('images.upload', { name: 'w', mimeType: 'image/webp', base64: WEBP.toString('base64') }))).name.endsWith('.webp'));
  env.addUser('viewer@example.com', 'viewer');
  assert.equal(env.as('viewer@example.com').api('images.upload', { name: 'p.png', mimeType: 'image/png', base64: b64 }).error.code, 'FORBIDDEN');
  assert.equal(env.state.driveFiles.size, 2, 'refused before Drive');
  env.as('owner@example.com');
  env.run(`PropertiesService.getScriptProperties().deleteProperty('IMAGES_FOLDER_ID')`);
  assert.equal(env.api('images.upload', { name: 'p.png', mimeType: 'image/png', base64: b64 }).error.code, 'CONFIG', 'folder not set');
  env.run(`PropertiesService.getScriptProperties().setProperty('IMAGES_FOLDER_ID', 'nope')`);
  assert.match(env.api('images.upload', { name: 'p.png', mimeType: 'image/png', base64: b64 }).error.message, /IMAGES_FOLDER_ID does not point to a Drive folder/);
});

test('images.get / list: private pictures as data: URIs for readers only; search; archived ones gone', () => {
  const env = imageApp();
  const b64 = PNG.toString('base64');
  const a = plain(ok(env.api('images.upload', { name: 'logo.png', mimeType: 'image/png', base64: b64, alt: 'Logo' })));
  plain(ok(env.api('images.upload', { name: 'team.png', mimeType: 'image/png', base64: b64 })));
  const got = plain(ok(env.api('images.get', { id: a.id })));
  assert.equal(got.dataUri, 'data:image/png;base64,' + b64, 'the bytes round-trip exactly');
  assert.equal(got.alt, 'Logo');
  const list = plain(ok(env.api('images.list', {})));
  assert.equal(list.total, 2);
  assert.ok(list.rows.every(r => r.ref.startsWith('app-image:') && r.fileId === undefined));
  assert.deepEqual(plain(ok(env.api('images.list', { search: 'team' }))).rows.map(r => r.name), ['team.png']);
  env.addUser('viewer@example.com', 'viewer');
  assert.equal(plain(ok(env.as('viewer@example.com').api('images.get', { id: a.id }))).dataUri.length, got.dataUri.length, 'viewers may see pictures');
  assert.equal(env.as('stranger@example.com').api('images.get', { id: a.id }).error.code, 'FORBIDDEN', 'people without a role may not');
  env.as('owner@example.com');
  assert.equal(env.api('images.get', { id: 'missing' }).error.code, 'NOT_FOUND');
  ok(env.api('images.delete', { id: a.id }));
  assert.equal(env.api('images.get', { id: a.id }).error.code, 'NOT_FOUND', 'deleted pictures are not served');
  assert.equal(plain(ok(env.api('images.list', {}))).total, 1);
});

test('images.update: public link on and off (anyone with the link), refused when the admin blocks link sharing; alt text', () => {
  const env = imageApp();
  const pic = plain(ok(env.api('images.upload', { name: 'menu.png', mimeType: 'image/png', base64: PNG.toString('base64') })));
  const fileId = [...env.state.driveFiles.keys()][0];
  const on = plain(ok(env.api('images.update', { id: pic.id, share: true })));
  assert.equal(on.shared, true);
  assert.equal(on.src, 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1600');
  assert.equal(env.state.driveFiles.get(fileId).access, 'ANYONE_WITH_LINK');
  assert.equal(env.state.driveFiles.get(fileId).permission, 'VIEW');
  const off = plain(ok(env.api('images.update', { id: pic.id, share: false })));
  assert.deepEqual([off.shared, off.src], [false, '']);
  assert.equal(env.state.driveFiles.get(fileId).access, 'PRIVATE');
  env.state.driveLinkSharingBlocked = true;
  const res = env.api('images.update', { id: pic.id, share: true });
  assert.equal(res.error.code, 'CONFIG');
  assert.match(res.error.message, /stays private/);
  const up = plain(ok(env.api('images.upload', { name: 'b.png', mimeType: 'image/png', base64: PNG.toString('base64'), share: true })));
  assert.equal(up.shared, false, 'the upload still succeeds, privately');
  assert.match(up.shareError, /refused link sharing/);
  env.state.driveLinkSharingBlocked = false;
  assert.equal(plain(ok(env.api('images.update', { id: pic.id, alt: 'Lunch menu' }))).alt, 'Lunch menu');
  env.addUser('viewer@example.com', 'viewer');
  assert.equal(env.as('viewer@example.com').api('images.update', { id: pic.id, share: true }).error.code, 'FORBIDDEN');
  assert.equal(env.api('records.update', { table: 'Images', id: pic.id, patch: { shared: true, src: 'https://evil.example.com/x.png' } }).error.code, 'FORBIDDEN', 'viewers cannot write the table');
  env.as('owner@example.com');
  const sneaky = env.api('records.update', { table: 'Images', id: pic.id, patch: { src: 'https://evil.example.com/x.png' } });
  assert.ok(!sneaky.ok || plain(sneaky.data).src !== 'https://evil.example.com/x.png', 'src is read-only for clients');
});


test('images.delete: admin only; trashes the file only inside the images folder; archives the row', () => {
  const env = imageApp();
  const pic = plain(ok(env.api('images.upload', { name: 'x.png', mimeType: 'image/png', base64: PNG.toString('base64') })));
  const fileId = [...env.state.driveFiles.keys()][0];
  env.addUser('ed@example.com', 'editor');
  assert.equal(env.as('ed@example.com').api('images.delete', { id: pic.id }).error.code, 'FORBIDDEN');
  assert.equal(env.state.driveFiles.get(fileId).trashed, false);
  env.as('owner@example.com');
  env.state.driveFiles.get(fileId).parents = ['elsewhere']; // moved out of the folder by someone
  ok(env.api('images.delete', { id: pic.id }));
  assert.equal(env.state.driveFiles.get(fileId).trashed, false, 'a file outside the folder is never trashed');
  assert.equal(env.api('images.delete', { id: pic.id }).error.code, 'NOT_FOUND', 'already deleted');
  const pic2 = plain(ok(env.api('images.upload', { name: 'y.png', mimeType: 'image/png', base64: PNG.toString('base64') })));
  ok(env.api('images.delete', { id: pic2.id }));
  assert.equal([...env.state.driveFiles.values()].pop().trashed, true);
});
