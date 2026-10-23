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
  
  return {
    totalMembers: members.length,
    activeCount: activeMembers.length,
    renewalsDueCount: dueRenewals.length,
    totalRevenue: totalRevenue,
    paidCount: paidInvoices.length,
    generatedAt: new Date().toISOString()
  };
}
```

**Renewal rate needs history.** A member's `renewalDate` moves forward when they renew, so the current Members rows cannot say who renewed in a past period. Keep a record per renewal (a `Renewals` table, or Payments rows with a renewal flag and the period they cover) and compute `renewed ÷ due` from those rows; report "no renewals due" instead of a rate when the denominator is 0.

---

## 2. Duplicate Prevention & Idempotency

How the kit's scheduled reports avoid double sends (`templates/modules/Analytics.gs`, tested in `tests/membership-app.test.mjs`):

1. One hourly trigger, `runScheduledReports`, calls `AnalyticsModule.runDue_()` — never one trigger per report.
2. `runDue_` takes every active `ReportSchedules` row whose `nextRunAt` has passed, re-checks that the owner still has a role (`Auth.roleFor`), runs the report with the owner's rights (`run_`) and emails it (`email_`).
3. It then writes `lastRunAt`, the next `nextRunAt` and `lastError` to that row with `Db.setFields`, so the next hourly run skips it.

When a duplicate would be costly (customer statements, invoices), make the period the identity of the work, as in recipe 14 (`recipes/14-idempotency-dedup.md`):

- Key = schedule id + period, e.g. `sch_123:2026-W42`. Store it on the schedule row (a `lastPeriodKey` field), not in CacheService: cache entries live at most 6 hours and may be evicted earlier.
- Claim the key inside `Db.withLock_` (read the row, skip if `lastPeriodKey` already equals the key, write the key), then build and send **outside** the lock — no slow work or mail under the script lock.
- If sending fails, write `lastError` and decide per report whether to clear the claim (retry next hour, possible duplicate) or keep it (no duplicate, possible miss).

---

## 3. PDF Report Generation via `PdfEngine.gs`

- `PdfEngine.generatePdf(html, fileName)` turns a complete HTML document (inline CSS) into a PDF blob; `PdfEngine.invoicePdf(data, opts)` is the tested branded example (`tests/integrations.test.mjs`).
- Build the HTML on the server with `escapeHtml_()` around every value; money and dates through `I18n.formatCurrency(amount, currency, locale)` (optional `I18n.gs`) with `getBranding_().currency` and `.locale` — never a hard-coded currency, company name or colour.
- For Google Docs templates use `Reports.pdfFromDocTemplate` (`templates/integrations/Reports.gs`): it replaces placeholders as literal text in every tab, header and footer.
- Attach the blob with `Messaging.sendEmail` or `MailApp`, or store it with `DriveFiles.gs`; record the file id on the report row.


