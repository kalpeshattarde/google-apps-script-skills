/**
 * Campaigns.gs — WhatsApp template campaigns with email fallback for
 * mockups/automation/campaign-manager.html. All routes: editor.
 *
 * Routes:
 *   campaigns.templates      configured templates (TEMPLATES below)
 *   campaigns.cities         distinct Customers.city
 *   campaigns.audienceCount  { filters } → { count, excludedOptOut, sample }
 *   campaigns.quota          { emailsLeft, whatsappTierPerDay, sentToday }
 *   campaigns.launch         { filters, template, variables, email, when, at, rate } → { campaignId, jobId, total, scheduledFor }
 *   campaigns.stats          { campaignId } → { status, total, queued, accepted, delivered, read, failed, emailFallbacks }
 * Job: sendCampaign (Jobs.gs) — sends in small paced batches; one CampaignSends row per
 * recipient, so a crash or retry never messages the same person twice for one campaign.
 *
 * Needs: core backend, Jobs.gs, WhatsApp.gs; SCHEMAS Customers, Payments,
 * Campaigns, CampaignSends. Optional: Messaging.gs (email fallback).
 * Script Properties (optional): WHATSAPP_DAILY_LIMIT — your Meta messaging
 * tier (business-initiated conversations per 24 h). Meta does not expose it
 * through the send API, so the default (1000) is only a guess: set it.
 *
 * Rules built in:
 *  - Audience = Customers matching the filters, with whatsappOptIn and a valid phone.
 *    Consent is re-checked when each batch is sent (it may have been withdrawn).
 *  - Template names and languages must match templates approved in Meta exactly.
 *  - Delivered/read counts come only from WhatsApp status webhooks recorded in the
 *    _WhatsApp sheet (WhatsApp.gs). Without them those numbers are null, not guessed.
 *  - "renewalDate" = the customer's next unpaid invoice due date (Payments).
 */
const CampaignsModule = {
  name: 'campaigns',
  tables: ['Customers', 'Payments', 'Campaigns', 'CampaignSends'], // must exist in SCHEMAS (Schemas.gs)

  /** Approved WhatsApp templates this app may use. Keep in sync with Meta (WhatsApp Manager → Message templates). */
  TEMPLATES: [
    { name: 'renewal_reminder', language: 'en', header: null, body: 'Hi {{1}}, your {{2}} renews on {{3}}. Tap below to renew and keep your sessions going.', button: 'Renew now', vars: 3 },
    { name: 'payment_due', language: 'en', header: null, body: 'Hello {{1}}, a payment of {{2}} is due on {{3}}. Reply HELP if you need anything.', button: null, vars: 3 }
  ],

  /** Customer values a template variable may use. */
  FIELDS: ['name', 'plan', 'renewalDate', 'city'],
  BATCH: 10,
  DEFAULT_DAILY_LIMIT: 1000,

  routes: {
    'campaigns.templates': { role: 'editor', handler: () => CampaignsModule.TEMPLATES.map(t => Object.assign({}, t)) },
    'campaigns.cities': { role: 'editor', handler: () => CampaignsModule.cities_() },
    'campaigns.audienceCount': { role: 'editor', handler: (p) => CampaignsModule.audienceCount_(p.filters || {}) },
    'campaigns.quota': { role: 'editor', handler: () => CampaignsModule.quota_() },
    'campaigns.launch': { role: 'editor', handler: (p, ctx) => CampaignsModule.launch_(p, ctx) },
    'campaigns.stats': { role: 'editor', handler: (p) => CampaignsModule.stats_(p.campaignId) }
  },

  jobs: {
    sendCampaign: {
      label: 'WhatsApp campaign',
      clientCanStart: false, // only through campaigns.launch, which validates everything first
      maxAttempts: 2,
      init: (params) => ({ cursor: '0', total: CampaignsModule.recipients_(params.campaignId).length }),
      step: (job, params) => CampaignsModule.step_(params.campaignId)
    }
  },

  // ---------------------------------------------------------------- audience
  cities_: function () {
    const seen = {};
    Db.all('Customers').forEach(c => { const city = String(c.city || '').trim(); if (city) seen[city] = true; });
    return Object.keys(seen).sort();
  },

  /** Customers matching the filters (any consent). */
  matching_: function (f) {
    const notPaidDays = f.notPaidDays === '' || f.notPaidDays === undefined || f.notPaidDays === null ? null : Number(f.notPaidDays);
    if (notPaidDays !== null && !(notPaidDays >= 0)) throw new AppError('VALIDATION', 'Days must be 0 or more.', { notPaidDays: 'Invalid' });
    const tag = String(f.tag || '').trim().toLowerCase();
    const lastPaid = notPaidDays === null ? null : this.lastPaid_();
    const cutoff = notPaidDays === null ? null : Date.now() - notPaidDays * 86400000;
    return Db.all('Customers').filter(c =>
      (!f.status || c.status === f.status) &&
      (!f.city || c.city === f.city) &&
      (!tag || String(c.tags || '').toLowerCase().split(/\s*,\s*/).indexOf(tag) !== -1) &&
      (cutoff === null || !(lastPaid[this.key_(c)] >= cutoff)));
  },

  /** Matching customers who can receive a WhatsApp template now. */
  optedIn_: function (list) {
    return list.filter(c => c.whatsappOptIn === true && !!normalizePhone_(c.phone));
  },

  audienceCount_: function (filters) {
    const all = this.matching_(filters);
    const ok = this.optedIn_(all);
    const due = this.renewalDates_();
    return { count: ok.length, excludedOptOut: all.length - ok.length,
      sample: ok.slice(0, 3).map(c => ({ name: c.name, plan: c.plan || '', city: c.city || '', renewalDate: due[this.key_(c)] || null })) };
  },

  quota_: function () {
    return { emailsLeft: MailApp.getRemainingDailyQuota(), whatsappTierPerDay: this.dailyLimit_(), sentToday: this.sentToday_() };
  },

  // ---------------------------------------------------------------- launch
  launch_: function (p, ctx) {
    if (typeof WhatsApp === 'undefined') throw new AppError('CONFIG', 'WhatsApp.gs is not part of this project.');
    optionalModule_('Jobs');
    const t = this.TEMPLATES.filter(x => x.name === p.template)[0];
    if (!t) throw new AppError('VALIDATION', 'Choose a template.', { template: 'Required.' });
    const vars = Array.isArray(p.variables) ? p.variables.slice(0, t.vars) : [];
    const missing = [];
    for (let i = 0; i < t.vars; i++) {
      const v = vars[i];
      const okField = v && v.type === 'field' && this.FIELDS.indexOf(v.value) !== -1;
      const okText = v && v.type === 'text' && String(v.value || '').trim() && String(v.value).length <= 200;
      if (!okField && !okText) missing.push(i + 1);
    }
    if (missing.length) throw new AppError('VALIDATION', 'Map every template variable (missing {{' + missing.join('}}, {{') + '}}).');
    const filters = { status: p.filters && p.filters.status || '', city: p.filters && p.filters.city || '', tag: p.filters && p.filters.tag || '', notPaidDays: p.filters && p.filters.notPaidDays || '' };
    const total = this.optedIn_(this.matching_(filters)).length;
    if (!total) throw new AppError('VALIDATION', 'The audience is empty.');
    const left = this.dailyLimit_() - this.sentToday_();
    if (total > left) throw new AppError('RATE_LIMIT', 'This would exceed today\'s WhatsApp messaging limit (' + Math.max(0, left) + ' left). Narrow the audience or schedule for tomorrow.');

    let scheduledFor = null;
    if (p.when === 'later') {
      scheduledFor = parseDateInput_(p.at);
      if (!scheduledFor || scheduledFor.getTime() < Date.now() + 60000) throw new AppError('VALIDATION', 'Choose a time in the future.', { at: 'Must be in the future.' });
    }
    const email = p.email || {};
    const rate = Math.min(Math.max(parseInt(p.rate, 10) || 60, 1), 600);
    const campaign = Db.create('Campaigns', {
      template: t.name, lang: t.language, filters: JSON.stringify(filters), variables: JSON.stringify(vars),
      emailSubject: String(email.subject || '').slice(0, 200), emailBody: String(email.body || '').slice(0, 4000),
      rate: rate, total: total, scheduledFor: scheduledFor || '', createdBy: ctx.email
    });
    const job = Jobs.enqueue('sendCampaign', { campaignId: campaign.id }, ctx, { notBefore: scheduledFor || undefined });
    Db.setFields('Campaigns', campaign.id, { jobId: job.id });
    Log.info('campaigns', 'Campaign launched', { campaignId: campaign.id, template: t.name, total: total, scheduled: !!scheduledFor });
    return { campaignId: campaign.id, jobId: job.id, total: total, scheduledFor: scheduledFor ? formatDate_(scheduledFor, "yyyy-MM-dd'T'HH:mm") : null };
  },

  // ---------------------------------------------------------------- sending (job)
  /** Opted-in matching customers who have no send row for this campaign yet. */
  recipients_: function (campaignId) {
    const c = Db.get('Campaigns', campaignId);
    if (!c) return [];
    const done = {};
    Db.all('CampaignSends').forEach(s => { if (s.campaignId === campaignId) done[s.customerId] = true; });
    return this.optedIn_(this.matching_(safeJsonParse_(c.filters, {}) || {})).filter(x => !done[x.id]);
  },

  /** One paced batch. Each recipient gets a 'sending' row BEFORE the message goes out (at-most-once). */
  step_: function (campaignId) {
    const c = Db.get('Campaigns', campaignId);
    if (!c) return { done: true, message: 'Campaign not found' };
    const batch = this.recipients_(campaignId).slice(0, Math.min(this.BATCH, Number(c.rate) || 60));
    if (!batch.length) {
      const s = this.stats_(campaignId);
      return { done: true, message: s.accepted + ' accepted, ' + s.emailFallbacks + ' by email, ' + s.failed + ' failed' };
    }
    const t = this.TEMPLATES.filter(x => x.name === c.template)[0];
    if (!t) throw new AppError('CONFIG', 'Template "' + c.template + '" is no longer configured.');
    const vars = safeJsonParse_(c.variables, []) || [];
    const due = this.renewalDates_();
    const started = Date.now();
    batch.forEach(cust => {
      const send = Db.create('CampaignSends', { campaignId: campaignId, customerId: cust.id, status: 'sending' });
      const data = this.data_(cust, due);
      const result = { channel: 'NONE', status: 'failed', messageId: '', error: '' };
      try {
        result.messageId = WhatsApp.sendTemplate(cust.phone, t.name, t.language, vars.map(v => v.type === 'field' ? String(data[v.value] || '') : String(v.value)));
        result.channel = 'WHATSAPP'; result.status = 'accepted';
      } catch (err) {
        result.error = String(err.message).slice(0, 300);
        if (cust.emailOptIn !== false && cust.email && c.emailSubject && c.emailBody && typeof Messaging !== 'undefined') {
          try {
            const subject = String(c.emailSubject).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => String(data[k] === undefined ? '' : data[k]));
            Messaging.sendEmail(cust.email, subject, Messaging.render(escapeHtml_(c.emailBody).replace(/\n/g, '<br>'), data));
            result.channel = 'EMAIL'; result.status = 'accepted';
          } catch (mailErr) {
            result.error += ' | email: ' + String(mailErr.message).slice(0, 100);
          }
        }
      }
      Db.setFields('CampaignSends', send.id, result);
    });
    // Pace: a batch of n takes at least n/rate minutes (sleeping here, outside any lock).
    const minMs = batch.length * 60000 / (Number(c.rate) || 60);
    const wait = minMs - (Date.now() - started);
    if (wait > 0) Utilities.sleep(Math.min(wait, 30000));
    return { processed: batch.length, done: false, message: 'Sending… ' + this.stats_(campaignId).accepted + ' accepted' };
  },

  // ---------------------------------------------------------------- stats
  stats_: function (campaignId) {
    const c = Db.get('Campaigns', campaignId);
    if (!c) throw new AppError('NOT_FOUND', 'Campaign not found.');
    const sends = Db.all('CampaignSends').filter(s => s.campaignId === campaignId);
    const wa = sends.filter(s => s.channel === 'WHATSAPP' && s.status === 'accepted');
    const statuses = this.waStatuses_(wa.map(s => String(s.messageId)));
    const job = c.jobId && typeof Jobs !== 'undefined' ? this.safeJob_(c.jobId) : null;
    const scheduled = c.scheduledFor && new Date(c.scheduledFor) > new Date() && !sends.length;
    return {
      status: scheduled ? 'SCHEDULED' : job ? job.status : (sends.length ? 'RUNNING' : 'QUEUED'),
      total: Number(c.total) || 0,
      queued: Math.max(0, (Number(c.total) || 0) - sends.length),
      accepted: wa.length,
      delivered: statuses ? wa.filter(s => ['delivered', 'read'].indexOf(statuses[s.messageId]) !== -1).length : null,
      read: statuses ? wa.filter(s => statuses[s.messageId] === 'read').length : null,
      failed: sends.filter(s => s.status === 'failed').length + (statuses ? wa.filter(s => statuses[s.messageId] === 'failed').length : 0),
      emailFallbacks: sends.filter(s => s.channel === 'EMAIL' && s.status === 'accepted').length
    };
  },

  /** { messageId: status } from the _WhatsApp log (status webhooks), or null when there is no log. */
  waStatuses_: function (ids) {
    const sheetName = typeof WA_MESSAGES_SHEET !== 'undefined' ? WA_MESSAGES_SHEET : '_WhatsApp';
    const sheet = getSpreadsheet_().getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return null;
    const values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
    const head = values[0].map(String), iId = head.indexOf('messageId'), iStatus = head.indexOf('status');
    if (iId === -1 || iStatus === -1) return null;
    const wanted = {};
    ids.forEach(id => { wanted[id] = true; });
    const out = {};
    values.slice(1).forEach(r => { if (wanted[String(r[iId])]) out[String(r[iId])] = String(r[iStatus] || ''); });
    return out;
  },

  // ---------------------------------------------------------------- helpers
  data_: function (c, due) {
    const renewal = due[this.key_(c)];
    return { name: String(c.name || '').split(' ')[0], plan: c.plan || '', city: c.city || '',
      renewalDate: renewal ? formatDate_(new Date(renewal), 'd MMM yyyy') : '' };
  },

  /** customer key → earliest unpaid due date (ISO). */
  renewalDates_: function () {
    const out = {};
    Db.all('Payments').filter(p => ['Due', 'Overdue'].indexOf(p.status) !== -1 && p.dueDate).forEach(p => {
      const k = String(p.customerId || p.customerEmail || '').toLowerCase();
      if (k && (!out[k] || new Date(p.dueDate) < new Date(out[k]))) out[k] = p.dueDate;
      const e = String(p.customerEmail || '').toLowerCase();
      if (e && (!out[e] || new Date(p.dueDate) < new Date(out[e]))) out[e] = p.dueDate;
    });
    return out;
  },

  /** customer key → latest paidAt (ms). */
  lastPaid_: function () {
    const out = {};
    Db.all('Payments').filter(p => p.status === 'Paid' && p.paidAt).forEach(p => {
      const t = new Date(p.paidAt).getTime();
      [p.customerId, p.customerEmail].forEach(k => { k = String(k || '').toLowerCase(); if (k && !(out[k] >= t)) out[k] = t; });
    });
    return out;
  },

  /** Payments link to customers by id or email; use the email key when present. */
  key_: function (c) {
    return String(c.email || c.id || '').toLowerCase();
  },

  dailyLimit_: function () {
    return Number(getSetting_('WHATSAPP_DAILY_LIMIT', '')) || this.DEFAULT_DAILY_LIMIT;
  },

  /** WhatsApp messages accepted in the last 24 hours by campaigns. */
  sentToday_: function () {
    const since = Date.now() - 86400000;
    return Db.all('CampaignSends').filter(s => s.channel === 'WHATSAPP' && s.status === 'accepted' && new Date(s.at).getTime() >= since).length;
  },

  safeJob_: function (id) {
    try { return Jobs.get(id); } catch (e) { return null; }
  }
};
