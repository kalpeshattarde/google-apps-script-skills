/**
 * GmailSync.gs — Two-way Gmail thread synchronization and Helpdesk ingestion.
 *
 * Capabilities:
 *  - ingestThread(thread, opts): converts incoming customer emails into Helpdesk tickets.
 *  - replyThread(threadId, replyText, opts): sends a reply within the customer's Gmail thread
 *    and logs the reply comment in the Helpdesk module.
 *  - processInbox(labelName, opts): scans unread threads matching a label for automated ticket creation.
 */

const GmailSync = {
  /**
   * Ingests a Gmail thread into a Helpdesk ticket.
   *
   * @param {GoogleAppsScript.Gmail.GmailThread|string} threadOrId thread instance or ID
   * @param {{labelAfter?: string, priority?: string}} opts
   * @return {Object} created Ticket record
   */
  ingestThread: function (threadOrId, opts) {
    if (typeof GmailApp === 'undefined') {
      throw new AppError('CONFIG', 'GmailApp service is not available.');
    }

    const o = opts || {};
    const thread = typeof threadOrId === 'string' ? GmailApp.getThreadById(threadOrId) : threadOrId;
    if (!thread) throw new AppError('NOT_FOUND', 'Gmail thread not found.');

    const messages = thread.getMessages();
    if (!messages || messages.length === 0) throw new AppError('NOT_FOUND', 'No messages found in thread.');

    const firstMsg = messages[0];
    const customerEmail = firstMsg.getFrom();
    const subject = thread.getFirstMessageSubject() || 'Support Request';
    const body = firstMsg.getPlainBody() || '';
    const threadId = thread.getId();

    const priority = o.priority || 'Medium';
    const slaHours = priority === 'Urgent' ? 4 : priority === 'High' ? 12 : 24;
    const slaDue = new Date(Date.now() + slaHours * 3600000);
    const ticketNumber = 'TCK-' + Math.floor(100000 + Math.random() * 900000);

    return Db.withLock_(() => {
      // Create ticket
      const ticket = Db.create('Tickets', {
        ticketNumber: ticketNumber,
        subject: String(subject).slice(0, 200),
        customerEmail: customerEmail,
        customerName: customerEmail.split('@')[0],
        priority: priority,
        status: 'Open',
        slaHours: slaHours,
        slaDueAt: slaDue.toISOString(),
        slaBreached: false
      });

      // Add first comment with Gmail threadId tracking
      Db.create('TicketComments', {
        ticketId: ticket.id,
        authorEmail: customerEmail,
        authorName: customerEmail,
        isInternal: false,
        body: String(body).slice(0, 5000)
      });

      // Internal note tagging the Gmail thread ID
      Db.create('TicketComments', {
        ticketId: ticket.id,
        authorEmail: 'system@example.com',
        authorName: 'GmailSync',
        isInternal: true,
        body: 'Synced from Gmail thread ID: ' + threadId
      });

      // Optionally mark read or label in Gmail
      if (o.labelAfter) {
        const label = GmailApp.getUserLabelByName(o.labelAfter) || GmailApp.createLabel(o.labelAfter);
        thread.addLabel(label);
      }
      thread.markRead();

      return ticket;
    });
  },

  /**
   * Sends an email reply within an existing Gmail thread and records the ticket comment.
   *
   * @param {string} threadId Gmail thread ID
   * @param {string} ticketId Helpdesk ticket ID
   * @param {string} replyText message content
   * @param {{isInternal?: boolean, senderEmail?: string}} opts
   * @return {Object} created TicketComment record
   */
  replyThread: function (threadId, ticketId, replyText, opts) {
    if (typeof GmailApp === 'undefined') {
      throw new AppError('CONFIG', 'GmailApp service is not available.');
    }

    const o = opts || {};
    const text = String(replyText || '').trim();
    if (!threadId || !ticketId || !text) {
      throw new AppError('VALIDATION', 'threadId, ticketId, and replyText are required.');
    }

    const thread = GmailApp.getThreadById(threadId);
    if (!thread) throw new AppError('NOT_FOUND', 'Gmail thread not found.');

    const authorEmail = o.senderEmail || (typeof Session !== 'undefined' ? Session.getActiveUser().getEmail() : 'support@example.com');

    // If external reply, send email through Gmail
    if (!o.isInternal) {
      thread.reply(text);
    }

    return Db.withLock_(() => {
      const comment = Db.create('TicketComments', {
        ticketId: ticketId,
        authorEmail: authorEmail,
        authorName: authorEmail,
        isInternal: !!o.isInternal,
        body: String(text).slice(0, 5000)
      });

      // Update ticket status to Pending if support agent replied externally
      if (!o.isInternal) {
        Db.setFields('Tickets', ticketId, {
          status: 'Pending',
          updatedAt: (new Date()).toISOString()
        });
      }

      return comment;
    });
  }
};
