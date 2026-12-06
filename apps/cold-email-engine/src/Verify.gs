/**
 * Verify.gs — "🔎 Check next 100 addresses": before Email 1 goes out, checks that each READY lead's email domain
 * can receive mail, using Google's free DNS-over-HTTPS API (dns.google). Domains that can't are set aside as
 * INVALID_EMAIL, so they never bounce and never count against the bounce guard.
 *
 * Click-only (no trigger), no AI, no email sent. Costs 1-2 UrlFetch calls per domain (daily quota: 20,000 on a
 * free Gmail account, 100,000 on Workspace). Free-mail domains (gmail, yahoo, outlook…) always accept mail and are
 * marked OK without a lookup.
 *
 * A domain can't receive mail when it doesn't exist (NXDOMAIN), publishes a "null MX" (RFC 7505), or has neither
 * an MX nor an A record. No MX but an A record is fine: mail then goes to the A record (RFC 5321 implicit MX).
 * A failed lookup (HTTP error, SERVFAIL, timeout) never marks a lead bad: it stays READY and unchecked.
 *
 * Only literal constants at top level (shared global scope, see AGENTS.md).
 */

const DNS_RESOLVE_URL_ = 'https://dns.google/resolve';
const VERIFY_DEFAULT_DOMAINS_ = 100;
const VERIFY_MAX_DOMAINS_ = 200;

/** One DNS-over-HTTPS query. Returns the parsed JSON answer, or null when the lookup itself failed. */
function dnsQuery_(name, type) {
  try {
    const res = UrlFetchApp.fetch(DNS_RESOLVE_URL_ + '?name=' + encodeURIComponent(name) + '&type=' + type,
      { muteHttpExceptions: true, headers: { Accept: 'application/dns-json' } });
    if (res.getResponseCode() !== 200) return null;
    return JSON.parse(res.getContentText());
  } catch (e) {
    return null;
  }
}

/** 'OK' when the domain can receive email, 'NO_MAIL_SERVER' when it can't, null when we couldn't tell. */
function mailDomainVerdict_(domain) {
  const mx = dnsQuery_(domain, 'MX');
  if (!mx) return null;
  if (mx.Status === 3) return 'NO_MAIL_SERVER'; // NXDOMAIN: the domain doesn't exist
  if (mx.Status !== 0) return null;             // SERVFAIL and friends: don't judge
  const mxRecords = (mx.Answer || []).filter(a => a && a.type === 15);
  if (mxRecords.length) {
    const nullMx = mxRecords.every(a => /^0\s+\.?$/.test(String(a.data || '').trim()));
    return nullMx ? 'NO_MAIL_SERVER' : 'OK';
  }
  const a = dnsQuery_(domain, 'A');
  if (!a) return null;
  if (a.Status === 0 && (a.Answer || []).some(x => x && x.type === 1)) return 'OK'; // implicit MX
  return a.Status === 0 || a.Status === 3 ? 'NO_MAIL_SERVER' : null;
}

/**
 * Checks the email domains of the next READY leads (in send order, skipping switched-off countries/niches and
 * leads already checked), up to `limit` distinct domains. Marks dead ones INVALID_EMAIL.
 * @return {{domainsChecked, leadsChecked, invalid, freemail, skippedErrors, stoppedEarly, notCheckedYet, message}}
 */
function verifyNextEmails_(limit) {
  const maxDomains = Math.min(VERIFY_MAX_DOMAINS_, Math.max(1, Math.floor(Number(limit) || VERIFY_DEFAULT_DOMAINS_)));
  const deadline = Date.now() + RUN_BUDGET_MS;
  const table = new LeadTable_();
  table.ensureColumns([EMAIL_CHECK_HEADER]);
  const checks = table.column('emailCheck').slice();
  const before = checks.slice();
  const skip = skipLists_();
  const stamp = fmtDate_(new Date(), 'yyyy-MM-dd');
  const res = { domainsChecked: 0, leadsChecked: 0, invalid: 0, freemail: 0, skippedErrors: 0, stoppedEarly: false, notCheckedYet: 0, message: '' };

  const pending = i => table.status(i) === STATUS.READY && !String(checks[i] || '').trim() && isTargeted_(table, i, skip);
  const leadsByDomain = {};
  const order = [];
  for (let i = 0; i < table.size; i++) {
    if (!pending(i)) continue;
    const domain = emailDomain_(table.sendTo(i));
    if (!domain) continue;
    if (isFreemailDomain_(domain)) {
      checks[i] = 'OK (free mail) ' + stamp;
      res.freemail++;
      res.leadsChecked++;
      continue;
    }
    if (leadsByDomain[domain]) leadsByDomain[domain].push(i);
    else if (order.length < maxDomains) {
      leadsByDomain[domain] = [i];
      order.push(domain);
    }
  }

  for (let d = 0; d < order.length; d++) {
    if (Date.now() > deadline) {
      res.stoppedEarly = true;
      res.message = OUT_OF_TIME_MESSAGE;
      break;
    }
    const domain = order[d];
    const leads = leadsByDomain[domain];
    const verdict = mailDomainVerdict_(domain);
    if (!verdict) {
      res.skippedErrors += leads.length; // couldn't tell: leave them READY and unchecked
      continue;
    }
    res.domainsChecked++;
    leads.forEach(i => {
      checks[i] = verdict + ' ' + stamp;
      res.leadsChecked++;
      if (verdict === 'NO_MAIL_SERVER') {
        table.write(i, { status: STATUS.INVALID_EMAIL });
        res.invalid++;
      }
    });
  }

  // One write for the whole column (only when something changed), instead of one per lead.
  if (checks.some((v, i) => v !== before[i])) {
    table.sheet.getRange(2, table.colIndex('emailCheck') + 1, table.size, 1).setValues(checks.map(v => [v === undefined ? '' : v]));
  }
  SpreadsheetApp.flush();
  for (let i = 0; i < table.size; i++) {
    if (table.status(i) === STATUS.READY && !String(checks[i] || '').trim() && isTargeted_(table, i, skip) && emailDomain_(table.sendTo(i))) res.notCheckedYet++;
  }
  if (res.invalid) {
    logEvent_({ step: 'Address check', status: 'INVALID_EMAIL', snippet: res.invalid + ' lead(s) set aside: their email domain can\'t receive mail' });
  }
  return res;
}
