/**
 * Payments.gs — installment tracking actions for
 * mockups/business/payment-tracker.html, navigation/sheets-sidebar.html and
 * portals/customer-portal.html.
 *
 * Routes:
 *   payments.summary  viewer    collected this month, due in 7 days, overdue
 *   payments.record   editor    mark an invoice paid by hand (audited: recordedBy)
 *   payments.remind   editor    WhatsApp (opted-in customers) or email; once per invoice per day
 *   payments.link     customer  Razorpay payment link for the caller's own unpaid invoice
 * Trigger: markOverduePayments (daily) — Due → Overdue once the due date has passed.
 *
 * Needs: core backend; SCHEMAS Payments and Customers (Schemas.gs).
 * Optional: Messaging.gs (+ WhatsApp.gs) for payments.remind,
 *           Razorpay.gs for payments.link. Without them those routes return CONFIG.
 * Script Properties: none of its own (WhatsApp/Razorpay/Messaging read theirs).
 *
 * Money rules: an invoice becomes Paid only by (a) a staff member recording it
 * here, which stores who did it, or (b) the Razorpay webhook after the payment
 * is re-fetched from the Razorpay API (Razorpay.gs settlePayment_). Partial
 * payments are refused: create a separate installment row instead.
 */
const PaymentsModule = {
  name: 'payments',
  tables: ['Payments', 'Customers'], // must exist in SCHEMAS (Schemas.gs)

  METHODS: ['UPI', 'Card', 'Netbanking', 'Cash', 'Bank transfer', 'Cheque'],
  UNPAID: ['Due', 'Overdue', 'Failed'],

  /** WhatsApp template (must be approved in Meta with these {{1}}..{{3}} variables) and the email fallback. */
  REMINDER: {
    template: 'payment_due',
    lang: 'en',
    emailSubject: 'Payment reminder: {{invoiceNo}}',
    emailHtml: '<p>Hello {{name}},</p><p>A payment of <b>{{amount}}</b> for {{plan}} was due on <b>{{dueDate}}</b> (invoice {{invoiceNo}}).</p><p>If you have already paid, please ignore this message.</p>'
  },

  /** Payment links are reused for this long, so repeated clicks don't create new links. */
  LINK_CACHE_SECONDS: 25 * 60,

  routes: {
    'payments.summary': { role: 'viewer', handler: (p, ctx) => PaymentsModule.summary_(ctx) },
    'payments.record': { role: 'editor', handler: (p, ctx) => PaymentsModule.record_(p, ctx) },
    'payments.remind': { role: 'editor', handler: (p, ctx) => PaymentsModule.remind_(p.id, ctx) },
    'payments.link': { role: 'customer', handler: (p, ctx) => PaymentsModule.link_(p.paymentId, ctx) }
  },

  triggers: [{ handler: 'markOverduePayments', type: 'daily', atHour: 6 }],

  /** Background job behind "Remind all overdue" (api('jobs.start', { type: 'sendOverdueReminders' })). Needs Jobs.gs. */
  jobs: {
    sendOverdueReminders: {
      label: 'Overdue reminders',
      clientCanStart: true,
      maxAttempts: 2,
      init: () => ({ cursor: '0', total: PaymentsModule.reminderCandidates_([]).length }),
      step: (job) => PaymentsModule.reminderStep_(job)
    }
  },

  /** Amounts for the three summary tiles. "Overdue" includes Due rows whose date has passed today. */
  summary_: function (ctx) {
    const today = this.today_();
    const in7 = new Date(today.getTime() + 8 * 86400000 - 1); // end of the 7th day from today
    const monthStart = parseDateInput_(formatDate_(today, 'yyyy-MM') + '-01');
    const rows = Db.all('Payments', ctx);
    const sum = (list) => Math.round(list.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
    const overdue = rows.filter(r => this.isOverdue_(r, today));
    const dueSoon = rows.filter(r => r.status === 'Due' && !this.isOverdue_(r, today) && r.dueDate && new Date(r.dueDate) <= in7);
    const collected = rows.filter(r => r.status === 'Paid' && r.paidAt && new Date(r.paidAt) >= monthStart);
    return {
      collected: sum(collected),
      dueSoon: sum(dueSoon), dueSoonCount: dueSoon.length,
      overdue: sum(overdue), overdueCount: overdue.length
    };
  },

  /** Staff records a payment received outside the gateway (cash, bank transfer …). */
  record_: function (p, ctx) {
    const errors = {};
    if (this.METHODS.indexOf(p.method) === -1) errors.method = 'Choose a payment method.';
    const paidAt = parseDateInput_(p.paidAt);
    if (!paidAt) errors.paidAt = 'Enter the date and time it was paid.';
    else if (paidAt.getTime() > Date.now() + 5 * 60000) errors.paidAt = 'Cannot be in the future.';
    const reference = Validate.value({ type: 'string', max: 80 }, p.reference || '');
    if (reference.error) errors.reference = reference.error;
    const amount = Number(String(p.amount === undefined ? '' : p.amount).replace(/,/g, ''));

    return Db.withLock_(() => {
      const inv = Db.get('Payments', p.id); // trusted read inside the lock
      if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found.');
      if (inv.status === 'Paid') throw new AppError('CONFLICT', 'This invoice is already paid.');
      if (this.UNPAID.indexOf(inv.status) === -1) throw new AppError('CONFLICT', 'A ' + String(inv.status).toLowerCase() + ' invoice cannot be marked paid.');
      if (!isFinite(amount) || Math.abs(amount - Number(inv.amount)) > 0.001) {
        errors.amount = 'Amount must equal the invoice amount (' + inv.amount + '). Partial payments need a separate row.';
      }
      if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
      const saved = Db.setFields('Payments', inv.id, { status: 'Paid', method: p.method, reference: reference.value, paidAt: paidAt, recordedBy: ctx.email });
      Log.info('payments', 'Payment recorded by hand', { id: inv.id, invoiceNo: inv.invoiceNo, method: p.method });
      return saved;
    });
  },

  /**
   * Sends one reminder. The "reminded today" marker is claimed under the lock
   * BEFORE sending (so two clicks cannot send twice) and rolled back if no
   * channel accepted the message (so the user can retry).
   */
  remind_: function (id, ctx) {
    if (typeof Messaging === 'undefined') throw new AppError('CONFIG', 'Messaging.gs is not part of this project.');
    const today = this.today_();
    const claim = Db.withLock_(() => {
      const inv = Db.get('Payments', id);
      if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found.');
      if (this.UNPAID.indexOf(inv.status) === -1) throw new AppError('CONFLICT', 'Nothing to remind: this invoice is ' + String(inv.status).toLowerCase() + '.');
      if (inv.lastRemindedAt && new Date(inv.lastRemindedAt) >= today) throw new AppError('CONFLICT', 'A reminder was already sent today for ' + (inv.invoiceNo || 'this invoice') + '.');
      Db.setFields('Payments', inv.id, { lastRemindedAt: new Date() });
      return inv;
    });

    const customer = this.customerFor_(claim);
    const contact = {
      phone: customer && customer.whatsappOptIn === true ? customer.phone : '',
      email: customer && customer.emailOptIn === false ? '' : ((customer && customer.email) || claim.customerEmail || '')
    };
    const data = {
      name: claim.customerName, invoiceNo: claim.invoiceNo || '', plan: claim.plan || '',
      amount: this.money_(claim.amount, claim.currency), dueDate: claim.dueDate ? formatDate_(new Date(claim.dueDate), 'd MMM yyyy') : ''
    };
    try {
      if (!contact.phone && !contact.email) throw new AppError('VALIDATION', 'This customer has no reachable channel (no WhatsApp opt-in and no email).');
      const res = Messaging.notify(contact, {
        template: this.REMINDER.template, lang: this.REMINDER.lang, params: [data.name, data.amount, data.dueDate],
        emailSubject: Messaging.render(this.REMINDER.emailSubject, data), emailHtml: Messaging.render(this.REMINDER.emailHtml, data)
      });
      return { channel: res.channel, status: res.status, failover: !!res.failover };
    } catch (err) {
      Db.setFields('Payments', claim.id, { lastRemindedAt: claim.lastRemindedAt ? new Date(claim.lastRemindedAt) : '' });
      throw err;
    }
  },

  /** A Razorpay payment link for the caller's own unpaid invoice (staff may create one for any invoice). */
  link_: function (paymentId, ctx) {
    if (typeof Razorpay === 'undefined') throw new AppError('CONFIG', 'Razorpay.gs is not part of this project.');
    const inv = Db.get('Payments', paymentId, ctx); // row-level access: customers only see their own rows
    if (!inv || this.UNPAID.indexOf(inv.status) === -1) throw new AppError('CONFLICT', 'This invoice is not payable.');

    const cache = CacheService.getScriptCache();
    const key = 'paylink:' + inv.id;
    const cached = cache.get(key);
    if (cached) { const parsed = safeJsonParse_(cached, null); if (parsed) return parsed; } // corrupt cache: fall through and recreate the link

    const customer = this.customerFor_(inv);
    // reference_id = our Payments row id: the payment_link.paid webhook uses it to find the row (Razorpay.gs).
    const link = Razorpay.createPaymentLink({
      amount: inv.amount, currency: inv.currency || getBranding_().currency, referenceId: inv.id,
      description: [inv.plan, inv.installmentNo ? 'installment ' + inv.installmentNo : '', inv.invoiceNo].filter(Boolean).join(' · '),
      customerName: inv.customerName, customerEmail: inv.customerEmail || (customer && customer.email) || '',
      customerPhone: customer && customer.phone ? customer.phone : ''
    });
    // Razorpay's default expiry applies (no expire_by is sent), so no countdown is promised.
    const out = { url: String(link.short_url || ''), amount: inv.amount, currency: inv.currency || getBranding_().currency, expiresInMinutes: null };
    if (!/^https:\/\//.test(out.url)) throw new AppError('UPSTREAM', 'Razorpay did not return a payment link.');
    cache.put(key, JSON.stringify(out), this.LINK_CACHE_SECONDS);
    return out;
  },

  /**
   * Unpaid invoices past their due date that were not reminded today.
   * Sending a reminder sets lastRemindedAt, so a re-run (after a crash or a
   * retry) naturally skips what was already sent. `skip` = ids that failed
   * in this job, so they are not retried forever.
   */
  reminderCandidates_: function (skip) {
    const today = this.today_();
    return Db.all('Payments').filter(r => this.isOverdue_(r, today) &&
      !(r.lastRemindedAt && new Date(r.lastRemindedAt) >= today) && skip.indexOf(r.id) === -1).map(r => r.id);
  },

  /** One bounded chunk of the sendOverdueReminders job (Jobs.gs contract). */
  reminderStep_: function (job) {
    const state = job.state || { whatsapp: 0, email: 0, failed: [] };
    const batch = this.reminderCandidates_(state.failed).slice(0, 10);
    if (!batch.length) {
      const sent = state.whatsapp + state.email;
      return { done: true, state: state, message: sent + ' reminders sent (' + state.whatsapp + ' WhatsApp, ' + state.email + ' email)' + (state.failed.length ? ', ' + state.failed.length + ' failed — see _Logs' : '') };
    }
    batch.forEach(id => {
      try {
        const res = this.remind_(id, null);
        if (res.channel === 'WHATSAPP') state.whatsapp++; else state.email++;
      } catch (err) {
        state.failed.push(id);
        Log.warn('payments', 'Reminder failed', { id: id, code: err.code || 'INTERNAL', error: String(err.message).slice(0, 200) });
      }
    });
    return { processed: batch.length, state: state, done: false, message: (state.whatsapp + state.email) + ' reminders sent so far' };
  },

  /** Daily: Due → Overdue for rows whose due date is before today. */
  markOverdue_: function () {
    const today = this.today_();
    return Db.updateWhere('Payments', r => {
      if (r.status !== 'Due' || !r.dueDate || !(new Date(r.dueDate) < today)) return false;
      r.status = 'Overdue';
    });
  },

  // ---------------------------------------------------------------- helpers
  isOverdue_: function (r, today) {
    return r.status === 'Overdue' || (r.status === 'Due' && !!r.dueDate && new Date(r.dueDate) < today);
  },

  /** Customer row for an invoice: by customerId, else by email. Trusted read. */
  customerFor_: function (inv) {
    if (!Object.prototype.hasOwnProperty.call(SCHEMAS, 'Customers')) return null;
    const rows = Db.all('Customers');
    const email = String(inv.customerEmail || '').toLowerCase();
    return rows.filter(c => inv.customerId && String(c.id) === String(inv.customerId))[0] ||
      rows.filter(c => email && String(c.email || '').toLowerCase() === email)[0] || null;
  },

  /** Midnight today in the script time zone. */
  today_: function () {
    return parseDateInput_(formatDate_(new Date(), 'yyyy-MM-dd'));
  },

  money_: function (amount, currency) {
    const code = currency || getBranding_().currency;
    const symbol = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[code];
    return (symbol === undefined ? code + ' ' : symbol) + Number(amount || 0).toFixed(2).replace(/\.00$/, '');
  }
};

/** Daily trigger (PaymentsModule.triggers): marks unpaid invoices past their due date as Overdue. */
function markOverduePayments() {
  const started = Date.now();
  try {
    const changed = PaymentsModule.markOverdue_();
    if (changed) Log.info('payments', changed + ' invoices marked Overdue');
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}
