# 15 · Generate PDFs and reports (invoices, receipts, certificates)

**Problem.** Building PDFs by hand; `replaceText` breaking on `$` or regex characters in customer data; leftover copies cluttering Drive; daily document quotas surprising you.

**Recommended solution.** `templates/integrations/Reports.gs`: copy a Docs template, replace `{{placeholders}}` **literally** (findText + insertText), save, export as PDF into a folder, trash the working copy. For many PDFs, run it as a job.

**Prerequisites.** A Google Doc template with placeholders like `{{customerName}}`, `{{amount}}`; a Drive folder id. Scopes `documents` + `drive`.

## Code (Reports.gs — complete in templates)

```javascript
function generateReceipt_(paymentId) {
  const p = Db.get('Payments', paymentId);
  if (!p || p.status !== 'Paid') throw new AppError('CONFLICT', 'Receipts are only for paid invoices.');
  return Reports.pdfFromDocTemplate(getSecret_('RECEIPT_TEMPLATE_ID'), getSecret_('RECEIPTS_FOLDER_ID'), 'Receipt ' + p.invoiceNo, {
    invoiceNo: p.invoiceNo,
    customerName: p.customerName,
    amount: formatMoney_(p.amount),            // format numbers yourself; templates insert text
    paidAt: new Date(p.paidAt),             // Dates are formatted as d MMM yyyy
    method: p.method,
    reference: p.reference
  });                                       // → { pdfId, url, docId: null }
}
/** ₹1,23,456.50 — explicit Indian grouping (don't rely on Intl locale data on the server). */
function formatMoney_(n) {
  const parts = Math.abs(Number(n)).toFixed(2).split('.');
  const int = parts[0], last3 = int.slice(-3), rest = int.slice(0, -3);
  const grouped = (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '') + last3;
  return (Number(n) < 0 ? '-₹' : '₹') + grouped + (parts[1] === '00' ? '' : '.' + parts[1]);
}

APP_ROUTES['payments.receipt'] = { role: 'editor', handler: (p) => generateReceipt_(p.id) }; // put inside the APP_ROUTES literal
```

Email it:

```javascript
const pdf = DriveApp.getFileById(res.pdfId).getBlob();
Messaging.sendEmail(p.customerEmail, 'Your receipt ' + p.invoiceNo, Messaging.render('<p>Hi {{name}}, your receipt is attached.</p>', { name: p.customerName }), { attachments: [pdf] });
```

## Sheet range → PDF (widely used, not a documented API)
`Reports.pdfFromSheet(spreadsheetId, sheetGid, fileName, folderId, 'A1:F40')` calls the Sheets export URL with `ScriptApp.getOAuthToken()`. Keep a fallback (Docs template) in case the URL parameters change.

## Example
Template "Receipt {{invoiceNo}} — {{customerName}} paid {{amount}} on {{paidAt}}" → PDF "Receipt INV-000231.pdf" in the receipts folder; the Doc copy is trashed.

## Test
Requires a Google account (not covered by the local fakes): create a template, run `generateReceipt_` on a Paid row from the editor, check Drive. Check the quota line in the Executions log if you batch.

## Common failures
| Symptom | Cause |
|---|---|
| Placeholder left in PDF | Text split across runs by formatting (bold part of the placeholder) — retype the placeholder in one style |
| `$1` appears or regex errors | Using `replaceText` with user data (regex) — use the literal helper |
| "Service invoked too many times: document create" | Documents created/day: 250 consumer, 1,500 Workspace |
| PDF empty or stale | Missing `saveAndClose()` before `getAs` |

## Performance & security
- ~2–5 s per PDF; batch in Jobs with one PDF per step.
- PDFs live in your Drive: share links deliberately (sharing is outward-facing).

Docs: [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) · [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [Quotas](https://developers.google.com/apps-script/guides/services/quotas)
