/**
 * Controls.gs — Dashboard controls beyond the on/off switches:
 *   - every important setting, editable with validation (getSettingsForUi_ / saveSettings_)
 *   - editing a lead's emails before they go out (updateLeadCopy_)
 *   - pause and targeting: which countries and niches get emailed (isTargeted_ / saveTargeting_)
 *   - bulk actions on many leads at once (bulkAction_)
 *   - the Lead Finder endpoint (doPost in Code.gs): campaign contacts for de-duplication, and importLeads_
 */

// ---------- settings editor ----------

const EDITABLE_SETTINGS_ = [
  { key: 'DAILY_SEND_LIMIT', label: 'Daily send limit (ceiling)', type: 'int', min: 1, max: 2000, group: 'Sending' },
  { key: 'WARMUP_START_PER_DAY', label: 'Warm-up: emails on the first day', type: 'int', min: 0, max: 2000, group: 'Sending', hint: '0 = no warm-up' },
  { key: 'WARMUP_INCREASE_PER_DAY', label: 'Warm-up: added each sending day', type: 'int', min: 0, max: 2000, group: 'Sending' },
  { key: 'DEFAULT_BATCH_SIZE', label: '"Send Next Batch" size', type: 'int', min: 1, max: 100, group: 'Sending' },
  { key: 'SEND_DELAY_SECONDS', label: 'Pause between emails (seconds)', type: 'int', min: 0, max: 120, group: 'Sending' },
  { key: 'BOUNCE_PAUSE_PERCENT', label: 'Auto-pause above this bounce rate (%)', type: 'int', min: 0, max: 50, group: 'Sending', hint: 'last 14 days, 20+ sends; 0 = off' },
  { key: 'ALLOW_FOLLOWUPS', label: 'Allow automated email follow-ups (Bump & Breakup)', type: 'bool', group: 'Follow-ups', hint: 'TRUE = send follow-ups; FALSE = send only Email 1' },
  { key: 'BUMP_DELAY_DAYS', label: 'Days after Email 1 before the Bump', type: 'int', min: 1, max: 60, group: 'Follow-ups' },
  { key: 'BREAKUP_DELAY_DAYS', label: 'Days after the Bump before the Breakup', type: 'int', min: 1, max: 60, group: 'Follow-ups' },
  { key: 'DM_FOLLOWUP_DAYS', label: 'Days before a WhatsApp DM follow-up', type: 'int', min: 1, max: 60, group: 'Follow-ups' },
  { key: 'SENDER_NAME', label: 'Sender name leads see', type: 'text', min: 1, max: 80, group: 'Email' },
  { key: 'BOOKING_LINK', label: 'Booking link for calls', type: 'url', min: 0, max: 200, group: 'Email', hint: 'https://… added to "Want to know more" replies; blank = none' },
  { key: 'OPT_OUT_LINE', label: 'Line added to the end of Email 1', type: 'text', min: 0, max: 300, group: 'Email', hint: 'blank = no line' },
  { key: 'REPLY_TO_EMAIL', label: 'Reply-To address (Gmail sending only)', type: 'email', group: 'Email', hint: 'blank = replies come to the sending mailbox' },
  { key: 'DIGEST_NOTIFY_EMAIL', label: 'Daily digest and test previews go to', type: 'email', group: 'Digest', hint: 'blank = this Google account' },
  { key: 'DIGEST_HOUR', label: 'Daily digest hour (0-23, India time)', type: 'int', min: 0, max: 23, group: 'Digest', hint: 'used only if you schedule the digest' },
  { key: 'AI_DAILY_LIMIT', label: 'AI calls per day (max)', type: 'int', min: 0, max: 1000, group: 'AI writer', hint: '0 = AI writing off' },
  { key: 'AI_DM_INSTRUCTIONS', label: 'Extra instructions for AI Cold DMs', type: 'text', min: 0, max: 500, group: 'AI writer', hint: 'optional, one line' },
  { key: 'AI_REPLY_INSTRUCTIONS', label: 'Extra instructions for AI replies', type: 'text', min: 0, max: 500, group: 'AI writer', hint: 'optional, e.g. your booking link' }
];

function getSettingsForUi_() {
  return EDITABLE_SETTINGS_.map(s => {
    const def = SETTING_DEFAULTS.filter(d => d[0] === s.key)[0];
    return Object.assign({}, s, { value: settingStr_(s.key), description: def ? def[2] : '' });
  });
}

/** Checks one value against its schema entry; returns the cleaned value or throws a readable error. */
function cleanSettingValue_(s, raw) {
  const v = String(raw === null || raw === undefined ? '' : raw).trim();
  if (s.type === 'bool') {
    return /^(true|yes|1|on)$/i.test(v) ? 'TRUE' : 'FALSE';
  }
  if (s.type === 'int') {
    if (!/^\d+$/.test(v)) throw new Error(s.label + ': enter a whole number.');
    const n = Number(v);
    if (n < s.min || n > s.max) throw new Error(s.label + ': must be between ' + s.min + ' and ' + s.max + '.');
    return String(n);
  }
  if (s.type === 'email') {
    if (v && !isValidEmail_(v)) throw new Error(s.label + ': "' + v + '" isn\'t an email address.');
    return v.toLowerCase();
  }
  if (s.type === 'url') {
    if (v && !/^https:\/\/[^\s\/]+\.[^\s]+$/.test(v)) throw new Error(s.label + ': enter a full link starting with https://');
    if (v.length > s.max) throw new Error(s.label + ': at most ' + s.max + ' characters.');
    return v;
  }
  if (/[\r\n]/.test(v)) throw new Error(s.label + ': keep it on one line.');
  if (v.length < s.min) throw new Error(s.label + ' can\'t be empty.');
  if (v.length > s.max) throw new Error(s.label + ': at most ' + s.max + ' characters.');
  return v;
}

/** Saves any of the editable settings at once. Validates everything first, so a bad value changes nothing. */
function saveSettings_(values) {
  const input = values || {};
  const errors = [];
  const changes = [];
  EDITABLE_SETTINGS_.forEach(s => {
    if (!(s.key in input)) return;
    try {
      const v = cleanSettingValue_(s, input[s.key]);
      if (v !== settingStr_(s.key)) changes.push([s.key, v]);
    } catch (e) {
      errors.push(e.message);
    }
  });
  Object.keys(input).forEach(k => {
    if (!EDITABLE_SETTINGS_.some(s => s.key === k)) errors.push('Setting cannot be changed here: ' + k);
  });
  if (errors.length) throw new Error(errors.join(' '));
  changes.forEach(c => setSetting_(c[0], c[1]));
  // A new digest hour only takes effect when the daily trigger is re-created (only if you scheduled it).
  if (changes.some(c => c[0] === 'DIGEST_HOUR') && triggerInstalled_(DAILY_SWEEP_HANDLER)) scheduleDailySweep_();
  return { changed: changes.map(c => c[0]), settings: getSettingsForUi_() };
}

// ---------- editing a lead's emails ----------

const EDITABLE_COPY_FIELDS_ = ['subject', 'e1', 'bump', 'breakup', 'more', 'no', 'dm', 'replyDraft'];

/** Saves one piece of a lead's copy (raw text, as stored; Email 1's opt-out line is added at send time). */
function updateLeadCopy_(leadId, field, value) {
  if (EDITABLE_COPY_FIELDS_.indexOf(field) === -1) throw new Error('This part of the email can\'t be edited: ' + field);
  const text = String(value === null || value === undefined ? '' : value).replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  if (field === 'subject') {
    if (!text.trim()) throw new Error('The subject can\'t be empty.');
    if (/\n/.test(text) || text.length > 150) throw new Error('Keep the subject on one line, under 150 characters.');
  } else if (field === 'e1' && !text.trim()) {
    throw new Error('Email 1 can\'t be empty.');
  }
  if (text.length > 20000) throw new Error('That\'s too long for one email.');
  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  if (field === 'replyDraft') table.ensureColumns([REPLY_DRAFT_HEADER]); // a reply can be written by hand before any AI draft
  if (table.colIndex(field) === -1) throw new Error('Master Leads has no column for ' + field + '. Run "Initialize Sheets & Settings".');
  const updates = {};
  updates[field] = text;
  if (field === 'dm') {
    // A hand-written DM is yours: bulk AI runs and "Update Email Copy" leave it alone from now on.
    table.ensureColumns([DM_BY_HEADER]);
    updates.dmBy = 'Edited by hand, ' + fmtDate_(new Date());
  }
  table.write(i, updates);
  const warnings = [];
  if (/[—–]/.test(text)) warnings.push('it has an em/en dash, which reads as AI-written');
  if (/\{\w+\}/.test(text)) warnings.push('it has an unfilled {placeholder}');
  const status = table.status(i);
  if ((field === 'e1' || field === 'subject') && status !== STATUS.READY) warnings.push('Email 1 was already sent to this lead, so this only matters for your records');
  return { leadId: String(leadId), field: field, warnings: warnings };
}

// ---------- pause and targeting ----------

function isPaused_() {
  return settingBool_('PAUSED');
}

/** SKIP_COUNTRIES / SKIP_NICHES hold names separated by ";" (niche names can contain commas). */
function splitList_(raw) {
  return String(raw || '').split(';').map(s => s.trim()).filter(Boolean);
}

function skipLists_() {
  const lower = list => list.map(s => s.toLowerCase());
  return { countries: lower(splitList_(settingStr_('SKIP_COUNTRIES'))), niches: lower(splitList_(settingStr_('SKIP_NICHES'))) };
}

/** False when the lead's country or niche is switched off on the dashboard. */
function isTargeted_(table, i, skip) {
  const s = skip || skipLists_();
  if (!s.countries.length && !s.niches.length) return true;
  const country = String(table.column('country')[i] || '').trim().toLowerCase();
  const niche = String(table.column('niche')[i] || '').trim().toLowerCase();
  return s.countries.indexOf(country) === -1 && s.niches.indexOf(niche) === -1;
}

function saveTargeting_(skipCountries, skipNiches) {
  const clean = list => (Array.isArray(list) ? list : []).map(s => String(s).replace(/;/g, ',').trim()).filter(Boolean);
  setSetting_('SKIP_COUNTRIES', clean(skipCountries).join('; '));
  setSetting_('SKIP_NICHES', clean(skipNiches).join('; '));
  return { skipCountries: splitList_(settingStr_('SKIP_COUNTRIES')), skipNiches: splitList_(settingStr_('SKIP_NICHES')) };
}

// ---------- bulk actions ----------

const BULK_MAX_ = 200;

/**
 * action: 'dnc' (Do Not Contact), 'ready' (reset ERROR / DO_NOT_CONTACT / DUPLICATE / INVALID_EMAIL leads with an address), or
 * 'send' (Email 1 now, with the usual test mode, allowance, send window and targeting rules).
 */
function bulkAction_(leadIds, action) {
  const ids = (Array.isArray(leadIds) ? leadIds : []).map(String).filter(Boolean);
  if (!ids.length) throw new Error('Tick at least one lead first.');
  if (ids.length > BULK_MAX_) throw new Error('At most ' + BULK_MAX_ + ' leads at a time.');
  if (action === 'send') return Object.assign({ action: 'send' }, sendInitialEmails_({ leadIds: ids, batchSize: ids.length }));
  if (action !== 'dnc' && action !== 'ready') throw new Error('Unknown bulk action: ' + action);

  const table = new LeadTable_();
  const pos = {};
  table.column('id').forEach((v, i) => { pos[String(v).trim()] = i; });
  const res = { action: action, updated: 0, skipped: 0, notFound: 0 };
  const dncAddresses = [];
  ids.forEach(id => {
    const i = pos[id];
    if (i === undefined) { res.notFound++; return; }
    const st = table.status(i);
    if (action === 'dnc') {
      if ([STATUS.DO_NOT_CONTACT, STATUS.UNSUBSCRIBED, STATUS.BOUNCED].indexOf(st) !== -1) { res.skipped++; return; }
      table.write(i, { status: STATUS.DO_NOT_CONTACT });
      dncAddresses.push(table.sendTo(i));
    } else {
      if ([STATUS.ERROR, STATUS.DO_NOT_CONTACT, STATUS.DUPLICATE, STATUS.INVALID_EMAIL].indexOf(st) === -1 || !isValidEmail_(table.sendTo(i))) { res.skipped++; return; }
      table.write(i, { status: STATUS.READY });
    }
    res.updated++;
  });
  if (dncAddresses.length) suppressAddresses_(dncAddresses, 'Marked Do Not Contact (bulk)');
  SpreadsheetApp.flush();
  return res;
}

// ---------- Lead Finder: contacts for de-duplication, and importing new leads ----------

const IMPORT_MAX_ = 500;
// Columns the Lead Finder may fill. Tracking columns (status, dates, threads) stay with the engine.
const IMPORT_HEADERS_ = ['Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'City (Standardized)',
  'Category', 'Lead Segment / Niche', 'Website (Standardized)', 'Email (Standardized)', 'Send To Email', 'Phone (Standardized)',
  'WhatsApp Number', 'Lead Research Dossier', 'Research Anchor', 'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)',
  'Email 4 Body (Breakup)', 'Follow-up: Want to know more', 'Follow-up: Said No / Not now',
  'Personalized Cold DM (LinkedIn/IG/WhatsApp)', 'Record Source'];
const DATE_HEADERS_ = ['Last Contact Date', 'Response Date', 'Branch Reply Sent', 'Stage Updated'];

function phoneKey_(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : '';
}

/** Every email address and phone already in the campaign, so the finder never offers them again. */
function campaignContacts_() {
  const table = new LeadTable_();
  const emails = {};
  const phones = {};
  const ids = table.column('id');
  const raw = table.column('rawEmail');
  const phone = table.column('phone');
  const wa = table.column('whatsapp');
  for (let i = 0; i < table.size; i++) {
    splitEmails_(raw[i]).concat([table.sendTo(i)]).forEach(e => { if (e) emails[e] = true; });
    [phone[i], wa[i]].forEach(p => { const k = phoneKey_(p); if (k) phones[k] = true; });
  }
  // The do-not-contact list too, so the finder never offers those people or companies again.
  const suppressed = suppressionList_();
  Object.keys(suppressed.emails).forEach(e => { emails[e] = true; });
  return { leads: ids.filter(String).length, emails: Object.keys(emails), phones: Object.keys(phones), suppressedDomains: Object.keys(suppressed.domains) };
}

/**
 * Appends new leads from the Lead Finder. Each lead is an object keyed by Master Leads column names.
 * Skips leads whose Lead ID or send-to address is already there; new leads start READY.
 */
function importLeads_(leads) {
  if (!Array.isArray(leads) || leads.length === 0) throw new Error('No leads to import.');
  if (leads.length > IMPORT_MAX_) throw new Error('Send at most ' + IMPORT_MAX_ + ' leads per request.');
  const table = new LeadTable_();
  table.ensureColumns(IMPORT_HEADERS_);

  const ids = {};
  const emails = {};
  table.column('id').forEach(v => { if (v) ids[String(v).trim()] = true; });
  const raw = table.column('rawEmail');
  for (let i = 0; i < table.size; i++) splitEmails_(raw[i]).concat([table.sendTo(i)]).forEach(e => { if (e) emails[e] = true; });

  const res = { added: 0, skippedDuplicates: 0, skippedSuppressed: 0, invalid: 0 };
  const suppressed = suppressionList_();
  const rows = [];
  leads.forEach(l => {
    const id = String((l && l['Lead ID']) || '').trim();
    const to = String((l && l['Send To Email']) || '').trim().toLowerCase();
    if (!id || !isValidEmail_(to) || !String(l['Email 1 Body'] || '').trim()) { res.invalid++; return; }
    if (ids[id] || emails[to]) { res.skippedDuplicates++; return; }
    if (isSuppressed_(to, suppressed)) { res.skippedSuppressed++; return; }
    ids[id] = true;
    emails[to] = true;
    rows.push(table.headers.map(h => {
      if (h === 'Email Status') return STATUS.READY;
      if (IMPORT_HEADERS_.indexOf(h) === -1) return '';
      const v = l[h];
      return v === undefined || v === null ? '' : String(v).slice(0, 45000);
    }));
  });

  if (rows.length) {
    const sheet = table.sheet;
    const start = sheet.getLastRow() + 1;
    const missingRows = start + rows.length - 1 - sheet.getMaxRows();
    if (missingRows > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missingRows);
    const range = sheet.getRange(start, 1, rows.length, table.headers.length);
    // Plain text, so a value like "=…" or "-98…" is never read as a formula or a number.
    range.setNumberFormat('@');
    DATE_HEADERS_.forEach(h => {
      const c = table.headers.indexOf(h);
      if (c !== -1) sheet.getRange(start, c + 1, rows.length, 1).setNumberFormat('yyyy-mm-dd hh:mm');
    });
    range.setValues(rows);
    SpreadsheetApp.flush();
  }
  res.added = rows.length;
  res.totalLeads = table.size + rows.length;
  return res;
}
