/**
 * Helpdesk.gs — Support ticket management, SLA tracking, and resolution workflows.
 *
 * Routes:
 *   helpdesk.createTicket  viewer  { subject, customerEmail, customerName?, priority?, body } → ticket
 *   helpdesk.reply         viewer  { ticketId, body, isInternal? } → comment
 *   helpdesk.assign        editor  { ticketId, assignedTo } → ticket
 *   helpdesk.close         editor  { ticketId, resolutionNotes? } → ticket
 *   helpdesk.slaAudit      admin   {} → { audited: number, breached: number }
 *
 * Tables: Tickets, TicketComments (Schemas.gs).
 */
const HelpdeskModule = {
  name: 'helpdesk',
  tables: ['Tickets', 'TicketComments'],

  PRIORITY_SLA: {
    'Urgent': 4,
    'High': 12,
    'Medium': 24,
    'Low': 48
  },

  routes: {
    'helpdesk.createTicket': { role: 'viewer', handler: (p, ctx) => HelpdeskModule.createTicket_(p, ctx) },
    'helpdesk.reply': { role: 'viewer', handler: (p, ctx) => HelpdeskModule.reply_(p, ctx) },
    'helpdesk.assign': { role: 'editor', handler: (p, ctx) => HelpdeskModule.assign_(p, ctx) },
    'helpdesk.close': { role: 'editor', handler: (p, ctx) => HelpdeskModule.close_(p, ctx) },
    'helpdesk.slaAudit': { role: 'admin', handler: (p, ctx) => HelpdeskModule.slaAudit_(p, ctx) }
  },

  createTicket_: function (p, ctx) {
    const subject = Validate.value({ type: 'string', required: true, max: 200 }, p.subject);
    const email = Validate.value({ type: 'email', required: true }, p.customerEmail || (ctx && ctx.email));
    if (subject.error || email.error) {
      throw new AppError('VALIDATION', 'Subject and valid email are required.', {
        subject: subject.error,
        customerEmail: email.error
      });
    }

    const priority = ['Low', 'Medium', 'High', 'Urgent'].includes(p.priority) ? p.priority : 'Medium';
    const slaHours = this.PRIORITY_SLA[priority] || 24;
    const now = new Date();
    const slaDue = new Date(now.getTime() + slaHours * 3600000);
    const ticketNumber = 'TCK-' + Math.floor(100000 + Math.random() * 900000);

    return Db.withLock_(() => {
      // Trusted write: the route already checked the caller's role (viewer may open tickets and reply); the table itself is editor-only.
      const ticket = Db.create('Tickets', {
        ticketNumber: ticketNumber,
        subject: subject.value,
        customerEmail: email.value,
        customerName: p.customerName ? String(p.customerName).slice(0, 100) : '',
        priority: priority,
        status: 'Open',
        slaHours: slaHours,
        slaDueAt: slaDue.toISOString(),
        slaBreached: false
      });

      if (p.body) {
        Db.create('TicketComments', {
          ticketId: ticket.id,
          authorEmail: email.value,
          authorName: p.customerName || email.value,
          isInternal: false,
          body: String(p.body).slice(0, 5000)
        });
      }

      return ticket;
    });
  },

  reply_: function (p, ctx) {
    if (!p.ticketId || !p.body) {
      throw new AppError('VALIDATION', 'ticketId and reply body are required.');
    }

    return Db.withLock_(() => {
      const ticket = Db.get('Tickets', p.ticketId, ctx);
      if (!ticket) throw new AppError('NOT_FOUND', 'Ticket not found.');

      const authorEmail = (ctx && ctx.email) || 'support@local';
      // Trusted write: the route already checked the caller's role (viewer may open tickets and reply); the table itself is editor-only.
      const comment = Db.create('TicketComments', {
        ticketId: ticket.id,
        authorEmail: authorEmail,
        authorName: (ctx && ctx.name) || authorEmail,
        isInternal: !!p.isInternal,
        body: String(p.body).slice(0, 5000)
      });

      // If support agent replies externally, update status to Pending
      const newStatus = (!p.isInternal && authorEmail !== ticket.customerEmail) ? 'Pending' : 'Open';
      Db.setFields('Tickets', ticket.id, {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });

      return comment;
    });
  },

  assign_: function (p, ctx) {
    const assignee = Validate.value({ type: 'email', required: true }, p.assignedTo);
    if (!p.ticketId || assignee.error) {
      throw new AppError('VALIDATION', 'ticketId and assignedTo email are required.', assignee.error ? { assignedTo: assignee.error } : null);
    }

    return Db.withLock_(() => {
      const ticket = Db.get('Tickets', p.ticketId, ctx);
      if (!ticket) throw new AppError('NOT_FOUND', 'Ticket not found.');

      return Db.setFields('Tickets', ticket.id, {
        assignedTo: String(p.assignedTo).trim().toLowerCase()
      });
    });
  },

  close_: function (p, ctx) {
    if (!p.ticketId) throw new AppError('VALIDATION', 'ticketId is required.');

    return Db.withLock_(() => {
      const ticket = Db.get('Tickets', p.ticketId, ctx);
      if (!ticket) throw new AppError('NOT_FOUND', 'Ticket not found.');

      const now = new Date();
      if (p.resolutionNotes) {
        Db.create('TicketComments', {
          ticketId: ticket.id,
          authorEmail: (ctx && ctx.email) || 'support@local',
          authorName: 'System Resolution',
          isInternal: true,
          body: 'Closed with resolution: ' + String(p.resolutionNotes).slice(0, 4000)
        }, ctx);
      }

      return Db.setFields('Tickets', ticket.id, {
        status: 'Closed',
        resolvedAt: now.toISOString()
      });
    });
  },

  slaAudit_: function (p, ctx) {
    return Db.withLock_(() => {
      const allTickets = Db.query('Tickets', { pageSize: 500 }, ctx);
      const now = new Date().toISOString();
      let audited = 0;
      let breached = 0;

      (allTickets.rows || []).forEach(ticket => {
        if (ticket.status !== 'Closed' && ticket.status !== 'Resolved') {
          audited++;
          if (!ticket.slaBreached && ticket.slaDueAt && ticket.slaDueAt < now) {
            Db.setFields('Tickets', ticket.id, { slaBreached: true });
            breached++;
          }
        }
      });

      return { audited: audited, breached: breached };
    });
  }
};
