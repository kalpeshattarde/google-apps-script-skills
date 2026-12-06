/**
 * LeadUtils.gs — Pure helpers with no Apps Script service calls.
 * Shared by the engine and by the local Node scripts (build_sheet_import.js, test/),
 * which load this file directly so both sides use exactly the same logic.
 */

// Role inboxes in the order we'd rather write to (named people always win).
const PREFERRED_ROLE_INBOXES_ = ['hello', 'contact', 'info', 'enquiry', 'enquiries', 'business', 'sales',
  'team', 'office', 'founder', 'admin', 'care', 'customercare', 'support', 'help', 'orders'];
const GENERIC_INBOXES_ = /^(cs|pr|hi|mail|email|ask|reach|social|media|press)$|care|support|help|info|contact|sales|service|crm|order|enquir|inquir|quer|admin|hello|team|office|market|connect|partner|shop|store|business|account|billing|feedback|ecom|online|dispatch|wholesale|export|purchase|vendor/;
const AVOID_INBOXES_ = /^(no-?reply|donotreply|do-not-reply|privacy|legal|abuse|grievances?|compliance|careers?|jobs|hr|recruitment|billing|returns|refunds?|unsubscribe|webmaster|postmaster|mailer-daemon|dpo|nodal|grievance\.officer)$/;
const FREEMAIL_DOMAINS_ = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|icloud|me|aol|rediffmail|protonmail|proton|zoho|gmx|mail)\./;

function isValidEmail_(email) {
  const e = String(email || '').trim();
  return /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(e) && e.indexOf('..') === -1;
}

/** Splits a cell that may contain several addresses ("a@x.com;b@x.com") into clean, unique addresses. */
function splitEmails_(raw) {
  const seen = {};
  return String(raw || '')
    .split(/[;,\s|/]+/)
    .map(e => e.replace(/^mailto:/i, '').replace(/^[<("']+|[>)"'.]+$/g, '').trim().toLowerCase())
    .filter(e => isValidEmail_(e) && !seen[e] && (seen[e] = true));
}

function emailRank_(email) {
  const parts = email.split('@');
  const local = parts[0];
  const domainLabel = parts[1].split('.')[0];
  if (AVOID_INBOXES_.test(local)) return 100;
  // Mangled scrapes such as "brand.co.inname@brand.co.in"
  if (local.indexOf(domainLabel + '.') !== -1 || /\.(com|co|in|net|org)[a-z]/.test(local)) return 90;
  const roleIdx = PREFERRED_ROLE_INBOXES_.indexOf(local);
  if (roleIdx !== -1) return 10 + roleIdx;
  if (GENERIC_INBOXES_.test(local)) return 50;
  return 0; // looks like a named person
}

/** Picks the single best address to cold-email from a raw email cell. Returns '' if none is usable. */
function pickPrimaryEmail_(raw) {
  const emails = splitEmails_(raw);
  if (emails.length === 0) return '';
  return emails
    .map((e, i) => ({ e: e, rank: emailRank_(e), i: i }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)[0].e;
}

function emailDomain_(email) {
  const at = String(email || '').lastIndexOf('@');
  return at === -1 ? '' : String(email).slice(at + 1).toLowerCase();
}

function isFreemailDomain_(domain) {
  return FREEMAIL_DOMAINS_.test(String(domain || '').toLowerCase() + '.');
}

/** "Alex <a@b.com>" -> "a@b.com" */
function extractEmailAddress_(fromHeader) {
  const s = String(fromHeader || '');
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}

const COUNTRY_DIAL_CODES_ = {
  'India': '91', 'United Arab Emirates': '971', 'Australia': '61', 'United States': '1',
  'United Kingdom': '44', 'Singapore': '65', 'Canada': '1'
};

/**
 * Converts a messy phone cell into a wa.me-ready international number (digits only),
 * e.g. "919800012345.0" -> "919800012345", "+61 2 9000 0001" -> "61290000001".
 * When the cell lists several numbers, prefers one in the lead's country, then a mobile.
 * Returns '' when the cell isn't a usable phone number.
 */
function normalizeWhatsAppNumber_(phone, country) {
  const cc = COUNTRY_DIAL_CODES_[country] || '';
  const candidates = String(phone || '').split(/[;,/|]|\bor\b/i)
    .map(p => normalizeOnePhone_(p, country))
    .filter(Boolean);
  if (candidates.length === 0) return '';
  const local = candidates.filter(n => cc && n.indexOf(cc) === 0);
  const indianMobile = local.filter(n => cc !== '91' || /^91[6-9]\d{9}$/.test(n));
  return indianMobile[0] || local[0] || candidates[0];
}

function normalizeOnePhone_(phone, country) {
  let s = String(phone || '').trim().replace(/\.0+$/, '').replace(/^whatsapp:?\s*/i, '');
  if (!/\d/.test(s)) return '';
  let hasPlus = s.charAt(0) === '+';
  let d = s.replace(/\D/g, '');
  if (d.indexOf('00') === 0) { d = d.slice(2); hasPlus = true; }
  const ok = n => (n.length >= 10 && n.length <= 15 ? n : '');

  if (hasPlus) return ok(d);
  if (/^\(\d{3}\)\s?\d{3}-\d{4}$/.test(s)) return '1' + d; // North American format

  const cc = COUNTRY_DIAL_CODES_[country] || '';
  if (cc === '91') {
    if (d.length === 10) return '91' + d;
    if (d.length === 12 && d.indexOf('91') === 0) return d;
    if (d.length === 11 && d.charAt(0) === '0') return '91' + d.slice(1);
    return '';
  }
  if (!cc) return ok(d);
  if (d.indexOf(cc) === 0 && d.length > cc.length + 7) return ok(d);
  return ok(cc + d.replace(/^0+/, ''));
}

/** Removes quoted history, forwarded headers and mobile signatures so only the new reply text remains. */
function stripQuotedReply_(body) {
  const text = String(body || '').replace(/\r\n?/g, '\n');
  const s = '\n' + text;
  const cutters = [
    /\n[ \t]*On [^\n]{1,250}(\n[^\n]{1,250})?wrote:[ \t]*\n/i,
    /\n[ \t]*-{2,}[ \t]*(Original|Forwarded) Message[ \t]*-{2,}/i,
    /\n[ \t]*_{8,}/,
    /\n[ \t]*From:[^\n]+\n[ \t]*(Sent|Date):/i,
    /\n[ \t]*Sent from my [^\n]+/i,
    /\n[ \t]*Get Outlook for [^\n]+/i,
    /\n-- ?\n/
  ];
  let cut = s.length;
  cutters.forEach(re => {
    const m = re.exec(s);
    if (m && m.index < cut) cut = m.index;
  });
  const fresh = s.slice(0, cut)
    .split('\n')
    .filter(line => !/^\s*>/.test(line))
    .join('\n')
    .trim();
  return fresh || text.trim().slice(0, 500);
}

const REPLY_PATTERNS_ = {
  bounceFrom: /mailer-daemon|postmaster|mail delivery (subsystem|system)/i,
  bounceSubject: /delivery status notification|undeliver(able|ed)|delivery (has )?failed|failure notice|returned mail|mail delivery failed|address not found|message not delivered|could not be delivered/i,
  autoSubject: /^\s*(auto(matic)?[ -]?(reply|response)|out of (the )?office|ooo\b|autoreply|auto:|away from|on leave)/i,
  autoBody: [
    /out of (the )?office/,
    /\b(currently )?on (annual |maternity |paternity |sick |medical )?leave\b/,
    /\b(i am|i'm|i will be) (currently )?(away|out of|travell?ing|on vacation|on holiday)\b/,
    /limited access to (my )?e-?mail/,
    /this is an? auto(mated|matic|-generated)? ?(reply|response|message|e-?mail|acknowledge?ment)/,
    /\bauto-?generated\b/,
    /do not reply to this (e-?mail|message|mail)/,
    /we (have )?received your (e-?mail|message|mail|request|query|enquiry|inquiry)/,
    /\b(ticket|request|case|complaint)\s*(#|no\.?|number|id)\s*:?\s*[a-z0-9-]{3,}/,
    /\b(ticket|request|case) (has been|was|is) (created|raised|logged|registered|received)/
  ],
  // Polite auto-acks; only treated as automatic when they come from a role/no-reply inbox.
  autoWeak: /thank(s| you) for (your (e-?mail|message|mail|enquiry|inquiry|query)|contacting|reaching out|writing|getting in touch)[\s\S]{0,160}\b(we|our team)\b[\s\S]{0,60}\b(will|shall|'ll)\b[\s\S]{0,40}\b(get back|respond|revert|reply|contact)/,
  unsubscribe: /\bunsubscribe\b|\bremove (me|us|my (e-?mail|address|name)|our (e-?mail|address))\b|\btake (me|us) off\b|\bstop (e-?mailing|sending|contacting|messaging|spamming)\b|\b(do not|don'?t|dont|never) (e-?mail|contact|message|write to|send|call) (me|us)\b|\bopt[- ]?out\b|\bspam(ming)?\b|\breport(ed|ing)? (you|this)\b/,
  no: /\bnot interested\b|\bno longer interested\b|\bnot (at all )?(looking|required|needed|relevant|a (good )?fit)\b|\bno,? thank(s| you)\b|\bno thx\b|\bthanks?,? but no\b|\b(we'?re|we are|i'?m|i am) (good|all set|sorted|covered|fine|not looking)\b|\bnot (right )?now\b|\bnot at (this|the) (moment|time|stage)\b|\b(maybe|perhaps) later\b|\bno need\b|\b(don'?t|do not|dont) need\b|\balready (have|use|using) (a|an|our|the|in-?house|something|someone|one|this|that|it|crm|software|system|tool|team|vendor|agency|partner)\b|\balready (working with|built|got)\b|\b(i'?ll|we'?ll|i will|we will) pass\b|\bno budget\b|\bnot (the )?right (person|contact|time)\b|\bwrong (person|contact|e-?mail)\b|\bnot for us\b|\bnot (possible|feasible)\b/,
  noStart: /^\s*(no|nope|nah)\b(?![\s,.!-]*(problem|worries|issue|doubt))/,
  more: /\binterested\b|\btell me more\b|\b(send|share|forward|mail) (me |us )?(more|the |some |your )?(details|info|information|deck|brochure|portfolio|case stud(y|ies)|pricing|prices|proposal|quote|quotation)\b|\bmore (details|info|information)\b|\bhow (does|do|would|will|can|much)\b|\bwhat (does it|would it|will it|is the|are the|do you) (cost|charge|price|pricing|include|offer)|\b(pricing|price|cost|charges|fees?|quotation|quote|budget)\b|\b(call|ring|whatsapp|text|ping) (me|us)\b|\b(let'?s|lets|can we|could we|shall we|happy to|would love to|we can|i can|open to) (talk|chat|connect|meet|discuss|speak|hop on|jump on|schedule|set up|do)\b|\b(schedule|book|set up|setup|arrange|fix) (a )?(call|meeting|time|demo|slot|chat)\b|\bwhat time\b|\bwhen (can|could|are|is|would|shall)\b|\b(time|slot)s? (works?|suits?)\b|\b(a|for a|on a|quick|short|discovery) (call|chat|meeting)\b|\bdemo\b|\b(zoom|google meet|gmeet|teams call|meet link|calendly)\b|\bavailable (on|at|tomorrow|today|this|next|for)\b|\bsounds (good|interesting|great|fine)\b|\b(sure|yes|yeah|yep|ok|okay|alright|definitely|absolutely)\b|\b(my|our) (number|phone|mobile|whatsapp|contact)\b|\breach (me|us) (at|on)\b|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\btomorrow\b|\b\d{1,2}(:\d{2})?\s?(am|pm)\b|\+?\d[\d\s-]{9,}\d/
};

const REPLY_INTENTS_ = {
  BOUNCED: { status: 'BOUNCED', label: 'Bounced' },
  AUTO_REPLY: { status: '', label: 'Auto-Reply' },
  UNSUBSCRIBE: { status: 'UNSUBSCRIBED', label: 'Unsubscribe Request' },
  NO: { status: 'REPLIED_NO', label: 'Said No / Not Now' },
  MORE: { status: 'REPLIED_MORE', label: 'Interested / Wants More Info' },
  GENERAL: { status: 'REPLIED_GENERAL', label: 'General Reply (Review)' }
};

/**
 * Classifies an inbound message. Checks run from most to least decisive so that
 * "not interested" is never read as "interested" and quoted history is ignored.
 * @return {{intent:string, status:string, label:string, text:string}}
 */
function classifyReply_(msg) {
  const from = String(msg.from || '').toLowerCase();
  const subject = String(msg.subject || '');
  const text = stripQuotedReply_(msg.body);
  const lower = text.toLowerCase().replace(/[’‘]/g, "'");
  const fromLocal = extractEmailAddress_(from).split('@')[0];
  const result = intent => Object.assign({ intent: intent, text: text }, REPLY_INTENTS_[intent]);

  if (REPLY_PATTERNS_.bounceFrom.test(from) || REPLY_PATTERNS_.bounceSubject.test(subject)) return result('BOUNCED');
  if (/^(no-?reply|donotreply|do-not-reply)$/.test(fromLocal)) return result('AUTO_REPLY');
  if (REPLY_PATTERNS_.autoSubject.test(subject)) return result('AUTO_REPLY');
  if (REPLY_PATTERNS_.autoBody.some(re => re.test(lower))) return result('AUTO_REPLY');
  const fromRoleInbox = emailRank_(extractEmailAddress_(from) || 'x@x.x') >= 10;
  if (fromRoleInbox && REPLY_PATTERNS_.autoWeak.test(lower)) return result('AUTO_REPLY');
  if (REPLY_PATTERNS_.unsubscribe.test(lower)) return result('UNSUBSCRIBE');
  if (REPLY_PATTERNS_.no.test(lower) || REPLY_PATTERNS_.noStart.test(lower)) return result('NO');
  if (REPLY_PATTERNS_.more.test(lower.replace(/\bnot sure\b/g, ' '))) return result('MORE');
  return result('GENERAL');
}

function escapeHtml_(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Time zone each lead's emails are timed to. A recognised city wins (some leads tagged with one country list
// a city elsewhere, e.g. "United Arab Emirates / London"); otherwise the country's main business time zone.
const CITY_TIME_ZONES_ = {
  'dubai': 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', 'sharjah': 'Asia/Dubai', 'ajman': 'Asia/Dubai', 'ras al khaimah': 'Asia/Dubai', 'fujairah': 'Asia/Dubai', 'al ain': 'Asia/Dubai',
  'sydney': 'Australia/Sydney', 'canberra': 'Australia/Sydney', 'newcastle': 'Australia/Sydney', 'wollongong': 'Australia/Sydney', 'surry hills': 'Australia/Sydney',
  'melbourne': 'Australia/Melbourne', 'geelong': 'Australia/Melbourne', 'box hill': 'Australia/Melbourne', 'hobart': 'Australia/Hobart',
  'brisbane': 'Australia/Brisbane', 'gold coast': 'Australia/Brisbane', 'sunshine coast': 'Australia/Brisbane', 'cairns': 'Australia/Brisbane', 'townsville': 'Australia/Brisbane',
  'perth': 'Australia/Perth', 'adelaide': 'Australia/Adelaide', 'darwin': 'Australia/Darwin',
  'london': 'Europe/London', 'manchester': 'Europe/London', 'paris': 'Europe/Paris', 'berlin': 'Europe/Berlin', 'amsterdam': 'Europe/Amsterdam', 'dublin': 'Europe/Dublin',
  'new york': 'America/New_York', 'boston': 'America/New_York', 'miami': 'America/New_York', 'atlanta': 'America/New_York', 'washington': 'America/New_York',
  'chicago': 'America/Chicago', 'dallas': 'America/Chicago', 'houston': 'America/Chicago', 'austin': 'America/Chicago',
  'denver': 'America/Denver', 'boise': 'America/Boise', 'phoenix': 'America/Phoenix',
  'san francisco': 'America/Los_Angeles', 'los angeles': 'America/Los_Angeles', 'san diego': 'America/Los_Angeles', 'san jose': 'America/Los_Angeles',
  'seattle': 'America/Los_Angeles', 'portland': 'America/Los_Angeles',
  'toronto': 'America/Toronto', 'vancouver': 'America/Vancouver', 'singapore': 'Asia/Singapore', 'riyadh': 'Asia/Riyadh', 'doha': 'Asia/Qatar'
};

const COUNTRY_TIME_ZONES_ = {
  'india': 'Asia/Kolkata', 'united arab emirates': 'Asia/Dubai', 'uae': 'Asia/Dubai', 'australia': 'Australia/Sydney',
  'united kingdom': 'Europe/London', 'uk': 'Europe/London', 'ireland': 'Europe/Dublin', 'germany': 'Europe/Berlin', 'france': 'Europe/Paris',
  'netherlands': 'Europe/Amsterdam', 'united states': 'America/New_York', 'usa': 'America/New_York', 'canada': 'America/Toronto',
  'singapore': 'Asia/Singapore', 'saudi arabia': 'Asia/Riyadh', 'qatar': 'Asia/Qatar', 'oman': 'Asia/Muscat', 'kuwait': 'Asia/Kuwait',
  'bahrain': 'Asia/Bahrain', 'new zealand': 'Pacific/Auckland', 'south africa': 'Africa/Johannesburg', 'malaysia': 'Asia/Kuala_Lumpur'
};

/** IANA time zone for a lead, or '' when neither its city nor its country is recognised. */
function leadTimeZone_(country, city) {
  const c = String(city || '').trim().toLowerCase();
  if (CITY_TIME_ZONES_[c]) return CITY_TIME_ZONES_[c];
  return COUNTRY_TIME_ZONES_[String(country || '').trim().toLowerCase()] || '';
}

/**
 * Minutes after midnight for a time typed in Settings or the dashboard: "10", "10:30", "10:30 AM", "3 PM",
 * "15:00", "24:00" (midnight, end of day). Also reads a time cell that came back as a Date string.
 * Returns NaN for anything else.
 */
function parseTimeOfDay_(value) {
  let s = String(value === null || value === undefined ? '' : value).trim().toLowerCase();
  const fromDate = s.match(/\b(\d{1,2}):(\d{2}):\d{2} gmt/);
  if (fromDate) s = fromDate[1] + ':' + fromDate[2];
  const m = s.replace(/\./g, '').match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return NaN;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (min > 59) return NaN;
  if (m[3]) {
    if (h < 1 || h > 12) return NaN;
    h = (h % 12) + (m[3] === 'pm' ? 12 : 0);
  }
  const total = h * 60 + min;
  return total <= 1440 ? total : NaN;
}

/** 630 -> "10:30 AM", 900 -> "3:00 PM", 1440 -> "24:00" (end of day). */
function formatTimeOfDay_(minutes) {
  const m = Math.round(Number(minutes));
  if (m >= 1440) return '24:00';
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return (h % 12 === 0 ? 12 : h % 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (h < 12 ? 'AM' : 'PM');
}

function looksLikeBounce_(from, fromHeader, subject) {
  return REPLY_PATTERNS_.bounceFrom.test(from + ' ' + (fromHeader || '')) || REPLY_PATTERNS_.bounceSubject.test(String(subject || ''));
}

/**
 * Bounce notices come from the mail server, not the lead, and (when mail goes out through Hostinger)
 * outside the original thread, so find the lead by an address quoted in the notice.
 * @param {Object} byEmail  address -> lead index
 */
function leadInBounce_(text, byEmail) {
  const found = String(text || '').toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || [];
  for (let k = 0; k < found.length; k++) {
    if (byEmail[found[k]] !== undefined) return byEmail[found[k]];
  }
  return undefined;
}

/** "Re: Re: quick idea" -> "quick idea" */
function stripReplyPrefix_(subject) {
  return String(subject || '').replace(/^\s*((re|fw|fwd)\s*:\s*)+/i, '').trim();
}
