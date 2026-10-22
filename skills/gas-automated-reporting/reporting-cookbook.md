# Automated Reporting Cookbook

Recipes and implementation patterns for automated business reporting in Google Apps Script.

---

## 1. Deterministic Metric Calculations

Calculate all financial and business metrics in pure JavaScript code. Never rely on an LLM to compute sums or rates.

```javascript
/** Calculates deterministic membership and payment KPIs for a date window. */
function calculateMembershipMetrics_(members, payments, fromDate, toDate) {
  const round = (n) => Math.round(n * 100) / 100;
  
  // Total active members in period
  const activeMembers = members.filter(m => m.status === 'Active');
  
  // Renewals due in period
  const dueRenewals = members.filter(m => {
    if (!m.renewalDate) return false;
    const d = new Date(m.renewalDate);
    return d >= fromDate && d <= toDate;
  });
  
  // Collected revenue in period
  const paidInvoices = payments.filter(p => {
    if (p.status !== 'Paid' || !p.paidAt) return false;
    const d = new Date(p.paidAt);
    return d >= fromDate && d <= toDate;
  });
  const totalRevenue = round(paidInvoices.reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
  
  // Renewal rate (guard zero denominator)
  const renewedCount = dueRenewals.filter(m => m.status === 'Active' && new Date(m.renewalDate) > toDate).length;
  const renewalRate = dueRenewals.length > 0 ? round((renewedCount / dueRenewals.length) * 100) : 100;

  return {
    totalMembers: members.length,
    activeCount: activeMembers.length,
    renewalsDueCount: dueRenewals.length,
    renewalRatePercent: renewalRate,
    totalRevenue: totalRevenue,
    paidCount: paidInvoices.length,
    generatedAt: new Date().toISOString()
  };
}
```

---

## 2. Duplicate Prevention & Idempotency

Trigger executions can fire more than once or retry automatically. Prevent duplicate emails using a deterministic run key:

```javascript
function sendScheduledReportSafely_(scheduleId, config, periodKey) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new AppError('BUSY', 'Report lock contention.');
  
  try {
    const idempotencyKey = 'report:' + scheduleId + ':' + periodKey; // e.g. report:sch_123:2026-W42
    const cache = CacheService.getScriptCache();
    if (cache.get(idempotencyKey)) {
      Log.info('reports', 'Skipping duplicate report delivery for key: ' + idempotencyKey);
      return { skipped: true, reason: 'already_sent' };
    }
    
    // Execute report and send email
    const result = AnalyticsModule.run_(config, { email: 'system@cron', role: 'admin' });
    AnalyticsModule.email_(config.recipients, config, result);
    
    // Mark as sent for 48 hours
    cache.put(idempotencyKey, 'sent', 172800);
    return { ok: true, sentAt: new Date().toISOString() };
  } finally {
    lock.releaseLock();
  }
}
```

---

## 3. PDF Report Generation via `PdfEngine.gs`

Generate executive PDF reports using `PdfEngine` (HTML to PDF) or `Reports.gs` (Google Docs template replacement):

```javascript
// Using PdfEngine to create a formatted PDF report attachment
function createReportPdf_(title, periodLabel, metrics, tableRows) {
  const html = [
    '<html><body style="font-family:sans-serif;padding:24px;color:#1e293b;">',
    '<h1 style="color:#0f766e;margin-bottom:4px;">' + escapeHtml_(title) + '</h1>',
    '<p style="color:#64748b;margin-top:0;">Reporting Period: ' + escapeHtml_(periodLabel) + '</p>',
    '<hr style="border:0;border-top:1px solid #e2e8f0;margin:16px 0;">',
    '<div style="display:flex;gap:20px;margin-bottom:24px;">',
    '  <div style="background:#f8fafc;padding:12px 16px;border-radius:6px;border:1px solid #e2e8f0;">',
    '    <div style="font-size:12px;color:#64748b;">Total Revenue</div>',
    '    <div style="font-size:20px;font-weight:bold;">' + Branding.formatMoney(metrics.totalRevenue) + '</div>',
    '  </div>',
    '  <div style="background:#f8fafc;padding:12px 16px;border-radius:6px;border:1px solid #e2e8f0;">',
    '    <div style="font-size:12px;color:#64748b;">Active Members</div>',
    '    <div style="font-size:20px;font-weight:bold;">' + metrics.activeCount + '</div>',
    '  </div>',
    '</div>',
    '<h3>Summary Details</h3>',
    '<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;border-color:#cbd5e1;">',
    tableRows,
    '</table>',
    '</body></html>'
  ].join('\n');

  return PdfEngine.htmlToPdfBlob(html, title + '.pdf');
}
```

