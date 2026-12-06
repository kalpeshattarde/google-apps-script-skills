// Checks every kit app (every app that lists shared/kit/core/ in the manifest) for the faults found in the
// 2026-11-14 audit of apps #14–#26. A new app that repeats one of them fails `npm test`.
// Local verification on each app's own in-memory Google fakes: not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../validate/lib/core.mjs';
import { sections } from '../validate/lib/shared.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
const SHARED_MODULES = new Set(['core', 'optional'].flatMap((d) => fs.readdirSync(path.join(REPO_ROOT, 'shared/kit', d))).filter((f) => f.endsWith('.gs')).map((f) => f.replace(/\.gs$/, '')));
const FRAMEWORK_TABLES = ['Users', 'Notifications', 'NotificationPrefs', 'Credentials', 'Sessions'];

/** The app's own code (its non-shared sections), comment lines dropped: what a template copy carries as product code. */
function ownCode(app) {
  const text = fs.readFileSync(path.join(REPO_ROOT, app.path, 'src', 'Code.gs'), 'utf8').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const secs = sections(text);
  const firstBanner = secs.length ? secs[0].from - 3 : lines.length;
  const keep = [...lines.slice(0, Math.max(firstBanner, 0))];
  for (const s of secs) if (!SHARED_MODULES.has(s.name)) keep.push(...lines.slice(s.from, s.to));
  return keep.filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
}

test('every kit app is checked here', () => {
  assert.ok(KIT_APPS.length >= 20, 'kit apps found: ' + KIT_APPS.length);
});

// The shared Auth, People, Notifications and Accounts modules read these tables. Without them the framework's own
// daily clean-up trigger (pruneSessions, 03:00) fails every day once the owner runs "Install triggers", and Google
// e-mails the owner a failure report; in-app notifications cannot be written; anyone with a role could list users.
test('every kit app has the framework tables: its clean-up triggers run, notifications work, only admins list users', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const { loadGs } = await import(pathToFileURL(path.join(REPO_ROOT, app.path, 'tests', 'lib', 'load-gs.mjs')).href);
    let user = 'owner@example.com';
    const { run } = loadGs([path.join(REPO_ROOT, app.path, 'src', 'Code.gs')], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
    const check = (label, code, ok) => {
      try {
        const r = run(code);
        if (!ok(r)) problems.push(`${id}: ${label} → ${JSON.stringify(r && r.error ? r.error.code + ' ' + r.error.message : r).slice(0, 120)}`);
      } catch (e) {
        problems.push(`${id}: ${label} throws: ${String(e.message).slice(0, 120)}`);
      }
    };
    const missing = FRAMEWORK_TABLES.filter((t) => !run(`Object.prototype.hasOwnProperty.call(SCHEMAS, ${JSON.stringify(t)})`));
    if (missing.length) problems.push(`${id}: SCHEMAS lacks ${missing.join(', ')}`);
    check('setupDatabase()', 'setupDatabase()', () => true);
    check('pruneSessions()', 'pruneSessions()', () => true);
    check('pruneNotifications()', 'pruneNotifications()', () => true);
    check('a notification', "NotificationsModule.notify('owner@example.com', 'followup', { title: 'Check' })", (r) => r && r.inapp === true);
    check('the inbox', "api('notifications.list', {})", (r) => r && r.ok);
    check('notification preferences', "api('notifications.prefs.get', {})", (r) => r && r.ok);
    // kitModules_() must list module objects: Api.gs serves their routes (the owner sets the business name in settings.*).
    check('settings for the owner', "api('settings.get', {})", (r) => r && r.ok);
    check('users & roles for the owner', "api('users.list', {})", (r) => r && r.ok);
    for (const t of ['Notifications', 'NotificationPrefs', 'Credentials', 'Sessions']) {
      if (!run(`!!(SCHEMAS.${t} && SCHEMAS.${t}.internal)`)) problems.push(`${id}: SCHEMAS.${t} must be internal (records.* must never serve it)`);
    }
    check('the first three _Users columns', "SpreadsheetApp.getActiveSpreadsheet().getSheetByName('_Users').getRange(1, 1, 1, 3).getValues()[0].join(',')", (r) => r === 'email,role,active');
    run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
    run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
    for (const who of ['viewer@example.com', 'editor@example.com']) {
      user = who;
      check(`${who} listing users through records.list`, "api('records.list', { table: 'Users' })", (r) => r && r.ok === false);
    }
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// Apps Script runs every file in one global scope, and the LAST declaration of a name wins. A product section that
// declares a framework function again silently replaces the shared, reviewed version (the 2026-11-14 audit found
// product copies of installTriggers that skip the framework's own triggers, and of onOpen that break the menu the
// published setup guides describe). These are the copies that existed then: fix one, then remove it from this list.
// A NEW duplicate fails the test.
const KNOWN_DUPLICATES = {};

test('no kit app declares a global twice (no product copy replaces a framework function); the known copies only shrink', () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const text = fs.readFileSync(path.join(REPO_ROOT, app.path, 'src', 'Code.gs'), 'utf8').replace(/\r\n/g, '\n');
    const counts = {};
    for (const m of text.matchAll(/^(?:function\s+|const\s+|let\s+|var\s+|class\s+)([A-Za-z_$][\w$]*)/gm)) counts[m[1]] = (counts[m[1]] || 0) + 1;
    const dups = Object.keys(counts).filter((n) => counts[n] > 1).sort();
    const known = KNOWN_DUPLICATES[id] || [];
    const added = dups.filter((n) => !known.includes(n));
    const fixed = known.filter((n) => !dups.includes(n));
    if (added.length) problems.push(`${id}: declares ${added.join(', ')} more than once (extend the shared module or rename the product function)`);
    if (fixed.length) problems.push(`${id}: ${fixed.join(', ')} no longer duplicated: remove it from KNOWN_DUPLICATES in this test`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// Many businesses copy each template and press its buttons on the sample data first. A sample phone in real Indian
// mobile format opens a WhatsApp chat with whoever owns that number; a sample e-mail on a real domain can be sent
// an invoice. Convention: +91 55… (no Indian mobile starts with 5) and the reserved example domains.
test('sample data in every kit app cannot reach a real person', () => {
  const PHONE = /(?<![\dA-Za-z])(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![\dA-Za-z])/g;
  const EMAIL = /[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})(?![A-Za-z0-9-])/g;
  const SAFE_DOMAIN = /(^|\.)example\.(com|org|net)$|\.example$|\.internal$|\.invalid$|\.test$/i;
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const code = ownCode(app);
    const phones = [...new Set(code.match(PHONE) || [])];
    const mails = [...new Set((code.match(EMAIL) || []).filter((m) => !SAFE_DOMAIN.test(m.split('@')[1])))];
    if (phones.length) problems.push(`${id}: real-format mobile numbers ${phones.slice(0, 4).join(', ')}`);
    if (mails.length) problems.push(`${id}: e-mails on real domains ${mails.slice(0, 4).join(', ')}`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// The shared Auth, Accounts and WebApp modules treat every mode other than 'google' as "password sign-in is on".
// The 2026-11-14 review found twelve apps (#21–#32) hard-coding authMode_() to 'domain', which is not a mode: their
// password sign-in and reset routes answered any visitor, and the owner's AUTH_MODE Script Property could not turn
// them off. Five of them also read every setting as 'SETTING_' + key, so the shared modules never saw the values
// saved in Settings (sender name, reply-to, WhatsApp and Razorpay keys, password-hashing cost).
test('every kit app signs in with Google unless the owner turns password sign-in on, and reads settings by their own name', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const { loadGs } = await import(pathToFileURL(path.join(REPO_ROOT, app.path, 'tests', 'lib', 'load-gs.mjs')).href);
    let user = 'owner@example.com';
    const { run } = loadGs([path.join(REPO_ROOT, app.path, 'src', 'Code.gs')], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
    run('setupDatabase()');
    user = 'stranger@example.com';
    const configured = String(run('APP.AUTH_MODE || "google"')).toLowerCase();
    const expected = configured === 'password' || configured === 'both' ? configured : 'google';
    const mode = run('authMode_()');
    if (mode !== expected) problems.push(`${id}: authMode_() is ${JSON.stringify(mode)} with APP.AUTH_MODE ${JSON.stringify(configured)}; expected '${expected}'`);
    if (expected === 'google') {
      const r = run("api('auth.login', { login: 'stranger@example.com', password: 'not-a-password' })");
      if (!(r && r.ok === false && r.error && r.error.code === 'CONFIG')) problems.push(`${id}: password sign-in answers a visitor while it is off → ${JSON.stringify(r && r.error ? r.error.code : r)}`);
    }
    if (run("typeof AccountsModule !== 'undefined'")) {
      run("PropertiesService.getScriptProperties().setProperty('AUTH_MODE', 'password')");
      if (run('authMode_()') !== 'password') problems.push(`${id}: the AUTH_MODE Script Property does not switch the sign-in mode`);
    }
    run("PropertiesService.getScriptProperties().setProperty('KIT_PROBE_SETTING', 'probe')");
    if (run("getSetting_('KIT_PROBE_SETTING', '')") !== 'probe') problems.push(`${id}: getSetting_('KIT_PROBE_SETTING') does not read the Script Property of that name`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// A copied template is run by another business: what it sends its customers must carry that business's name
// (businessName_(): Settings → business name), never ours. Found 2026-11-15 in nine apps ("greetings from
// AKcelerateHQ Security", "thank you for choosing AKcelerateHQ Banquets", …). Naming the software itself (an app's
// full product name from the manifest, or an iCalendar PRODID) is fine.
// Known and open (2026-11-15): the original products default APP.BRAND.COMPANY_NAME to 'AKcelerateHQ', which the
// shared Messaging uses as the e-mail sender name until the owner sets one. Blanking it falls back to the app's name,
// so it needs a product decision; fix one, then remove it here. The list only shrinks. Appointment Booking left it
// on 2026-11-20 (v0.5.0): its customer e-mails and WhatsApp texts are signed with businessName_(''), no name until
// the owner sets one under ⚙; the sender name is then the app's own (software) name.
const KNOWN_VENDOR_NAMES = Object.fromEntries(['sales-crm', 'invoice-manager', 'coaching-academy-manager', 'marketing-planner'].map((id) => [id, ["'AKcelerateHQ'"]]));

test('no kit app names AKcelerateHQ as the business in what it sends', () => {
  const productNames = Object.values(manifest.apps).map((a) => a.name).filter(Boolean);
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const literals = ownCode(app).match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || [];
    const found = [...new Set(literals.filter((s) => s.includes('AKcelerateHQ') && !s.includes('//AKcelerateHQ//') && !productNames.some((n) => s.includes(n))))];
    const known = KNOWN_VENDOR_NAMES[id] || [];
    const added = found.filter((s) => !known.includes(s));
    const fixed = known.filter((s) => !found.includes(s));
    if (added.length) problems.push(`${id}: ${added.slice(0, 3).map((s) => s.slice(0, 80)).join(' | ')} (use businessName_('…'))`);
    if (fixed.length) problems.push(`${id}: ${fixed.join(', ')} is gone: remove it from KNOWN_VENDOR_NAMES in this test`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// A morning digest the docs promise must be scheduled by "Install triggers", reach the team, and go out once a day
// (a retried trigger must not send it again). Found 2026-11-14 on the in-memory fakes: eight apps never scheduled
// theirs, four scheduled one that reached nobody (three of the unscheduled ones sent nothing either), and six sent
// it again on every run. deliverDailyDigest_
// (shared/kit/core/Notifications.gs) does the once-a-day delivery; a product module lists the handler in its triggers.
test('every kit app daily digest is scheduled, reaches the team, and goes out at most once a day', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const codeFile = path.join(REPO_ROOT, app.path, 'src', 'Code.gs');
    // Product code only: the shared deliverDailyDigest_ helper is not a digest of its own.
    if (!/^\s*function\s+[A-Za-z_$][\w$]*DailyDigest_?\s*\(/m.test(ownCode(app))) continue;
    const { loadGs } = await import(pathToFileURL(path.join(REPO_ROOT, app.path, 'tests', 'lib', 'load-gs.mjs')).href);
    const { run, state } = loadGs([codeFile], { activeUser: () => 'owner@example.com', effectiveUser: () => 'owner@example.com' });
    run('setupDatabase()');
    let seeded = '';
    try { run("seedSampleData_({ email: 'owner@example.com', role: 'admin' })"); } catch (e) { seeded = ' (sample data did not load: ' + String(e.message).slice(0, 80) + ')'; }
    const scheduled = run('Triggers.specs_().map(s => s.handler)').filter((h) => /DailyDigest_?$/.test(h));
    if (!scheduled.length) {
      problems.push(`${id}: has a daily digest but "Install triggers" schedules none (list its handler in the product module's triggers)`);
      continue;
    }
    // Any visitor to the app's page can call a function whose name has no trailing "_" (google.script.run), and in an
    // "execute as me" web app it runs with the owner's rights. So a public digest handler returns only the delivery
    // outcome and counts, never record data: names, summaries, money (found 2026-11-15: member and client names,
    // revenue). A private handler (name ending in "_") cannot be called from the page.
    const SAFE_KEY = (k) => ['sent', 'reason', 'ok', 'skipped', 'status', 'success', 'lines'].includes(k) || /Count$/.test(k);
    const leaks = (r) => r && typeof r === 'object' && Object.entries(r).some(([k, v]) => !SAFE_KEY(k) || (v !== null && typeof v === 'object'));
    const delivered = () => state.mail.length + run("Db.all('Notifications').length");
    for (const handler of scheduled) {
      const before = delivered();
      let first;
      try { first = run(`${handler}()`); } catch (e) { problems.push(`${id}: ${handler}() throws: ${String(e.message).slice(0, 120)}`); continue; }
      const afterFirst = delivered();
      if (!handler.endsWith('_') && leaks(first)) problems.push(`${id}: ${handler}() is callable from the page and returns ${JSON.stringify(Object.keys(first))}: return only { sent, reason }`);
      run(`${handler}()`);
      if (delivered() > afterFirst) problems.push(`${id}: ${handler}() delivered again on a second run the same day`);
      if (afterFirst === before && !(first && typeof first === 'object' && first.reason)) problems.push(`${id}: ${handler}() reached nobody (no inbox notification, no e-mail) and gave no reason${seeded}`);
    }
    // A public digest function that is not the scheduled handler (a wrapper, say) is just as callable from the page:
    // call it first, on a fresh copy, so its "sent" answer is checked too.
    const publicDigests = [...ownCode(app).matchAll(/^function\s+([A-Za-z_$][\w$]*DailyDigest)\s*\(/gm)].map((m) => m[1]).filter((f) => !scheduled.includes(f));
    for (const fn of publicDigests) {
      const fresh = loadGs([codeFile], { activeUser: () => 'owner@example.com', effectiveUser: () => 'owner@example.com' });
      fresh.run('setupDatabase()');
      try { fresh.run("seedSampleData_({ email: 'owner@example.com', role: 'admin' })"); } catch (e) { /* reported above if it matters */ }
      let r;
      try { r = fresh.run(`${fn}()`); } catch (e) { problems.push(`${id}: ${fn}() throws: ${String(e.message).slice(0, 120)}`); continue; }
      if (leaks(r)) problems.push(`${id}: ${fn}() is callable from the page and returns ${JSON.stringify(Object.keys(r))}: return only { sent, reason }`);
    }
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

// The generic records.* routes (shared Api.gs) write any table that is not `internal`, to anyone its access block
// allows: an editor could mark rent paid with no receipt, change a policy's commission or an RA bill, behind every
// rule the app's own routes keep. Found 2026-11-19 in Tenant Lease, then in 17 more apps. A table editors can write
// through records.* must be one the page itself writes through records.*; otherwise make it internal (or, if the
// page only reads it through records.list, let only admins write it there: the app's routes write it without a caller).
// Known and open (2026-11-19): the older CRUD-style apps, whose modules pass the caller into their writes, so each
// needs its own review (closed the same day: Invoice Manager's Payments and Customers, all of Coaching's tables).
// All back doors are closed (2026-11-19). The list is empty: any new table open to records.* that the page does
// not write through records.* will fail this test. (Inventory's page creates Products through records.create, so
// that table stays writable there, stock field included: its own pass should move product creation to a route.)
const KNOWN_BACKDOORS = {};

test('records.* lets editors write only the tables the page itself writes through it; the known back doors only shrink', async () => {
  const WRITE = /records\.(?:create|update|delete|bulkUpdate|bulkDelete|import)\b/g;
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const dir = path.join(REPO_ROOT, app.path);
    const { loadGs } = await import(pathToFileURL(path.join(dir, 'tests', 'lib', 'load-gs.mjs')).href);
    const { run } = loadGs([path.join(dir, 'src', 'Code.gs')]);
    const open = JSON.parse(run("JSON.stringify(Object.keys(SCHEMAS).filter((t) => !SCHEMAS[t].internal && ((SCHEMAS[t].access || {}).write || 'admin') !== 'admin'))"));
    const html = fs.readdirSync(path.join(dir, 'src')).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(path.join(dir, 'src', f), 'utf8')).join('\n');
    const written = new Set();
    for (const m of html.matchAll(WRITE)) {
      const after = html.slice(m.index, m.index + 300);
      // records.create(payload): the table is in the payload's declaration before the call.
      const variable = /^records\.\w+['"]\s*,\s*([A-Za-z_$][\w$]*)\s*[,)]/.exec(after);
      let t = null;
      if (variable) {
        const decls = [...html.slice(Math.max(0, m.index - 1500), m.index).matchAll(new RegExp('(?:const|let|var)\\s+' + variable[1] + '\\s*=\\s*\\{[\\s\\S]*?table\\s*:\\s*[\'"]([A-Za-z]\\w*)[\'"]', 'g'))];
        if (decls.length) t = decls[decls.length - 1];
      } else {
        t = /table\s*:\s*['"]([A-Za-z]\w*)['"]/.exec(after);
      }
      if (t) written.add(t[1]);
    }
    const back = open.filter((t) => !written.has(t));
    const known = KNOWN_BACKDOORS[id] || [];
    const added = back.filter((t) => !known.includes(t));
    const fixed = known.filter((t) => !back.includes(t));
    if (added.length) problems.push(`${id}: editors can write ${added.join(', ')} through records.* behind the app's rules (make it internal)`);
    if (fixed.length) problems.push(`${id}: ${fixed.join(', ')} is closed: remove it from KNOWN_BACKDOORS in this test`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});
