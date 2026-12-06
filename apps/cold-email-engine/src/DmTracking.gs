/**
 * DmTracking.gs — WhatsApp DMs get a cadence like email: opening a WhatsApp DM from the dashboard records it
 * ("DM Sent", "DM Count"), and DM_FOLLOWUP_DAYS later, if you haven't marked a reply ("DM Replied"), the lead shows
 * as "DM follow-up due" with a short follow-up message ready to send. One follow-up per lead.
 *
 * WhatsApp has no API here, so nothing is sent automatically: the dashboard opens wa.me with the text typed in and
 * you press send in WhatsApp. "DM Sent" therefore means "opened in WhatsApp from the dashboard".
 * Leads who unsubscribed, are Do Not Contact, replied by email or are in the deal pipeline are never due.
 *
 * Only literal constants at top level (shared global scope, see AGENTS.md).
 */

/** Whether a lead is waiting for its (single) WhatsApp follow-up: exactly one DM so far. */
function dmFollowUpDue_(status, dmSent, dmCount, dmReplied, days) {
  if (Number(dmCount) !== 1 || String(dmReplied || '').trim()) return false;
  if ([STATUS.UNSUBSCRIBED, STATUS.DO_NOT_CONTACT].indexOf(status) !== -1 || ENGAGED_STATUSES.indexOf(status) !== -1) return false;
  const since = daysSince_(dmSent);
  return since !== null && since >= days;
}

/** The follow-up DM (under 50 words, same rules as every DM: no em dashes, never "free"). */
function dmFollowUpText_(firstName, company) {
  const name = String(firstName || '').trim();
  const brand = String(company || '').trim();
  const forBrand = brand && brand !== 'your team' && brand.length <= 40 ? ' for ' + brand : '';
  return (name ? 'hey ' + name + ', ' : 'hey, ') + 'bumping this in case it got buried. happy to show you how it would work' +
    forBrand + ', it takes 10 minutes. worth a quick chat?\n\nAlex, example.com';
}

/**
 * Records that a WhatsApp DM was opened for a lead ('first' or 'followup').
 * @return {{leadId, dmCount, dmSent, warning}}
 */
function logDm_(leadId, kind) {
  const table = new LeadTable_();
  table.ensureColumns(DM_TRACKING_HEADERS);
  const i = table.findIndexById(leadId);
  const status = table.status(i);
  const count = (Number(table.column('dmCount')[i]) || 0) + 1;
  const now = new Date();
  table.write(i, { dmSent: now, dmCount: count });
  const row = table.row(i);
  logEvent_({
    leadId: String(leadId), company: row.company, country: row.country, email: String(row.whatsapp || ''),
    step: kind === 'followup' ? 'WhatsApp DM follow-up' : 'WhatsApp DM', status: 'OPENED', snippet: 'DM #' + count
  });
  const blocked = [STATUS.UNSUBSCRIBED, STATUS.DO_NOT_CONTACT].indexOf(status) !== -1;
  return {
    leadId: String(leadId), dmCount: count, dmSent: fmtDate_(now),
    warning: blocked ? leadId + ' is ' + status + ': you may not want to message them.' : ''
  };
}

/** You got a reply on WhatsApp: the lead stops being due. Move it into the deal pipeline from the same popup. */
function markDmReplied_(leadId) {
  const table = new LeadTable_();
  table.ensureColumns(DM_TRACKING_HEADERS);
  const i = table.findIndexById(leadId);
  const now = new Date();
  table.write(i, { dmReplied: now });
  const row = table.row(i);
  logEvent_({ leadId: String(leadId), company: row.company, country: row.country, email: String(row.whatsapp || ''),
    step: 'WhatsApp reply (marked by you)', status: 'REPLIED' });
  return { leadId: String(leadId), dmReplied: fmtDate_(now) };
}
