/**
 * Analytics.gs — report builder and analytics dashboard data for
 * mockups/reports/report-builder.html and mockups/dashboards/dashboard-analytics.html.
 *
 * Routes:
 *   reports.run       viewer  { dataset, from, to, groupBy, metric, statuses } → { columns, rows, total }
 *   reports.schedule  editor  { config, frequency: daily|weekly, recipients } → { id, next, nextRunAt }
 *   analytics.summary viewer  { days, plan, channel } → { kpis, weekly, methods, funnel, segments } | { empty: true }
 *   analytics.drill   viewer  { weekStart, plan, channel } → paid invoices in that week
 * Trigger: runScheduledReports (hourly) emails reports that are due (about 08:00–08:59, script time zone).
 *
 * Needs: core backend; SCHEMAS Payments, Customers, ReportSchedules (+ Deals,
 * Appointments when used). Optional: Messaging.gs for email (MailApp otherwise).
 *
 * Definitions (change them here, not in the page):
 *   revenue = Paid invoices by paidAt · "new" = installment 1, "renewal" = later installments
 *   new customer = first paid invoice ever falls in the period · channel = Customers.source
 *   funnel: Leads (Customers created) → Trial (Assessment appointments) → Paid (customers
 *   with a paid invoice) → Renewed (customers with a paid later installment)
 * Amounts are summed as numbers; mixed currencies are not converted.
 * Every aggregation reads whole tables once per call: fine for thousands of rows;
 * for much more, pre-aggregate nightly into a summary sheet.
 */
const AnalyticsModule = {
  name: 'analytics',
  tables: ['Payments', 'Customers', 'ReportSchedules'], // must exist in SCHEMAS (Schemas.gs)

  METRICS: ['sum', 'count', 'avg'],
  MAX_RECIPIENTS: 20,
  SEND_HOUR: 8,

  /**
   * Report datasets (allowlist). groups: name → function(row, customer) returning the group key.
   * Only these tables, fields and groupings can be queried from the client.
   */
  DATASETS: {
    Payments: {
      table: 'Payments', dateField: 'dueDate', amountField: 'amount', statusField: 'status', joinCustomers: true,
      groups: {
        month: null, // from dateField
        plan: (r) => r.plan,
        status: (r) => r.status,
        method: (r) => r.method,
        currency: (r) => r.currency,
        city: (r, c) => c && c.city,
        channel: (r, c) => c && c.source
      }
    },
    Deals: {
      table: 'Deals', dateField: 'expectedClose', amountField: 'value', statusField: 'stage', joinCustomers: false,
      groups: { month: null, stage: (r) => r.stage, owner: (r) => r.owner }
    },
    Members: {
      table: 'Members', dateField: 'renewalDate', amountField: 'fee', statusField: 'status', joinCustomers: false,
      groups: {
        month: null,
        plan: (r) => r.plan,
        status: (r) => r.status,
        autoRenew: (r) => String(r.autoRenew)
      }
    }
  },

  routes: {
    'reports.run': { role: 'viewer', handler: (p, ctx) => AnalyticsModule.run_(p, ctx) },
    'reports.schedule': { role: 'editor', handler: (p, ctx) => AnalyticsModule.schedule_(p, ctx) },
    'analytics.summary': { role: 'viewer', handler: (p, ctx) => AnalyticsModule.summary_(p, ctx) },
    'analytics.drill': { role: 'viewer', handler: (p, ctx) => AnalyticsModule.drill_(p, ctx) }
  },

  triggers: [{ handler: 'runScheduledReports', type: 'hours', every: 1 }],

  // ================================================================ report builder
  /** Validates a report config without running it. @return the parsed config */
  config_: function (c) {
    const errors = {};
    const ds = Object.prototype.hasOwnProperty.call(this.DATASETS, c.dataset) ? this.DATASETS[c.dataset] : null;
    if (!ds) errors.dataset = 'Unknown dataset.';
    else if (!Object.prototype.hasOwnProperty.call(ds.groups, c.groupBy)) errors.groupBy = c.dataset + ' cannot be grouped by "' + c.groupBy + '".';
    if (this.METRICS.indexOf(c.metric) === -1) errors.metric = 'Unsupported metric.';
    const from = c.from ? parseDateInput_(c.from) : null;
    const to = c.to ? parseDateInput_(c.to) : null;
    if (c.from && !from) errors.from = 'Use yyyy-MM-dd.';
    if (c.to && !to) errors.to = 'Use yyyy-MM-dd.';
    if (from && to && from > to) errors.from = 'Must be before To.';
    const statuses = Array.isArray(c.statuses) ? c.statuses.map(String).slice(0, 20) : [];
    if (Object.keys(errors).length) throw new AppError('VALIDATION', errors.from === 'Must be before To.' ? '“From” must be before “To”.' : 'Please fix the report options.', errors);
    return { dataset: c.dataset, ds: ds, groupBy: c.groupBy, metric: c.metric, from: from, to: to ? new Date(to.getTime() + 86400000 - 1) : null, statuses: statuses,
      raw: { dataset: c.dataset, groupBy: c.groupBy, metric: c.metric, from: c.from || '', to: c.to || '', statuses: statuses } };
  },

  run_: function (p, ctx) {
    const c = this.config_(p);
    const ds = c.ds;
    const customers = ds.joinCustomers ? this.customerIndex_() : null;
    const rows = Db.all(ds.table, ctx).filter(r => {
      const d = r[ds.dateField] ? new Date(r[ds.dateField]) : null;
      if ((c.from || c.to) && !d) return false;
      if (c.from && d < c.from) return false;
      if (c.to && d > c.to) return false;
      return !c.statuses.length || c.statuses.indexOf(String(r[ds.statusField])) !== -1;
    });
    const groups = {};
    rows.forEach(r => {
      const key = c.groupBy === 'month'
        ? formatDate_(new Date(r[ds.dateField]), 'yyyy-MM')
        : String(ds.groups[c.groupBy](r, customers ? this.customerFor_(customers, r) : null) || '(none)');
      (groups[key] = groups[key] || []).push(Number(r[ds.amountField]) || 0);
    });
    const total = (a) => a.reduce((s, v) => s + v, 0);
    const keys = Object.keys(groups).sort(c.groupBy === 'month' ? undefined : (a, b) => total(groups[b]) - total(groups[a]));
    const value = (a) => c.metric === 'count' ? a.length : c.metric === 'sum' ? this.round_(total(a)) : this.round_(total(a) / a.length);
    return { columns: [c.groupBy, c.metric], rows: keys.map(k => ({ key: k, value: value(groups[k]), count: groups[k].length })), total: rows.length };
  },

  schedule_: function (p, ctx) {
    const c = this.config_(p.config || {});
    const errors = {};
    if (['daily', 'weekly'].indexOf(p.frequency) === -1) errors.frequency = 'Choose daily or weekly.';
    const emails = String(p.recipients || '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
    const bad = emails.filter(e => Validate.value({ type: 'email' }, e).error);
    if (!emails.length || bad.length) errors.recipients = bad.length ? 'Invalid: ' + bad.join(', ') : 'Required.';
    else if (emails.length > this.MAX_RECIPIENTS) errors.recipients = 'At most ' + this.MAX_RECIPIENTS + ' recipients.';
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Enter valid recipient emails.', errors);
    const next = this.nextRun_(p.frequency, new Date());
    const rec = Db.create('ReportSchedules', { owner: ctx.email, config: JSON.stringify(c.raw), frequency: p.frequency, recipients: emails.join(', '), active: true, nextRunAt: next });
    return { id: rec.id, next: formatDate_(next, 'EEE dd MMM') + ', ' + this.SEND_HOUR + ':00–' + (this.SEND_HOUR + 1) + ':00', nextRunAt: next.toISOString() };
  },

  /** Next SEND_HOUR o'clock (daily) or Monday SEND_HOUR o'clock (weekly) after `from`, script time zone. */
  nextRun_: function (frequency, from) {
    for (let i = 1; i <= 8; i++) {
      const day = formatDate_(new Date(from.getTime() + i * 86400000), 'yyyy-MM-dd');
      const at = parseDateInput_(day + 'T' + String(this.SEND_HOUR).padStart(2, '0') + ':00');
      if (frequency === 'daily' || formatDate_(at, 'EEE') === 'Mon') return at;
    }
    throw new AppError('CONFIG', 'Could not compute the next run.');
  },

  /** Hourly: sends every active schedule whose nextRunAt has passed. Runs each report with its owner's rights. */
  runDue_: function () {
    const now = new Date();
    let sent = 0;
    Db.all('ReportSchedules').filter(s => s.active === true && s.nextRunAt && new Date(s.nextRunAt) <= now).forEach(s => {
      const update = { lastRunAt: now, nextRunAt: this.nextRun_(s.frequency, now), lastError: '' };
      try {
        const ctx = { email: String(s.owner).toLowerCase(), role: Auth.roleFor(String(s.owner).toLowerCase()) };
        if (!Auth.atLeast(ctx.role, 'viewer')) throw new AppError('FORBIDDEN', 'Owner no longer has access.');
        const config = safeJsonParse_(s.config, {});
        const result = this.run_(config, ctx);
        this.email_(s.recipients, config, result);
        sent++;
      } catch (err) {
        update.lastError = String(err.message).slice(0, 300);
        Log.warn('reports', 'Scheduled report failed', { id: s.id, code: err.code || 'INTERNAL', error: update.lastError });
      }
      Db.setFields('ReportSchedules', s.id, update);
    });
    return sent;
  },

  email_: function (recipients, config, result) {
    const subject = 'Report: ' + config.metric + ' of ' + config.dataset + ' by ' + config.groupBy;
    const rows = result.rows.map(r => '<tr><td>' + escapeHtml_(r.key) + '</td><td style="text-align:right">' + escapeHtml_(r.value) + '</td><td style="text-align:right">' + escapeHtml_(r.count) + '</td></tr>').join('');
    const html = '<p>' + escapeHtml_(subject) + ' (' + escapeHtml_(config.from || 'start') + ' – ' + escapeHtml_(config.to || 'today') + ', ' + escapeHtml_(result.total) + ' rows)</p>' +
      '<table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>' + escapeHtml_(config.groupBy) + '</th><th>' + escapeHtml_(config.metric) + '</th><th>rows</th></tr>' + rows + '</table>';
    const to = String(recipients).split(/,\s*/).filter(Boolean);
    if (typeof Messaging !== 'undefined') Messaging.sendEmail(to, subject, html);
    else MailApp.sendEmail({ to: to.join(','), subject: subject, htmlBody: html });
  },

  // ================================================================ analytics dashboard
  summary_: function (p, ctx) {
    const days = Math.min(Math.max(parseInt(p.days, 10) || 90, 7), 366);
    const now = new Date();
    const start = new Date(now.getTime() - days * 86400000);
    const prevStart = new Date(start.getTime() - days * 86400000);
    const customers = this.customerIndex_();
    const paid = this.paid_(p, ctx, customers);                    // all-time, filtered by plan/channel
    const cur = paid.filter(x => x.at >= start && x.at <= now);
    if (!cur.length) return { empty: true };
    const prev = paid.filter(x => x.at >= prevStart && x.at < start);

    const firstPaid = {};
    paid.forEach(x => { if (!firstPaid[x.who] || x.at < firstPaid[x.who]) firstPaid[x.who] = x.at; });
    const sum = (list) => this.round_(list.reduce((s, x) => s + x.amount, 0));
    const newCustomers = (a, b) => Object.keys(firstPaid).filter(k => firstPaid[k] >= a && firstPaid[k] < b).length;

    const weeks = Math.max(4, Math.round(days / 7));
    const weekStart0 = parseDateInput_(formatDate_(new Date(now.getTime() - weeks * 7 * 86400000 + 86400000), 'yyyy-MM-dd'));
    const weekly = [];
    for (let i = 0; i < weeks; i++) {
      const a = new Date(weekStart0.getTime() + i * 7 * 86400000), b = new Date(a.getTime() + 7 * 86400000);
      const inWeek = paid.filter(x => x.at >= a && x.at < b);
      weekly.push({ weekStart: formatDate_(a, 'yyyy-MM-dd'), newRev: sum(inWeek.filter(x => !x.renewal)), renewalRev: sum(inWeek.filter(x => x.renewal)),
        orders_: inWeek.length, newCustomers_: newCustomers(a, b) });
    }
    const spark = (f) => weekly.slice(-12).map(f);
    const avg = (list) => list.length ? this.round_(sum(list) / list.length) : 0;
    const kpis = [
      { label: 'Revenue', value: sum(cur), prev: sum(prev), money: true, spark: spark(w => w.newRev + w.renewalRev) },
      { label: 'Orders', value: cur.length, prev: prev.length, spark: spark(w => w.orders_) },
      { label: 'Average order', value: avg(cur), prev: avg(prev), money: true, spark: spark(w => w.orders_ ? (w.newRev + w.renewalRev) / w.orders_ : 0) },
      { label: 'New customers', value: newCustomers(start, now), prev: newCustomers(prevStart, start), spark: spark(w => w.newCustomers_) }
    ];

    const methods = {};
    cur.forEach(x => { const m = x.method || 'Other'; methods[m] = (methods[m] || 0) + x.amount; });

    return {
      kpis: kpis,
      weekly: weekly.map(w => ({ weekStart: w.weekStart, newRev: w.newRev, renewalRev: w.renewalRev })),
      methods: Object.keys(methods).sort((a, b) => methods[b] - methods[a]).map(m => ({ label: m, value: this.round_(methods[m]) })),
      funnel: this.funnel_(p, start, now, cur, customers),
      segments: this.segments_(paid, now)
    };
  },

  drill_: function (p, ctx) {
    const a = parseDateInput_(p.weekStart);
    if (!a) throw new AppError('VALIDATION', 'weekStart must be yyyy-MM-dd.', { weekStart: 'Invalid' });
    const b = new Date(a.getTime() + 7 * 86400000);
    return this.paid_(p, ctx, this.customerIndex_())
      .filter(x => x.at >= a && x.at < b)
      .sort((x, y) => y.at - x.at)
      .slice(0, 200)
      .map(x => ({ customer: x.name, plan: x.plan, type: x.renewal ? 'Renewal' : 'New', amount: x.amount, date: x.at.toISOString() }));
  },

  /** Paid invoices (Db access rules apply) with their customer, filtered by plan and channel. */
  paid_: function (p, ctx, customers) {
    return Db.all('Payments', ctx).filter(r => r.status === 'Paid' && r.paidAt).map(r => {
      const c = this.customerFor_(customers, r);
      return { at: new Date(r.paidAt), amount: Number(r.amount) || 0, plan: r.plan || '', method: r.method || '', renewal: Number(r.installmentNo) > 1,
        who: String(r.customerId || r.customerEmail || r.customerName || '').toLowerCase(), name: r.customerName || (c && c.name) || '', channel: (c && c.source) || '' };
    }).filter(x => (!p.plan || x.plan === p.plan) && (!p.channel || x.channel === p.channel));
  },

  funnel_: function (p, start, end, cur, customers) {
    const match = (c) => (!p.plan || (c && c.plan) === p.plan) && (!p.channel || (c && c.source) === p.channel);
    const leads = customers.list.filter(c => c.createdAt && new Date(c.createdAt) >= start && new Date(c.createdAt) <= end && match(c)).length;
    let trials = 0;
    if (Object.prototype.hasOwnProperty.call(SCHEMAS, 'Appointments')) {
      trials = Db.all('Appointments').filter(a => a.service === 'Assessment' && a.status !== 'Cancelled' && a.start &&
        new Date(a.start) >= start && new Date(a.start) <= end && (!p.plan && !p.channel || match(customers.byEmail[String(a.customerEmail || '').toLowerCase()]))).length;
    }
    const distinct = (list) => Object.keys(list.reduce((o, x) => { o[x.who] = true; return o; }, {})).length;
    return [
      { label: 'Leads', value: leads },
      { label: 'Trial session', value: trials },
      { label: 'Paid', value: distinct(cur) },
      { label: 'Renewed', value: distinct(cur.filter(x => x.renewal)) }
    ];
  },

  /** Top 3 plans by revenue: one point per customer — tenure in months vs lifetime value. */
  segments_: function (paid, now) {
    const byPlan = {};
    paid.forEach(x => { const k = x.plan || 'Other'; (byPlan[k] = byPlan[k] || []).push(x); });
    const revenue = (list) => list.reduce((s, x) => s + x.amount, 0);
    return Object.keys(byPlan).sort((a, b) => revenue(byPlan[b]) - revenue(byPlan[a])).slice(0, 3).map(plan => {
      const people = {};
      byPlan[plan].forEach(x => {
        const c = people[x.who] = people[x.who] || { first: x.at, total: 0, name: x.name };
        if (x.at < c.first) c.first = x.at;
        c.total += x.amount;
      });
      return { name: plan, points: Object.keys(people).slice(0, 60).map(k => ({
        x: Math.max(1, Math.round((now - people[k].first) / (30.44 * 86400000))), y: this.round_(people[k].total), label: people[k].name })) };
    });
  },

  // ---------------------------------------------------------------- helpers
  customerIndex_: function () {
    const list = Object.prototype.hasOwnProperty.call(SCHEMAS, 'Customers') ? Db.all('Customers') : [];
    const byId = {}, byEmail = {};
    list.forEach(c => { byId[String(c.id)] = c; if (c.email) byEmail[String(c.email).toLowerCase()] = c; });
    return { list: list, byId: byId, byEmail: byEmail };
  },

  customerFor_: function (idx, r) {
    return (r.customerId && idx.byId[String(r.customerId)]) || (r.customerEmail && idx.byEmail[String(r.customerEmail).toLowerCase()]) || null;
  },

  round_: function (n) { return Math.round(n * 100) / 100; }
};

/** Hourly trigger (AnalyticsModule.triggers): emails scheduled reports that are due. */
function runScheduledReports() {
  const started = Date.now();
  try {
    const n = AnalyticsModule.runDue_();
    if (n) Log.info('reports', n + ' scheduled reports sent');
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}
