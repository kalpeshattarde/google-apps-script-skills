---
name: gas-automation-engine
description: Apps Script automation - simple vs installable triggers, idempotent trigger installation, time-driven schedules, onEdit/onChange/onFormSubmit handlers, durable job queues with checkpoints past the 6-minute limit, leases, retries, continuation triggers and failure alerts. Use for schedules, background jobs, reminders or "exceeded maximum execution time".
---

# Automation engine: triggers, jobs, queues

Kit root: `${CLAUDE_SKILL_DIR}/../..`. Code: `templates/backend/Triggers.gs`, `Jobs.gs`, `Utils.gs` (leases), `Webhook.gs` (`processInbox`). Recipes 10 (checkpointed jobs), 11 (triggers), 14 (idempotency), 18 (status UI). Mockups: `mockups/automation/*`.

## Triggers
| Kind | How | Runs as | Limits / notes |
|---|---|---|---|
| Simple `onOpen`, `onEdit`, `onSelectionChange`, `onInstall`, `doGet/doPost` | Function name | Current user (no auth for `onOpen/onEdit`) | 30 s; cannot call services that need authorization (MailApp, UrlFetch, other files) |
| Installable spreadsheet: open, edit, change, formSubmit | `ScriptApp.newTrigger(fn).forSpreadsheet(ss).onEdit()…create()` | **The account that created it** | Fires for edits by users, not by scripts/API |
| Time-driven | `.timeBased().everyMinutes(n)` (n = 1, 5, 10, 15, 30) / `.everyHours(n)` / `.atHour(h).everyDays(1)` / `.onWeekDay()` / `.after(ms)` / `.at(date)` | Creator | `atHour` runs at a random time within that hour; small schedule jitter is normal |
| Calendar / Form / Docs | `.forUserCalendar(email).onEventUpdated()`, `.forForm(form).onFormSubmit()` | Creator | |

Quotas: 20 triggers per user per script; total trigger runtime per day 90 min (consumer) / 6 h (Workspace); 6 min per execution.

### Install idempotently (kit)
`TRIGGER_SPECS` lists desired triggers; `Triggers.installAll()` deletes this script's triggers for those handlers and recreates them — safe to run repeatedly. Run `installTriggers()` **from the account that should own automations** (a shared service account), because triggers are invisible to and not removable by other users, and stop when the creator loses access.

## Durable jobs (kit `Jobs.gs`)
For work that can exceed one execution (bulk messages, imports, audits):
1. `Jobs.enqueue(type, params, ctx)` → row in `_Jobs` (`QUEUED`), returns jobId. UI polls `jobs.get` (recipe 18).
2. `runJobs()` (every 5 min + a one-off "kick" trigger for prompt start) claims one job under a short lock, sets a **lease** (`leaseUntil`), runs the handler until `BUDGET_MS` (4.5 min), then **checkpoints** `cursor` + state and exits.
3. Next run resumes from the cursor. Errors → retry with back-off (`attempts × 60 s`), then `FAILED` with the message. `jobs.cancel` stops between batches.
4. Handlers in `JOB_HANDLERS` must be **idempotent per item** (record what was done — e.g. `notifiedAt` column — so a retry after a crash doesn't resend).

```js
// AppJobs.gs — project job types, resolved at call time (file order doesn't matter).
// Never `JOB_HANDLERS.x = …` at top level of another file: it throws if that file loads first.
const APP_JOB_HANDLERS = {
  auditPhones: {
    clientCanStart: true,          // allow api('jobs.start', { type: 'auditPhones' })
    maxAttempts: 3,                // thrown errors retry with back-off, then FAILED
    init: (params) => ({ cursor: '0', total: Db.all('Customers').length }),
    step: (job, params) => {       // ONE bounded chunk, safe to re-run from the same cursor
      const rows = Db.all('Customers');
      const start = Number(job.cursor || 0), end = Math.min(start + 200, rows.length);
      const bad = rows.slice(start, end).filter(r => r.phone && !normalizePhone_(r.phone)).length;
      const total = ((job.state && job.state.bad) || 0) + bad;
      return { cursor: String(end), processed: end - start, state: { bad: total },
               done: end >= rows.length, message: total + ' invalid phones' };
    }
  }
};
```
Side effects (messages, payments) must be marked done **in the same step** (e.g. `Db.setFields(id, { remindedOn })`) so a crash-and-retry doesn't repeat them — full example in `recipes/10`.

## Locks vs leases
- `LockService` for short critical sections (claim a job, increment a counter, write a row) — seconds.
- Lease (Script Properties `acquireLease_(name, ms)`) for "only one runner at a time" across minutes; expires automatically if the runner dies.

## Event-driven edits
`onEdit(e)`: check `e.range.getSheet().getName()` and column first and return fast; use `e.value`/`e.oldValue` (single-cell only). Script writes don't fire `onEdit` — call the logic directly after programmatic writes. `onChange` (installable) catches structural changes (insert row, paste from other apps).

## Failure handling
- Don't swallow errors in triggers — log (`Log.error`) and rethrow so the trigger's failure notification (configurable per trigger: immediately/daily/weekly) reaches the owner.
- Monitor: Executions page, kit `execution-logs-monitor` mockup → `logs.recent` route; daily summary email from `dailyMaintenance`.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Runs twice / sends duplicates | Duplicate triggers; non-idempotent handler | `installAll()`; record per-item completion |
| Stopped after someone left | Trigger owner lost access | Reinstall from service account |
| "Exceeded maximum execution time" | One-shot loop | Jobs with checkpoints |
| `onEdit` can't send email | Simple trigger | Installable edit trigger |
| Too many triggers | One trigger per job | One worker trigger + queue |
