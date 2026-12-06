/**
 * CampaignEngine.gs — Cold email batches, follow-up cadence, branch replies, analytics
 * and the once-a-day sweep + executive digest.
 *
 * Lead lifecycle (Email Status column):
 *   READY → SENT_E1 → (BUMP_DELAY_DAYS) → SENT_BUMP → (BREAKUP_DELAY_DAYS) → SENT_BREAKUP
 *   Any reply moves the lead to REPLIED_MORE / REPLIED_NO / REPLIED_GENERAL and stops the cadence.
 *   Unsubscribe requests → UNSUBSCRIBED, bounces → BOUNCED; neither is ever emailed again.
 *
 * Public methods take the script lock; the *_ functions assume the caller holds it.
 */

const CampaignEngine = {

  scanInboxForReplies: function () {
    return withLock_(() => scanInboxForReplies_());
  },

  sendNextBatch: function (batchSize, countryFilter) {
    return withLock_(() => sendInitialEmails_({ batchSize: batchSize, countryFilter: countryFilter }));
  },

  sendInitialToLead: function (leadId) {
    return withLock_(() => sendInitialEmails_({ leadId: leadId, batchSize: 1 }));
  },

  checkAndSendFollowUps: function () {
    return withLock_(() => sendDueFollowUps_());
  },

  sendBranchReply: function (leadId, branchType) {
    return withLock_(() => sendBranchReply_(leadId, branchType));
  },

  updateLeadStatus: function (leadId, newStatus) {
    return withLock_(() => updateLeadStatus_(leadId, newStatus));
  },

  sendTestSequence: function () {
    return withLock_(() => sendTestSequence_());
  },

  dailyAutomatedSweepAndNotify: function () {
    return withLock_(() => runDailySweep_());
  },

  updateSetting: function (key, value) {
    return withLock_(() => updateSetting_(key, value));
  },

  toggleFollowups: function () {
    return withLock_(() => toggleFollowups_());
  },

  updateSendWindow: function (start, end, days) {
    return withLock_(() => updateSendWindow_(start, end, days));
  },

  getDashboard: function () {
    return buildDashboard_({});
  },

  getLeads: function (page, pageSize, statusFilter, countryFilter, search) {
    return listLeads_(page, pageSize, statusFilter, countryFilter, search);
  },

  getLeadDetail: function (leadId) {
    return leadDetail_(leadId);
  }
};

function leadLogFields_(lead) {
  return { leadId: String(lead.id), company: lead.company, country: lead.country };
}

function isLimitError_(err) {
  return /allowance reached|quota|rate ?limit|limit exceeded|too many/i.test(String(err && err.message));
}

/** Absolute time by which a run must stop sending; shared when one execution chains several steps. */
function deadlineFrom_(opts) {
  return opts && opts.deadline ? opts.deadline : Date.now() + RUN_BUDGET_MS;
}

const OUT_OF_TIME_MESSAGE = 'Stopped early to stay inside Apps Script\'s 6-minute run limit. Run it again to continue.';

/**
 * Sends Email 1 to the next READY leads, to one lead (opts.leadId), or to chosen leads (opts.leadIds, bulk send).
 * Skips leads whose country or niche is switched off, and, when live, leads outside their send window.
 */
function sendInitialEmails_(opts) {
  const deadline = deadlineFrom_(opts);
  const test = isTestMode_();
  const requested = Math.min(MAX_BATCH_SIZE, Math.max(1, Number(opts.batchSize) || settingNum_('DEFAULT_BATCH_SIZE')));
  const limit = test ? Math.min(requested, TEST_PREVIEW_CAP) : Math.min(requested, sendsLeftToday_());
  const result = { sentCount: 0, errorCount: 0, skippedDuplicates: 0, skippedOutsideWindow: 0, skippedNotTargeted: 0, skippedNotReady: 0,
    skippedSuppressed: 0, testMode: test, stoppedEarly: false, message: '' };
  if (!test && isPaused_()) {
    if (opts.leadId) throw new Error('Sending is paused. Switch off "Pause all sending" on the dashboard first.');
    result.message = 'Sending is paused, so nothing was sent.';
    result.sendsLeftToday = sendsLeftToday_();
    return result;
  }
  if (limit <= 0) {
    result.message = 'Today\'s sending allowance is used up, so nothing was sent.';
    result.sendsLeftToday = 0;
    return result;
  }

  const table = new LeadTable_();
  const countryFilter = String(opts.countryFilter || 'ALL').trim().toLowerCase();
  const inWindow = windowChecker_();
  const skip = skipLists_();
  const suppressed = suppressionList_();

  // Addresses already contacted, so duplicate rows never receive a second cold email.
  const contacted = {};
  for (let i = 0; i < table.size; i++) {
    if (CONTACTED_STATUSES.indexOf(table.status(i)) !== -1) contacted[table.sendTo(i)] = true;
  }

  let indexes;
  if (opts.leadId) {
    indexes = [table.findIndexById(opts.leadId)];
  } else if (opts.leadIds) {
    const pos = {};
    table.column('id').forEach((v, i) => { pos[String(v).trim()] = i; });
    indexes = opts.leadIds.map(id => pos[String(id).trim()]).filter(i => i !== undefined);
  } else {
    indexes = Array.from({ length: table.size }, (_, i) => i);
  }
  for (let n = 0; n < indexes.length; n++) {
    const i = indexes[n];
    if (result.sentCount >= limit) break;
    if (Date.now() > deadline) {
      result.stoppedEarly = true;
      result.message = OUT_OF_TIME_MESSAGE;
      break;
    }

    const status = table.status(i);
    if (status !== STATUS.READY) {
      if (opts.leadId) throw new Error('Lead ' + opts.leadId + ' is ' + status + ', not READY.');
      if (opts.leadIds) result.skippedNotReady++;
      continue;
    }
    if (countryFilter !== 'all' && String(table.column('country')[i]).trim().toLowerCase() !== countryFilter) continue;
    if (!isTargeted_(table, i, skip)) {
      if (opts.leadId) throw new Error(opts.leadId + '\'s country or niche is switched off under "Who gets emails".');
      result.skippedNotTargeted++;
      continue;
    }
    if (isSuppressed_(table.sendTo(i), suppressed)) {
      if (opts.leadId) throw new Error(opts.leadId + '\'s address (or its domain) is on the do-not-contact list.');
      if (!test) table.write(i, { status: STATUS.DO_NOT_CONTACT });
      result.skippedSuppressed++;
      continue;
    }
    if (!test) {
      // Live emails only land inside the send window in the lead's own time zone; previews ignore it.
      const w = inWindow(leadZone_(table, i));
      if (!w.open) {
        if (opts.leadId) throw new Error('It\'s ' + w.localTime + ' for ' + opts.leadId + ' (' + w.tz + '). Emails go out ' + windowText_() + ' in their time.');
        result.skippedOutsideWindow++;
        continue;
      }
    }

    const to = table.sendTo(i);
    if (contacted[to]) {
      if (!test) table.write(i, { status: STATUS.DUPLICATE });
      result.skippedDuplicates++;
      continue;
    }

    const lead = table.row(i);
    if (!String(lead.e1).trim()) continue;
    const subject = String(lead.subject || 'quick question for ' + lead.company);

    try {
      const res = deliver_({ to: to, subject: subject, body: withOptOut_(lead.e1) });
      if (!res.test) {
        table.write(i, { status: STATUS.SENT_E1, sendTo: to, lastContact: new Date(), threadId: res.threadId });
        contacted[to] = true;
      }
      logEvent_(Object.assign(leadLogFields_(lead), {
        email: to, step: 'Email 1 (Cold Hook)', subject: subject,
        status: res.test ? 'TEST_PREVIEW' : 'DELIVERED', threadId: res.threadId
      }));
      result.sentCount++;
      if (result.sentCount < limit) pauseBetweenSends_();
    } catch (err) {
      result.errorCount++;
      logEvent_(Object.assign(leadLogFields_(lead), {
        email: to, step: 'Email 1 (Cold Hook)', subject: subject, status: 'FAILED', error: err.message
      }));
      if (isLimitError_(err)) {
        result.message = err.message;
        break;
      }
      if (!test) table.write(i, { status: STATUS.ERROR });
      if (opts.leadId) throw err;
    }
  }

  if (result.skippedOutsideWindow && result.sentCount < limit && !result.message) {
    result.message = result.skippedOutsideWindow + ' READY lead(s) skipped: it isn\'t ' + windowText_() + ' in their time zone right now. They go out when it is.';
  }
  SpreadsheetApp.flush();
  result.sendsLeftToday = sendsLeftToday_();
  return result;
}

/**
 * Sends the Bump (after BUMP_DELAY_DAYS) and Breakup (after BREAKUP_DELAY_DAYS) inside the original thread.
 * opts.deadline shares a time budget when one execution chains several steps (the daily sweep).
 */
function sendDueFollowUps_(opts) {
  opts = opts || {};
  const deadline = deadlineFrom_(opts);
  const test = isTestMode_();
  const bumpDays = settingNum_('BUMP_DELAY_DAYS');
  const breakupDays = settingNum_('BREAKUP_DELAY_DAYS');
  // Replies to mail sent through Hostinger arrive in Gmail (forwarded from Workspace), outside the conversation
  // the per-lead check below can see, so refresh reply state first unless a scan just ran.
  if (usingHostinger_()) {
    const lastScan = Number(PropertiesService.getScriptProperties().getProperty('LAST_REPLY_SCAN_MS') || 0);
    if (Date.now() - lastScan > 5 * 60000) scanInboxForReplies_();
  }
  if (!isFollowupsAllowed_()) {
    return { dueCount: 0, sentCount: 0, bumps: 0, breakups: 0, skippedReplied: 0, skippedOutsideWindow: 0, skippedNotTargeted: 0,
      errorCount: 0, testMode: test, stoppedEarly: false, message: 'Follow-ups are disallowed by campaign settings.', sendsLeftToday: sendsLeftToday_() };
  }
  if (!test && isPaused_()) {
    return { dueCount: 0, sentCount: 0, bumps: 0, breakups: 0, skippedReplied: 0, skippedOutsideWindow: 0, skippedNotTargeted: 0,
      errorCount: 0, testMode: test, stoppedEarly: false, message: 'Sending is paused, so no follow-ups went out.', sendsLeftToday: sendsLeftToday_() };
  }
  const table = new LeadTable_();
  const lastContacts = table.column('lastContact');
  const inWindow = windowChecker_();
  const skip = skipLists_();
  const suppressed = suppressionList_();

  const due = [];
  let outsideWindow = 0;
  let notTargeted = 0;
  let suppressedCount = 0;
  for (let i = 0; i < table.size; i++) {
    const status = table.status(i);
    const days = daysSince_(lastContacts[i]);
    if (days === null) continue;
    let step = '';
    if (status === STATUS.SENT_E1 && days >= bumpDays) step = 'BUMP';
    else if (status === STATUS.SENT_BUMP && days >= breakupDays) step = 'BREAKUP';
    if (!step) continue;
    if (!isTargeted_(table, i, skip)) {
      notTargeted++; // country or niche switched off on the dashboard
      continue;
    }
    if (isSuppressed_(table.sendTo(i), suppressed)) {
      if (!test) table.write(i, { status: STATUS.DO_NOT_CONTACT });
      suppressedCount++;
      continue;
    }
    if (!test && !inWindow(leadZone_(table, i)).open) {
      outsideWindow++; // goes out once it's inside the window in the lead's time zone
      continue;
    }
    due.push({ i: i, step: step });
  }

  const result = { dueCount: due.length, sentCount: 0, bumps: 0, breakups: 0, skippedReplied: 0, skippedOutsideWindow: outsideWindow,
    skippedNotTargeted: notTargeted, skippedSuppressed: suppressedCount, errorCount: 0, testMode: test, stoppedEarly: false, message: '' };
  const limit = test ? TEST_PREVIEW_CAP : sendsLeftToday_();
  if (due.length > 0 && limit <= 0 && !test) result.message = 'Today\'s sending allowance is used up; due follow-ups go out next time.';

  for (let n = 0; n < due.length; n++) {
    if (result.sentCount >= limit) break;
    if (Date.now() > deadline) {
      result.stoppedEarly = true;
      result.message = OUT_OF_TIME_MESSAGE;
      break;
    }
    const d = due[n];
    const lead = table.row(d.i);
    const isBump = d.step === 'BUMP';
    const template = String((isBump ? lead.bump : lead.breakup) || '').trim();
    if (!template) continue;

    const info = getThreadInfo_(lead.threadId, lead.sendTo);
    if (info && info.inbound.some(m => isNewerThan_(m.date, lead.responseDate))) {
      // A reply (or bounce) arrived that the scanner hasn't classified yet; never bump someone who answered.
      // Already-processed auto-replies have Response Date >= their date, so they don't block the cadence.
      result.skippedReplied++;
      continue;
    }

    const subject = 'Re: ' + stripReplyPrefix_((info && info.first.subject) || lead.subject);
    const step = isBump ? 'Follow-up (Bump)' : 'Final Breakup';
    try {
      const res = deliver_({ to: lead.sendTo, subject: subject, body: template, thread: info });
      if (!res.test) {
        table.write(d.i, { status: isBump ? STATUS.SENT_BUMP : STATUS.SENT_BREAKUP, lastContact: new Date(), threadId: res.threadId });
      }
      logEvent_(Object.assign(leadLogFields_(lead), {
        email: lead.sendTo, step: step, subject: subject,
        status: res.test ? 'TEST_PREVIEW' : 'DELIVERED', threadId: res.threadId
      }));
      result.sentCount++;
      if (isBump) result.bumps++;
      else result.breakups++;
      if (result.sentCount < limit) pauseBetweenSends_();
    } catch (err) {
      result.errorCount++;
      logEvent_(Object.assign(leadLogFields_(lead), {
        email: lead.sendTo, step: step, subject: subject, status: 'FAILED', error: err.message
      }));
      if (isLimitError_(err)) {
        result.message = err.message;
        break;
      }
    }
  }

  SpreadsheetApp.flush();
  result.sendsLeftToday = sendsLeftToday_();
  return result;
}

/**
 * Replies inside the lead's conversation: the "Want to know more" (MORE) or "Said no" (NO) template, or the
 * lead's AI Reply Draft (DRAFT, written by aiDraftReply_ and possibly edited by you).
 * Pipeline leads keep their deal stage; a DRAFT reply never changes the status.
 */
function sendBranchReply_(leadId, branchType) {
  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  const lead = table.row(i);
  if (ENGAGED_STATUSES.indexOf(lead.status) === -1) {
    throw new Error('Replies are only for leads who replied. ' + leadId + ' is ' + lead.status + '.');
  }
  const isDraft = branchType === 'DRAFT';
  const isMore = branchType === 'MORE';
  const stored = String((isDraft ? lead.replyDraft : isMore ? lead.more : lead.no) || '').trim();
  const body = isMore && stored ? withBookingLink_(stored) : stored;
  if (!body) {
    throw new Error(isDraft ? 'No AI reply draft for ' + leadId + ' yet. Click "Draft reply with AI" first.'
      : 'No "' + (isMore ? 'Want to know more' : 'Said no') + '" template for ' + leadId + '.');
  }

  const info = getThreadInfo_(lead.threadId, lead.sendTo);
  const lastInbound = info && info.inbound.length ? info.inbound[info.inbound.length - 1] : null;
  const to = (lastInbound && lastInbound.from) || lead.sendTo;
  if (!to) throw new Error(leadId + ' has no email address to reply to.');
  const subject = 'Re: ' + stripReplyPrefix_((info && info.first.subject) || lead.subject);
  const step = isDraft ? 'Response: AI-Drafted Reply' : isMore ? 'Response: Want To Know More' : 'Response: Graceful Close (Said No)';

  const res = deliver_({ to: to, subject: subject, body: body, thread: info });
  const keep = isDraft || PIPELINE_STATUSES.indexOf(lead.status) !== -1;
  const newStatus = keep ? lead.status : isMore ? STATUS.REPLIED_MORE : STATUS.REPLIED_NO;
  if (!res.test) {
    table.write(i, { status: newStatus, branchSent: new Date(), lastContact: new Date(), threadId: res.threadId });
  }
  logEvent_(Object.assign(leadLogFields_(lead), {
    email: to, step: step, subject: subject, status: res.test ? 'TEST_PREVIEW' : 'DELIVERED', threadId: res.threadId
  }));
  return { leadId: String(leadId), newStatus: res.test ? lead.status : newStatus, testMode: res.test, to: to, threadUrl: threadUrl_(res.threadId) };
}

/**
 * The "Want to know more" reply with BOOKING_LINK added on its own line just above the signature (the first line,
 * from the bottom, that starts with "Alex"). Added at send time, like the opt-out line on Email 1, so changing
 * the link in Settings updates every future reply. Unchanged when no link is set or the text already has it.
 */
function withBookingLink_(body) {
  const link = settingStr_('BOOKING_LINK');
  const text = String(body || '');
  if (!link || text.indexOf(link) !== -1) return text;
  const line = 'or if it\'s easier, pick a time here: ' + link;
  const lines = text.replace(/\s+$/, '').split('\n');
  let sig = -1;
  for (let k = lines.length - 1; k >= 0; k--) {
    if (/^\s*(?:alex|sender)\b/i.test(lines[k])) { sig = k; break; }
  }
  if (sig <= 0) return text.replace(/\s+$/, '') + '\n\n' + line;
  const head = lines.slice(0, sig).join('\n').replace(/\s+$/, '');
  return head + '\n\n' + line + '\n\n' + lines.slice(sig).join('\n');
}

function updateLeadStatus_(leadId, newStatus) {
  const status = String(newStatus || '').trim().toUpperCase();
  if (MANUAL_STATUSES.indexOf(status) === -1) throw new Error('Status cannot be set manually: ' + newStatus);
  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  table.write(i, { status: status });
  // Do Not Contact survives re-imports: the address goes on the do-not-contact list too.
  if (status === STATUS.DO_NOT_CONTACT) suppressAddresses_([table.sendTo(i)], 'Marked Do Not Contact (' + leadId + ')');
  return { leadId: String(leadId), newStatus: status };
}

/** Sends Email 1 + a threaded Bump for one lead to yourself, to check the copy and the threading. */
function sendTestSequence_() {
  const table = new LeadTable_();
  if (table.size === 0) throw new Error('Master Leads is empty.');
  let i = 0;
  for (let k = 0; k < table.size; k++) {
    if (table.status(k) === STATUS.READY) {
      i = k;
      break;
    }
  }
  const lead = table.row(i);
  const me = notifyAddress_();
  const subject = '[TEST SEQUENCE] ' + (lead.subject || 'quick question for ' + lead.company);
  const first = sendMail_({ to: me, subject: subject, body: withOptOut_(lead.e1 || '(Email 1 template is empty)') });
  const info = getThreadInfo_(first.threadId, me);
  const bump = sendMail_({ to: me, subject: 'Re: ' + subject, body: lead.bump || '(Bump template is empty)', thread: info });
  logEvent_(Object.assign(leadLogFields_(lead), {
    email: me, step: 'Test Sequence (Email 1 + Bump)', subject: subject, status: 'TEST_PREVIEW', threadId: first.threadId
  }));
  return {
    leadId: String(lead.id),
    company: lead.company,
    wouldSendTo: lead.sendTo,
    to: me,
    from: senderAddress_(),
    threaded: first.provider === 'HOSTINGER'
      ? !!first.messageId && bump.inReplyTo === first.messageId
      : bump.threadId === first.threadId,
    threadId: first.threadId,
    threadUrl: threadUrl_(first.threadId)
  };
}

const STATUS_COUNTER_KEYS_ = {
  READY: 'ready', SENT_E1: 'sentE1', SENT_BUMP: 'sentBump', SENT_BREAKUP: 'sentBreakup',
  REPLIED_MORE: 'repliedMore', REPLIED_NO: 'repliedNo', REPLIED_GENERAL: 'repliedGeneral',
  UNSUBSCRIBED: 'unsubscribed', BOUNCED: 'bounced', ERROR: 'errors', DO_NOT_CONTACT: 'doNotContact',
  DUPLICATE: 'duplicates', NO_EMAIL: 'noEmail', CALL_BOOKED: 'callBooked', PILOT: 'pilot', WON: 'won', LOST: 'lost',
  INVALID_EMAIL: 'invalidEmail'
};

function newBucket_(name) {
  const b = { name: name, total: 0, withEmail: 0, contacted: 0 };
  Object.keys(STATUS_COUNTER_KEYS_).forEach(k => { b[STATUS_COUNTER_KEYS_[k]] = 0; });
  return b;
}

function pct_(num, den) {
  return den > 0 ? (num / den * 100).toFixed(1) + '%' : '0.0%';
}

function withRates_(b) {
  // Leads in the pipeline replied too (positively, to get there).
  const positive = b.repliedMore + b.callBooked + b.pilot + b.won + b.lost;
  const replies = positive + b.repliedNo + b.repliedGeneral + b.unsubscribed;
  const delivered = b.contacted - b.bounced;
  b.replies = replies;
  b.replyRate = pct_(replies, delivered);
  b.positiveRate = pct_(positive, delivered);
  return b;
}

function triggerInstalled_(handler) {
  return ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === handler);
}

// ---------- send window, in each lead's local time ----------

function sendDays_() {
  return settingStr_('SEND_DAYS').split(/[\s,;]+/).map(d => d.slice(0, 3).toLowerCase()).filter(Boolean);
}

/**
 * The send window in minutes after midnight (each lead's local time), from Settings SEND_WINDOW_START/END.
 * If either doesn't read as a time, or the start isn't before the end, it falls back to 10:00 AM-3:00 PM
 * (valid: false, which the self-test reports).
 */
function sendWindowMinutes_() {
  const start = parseTimeOfDay_(settingStr_('SEND_WINDOW_START'));
  const end = parseTimeOfDay_(settingStr_('SEND_WINDOW_END'));
  if (!isNaN(start) && !isNaN(end) && start < end) return { start: start, end: end, valid: true };
  return { start: 600, end: 900, valid: false };
}

/** e.g. "10:00 AM-3:00 PM" */
function windowText_() {
  const w = sendWindowMinutes_();
  return formatTimeOfDay_(w.start) + '-' + formatTimeOfDay_(w.end);
}

/** The time zone a lead's emails are timed to: its city's or country's, else the script's. */
function leadZone_(table, i) {
  return leadTimeZone_(table.column('country')[i], table.column('city')[i]) || tz_();
}

/**
 * Returns zone -> {tz, open, localTime}: whether it's inside the send window there right now.
 * Cached per run, since thousands of leads share a handful of zones.
 */
function windowChecker_(now) {
  const at = now || new Date();
  const w = sendWindowMinutes_();
  const start = w.start;
  const end = w.end;
  const days = sendDays_();
  const cache = {};
  return zone => {
    if (!cache[zone]) {
      const minutes = Number(Utilities.formatDate(at, zone, 'H')) * 60 + Number(Utilities.formatDate(at, zone, 'm'));
      const day = Utilities.formatDate(at, zone, 'EEE').slice(0, 3).toLowerCase();
      cache[zone] = {
        tz: zone,
        open: days.indexOf(day) !== -1 && minutes >= start && minutes < end,
        localTime: Utilities.formatDate(at, zone, 'EEE HH:mm')
      };
    }
    return cache[zone];
  };
}

/** Distinct time zones of leads still in the cadence (READY, or waiting for a follow-up). */
function pendingZones_(table) {
  const seen = {};
  for (let i = 0; i < table.size; i++) {
    const st = table.status(i);
    if (st === STATUS.READY || st === STATUS.SENT_E1 || st === STATUS.SENT_BUMP) seen[leadZone_(table, i)] = true;
  }
  return Object.keys(seen);
}

/** For the dashboard and self-test: the window, and the local time in each lead time zone right now. */
function sendWindow_(table) {
  const check = windowChecker_();
  const w = sendWindowMinutes_();
  const zones = pendingZones_(table || new LeadTable_()).map(z => Object.assign({ label: String(z).split('/').pop().replace(/_/g, ' ') }, check(z)));
  const hhmm = m => (m >= 1440 ? '23:59' : ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2));
  return {
    open: zones.some(z => z.open),
    valid: w.valid,
    start: w.start, // minutes after midnight
    end: w.end,
    startText: formatTimeOfDay_(w.start),
    endText: formatTimeOfDay_(w.end),
    startHHMM: hhmm(w.start), // for <input type="time">
    endHHMM: hhmm(w.end),
    days: settingStr_('SEND_DAYS'),
    dayList: WEEK_DAYS_.filter(d => sendDays_().indexOf(d.toLowerCase()) !== -1),
    zones: zones
  };
}

const WEEK_DAYS_ = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Saves the send window from the dashboard (also editable in the Settings sheet).
 * @param {string} start  e.g. "10:00", "10:30 AM"
 * @param {string} end    e.g. "15:00", "3 PM"
 * @param {string[]|string} days  e.g. ["Mon", "Tue"] or "Mon,Tue"
 */
function updateSendWindow_(start, end, days) {
  const s = parseTimeOfDay_(start);
  const e = parseTimeOfDay_(end);
  if (isNaN(s) || isNaN(e)) throw new Error('Use times like 10:00 AM or 15:30.');
  if (s >= e) throw new Error('The start time must be before the end time.');
  const wanted = (Array.isArray(days) ? days : String(days || '').split(/[\s,;]+/)).map(d => String(d).trim().slice(0, 3).toLowerCase());
  const list = WEEK_DAYS_.filter(d => wanted.indexOf(d.toLowerCase()) !== -1);
  if (list.length === 0) throw new Error('Pick at least one day.');
  setSetting_('SEND_WINDOW_START', formatTimeOfDay_(s));
  setSetting_('SEND_WINDOW_END', formatTimeOfDay_(e));
  setSetting_('SEND_DAYS', list.join(','));
  return sendWindow_();
}

/** Dashboard switches (Live sending, Pause). Only writes the setting; never schedules anything. */
function updateSetting_(key, value) {
  if (UI_EDITABLE_SETTINGS.indexOf(key) === -1) throw new Error('Setting cannot be changed from the dashboard: ' + key);
  if (key === 'OPENROUTER_MODEL') {
    const model = String(value || '').trim() || 'xingchen-agi/xing4.0-29b-a4b:free';
    setSetting_(key, model);
    return { key: key, value: model };
  }
  const on = value === true || /^(true|yes|1|on)$/i.test(String(value));
  setSetting_(key, on ? 'TRUE' : 'FALSE');
  // A pause you set or lift yourself replaces any automatic bounce-rate pause note.
  if (key === 'PAUSED') PropertiesService.getScriptProperties().deleteProperty('PAUSE_REASON');
  return { key: key, value: on };
}

function toggleFollowups_() {
  const next = !isFollowupsAllowed_();
  setSetting_('ALLOW_FOLLOWUPS', next ? 'TRUE' : 'FALSE');
  return { allowFollowups: next, message: next ? 'Automated follow-ups enabled (Bump & Breakup).' : 'Automated follow-ups disabled. Only Email 1 will be sent.' };
}

/** One pass over Master Leads for KPIs, country/niche funnels, and (optionally) the reply lists the digest needs. */
function buildDashboard_(opts) {
  const table = new LeadTable_();
  const countries = table.column('country');
  const niches = table.column('niche');
  const lastContacts = table.column('lastContact');
  const responseDates = table.column('responseDate');
  const branchSent = table.column('branchSent');
  const intents = table.column('intent');
  const bumpDays = settingNum_('BUMP_DELAY_DAYS');
  const breakupDays = settingNum_('BREAKUP_DELAY_DAYS');

  const stageAts = table.column('stageAt');
  const dealValues = table.column('dealValue');
  const dmSents = table.column('dmSent');
  const dmCounts = table.column('dmCount');
  const dmReplieds = table.column('dmReplied');
  const dmDays = settingNum_('DM_FOLLOWUP_DAYS');
  const overview = newBucket_('All');
  overview.dmSent = 0;   // leads you've opened a WhatsApp DM for
  overview.dmDue = 0;    // waiting for their WhatsApp follow-up
  overview.dmReplied = 0;
  overview.followupsDue = 0;
  overview.needsAction = 0;
  overview.repliesLast24h = 0;
  overview.openValue = 0; // deal value of CALL_BOOKED + PILOT
  overview.wonValue = 0;
  const byCountry = {};
  const byNiche = {};
  const recentReplies = [];
  const needsAction = [];
  const dayAgo = Date.now() - 86400000;

  for (let i = 0; i < table.size; i++) {
    const status = table.status(i);
    const hasEmail = isValidEmail_(table.sendTo(i));
    const country = String(countries[i] || '').trim() || 'Unknown';
    const niche = String(niches[i] || '').trim() || 'General';
    const buckets = [
      overview,
      byCountry[country] || (byCountry[country] = newBucket_(country)),
      byNiche[niche] || (byNiche[niche] = newBucket_(niche))
    ];
    buckets.forEach(b => {
      b.total++;
      if (hasEmail) b.withEmail++;
      if (CONTACTED_STATUSES.indexOf(status) !== -1) b.contacted++;
      const key = STATUS_COUNTER_KEYS_[status];
      if (key) b[key]++;
    });

    const days = daysSince_(lastContacts[i]);
    if ((status === STATUS.SENT_E1 && days !== null && days >= bumpDays) ||
        (status === STATUS.SENT_BUMP && days !== null && days >= breakupDays)) {
      overview.followupsDue++;
    }

    const isReplied = ENGAGED_STATUSES.indexOf(status) !== -1 || status === STATUS.UNSUBSCRIBED;
    const responded = toDate_(responseDates[i]);
    const isHumanReply = isReplied && !/auto-reply|bounced/i.test(String(intents[i]));
    if (isHumanReply && responded && responded.getTime() >= dayAgo) {
      overview.repliesLast24h++;
      if (opts.includeLists) recentReplies.push(i);
    }
    if (needsAction_(status, branchSent[i], responseDates[i], stageAts[i])) {
      overview.needsAction++;
      if (opts.includeLists) needsAction.push(i);
    }
    const value = Number(dealValues[i]) || 0;
    if (status === STATUS.CALL_BOOKED || status === STATUS.PILOT) overview.openValue += value;
    if (status === STATUS.WON) overview.wonValue += value;
    if (Number(dmCounts[i]) > 0) overview.dmSent++;
    if (String(dmReplieds[i] || '').trim()) overview.dmReplied++;
    if (dmFollowUpDue_(status, dmSents[i], dmCounts[i], dmReplieds[i], dmDays)) overview.dmDue++;
  }

  const sortList = list => Object.keys(list).map(k => withRates_(list[k])).sort((a, b) => b.total - a.total);
  const warmup = warmupInfo_();
  let scriptMailQuota = null;
  try {
    scriptMailQuota = MailApp.getRemainingDailyQuota();
  } catch (e) {
    scriptMailQuota = null;
  }
  const result = {
    overview: withRates_(overview),
    byCountry: sortList(byCountry),
    byNiche: sortList(byNiche).slice(0, 12),
    settings: {
      testMode: isTestMode_(),
      sendWindow: sendWindow_(table),
      dailyLimit: warmup.limit,
      dailyAllowance: warmup.allowance,
      warmupActive: warmup.enabled,
      warmupDay: warmup.day,
      warmupStart: settingNum_('WARMUP_START_PER_DAY'),
      warmupIncrease: settingNum_('WARMUP_INCREASE_PER_DAY'),
      sendsToday: sendsToday_(),
      sendsLeftToday: sendsLeftToday_(),
      defaultBatchSize: Math.min(MAX_BATCH_SIZE, settingNum_('DEFAULT_BATCH_SIZE')),
      maxBatchSize: MAX_BATCH_SIZE,
      bumpDays: bumpDays,
      breakupDays: breakupDays,
      senderName: settingStr_('SENDER_NAME'),
      senderEmail: senderAddress_(),
      provider: usingHostinger_() ? 'HOSTINGER' : 'GMAIL',
      isWorkspace: !/@(gmail|googlemail)\.com$/i.test(myAddress_()),
      scriptMailQuota: scriptMailQuota,
      notifyEmail: notifyAddress_(),
      spreadsheetUrl: getSpreadsheet_().getUrl(),
      dashboardUrl: dashboardUrl_(),
      dailySweepScheduled: triggerInstalled_(DAILY_SWEEP_HANDLER),
      digestHour: settingNum_('DIGEST_HOUR'),
      paused: isPaused_(),
      pauseReason: isPaused_() ? pauseReason_() : '',
      bounce: bounceStats_(table),
      bouncePausePercent: settingNum_('BOUNCE_PAUSE_PERCENT'),
      allowFollowups: isFollowupsAllowed_(),
      dmFollowupDays: dmDays,
      suppression: suppressionStatus_(),
      ai: aiStatus_(),
      skipCountries: splitList_(settingStr_('SKIP_COUNTRIES')),
      skipNiches: splitList_(settingStr_('SKIP_NICHES')),
      allNiches: Object.keys(byNiche).filter(Boolean).sort()
    }
  };
  result.countries = result.byCountry.map(c => c.name);

  if (opts.includeLists) {
    const byNewest = (a, b) => (toDate_(responseDates[b]) || 0) - (toDate_(responseDates[a]) || 0);
    const toItem = i => ({
      leadId: String(table.column('id')[i]),
      company: String(table.column('company')[i] || ''),
      country: String(countries[i] || ''),
      email: table.sendTo(i),
      status: table.status(i),
      intent: String(intents[i] || ''),
      snippet: String(table.column('snippet')[i] || ''),
      replyTime: fmtDate_(responseDates[i]),
      threadUrl: threadUrl_(table.column('threadId')[i])
    });
    result.recentReplies = recentReplies.sort(byNewest).slice(0, 25).map(toItem);
    result.needsActionList = needsAction.sort(byNewest).slice(0, 25).map(toItem);
  }
  return result;
}

/** Paginated, filtered lead rows for the dashboard table (dates pre-formatted: google.script.run can't return Date). */
function listLeads_(page, pageSize, statusFilter, countryFilter, search) {
  const table = new LeadTable_();
  const ids = table.column('id');
  const companies = table.column('company');
  const firstNames = table.column('firstName');
  const countries = table.column('country');
  const categories = table.column('niche');
  const branchSent = table.column('branchSent');
  const responseDates = table.column('responseDate');
  const stageAts = table.column('stageAt');
  const dealValues = table.column('dealValue');
  const dmSents = table.column('dmSent');
  const dmCounts = table.column('dmCount');
  const dmReplieds = table.column('dmReplied');
  const dmDays = settingNum_('DM_FOLLOWUP_DAYS');
  const statusF = String(statusFilter || 'ALL');
  const countryF = String(countryFilter || 'ALL').toLowerCase();
  const q = String(search || '').trim().toLowerCase();
  const waiting = i => needsAction_(table.status(i), branchSent[i], responseDates[i], stageAts[i]);
  const dmDue = i => dmFollowUpDue_(table.status(i), dmSents[i], dmCounts[i], dmReplieds[i], dmDays);

  const matches = [];
  for (let i = 0; i < table.size; i++) {
    const status = table.status(i);
    if (statusF === 'NEEDS_ACTION') {
      if (!waiting(i)) continue;
    } else if (statusF === 'DM_DUE') {
      if (!dmDue(i)) continue;
    } else if (statusF !== 'ALL' && status !== statusF) {
      continue;
    }
    if (countryF !== 'all' && String(countries[i]).trim().toLowerCase() !== countryF) continue;
    if (q) {
      const hay = [ids[i], companies[i], table.sendTo(i), firstNames[i], categories[i], countries[i]].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) continue;
    }
    matches.push(i);
  }
  const lastContacts = table.column('lastContact');
  const latest = i => Math.max(Number(toDate_(responseDates[i]) || 0), Number(toDate_(lastContacts[i]) || 0));
  if (statusF === 'NEEDS_ACTION' || statusF.indexOf('REPLIED_') === 0) {
    matches.sort((a, b) => (toDate_(responseDates[b]) || 0) - (toDate_(responseDates[a]) || 0));
  } else if (PIPELINE_STATUSES.indexOf(statusF) !== -1) {
    matches.sort((a, b) => (toDate_(stageAts[b]) || 0) - (toDate_(stageAts[a]) || 0));
  } else if (statusF === 'DM_DUE') {
    matches.sort((a, b) => (toDate_(dmSents[a]) || 0) - (toDate_(dmSents[b]) || 0)); // longest waiting first
  } else if (statusF === 'ALL') {
    // Work first: leads waiting on you, then open deals and other replies, then the active cadence, then READY, then the rest.
    const rank = i => {
      const st = table.status(i);
      if (waiting(i)) return 0;
      if (REPLIED_STATUSES.indexOf(st) !== -1 || st === STATUS.CALL_BOOKED || st === STATUS.PILOT) return 1;
      if (SENT_STATUSES.indexOf(st) !== -1) return 2;
      return st === STATUS.READY ? 3 : 4;
    };
    const ranks = {};
    matches.forEach(i => { ranks[i] = rank(i); });
    matches.sort((a, b) => ranks[a] - ranks[b] || (ranks[a] <= 2 ? latest(b) - latest(a) : 0) || a - b);
  } else if (SENT_STATUSES.indexOf(statusF) !== -1) {
    matches.sort((a, b) => latest(b) - latest(a));
  }

  const size = Math.min(100, Math.max(5, Number(pageSize) || 25));
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const current = Math.min(pages, Math.max(1, Number(page) || 1));
  const phones = table.column('phone');
  const waNumbers = table.column('whatsapp');

  const leads = matches.slice((current - 1) * size, current * size).map(i => {
    const status = table.status(i);
    const country = String(countries[i] || '').trim();
    return {
      id: String(ids[i]),
      company: String(companies[i] || ''),
      contact: String(firstNames[i] || ''),
      email: table.sendTo(i),
      country: country,
      category: String(categories[i] || ''),
      status: status,
      lastContact: fmtDate_(table.column('lastContact')[i]),
      responseDate: fmtDate_(responseDates[i]),
      intent: String(table.column('intent')[i] || ''),
      snippet: String(table.column('snippet')[i] || ''),
      branchSent: fmtDate_(branchSent[i]),
      needsAction: waiting(i),
      engaged: ENGAGED_STATUSES.indexOf(status) !== -1,
      dealValue: dealValues[i] === '' || dealValues[i] === null ? '' : Number(dealValues[i]) || 0,
      threadUrl: threadUrl_(table.column('threadId')[i]),
      whatsapp: String(waNumbers[i] || '') || normalizeWhatsAppNumber_(phones[i], country),
      dm: String(table.column('dm')[i] || ''),
      dmSent: fmtDate_(dmSents[i]),
      dmCount: Number(dmCounts[i]) || 0,
      dmReplied: fmtDate_(dmReplieds[i]),
      dmDue: dmDue(i),
      dmFollowUp: dmDue(i) ? dmFollowUpText_(firstNames[i], companies[i]) : ''
    };
  });

  return { total: matches.length, page: current, pages: pages, pageSize: size, leads: leads };
}

function leadDetail_(leadId) {
  const table = new LeadTable_();
  const lead = table.row(table.findIndexById(leadId));
  const str = v => String(v === null || v === undefined ? '' : v);
  return {
    id: str(lead.id),
    company: lead.company,
    firstName: str(lead.firstName),
    country: lead.country,
    city: str(lead.city),
    category: str(lead.category) || str(lead.niche),
    website: str(lead.website),
    sendTo: lead.sendTo,
    rawEmail: str(lead.rawEmail),
    phone: str(lead.phone).replace(/\.0+$/, ''),
    whatsapp: str(lead.whatsapp) || normalizeWhatsAppNumber_(lead.phone, lead.country),
    status: lead.status,
    dossier: str(lead.dossier),
    anchor: str(lead.anchor),
    subject: str(lead.subject),
    e1: lead.e1 ? withOptOut_(lead.e1) : '',
    bump: str(lead.bump),
    breakup: str(lead.breakup),
    more: lead.more ? withBookingLink_(lead.more) : '', // as it will be sent (raw.more below is what's stored)
    no: str(lead.no),
    dm: str(lead.dm),
    dmBy: str(lead.dmBy),
    emailBy: str(lead.emailBy),
    emailCheck: str(lead.emailCheck),
    dmSent: fmtDate_(lead.dmSent),
    dmCount: Number(lead.dmCount) || 0,
    dmReplied: fmtDate_(lead.dmReplied),
    dmDue: dmFollowUpDue_(lead.status, lead.dmSent, lead.dmCount, lead.dmReplied, settingNum_('DM_FOLLOWUP_DAYS')),
    dmFollowUp: dmFollowUpText_(lead.firstName, lead.company),
    suppressed: isSuppressed_(lead.sendTo, suppressionList_()),
    replyDraft: str(lead.replyDraft),
    intent: str(lead.intent),
    snippet: str(lead.snippet),
    responseDate: fmtDate_(lead.responseDate),
    lastContact: fmtDate_(lead.lastContact),
    branchSent: fmtDate_(lead.branchSent),
    engaged: ENGAGED_STATUSES.indexOf(lead.status) !== -1,
    dealValue: lead.dealValue === '' || lead.dealValue === null ? '' : Number(lead.dealValue) || 0,
    stageAt: fmtDate_(lead.stageAt),
    threadUrl: threadUrl_(lead.threadId),
    // Exactly what's stored, for editing (Email 1 above shows the opt-out line added at send time).
    raw: { subject: str(lead.subject), e1: str(lead.e1), bump: str(lead.bump), breakup: str(lead.breakup), more: str(lead.more), no: str(lead.no),
      dm: str(lead.dm), replyDraft: str(lead.replyDraft) }
  };
}

/** The sweep (button, or the opt-in daily schedule): scan replies → due follow-ups → digest email. */
function runDailySweep_() {
  const errors = [];
  const safely = (label, fn) => {
    try {
      return fn();
    } catch (e) {
      errors.push(label + ': ' + e.message);
      return null;
    }
  };

  const deadline = Date.now() + RUN_BUDGET_MS;
  const scan = safely('Reply scan', () => scanInboxForReplies_());
  const followups = safely('Follow-ups', () => sendDueFollowUps_({ deadline: deadline }));
  safely('Counter cleanup', () => pruneSendCounters_());
  const dash = buildDashboard_({ includeLists: true });

  const digest = buildDigest_(scan, followups, dash, errors);
  MailApp.sendEmail({ to: notifyAddress_(), subject: digest.subject, htmlBody: digest.html, name: 'AKcelerateHQ Outreach OS' });

  return {
    success: errors.length === 0,
    errors: errors,
    scanResult: scan || { repliesFound: [], count: 0 },
    followupResult: followups || { sentCount: 0 },
    digestTo: notifyAddress_()
  };
}

function buildDigest_(scan, followups, dash, errors) {
  const o = dash.overview;
  const s = dash.settings;
  const today = Utilities.formatDate(new Date(), tz_(), 'EEEE, d MMMM yyyy');
  const yesterdayKey = 'SENT_COUNT_' + Utilities.formatDate(new Date(Date.now() - 86400000), tz_(), 'yyyyMMdd');
  const sentYesterday = Number(PropertiesService.getScriptProperties().getProperty(yesterdayKey) || 0);
  const e = escapeHtml_;
  const cell = 'padding:8px 10px;border-bottom:1px solid #e5e7eb;';
  const webAppUrl = dashboardUrl_();

  const kpi = (value, label, color) =>
    '<td style="padding:12px;text-align:center;background:#f3f4f6;border-radius:6px;">' +
    '<div style="font-size:22px;font-weight:800;color:' + color + ';">' + e(value) + '</div>' +
    '<div style="font-size:11px;color:#4b5563;text-transform:uppercase;font-weight:600;">' + e(label) + '</div></td>';

  const intentBadge = intent => {
    const positive = /interested/i.test(intent);
    const negative = /no|unsubscribe/i.test(intent);
    const style = positive ? 'background:#d1fae5;color:#065f46;' : negative ? 'background:#fee2e2;color:#991b1b;' : 'background:#e0e7ff;color:#3730a3;';
    return '<span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:bold;' + style + '">' + e(intent) + '</span>';
  };

  const replyRows = list => list.length === 0
    ? '<tr><td colspan="3" style="padding:16px;text-align:center;color:#6b7280;">Nothing here.</td></tr>'
    : list.map(r =>
      '<tr><td style="' + cell + 'font-weight:700;color:#111827;">' + e(r.company) +
      '<br><span style="font-size:11px;font-weight:normal;color:#6b7280;">' + e(r.email) + ' · ' + e(r.country) + ' · ' + e(r.replyTime) + '</span></td>' +
      '<td style="' + cell + '">' + intentBadge(r.intent) + '</td>' +
      '<td style="' + cell + 'font-size:12px;color:#374151;">"' + e(r.snippet) + '"' +
      (r.threadUrl ? '<br><a href="' + e(r.threadUrl) + '" style="font-size:11px;color:#2563eb;">Open thread →</a>' : '') + '</td></tr>'
    ).join('');

  const countryRows = dash.byCountry.map(c =>
    '<tr><td style="' + cell + 'font-weight:600;">' + e(c.name) + '</td>' +
    '<td style="' + cell + 'text-align:center;">' + c.contacted + '</td>' +
    '<td style="' + cell + 'text-align:center;color:#059669;font-weight:700;">' + c.repliedMore + '</td>' +
    '<td style="' + cell + 'text-align:center;">' + c.replyRate + '</td>' +
    '<td style="' + cell + 'text-align:center;">' + c.ready + '</td></tr>'
  ).join('');

  const section = (title, color) =>
    '<h3 style="font-size:15px;margin:24px 0 8px;color:#111827;border-bottom:2px solid ' + color + ';padding-bottom:4px;">' + title + '</h3>';

  const notices = [];
  if (s.testMode) notices.push('TEST_MODE is ON: emails are going to ' + e(s.notifyEmail) + ' as previews, not to leads. Set TEST_MODE to FALSE in the Settings sheet to go live.');
  if (s.paused) notices.push(s.pauseReason ? '⏸ ' + e(s.pauseReason) : '⏸ Sending is paused.');
  errors.forEach(err => notices.push('Error: ' + e(err)));
  if (followups && followups.message) notices.push(e(followups.message));
  if (!s.testMode && o.ready > 0) {
    notices.push('New Email 1s only go out when you click "Send Next Batch" on the dashboard (' + s.sendsLeftToday + ' sends left today' +
      (s.warmupActive ? ', warm-up day ' + s.warmupDay : '') + ').');
  }

  const html =
    '<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">' +
    '<div style="background:#111827;padding:20px;color:#fff;">' +
    '<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#60a5fa;font-weight:bold;">AKcelerateHQ Outreach OS</div>' +
    '<h2 style="margin:6px 0 0;font-size:20px;">Daily Campaign Digest · ' + e(today) + '</h2></div>' +
    '<div style="padding:20px;">' +
    (notices.length ? '<div style="background:#fef3c7;color:#92400e;padding:10px 12px;border-radius:6px;font-size:12px;margin-bottom:16px;">' + notices.join('<br>') + '</div>' : '') +
    '<table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px;"><tr>' +
    kpi(o.repliesLast24h, 'Replies (24h)', '#059669') +
    kpi(o.needsAction, 'Need your reply', '#dc2626') +
    kpi(sentYesterday, 'Sent yesterday', '#2563eb') +
    kpi(o.followupsDue, 'Follow-ups due', '#7c3aed') +
    kpi(s.sendsLeftToday + ' / ' + s.dailyAllowance, 'Allowance today', '#d97706') +
    '</tr></table>' +
    section('🚨 Waiting for your reply (' + o.needsAction + ')', '#dc2626') +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;">' + replyRows(dash.needsActionList || []) + '</table>' +
    section('📥 Replies in the last 24 hours', '#2563eb') +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;">' + replyRows(dash.recentReplies || []) + '</table>' +
    section('🌍 Country performance', '#10b981') +
    '<table style="width:100%;border-collapse:collapse;font-size:12px;"><tr style="background:#f9fafb;font-size:11px;text-transform:uppercase;color:#6b7280;">' +
    '<th style="' + cell + 'text-align:left;">Country</th><th style="' + cell + '">Contacted</th><th style="' + cell + '">Interested</th><th style="' + cell + '">Reply rate</th><th style="' + cell + '">Ready</th></tr>' +
    countryRows + '</table>' +
    '<p style="font-size:13px;color:#111827;margin-top:20px;"><b>Deals:</b> ' + o.callBooked + ' calls booked · ' + o.pilot + ' pilots' +
    (o.openValue ? ' (' + e(o.openValue.toLocaleString('en-US')) + ' open)' : '') + ' · ' + o.won + ' won' +
    (o.wonValue ? ' (' + e(o.wonValue.toLocaleString('en-US')) + ')' : '') + ' · ' + o.lost + ' lost</p>' +
    (o.dmSent ? '<p style="font-size:13px;color:#111827;margin-top:8px;"><b>WhatsApp:</b> ' + o.dmSent + ' DMed · ' + o.dmReplied +
      ' replied · ' + o.dmDue + ' follow-up' + (o.dmDue === 1 ? '' : 's') + ' due</p>' : '') +
    '<p style="font-size:12px;color:#6b7280;margin-top:8px;">Campaign: ' + o.ready + ' ready · ' + o.contacted + ' contacted · ' +
    o.followupsDue + ' follow-ups due · ' + o.bounced + ' bounced · ' + o.unsubscribed + ' unsubscribed' +
    (scan ? ' · ' + scan.autoReplies + ' auto-replies ignored' : '') + '</p>' +
    (webAppUrl ? '<p style="text-align:center;"><a href="' + e(webAppUrl) + '" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:13px;">Open the dashboard</a></p>' : '') +
    '</div></div>';

  const subject = '📊 [AKcelerateHQ Outreach] ' + o.repliesLast24h + ' replies · ' + o.needsAction + ' need you · ' +
    sentYesterday + ' sent yesterday' + (s.testMode ? ' (TEST MODE)' : '') + ' · ' + today;
  return { subject: subject, html: html };
}
