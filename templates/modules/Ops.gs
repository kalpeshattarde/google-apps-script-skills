/**
 * Ops.gs — data for the automation control center
 * (mockups/automation/automation-control-center.html). Admin only.
 *
 * Routes: ops.quota, ops.jobTypes. (Jobs and triggers have their own core
 * routes in Api.gs: jobs.*, triggers.*.)
 * Needs: core backend. Optional: Jobs.gs (job types).
 * Script Properties (optional): ACCOUNT_TYPE = consumer | workspace. Sets the
 * daily limits shown; without it the type is guessed from the effective
 * user's email domain and the response says so (accountGuessed: true).
 *
 * What Apps Script can tell you (quotas page, checked 2026-10-17):
 *  - MailApp.getRemainingDailyQuota() is the only usage counter it exposes.
 *  - There is no API for trigger runtime or URL Fetch usage. Trigger minutes
 *    here are MEASURED only for the kit's own trigger handlers (runJobs,
 *    processInbox, dailyMaintenance record their runtime with usageAdd_);
 *    other triggers are not counted. URL Fetch usage is not measured (null).
 *  - Limits: email recipients 100/day consumer, 1,500 Workspace; trigger
 *    runtime 90 min/day consumer, 6 h Workspace; URL Fetch 20,000/100,000.
 */
const OpsModule = {
  name: 'ops',
  tables: [], // must exist in SCHEMAS (Schemas.gs)

  LIMITS: {
    consumer: { emailRecipients: 100, triggerMinutes: 90, urlFetch: 20000 },
    workspace: { emailRecipients: 1500, triggerMinutes: 360, urlFetch: 100000 }
  },

  routes: {
    'ops.quota': { role: 'admin', handler: () => OpsModule.quota_() },
    'ops.jobTypes': { role: 'admin', handler: () => OpsModule.jobTypes_() }
  },

  /** Usage today against the account's daily limits. Unknown values are null, never invented. */
  quota_: function () {
    const account = this.account_();
    const limits = this.LIMITS[account.type];
    const emailsLeft = MailApp.getRemainingDailyQuota();
    return {
      account: account.type === 'workspace' ? 'Workspace' : 'Consumer',
      accountGuessed: account.guessed,
      emailsLeft: emailsLeft,
      emailsTotal: Math.max(limits.emailRecipients, emailsLeft),
      triggerMinutes: Math.round(usageGet_('TRIGGER_MS') / 6000) / 10, // one decimal
      triggerMinutesTotal: limits.triggerMinutes,
      triggerMinutesScope: 'kit trigger handlers only',
      urlFetch: null,
      urlFetchTotal: limits.urlFetch
    };
  },

  /** Job types the UI may start (clientCanStart), with labels. */
  jobTypes_: function () {
    if (typeof Jobs === 'undefined') return [];
    return Jobs.types().filter(t => t.clientCanStart).map(t => ({ type: t.type, label: t.label }));
  },

  /** { type: 'consumer'|'workspace', guessed: boolean } */
  account_: function () {
    const configured = String(getSetting_('ACCOUNT_TYPE', '')).toLowerCase();
    if (configured === 'consumer' || configured === 'workspace') return { type: configured, guessed: false };
    let email = '';
    try { email = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { email = ''; }
    const consumer = /@(gmail|googlemail)\.com$/.test(email);
    return { type: consumer ? 'consumer' : 'workspace', guessed: true };
  }
};
