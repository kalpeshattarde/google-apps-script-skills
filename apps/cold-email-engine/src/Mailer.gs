/**
 * Mailer.gs — Outbound campaign email, through the connected Hostinger mailbox (HostingerMail.gs)
 * or, when none is connected, the Gmail API (Advanced Gmail Service).
 *
 * MailApp/GmailApp cannot set In-Reply-To/References headers, so a "Re:" bump sent with them
 * starts a brand-new conversation in the lead's inbox. Sending raw MIME through the Gmail API
 * with threadId + In-Reply-To keeps Email 1, the Bump, the Breakup and branch replies in one thread.
 * Hostinger's API sets those headers itself when a send names the message it replies to.
 */

let MY_ADDRESSES_CACHE_ = null;

/** The Google account running the script (digests, alerts, and Gmail sending when no mailbox is connected). */
function myAddress_() {
  return String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
}

/** The address leads see in From. */
function senderAddress_() {
  const cfg = hmConfig_();
  return cfg ? cfg.address : myAddress_();
}

/** Every address that counts as "me" when deciding whether a message is an inbound reply. */
function myAddresses_() {
  if (MY_ADDRESSES_CACHE_) return MY_ADDRESSES_CACHE_;
  const cfg = hmConfig_();
  let list = [myAddress_(), settingStr_('REPLY_TO_EMAIL'), cfg ? cfg.address : ''];
  try {
    list = list.concat(GmailApp.getAliases());
  } catch (e) {
    // aliases are optional
  }
  MY_ADDRESSES_CACHE_ = list.map(a => String(a || '').trim().toLowerCase()).filter(Boolean);
  return MY_ADDRESSES_CACHE_;
}

function notifyAddress_() {
  return settingStr_('DIGEST_NOTIFY_EMAIL') || myAddress_();
}

function encodeHeader_(value) {
  const s = String(value || '');
  return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Utilities.base64Encode(s, Utilities.Charset.UTF_8) + '?=';
}

function fromHeader_() {
  const name = settingStr_('SENDER_NAME').replace(/["\\]/g, '');
  const addr = myAddress_();
  if (!name) return addr;
  return (/^[\x20-\x7e]*$/.test(name) ? '"' + name + '"' : encodeHeader_(name)) + ' <' + addr + '>';
}

/**
 * Sends a plain-text email through the Gmail API.
 * @param {{to:string, subject:string, body:string, threadId?:string, inReplyTo?:string, references?:string}} opts
 * @return {{messageId:string, threadId:string}}
 */
function sendGmail_(opts) {
  const headers = [
    'From: ' + fromHeader_(),
    'To: ' + opts.to,
    'Subject: ' + encodeHeader_(opts.subject),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64'
  ];
  const replyTo = settingStr_('REPLY_TO_EMAIL');
  if (replyTo && replyTo.toLowerCase() !== myAddress_()) headers.push('Reply-To: ' + replyTo);
  if (opts.inReplyTo) {
    headers.push('In-Reply-To: ' + opts.inReplyTo);
    headers.push('References: ' + (opts.references ? opts.references + ' ' : '') + opts.inReplyTo);
  }
  const encodedBody = Utilities.base64Encode(String(opts.body || ''), Utilities.Charset.UTF_8).replace(/(.{76})/g, '$1\r\n');
  const mime = headers.join('\r\n') + '\r\n\r\n' + encodedBody;

  const resource = { raw: Utilities.base64EncodeWebSafe(mime) };
  if (opts.threadId) resource.threadId = opts.threadId;
  const res = Gmail.Users.Messages.send(resource, 'me');
  return { messageId: res.id, threadId: res.threadId };
}

/**
 * Sends through whichever provider owns the conversation: opts.thread (from getThreadInfo_) replies
 * inside it; without one, a new conversation starts in the connected mailbox (Hostinger, else Gmail).
 * @param {{to:string, subject:string, body:string, thread?:Object}} opts
 * @return {{provider:string, messageId:string, threadId:string, inReplyTo:string}}
 */
function sendMail_(opts) {
  const thread = opts.thread || null;
  const hostinger = thread ? thread.provider === 'HOSTINGER' : usingHostinger_();
  if (hostinger) {
    const last = thread ? thread.last : null;
    const res = hmSend_({ to: opts.to, subject: opts.subject, body: opts.body, replyTo: last ? { uid: last.uid, folder: last.folder } : null });
    return {
      provider: 'HOSTINGER',
      messageId: res.messageId,
      inReplyTo: res.inReplyTo,
      threadId: thread ? thread.threadId : HM_THREAD_PREFIX + res.messageId
    };
  }
  const res = sendGmail_({
    to: opts.to,
    subject: opts.subject,
    body: opts.body,
    threadId: thread ? thread.threadId : '',
    inReplyTo: thread ? thread.last.messageIdHeader : '',
    references: thread ? thread.last.references : ''
  });
  return { provider: 'GMAIL', messageId: res.messageId, threadId: res.threadId, inReplyTo: thread ? thread.last.messageIdHeader : '' };
}

/**
 * A lead's conversation: who wrote each message, and what's needed to reply inside it.
 * Hostinger conversations ("hm:…" IDs) are looked up by the lead's address; Gmail ones by thread ID.
 * Returns null if there's nothing to find.
 */
function getThreadInfo_(threadId, address) {
  if (isHostingerThread_(threadId) || (!threadId && usingHostinger_())) return hmThreadInfo_(threadId, address);
  return gmailThreadInfo_(threadId);
}

function gmailThreadInfo_(threadId) {
  if (!threadId) return null;
  let thread;
  try {
    thread = Gmail.Users.Threads.get('me', String(threadId), {
      format: 'metadata',
      metadataHeaders: ['From', 'Subject', 'Message-ID', 'References']
    });
  } catch (e) {
    return null;
  }
  const mine = myAddresses_();
  const messages = (thread.messages || [])
    .filter(m => (m.labelIds || []).indexOf('DRAFT') === -1)
    .map(m => {
      const h = {};
      ((m.payload && m.payload.headers) || []).forEach(x => { h[String(x.name).toLowerCase()] = x.value; });
      const from = extractEmailAddress_(h['from']);
      return {
        id: m.id,
        from: from,
        subject: h['subject'] || '',
        messageIdHeader: h['message-id'] || '',
        references: h['references'] || '',
        date: new Date(Number(m.internalDate)),
        isMine: mine.indexOf(from) !== -1
      };
    });
  if (messages.length === 0) return null;
  return {
    provider: 'GMAIL',
    threadId: thread.id,
    messages: messages,
    first: messages[0],
    last: messages[messages.length - 1],
    inbound: messages.filter(m => !m.isMine)
  };
}

/**
 * The lead's latest reply as plain text with quoted history removed (for the AI reply writer).
 * Order: the conversation's own provider (Gmail thread or Hostinger inbox) → Gmail search by address (replies to
 * Hostinger mail usually arrive there, forwarded from Workspace) → the stored Response Snippet.
 * @return {{text:string, from:string, source:string}}
 */
function latestReplyText_(lead) {
  let text = '';
  let from = '';
  let source = 'snippet';
  const info = getThreadInfo_(lead.threadId, lead.sendTo);
  const last = info && info.inbound.length ? info.inbound[info.inbound.length - 1] : null;
  if (last) {
    try {
      text = info.provider === 'HOSTINGER' ? hmMessageText_(last.folder, last.uid) : GmailApp.getMessageById(last.id).getPlainBody();
      from = last.from;
      source = info.provider === 'HOSTINGER' ? 'hostinger' : 'gmail';
    } catch (e) {
      text = '';
    }
  }
  const address = String(lead.sendTo || '').toLowerCase();
  if (!String(text).trim() && isValidEmail_(address)) {
    try {
      const threads = GmailApp.search('from:' + address + ' newer_than:60d -in:chats', 0, 3);
      const messages = threads.length ? GmailApp.getMessagesForThreads(threads) : [];
      let newest = null;
      messages.forEach(list => list.forEach(m => {
        if (m.isDraft() || extractEmailAddress_(m.getFrom()) !== address) return;
        if (!newest || m.getDate().getTime() > newest.getDate().getTime()) newest = m;
      }));
      if (newest) {
        text = newest.getPlainBody();
        from = address;
        source = 'gmail-search';
      }
    } catch (e) {
      // fall back to the snippet
    }
  }
  text = stripQuotedReply_(text).trim();
  if (!text) {
    text = String(lead.snippet || '').trim();
    source = 'snippet';
  }
  return { text: text.slice(0, 3000), from: from || address, source: source };
}

function todayKey_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyyMMdd');
}

function sendCounterKey_() {
  return 'SENT_COUNT_' + todayKey_();
}

function sendsToday_() {
  return Number(PropertiesService.getScriptProperties().getProperty(sendCounterKey_()) || 0);
}

/**
 * Warm-up ramp: allowance = WARMUP_START_PER_DAY + WARMUP_INCREASE_PER_DAY × (earlier days that had live sends),
 * capped at DAILY_SEND_LIMIT. Counting sending days (not calendar days) means a paused campaign resumes
 * at the volume it had reached instead of jumping ahead.
 */
function warmupInfo_() {
  const props = PropertiesService.getScriptProperties();
  const limit = settingNum_('DAILY_SEND_LIMIT');
  const start = settingNum_('WARMUP_START_PER_DAY');
  const activeDays = Number(props.getProperty('WARMUP_ACTIVE_DAYS') || 0);
  const sentToday = props.getProperty('WARMUP_LAST_DAY') === todayKey_();
  const priorDays = sentToday ? activeDays - 1 : activeDays;
  if (start <= 0) return { enabled: false, day: priorDays + 1, allowance: limit, limit: limit };
  const allowance = Math.min(limit, start + settingNum_('WARMUP_INCREASE_PER_DAY') * priorDays);
  return { enabled: allowance < limit, day: priorDays + 1, allowance: allowance, limit: limit };
}

function dailyAllowance_() {
  return warmupInfo_().allowance;
}

function sendsLeftToday_() {
  return Math.max(0, dailyAllowance_() - sendsToday_());
}

function incrementSendCounter_() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty(sendCounterKey_(), String(sendsToday_() + 1));
  if (props.getProperty('WARMUP_LAST_DAY') !== todayKey_()) {
    props.setProperty('WARMUP_ACTIVE_DAYS', String(Number(props.getProperty('WARMUP_ACTIVE_DAYS') || 0) + 1));
    props.setProperty('WARMUP_LAST_DAY', todayKey_());
  }
}

/** Sleeps SEND_DELAY_SECONDS ±50% so sends don't go out at a robotic fixed interval. */
function pauseBetweenSends_() {
  const ms = Math.max(0, settingNum_('SEND_DELAY_SECONDS')) * 1000 * (0.5 + Math.random());
  if (ms > 0) Utilities.sleep(Math.round(ms));
}

/** Drops daily counters (sends, AI calls and tokens) older than a week so Script Properties stay small. */
function pruneSendCounters_() {
  const props = PropertiesService.getScriptProperties();
  const cutoff = Utilities.formatDate(new Date(Date.now() - 7 * 86400000), tz_(), 'yyyyMMdd');
  Object.keys(props.getProperties()).forEach(k => {
    const m = k.match(/^(SENT_COUNT|AI_CALLS|AI_TOKENS)_(\d{8})$/);
    if (m && m[2] < cutoff) props.deleteProperty(k);
  });
}

/**
 * Sends one outreach email to a lead, honouring TEST_MODE and DAILY_SEND_LIMIT.
 * In TEST_MODE the email goes to DIGEST_NOTIFY_EMAIL in its own thread, tagged with the real recipient.
 * @param {{to:string, subject:string, body:string, thread?:Object}} opts  thread: from getThreadInfo_
 * @return {{test:boolean, messageId:string, threadId:string}}
 */
function deliver_(opts) {
  if (isTestMode_()) {
    const res = sendMail_({
      to: notifyAddress_(),
      subject: '[TEST → ' + opts.to + '] ' + opts.subject,
      body: opts.body
    });
    return { test: true, messageId: res.messageId, threadId: res.threadId };
  }
  if (sendsLeftToday_() <= 0) {
    throw new Error('Daily allowance reached (' + dailyAllowance_() + ' today). Sending resumes tomorrow.');
  }
  const res = sendMail_(opts);
  incrementSendCounter_();
  return { test: false, messageId: res.messageId, threadId: res.threadId };
}

function withOptOut_(body) {
  const line = settingStr_('OPT_OUT_LINE');
  return line ? String(body).replace(/\s+$/, '') + '\n\n' + line : String(body);
}

/** Link to the conversation in Gmail; '' for Hostinger conversations (webmail has no stable thread links). */
function threadUrl_(threadId) {
  return threadId && !isHostingerThread_(threadId) ? 'https://mail.google.com/mail/u/0/#all/' + threadId : '';
}
