/**
 * Jobs.gs — checkpointed background jobs that survive the 6-minute limit.
 *
 * Replaces the original "continuation worker". What changed and why:
 *  - The original held LockService.getScriptLock() for up to 4.5 minutes,
 *    which blocks EVERY other script-lock user (webhooks, saves) for that time.
 *    Here the lock is held only for milliseconds to claim a job; a time-limited
 *    lease (leaseUntil) prevents two runners from working on the same job.
 *  - A recurring trigger (installed by Triggers.installAll) is the backbone;
 *    a one-off "kick" trigger only reduces start latency. If a run crashes,
 *    the lease expires and the next run resumes from the last checkpoint.
 *  - ClockTriggerBuilder.after(ms) is a MINIMUM delay; real start times vary
 *    (often tens of seconds or more). Do not promise "1 second".
 *  - Progress is stored per job in the _Jobs sheet, so the UI can poll it.
 *
 * Writing a job handler — add an entry to an APP_JOB_HANDLERS object literal
 * in any file (looked up at call time, so file order does not matter), or to
 * JOB_HANDLERS below:
 *   const APP_JOB_HANDLERS = {
 *    myJob: {
 *     clientCanStart: true,                 // allow jobs.start from the UI
 *     maxAttempts: 3,                       // retries on thrown errors
 *     init: (params) => ({ total: 500, cursor: '2' }),            // optional
 *     step: (job, params) => ({ cursor: '52', processed: 50, done: false, message: '50 rows' })
 *    }
 *   };
 * Never write `JOB_HANDLERS.x = {...}` at the top level of another file: if
 * that file loads before Jobs.gs it throws "JOB_HANDLERS is not defined".
 * `step` must do ONE bounded chunk (well under a minute) and be safe to
 * re-run from the same cursor: a crash after work but before the checkpoint
 * write repeats that chunk. Make side effects idempotent (e.g. mark each row
 * "sent" in the same chunk you send it).
 */
const JOBS_HEADERS = ['id', 'type', 'status', 'params', 'cursor', 'processed', 'total', 'message',
  'attempts', 'createdBy', 'createdAt', 'startedAt', 'updatedAt', 'finishedAt', 'leaseUntil'];
const JOBS_CONFIG = {
  BUDGET_MS: 4.5 * 60 * 1000, // stop starting new chunks after this
  LEASE_MS: 7 * 60 * 1000,    // > 6-minute hard limit, so a killed run's lease expires
  MAX_CONCURRENT: 1,
  KICK_STALE_MS: 10 * 60 * 1000,
  HANDLER: 'runJobs'
};
const JOB_STATUS = { QUEUED: 'QUEUED', RUNNING: 'RUNNING', DONE: 'DONE', FAILED: 'FAILED', CANCELLED: 'CANCELLED' };

/** Built-in job types. Project job types: APP_JOB_HANDLERS (see header). */
const JOB_HANDLERS = {
  /** Example: scans a schema table in chunks and counts rows missing an email. */
  auditMissingEmails: {
    label: 'Audit missing emails',
    clientCanStart: true,
    maxAttempts: 2,
    init: function (params) {
      const sheet = getSpreadsheet_().getSheetByName(params.table || 'Customers');
      return { total: sheet ? Math.max(sheet.getLastRow() - 1, 0) : 0, cursor: '2' };
    },
    step: function (job, params) {
      const sheet = getSpreadsheet_().getSheetByName(params.table || 'Customers');
      if (!sheet) throw new AppError('CONFIG', 'Sheet not found: ' + (params.table || 'Customers'));
      const start = parseInt(job.cursor || '2', 10);
      const last = sheet.getLastRow();
      if (start > last) return { done: true, message: (job.state && job.state.missing || 0) + ' rows missing email' };
      const n = Math.min(200, last - start + 1);
      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      const emailCol = headers.indexOf('email');
      const values = sheet.getRange(start, 1, n, sheet.getLastColumn()).getValues();
      const missing = values.filter(r => emailCol >= 0 && !String(r[emailCol] || '').trim()).length;
      const total = (job.state && job.state.missing || 0) + missing;
      const done = start + n > last;
      return { cursor: String(start + n), processed: n, state: { missing: total }, done: done, message: total + (done ? ' rows missing email' : ' missing so far') };
    }
  }
};

/** Trigger entry point (time-driven). Public by necessity: keep it harmless to call. */
function runJobs() {
  const started = Date.now();
  const deadline = started + JOBS_CONFIG.BUDGET_MS;
  Jobs.clearKick_();
  Jobs.nothingClaimable_ = false;
  try {
    let job;
    while (Date.now() < deadline && (job = Jobs.claim_())) {
      const finished = Jobs.work_(job, deadline);
      if (!finished) break; // out of time; job keeps its checkpoint
    }
    // Kick a quick re-run only when a job can start now. Jobs that wait (retry
    // back-off, scheduled start) are picked up by the recurring trigger; kicking
    // for them would re-run this function about once a minute for nothing.
    if (Jobs.hasPending_() && !Jobs.nothingClaimable_) Jobs.kick_();
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started); // shown by ops.quota (Ops.gs)
  }
}

const Jobs = {
  /**
   * Queues a job and returns it. Starts within about a minute via the kick
   * trigger, or at the next recurring run.
   * opts.notBefore (Date): don't start before this time. It is stored as the
   * job's leaseUntil, which claim_ already treats as "not before"; the
   * recurring runJobs trigger starts it within one interval after that time.
   */
  enqueue: function (type, params, ctx, opts) {
    const o = opts || {};
    const handler = this.handler_(type);
    if (!handler) throw new AppError('NOT_FOUND', 'Unknown job type.');
    if (o.fromClient && !handler.clientCanStart) throw new AppError('FORBIDDEN', 'This job cannot be started from the app.');
    const paramsJson = JSON.stringify(params || {});
    if (paramsJson.length > 40000) throw new AppError('VALIDATION', 'Job parameters are too large.');

    const now = new Date();
    const notBefore = o.notBefore instanceof Date && o.notBefore.getTime() > now.getTime() ? o.notBefore : null;
    const job = {
      id: Utilities.getUuid(), type: type, status: JOB_STATUS.QUEUED, params: paramsJson, cursor: '',
      processed: 0, total: '', message: notBefore ? 'Scheduled for ' + formatDate_(notBefore) : 'Queued', attempts: 0, createdBy: (ctx && ctx.email) || 'system',
      createdAt: now, startedAt: '', updatedAt: now, finishedAt: '', leaseUntil: notBefore ? notBefore.getTime() : 0
    };
    Db.withLock_(() => {
      const sheet = ensureSheet_(APP.JOBS_SHEET, JOBS_HEADERS);
      sheet.appendRow(JOBS_HEADERS.map(h => sanitizeCellValue_(job[h])));
      PropertiesService.getScriptProperties().setProperty('JOBS_PENDING', '1');
    });
    if (!notBefore) this.kick_();
    return this.toClient_(job);
  },

  /** Resolves a job type at call time: built-ins, then APP_JOB_HANDLERS, then feature modules' jobs. */
  handler_: function (type) {
    if (typeof type !== 'string') return null;
    const has = (obj) => obj && Object.prototype.hasOwnProperty.call(obj, type);
    if (has(JOB_HANDLERS)) return JOB_HANDLERS[type];
    if (typeof APP_JOB_HANDLERS !== 'undefined' && has(APP_JOB_HANDLERS)) return APP_JOB_HANDLERS[type];
    const mod = kitModules_().filter(m => has(m.jobs))[0];
    return mod ? mod.jobs[type] : null;
  },

  /** Every job type the app knows: [{ type, label, clientCanStart }]. */
  types: function () {
    const out = [];
    const add = (obj) => Object.keys(obj || {}).forEach(type => {
      if (out.some(t => t.type === type)) return;
      out.push({ type: type, label: obj[type].label || type, clientCanStart: !!obj[type].clientCanStart });
    });
    add(JOB_HANDLERS);
    if (typeof APP_JOB_HANDLERS !== 'undefined') add(APP_JOB_HANDLERS);
    kitModules_().forEach(m => add(m.jobs));
    return out;
  },

  get: function (id) {
    const found = this.find_(id);
    if (!found) throw new AppError('NOT_FOUND', 'Job not found.');
    return this.toClient_(found.job);
  },

  list: function (limit) {
    const sheet = getSpreadsheet_().getSheetByName(APP.JOBS_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return [];
    const n = Math.min(Math.max(parseInt(limit, 10) || 25, 1), 200);
    const last = sheet.getLastRow();
    const start = Math.max(2, last - n + 1);
    return sheet.getRange(start, 1, last - start + 1, JOBS_HEADERS.length).getValues()
      .reverse().map(r => this.toClient_(this.fromRow_(r)));
  },

  /** Requests cancellation; a running job stops after its current chunk. */
  cancel: function (id) {
    return Db.withLock_(() => {
      const found = this.find_(id);
      if (!found) throw new AppError('NOT_FOUND', 'Job not found.');
      const s = found.job.status;
      if (s === JOB_STATUS.DONE || s === JOB_STATUS.FAILED || s === JOB_STATUS.CANCELLED) return this.toClient_(found.job);
      this.setFields_(found.row, { status: JOB_STATUS.CANCELLED, message: 'Cancelled', finishedAt: new Date(), updatedAt: new Date(), leaseUntil: 0 });
      found.job.status = JOB_STATUS.CANCELLED;
      return this.toClient_(found.job);
    });
  },

  // ------------------------------------------------------------ internals

  /** Claims the next runnable job under a short lock. Returns null if none. */
  claim_: function () {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return null;
    try {
      const sheet = getSpreadsheet_().getSheetByName(APP.JOBS_SHEET);
      if (!sheet || sheet.getLastRow() < 2) {
        PropertiesService.getScriptProperties().deleteProperty('JOBS_PENDING');
        return null;
      }
      const now = Date.now();
      const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, JOBS_HEADERS.length).getValues();
      let activeLeases = 0;
      let waiting = 0;
      let candidate = -1;
      rows.forEach((r, i) => {
        const job = this.fromRow_(r);
        const until = Number(job.leaseUntil) || 0;
        if (job.status === JOB_STATUS.RUNNING && until > now) { activeLeases++; return; } // another runner owns it
        if (job.status === JOB_STATUS.QUEUED && until > now) { waiting++; return; }       // retry back-off ("not before")
        if (candidate === -1 && (job.status === JOB_STATUS.QUEUED || job.status === JOB_STATUS.RUNNING)) candidate = i;
      });
      if (candidate === -1) {
        if (!activeLeases && !waiting) PropertiesService.getScriptProperties().deleteProperty('JOBS_PENDING');
        this.nothingClaimable_ = true; // only waiting (back-off / scheduled) or running jobs: no kick needed
        return null;
      }
      if (activeLeases >= JOBS_CONFIG.MAX_CONCURRENT) return null;

      const job = this.fromRow_(rows[candidate]);
      const row = candidate + 2;
      const fields = { status: JOB_STATUS.RUNNING, leaseUntil: now + JOBS_CONFIG.LEASE_MS, updatedAt: new Date(now) };
      if (!job.startedAt) fields.startedAt = new Date(now);
      this.setFields_(row, fields);
      SpreadsheetApp.flush();
      return Object.assign(job, fields);
    } finally {
      lock.releaseLock();
    }
  },

  /** Runs chunks until done, cancelled, failed or out of time. Returns true unless out of time. */
  work_: function (job, deadline) {
    const handler = this.handler_(job.type);
    const params = safeJsonParse_(job.params, {});
    let state = safeJsonParse_(job.state, null);
    try {
      if (!handler) throw new AppError('CONFIG', 'No handler for job type "' + job.type + '".');
      if (!job.cursor && handler.init) {
        const init = handler.init(params) || {};
        job.cursor = init.cursor !== undefined ? String(init.cursor) : '';
        job.total = init.total !== undefined ? init.total : '';
        this.checkpoint_(job, state, 'Started');
      }
      while (Date.now() < deadline) {
        const found = this.find_(job.id);
        if (!found || found.job.status === JOB_STATUS.CANCELLED) return true;

        const res = handler.step(Object.assign({}, job, { state: state }), params) || {};
        job.cursor = res.cursor !== undefined ? String(res.cursor) : job.cursor;
        job.processed = (Number(job.processed) || 0) + (Number(res.processed) || 0);
        if (res.total !== undefined) job.total = res.total;
        if (res.state !== undefined) state = res.state;

        if (res.done) {
          this.finish_(job, JOB_STATUS.DONE, res.message || 'Done', state);
          return true;
        }
        this.checkpoint_(job, state, res.message || '');
      }
      // Out of time: release the lease so the next run resumes immediately.
      this.checkpoint_(job, state, 'Paused at checkpoint; resuming shortly', 0);
      return false;
    } catch (err) {
      const attempts = (Number(job.attempts) || 0) + 1;
      const max = (handler && handler.maxAttempts) || 3;
      Log.error('jobs', job.type + ' failed (attempt ' + attempts + '/' + max + ')', err, { jobId: job.id });
      job.attempts = attempts;
      if (attempts >= max) {
        this.finish_(job, JOB_STATUS.FAILED, 'Failed: ' + String(err.message || err).slice(0, 300), state);
      } else {
        // leaseUntil doubles as "not before" for queued retries: back off 1, 2, 3… minutes.
        this.updateRow_(job.id, { status: JOB_STATUS.QUEUED, attempts: attempts, leaseUntil: Date.now() + attempts * 60000, updatedAt: new Date(), message: 'Retrying after error: ' + String(err.message || err).slice(0, 200) });
      }
      return true;
    }
  },

  /** Saves progress. `state` (small JSON) rides in the message-independent cursor field. */
  checkpoint_: function (job, state, message, leaseUntil) {
    this.updateRow_(job.id, {
      cursor: state === null || state === undefined ? job.cursor : JSON.stringify({ c: job.cursor, s: state }),
      processed: job.processed, total: job.total, message: message,
      updatedAt: new Date(),
      leaseUntil: leaseUntil === undefined ? Date.now() + JOBS_CONFIG.LEASE_MS : leaseUntil
    });
  },

  finish_: function (job, status, message, state) {
    Db.withLock_(() => {
      const found = this.find_(job.id);
      if (!found || found.job.status === JOB_STATUS.CANCELLED) return;
      this.setFields_(found.row, {
        status: status, message: message, processed: job.processed, total: job.total,
        cursor: state === null || state === undefined ? job.cursor : JSON.stringify({ c: job.cursor, s: state }),
        attempts: job.attempts, finishedAt: new Date(), updatedAt: new Date(), leaseUntil: 0
      });
    });
  },

  updateRow_: function (id, fields) {
    const found = this.find_(id);
    if (found) this.setFields_(found.row, fields);
  },

  /** Writes only the given columns, grouped into contiguous runs. */
  setFields_: function (row, fields) {
    const sheet = getSpreadsheet_().getSheetByName(APP.JOBS_SHEET);
    const cols = Object.keys(fields).map(f => JOBS_HEADERS.indexOf(f)).filter(c => c >= 0).sort((a, b) => a - b);
    Db.runs_(cols).forEach(run => {
      sheet.getRange(row, run[0] + 1, 1, run.length).setValues([run.map(c => sanitizeCellValue_(fields[JOBS_HEADERS[c]]))]);
    });
  },

  /** Finds a job row by id (reads the id column, then the row). */
  find_: function (id) {
    const sheet = getSpreadsheet_().getSheetByName(APP.JOBS_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return null;
    const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(id)) {
        const row = i + 2;
        return { row: row, job: this.fromRow_(sheet.getRange(row, 1, 1, JOBS_HEADERS.length).getValues()[0]) };
      }
    }
    return null;
  },

  fromRow_: function (r) {
    const job = {};
    JOBS_HEADERS.forEach((h, i) => { job[h] = r[i]; });
    // cursor may hold {"c": cursor, "s": state} when the handler keeps state.
    const packed = typeof job.cursor === 'string' && job.cursor.charAt(0) === '{' ? safeJsonParse_(job.cursor, null) : null;
    if (packed && Object.prototype.hasOwnProperty.call(packed, 'c')) {
      job.cursor = packed.c;
      job.state = JSON.stringify(packed.s);
    }
    return job;
  },

  toClient_: function (job) {
    const total = Number(job.total);
    const handler = this.handler_(job.type);
    return toClientSafe_({
      id: job.id, type: job.type, label: (handler && handler.label) || job.type, status: job.status, processed: Number(job.processed) || 0,
      total: isFinite(total) && job.total !== '' ? total : null,
      percent: isFinite(total) && total > 0 ? Math.min(100, Math.round((Number(job.processed) || 0) / total * 100)) : null,
      message: job.message, attempts: Number(job.attempts) || 0, createdBy: job.createdBy,
      createdAt: job.createdAt, startedAt: job.startedAt || null, updatedAt: job.updatedAt, finishedAt: job.finishedAt || null
    });
  },

  hasPending_: function () {
    return PropertiesService.getScriptProperties().getProperty('JOBS_PENDING') === '1';
  },

  /** Creates a one-off trigger for runJobs unless a recent one is pending. */
  kick_: function () {
    const props = PropertiesService.getScriptProperties();
    const current = String(props.getProperty('JOBS_KICK') || '').split('|');
    if (current[0] && Date.now() - Number(current[1] || 0) < JOBS_CONFIG.KICK_STALE_MS) return;
    try {
      const trigger = ScriptApp.newTrigger(JOBS_CONFIG.HANDLER).timeBased().after(1000).create();
      props.setProperty('JOBS_KICK', trigger.getUniqueId() + '|' + Date.now());
    } catch (e) {
      // Trigger quota (20 per user per script) or missing scope: the recurring trigger still picks the job up.
      Log.warn('jobs', 'Could not create kick trigger', { error: String(e.message) });
    }
  },

  /** Deletes the one-off kick trigger (fired one-off triggers would otherwise count toward the 20-trigger limit). */
  clearKick_: function () {
    const props = PropertiesService.getScriptProperties();
    const id = String(props.getProperty('JOBS_KICK') || '').split('|')[0];
    if (!id) return;
    ScriptApp.getProjectTriggers().forEach(t => { if (t.getUniqueId() === id) ScriptApp.deleteTrigger(t); });
    props.deleteProperty('JOBS_KICK');
  }
};
