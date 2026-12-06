/**
 * Config.gs — Constants, Settings sheet access, spreadsheet resolution, locking,
 * logging and LeadTable_, the column-oriented accessor used by every operation.
 *
 * Master Leads holds ~6K rows with several 1KB email bodies each, so operations read
 * only the columns they need instead of getDataRange().getValues() on the whole sheet.
 *
 * Apps Script evaluates files alphabetically, so top-level constants that reference other
 * constants must live in this file (or later ones), never in Code.gs / CampaignEngine.gs.
 */

const SHEETS = { LEADS: 'Master Leads', LOGS: 'CampaignSends', SETTINGS: 'Settings' };

const STATUS = {
  READY: 'READY',
  NO_EMAIL: 'NO_EMAIL',
  DUPLICATE: 'DUPLICATE',
  SENT_E1: 'SENT_E1',
  SENT_BUMP: 'SENT_BUMP',
  SENT_BREAKUP: 'SENT_BREAKUP',
  REPLIED_MORE: 'REPLIED_MORE',
  REPLIED_NO: 'REPLIED_NO',
  REPLIED_GENERAL: 'REPLIED_GENERAL',
  UNSUBSCRIBED: 'UNSUBSCRIBED',
  BOUNCED: 'BOUNCED',
  ERROR: 'ERROR',
  DO_NOT_CONTACT: 'DO_NOT_CONTACT',
  // Set by "Check next 100 addresses" when the address's domain can't receive email. Never sent to.
  INVALID_EMAIL: 'INVALID_EMAIL',
  // Deal pipeline, set by hand from the dashboard once a conversation moves on.
  CALL_BOOKED: 'CALL_BOOKED',
  PILOT: 'PILOT',
  WON: 'WON',
  LOST: 'LOST'
};

const SENT_STATUSES = [STATUS.SENT_E1, STATUS.SENT_BUMP, STATUS.SENT_BREAKUP];
const REPLIED_STATUSES = [STATUS.REPLIED_MORE, STATUS.REPLIED_NO, STATUS.REPLIED_GENERAL];
const PIPELINE_STATUSES = [STATUS.CALL_BOOKED, STATUS.PILOT, STATUS.WON, STATUS.LOST];
// In conversation with you: they replied, or the deal moved into the pipeline.
const ENGAGED_STATUSES = REPLIED_STATUSES.concat(PIPELINE_STATUSES);
// Leads whose inbox activity the reply scanner watches.
const WATCHED_STATUSES = SENT_STATUSES.concat(ENGAGED_STATUSES);
const CONTACTED_STATUSES = WATCHED_STATUSES.concat([STATUS.UNSUBSCRIBED, STATUS.BOUNCED]);
// Statuses the dashboard may set by hand (Retry / Do Not Contact / manual intent).
const MANUAL_STATUSES = [STATUS.READY, STATUS.DO_NOT_CONTACT, STATUS.REPLIED_MORE, STATUS.REPLIED_NO,
  STATUS.REPLIED_GENERAL, STATUS.UNSUBSCRIBED];

// Logical column -> accepted header names (first match wins), so the engine works on the
// lean import sheet and on the original Combined_All_Leads_Final.xlsx alike.
const COLS = {
  id: ['Lead ID'],
  company: ['Clean Company Name', 'Lead Name (Standardized)', 'Company', 'Business name'],
  firstName: ['First Name (Extracted)'],
  country: ['Country (Standardized)', 'Country'],
  city: ['City (Standardized)', 'City'],
  niche: ['Lead Segment / Niche', 'Category'],
  category: ['Category', 'Industry/Niche', 'Lead Segment / Niche'],
  website: ['Website (Standardized)', 'Website'],
  rawEmail: ['Email (Standardized)', 'Email'],
  sendTo: ['Send To Email'],
  phone: ['Phone (Standardized)', 'Mobile (+91)', 'Phone (company)'],
  whatsapp: ['WhatsApp Number'],
  status: ['Email Status'],
  lastContact: ['Last Contact Date'],
  threadId: ['Gmail Thread ID'],
  responseDate: ['Response Date'],
  intent: ['Reply Intent'],
  snippet: ['Response Snippet'],
  branchSent: ['Branch Reply Sent'],
  dossier: ['Lead Research Dossier'],
  anchor: ['Research Anchor'],
  subject: ['Email 1 Subject'],
  e1: ['Email 1 Body'],
  bump: ['Follow-up: Ignored (Bump)'],
  breakup: ['Email 4 Body (Breakup)'],
  more: ['Follow-up: Want to know more'],
  no: ['Follow-up: Said No / Not now'],
  dm: ['Personalized Cold DM (LinkedIn/IG/WhatsApp)'],
  dmBy: ['DM Written By'],
  emailBy: ['Email Written By'],
  replyDraft: ['AI Reply Draft'],
  dealValue: ['Deal Value'],
  stageAt: ['Stage Updated'],
  emailCheck: ['Email Check'],
  dmSent: ['DM Sent'],
  dmCount: ['DM Count'],
  dmReplied: ['DM Replied']
};

const EMAIL_CHECK_HEADER = 'Email Check';
const DM_TRACKING_HEADERS = ['DM Sent', 'DM Count', 'DM Replied'];

const REPLY_DRAFT_HEADER = 'AI Reply Draft';
const DEAL_VALUE_HEADER = 'Deal Value';
const STAGE_AT_HEADER = 'Stage Updated';

// Who wrote a lead's Cold DM when it isn't the copywriter template (AI model or a hand edit). Bulk AI runs
// and "Update Email Copy" both leave a DM alone once this is filled, so paid AI output is never overwritten.
const DM_BY_HEADER = 'DM Written By';

// Columns the engine writes to; Setup appends any that are missing.
const TRACKING_HEADERS = ['Email Status', 'Send To Email', 'WhatsApp Number', 'Last Contact Date', 'Gmail Thread ID',
  'Response Date', 'Reply Intent', 'Response Snippet', 'Branch Reply Sent', 'Deal Value', 'Stage Updated'];

const LOG_HEADERS = ['Log ID', 'Lead ID', 'Company', 'Country', 'Recipient Email', 'Campaign Step', 'Subject',
  'Status', 'Timestamp', 'Snippet', 'Error', 'Gmail Thread ID'];

const SETTING_DEFAULTS = [
  ['TEST_MODE', 'TRUE', 'TRUE = every email goes to DIGEST_NOTIFY_EMAIL as a preview (max 3 per action) and no lead is marked as sent. Set to FALSE to go live.'],
  ['DAILY_SEND_LIMIT', '1500', 'Account ceiling: max emails per day (Google Workspace = 1500). Warm-up keeps the real daily allowance below this until it ramps up.'],
  ['WARMUP_START_PER_DAY', '100', 'Allowance on the first live sending day. Set to 0 to disable warm-up and use DAILY_SEND_LIMIT immediately.'],
  ['WARMUP_INCREASE_PER_DAY', '100', 'Added to the allowance for each day that emails were actually sent, until DAILY_SEND_LIMIT is reached'],
  ['SEND_WINDOW_START', '10:00 AM', 'Emails to a lead go out from this time in the LEAD\'S local time (time zone from its city or country). Type e.g. 10:00 AM, 10:30 or 9 AM. Also editable on the dashboard'],
  ['SEND_WINDOW_END', '3:00 PM', 'Emails to a lead stop at this time in the LEAD\'S local time, e.g. 3:00 PM or 15:30. Must be after the start. Branch replies to people who answered are not limited'],
  ['SEND_DAYS', 'Mon,Tue,Wed,Thu,Fri,Sat', 'Days emails go out, by each lead\'s local day (e.g. Mon,Tue,Wed,Thu,Fri)'],
  ['SENDER_NAME', 'Alex Morgan | Example Studio', 'Display name recipients see'],
  ['REPLY_TO_EMAIL', '', 'Optional Reply-To. Leave blank so replies land in this mailbox (needed for reply detection).'],
  ['DIGEST_NOTIFY_EMAIL', '', 'Receives the daily digest and test previews (blank = the account running the script)'],
  ['DEFAULT_BATCH_SIZE', '50', 'Initial emails per manual "Send Next Batch" (hard cap 100; one run stops after ~4.5 minutes)'],
  ['BUMP_DELAY_DAYS', '3', 'Days after Email 1 before the Bump, if no reply'],
  ['BREAKUP_DELAY_DAYS', '8', 'Days after the Bump before the final Breakup, if no reply'],
  ['SEND_DELAY_SECONDS', '3', 'Average pause between individual sends (randomised ±50% so sending looks natural)'],
  ['BOUNCE_PAUSE_PERCENT', '3', 'Switch on Pause automatically when more than this % of the leads emailed in the last 14 days bounced (checked whenever an inbox scan finds new bounces, once 20+ leads were emailed). 0 = never auto-pause'],
  ['DM_FOLLOWUP_DAYS', '3', 'Days after a WhatsApp DM (opened from the dashboard) before the lead shows as "DM follow-up due", if you haven\'t marked a reply. One follow-up per lead'],
  ['BOOKING_LINK', '', 'Optional link where leads book a call themselves (Google Calendar booking page, Calendly…). Added to the "Want to know more" reply when it is sent, and offered by AI replies. Must start with https://'],
  ['OPT_OUT_LINE', 'p.s. if this isn\'t relevant, just reply "no thanks" and i won\'t follow up.', 'Appended to Email 1 only (follow-ups sit in the same thread). Clear it to disable.'],
  ['DIGEST_HOUR', '9', 'Hour of day (0-23, script time zone) for the daily reply scan + digest email, if you schedule it from the menu (⏰ Schedule Daily Digest). Nothing is scheduled by default'],
  ['PAUSED', 'FALSE', 'TRUE = all sending to leads is paused (Email 1, follow-ups, auto-send). Replies to people who answered can still be sent. Switch on the dashboard'],
  ['SKIP_COUNTRIES', '', 'Countries that get no emails, separated by ; (blank = every country). Easier on the dashboard: Who gets emails'],
  ['SKIP_NICHES', '', 'Niches (Lead Segment / Niche) that get no emails, separated by ; (blank = every niche)'],
  ['AI_DAILY_LIMIT', '50', 'Most AI model calls per day for writing Cold DMs (protects your API credits; a DM that breaks the rules gets one retry, so 1-2 calls per lead). 0 = AI writing off. Connect a model on the dashboard'],
  ['AI_DM_INSTRUCTIONS', '', 'Optional extra instructions for the AI DM writer, e.g. "mention we work with Indian manufacturers". The built-in rules (under 50 words, no em dashes, never "free") always apply'],
  ['AI_REPLY_INSTRUCTIONS', '', 'Optional extra instructions for AI-drafted replies to people who answered, e.g. "book calls at calendly.com/example/15min". The built-in rules always apply'],
  ['ALLOW_FOLLOWUPS', 'TRUE', 'TRUE = send due follow-ups (Bump after 3 days, Breakup after 8 days). FALSE = disallow follow-ups; only Email 1 will be sent.'],
  ['OPENROUTER_MODEL', 'xingchen-agi/xing4.0-29b-a4b:free', 'AI model used to generate personalized cold copy via OpenRouter.'],
  ['OPENROUTER_TEMPERATURE', '0.3', 'Sampling temperature for AI copy generation (0.0 to 1.0).']
];

// Settings that existed in older versions and are ignored now. Setup marks them in the Settings sheet.
const RETIRED_SETTINGS = {
  AUTO_SEND_ENABLED: 'No longer used: the 10-minute auto-send timer was removed so nothing runs (or spends quota) on its own. Send from the dashboard.'
};

// Free Gmail accounts get conservative sending defaults (the defaults above assume Workspace at 1,500/day).
const CONSUMER_SETTING_OVERRIDES = { DAILY_SEND_LIMIT: '100', WARMUP_START_PER_DAY: '50', WARMUP_INCREASE_PER_DAY: '25' };

function isConsumerAccount_(email) {
  return /@(gmail|googlemail)\.com$/i.test(String(email || ''));
}

// Settings the dashboard may change directly (everything else is edited in the Settings sheet).
const UI_EDITABLE_SETTINGS = ['TEST_MODE', 'PAUSED', 'ALLOW_FOLLOWUPS', 'OPENROUTER_MODEL'];

const TEST_PREVIEW_CAP = 3;
const MAX_BATCH_SIZE = 100;
const RUN_BUDGET_MS = 4.5 * 60 * 1000; // stay well inside the 6-minute execution limit

// The only time-driven trigger the project may have, and only when you schedule it yourself.
const DAILY_SWEEP_HANDLER = 'dailyAutomatedSweepAndNotify';
// Handler of the removed 10-minute auto-send trigger; any copy still installed is deleted on sight.
const LEGACY_AUTO_SEND_HANDLER = 'autoSendTick';

// Bounce guard: the rate is measured over leads emailed in this many days, once at least this many were emailed.
const BOUNCE_WINDOW_DAYS = 14;
const BOUNCE_MIN_SAMPLE = 20;

let SS_CACHE_ = null;
let SETTINGS_CACHE_ = null;

function getSpreadsheet_() {
  if (SS_CACHE_) return SS_CACHE_;
  let ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {
    ss = null;
  }
  if (!ss) {
    const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (id) ss = SpreadsheetApp.openById(id);
  }
  if (!ss) throw new Error('NOT_SET_UP: no leads spreadsheet yet. Click "Set up now" on the dashboard (or run runSelfTest).');
  SS_CACHE_ = ss;
  return ss;
}

function getSheet_(name) {
  const sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('NOT_SET_UP: sheet "' + name + '" not found. Click "Set up now" on the dashboard (or run runSelfTest).');
  return sheet;
}

function getSettings_() {
  if (SETTINGS_CACHE_) return SETTINGS_CACHE_;
  const settings = {};
  SETTING_DEFAULTS.forEach(d => { settings[d[0]] = d[1]; });
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.SETTINGS);
  if (sheet && sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().forEach(r => {
      const key = String(r[0]).trim();
      if (key) settings[key] = String(r[1]).trim();
    });
  }
  SETTINGS_CACHE_ = settings;
  return settings;
}

function settingStr_(key) {
  const v = getSettings_()[key];
  return v === undefined || v === null ? '' : String(v).trim();
}

function settingNum_(key) {
  const n = Number(settingStr_(key));
  if (!isNaN(n) && settingStr_(key) !== '') return n;
  const def = SETTING_DEFAULTS.filter(d => d[0] === key)[0];
  return def ? Number(def[1]) : 0;
}

function settingBool_(key) {
  return /^(true|yes|1|on)$/i.test(settingStr_(key));
}

/** Writes one setting (adding the row if needed) and refreshes the per-execution cache. */
function setSetting_(key, value) {
  const sheet = getSheet_(SHEETS.SETTINGS);
  const last = sheet.getLastRow();
  const keys = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0]).trim()) : [];
  const idx = keys.indexOf(key);
  if (idx === -1) {
    const def = SETTING_DEFAULTS.filter(d => d[0] === key)[0];
    sheet.getRange(last + 1, 1, 1, 3).setNumberFormat('@').setValues([[key, String(value), def ? def[2] : '']]);
  } else {
    sheet.getRange(idx + 2, 2).setNumberFormat('@').setValue(String(value));
  }
  SETTINGS_CACHE_ = null;
}

function isTestMode_() {
  return settingBool_('TEST_MODE');
}

function isFollowupsAllowed_() {
  return settingBool_('ALLOW_FOLLOWUPS');
}

function getOpenRouterApiKey_() {
  const prop = PropertiesService.getScriptProperties().getProperty('OPENROUTER_API_KEY');
  if (prop) return prop.trim();
  const fromSettings = settingStr_('OPENROUTER_API_KEY');
  return fromSettings || '';
}

function getOpenRouterModel_() {
  const model = settingStr_('OPENROUTER_MODEL');
  return model || 'xingchen-agi/xing4.0-29b-a4b:free';
}

function tz_() {
  return Session.getScriptTimeZone() || 'Asia/Kolkata';
}

function fmtDate_(value, pattern) {
  const d = toDate_(value);
  return d ? Utilities.formatDate(d, tz_(), pattern || 'yyyy-MM-dd HH:mm') : '';
}

function toDate_(value) {
  if (!value) return null;
  if (Object.prototype.toString.call(value) === '[object Date]') return isNaN(value.getTime()) ? null : value;
  const d = new Date(String(value).trim().replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

/** True when date is later than the processed-up-to marker (1s tolerance for Sheets date rounding). */
function isNewerThan_(date, processedUpTo) {
  const marker = toDate_(processedUpTo);
  return !marker || toDate_(date).getTime() > marker.getTime() + 1000;
}

function daysSince_(value) {
  const d = toDate_(value);
  return d ? (Date.now() - d.getTime()) / 86400000 : null;
}

/** Runs fn while holding the script lock so two sends can never overlap. */
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Another campaign operation is still running. Try again in a minute.');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/** Shows an alert when a Sheets UI is available; otherwise logs (editor runs, triggers, web app). */
function notify_(title, message) {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.alert(title, message, ui.ButtonSet.OK);
  } catch (e) {
    Logger.log(title + ': ' + message);
  }
}

function logEvent_(e) {
  getSheet_(SHEETS.LOGS).appendRow([
    'LOG-' + Utilities.getUuid().slice(0, 8),
    e.leadId || '',
    e.company || '',
    e.country || '',
    e.email || '',
    e.step || '',
    e.subject || '',
    e.status || '',
    new Date(),
    e.snippet || '',
    e.error || '',
    e.threadId || ''
  ]);
}

function normalizeStatus_(raw, sendTo) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s || s === 'PENDING' || s === 'READY') return isValidEmail_(sendTo) ? STATUS.READY : STATUS.NO_EMAIL;
  return s;
}

/**
 * Column-oriented view of Master Leads. column(key) reads one full column (cached);
 * row(rowNum) reads one sheet row; write(rowNum, updates) writes contiguous cells together.
 * Data arrays are 0-based: index i corresponds to sheet row i + 2.
 */
class LeadTable_ {
  constructor() {
    this.sheet = getSheet_(SHEETS.LEADS);
    this.lastRow = this.sheet.getLastRow();
    this.lastCol = Math.max(1, this.sheet.getLastColumn());
    this.headers = this.sheet.getRange(1, 1, 1, this.lastCol).getValues()[0].map(h => String(h).trim());
    this.cache_ = {};
  }

  get size() {
    return Math.max(0, this.lastRow - 1);
  }

  colIndex(key) {
    const aliases = COLS[key] || [key];
    for (let a = 0; a < aliases.length; a++) {
      const i = this.headers.indexOf(aliases[a]);
      if (i !== -1) return i;
    }
    return -1;
  }

  column(key) {
    if (this.cache_[key]) return this.cache_[key];
    const c = this.colIndex(key);
    const values = c === -1 || this.size === 0
      ? new Array(this.size).fill('')
      : this.sheet.getRange(2, c + 1, this.size, 1).getValues().map(r => r[0]);
    this.cache_[key] = values;
    return values;
  }

  /** Effective send-to address for data index i. */
  sendTo(i) {
    const picked = String(this.column('sendTo')[i] || '').trim().toLowerCase();
    return picked || pickPrimaryEmail_(this.column('rawEmail')[i]);
  }

  status(i) {
    return normalizeStatus_(this.column('status')[i], this.sendTo(i));
  }

  findIndexById(leadId) {
    const i = this.column('id').map(String).indexOf(String(leadId));
    if (i === -1) throw new Error('Lead not found: ' + leadId);
    return i;
  }

  /** Reads a whole sheet row into an object keyed by logical column names. */
  row(i) {
    const values = this.sheet.getRange(i + 2, 1, 1, this.lastCol).getValues()[0];
    const out = { index: i, rowNum: i + 2 };
    Object.keys(COLS).forEach(key => {
      const c = this.colIndex(key);
      out[key] = c === -1 ? '' : values[c];
    });
    out.sendTo = String(out.sendTo || '').trim().toLowerCase() || pickPrimaryEmail_(out.rawEmail);
    out.status = normalizeStatus_(out.status, out.sendTo);
    out.company = String(out.company || '').trim() || 'your team';
    out.country = String(out.country || '').trim() || 'Unknown';
    return out;
  }

  write(i, updates) {
    const cells = Object.keys(updates).map(key => {
      const c = this.colIndex(key);
      if (c === -1) throw new Error('Column for "' + key + '" is missing in Master Leads. Run "Initialize Sheets & Settings".');
      return { key: key, c: c, v: updates[key] };
    }).sort((a, b) => a.c - b.c);

    for (let s = 0; s < cells.length;) {
      let e = s;
      while (e + 1 < cells.length && cells[e + 1].c === cells[e].c + 1) e++;
      this.sheet.getRange(i + 2, cells[s].c + 1, 1, e - s + 1).setValues([cells.slice(s, e + 1).map(x => x.v)]);
      s = e + 1;
    }
    cells.forEach(x => {
      if (this.cache_[x.key]) this.cache_[x.key][i] = x.v;
    });
  }

  /** Appends any missing headers (growing the grid if needed). Returns the names added. */
  ensureColumns(headers) {
    const missing = headers.filter(h => this.headers.indexOf(h) === -1);
    if (missing.length === 0) return [];
    const needed = this.lastCol + missing.length - this.sheet.getMaxColumns();
    if (needed > 0) this.sheet.insertColumnsAfter(this.sheet.getMaxColumns(), needed);
    this.sheet.getRange(1, this.lastCol + 1, 1, missing.length).setValues([missing]);
    this.headers = this.headers.concat(missing);
    this.lastCol += missing.length;
    return missing;
  }
}
