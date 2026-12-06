/**
 * finder.js — Lead Finder core: reads the IndiaMart CSV export (By_Industry/*.csv, about 2M rows) as plain data,
 * filters and scores leads, skips anyone already in the campaign, and turns picked leads into Master Leads rows
 * with IndiaMart-specific copy from copywriter.js.
 *
 * Nothing in the data folder is executed; files are only streamed and parsed.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const readline = require('readline');
const { writeCopy, lintCopy } = require('../../lib/copywriter');

// Email/phone helpers shared with the Apps Script engine, so the finder and the live sheet agree.
const gas = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'LeadUtils.gs'), 'utf8'), gas);

const FREEMAIL = /@(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|rediffmail|rediff|icloud|me|aol|protonmail|proton|gmx|mail|yandex|zoho|inbox)\.[a-z.]+$/i;
const DECISION_MAKER = /\b(owner|proprietor|propriter|director|founder|co-?founder|ceo|chief|partner|md|managing|president|chairman|head|principal|gm|general manager)\b/i;
const LEGAL_SUFFIX = /[\s,.]*(\(?\s*(pvt|private|p)\.?\s*(ltd|limited)\.?\s*\)?|ltd\.?|limited|llp|inc\.?|opc|\(opc\)|co\.?\s*ltd\.?)\s*$/i;

// ---------- CSV ----------

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
      } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

function csvCell(v) {
  const s = String(v === null || v === undefined ? '' : v);
  return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s;
}

function toCsv(rows, columns) {
  return [columns.map(csvCell).join(',')].concat(rows.map(r => columns.map(c => csvCell(r[c])).join(','))).join('\r\n') + '\r\n';
}

// ---------- IndiaMart folder ----------

/** Industry files and their display names (from dedup_summary.json when present). */
function listIndustries(dataDir) {
  const dir = path.join(dataDir, 'By_Industry');
  if (!fs.existsSync(dir)) return [];
  let summary = {};
  try {
    summary = JSON.parse(fs.readFileSync(path.join(dataDir, 'dedup_summary.json'), 'utf8')).industryBreakdown || {};
  } catch (e) {
    summary = {};
  }
  return fs.readdirSync(dir).filter(f => /\.csv$/i.test(f)).sort().map(f => {
    const key = f.replace(/\.csv$/i, '');
    const info = summary[key] || {};
    return {
      key: key,
      file: path.join(dir, f),
      name: info.name || key.replace(/^\d+_/, '').replace(/_/g, ' '),
      count: info.count || null
    };
  });
}

function titleCase(s) {
  return s.toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(Llp|Pvt|Ltd|Opc|Ii|Iii|Usa|Uk|It|Led|Pvc|Cnc|Hdpe|Ms|Ss)\b/g, m => m.toUpperCase());
}

/** "SHREE GANESH TRADERS PVT. LTD." → "Shree Ganesh Traders": readable in "came across {company} on IndiaMart". */
function cleanCompany(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s === s.toUpperCase() && /[A-Z]{4,}/.test(s)) s = titleCase(s);
  for (let k = 0; k < 2; k++) s = s.replace(LEGAL_SUFFIX, '').trim();
  return s.replace(/[\s,.-]+$/, '');
}

function cleanFirstName(raw) {
  const first = String(raw || '').trim().split(/\s+/)[0].replace(/[^A-Za-z'-]/g, '');
  if (first.length < 2 || /^(mr|mrs|ms|dr|shri|smt|sir|madam|na|nil|null)$/i.test(first)) return '';
  return first[0].toUpperCase() + first.slice(1).toLowerCase();
}

function digits(s) {
  return String(s || '').replace(/\D/g, '');
}

function plainText(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&amp;|&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

/** Stable Lead ID from the email (or mobile, or company + city), so the same lead never gets two IDs. */
function keyFor(lead) {
  return 'IM-' + crypto.createHash('sha1').update(lead.email || lead.mobile || (lead.company + '|' + lead.city)).digest('hex').slice(0, 12);
}

/** One CSV row → a normalised lead with quality flags and a 0-12 score. */
function normalizeRow(get, industry) {
  const emails = [get('email1'), get('email2')].map(e => String(e || '').trim().toLowerCase()).filter(e => gas.isValidEmail_(e));
  const email = emails.length ? gas.pickPrimaryEmail_(emails.join(';')) || emails[0] : '';
  let mobile = digits(get('glusr_usr_ph_mobile')) || digits(get('mobile1'));
  if (mobile.length > 10 && mobile.startsWith('91')) mobile = mobile.slice(-10);
  const country = /^india$/i.test(get('country')) || !get('country') ? 'India' : get('country').trim();
  const designation = get('designation').trim();
  const lead = {
    source: 'IndiaMart',
    industry: industry.name,
    industryKey: industry.key,
    company: cleanCompany(get('company_name')),
    firstName: cleanFirstName(get('first_name')),
    contactName: [get('first_name'), get('last_name')].map(s => s.trim()).filter(Boolean).join(' '),
    designation: designation,
    email: email,
    allEmails: emails.join(';'),
    emailVerified: !!email && /^verified$/i.test(get('email_verified').trim()),
    businessEmail: !!email && !FREEMAIL.test(email),
    mobile: mobile.length >= 10 ? mobile : '',
    mobileVerified: /^verified$/i.test(get('mobile_verified').trim()),
    website: get('website').trim(),
    city: get('city').trim(),
    locality: get('locality').trim(),
    state: get('state').trim(),
    country: country,
    product: plainText(get('glusr_usr_sellinterest')).slice(0, 120),
    description: plainText(get('glusr_usr_company_desc')).slice(0, 300),
    paid: !!get('is_paid') && !/^free$/i.test(get('is_paid').trim()),
    decisionMaker: DECISION_MAKER.test(designation)
  };
  lead.score = (lead.paid ? 3 : 0) + (lead.emailVerified ? 2 : 0) + (lead.businessEmail ? 2 : 0) + (lead.website ? 1 : 0) +
    (lead.firstName ? 1 : 0) + (lead.decisionMaker ? 1 : 0) + (lead.mobileVerified ? 1 : 0) + (lead.product || lead.description ? 1 : 0);
  return lead; // lead.key is added by search() for matches only (hashing every row slows a full scan)
}

// ---------- filters ----------

/** "packaging box, corrugated" → [["packaging","box"],["corrugated"]]: any group, every word in it. */
function keywordGroups(text) {
  return String(text || '').toLowerCase().split(',').map(g => g.split(/\s+/).filter(Boolean)).filter(g => g.length);
}

function listTerms(text) {
  return String(text || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
}

/** Prepares filters once per search. Unknown/blank filters match everything. */
function compileFilters(f) {
  const filters = f || {};
  return {
    keywords: keywordGroups(filters.keywords),
    states: listTerms(filters.states),
    cities: listTerms(filters.cities),
    email: filters.email || 'has', // any | has | verified | business | businessVerified
    paidOnly: !!filters.paidOnly,
    hasWebsite: !!filters.hasWebsite,
    hasName: !!filters.hasName,
    decisionMaker: !!filters.decisionMaker,
    mobileVerified: !!filters.mobileVerified,
    minScore: Number(filters.minScore) || 0
  };
}

function matches(lead, c) {
  if (c.email === 'has' && !lead.email) return false;
  if (c.email === 'verified' && !lead.emailVerified) return false;
  if (c.email === 'business' && !lead.businessEmail) return false;
  if (c.email === 'businessVerified' && !(lead.businessEmail && lead.emailVerified)) return false;
  if (c.paidOnly && !lead.paid) return false;
  if (c.hasWebsite && !lead.website) return false;
  if (c.hasName && !lead.firstName) return false;
  if (c.decisionMaker && !lead.decisionMaker) return false;
  if (c.mobileVerified && !lead.mobileVerified) return false;
  if (lead.score < c.minScore) return false;
  if (c.states.length && !c.states.some(s => lead.state.toLowerCase().indexOf(s) !== -1)) return false;
  if (c.cities.length) {
    const place = (lead.city + ' ' + lead.locality).toLowerCase();
    if (!c.cities.some(s => place.indexOf(s) !== -1)) return false;
  }
  if (c.keywords.length) {
    const hay = (lead.company + ' ' + lead.product + ' ' + lead.description).toLowerCase();
    if (!c.keywords.some(group => group.every(w => hay.indexOf(w) !== -1))) return false;
  }
  return true;
}

// ---------- search ----------

/**
 * Streams the chosen industry files and returns the best `limit` matches (highest score first, file order within
 * a score), plus how many matched in total.
 * @param {{dataDir:string, industries?:string[], filters?:Object, limit?:number, exclude?:{emails:Set, phones:Set}}} opts
 */
async function search(opts) {
  const started = Date.now();
  const all = listIndustries(opts.dataDir);
  const chosen = opts.industries && opts.industries.length ? all.filter(i => opts.industries.indexOf(i.key) !== -1) : all;
  const limit = Math.max(1, Math.min(5000, Number(opts.limit) || 200));
  const c = compileFilters(opts.filters);
  const exclude = opts.exclude || { emails: new Set(), phones: new Set() };
  const buckets = Array.from({ length: 13 }, () => []); // by score 0..12, each capped at `limit`
  const stats = { files: chosen.length, scanned: 0, matched: 0, alreadyInCampaign: 0, ms: 0 };

  for (const industry of chosen) {
    const rl = readline.createInterface({ input: fs.createReadStream(industry.file, { encoding: 'utf8' }), crlfDelay: Infinity });
    let index = null;
    for await (const line of rl) {
      if (!index) {
        index = {};
        splitCsvLine(line.replace(/^﻿/, '')).forEach((h, i) => { index[h.trim()] = i; });
        continue;
      }
      if (!line) continue;
      stats.scanned++;
      const cells = splitCsvLine(line);
      const get = k => (index[k] === undefined ? '' : cells[index[k]] || '');
      const lead = normalizeRow(get, industry);
      if (!matches(lead, c)) continue;
      if ((lead.email && exclude.emails.has(lead.email)) || (lead.mobile && exclude.phones.has(lead.mobile.slice(-10))) ||
          (lead.email && exclude.domains && inDomainList(lead.email, exclude.domains))) {
        stats.alreadyInCampaign++;
        continue;
      }
      stats.matched++;
      const b = buckets[Math.min(12, lead.score)];
      if (b.length < limit) {
        lead.key = keyFor(lead);
        b.push(lead);
      }
    }
  }

  const results = [];
  for (let s = 12; s >= 0 && results.length < limit; s--) {
    for (let k = 0; k < buckets[s].length && results.length < limit; k++) results.push(buckets[s][k]);
  }
  stats.ms = Date.now() - started;
  return { results: results, stats: stats };
}

// ---------- into the campaign ----------

function dossierFor(lead) {
  const bits = ['IndiaMart seller', lead.industry];
  if (lead.product) bits.push('sells ' + lead.product);
  const facts = [lead.paid ? 'paid IndiaMart member' : 'free IndiaMart listing', lead.emailVerified ? 'email verified' : 'email not verified'];
  if (lead.designation) facts.push('contact: ' + [lead.contactName, lead.designation].filter(Boolean).join(', '));
  return bits.join(' · ') + '. ' + facts.join('; ') + '.' + (lead.description ? ' ' + lead.description : '');
}

/** A normalised lead → a Master Leads row (keyed by column name), with copy. Returns {row, problems}. */
function toCampaignRow(lead) {
  if (!lead.key) lead.key = keyFor(lead);
  const copy = writeCopy({
    id: lead.key, company: lead.company, firstName: lead.firstName, country: lead.country, city: lead.city,
    website: lead.website, category: lead.industry, industry: lead.industry, niche: lead.industry,
    source: 'IndiaMart', product: lead.product
  });
  const problems = lintCopy(copy);
  const row = {
    'Lead ID': lead.key,
    'Clean Company Name': copy.brand,
    'First Name (Extracted)': lead.firstName,
    'Country (Standardized)': lead.country,
    'City (Standardized)': lead.city,
    'Category': lead.product || lead.industry,
    'Lead Segment / Niche': lead.industry,
    'Website (Standardized)': lead.website,
    'Email (Standardized)': lead.allEmails,
    'Send To Email': lead.email,
    'Phone (Standardized)': lead.mobile,
    'WhatsApp Number': gas.normalizeWhatsAppNumber_(lead.mobile, lead.country),
    'Lead Research Dossier': dossierFor(lead),
    'Research Anchor': copy.opener,
    'Email 1 Subject': copy.subject,
    'Email 1 Body': copy.e1,
    'Follow-up: Ignored (Bump)': copy.bump,
    'Email 4 Body (Breakup)': copy.breakup,
    'Follow-up: Want to know more': copy.more,
    'Follow-up: Said No / Not now': copy.no,
    'Personalized Cold DM (LinkedIn/IG/WhatsApp)': copy.dm,
    'Record Source': 'IndiaMart'
  };
  return { row: row, copy: copy, problems: problems };
}

/** Emails and phones of the leads already in the campaign: the local build data plus (optionally) the live sheet. */
/** True when the address's domain, or a parent domain (mail.acme.com → acme.com), is in the set. */
function inDomainList(email, domains) {
  if (!domains || !domains.size) return false;
  const parts = String(email).toLowerCase().split('@').pop().split('.');
  for (let k = 0; k < parts.length - 1; k++) {
    if (domains.has(parts.slice(k).join('.'))) return true;
  }
  return false;
}

/**
 * Everything the finder should never offer: addresses and phones already in the campaign (local build data plus the
 * live campaign), and whole domains on the campaign's do-not-contact list (Suppression sheet).
 */
function campaignExclusions(repoRoot, remote) {
  const emails = new Set();
  const phones = new Set();
  const domains = new Set();
  try {
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'leads_emails_data.json'), 'utf8')).forEach(l => {
      String(l.allEmails || '').split(/[;,\s]+/).concat([l.email]).forEach(e => { if (e) emails.add(String(e).trim().toLowerCase()); });
      [l.phone, l.wa].forEach(p => { const d = digits(p); if (d.length >= 10) phones.add(d.slice(-10)); });
    });
  } catch (e) {
    // no local build data
  }
  if (remote) {
    (remote.emails || []).forEach(e => emails.add(String(e).toLowerCase()));
    (remote.phones || []).forEach(p => phones.add(String(p).slice(-10)));
    (remote.domains || []).forEach(d => domains.add(String(d).toLowerCase()));
  }
  return { emails: emails, phones: phones, domains: domains };
}

/** Splits the private dashboard link into the /exec URL and its key. */
function parseDashboardLink(link) {
  let u;
  try {
    u = new URL(String(link || '').trim());
  } catch (e) {
    throw new Error('That isn\'t a link. Paste the private dashboard link from the Sheet menu (🔗 Dashboard Link).');
  }
  const key = u.searchParams.get('key');
  if (!/script\.google(usercontent)?\.com$/.test(u.hostname) || !/\/exec$/.test(u.pathname) || !key) {
    throw new Error('That doesn\'t look like the private dashboard link (…/exec?key=…). Get it from the Sheet: ⚡ menu → 🔗 Dashboard Link.');
  }
  return { exec: u.origin + u.pathname, key: key };
}

/** Calls the campaign's doPost (Apps Script follows a redirect to deliver the JSON answer). */
async function callCampaign(link, body, fetchImpl) {
  const { exec, key } = parseDashboardLink(link);
  const res = await (fetchImpl || fetch)(exec, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ key: key }, body)),
    redirect: 'follow'
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error('The campaign answered with something that isn\'t JSON (HTTP ' + res.status + '). Has the latest version been deployed, and has the script been authorised once?');
  }
  if (!json.ok) throw new Error(json.error || 'The campaign refused the request.');
  return json.data;
}

/** Sends rows to the campaign in batches of 200. */
async function pushToCampaign(link, rows, fetchImpl) {
  const total = { added: 0, skippedDuplicates: 0, invalid: 0, batches: 0, totalLeads: 0 };
  for (let i = 0; i < rows.length; i += 200) {
    const r = await callCampaign(link, { action: 'importLeads', leads: rows.slice(i, i + 200) }, fetchImpl);
    total.added += r.added;
    total.skippedDuplicates += r.skippedDuplicates;
    total.invalid += r.invalid;
    total.totalLeads = r.totalLeads;
    total.batches++;
  }
  return total;
}

const EXPORT_COLUMNS = ['key', 'score', 'company', 'firstName', 'contactName', 'designation', 'email', 'emailVerified', 'businessEmail',
  'mobile', 'mobileVerified', 'website', 'city', 'locality', 'state', 'country', 'industry', 'product', 'paid', 'description'];

module.exports = {
  splitCsvLine, toCsv, listIndustries, cleanCompany, cleanFirstName, plainText, keyFor, normalizeRow, compileFilters, matches, search,
  toCampaignRow, campaignExclusions, inDomainList, parseDashboardLink, callCampaign, pushToCampaign, EXPORT_COLUMNS
};
