// Automations (shared/kit/core/Triggers.gs, routes automations.* in Api.gs, panel shared/ui/automations.js): every
// kit app runs its daily, weekly and monthly jobs inside ONE hourly trigger, and an admin turns them on and off, times
// them and runs them from the web app. Checked on each app's own in-memory Google fakes, with the clock fixed where
// the hour matters: local verification, not a live deployment (Google's real trigger timing and quotas are not run).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
const J = JSON.stringify;

/** The app's code on its own fakes, set up, with a clock that the test moves (UTC milliseconds). */
async function copyOf(app, { at = Date.UTC(2026, 10, 19, 4, 30) } = {}) {
  const dir = path.join(REPO_ROOT, app.path);
  const { loadGs } = await import(pathToFileURL(path.join(dir, 'tests', 'lib', 'load-gs.mjs')).href);
  let user = 'owner@example.com';
  let now = at;
  const env = loadGs([path.join(dir, 'src', 'Code.gs')], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return now; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  env.ctx.Date = FixedDate;
  env.state.htmlFiles = new Set(['Index']);
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  return {
    env, api,
    as: (u) => { user = u; },
    at: (ms) => { now = ms; },
    get: (code) => JSON.parse(J(env.run(code)))
  };
}

/** India is UTC+5:30: the UTC instant of a business hour on a day of November 2026. */
const ist = (day, hour, minute = 10) => Date.UTC(2026, 10, day, hour, minute) - 5.5 * 3600000;

test('every kit app: Set up the app installs one hourly trigger for all its scheduled jobs and removes the daily ones they had', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const c = await copyOf(app);
    const jobs = c.get("Triggers.allSpecs_().filter(s => (s.type === 'daily' || s.type === 'weekly') && typeof globalThis[s.handler] === 'function').map(s => s.handler)");
    // A copy set up before automations: a daily trigger per job, and the old clean-up.
    for (const h of jobs.concat(['dailyMaintenance'])) c.env.run(`ScriptApp.newTrigger(${J(h)}).timeBased().everyDays(1).atHour(8).create()`);
    const out = c.get('setupApp()');
    const handlers = c.get('ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction())').sort();
    const want = c.get('Triggers.triggerSpecs_().map(s => s.handler)').sort();
    if (J(handlers) !== J(want)) problems.push(`${id}: triggers after setup ${J(handlers)}, expected ${J(want)}`);
    if (handlers.filter((h) => h === 'runAutomations').length !== 1) problems.push(`${id}: not exactly one runAutomations trigger`);
    const left = handlers.filter((h) => jobs.includes(h) || h === 'dailyMaintenance');
    if (left.length) problems.push(`${id}: old daily triggers left: ${left.join(', ')}`);
    const inside = c.get('Automations.handlers_()');
    const lost = jobs.filter((h) => !inside.includes(h));
    if (lost.length) problems.push(`${id}: jobs that no longer run at all: ${lost.join(', ')}`);
    if (!(out.automations >= 2) || out.triggerError) problems.push(`${id}: setupApp reported ${J(out)}`);
    if (c.get('Automations.scheduler_().on') !== true) problems.push(`${id}: automations are not on after setup`);
    c.env.run('setupApp()');
    if (c.get('ScriptApp.getProjectTriggers().length') !== want.length) problems.push(`${id}: running setup twice changed the trigger count`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('every kit app: the automations are for admins only; an editor or a visitor is refused every route', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const c = await copyOf(app);
    const list = c.api('automations.list');
    if (!list.ok) { problems.push(`${id}: admin cannot list: ${J(list.error)}`); continue; }
    const ids = list.data.automations.map((a) => a.id);
    if (ids[0] !== 'housekeeping') problems.push(`${id}: housekeeping is not listed first`);
    if (ids.length !== new Set(ids).size) problems.push(`${id}: two automations share an id`);
    if (!list.data.limits || list.data.limits.triggersMax !== 20 || list.data.limits.runMaxMinutes !== 6) problems.push(`${id}: Google's limits are missing`);
    for (const a of list.data.automations) {
      if (!a.title || !a.when) problems.push(`${id}: ${a.id} has no title or schedule text`);
      if (a.audience === 'customers' && a.on && !/Reminder/i.test(a.title)) problems.push(`${id}: ${a.id} reaches customers and is on by default`);
    }
    for (const who of ['editor@example.com', 'visitor@example.com']) {
      c.as(who);
      for (const [action, payload] of [['automations.list'], ['automations.save', { id: ids[1], on: false }], ['automations.run', { id: ids[1] }], ['automations.scheduler', { on: false }]]) {
        const r = c.api(action, payload);
        if (r.ok || r.error.code !== 'FORBIDDEN') problems.push(`${id}: ${who} ${action} gave ${J(r.ok ? 'ok' : r.error.code)}`);
      }
    }
    c.as('owner@example.com');
    const user = ids.find((x) => x !== 'housekeeping');
    const bad = [
      [{ id: 'housekeeping', on: false }, 'VALIDATION'], [{ id: 'no-such-job', on: true }, 'NOT_FOUND'],
      [{ id: user, hour: 24 }, 'VALIDATION'], [{ id: user, hour: '' }, 'VALIDATION'], [{ id: user, hour: 7.5 }, 'VALIDATION']
    ];
    for (const [payload, code] of bad) {
      const r = c.api('automations.save', payload);
      if (r.ok || r.error.code !== code) problems.push(`${id}: save ${J(payload)} gave ${J(r.ok ? 'ok' : r.error.code)}, expected ${code}`);
    }
    const saved = c.api('automations.save', { id: user, on: false, hour: 6 });
    const row = saved.ok && saved.data.automations.find((a) => a.id === user);
    if (!row || row.on !== false || row.hour !== 6) problems.push(`${id}: saving off at 06:00 did not stick: ${J(row)}`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('every kit app: every automation runs by hand on the sample data without failing, and records what it did', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const c = await copyOf(app);
    c.env.run('seedSampleData()');
    for (const a of c.get('Automations.all_().map(a => ({ id: a.id, title: a.title }))')) {
      const r = c.api('automations.run', { id: a.id });
      if (!r.ok) { problems.push(`${id}: ${a.id}: ${J(r.error)}`); continue; }
      if (!r.data.result.ok) problems.push(`${id}: ${a.title}: ${r.data.result.summary}`);
      const row = r.data.list.automations.find((x) => x.id === a.id);
      if (!row.lastManual || row.lastManual.summary !== r.data.result.summary) problems.push(`${id}: ${a.id}: the run by hand is not recorded`);
      if (row.last) problems.push(`${id}: ${a.id}: a run by hand counted as the scheduled one`);
    }
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('watches name tables, dates and values the app really has', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const c = await copyOf(app);
    const code = fs.readFileSync(path.join(REPO_ROOT, app.path, 'src', 'Code.gs'), 'utf8');
    const watches = c.get(`Automations.all_().filter(a => a.watch).map(a => ({ id: a.id, table: a.watch.table, date: a.watch.date,
      where: a.watch.where || {}, not: a.watch.not || {}, from: a.watch.from, to: a.watch.to, line: typeof a.watch.line }))`);
    for (const w of watches) {
      const fields = c.get(`SCHEMAS[${J(w.table)}] ? SCHEMAS[${J(w.table)}].fields : null`);
      if (!fields) { problems.push(`${id}: ${w.id} watches ${w.table}, which is not a table`); continue; }
      if (!fields[w.date]) problems.push(`${id}: ${w.id}: ${w.table} has no field ${w.date}`);
      if (w.line !== 'function') problems.push(`${id}: ${w.id}: no line function`);
      if (!(Number(w.to) >= Number(w.from || 0))) problems.push(`${id}: ${w.id}: the window ${w.from}..${w.to} is empty`);
      for (const [f, values] of Object.entries({ ...w.where, ...w.not })) {
        if (!fields[f]) { problems.push(`${id}: ${w.id}: ${w.table} has no field ${f}`); continue; }
        for (const v of [].concat(values)) {
          if (typeof v !== 'string') continue;
          if (fields[f].values && !fields[f].values.includes(v)) problems.push(`${id}: ${w.id}: ${v} is not a value of ${w.table}.${f}`);
          // A status the rest of the app never writes is a typo: the watch would never find anything.
          if (code.split(`'${v}'`).length + code.split(`"${v}"`).length - 2 < 2) problems.push(`${id}: ${w.id}: "${v}" appears nowhere else in the app`);
        }
      }
    }
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('the hourly check runs a job once on its day, at or after its hour; weekly and monthly ones on their day; paused runs only housekeeping', async () => {
  const c = await copyOf(KIT_APPS.find(([id]) => id === 'tenant-lease-manager')[1], { at: ist(19, 7) });
  // Three test jobs next to the app's own: they count their runs in a global of the sandbox.
  c.env.run(`
    var RUNS_ = { d: 0, w: 0, m: 0, bad: 0 };
    var kitModulesBefore_ = kitModules_;
    kitModules_ = function () {
      return kitModulesBefore_().concat([{ name: 'test', automations: [
        { id: 't-daily', title: 'Daily', schedule: 'daily', hour: 8, run: function () { RUNS_.d++; return 'daily ran'; } },
        { id: 't-weekly', title: 'Weekly', schedule: 'weekly', day: 5, hour: 9, run: function () { RUNS_.w++; } },
        { id: 't-monthly', title: 'Monthly', schedule: 'monthly', day: 20, hour: 6, run: function () { RUNS_.m++; } },
        { id: 't-bad', title: 'Fails', schedule: 'daily', hour: 8, run: function () { RUNS_.bad++; throw new Error('sheet missing'); } },
        { id: 't-customers', title: 'Customer messages', audience: 'customers', schedule: 'daily', hour: 0, run: function () { throw new Error('must not run'); } }
      ] }]);
    };`);
  c.env.run('setupApp()');
  const runs = () => c.get('RUNS_');
  const tick = (ms) => { c.at(ms); return c.get('runAutomations()'); };

  tick(ist(19, 7, 40)); // Thursday 19 Nov, 07:40
  assert.deepEqual(runs(), { d: 0, w: 0, m: 0, bad: 0 }, 'nothing is due before its hour');
  tick(ist(19, 8, 5));
  assert.deepEqual(runs(), { d: 1, w: 0, m: 0, bad: 1 }, 'the daily ones run in their hour');
  tick(ist(19, 9, 5));
  tick(ist(19, 23, 5));
  assert.equal(runs().d, 1, 'once a day');
  assert.equal(runs().bad, 3, 'a failing job is tried 3 times in all');
  const admins = c.get("Db.all('Notifications').filter(n => n.event === 'jobFailed').map(n => n.recipient)");
  assert.deepEqual(admins, ['owner@example.com'], 'then the admins are told, once');
  const list = c.api('automations.list').data;
  const bad = list.automations.find((a) => a.id === 't-bad');
  assert.equal(bad.last.ok, false);
  assert.match(bad.last.summary, /Failed: sheet missing/);
  assert.equal(list.automations.find((a) => a.id === 't-customers').on, false, 'one that reaches customers is off until an admin turns it on');

  tick(ist(20, 8, 30)); // Friday 20 Nov: the weekly (Friday 09:00) waits for its hour; the monthly (20th 06:00) runs
  assert.deepEqual(runs(), { d: 2, w: 0, m: 1, bad: 4 });
  tick(ist(20, 9, 15));
  assert.deepEqual(runs(), { d: 2, w: 1, m: 1, bad: 5 }, 'a new day: the failing one gets its 3 tries again');
  tick(ist(21, 9, 15)); // Saturday: no weekly, no monthly
  assert.deepEqual(runs(), { d: 3, w: 1, m: 1, bad: 6 });

  // An admin moves the daily job to 18:00 and turns the failing one off.
  assert.equal(c.api('automations.save', { id: 't-daily', hour: 18 }).ok, true);
  assert.equal(c.api('automations.save', { id: 't-bad', on: false }).ok, true);
  tick(ist(22, 9, 0));
  assert.deepEqual(runs(), { d: 3, w: 1, m: 1, bad: 6 }, 'not at 09:00 any more; the one turned off never runs');
  tick(ist(22, 18, 20));
  assert.equal(runs().d, 4);

  // Paused: nothing but housekeeping. Run now still works.
  const paused = c.api('automations.scheduler', { on: false });
  assert.equal(paused.data.scheduler.on, false);
  assert.equal(paused.data.scheduler.paused, true);
  assert.equal(c.get("ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runAutomations').length"), 1, 'the trigger stays, for housekeeping');
  const r = tick(ist(23, 18, 30));
  assert.equal(r.reason, 'paused');
  assert.equal(runs().d, 4);
  assert.equal(c.get("Automations.last_({ id: 'housekeeping' }).scheduled.period"), '2026-11-23', 'housekeeping still ran');
  const byHand = c.api('automations.run', { id: 't-daily' });
  assert.equal(byHand.ok, true);
  assert.equal(byHand.data.result.summary, 'daily ran');
  assert.equal(runs().d, 5);
  assert.equal(c.api('automations.scheduler', { on: true }).data.scheduler.on, true);
  assert.equal(c.get("ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runAutomations').length"), 1, 'turning on again adds no second trigger');
});

test('a run stops starting jobs after 4 minutes, and leaves the rest for the next hourly check', async () => {
  const c = await copyOf(KIT_APPS.find(([id]) => id === 'order-manager')[1], { at: ist(19, 10) });
  c.env.run(`
    var ORDER_ = [];
    var kitModulesBefore_ = kitModules_;
    kitModules_ = function () {
      return kitModulesBefore_().concat([{ name: 'test', automations: [
        { id: 'slow', title: 'Slow', hour: 9, run: function () { ORDER_.push('slow'); __advance(5 * 60 * 1000); } },
        { id: 'later', title: 'Later', hour: 9, run: function () { ORDER_.push('later'); } }
      ] }]);
    };`);
  let now = ist(19, 10);
  c.env.ctx.__advance = (ms) => { now += ms; c.at(now); };
  c.at(now);
  c.env.run('setupApp()');
  c.get('runAutomations()');
  assert.deepEqual(c.get('ORDER_').filter((x) => x === 'slow' || x === 'later'), ['slow'], 'nothing new starts after the budget');
  now += 55 * 60 * 1000;
  c.at(now);
  c.get('runAutomations()');
  assert.deepEqual(c.get('ORDER_'), ['slow', 'later'], 'the next check runs the rest');
});

test('a watch sends the team one notification of the records in its window, once a day', async () => {
  const c = await copyOf(KIT_APPS.find(([id]) => id === 'tenant-lease-manager')[1], { at: ist(19, 10) });
  c.env.run(`
    var kitModulesBefore_ = kitModules_;
    kitModules_ = function () {
      return kitModulesBefore_().concat([{ name: 'test', automations: [{
        id: 't-watch', title: 'Leases ending soon', schedule: 'daily', hour: 9,
        watch: { table: 'Leases', date: 'leaseEndDate', from: -3, to: 30, not: { stage: ['Closed'] }, one: 'lease', many: 'leases',
          line: function (r, days, day) { return r.tenantName + ': ' + Automations.niceDay_(day) + ' (' + Automations.inDays_(days) + ')'; } }
      }] }]);
    };`);
  const lease = (tenantName, leaseEndDate, stage) => c.env.run(`Db.create('Leases', ${J({ id: 'L-' + tenantName, propertyId: 'p', propertyName: 'Flat', tenantName, leaseStartDate: '2026-01-01', leaseEndDate, monthlyRent: 1000, stage })})`);
  lease('Asha', '2027-01-01', 'Active');            // too far (43 days)
  lease('Bala', '2026-11-17', 'Active');            // 2 days ago
  lease('Chitra', '2026-11-10', 'Active');          // too long ago (9 days)
  lease('Dev', '2026-11-20', 'Closed');             // left out by its stage
  lease('Esha', '2026-01-01', 'Active');
  // Sheets turns a typed date into a Date cell: Esha's is midnight of 25 November in India.
  c.env.run("var s = getSpreadsheet_().getSheetByName('Leases'); s.getRange(6, s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].indexOf('leaseEndDate') + 1).setValue(new Date(Date.UTC(2026, 10, 24, 18, 30))); Db.invalidate_('Leases');");
  const r = c.api('automations.run', { id: 't-watch' });
  assert.equal(r.ok, true, J(r.error));
  assert.equal(r.data.result.summary, '2 leases: sent to 2 people', 'Bala (2 days ago) and Esha (in 6 days); the closed one and the far ones are left out');
  const note = c.get("Db.all('Notifications').filter(n => n.recipient === 'editor@example.com').pop()");
  assert.equal(note.title, 'Leases ending soon (2)');
  assert.equal(note.body, 'Bala: 17 Nov (2 days ago)\nEsha: 25 Nov (in 6 days)', 'soonest first');
  assert.equal(c.api('automations.run', { id: 't-watch' }).data.result.summary, '2 leases: already sent today');
});
