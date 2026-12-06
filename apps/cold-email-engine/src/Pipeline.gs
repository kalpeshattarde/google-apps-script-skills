/**
 * Pipeline.gs — What happens after a lead replies: deal stages, the "needs your reply" rule, and the
 * bounce guard that pauses sending when too many emails bounce.
 *
 * Deal stages (Email Status): CALL_BOOKED → PILOT → WON / LOST, set by hand from the lead popup, with an
 * optional Deal Value. The reply scanner never changes a stage: a new reply only flags the lead as needing
 * your answer again. A lead in the pipeline is never sent a cold Email 1.
 *
 * Nothing here runs on a timer. The bounce check runs inside inbox scans you trigger (or the opt-in digest).
 * Only literal constants at top level (shared global scope, see AGENTS.md).
 */

const PIPELINE_LABELS_ = { CALL_BOOKED: 'Call booked', PILOT: 'Pilot', WON: 'Won', LOST: 'Lost' };

/**
 * True when a lead is waiting for your answer: it replied and you haven't sent a reply since, or (for a lead
 * in the pipeline) its latest reply came after you last moved its stage.
 */
function needsAction_(status, branchSent, responseDate, stageAt) {
  if (ENGAGED_STATUSES.indexOf(status) === -1 || branchSent) return false;
  if (PIPELINE_STATUSES.indexOf(status) === -1) return true;
  const replied = toDate_(responseDate);
  const moved = toDate_(stageAt);
  return !!replied && (!moved || replied.getTime() > moved.getTime());
}

/** "₹1,20,000", "120000", "1.2e5" → 120000. Blank → ''. Throws on anything that isn't a positive amount. */
function parseDealValue_(raw) {
  const s = String(raw === null || raw === undefined ? '' : raw).replace(/[,\s₹$€£]|rs\.?|inr|usd|aed/gi, '');
  if (!s) return '';
  const n = Number(s);
  if (!isFinite(n) || n < 0) throw new Error('Deal value must be a positive number, e.g. 120000.');
  return Math.round(n * 100) / 100;
}

/**
 * Moves a lead to a deal stage and/or sets its deal value (either may be left out).
 * @param {string} leadId
 * @param {string} stage  CALL_BOOKED | PILOT | WON | LOST, or '' to only change the value
 * @param {*} value       deal value; undefined = unchanged, '' = clear
 */
function setPipeline_(leadId, stage, value) {
  const st = String(stage || '').trim().toUpperCase();
  if (st && PIPELINE_STATUSES.indexOf(st) === -1) throw new Error('Unknown deal stage: ' + stage + '. Use Call booked, Pilot, Won or Lost.');
  const hasValue = value !== undefined && value !== null;
  if (!st && !hasValue) throw new Error('Pick a stage or enter a deal value.');
  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  const current = table.status(i);
  if (current === STATUS.UNSUBSCRIBED || current === STATUS.DO_NOT_CONTACT) {
    throw new Error(leadId + ' is ' + current + ', so it can\'t go into the pipeline.');
  }
  table.ensureColumns([DEAL_VALUE_HEADER, STAGE_AT_HEADER]);
  const updates = {};
  if (st) {
    updates.status = st;
    updates.stageAt = new Date();
  }
  if (hasValue) updates.dealValue = parseDealValue_(value);
  table.write(i, updates);

  const row = table.row(i);
  logEvent_({
    leadId: String(leadId), company: row.company, country: row.country, email: row.sendTo,
    step: st ? 'Pipeline: ' + PIPELINE_LABELS_[st] : 'Pipeline: deal value',
    status: st || current,
    snippet: row.dealValue !== '' ? 'Deal value ' + row.dealValue : ''
  });
  return { leadId: String(leadId), status: st || current, dealValue: row.dealValue === '' ? '' : Number(row.dealValue), stageAt: fmtDate_(row.stageAt) };
}

/** Leads emailed in the last BOUNCE_WINDOW_DAYS days, and how many of them bounced. */
function bounceStats_(table) {
  const lastContacts = table.column('lastContact');
  const since = Date.now() - BOUNCE_WINDOW_DAYS * 86400000;
  let sent = 0;
  let bounced = 0;
  for (let i = 0; i < table.size; i++) {
    const st = table.status(i);
    if (CONTACTED_STATUSES.indexOf(st) === -1) continue;
    const d = toDate_(lastContacts[i]);
    if (!d || d.getTime() < since) continue;
    sent++;
    if (st === STATUS.BOUNCED) bounced++;
  }
  return { days: BOUNCE_WINDOW_DAYS, sent: sent, bounced: bounced, rate: sent ? Math.round(bounced / sent * 1000) / 10 : 0 };
}

function pauseReason_() {
  return PropertiesService.getScriptProperties().getProperty('PAUSE_REASON') || '';
}

/**
 * Called by the reply scan when it found new bounces. Pauses all sending (and emails you) when the bounce
 * rate over the last BOUNCE_WINDOW_DAYS days is above BOUNCE_PAUSE_PERCENT. Returns what it did, or null.
 */
function autoPauseOnBounces_(table) {
  const limit = settingNum_('BOUNCE_PAUSE_PERCENT');
  if (limit <= 0 || isPaused_()) return null;
  const s = bounceStats_(table);
  if (s.sent < BOUNCE_MIN_SAMPLE || s.rate <= limit) return null;
  const reason = 'Auto-paused ' + fmtDate_(new Date()) + ': ' + s.bounced + ' of the ' + s.sent + ' leads emailed in the last ' +
    s.days + ' days bounced (' + s.rate + '%), above the ' + limit + '% limit (BOUNCE_PAUSE_PERCENT).';
  setSetting_('PAUSED', 'TRUE');
  PropertiesService.getScriptProperties().setProperty('PAUSE_REASON', reason);
  logEvent_({ step: 'Auto-pause: bounce rate', status: 'PAUSED', snippet: reason });
  try {
    MailApp.sendEmail(notifyAddress_(), '⚠️ [AKcelerateHQ Outreach] Sending paused: ' + s.rate + '% bounce rate',
      reason + '\n\nBounced leads are never emailed again. Check where the latest leads came from and how their addresses were found, ' +
      'then switch off "Pause all sending" on the dashboard to carry on.');
  } catch (e) {
    // The pause itself is what matters; the alert is a courtesy.
  }
  return Object.assign({ reason: reason }, s);
}
