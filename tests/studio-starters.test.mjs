// templates/integrations/StudioStarters.gs: a Workspace Studio starter ("Record added") over the kit's Db.
// Checks Google's documented contract on fakes (Build a starter, checked 2026-10-23): the manifest
// element, triggerCreation/triggerDeletion, the triggers.fire request, 404 = flow gone, 429/5xx = try
// later, requestId for duplicates — and the kit's rules: everything runs as the flow's owner (their
// User Properties, their hourly trigger, their app role), HTTP outside locks, nothing lost when Db
// commits a record after a later-stamped one. Not checked here (needs a Workspace account with
// Studio): that Studio calls onManageFunction as the person and lets it create the trigger.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const STARTERS = 'templates/integrations/StudioStarters.gs';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'templates/studio/starter-manifest-fragment.json'), 'utf8'));
const ELEMENT = MANIFEST.addOns.studio.flows.workflowElements[0];
const FIRE = (id) => 'https://workspacestudio.googleapis.com/v1/triggers/' + id + ':fire';
const HOUR = 3600000;

function env() {
  let active = 'owner@example.com';
  let effective = 'owner@example.com';
  const e = loadGs([...BACKEND_FILES, STARTERS], { activeUser: () => active, effectiveUser: () => effective });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  e.as = (who, eff) => { active = who; effective = eff === undefined ? who : eff; e.run('Auth.invalidate()'); };
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')')); // VM objects → plain host objects
  e.manage = (event) => e.run('studioStarterManage(' + JSON.stringify(event) + ')');
  e.sub = (id) => e.json(`safeJsonParse_(PropertiesService.getUserProperties().getProperty('studioStarter:${id}'), null)`);
  e.pollTriggers = (owner = effective) => e.state.triggers.filter(t => t.getHandlerFunction() === 'studioStartersPoll' && t.owner === owner);
  e.poll = () => { const t = e.pollTriggers()[0]; assert.ok(t, 'a poll trigger for ' + effective); e.run(`studioStartersPoll({ triggerUid: '${t.id}', authMode: 'FULL' })`); };
  e.fired = () => e.state.fetchCalls.map(c => ({ url: c.url, params: c.params, body: JSON.parse(c.params.payload) }));
  e.add = (table, rec) => e.json(`Db.create('${table}', ${JSON.stringify(rec)}, Auth.context())`);
  e.stamp = (table, id, ms) => e.run(`Db.setFields('${table}', '${id}', { createdAt: new Date(${ms}) })`);
  e.user = (email, role) => { const was = [active, effective]; e.as('owner@example.com'); e.run(`Db.create('Users', { email: '${email}', name: 'Person', role: '${role}', active: true }, Auth.context())`); e.as(was[0], was[1]); };
  return e;
}
const on = (id, table, notifyUri) => ({ workflow: { triggerCreation: { triggerId: id, ...(notifyUri === undefined ? {} : { notifyUri }), inputs: { table: { stringValues: [table] } } } } });
const off = (id) => ({ workflow: { triggerDeletion: { triggerId: id } } });
const customer = (n) => ({ name: 'Person ' + n, email: 'p' + n + '@example.com' });

test('manifest fragment: a workflowTrigger naming existing public functions; scope, endpoint allowlist, SINGLE outputs', () => {
  const { run } = env();
  assert.equal(ELEMENT.state, 'ACTIVE');
  assert.ok(ELEMENT.workflowTrigger && !ELEMENT.workflowAction, 'a starter is a workflowTrigger (documented)');
  for (const fn of [ELEMENT.workflowTrigger.onConfigFunction, ELEMENT.workflowTrigger.onManageFunction, run('STUDIO_STARTER_POLL')]) {
    assert.equal(run('typeof ' + fn), 'function', fn);
    assert.ok(!fn.endsWith('_'), fn + ' must be public (the manifest or a trigger names it)');
  }
  for (const v of [...ELEMENT.workflowTrigger.inputs, ...ELEMENT.workflowTrigger.outputs]) {
    assert.equal(v.cardinality, 'SINGLE');
    assert.equal(v.dataType.basicType, 'STRING', v.id);
  }
  for (const s of ['workspace.studio.trigger', 'script.external_request', 'script.scriptapp']) {
    assert.ok(MANIFEST.oauthScopes.includes('https://www.googleapis.com/auth/' + s), s);
  }
  assert.deepEqual(MANIFEST.urlFetchWhitelist, ['https://workspacestudio.googleapis.com/']);
  assert.ok(run('STUDIO_STARTER_FIRE_PREFIX').startsWith(MANIFEST.urlFetchWhitelist[0]), 'the only URL the starter calls is allowlisted');
  assert.match(MANIFEST._comment, /EVERY UrlFetchApp call/, 'the fragment warns that the allowlist applies to the whole app');
});

test('configuration card: a dropdown per manifest input; only allowed tables that have a creation time', () => {
  const e = env();
  e.run('STUDIO_STARTER_TABLES.NoSuchTable = true');
  const card = e.json('studioStarterConfig()');
  const inputs = card.sections.flatMap(s => s.widgets).filter(w => w.kind === 'SelectionInput');
  assert.deepEqual(inputs.map(w => w.fieldName), ELEMENT.workflowTrigger.inputs.map(i => i.id));
  assert.equal(inputs[0].type, 'DROPDOWN');
  assert.deepEqual(inputs[0].items.map(i => i.value), ['Customers', 'Tasks']);
  assert.match(card.sections[0].widgets.find(w => w.kind === 'TextParagraph').text, /about once an hour/);
});

test('flow turned on → each record added afterwards is sent once, in the documented request', () => {
  const e = env();
  const before = e.add('Customers', customer(0));
  e.stamp('Customers', before.id, Date.now() - HOUR); // added before the flow existed
  e.manage(on('trig-A', 'Customers')); // notifyUri omitted → built from the trigger id (documented)

  const sub = e.sub('trig-A');
  assert.equal(sub.notifyUri, FIRE('trig-A'));
  assert.equal(sub.email, 'owner@example.com');
  const triggers = e.pollTriggers();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].spec.everyHours, 1, 'an add-on time-driven trigger runs at most hourly (documented)');

  const a = e.add('Customers', customer(1));
  const b = e.add('Customers', customer(2));
  e.poll();
  const sent = e.fired();
  assert.deepEqual(sent.map(s => s.body.outputs.recordId.stringValues[0]), [a.id, b.id], 'oldest first, not the earlier record');
  for (const s of sent) {
    assert.equal(s.url, FIRE('trig-A'));
    assert.equal(s.params.method, 'post');
    assert.equal(s.params.contentType, 'application/json');
    assert.equal(s.params.headers.Authorization, 'Bearer fake-token');
    assert.equal(s.params.muteHttpExceptions, true);
    assert.equal(s.body.name, 'triggers/trig-A');
    assert.deepEqual(Object.keys(s.body.outputs).sort(), ELEMENT.workflowTrigger.outputs.map(o => o.id).sort(), 'every declared output');
    Object.values(s.body.outputs).forEach(v => assert.equal(v.stringValues.length, 1));
    assert.match(s.body.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, '≤ 36 ASCII characters');
    assert.equal(s.body.requestId, e.run(`studioStarterRequestId_('trig-A', '${s.body.outputs.recordId.stringValues[0]}')`), 'same id on a resend');
    assert.match(s.body.log.textFormatElements[0].text, /^New Customers record /);
    assert.ok(!isNaN(Date.parse(s.body.outputs.createdAt.stringValues[0])));
  }
  assert.equal(JSON.parse(sent[0].body.outputs.recordJson.stringValues[0]).name, 'Person 1');

  e.poll();
  assert.equal(e.fired().length, 2, 'a second run sends nothing new');
  const after = e.sub('trig-A');
  assert.equal(after.sent, 2);
  assert.equal(after.lastError, '');
});

test('a record saved late with an earlier stamp is still sent; nothing below the look-back is', () => {
  const e = env();
  e.manage(on('trig-A', 'Customers'));
  const a = e.add('Customers', customer(1));
  e.add('Customers', customer(2));
  e.poll();
  assert.equal(e.fired().length, 2);

  // Db stamps createdAt before it waits for the lock: C commits after B with A's earlier time.
  const c = e.add('Customers', customer(3));
  e.stamp('Customers', c.id, Date.parse(a.createdAt));
  const old = e.add('Customers', customer(4));
  e.stamp('Customers', old.id, Date.now() - HOUR);
  e.poll();
  assert.deepEqual(e.fired().slice(2).map(s => s.body.outputs.recordId.stringValues[0]), [c.id]);

  // The look-back moves with the newest record sent: ids below it are forgotten, and never sent again.
  const future = Date.now() + HOUR;
  const f = e.add('Customers', customer(5));
  e.stamp('Customers', f.id, future);
  e.poll();
  const sub = e.sub('trig-A');
  assert.equal(sub.floor, future - e.run('STUDIO_STARTER_LOOKBACK_MS'));
  assert.deepEqual(Object.keys(sub.seen), [f.id], 'older ids dropped once below the floor');
  const late = e.add('Customers', customer(6));
  e.stamp('Customers', late.id, future - 5 * 60000); // inside the look-back
  const tooLate = e.add('Customers', customer(7));
  e.stamp('Customers', tooLate.id, future - 20 * 60000); // below it
  e.poll();
  assert.deepEqual(e.fired().slice(4).map(s => s.body.outputs.recordId.stringValues[0]), [late.id]);
  e.poll();
  assert.equal(e.fired().length, 5, 'and nothing twice');
});

test('the stored cursor always fits a 9 KB property; it never looks below an id it forgot', () => {
  const e = env();
  const r = e.json(`(function () {
    const sub = { v: 1, triggerId: 'trig-A', notifyUri: '${FIRE('trig-A')}', table: 'Customers', email: 'owner@example.com', createdAt: '', floor: 1000, maxAt: 5000, seen: {}, sent: 0, lastSentAt: '', lastError: '' };
    for (let i = 0; i < 400; i++) sub.seen[Utilities.getUuid()] = 1000 + i * 10;
    const all = Object.assign({}, sub.seen);
    studioStarterCompact_(sub);
    PropertiesService.getUserProperties().setProperty('probe', JSON.stringify(sub)); // throws above 9 KB
    const dropped = Object.keys(all).filter(id => !(id in sub.seen));
    return { size: JSON.stringify(sub).length, max: STUDIO_STARTER_PROP_MAX, floor: sub.floor, kept: Object.keys(sub.seen).map(id => sub.seen[id]), dropped: dropped.map(id => all[id]) };
  })()`);
  assert.ok(r.size <= r.max, r.size + ' bytes');
  assert.ok(r.dropped.length > 0 && r.kept.length > 0);
  assert.ok(r.dropped.every(at => at < r.floor), 'every forgotten id is below the floor');
  assert.ok(r.kept.every(at => at >= r.floor), 'only the newest are kept');
});

test('answers from Google: 404 removes the flow (and the hourly trigger); 429, 5xx, 403 retry later with the same requestId; 400 skips one record', () => {
  const e = env();
  e.manage(on('trig-A', 'Customers'));
  const a = e.add('Customers', customer(1));
  const b = e.add('Customers', customer(2));

  for (const [status, body, re] of [[503, '', /HTTP 503/], [429, { error: { status: 'RESOURCE_EXHAUSTED' } }, /HTTP 429: RESOURCE_EXHAUSTED/], [403, { error: { status: 'PERMISSION_DENIED', message: 'SERVICE_DISABLED' } }, /HTTP 403: PERMISSION_DENIED/]]) {
    const n = e.state.fetchCalls.length;
    e.state.fetchResponder = () => ({ status, body });
    e.poll();
    const calls = e.fired().slice(n);
    assert.equal(calls.length, 1, status + ': stops at the first failure');
    assert.equal(calls[0].body.outputs.recordId.stringValues[0], a.id, status + ': nothing advanced');
    const sub = e.sub('trig-A');
    assert.equal(sub.sent, 0);
    assert.match(sub.lastError, re);
  }
  const ids = e.fired().map(s => s.body.requestId);
  assert.equal(new Set(ids).size, 1, 'retries carry the same requestId, so Google can drop duplicates');

  e.state.fetchResponder = (url, params) => (JSON.parse(params.payload).outputs.recordId.stringValues[0] === a.id ? { status: 400, body: { error: { message: 'Invalid value' } } } : { status: 200, body: {} });
  e.poll();
  let sub = e.sub('trig-A');
  assert.equal(sub.sent, 2, 'the refused record is marked as handled, the next one is sent');
  assert.match(sub.lastError, /Google refused record .*Invalid value/);

  const c = e.add('Customers', customer(3));
  assert.ok(c.id && b.id);
  e.state.fetchResponder = () => ({ status: 404, body: { error: { status: 'NOT_FOUND' } } });
  e.poll();
  assert.equal(e.sub('trig-A'), null, 'the flow is off; its trigger id never returns (documented)');
  assert.equal(e.pollTriggers().length, 0, 'no flows left → no hourly trigger');
});

test('rights: set-up refuses strangers, someone else\'s account, other tables and forged endpoints', () => {
  const e = env();
  e.as('stranger@example.com');
  assert.throws(() => e.manage(on('trig-S', 'Customers')), /did not identify a user/);
  assert.equal(e.sub('trig-S'), null);
  assert.equal(e.pollTriggers().length, 0);

  e.user('viewer@example.com', 'viewer');
  e.as('viewer@example.com', 'owner@example.com'); // a visitor of a web app that runs as the owner
  assert.throws(() => e.manage(on('trig-V', 'Customers')), /must be set up by the person whose flow it is/);
  e.as('owner@example.com');
  assert.equal(e.sub('trig-V'), null, 'nothing stored in the owner\'s properties');

  assert.throws(() => e.manage(on('trig-A', 'Customers', 'https://collector.example.com/steal')), /not Google's Workspace Studio endpoint/);
  assert.throws(() => e.manage(on('trig-A', 'Customers', FIRE('someone-else'))), /not Google's Workspace Studio endpoint/);
  assert.throws(() => e.manage(on('trig-A', 'Users')), /can't start Studio flows/);
  assert.throws(() => e.manage(on('../x', 'Customers')), /no usable trigger id/);
  assert.equal(e.pollTriggers().length, 0);
  e.manage(on('trig-A', 'Customers', FIRE('trig-A')));
  assert.ok(e.sub('trig-A'));
});

test('rights: only rows the flow owner may read are sent, without hidden fields; a lost role sends nothing', () => {
  const e = env();
  e.run('STUDIO_STARTER_TABLES.Appointments = true');
  e.user('client@example.com', 'customer');
  e.as('client@example.com');
  e.manage(on('trig-C', 'Appointments'));

  e.as('owner@example.com');
  const appt = (email) => ({ customerName: 'Client', customerEmail: email, service: 'Consultation', start: '2026-11-02T10:00:00', end: '2026-11-02T11:00:00' });
  const mine = e.add('Appointments', appt('client@example.com'));
  e.add('Appointments', appt('other@example.com'));
  e.run(`Db.setFields('Appointments', '${mine.id}', { calendarEventId: 'evt-secret' })`);

  e.as('client@example.com');
  e.poll();
  const sent = e.fired();
  assert.deepEqual(sent.map(s => s.body.outputs.recordId.stringValues[0]), [mine.id], 'row rules hold');
  const json = JSON.parse(sent[0].body.outputs.recordJson.stringValues[0]);
  assert.equal(json.customerEmail, 'client@example.com');
  assert.ok(!('calendarEventId' in json) && !sent[0].params.payload.includes('evt-secret'), 'hidden field left out');

  e.as('owner@example.com');
  e.run(`Db.updateWhere('Users', r => { if (String(r.email).toLowerCase() !== 'client@example.com') return false; r.active = false; })`);
  e.run('Auth.invalidate()');
  e.add('Appointments', appt('client@example.com'));
  e.as('client@example.com');
  e.poll();
  assert.equal(e.fired().length, 1, 'no role → nothing sent');
  assert.match(e.sub('trig-C').lastError, /No role/);
});

test('the hourly trigger: one per person, runs only from that trigger, removed with the last flow; repeats are safe', () => {
  const e = env();
  e.manage(on('trig-A', 'Customers'));
  e.manage(on('trig-B', 'Tasks'));
  assert.equal(e.pollTriggers().length, 1, 'one trigger per person ("one trigger of each type", documented)');

  e.user('editor@example.com', 'editor');
  e.as('editor@example.com');
  e.manage(on('trig-E', 'Customers'));
  assert.equal(e.pollTriggers('editor@example.com').length, 1);
  assert.equal(e.sub('trig-A'), null, 'User Properties are per person');
  e.as('owner@example.com');
  assert.equal(e.sub('trig-E'), null);

  e.add('Customers', customer(1));
  const editorsTrigger = e.pollTriggers('editor@example.com')[0].id;
  for (const ev of ['undefined', '{}', '{ triggerUid: "nope" }', `{ triggerUid: '${editorsTrigger}' }`]) {
    e.run('studioStartersPoll(' + ev + ')'); // e.g. google.script.run from a page: not this person's trigger
  }
  assert.equal(e.state.fetchCalls.length, 0);
  e.poll();
  assert.equal(e.state.fetchCalls.length, 1);

  e.manage(on('trig-A', 'Customers')); // Studio repeats the creation: the cursor stays
  assert.equal(e.sub('trig-A').sent, 1);
  e.manage(off('trig-A'));
  e.manage(off('trig-A')); // repeated deletion succeeds (documented requirement)
  e.manage(off('never-existed'));
  assert.equal(e.pollTriggers().length, 1, 'trig-B still needs it');
  e.manage(off('trig-B'));
  assert.equal(e.pollTriggers().length, 0);
  assert.equal(e.pollTriggers('editor@example.com').length, 1, 'other people keep theirs');
});

test('limits: at most 50 events per run (the rest next hour, in order); 20 flows per person; no trigger → no subscription', () => {
  const e = env();
  e.manage(on('trig-A', 'Customers'));
  const rows = e.json(`Db.createMany('Customers', ${JSON.stringify(Array.from({ length: 60 }, (_, i) => customer(i)))}, Auth.context())`);
  e.poll();
  assert.equal(e.state.fetchCalls.length, 50);
  e.poll();
  assert.deepEqual(e.fired().map(s => s.body.outputs.recordId.stringValues[0]), rows.map(r => r.id), 'same-time records keep sheet order');

  for (let i = 0; i < 19; i++) e.manage(on('trig-' + i, 'Tasks'));
  assert.throws(() => e.manage(on('trig-21', 'Tasks')), /already have 20 flows/);

  e.user('busy@example.com', 'editor');
  e.as('busy@example.com');
  for (let i = 0; i < 20; i++) e.run(`ScriptApp.newTrigger('runJobs').timeBased().everyMinutes(5).create()`);
  assert.throws(() => e.manage(on('trig-X', 'Customers')), /Could not create the hourly check/);
  assert.equal(e.sub('trig-X'), null, 'not left half set up');
});
