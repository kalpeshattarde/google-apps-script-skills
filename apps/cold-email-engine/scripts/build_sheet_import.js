/**
 * build_sheet_import.js — Builds the Google-Sheets-ready workbook for the Apps Script engine.
 *
 *   npm run build:sheet   →   dist/AKcelerateHQ-Outreach-Sheet.xlsx
 *                             + portal/leads_data.js and data/leads_emails_data.json (local portal + Lead Finder data)
 *
 * Takes Master Leads from data/Combined_All_Leads_Final.xlsx and keeps only the columns the engine and
 * dashboard use (the source has 72 columns and two near-identical 6K-row tabs), then:
 *   - picks ONE send-to address per lead (1,644 cells hold "a@x.com;b@x.com" lists)
 *   - converts phones like "919800012345.0" into wa.me-ready numbers
 *   - marks rows READY / NO_EMAIL / DUPLICATE
 *   - writes all outreach copy fresh with copywriter.js and refuses to build if any message breaks its rules
 * The address/phone logic is loaded from src/LeadUtils.gs, so the sheet and the
 * live engine always agree.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const XLSX = require('xlsx');
const { writeCopy, lintCopy } = require('../lib/copywriter');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'data', 'Combined_All_Leads_Final.xlsx');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'AKcelerateHQ-Outreach-Sheet.xlsx');

const gas = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'LeadUtils.gs'), 'utf8'), gas);

// Output column order: identity → tracking (engine writes here) → research → copy templates.
const COLUMNS = [
  'Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'City (Standardized)',
  'Category', 'Lead Segment / Niche', 'Website (Standardized)', 'Email (Standardized)', 'Send To Email',
  'Phone (Standardized)', 'WhatsApp Number',
  'Email Status', 'Last Contact Date', 'Gmail Thread ID', 'Response Date', 'Reply Intent', 'Response Snippet', 'Branch Reply Sent',
  'Lead Research Dossier', 'Research Anchor', 'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)',
  'Email 4 Body (Breakup)', 'Follow-up: Want to know more', 'Follow-up: Said No / Not now',
  'Personalized Cold DM (LinkedIn/IG/WhatsApp)', 'Record Source'
];

// Segment labels used for the dashboard's niche funnel, so reply rates line up with the copy each lead received.
const SEGMENT_LABELS = {
  store: 'Online stores (D2C)', real_estate: 'Real estate', interior: 'Interior & architecture',
  recruitment: 'Recruitment & HR', marketing_agency: 'Marketing agencies', consulting: 'Consulting & B2B services',
  accounting: 'CA & accounting', education: 'Education & coaching', events_travel: 'Travel, events & moving',
  healthcare: 'Health & wellness', software: 'Software & IT', general: 'Other businesses'
};

function cleanPhone(raw) {
  const s = String(raw || '').trim().replace(/\.0+$/, '');
  return s.replace(/\D/g, '').length >= 8 ? s : '';
}

console.log('Loading ' + path.basename(SOURCE) + ' …');
const wb = XLSX.readFile(SOURCE);
const leads = XLSX.utils.sheet_to_json(wb.Sheets['Master Leads'], { defval: '' });
console.log('Loaded ' + leads.length + ' leads.');

const seen = {};
const portal = [];
const segments = {};
const lintFailures = [];
const stats = { READY: 0, NO_EMAIL: 0, DUPLICATE: 0, multiAddressCells: 0, whatsapp: 0 };

const rows = leads.map(l => {
  const rawEmail = String(l['Email (Standardized)'] || l['Email'] || '').trim();
  const sendTo = gas.pickPrimaryEmail_(rawEmail);
  if (gas.splitEmails_(rawEmail).length > 1) stats.multiAddressCells++;

  let status = sendTo ? 'READY' : 'NO_EMAIL';
  if (sendTo && seen[sendTo]) status = 'DUPLICATE';
  if (sendTo) seen[sendTo] = true;
  stats[status]++;

  const country = String(l['Country (Standardized)'] || '').trim();
  const phone = cleanPhone(l['Phone (Standardized)']);
  const whatsapp = gas.normalizeWhatsAppNumber_(phone, country);
  if (whatsapp) stats.whatsapp++;

  const company = String(l['Clean Company Name'] || '');
  const city = String(l['City (Standardized)'] || l['City'] || l['ICP - Area'] || '');
  const copy = writeCopy({
    id: l['Lead ID'],
    company: company,
    firstName: l['First Name (Extracted)'],
    country: country,
    city: city,
    website: l['Website (Standardized)'] || l['Website'] || l['ICP - Website'],
    category: l['Category'],
    industry: l['Industry/Niche'],
    icpSegment: l['ICP - Segment'],
    mapsType: l['Maps business type'],
    niche: l['Lead Segment / Niche'],
    rating: l['Rating'],
    reviews: l['Reviews'],
    source: l['Record Source']
  });
  const problems = lintCopy(copy);
  if (problems.length) lintFailures.push(l['Lead ID'] + ': ' + problems.join('; '));
  const niche = SEGMENT_LABELS[copy.segment];
  segments[niche] = (segments[niche] || 0) + 1;

  portal.push({
    id: l['Lead ID'],
    name: copy.brand,
    rawName: String(l['Lead Name (Standardized)'] || l['Company'] || ''),
    email: sendTo,
    allEmails: rawEmail,
    status: status,
    phone: phone,
    wa: whatsapp,
    country: country,
    city: city,
    category: String(l['Category'] || l['Industry/Niche'] || 'General'),
    niche: niche,
    contact: String(l['First Name (Extracted)'] || ''),
    dossier: String(l['Lead Research Dossier'] || ''),
    anchor: copy.opener,
    dm: copy.dm,
    subject: copy.subject,
    e1: copy.e1,
    e_bump: copy.bump,
    e_more: copy.more,
    e_no: copy.no,
    e_breakup: copy.breakup
  });

  const out = {};
  COLUMNS.forEach(c => { out[c] = l[c] === undefined ? '' : l[c]; });
  return Object.assign(out, {
    'Clean Company Name': copy.brand,
    'Lead Segment / Niche': niche,
    'Email (Standardized)': rawEmail,
    'Send To Email': sendTo,
    'Phone (Standardized)': phone,
    'WhatsApp Number': whatsapp,
    'Email Status': status,
    'Research Anchor': copy.opener,
    'Email 1 Subject': copy.subject,
    'Email 1 Body': copy.e1,
    'Follow-up: Ignored (Bump)': copy.bump,
    'Email 4 Body (Breakup)': copy.breakup,
    'Follow-up: Want to know more': copy.more,
    'Follow-up: Said No / Not now': copy.no,
    'Personalized Cold DM (LinkedIn/IG/WhatsApp)': copy.dm
  });
});

if (lintFailures.length) {
  console.error('\nCopy rules broken for ' + lintFailures.length + ' leads (first 10):\n' + lintFailures.slice(0, 10).join('\n'));
  process.exit(1);
}

const ws = XLSX.utils.json_to_sheet(rows, { header: COLUMNS });
ws['!cols'] = COLUMNS.map(c => ({ wch: /Body|Follow-up|DM|Dossier/.test(c) ? 60 : Math.max(12, Math.min(30, c.length + 2)) }));
// Keep WhatsApp numbers as text so Sheets doesn't turn 12-digit numbers into 9.19968E+11.
rows.forEach((r, i) => {
  const ref = XLSX.utils.encode_cell({ r: i + 1, c: COLUMNS.indexOf('WhatsApp Number') });
  if (ws[ref]) ws[ref].t = 's';
});

const outWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(outWb, ws, 'Master Leads');
fs.mkdirSync(OUT_DIR, { recursive: true });
XLSX.writeFile(outWb, OUT_FILE, { compression: true });

// The local portal (portal/AKcelerateHQ-Cold-Email-Portal.html) and the Lead Finder read the same copy.
const portalJson = JSON.stringify(portal);
fs.writeFileSync(path.join(ROOT, 'data', 'leads_emails_data.json'), portalJson);
fs.writeFileSync(path.join(ROOT, 'portal', 'leads_data.js'), 'window.LEADS_DATA = ' + portalJson + ';');

const distinctE1 = new Set(portal.map(p => p.e1.replace(/^(hi|hey)[^\n]*\n/, '').replace(new RegExp('\\S+\\.(com|in|co|net|org|store|shop)\\S*', 'g'), ''))).size;
const sizeMb = (fs.statSync(OUT_FILE).size / 1048576).toFixed(1);
console.log('\nWrote ' + path.relative(ROOT, OUT_FILE) + ' (' + sizeMb + ' MB, ' + COLUMNS.length + ' columns)');
console.log('  READY to email:            ' + stats.READY);
console.log('  NO_EMAIL:                  ' + stats.NO_EMAIL);
console.log('  DUPLICATE address:         ' + stats.DUPLICATE);
console.log('  Multi-address cells fixed: ' + stats.multiAddressCells);
console.log('  WhatsApp-ready numbers:    ' + stats.whatsapp);
console.log('  Copy: all ' + portal.length + ' leads pass the copy rules; ' + distinctE1 + ' distinct Email 1 versions');
console.log('  Segments: ' + Object.keys(segments).sort((a, b) => segments[b] - segments[a]).map(k => k + ' ' + segments[k]).join(', '));
console.log('Updated portal/leads_data.js + data/leads_emails_data.json for the local portal and Lead Finder.');
