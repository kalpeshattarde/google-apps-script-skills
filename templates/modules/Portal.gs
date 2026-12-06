/**
 * Portal.gs — self-service customer portal for mockups/portals/customer-portal.html.
 *
 * Routes (role 'customer'; every query is scoped to the signed-in email, so
 * staff calling them see only their own records too):
 *   portal.overview     { profile, nextSession, dues, progress }
 *   portal.sessions     the caller's appointments, newest first
 *   portal.payments     the caller's invoices, newest due date first
 *   portal.saveProfile  { phone, city, whatsapp, email } — contact details and consent only
 *   appointments.cancel { id } — customers: own sessions, at least CANCEL_HOURS before the start;
 *                                staff (editor+): any session, any time
 *
 * Needs: core backend; SCHEMAS Customers, Appointments, Payments (Schemas.gs).
 * Uses CalendarApp when an appointment has a calendarEventId (created by
 * appointments.book in AppRoutes.gs) — scope https://www.googleapis.com/auth/calendar.
 * Payment links: payments.link in modules/Payments.gs.
 *
 * Identity: deploy the portal as "Execute as: User accessing" (or same-domain
 * "Execute as me"); with a blank email every route is refused (role none).
 */
const PortalModule = {
  name: 'portal',
  tables: ['Customers', 'Appointments', 'Payments'], // must exist in SCHEMAS (Schemas.gs)

  CANCEL_HOURS: 24,
  UNPAID: ['Due', 'Overdue', 'Failed'],
  UPCOMING: ['Booked', 'Confirmed'],

  routes: {
    'portal.overview': { role: 'customer', handler: (p, ctx) => PortalModule.overview_(ctx) },
    'portal.sessions': { role: 'customer', handler: (p, ctx) => PortalModule.sessions_(ctx) },
    'portal.payments': { role: 'customer', handler: (p, ctx) => PortalModule.payments_(ctx) },
    'portal.saveProfile': { role: 'customer', handler: (p, ctx) => PortalModule.saveProfile_(p, ctx) },
    'appointments.cancel': { role: 'customer', handler: (p, ctx) => PortalModule.cancel_(p.id, ctx) }
  },

  overview_: function (ctx) {
    const now = new Date();
    const sessions = this.sessions_(ctx);
    const upcoming = sessions.filter(a => this.UPCOMING.indexOf(a.status) !== -1 && new Date(a.start) > now)
      .sort((a, b) => new Date(a.start) - new Date(b.start));
    const done = sessions.filter(a => a.status === 'Completed').length;
    return {
      profile: this.profile_(ctx.email),
      nextSession: upcoming[0] || null,
      dues: this.payments_(ctx).filter(p => this.UNPAID.indexOf(p.status) !== -1),
      progress: { done: done, total: done + upcoming.length }
    };
  },

  sessions_: function (ctx) {
    return Db.all('Appointments')
      .filter(a => this.mine_(a.customerEmail, ctx))
      .sort((a, b) => new Date(b.start) - new Date(a.start))
      .map(a => ({ id: a.id, service: a.service, coach: a.coach || '', start: a.start, end: a.end, status: a.status }));
  },

  payments_: function (ctx) {
    return Db.all('Payments')
      .filter(p => this.mine_(p.customerEmail, ctx))
      .sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate))
      .map(p => ({ id: p.id, invoiceNo: p.invoiceNo, plan: p.plan, installmentNo: p.installmentNo, amount: p.amount, currency: p.currency, dueDate: p.dueDate, status: p.status, paidAt: p.paidAt || null }));
  },

  /** Only contact details and consent; name, plan and status stay staff-managed. */
  saveProfile_: function (p, ctx) {
    const customer = this.customer_(ctx.email);
    if (!customer) throw new AppError('NOT_FOUND', 'We could not find your customer record. Please contact us.');
    const errors = {};
    const phone = normalizePhone_(p.phone);
    if (!phone) errors.phone = 'Enter a valid phone number.';
    const city = Validate.value({ type: 'string', max: 80 }, p.city);
    if (city.error) errors.city = city.error;
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
    Db.setFields('Customers', customer.id, {
      phone: phone, city: city.value,
      whatsappOptIn: Validate.value({ type: 'boolean' }, p.whatsapp).value,
      emailOptIn: Validate.value({ type: 'boolean' }, p.email).value
    });
    return this.profile_(ctx.email);
  },

  cancel_: function (id, ctx) {
    const appt = Db.get('Appointments', id, ctx); // row-level: customers only see their own
    if (!appt) throw new AppError('NOT_FOUND', 'Session not found.');
    if (appt.status === 'Cancelled') throw new AppError('CONFLICT', 'This session is already cancelled.');
    if (this.UPCOMING.indexOf(appt.status) === -1) throw new AppError('CONFLICT', 'Only booked or confirmed sessions can be cancelled.');
    const staff = Auth.atLeast(ctx.role, 'editor');
    if (!staff && new Date(appt.start).getTime() - Date.now() < this.CANCEL_HOURS * 3600000) {
      throw new AppError('VALIDATION', 'Sessions can be cancelled up to ' + this.CANCEL_HOURS + ' hours before the start time. Please call us instead.');
    }
    const updated = Db.withLock_(() => {
      const fresh = Db.get('Appointments', id);
      if (!fresh || fresh.status === 'Cancelled') throw new AppError('CONFLICT', 'This session is already cancelled.');
      return Db.setFields('Appointments', id, { status: 'Cancelled' });
    });
    const eventId = this.eventId_(id);
    if (eventId) {
      try {
        const cal = typeof BOOKING !== 'undefined' && BOOKING.CALENDAR_ID ? CalendarApp.getCalendarById(BOOKING.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
        const ev = cal.getEventById(eventId);
        if (ev) ev.deleteEvent();
      } catch (err) {
        Log.warn('portal', 'Calendar event not removed', { appointmentId: id, error: String(err.message).slice(0, 200) });
      }
    }
    Log.info('portal', 'Session cancelled', { appointmentId: id, byStaff: staff });
    return { id: updated.id, service: updated.service, coach: updated.coach || '', start: updated.start, end: updated.end, status: updated.status };
  },

  // ---------------------------------------------------------------- helpers
  profile_: function (email) {
    const c = this.customer_(email);
    if (!c) return { name: email, email: email, phone: '', city: '', plan: '', reminders: { whatsapp: false, email: true }, registered: false };
    return { name: c.name, email: c.email, phone: c.phone || '', city: c.city || '', plan: c.plan || '',
      reminders: { whatsapp: c.whatsappOptIn === true, email: c.emailOptIn !== false }, registered: true };
  },

  customer_: function (email) {
    const e = String(email || '').toLowerCase();
    return e ? Db.all('Customers').filter(c => String(c.email || '').toLowerCase() === e)[0] || null : null;
  },

  /** calendarEventId is a hidden field (never sent to clients), so read it from the raw rows. */
  eventId_: function (appointmentId) {
    const t = Db.table_('Appointments');
    const row = Db.rows_('Appointments').records.filter(r => String(r[t.key]) === String(appointmentId))[0];
    return row && row.calendarEventId ? String(row.calendarEventId) : '';
  },

  mine_: function (email, ctx) {
    return !!ctx.email && String(email || '').toLowerCase() === ctx.email;
  }
};
