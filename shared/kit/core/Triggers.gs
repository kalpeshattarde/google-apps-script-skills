/**
 * Triggers.gs — declare triggers once, install them idempotently; and the automations the hourly one runs.
 *
 * Verified behaviour (developers.google.com, checked 2026-10-17):
 *  - 20 triggers per user per script.
 *  - everyMinutes(n): n must be 1, 5, 10, 15 or 30.
 *  - atHour(h) runs at a randomized time within that hour (consistent day
 *    to day); nearMinute(m) is ±15 minutes. Default zone = script time zone
 *    (appsscript.json), not UTC.
 *  - Installable triggers run as the account that created them, and an
 *    account cannot see triggers created by another account. Install from
 *    ONE "service" account, or each editor who runs installAll gets copies.
 *  - Script edits/API writes do not fire onEdit; only human edits do.
 *  - Triggers total runtime: 90 min/day consumer, 6 h/day Workspace.
 *
 * Every daily, weekly and monthly job of an app runs inside ONE hourly trigger, runAutomations (Automations,
 * below), so an app needs one trigger however many jobs it has (plus runJobs and processInbox where those modules
 * are part of it).
 */
const TRIGGER_SPECS = [
  { handler: 'runJobs', type: 'minutes', every: 5 },
  { handler: 'processInbox', type: 'minutes', every: 5 },
  { handler: 'runAutomations', type: 'hours', every: 1 }
  // { handler: 'onFormSubmitInstalled', type: 'formSubmit' },
  // { handler: 'onEditInstalled', type: 'edit' },
  // { handler: 'onOpenInstalled', type: 'open' },
  // A daily, weekly or monthly job is a feature module's automation (see Automations), not a trigger of its own.
];

const ALLOWED_MINUTES = [1, 5, 10, 15, 30];

const Triggers = {
  /**
   * Installs this account's triggers (triggerSpecs_): removes its triggers for every handler the app manages,
   * including the daily ones jobs had before they ran inside runAutomations, and creates them again. Google's 20
   * triggers per person per app are checked first, so a refusal changes nothing. Safe to run repeatedly.
   */
  installAll: function () {
    const specs = this.triggerSpecs_();
    specs.forEach(spec => { if (spec.type === 'minutes' && ALLOWED_MINUTES.indexOf(spec.every) === -1) throw new AppError('CONFIG', 'everyMinutes must be one of ' + ALLOWED_MINUTES.join(', ') + ' (' + spec.handler + ')'); });
    const managed = this.managedHandlers_();
    const existing = ScriptApp.getProjectTriggers();
    const replaced = existing.filter(t => managed.indexOf(t.getHandlerFunction()) !== -1);
    if (existing.length - replaced.length + specs.length > 20) {
      throw new AppError('CONFIG', 'Installing would exceed 20 triggers for this account. Remove unused triggers first.');
    }
    replaced.forEach(t => ScriptApp.deleteTrigger(t));
    specs.forEach(spec => this.create_(spec));
    const skipped = this.allSpecs_().filter(s => !this.has_(s.handler)).map(s => s.handler);
    Log.info('triggers', 'Installed ' + specs.length + ' trigger' + (specs.length === 1 ? '' : 's'), skipped.length ? { skippedMissingHandlers: skipped } : undefined);
    return this.list();
  },

  /** TRIGGER_SPECS plus the triggers of included feature modules (kitModules_ in Config.gs). */
  allSpecs_: function () {
    const out = TRIGGER_SPECS.slice();
    kitModules_().forEach(m => (m.triggers || []).forEach(s => { if (!out.some(x => x.handler === s.handler)) out.push(s); }));
    return out;
  },

  /**
   * The schedule: specs whose handler function exists in this project. A trigger for a function that is not there
   * (e.g. runJobs without Jobs.gs) would fail on every run, so it is not installed. Top-level function declarations
   * are properties of the global object in Apps Script's V8 runtime. A module's daily or weekly job is part of the
   * schedule, but runs inside runAutomations (triggerSpecs_ leaves it out).
   */
  specs_: function () {
    return this.allSpecs_().filter(s => this.has_(s.handler));
  },

  /** The triggers to create: the schedule without the jobs that run inside runAutomations. */
  triggerSpecs_: function () {
    const inside = this.has_('runAutomations') ? Automations.handlers_() : [];
    return this.specs_().filter(s => inside.indexOf(s.handler) === -1);
  },

  /** Every handler this app's triggers may name, today's and earlier ones: installAll replaces them. */
  managedHandlers_: function () {
    const out = this.allSpecs_().map(s => s.handler).concat(AUTOMATION_HOUSEKEEPING);
    Automations.handlers_().forEach(h => { if (out.indexOf(h) === -1) out.push(h); });
    return out;
  },

  has_: function (handler) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    return typeof g[handler] === 'function';
  },

  /** Removes every trigger this account owns for this project. */
  removeAll: function () {
    ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
    return [];
  },

  /** Summary for the automation control center UI (current account only). */
  list: function () {
    const specs = this.allSpecs_();
    const inside = Automations.handlers_();
    return ScriptApp.getProjectTriggers().map(t => {
      const handler = t.getHandlerFunction();
      const spec = specs.filter(s => s.handler === handler)[0] || null;
      return {
        id: t.getUniqueId(),
        handler: handler,
        eventType: String(t.getEventType()),
        source: String(t.getTriggerSource()),
        schedule: inside.indexOf(handler) !== -1 ? 'An older trigger: this job runs inside the hourly automations now (Set up the app removes it)'
          : spec ? this.describe_(spec) : 'Not in TRIGGER_SPECS (created elsewhere)'
      };
    });
  },

  create_: function (spec) {
    const b = ScriptApp.newTrigger(spec.handler);
    switch (spec.type) {
      case 'minutes':
        if (ALLOWED_MINUTES.indexOf(spec.every) === -1) throw new AppError('CONFIG', 'everyMinutes must be one of ' + ALLOWED_MINUTES.join(', '));
        return b.timeBased().everyMinutes(spec.every).create();
      case 'hours':
        return b.timeBased().everyHours(spec.every || 1).create();
      case 'daily': {
        const t = b.timeBased().everyDays(spec.every || 1).atHour(spec.atHour || 0);
        if (spec.nearMinute !== undefined) t.nearMinute(spec.nearMinute);
        return (spec.timeZone ? t.inTimezone(spec.timeZone) : t).create();
      }
      case 'weekly': {
        const t = b.timeBased().onWeekDay(ScriptApp.WeekDay[spec.weekDay || 'MONDAY']).atHour(spec.atHour || 0);
        return (spec.timeZone ? t.inTimezone(spec.timeZone) : t).create();
      }
      case 'edit':
        return b.forSpreadsheet(getSpreadsheet_()).onEdit().create();
      case 'change':
        return b.forSpreadsheet(getSpreadsheet_()).onChange().create();
      case 'open':
        return b.forSpreadsheet(getSpreadsheet_()).onOpen().create();
      case 'formSubmit':
        // Spreadsheet-bound form submit (the form must link to this spreadsheet).
        return b.forSpreadsheet(getSpreadsheet_()).onFormSubmit().create();
      default:
        throw new AppError('CONFIG', 'Unknown trigger type "' + spec.type + '".');
    }
  },

  describe_: function (s) {
    switch (s.type) {
      case 'minutes': return 'Every ' + s.every + ' min';
      case 'hours': return 'Every ' + (s.every || 1) + ' h';
      case 'daily': return 'Daily, ' + (s.atHour || 0) + ':00–' + (s.atHour || 0) + ':59 (' + (s.timeZone || tz_()) + ')';
      case 'weekly': return 'Weekly on ' + (s.weekDay || 'MONDAY') + ', ' + (s.atHour || 0) + ':00–' + (s.atHour || 0) + ':59';
      default: return 'On ' + s.type;
    }
  }
};

/** Menu / editor entry point. */
function installTriggers() {
  requireOwnerOrAdmin_();
  return Triggers.installAll();
}

/**
 * Guard for the editor and menu entry points (setupDatabase, seedSampleData, installTriggers).
 * Every top-level function without a trailing "_" can also be called from any page this
 * project serves (google.script.run), so a web-app visitor could otherwise run them, and in an
 * "execute as me" web app they would run with the owner's permissions.
 * Allowed: the account the script runs as (the owner in the editor or the spreadsheet menu,
 * where both Session users are the same person), or a signed-in admin.
 */
function requireOwnerOrAdmin_() {
  const caller = Auth.email_();
  if (caller && caller === effectiveEmail_()) return;
  if (caller && Auth.roleFor(caller) === 'admin') return;
  throw new AppError('FORBIDDEN', 'Only the app owner or an admin can run this.');
}

/** The account the script runs as ('' when Google does not say). */
function effectiveEmail_() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

/** Daily housekeeping: trims old finished jobs and processed inbox rows. */
function dailyMaintenance() {
  const started = Date.now();
  try {
    usagePrune_(7);
    // Jobs.gs and Webhook.gs are optional modules.
    if (typeof JOBS_HEADERS !== 'undefined') {
      pruneSheetRows_(APP.JOBS_SHEET, JOBS_HEADERS, 'status', [JOB_STATUS.DONE, JOB_STATUS.FAILED, JOB_STATUS.CANCELLED], 'updatedAt', 30);
    }
    // processInbox addresses rows by position while it holds its lease; never shift rows under it.
    if (typeof INBOX_HEADERS !== 'undefined' && !isLeaseActive_('inbox')) {
      pruneSheetRows_(APP.INBOX_SHEET, INBOX_HEADERS, 'status', ['DONE', 'DUPLICATE', 'IGNORED'], 'receivedAt', 14);
    }
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Deletes rows whose status is in `statuses` and whose date column is older
 * than `days`, by rewriting the kept rows in one block (no per-row deletes).
 */
function pruneSheetRows_(sheetName, headers, statusField, statuses, dateField, days) {
  Db.withLock_(() => {
    const sheet = getSpreadsheet_().getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return;
    const cutoff = Date.now() - days * 86400000;
    const si = headers.indexOf(statusField);
    const di = headers.indexOf(dateField);
    const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length);
    const rows = range.getValues();
    const keep = rows.filter(r => {
      const d = r[di] instanceof Date ? r[di].getTime() : new Date(r[di]).getTime();
      return statuses.indexOf(r[si]) === -1 || !(d < cutoff);
    });
    if (keep.length === rows.length) return;
    range.clearContent();
    if (keep.length) sheet.getRange(2, 1, keep.length, headers.length).setValues(keep.map(r => r.map(sanitizeCellValue_)));
    Log.info('maintenance', 'Pruned ' + (rows.length - keep.length) + ' rows from ' + sheetName);
  });
}

// ------------------------------------------------------------------ automations

/**
 * Automations: the jobs an app does by itself (a morning briefing, this month's rent, reminders…), which an admin
 * turns on and off, times and runs from the web app (page script shared/ui/automations.js; routes automations.* in
 * Api.gs, admin only). All of them run inside ONE hourly trigger, runAutomations: turning more of them on never
 * uses more of Google's 20 triggers per person per app.
 *
 * Where they come from (resolved at call time, so file order does not matter):
 *  - the product's APP_AUTOMATIONS (its own section, AppAutomations.gs, like APP_ROUTES), then a feature module's
 *    `automations`, each a list of [{
 *      id, title, description,
 *      schedule: 'hourly' | 'daily' | 'weekly' | 'monthly'; hour: 0–23 in the business time zone;
 *      day: weekly 1 (Monday) … 7 (Sunday), monthly 1–28;
 *      audience: 'team' (the default) | 'customers' (it sends messages to customers) | 'data' (it changes records);
 *      on: the default (true, but false for audience 'customers': an admin turns those on);
 *      and what it does, one of: run: function () { … return what happened } (called without `this`);
 *      handler: 'publicFunctionName'; watch: { … } (records whose date is coming up or has gone by, sent to the
 *      team as one notification: see watch_) }];
 *  - a feature module's daily or weekly `triggers` (the older way): each one runs here as an automation, unless an
 *    automation names its handler;
 *  - housekeeping (the framework's daily clean-up), always on.
 * An admin's choices are kept in the Script Property AUTOMATION_<id> ({on, hour, day}) and the last runs in
 * AUTOMATION_LAST_<id>; the Script Property AUTOMATIONS = off pauses them all but housekeeping.
 * Due: on its day (every day; its weekday; its day of the month) at or after its hour, once; hourly ones once an
 * hour. One that failed is tried again at the next checks, 3 times in all, then the admins are told. None starts
 * after 4 of the 6 minutes Google allows one run: the rest run at the next check.
 */
const AUTOMATION_HOUSEKEEPING = ['dailyMaintenance', 'pruneSessions', 'pruneNotifications'];
const AUTOMATION_BUDGET_MS = 4 * 60 * 1000;
const AUTOMATION_TRIES = 3;
const AUTOMATION_WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const AUTOMATION_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const Automations = {
  /** Every automation of this app, housekeeping first (what each one is; an admin's choices are in settings_). */
  all_: function () {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const out = [this.define_({
      id: 'housekeeping', system: true, title: 'Housekeeping', audience: 'data', schedule: 'daily', hour: 3,
      description: 'Removes ended sign-in sessions, old read notifications and old usage counts. Always on.',
      handlers: AUTOMATION_HOUSEKEEPING.filter(h => typeof g[h] === 'function')
    })];
    const named = {};
    const mods = kitModules_();
    const declared = [typeof APP_AUTOMATIONS !== 'undefined' && Array.isArray(APP_AUTOMATIONS) ? APP_AUTOMATIONS : []]
      .concat(mods.map(m => m.automations || []));
    declared.forEach(list => list.forEach(a => {
      if (!a || !a.id || out.some(x => x.id === String(a.id))) return;
      out.push(this.define_(a));
      if (a.handler) named[a.handler] = true;
    }));
    mods.forEach(m => (m.triggers || []).forEach(s => {
      if ((s.type !== 'daily' && s.type !== 'weekly') || named[s.handler] || AUTOMATION_HOUSEKEEPING.indexOf(s.handler) !== -1) return;
      if (typeof g[s.handler] !== 'function') return;
      named[s.handler] = true;
      const weekDay = String(s.weekDay || 'MONDAY');
      out.push(this.define_({
        id: s.handler.replace(/_$/, ''), handler: s.handler, title: this.titleFor_(s.handler), schedule: s.type, hour: s.atHour,
        day: s.type === 'weekly' ? AUTOMATION_WEEKDAYS.indexOf(weekDay.charAt(0) + weekDay.slice(1).toLowerCase()) : undefined
      }));
    }));
    return out;
  },

  /** The public functions that run inside runAutomations (so they need no trigger of their own). */
  handlers_: function () {
    return this.all_().reduce((acc, a) => acc.concat(a.handlers), []);
  },

  define_: function (a) {
    const schedule = ['hourly', 'daily', 'weekly', 'monthly'].indexOf(a.schedule) !== -1 ? a.schedule : 'daily';
    const audience = ['team', 'customers', 'data'].indexOf(a.audience) !== -1 ? a.audience : 'team';
    return {
      id: String(a.id),
      title: String(a.title || a.id),
      description: String(a.description || ''),
      schedule: schedule,
      audience: audience,
      system: !!a.system,
      hour: this.int_(a.hour, 0, 23, 8),
      day: schedule === 'weekly' ? this.int_(a.day, 1, 7, 1) : schedule === 'monthly' ? this.int_(a.day, 1, 28, 1) : null,
      on: a.on === undefined ? audience !== 'customers' : !!a.on,
      run: typeof a.run === 'function' ? a.run : null,
      watch: a.watch && typeof a.watch === 'object' ? a.watch : null,
      handlers: a.handlers ? a.handlers.slice() : (a.handler ? [a.handler] : [])
    };
  },

  int_: function (v, min, max, fallback) {
    const n = Number(v);
    return v !== null && v !== undefined && v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  },

  titleFor_: function (handler) {
    const known = {
      appointmentReminders: 'Appointment reminders', invoiceOverdueReminders: 'Overdue invoice reminders',
      markOverduePayments: 'Mark overdue payments', enquiryFollowupReminders: 'Enquiry follow-up reminders',
      leadFollowupReminders: 'Lead follow-up reminders'
    };
    if (known[handler]) return known[handler];
    if (/DailyDigest_?$/.test(handler)) return 'Morning briefing';
    return String(handler).replace(/_$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, c => c.toUpperCase());
  },

  /** An admin's choices for one automation, over its defaults. */
  settings_: function (a) {
    const saved = a.system ? {} : (safeJsonParse_(PropertiesService.getScriptProperties().getProperty('AUTOMATION_' + a.id), {}) || {});
    return {
      on: a.system ? true : (typeof saved.on === 'boolean' ? saved.on : a.on),
      hour: this.int_(saved.hour, 0, 23, a.hour),
      day: a.day === null ? null : this.int_(saved.day, 1, a.schedule === 'weekly' ? 7 : 28, a.day)
    };
  },

  last_: function (a) {
    return safeJsonParse_(PropertiesService.getScriptProperties().getProperty('AUTOMATION_LAST_' + a.id), {}) || {};
  },

  paused_: function () {
    return String(PropertiesService.getScriptProperties().getProperty('AUTOMATIONS') || 'on').trim().toLowerCase() === 'off';
  },

  /** This hour, in the business's time zone. */
  now_: function () {
    const d = new Date();
    const day = Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
    const hour = Number(Utilities.formatDate(d, tz_(), 'HH'));
    const p = day.split('-').map(Number);
    const sundayFirst = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
    return {
      day: day, hour: hour, slot: day + ' ' + (hour < 10 ? '0' : '') + hour,
      weekday: sundayFirst === 0 ? 7 : sundayFirst, dom: p[2], daysInMonth: new Date(Date.UTC(p[0], p[1], 0)).getUTCDate()
    };
  },

  /** Is this its day and hour (not yet asking whether it already ran)? */
  onTime_: function (a, s, now) {
    if (a.schedule === 'hourly') return true;
    if (now.hour < s.hour) return false;
    if (a.schedule === 'weekly') return now.weekday === s.day;
    if (a.schedule === 'monthly') return now.dom === Math.min(s.day, now.daysInMonth);
    return true;
  },

  /** Due at this check: on, on time, and not done this period (a failed run is tried again, 3 times in all). */
  isDue_: function (a, s, now, last) {
    if (!s.on || !this.onTime_(a, s, now)) return false;
    const period = a.schedule === 'hourly' ? now.slot : now.day;
    if (!last || last.period !== period) return true;
    return last.ok === false && (Number(last.tries) || 1) < AUTOMATION_TRIES;
  },

  /** The hourly run: every automation that is due, within the run's time budget and the day's trigger allowance. */
  runDue_: function () {
    if (!acquireLease_('AUTOMATIONS_RUN', 10 * 60 * 1000)) return { ran: 0, reason: 'busy' };
    const started = Date.now();
    const out = { ran: 0, reason: '' };
    try {
      PropertiesService.getScriptProperties().setProperty('AUTOMATIONS_LAST_CHECK', new Date().toISOString());
      const paused = this.paused_();
      const now = this.now_();
      const runtime = this.runtime_();
      const list = this.all_();
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (paused && !a.system) continue;
        if (!this.isDue_(a, this.settings_(a), now, this.last_(a).scheduled)) continue;
        if (Date.now() - started > AUTOMATION_BUDGET_MS) { out.reason = 'time_budget'; break; } // the rest run at the next check
        if (!a.system && runtime.limitMs - runtime.usedMs - (Date.now() - started) < 5 * 60 * 1000) {
          out.reason = 'daily_runtime'; // the day's allowance is nearly used: keep the rest for housekeeping
          continue;
        }
        this.runOne_(a, 'schedule', now);
        out.ran++;
      }
      if (paused && !out.reason) out.reason = 'paused';
    } finally {
      releaseLease_('AUTOMATIONS_RUN');
    }
    return out;
  },

  runOne_: function (a, by, now) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const slot = by === 'schedule' ? 'scheduled' : 'manual';
    const period = a.schedule === 'hourly' ? now.slot : now.day;
    const prev = this.last_(a)[slot];
    const rec = { by: by, at: new Date().toISOString(), period: period, ok: true, summary: '', tries: 1, ms: 0 };
    if (by === 'schedule' && prev && prev.period === period && prev.ok === false) rec.tries = (Number(prev.tries) || 1) + 1;
    const t0 = Date.now();
    this.cache_ = {}; // lookup_ reads each table once per automation run
    try {
      let result;
      if (a.watch) result = this.watch_(a);
      else if (a.run) result = a.run.call(null);
      else a.handlers.forEach(h => { if (typeof g[h] === 'function') result = g[h](); });
      rec.summary = this.summarize_(result);
    } catch (e) {
      rec.ok = false;
      rec.summary = 'Failed: ' + String(e && e.message || e).slice(0, 200);
      try { Log.error('automations', a.title + ' failed', e); } catch (_) { /* nowhere to log */ }
    }
    rec.ms = Date.now() - t0;
    const last = this.last_(a); // read again: the job itself may have taken a while
    last[slot] = rec;
    PropertiesService.getScriptProperties().setProperty('AUTOMATION_LAST_' + a.id, JSON.stringify(last));
    if (by === 'schedule' && !rec.ok && rec.tries >= AUTOMATION_TRIES) this.tellAdmins_(a, rec);
    return rec;
  },

  /** After the last try: every active admin gets an in-app notification (and an e-mail, as they chose). */
  tellAdmins_: function (a, rec) {
    try {
      const admins = Db.all('Users').filter(u => u.active === true && u.role === 'admin').map(u => u.email);
      if (!admins.length && effectiveEmail_()) admins.push(effectiveEmail_()); // nobody in _Users yet: the owner
      admins.forEach(email => {
        NotificationsModule.notify(email, 'jobFailed', { title: 'Automation "' + a.title + '" did not run', kind: 'danger', body: rec.summary + '\nIt runs again at its next time. Automations (⚡ at the top of the app) shows its last runs.' });
      });
    } catch (e) {
      try { Log.warn('automations', 'Admins not told about a failed automation', { automation: a.id, error: String(e && e.message || e).slice(0, 200) }); } catch (_) { /* nowhere to log */ }
    }
  },

  /** One line for the panel from what an automation returned. */
  summarize_: function (r) {
    if (r === null || r === undefined) return 'Done';
    if (typeof r === 'string') return r.slice(0, 200) || 'Done';
    if (typeof r === 'number') return String(r) + ' done';
    if (typeof r === 'object') {
      if (typeof r.summary === 'string' && r.summary) return r.summary.slice(0, 200);
      if (r.reason === 'already_sent_today') return 'Already sent today';
      if (r.reason === 'nothing_to_do') return 'Nothing to report';
      if (r.reason === 'busy' || r.reason === 'already_running') return 'Skipped: another run was in progress';
      if (typeof r.sent === 'number') return r.sent ? 'Sent to ' + r.sent + (r.sent === 1 ? ' person' : ' people') : 'Nobody to send to';
      if (typeof r.count === 'number') return r.count + ' done';
    }
    return 'Done';
  },

  at_: function (hour) {
    return (hour < 10 ? '0' : '') + hour + ':00';
  },

  when_: function (a, s) {
    if (a.schedule === 'hourly') return 'Every hour';
    if (a.schedule === 'weekly') return 'Every ' + AUTOMATION_WEEKDAYS[s.day] + ' at ' + this.at_(s.hour);
    if (a.schedule === 'monthly') return 'On day ' + s.day + ' of every month at ' + this.at_(s.hour);
    return 'Every day at ' + this.at_(s.hour);
  },

  /** When it runs next by itself, in words ('' when it is off or automations are paused). */
  next_: function (a, s, now, last, running) {
    if (!s.on || !running) return '';
    if (a.schedule === 'hourly' || this.isDue_(a, s, now, last)) return 'Next: at the next hourly check';
    for (let i = 0; i <= 62; i++) {
      const day = this.addDays_(now.day, i);
      const p = day.split('-').map(Number);
      const wd = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() || 7;
      const dim = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
      const fits = a.schedule === 'weekly' ? wd === s.day : a.schedule === 'monthly' ? p[2] === Math.min(s.day, dim) : true;
      if (!fits) continue;
      if (i === 0 && (now.hour >= s.hour || (last && last.period === now.day))) continue; // today's is done or past
      const name = i === 0 ? 'today' : i === 1 ? 'tomorrow' : AUTOMATION_WEEKDAYS[wd].slice(0, 3) + ' ' + this.niceDay_(day);
      return 'Next: ' + name + ', between ' + this.at_(s.hour) + ' and ' + this.at_((s.hour + 1) % 24);
    }
    return '';
  },

  /**
   * This app's trigger run time today, against the daily allowance. Google says no more than which account it is,
   * and a free Google account can have any e-mail address, so the smaller allowance (90 minutes; Workspace: 6 hours)
   * is assumed for everyone: an app of this size never needs more.
   */
  runtime_: function () {
    return { usedMs: usageGet_('TRIGGER_MS'), limitMs: 90 * 60 * 1000 };
  },

  /** Google's limits for the account the automations run as (they are per account, shared by all its apps). */
  limits_: function () {
    const runtime = this.runtime_();
    let triggers = 0;
    try { triggers = ScriptApp.getProjectTriggers().length; } catch (e) { /* not authorised yet */ }
    let emailsLeft = null;
    try { emailsLeft = MailApp.getRemainingDailyQuota(); } catch (e) { /* not authorised yet */ }
    return {
      gmail: /@(gmail|googlemail)\.com$/.test(effectiveEmail_()),
      triggersUsed: triggers,
      triggersMax: 20,
      runtimeUsedMs: runtime.usedMs,
      runtimeLimitMs: runtime.limitMs,
      emailsLeft: emailsLeft,
      runMaxMinutes: 6
    };
  },

  /**
   * Is the hourly check running? installed: this account has the runAutomations trigger, or a check ran in the last
   * 3 hours (the trigger may be another admin's: Google shows each account only its own triggers).
   */
  scheduler_: function () {
    const props = PropertiesService.getScriptProperties();
    let mine = false;
    try { mine = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'runAutomations'); } catch (e) { /* not authorised yet */ }
    const lastCheck = props.getProperty('AUTOMATIONS_LAST_CHECK') || '';
    const t = lastCheck ? new Date(lastCheck).getTime() : 0;
    const installed = mine || (t > 0 && Date.now() - t < 3 * 3600000);
    const paused = this.paused_();
    return { on: installed && !paused, installed: installed, paused: paused, lastCheck: lastCheck };
  },

  /** For the panel (route automations.list, admin). */
  list: function () {
    const now = this.now_();
    const scheduler = this.scheduler_();
    return {
      timeZone: tz_(),
      scheduler: scheduler,
      automations: this.all_().map(a => {
        const s = this.settings_(a);
        const last = this.last_(a);
        return {
          id: a.id, title: a.title, description: a.description, schedule: a.schedule, audience: a.audience, system: a.system,
          on: s.on, hour: s.hour, day: s.day, when: this.when_(a, s),
          next: this.next_(a, s, now, last.scheduled, scheduler.installed && (!scheduler.paused || a.system)),
          last: last.scheduled || null, lastManual: last.manual || null
        };
      }),
      limits: this.limits_()
    };
  },

  find_: function (p) {
    const a = this.all_().filter(x => x.id === String(p && p.id))[0];
    if (!a) throw new AppError('NOT_FOUND', 'Unknown automation.');
    return a;
  },

  /** Turns one on or off, or changes its hour or day (route automations.save, admin). */
  save: function (p) {
    const a = this.find_(p);
    if (a.system) throw new AppError('VALIDATION', a.title + ' is always on.');
    const next = this.settings_(a);
    if (p.on !== undefined) next.on = p.on === true || p.on === 'true';
    if (p.hour !== undefined) {
      const h = Number(p.hour);
      if (!(p.hour !== null && p.hour !== '' && Number.isInteger(h) && h >= 0 && h <= 23)) throw new AppError('VALIDATION', 'Choose an hour from 0 to 23.', { hour: 'Invalid' });
      next.hour = h;
    }
    if (p.day !== undefined && a.day !== null) {
      const d = Number(p.day);
      const max = a.schedule === 'weekly' ? 7 : 28;
      if (!(p.day !== null && p.day !== '' && Number.isInteger(d) && d >= 1 && d <= max)) {
        throw new AppError('VALIDATION', a.schedule === 'weekly' ? 'Choose a day of the week.' : 'Choose a day of the month from 1 to 28.', { day: 'Invalid' });
      }
      next.day = d;
    }
    PropertiesService.getScriptProperties().setProperty('AUTOMATION_' + a.id, JSON.stringify({ on: next.on, hour: next.hour, day: next.day }));
    return this.list();
  },

  /** Runs one now, whatever its schedule (route automations.run, admin). Recorded apart from its scheduled runs. */
  runNow: function (p) {
    const a = this.find_(p);
    const result = this.runOne_(a, 'manual', this.now_());
    return { result: result, list: this.list() };
  },

  /**
   * Automations on or off (route automations.scheduler, admin). On: installs the hourly trigger for this account
   * when no check is running (removing the triggers jobs had of their own before, so they no longer count against
   * the 20), and resumes. Off: pauses every automation but housekeeping; the trigger stays, for housekeeping.
   */
  setScheduler: function (p) {
    const on = !(p && (p.on === false || p.on === 'false'));
    const props = PropertiesService.getScriptProperties();
    if (on && !this.scheduler_().installed) {
      const existing = ScriptApp.getProjectTriggers();
      const moved = this.handlers_();
      const old = existing.filter(t => moved.indexOf(t.getHandlerFunction()) !== -1);
      if (existing.length - old.length >= 20) {
        throw new AppError('CONFIG', 'Your Google account already has 20 triggers for this app, Google\'s limit. Remove one under Extensions → Apps Script → Triggers, then try again.');
      }
      old.forEach(t => ScriptApp.deleteTrigger(t));
      ScriptApp.newTrigger('runAutomations').timeBased().everyHours(1).create();
    }
    props.setProperty('AUTOMATIONS', on ? 'on' : 'off');
    return this.list();
  },

  // --------------------------------------------------------------- watches

  /**
   * A watch: the records of a table whose date falls in a window around today, sent to the team (active editors
   * and admins) as one notification, at most once a day (deliverDailyDigest_). Declared on an automation as
   *   watch: { table, date: 'fieldName', from: -7, to: 30 (days from today, both included; 0 = today),
   *            where: { field: [values] } (only these), not: { field: [values] } (never these),
   *            filter: function (row) { return true } (optional), title, link (a page id), one / many (the noun),
   *            line: function (row, days, day) { return one line of text }, limit: 20,
   *            kind: 'info' | 'success' | 'warning' | 'danger' (the notification's colour) }
   * Values compare as text, ignoring case. Dates may be Date cells, "2026-11-19" or ISO date-times.
   */
  watch_: function (a) {
    const w = a.watch;
    const now = this.now_();
    const from = Number(w.from) || 0;
    const to = w.to === undefined ? 0 : Number(w.to);
    const hits = [];
    Db.all(w.table).forEach(r => {
      if (!this.matches_(r, w)) return;
      const day = this.dayOf_(r[w.date]);
      if (!day) return;
      const days = this.diffDays_(now.day, day);
      if (days < from || days > to) return;
      hits.push({ row: r, day: day, days: days });
    });
    if (!hits.length) return { sent: 0, reason: 'nothing_to_do', summary: 'Nothing to report' };
    const at = v => (v instanceof Date ? v.getTime() : new Date(String(v || '')).getTime()) || 0;
    hits.sort((x, y) => x.days - y.days || at(x.row[w.date]) - at(y.row[w.date])); // soonest first; by time within a day
    const max = w.limit || 20;
    const lines = hits.slice(0, max).map(h => String(w.line(h.row, h.days, h.day)));
    if (hits.length > max) lines.push('…and ' + (hits.length - max) + ' more.');
    const res = deliverDailyDigest_(w.key || ('AUTO_' + a.id), { title: (w.title || a.title) + ' (' + hits.length + ')', lines: lines, link: w.link || '', kind: w.kind || 'info' });
    const found = hits.length + ' ' + (hits.length === 1 ? (w.one || 'record') : (w.many || 'records'));
    return {
      sent: res.sent,
      summary: found + ': ' + (res.sent ? 'sent to ' + res.sent + (res.sent === 1 ? ' person' : ' people') : res.reason === 'already_sent_today' ? 'already sent today' : res.reason === 'busy' ? 'skipped, another run was in progress' : 'nobody to send to')
    };
  },

  matches_: function (r, w) {
    const norm = v => String(v === null || v === undefined ? '' : v).trim().toLowerCase();
    const has = (v, list) => [].concat(list).map(norm).indexOf(norm(v)) !== -1;
    const where = w.where || {};
    const not = w.not || {};
    if (Object.keys(where).some(f => !has(r[f], where[f]))) return false;
    if (Object.keys(not).some(f => has(r[f], not[f]))) return false;
    return typeof w.filter === 'function' ? !!w.filter(r) : true;
  },

  /** "2026-11-19" from a Date cell, a day or an ISO date-time ('' when it is none of them). */
  dayOf_: function (v) {
    if (v instanceof Date) return isNaN(v.getTime()) ? '' : formatDate_(v, 'yyyy-MM-dd');
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
      const d = new Date(s);
      return isNaN(d.getTime()) ? '' : formatDate_(d, 'yyyy-MM-dd');
    }
    return /^\d{4}-\d{2}-\d{2}([ T]|$)/.test(s) ? s.slice(0, 10) : '';
  },

  diffDays_: function (from, to) {
    const a = from.split('-').map(Number);
    const b = to.split('-').map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  },

  addDays_: function (day, n) {
    const p = day.split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  },

  /** 'today', 'tomorrow', 'in 5 days', 'yesterday', '3 days ago'. */
  inDays_: function (n) {
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    return n > 0 ? 'in ' + n + ' days' : (-n) + ' days ago';
  },

  /** '09:30' from a Date cell or an ISO date-time, in the business time zone ('' when there is no time). */
  timeOf_: function (v) {
    const d = v instanceof Date ? v : (/T\d{2}:\d{2}/.test(String(v || '')) ? new Date(String(v)) : null);
    return d && !isNaN(d.getTime()) ? formatDate_(d, 'HH:mm') : '';
  },

  /** One record of a table by id (or one of its fields), reading the table once per automation run. */
  lookup_: function (table, id, field) {
    this.cache_ = this.cache_ || {};
    if (!this.cache_[table]) {
      const key = (SCHEMAS[table] && SCHEMAS[table].key) || 'id';
      this.cache_[table] = Db.all(table).reduce((m, r) => { m[String(r[key])] = r; return m; }, {});
    }
    const r = this.cache_[table][String(id)];
    return r ? (field ? r[field] : r) : null;
  },

  /** '₹1,25,000' (the app's currency code before the amount when it is not INR). */
  money_: function (n) {
    const cur = (typeof APP !== 'undefined' && APP.BRAND && APP.BRAND.CURRENCY) || 'INR';
    const v = Math.round(Number(n) || 0).toLocaleString('en-IN');
    return cur === 'INR' ? '₹' + v : cur + ' ' + v;
  },

  /** A team notification of a few lines, once a day per key (deliverDailyDigest_), with a summary for the panel. */
  tell_: function (key, title, lines, link) {
    const items = (lines || []).filter(l => l !== null && l !== undefined && String(l).trim() !== '');
    if (!items.length) return { sent: 0, reason: 'nothing_to_do', summary: 'Nothing to report' };
    const res = deliverDailyDigest_(key, { title: title, lines: items, link: link || '' });
    return { sent: res.sent, summary: res.sent ? 'Sent to ' + res.sent + (res.sent === 1 ? ' person' : ' people') : res.reason === 'already_sent_today' ? 'Already sent today' : 'Nobody to send to' };
  },

  /** '25 Nov (in 6 days)', '17 Nov (2 days ago)', '19 Nov (today)'. */
  dayText_: function (day, days) {
    return this.niceDay_(day) + ' (' + this.inDays_(days) + ')';
  },

  /** '24 Nov' ('24 Nov 2027' in another year). */
  niceDay_: function (day) {
    const p = String(day).split('-').map(Number);
    if (p.length !== 3 || !p[0]) return String(day || '');
    const year = Utilities.formatDate(new Date(), tz_(), 'yyyy');
    return p[2] + ' ' + AUTOMATION_MONTHS[p[1] - 1] + (String(p[0]) === year ? '' : ' ' + p[0]);
  }
};

/**
 * The hourly trigger: runs the automations that are due. Returns only how many ran (any page can call a public
 * function). Adds to the day's trigger run time only what the jobs it ran did not count themselves.
 */
function runAutomations() {
  const started = Date.now();
  const before = usageGet_('TRIGGER_MS');
  try {
    const r = Automations.runDue_();
    return { ran: r.ran, reason: r.reason || '' };
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started - Math.max(0, usageGet_('TRIGGER_MS') - before));
  }
}
