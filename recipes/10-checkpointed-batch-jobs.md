# 10 · Process large datasets with checkpointed jobs (beyond 6 minutes)

**Problem.** "Exceeded maximum execution time" after 6 minutes, half-processed data, duplicate sends after a crash, trigger quota errors from runaway continuation triggers.

**Recommended solution.** `templates/backend/Jobs.gs`: jobs live in a `_Jobs` sheet; a recurring `runJobs` trigger (plus an optional one-off "kick") claims one job with a short lock and a lease, runs small idempotent steps until a 4.5-minute budget, checkpoints after each step, and resumes on the next run.

**Prerequisites.** Backend templates + `Triggers.installAll()` (installs `runJobs` every 5 min). Scope `script.scriptapp`.

## Write a job handler (any .gs file — one `APP_JOB_HANDLERS` object per project)

```javascript
// AppJobs.gs — looked up at call time, so file order does not matter.
// Do NOT write `JOB_HANDLERS.x = {...}` at the top level of another file (fails if it loads before Jobs.gs).
const APP_JOB_HANDLERS = {
  sendOverdueReminders: {
    clientCanStart: true,
    maxAttempts: 3,
    init: () => ({ cursor: '0', total: Db.query('Payments', { filters: { status: 'Overdue' }, pageSize: 1 }).total }),
    step: (job) => {
      const BATCH = 20;
      const page = Db.query('Payments', { filters: { status: 'Overdue', remindedOn: { ne: formatDate_(new Date(), 'yyyy-MM-dd') } }, pageSize: BATCH });
      if (!page.rows.length) return { done: true, message: 'All reminders sent' };
      const customers = Db.indexBy('Customers', 'id');   // join: phone lives on the customer
      page.rows.forEach(p => {
        const c = customers[p.customerId] || {};
        Messaging.notify({ phone: c.phone, email: p.customerEmail }, { template: 'payment_due', lang: 'en', params: [p.customerName, p.amount, p.dueDate], emailSubject: 'Payment due', emailHtml: Messaging.render('<p>Hi {{name}}, ₹{{amount}} is overdue.</p>', { name: p.customerName, amount: p.amount }) });
        Db.setFields('Payments', p.id, { remindedOn: formatDate_(new Date(), 'yyyy-MM-dd') }); // idempotency marker in the same step
      });
      return { processed: page.rows.length, done: false, message: page.rows.length + ' sent' };
    }
  }
};
```
(Add `remindedOn: { type: 'date' }` to the Payments schema.)

Start it: `gasRun('jobs.start', { type: 'sendOverdueReminders' })` → poll `jobs.get` (recipe 18).

## How the runner behaves
- `claim_`: under a ≤10 s lock, picks the first QUEUED (or RUNNING with an expired lease) job, marks it RUNNING with `leaseUntil = now + 7 min` (> the 6-minute hard limit).
- `work_`: loops `step()` until done/cancelled/budget; writes progress after each step (not the status column, so a concurrent Cancel wins).
- Errors: retried with back-off (1, 2, 3… min) up to `maxAttempts`, then FAILED with the message.
- Kick trigger: `after(1000)` is a **minimum** delay; Apps Script starts it when it can (often tens of seconds). The id is stored and deleted on the next run so one-off triggers don't pile up toward the 20-trigger limit.

## Example
1,370 rows, 200 per step → about 7 steps; finishes in one run (`processed: 1370, status: DONE`). With slow API calls, it pauses at the budget and resumes from the checkpoint.

## Test
`tests/backend.test.mjs` → "jobs run to completion…", "jobs pause at the time budget and resume…", "failing jobs back off…", "cancel stops a queued job".

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Duplicate messages after a crash | Side effect without a marker | Record the marker in the same step as the send |
| Job stuck in QUEUED | No `runJobs` trigger for this account | `installTriggers()` from the service account |
| "too many triggers" | Leaking one-off triggers | Use Jobs.gs kick handling or a recurring trigger only |
| Job steps too slow | Step does too much | Smaller batches; one external call per item |

## Quotas
Script runtime 6 min/execution; trigger total runtime 90 min/day (consumer) or 6 h/day (Workspace); UrlFetch 20k/100k per day; MailApp 100/1,500 recipients per day.

Docs: [Quotas](https://developers.google.com/apps-script/guides/services/quotas) · [ClockTriggerBuilder.after](https://developers.google.com/apps-script/reference/script/clock-trigger-builder)
