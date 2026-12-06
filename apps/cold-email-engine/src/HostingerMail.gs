/**
 * HostingerMail.gs — Sends and reads campaign mail through a Hostinger mailbox (Hostinger Mail API),
 * so cold emails go out from your own domain address instead of the Google account running this script.
 *
 * Connect once from the menu (🔌 Connect Hostinger Mailbox) with a Mail API token from
 * Hostinger → Agentic Mail → API access. The token is kept in Script Properties, never in the sheet.
 * While connected, every lead email, follow-up, branch reply and test preview is sent from that mailbox.
 * Its domain may keep receiving on Google Workspace: replies are read from this mailbox's inbox AND from
 * the script account's Gmail (where Workspace forwards them). Digest and alert emails still use MailApp.
 *
 * The API's send call returns no IDs, so after each send the copy saved in Sent is looked up to get its
 * UID (to reply inside the thread later) and its Message-ID (to recognise replies to it).
 * A lead's conversation is stored as "hm:<Message-ID of Email 1>" in the Gmail Thread ID column.
 */

const HM_BASE_ = 'https://api.mail.hostinger.com/api/v1';
const HM_THREAD_PREFIX = 'hm:';
const HM_PROP_KEYS_ = ['HOSTINGER_TOKEN', 'HOSTINGER_MAILBOX_ID', 'HOSTINGER_ADDRESS', 'HOSTINGER_INBOX', 'HOSTINGER_SENT'];
const HM_SENT_LOOKUP_TRIES_ = 6;

/** The connected mailbox, or null when campaign mail goes through Gmail. */
function hmConfig_() {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('HOSTINGER_TOKEN');
  const mailbox = p.getProperty('HOSTINGER_MAILBOX_ID');
  if (!token || !mailbox) return null;
  return {
    token: token,
    mailbox: mailbox,
    address: String(p.getProperty('HOSTINGER_ADDRESS') || '').toLowerCase(),
    inbox: p.getProperty('HOSTINGER_INBOX') || 'INBOX',
    sent: p.getProperty('HOSTINGER_SENT') || 'INBOX.Sent'
  };
}

function usingHostinger_() {
  return !!hmConfig_();
}

function isHostingerThread_(threadId) {
  return String(threadId || '').indexOf(HM_THREAD_PREFIX) === 0;
}

/** One Mail API call. Retries twice on 429/502/503/504, waiting as long as the API asks. */
function hmFetch_(token, method, path, body) {
  const params = { method: method, headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, muteHttpExceptions: true };
  if (body !== undefined) {
    params.contentType = 'application/json';
    params.payload = JSON.stringify(body);
  }
  for (let attempt = 0; ; attempt++) {
    const res = UrlFetchApp.fetch(HM_BASE_ + path, params);
    const code = res.getResponseCode();
    const text = res.getContentText();
    if (code >= 200 && code < 300) return text ? JSON.parse(text) : {};

    let err = {};
    try {
      err = JSON.parse(text);
    } catch (e) {
      err = {};
    }
    if ([429, 502, 503, 504].indexOf(code) !== -1 && attempt < 2) {
      const headers = (res.getHeaders && res.getHeaders()) || {};
      const wait = Number(headers['Retry-After'] || headers['retry-after']) || (attempt + 1) * 5;
      Utilities.sleep(Math.min(30, wait) * 1000);
      continue;
    }
    const detail = String(err.error || text || 'no details').slice(0, 300);
    if (code === 429) throw new Error('Hostinger rate limit reached (too many requests): ' + detail);
    if (code === 401) throw new Error('Hostinger rejected the API token (401). Reconnect the mailbox from the menu.');
    const where = method.toUpperCase() + ' ' + path.split('?')[0].replace(/mailboxes\/[^/]+/, 'mailboxes/…');
    throw new Error('Hostinger Mail API ' + where + ' failed (' + code + (err.code ? ' ' + err.code : '') + '): ' + detail);
  }
}

/** A call scoped to the connected mailbox. */
function hmCall_(method, path, body) {
  const cfg = hmConfig_();
  if (!cfg) throw new Error('No Hostinger mailbox is connected. Use "🔌 Connect Hostinger Mailbox" in the menu.');
  return hmFetch_(cfg.token, method, '/mailboxes/' + encodeURIComponent(cfg.mailbox) + path, body);
}

function hmFolderPath_(folder) {
  return '/folders/' + encodeURIComponent(folder);
}

/** Messages in a folder, newest first. The API OR-combines the substring filters (subject/from/to/cc/body). */
function hmSearch_(folder, filters, page, perPage) {
  const query = '?page=' + (page || 1) + '&perPage=' + (perPage || 50) + '&sort=-uid';
  return hmCall_('post', hmFolderPath_(folder) + '/messages/search' + query, filters || {}).data || [];
}

function hmMessageText_(folder, uid) {
  const d = hmCall_('get', hmFolderPath_(folder) + '/messages/' + uid + '/text').data || {};
  return String(d.text || '') || String(d.html || '').replace(/<[^>]+>/g, ' ');
}

function hmAddress_(party) {
  return String((party && party.address) || '').trim().toLowerCase();
}

/**
 * Checks a Mail API token, picks the mailbox (the first one, or `address` when the token manages several),
 * finds its Inbox and Sent folders and saves everything to Script Properties.
 */
function connectHostinger_(token, address) {
  const t = String(token || '').trim().replace(/^Bearer\s+/i, '');
  if (!/^[A-Za-z0-9._~+\/=-]{20,}$/.test(t)) throw new Error('That doesn\'t look like a Hostinger Mail API token.');
  const boxes = (hmFetch_(t, 'get', '/me').data || {}).mailboxes || [];
  if (!boxes.length) throw new Error('This token can\'t manage any mailbox.');
  const want = String(address || '').trim().toLowerCase();
  const box = want ? boxes.filter(b => hmAddress_(b) === want)[0] : boxes[0];
  if (!box) throw new Error(want + ' is not one of this token\'s mailboxes: ' + boxes.map(b => b.address).join(', '));

  const folders = hmFetch_(t, 'get', '/mailboxes/' + encodeURIComponent(box.resourceId) + '/folders?perPage=100').data || [];
  const folderFor = (use, fallback) => {
    const f = folders.filter(x => x.specialUse === use)[0];
    return f ? f.path : fallback;
  };
  const values = {
    HOSTINGER_TOKEN: t,
    HOSTINGER_MAILBOX_ID: box.resourceId,
    HOSTINGER_ADDRESS: hmAddress_(box),
    HOSTINGER_INBOX: folderFor('\\Inbox', 'INBOX'),
    HOSTINGER_SENT: folderFor('\\Sent', 'INBOX.Sent')
  };
  const props = PropertiesService.getScriptProperties();
  Object.keys(values).forEach(k => props.setProperty(k, values[k]));
  MY_ADDRESSES_CACHE_ = null;
  return {
    address: values.HOSTINGER_ADDRESS,
    inbox: values.HOSTINGER_INBOX,
    sent: values.HOSTINGER_SENT,
    otherMailboxes: boxes.filter(b => b !== box).map(b => b.address)
  };
}

function disconnectHostinger_() {
  const props = PropertiesService.getScriptProperties();
  HM_PROP_KEYS_.forEach(k => props.deleteProperty(k));
  MY_ADDRESSES_CACHE_ = null;
}

/**
 * Sends one plain-text email from the mailbox, optionally as a reply to a stored message, then finds the
 * copy in Sent. messageId/uid are '' / 0 if the copy didn't show up in time (the email was still sent).
 * @param {{to:string, subject:string, body:string, replyTo?:{uid:number, folder:string}}} opts
 * @return {{messageId:string, uid:number, inReplyTo:string}}
 */
function hmSend_(opts) {
  const cfg = hmConfig_();
  const payload = { to: [opts.to], subject: opts.subject, text: String(opts.body || '') };
  const name = settingStr_('SENDER_NAME');
  if (name) payload.displayName = name;
  if (opts.replyTo && opts.replyTo.uid) payload.inReplyTo = { uid: Number(opts.replyTo.uid), folder: opts.replyTo.folder };
  const startedAt = Date.now();
  hmCall_('post', '/send', payload);
  const copy = hmFindSentCopy_(cfg, opts.to, opts.subject, startedAt);
  return { messageId: copy ? copy.messageId || '' : '', uid: copy ? copy.uid : 0, inReplyTo: copy ? copy.inReplyTo || '' : '' };
}

/** The Sent copy of a message just sent (same recipient and subject, dated from this send onward). */
function hmFindSentCopy_(cfg, to, subject, startedAt) {
  const recipient = String(to).toLowerCase();
  for (let k = 0; k < HM_SENT_LOOKUP_TRIES_; k++) {
    Utilities.sleep(k === 0 ? 1000 : 1500);
    const hit = hmSearch_(cfg.sent, { to: recipient }, 1, 10).filter(m =>
      m.subject === subject &&
      new Date(m.date).getTime() >= startedAt - 120000 && // allow for clock skew, but never pick an older copy
      (m.to || []).some(r => hmAddress_(r) === recipient))[0];
    if (hit) return hit;
  }
  return null;
}

/**
 * A lead's conversation, shaped like the Gmail getThreadInfo_(): Email 1 and our replies chained to it
 * (from Sent), plus mail from the lead's address that answers the thread or arrived after Email 1.
 * Without a stored Email 1 ID (its Sent copy wasn't found at send time) it uses everything sent to the address.
 */
function hmThreadInfo_(threadId, address) {
  const cfg = hmConfig_();
  const addr = String(address || '').trim().toLowerCase();
  if (!cfg || !addr) return null;
  const shape = (m, folder, isMine) => ({
    id: folder + ':' + m.uid,
    uid: m.uid,
    folder: folder,
    from: hmAddress_(m.from),
    subject: m.subject || '',
    messageIdHeader: m.messageId || '',
    references: m.inReplyTo || '',
    date: new Date(m.date),
    isMine: isMine
  });
  // Dates have one-second precision, so ties go to our own message first, then to the lower UID (UIDs only grow).
  const byDate = (a, b) => (a.date.getTime() - b.date.getTime()) || (Number(b.isMine) - Number(a.isMine)) || (a.uid - b.uid);

  const sent = hmSearch_(cfg.sent, { to: addr }, 1, 100)
    .filter(m => (m.to || []).some(r => hmAddress_(r) === addr))
    .map(m => shape(m, cfg.sent, true))
    .sort(byDate);
  const rootId = isHostingerThread_(threadId) ? String(threadId).slice(HM_THREAD_PREFIX.length) : '';
  const ids = {};
  let ours = sent;
  if (rootId) {
    ids[rootId] = true;
    ours = sent.filter(m => {
      if (!ids[m.messageIdHeader] && !ids[m.references]) return false;
      ids[m.messageIdHeader] = true;
      return true;
    });
  } else {
    sent.forEach(m => { ids[m.messageIdHeader] = true; });
  }
  if (ours.length === 0) return null;

  const startedAt = ours[0].date.getTime();
  const inbound = hmSearch_(cfg.inbox, { from: addr }, 1, 50)
    .map(m => shape(m, cfg.inbox, false))
    .filter(m => m.from === addr && (ids[m.references] || m.date.getTime() >= startedAt));

  const messages = ours.concat(inbound).sort(byDate);
  return {
    provider: 'HOSTINGER',
    threadId: rootId ? String(threadId) : HM_THREAD_PREFIX + ours[0].messageIdHeader,
    messages: messages,
    first: messages[0],
    last: messages[messages.length - 1],
    inbound: inbound.sort(byDate)
  };
}

/**
 * Reply-scan source for the Hostinger inbox. Matches each new message to a lead by In-Reply-To (a reply to
 * Email 1), then by exact address or company domain, and bounce notices by the address they quote.
 * Fills ctx.candidates with the newest unprocessed message per lead.
 */
function collectHostingerReplies_(ctx) {
  const cfg = hmConfig_();
  const threadIds = ctx.table.column('threadId');
  const responseDates = ctx.table.column('responseDate');
  const sinceDay = Utilities.formatDate(new Date(ctx.since - 86400000), 'UTC', 'yyyy-MM-dd');

  for (let page = 1; page <= SCAN_MAX_THREADS / SCAN_PAGE_SIZE; page++) {
    const list = hmSearch_(cfg.inbox, { since: sinceDay }, page, SCAN_PAGE_SIZE);
    ctx.result.threadsScanned += list.length;
    list.forEach(m => {
      const from = hmAddress_(m.from);
      if (!from || ctx.mine.indexOf(from) !== -1) return;
      let i = m.inReplyTo ? ctx.byThread[HM_THREAD_PREFIX + m.inReplyTo] : undefined;
      if (i === undefined) i = ctx.byEmail[from];
      if (i === undefined) i = ctx.byDomain[emailDomain_(from)];

      let body = null;
      const getBody = () => (body === null ? (body = hmMessageText_(cfg.inbox, m.uid)) : body);
      if ((i === undefined || i < 0) && looksLikeBounce_(from, (m.from && m.from.name) || '', m.subject)) {
        i = leadInBounce_(getBody(), ctx.byEmail);
      }
      if (i === undefined || i < 0) return;

      const date = new Date(m.date);
      if (!isNewerThan_(date, responseDates[i])) return;
      if (!ctx.candidates[i] || ctx.candidates[i].date.getTime() < date.getTime()) {
        ctx.candidates[i] = {
          date: date,
          threadId: String(threadIds[i] || '') || (m.inReplyTo ? HM_THREAD_PREFIX + m.inReplyTo : ''),
          from: from,
          subject: m.subject || '',
          body: getBody
        };
      }
    });
    if (list.length < SCAN_PAGE_SIZE || Date.now() - ctx.startedAt > RUN_BUDGET_MS / 2) break;
  }
}

function menuConnectHostinger() {
  const ui = SpreadsheetApp.getUi();
  const current = hmConfig_();
  const answer = ui.prompt('Connect Hostinger Mailbox',
    (current ? 'Currently sending from ' + current.address + '.\n\n' : '') +
    'Paste your Mail API token (Hostinger → Agentic Mail → API access).\n\n' +
    'Once connected, cold emails, follow-ups and branch replies are sent from that mailbox, and replies are read from its inbox.',
    ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  const res = withLock_(() => connectHostinger_(answer.getResponseText()));
  notify_('Hostinger Mailbox Connected',
    'Campaign mail now goes through ' + res.address + ' (Inbox: ' + res.inbox + ', Sent: ' + res.sent + ').' +
    (res.otherMailboxes.length ? '\nThis token can also manage: ' + res.otherMailboxes.join(', ') + '.' : '') +
    '\n\nReplies are read from its Hostinger inbox and from ' + myAddress_() + '. If ' + res.address +
    ' receives on Google Workspace, forward its incoming mail to ' + myAddress_() + '.' +
    '\n\n' + (isTestMode_() ? 'TEST_MODE is ON, so previews come to you and no lead is emailed.' : 'TEST_MODE is OFF: live sends now go from this mailbox.') +
    '\nRun "🧪 Send Test Sequence To Myself" to see how it lands.');
}

function menuDisconnectHostinger() {
  const ui = SpreadsheetApp.getUi();
  const current = hmConfig_();
  if (!current) {
    notify_('Hostinger Mailbox', 'No Hostinger mailbox is connected. Campaign mail goes through ' + myAddress_() + '.');
    return;
  }
  if (ui.alert('Disconnect Hostinger Mailbox', 'Stop sending from ' + current.address + ' and go back to ' + myAddress_() + '?\n\n' +
    'Leads already emailed from ' + current.address + ' keep their follow-ups there only while it stays connected.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  withLock_(() => disconnectHostinger_());
  notify_('Hostinger Mailbox Disconnected', 'Campaign mail goes through ' + myAddress_() + ' again.');
}
