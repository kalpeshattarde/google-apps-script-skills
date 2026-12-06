/**
 * Suppression.gs — The global do-not-contact list: a "Suppression" sheet of email addresses and whole domains that
 * never get a cold email or an automatic follow-up, whatever happens to Master Leads (new imports, Lead Finder rows,
 * duplicates, a rebuilt sheet copied over).
 *
 * - You add clients, partners and competitors on the dashboard (🎯 Who gets emails → 🚫 Never contact) or type
 *   them into the sheet. Remove an entry by deleting its row in the sheet.
 * - Unsubscribes, bounces and leads you mark Do Not Contact are added automatically.
 * - Checked before every Email 1, every follow-up and every Lead Finder import. Replies to people who answered you
 *   are never blocked: those are always your own, deliberate clicks.
 *
 * Only literal constants at top level (shared global scope, see AGENTS.md).
 */

const SUPPRESSION_SHEET_ = 'Suppression';
const SUPPRESSION_HEADERS_ = ['Email or Domain', 'Reason', 'Added'];
const SUPPRESSION_MAX_ADD_ = 500;

function suppressionSheet_(create) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(SUPPRESSION_SHEET_);
  if (!sheet && create) {
    sheet = ss.insertSheet(SUPPRESSION_SHEET_);
    sheet.getRange(1, 1, 1, SUPPRESSION_HEADERS_.length).setValues([SUPPRESSION_HEADERS_]);
    styleHeader_(sheet, SUPPRESSION_HEADERS_.length);
    sheet.setColumnWidth(1, 300);
    sheet.setColumnWidth(2, 320);
  }
  return sheet;
}

/** "Ann@B.com" → email "ann@b.com"; "b.com", "@b.com", "www.b.com", "https://b.com/x" → domain "b.com"; else null. */
function parseSuppressionEntry_(raw) {
  let s = String(raw === null || raw === undefined ? '' : raw).trim().toLowerCase().replace(/^mailto:/, '');
  if (!s) return null;
  if (s.indexOf('@') > 0) return isValidEmail_(s) ? { type: 'email', value: s } : null;
  s = s.replace(/^@/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[\/?#:].*$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? { type: 'domain', value: s } : null;
}

/** The list as lookup tables. Read it once per run and pass it to isSuppressed_(). */
function suppressionList_() {
  const list = { emails: {}, domains: {}, size: 0 };
  const sheet = suppressionSheet_(false);
  if (!sheet || sheet.getLastRow() < 2) return list;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().forEach(r => {
    const e = parseSuppressionEntry_(r[0]);
    if (!e) return;
    const bucket = e.type === 'email' ? list.emails : list.domains;
    if (!bucket[e.value]) {
      bucket[e.value] = true;
      list.size++;
    }
  });
  return list;
}

/** True when the address, its domain or a parent domain (mail.acme.com → acme.com) is on the list. */
function isSuppressed_(email, list) {
  const e = String(email || '').trim().toLowerCase();
  if (!e || !list || !list.size) return false;
  if (list.emails[e]) return true;
  const parts = emailDomain_(e).split('.');
  for (let k = 0; k < parts.length - 1; k++) {
    if (list.domains[parts.slice(k).join('.')]) return true;
  }
  return false;
}

/**
 * Adds emails and/or domains (an array, or text with one per line / separated by commas). Entries already on the
 * list are skipped. Leads that match and aren't in a conversation yet (READY, or waiting for the Bump or Breakup)
 * become DO_NOT_CONTACT straight away; leads who replied or are in the deal pipeline are left alone.
 */
function addSuppression_(entries, reason) {
  const raw = (Array.isArray(entries) ? entries : String(entries || '').split(/[\s,;]+/))
    .map(x => String(x === null || x === undefined ? '' : x).trim()).filter(Boolean);
  if (raw.length > SUPPRESSION_MAX_ADD_) throw new Error('Add at most ' + SUPPRESSION_MAX_ADD_ + ' entries at a time.');
  const list = suppressionList_();
  const why = String(reason || 'Added on the dashboard').replace(/[\r\n]+/g, ' ').slice(0, 200);
  const res = { added: 0, alreadyListed: 0, invalid: [], leadsStopped: 0, total: 0 };
  const rows = [];
  raw.forEach(r => {
    const e = parseSuppressionEntry_(r);
    if (!e) { res.invalid.push(r.slice(0, 80)); return; }
    const bucket = e.type === 'email' ? list.emails : list.domains;
    if (bucket[e.value]) { res.alreadyListed++; return; }
    bucket[e.value] = true;
    list.size++;
    rows.push([e.value, why, new Date()]);
  });
  if (rows.length) {
    const sheet = suppressionSheet_(true);
    const start = sheet.getLastRow() + 1;
    sheet.getRange(start, 1, rows.length, 2).setNumberFormat('@'); // an address like "-x@y.com" must stay text
    sheet.getRange(start, 1, rows.length, 3).setValues(rows);
    res.added = rows.length;
    res.leadsStopped = stopSuppressedLeads_(list);
  }
  res.total = list.size;
  return res;
}

/** Marks leads that match the list and could still get an automatic email (READY, SENT_E1, SENT_BUMP) as DO_NOT_CONTACT. */
function stopSuppressedLeads_(list) {
  const table = new LeadTable_();
  const stoppable = [STATUS.READY, STATUS.SENT_E1, STATUS.SENT_BUMP];
  let stopped = 0;
  for (let i = 0; i < table.size; i++) {
    if (stoppable.indexOf(table.status(i)) === -1 || !isSuppressed_(table.sendTo(i), list)) continue;
    table.write(i, { status: STATUS.DO_NOT_CONTACT });
    stopped++;
  }
  return stopped;
}

/** Adds addresses automatically (unsubscribes, bounces, Do Not Contact). Never throws: the list is a safety net. */
function suppressAddresses_(emails, reason) {
  const valid = (emails || []).map(e => String(e || '').trim().toLowerCase()).filter(isValidEmail_);
  if (!valid.length) return null;
  try {
    return addSuppression_(valid, reason);
  } catch (e) {
    Logger.log('Could not update the Suppression sheet: ' + e.message);
    return null;
  }
}

/** For the dashboard: how many entries the list has. */
function suppressionStatus_() {
  return { total: suppressionList_().size, sheet: SUPPRESSION_SHEET_ };
}
