/**
 * ReplyScanner.gs — Detects inbound replies, bounces, auto-replies and unsubscribes.
 *
 * Instead of one search per contacted lead (which times out after a few hundred sends), it runs
 * one search for recent inbound mail and matches each message to a lead by conversation,
 * exact address, or (for company domains) the sender's domain.
 * Gmail is always scanned: replies land there directly, or forwarded from Google Workspace when mail is
 * sent through the Hostinger mailbox (whose domain keeps receiving on Workspace). The Hostinger inbox
 * (HostingerMail.gs) is scanned too while connected, for anything delivered there.
 * Each lead's Response Date marks the newest message already processed, so re-scans never
 * double-count a reply.
 */

const SCAN_PAGE_SIZE = 100;
const SCAN_MAX_THREADS = 500;

function scanInboxForReplies_() {
  const startedAt = Date.now();
  const table = new LeadTable_();
  const threadIds = table.column('threadId');
  const rawEmails = table.column('rawEmail');

  const byThread = {};
  const byEmail = {};
  const byDomain = {};
  let watched = 0;
  for (let i = 0; i < table.size; i++) {
    if (WATCHED_STATUSES.indexOf(table.status(i)) === -1) continue;
    watched++;
    if (threadIds[i]) byThread[String(threadIds[i])] = i;
    const emails = splitEmails_(rawEmails[i]).concat([table.sendTo(i)]);
    emails.forEach(e => {
      if (!e) return;
      byEmail[e] = i;
      const d = emailDomain_(e);
      if (d && !isFreemailDomain_(d)) byDomain[d] = byDomain[d] === undefined || byDomain[d] === i ? i : -1;
    });
  }

  const result = { repliesFound: [], bounces: 0, autoReplies: 0, unsubscribes: 0, threadsScanned: 0, watchedLeads: watched };
  if (watched === 0) return result;

  const props = PropertiesService.getScriptProperties();
  const lastScan = Number(props.getProperty('LAST_REPLY_SCAN_MS') || 0);
  const ctx = {
    table: table,
    byThread: byThread,
    byEmail: byEmail,
    byDomain: byDomain,
    mine: myAddresses_(),
    since: lastScan ? lastScan - 6 * 3600000 : startedAt - 14 * 86400000,
    startedAt: startedAt,
    candidates: {}, // lead index -> newest unprocessed inbound message {date, threadId, from, subject, body()}
    result: result
  };
  if (usingHostinger_()) collectHostingerReplies_(ctx);
  collectGmailReplies_(ctx);
  const bouncedAddresses = [];
  const unsubscribedAddresses = [];

  Object.keys(ctx.candidates).forEach(key => {
    const i = Number(key);
    const c = ctx.candidates[key];
    const cls = classifyReply_({ from: c.from, subject: c.subject, body: c.body() });
    const current = table.status(i);
    // An out-of-office after a real reply adds nothing and would overwrite the real snippet.
    if (cls.intent === 'AUTO_REPLY' && ENGAGED_STATUSES.indexOf(current) !== -1) return;
    // Deal stages are yours: a new message never changes them, it only flags the lead as needing an answer.
    const inPipeline = PIPELINE_STATUSES.indexOf(current) !== -1;
    const snippet = cls.text.replace(/\s+/g, ' ').slice(0, 220);
    const updates = { responseDate: c.date, intent: cls.label, snippet: snippet };

    if (cls.intent === 'AUTO_REPLY') {
      result.autoReplies++;
    } else if (cls.intent === 'BOUNCED') {
      if (!inPipeline) {
        updates.status = STATUS.BOUNCED;
        bouncedAddresses.push(table.sendTo(i));
      }
      result.bounces++;
    } else {
      // A vague follow-up message shouldn't erase an earlier clear Yes/No.
      const keepIntent = inPipeline || (cls.intent === 'GENERAL' && (current === STATUS.REPLIED_MORE || current === STATUS.REPLIED_NO));
      updates.status = keepIntent ? current : cls.status;
      if (c.threadId) updates.threadId = c.threadId;
      updates.branchSent = ''; // the lead wrote again, so it needs the sender's attention again
      if (cls.intent === 'UNSUBSCRIBE') {
        result.unsubscribes++;
        unsubscribedAddresses.push(table.sendTo(i), c.from);
      }
    }
    table.write(i, updates);

    const lead = {
      leadId: String(table.column('id')[i]),
      company: String(table.column('company')[i] || ''),
      country: String(table.column('country')[i] || ''),
      email: c.from
    };
    logEvent_(Object.assign({}, lead, {
      step: 'Inbound: ' + cls.label,
      subject: c.subject,
      status: cls.intent,
      snippet: snippet,
      threadId: c.threadId
    }));

    if (cls.intent !== 'AUTO_REPLY' && cls.intent !== 'BOUNCED') {
      result.repliesFound.push(Object.assign({}, lead, {
        intent: cls.label,
        status: updates.status,
        snippet: snippet,
        replyTime: fmtDate_(c.date),
        threadId: c.threadId,
        threadUrl: threadUrl_(c.threadId)
      }));
    }
  });

  props.setProperty('LAST_REPLY_SCAN_MS', String(startedAt));
  SpreadsheetApp.flush();
  result.count = result.repliesFound.length;
  // New bounces can push the bounce rate over BOUNCE_PAUSE_PERCENT: pause before the next send makes it worse.
  result.autoPaused = result.bounces > 0 ? autoPauseOnBounces_(table) : null;
  // Survive re-imports: these addresses go on the do-not-contact list.
  suppressAddresses_(unsubscribedAddresses, 'Asked to unsubscribe');
  suppressAddresses_(bouncedAddresses, 'Bounced');
  return result;
}

/** Reply-scan source for Gmail: recent threads with mail not sent by us, newest message per thread. */
function collectGmailReplies_(ctx) {
  const days = Math.min(30, Math.max(1, Math.ceil((ctx.startedAt - ctx.since) / 86400000)));
  const query = 'newer_than:' + days + 'd -from:me -in:chats';
  const responseDates = ctx.table.column('responseDate');
  const threadIds = ctx.table.column('threadId');

  for (let start = 0; start < SCAN_MAX_THREADS; start += SCAN_PAGE_SIZE) {
    const threads = GmailApp.search(query, start, SCAN_PAGE_SIZE);
    if (!threads || threads.length === 0) break;
    const messagesPerThread = GmailApp.getMessagesForThreads(threads);
    ctx.result.threadsScanned += threads.length;

    threads.forEach((thread, t) => {
      const tid = thread.getId();
      const msgs = messagesPerThread[t];
      for (let k = msgs.length - 1; k >= 0; k--) {
        const m = msgs[k];
        if (m.isDraft()) continue;
        const from = extractEmailAddress_(m.getFrom());
        if (ctx.mine.indexOf(from) !== -1) continue;

        let i = ctx.byThread[tid];
        if (i === undefined) i = ctx.byEmail[from];
        if (i === undefined) i = ctx.byDomain[emailDomain_(from)];
        if ((i === undefined || i < 0) && looksLikeBounce_(from, m.getFrom(), m.getSubject())) i = leadInBounce_(m.getPlainBody(), ctx.byEmail);
        if (i === undefined || i < 0) return;

        if (!isNewerThan_(m.getDate(), responseDates[i])) return;
        if (!ctx.candidates[i] || ctx.candidates[i].date.getTime() < m.getDate().getTime()) {
          // A reply (forwarded from Workspace) to mail sent through Hostinger keeps the Hostinger conversation,
          // so branch replies still go out from that mailbox, inside that thread.
          const keep = isHostingerThread_(threadIds[i]) ? String(threadIds[i]) : tid;
          ctx.candidates[i] = { date: m.getDate(), threadId: keep, from: from, subject: m.getSubject(), body: () => m.getPlainBody() };
        }
        return; // only the newest inbound message per thread matters
      }
    });

    if (threads.length < SCAN_PAGE_SIZE || Date.now() - ctx.startedAt > RUN_BUDGET_MS / 2) break;
  }
}
