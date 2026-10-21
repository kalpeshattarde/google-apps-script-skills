---
name: gas-automation-engine
description: Build Apps Script automations - simple vs installable triggers, one dispatcher instead of many triggers (20 per user per script), checkpointed background jobs that outlast the 6-minute limit, onEdit/onChange/onFormSubmit handlers, leases vs locks, polling syncs and trigger health checks. Use for schedules, triggers, queues and long-running work.
---

# Advance level automations: triggers, jobs, queues

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Triggers.gs`, `Jobs.gs`, `Utils.gs` (leases), `Webhook.gs` (`processInbox`). Recipes: `recipes/10-checkpointed-batch-jobs.md`, `recipes/11-trigger-management.md`, `recipes/14-idempotency-dedup.md`, `recipes/18-job-status-tracking.md`. Mockups: `mockups/automation/*`.

## 1. Triggers comparison & platform quotas

| Trigger Type | How Installed | Execution Identity | Permissions & Context | Execution Limit |
|---|---|---|---|---|
| **Simple** (`onOpen`, `onEdit`, `onSelectionChange`, `onInstall`) | Function name in script | Current user accessing file | Restricted: cannot call services needing authorization (`MailApp`, `UrlFetchApp`, other files) | 30 seconds |
| **Web app entry points** (`doGet`, `doPost`) | Function name + a web app deployment | Per the deployment's "Execute as" | Google lists them with the simple triggers, but "these restrictions don't apply to `doGet(e)` or `doPost(e)`" (`triggers`) | 6 minutes |
| **Installable Spreadsheet** (`open`, `edit`, `change`, `formSubmit`) | Programmatic via `ScriptApp.newTrigger()` | **Account that created the trigger** | Full permissions of creator; fires for human edits (not script/API writes) | 6 minutes |
| **Installable Time-driven** | `ScriptApp.newTrigger().timeBased()` | Account that created trigger | Runs autonomously in background; without `nearMinute()` "a random minute value is used" (`clockTrigger`) | 6 minutes |
| **Installable Calendar / Form / Docs** | `.forUserCalendar()`, `.forForm()` | Account that created trigger | Listens to external Workspace events | 6 minutes |

### Hard platform quotas
- **20 installable triggers** per user per script.
- **Runtime per execution:** 6 minutes maximum.
- **Total trigger runtime per day:** 90 min/day (consumer accounts) / 6 hours/day (Workspace accounts).
- **Simultaneous executions:** 30 concurrent runs per user.

---

## 2. Overcoming the 20-trigger quota: unified dispatcher pattern

Creating separate triggers for every scheduled task quickly exhausts the 20-trigger quota. **The kit already avoids it:** one recurring `runJobs` worker (`TRIGGER_SPECS` in `Triggers.gs`) runs every queued job, and `Jobs.enqueue(type, payload, ctx, { notBefore })` schedules work for later without a new trigger. When users must edit schedules themselves, add a dispatcher like the one below — **a pattern, not a kit file** (there is no `_Schedules` table or `dispatchSchedules` in `templates/`):

```
[Time Trigger: every 15 min]
             │
             ▼
      dispatchSchedules()
             │
      ┌──────┴─────────────────────────────┐
      ▼                                    ▼
Schedule 1: Due?                     Schedule 2: Due?
(e.g. daily @ 3 AM)                  (e.g. hourly audit)
      │                                    │
      ▼                                    ▼
Enqueue Job ('dailyReport')          Enqueue Job ('syncData')
```

### Dispatcher implementation (`_Schedules` sheet):
- Table fields: `id | handler | frequency | hour | weekDay | lastRun | active`
- The dispatcher checks:
  1. `s.active === true`
  2. For daily: current hour matches `s.hour` and `lastRun` date != today.
  3. For weekly: current day matches `s.weekDay` and `lastRun` date != today.
- Dispatches tasks to `Jobs.enqueue(s.handler, { scheduleId: s.id })` rather than executing directly under the dispatcher.
- Updates `s.lastRun = new Date()` in one batch.
- **Result:** Hundreds of scheduled automations run reliably using **only 1 trigger** out of the 20-trigger quota.

---

## 3. Breaking the 6-minute ceiling: cascading continuation triggers

When background jobs (data migration, bulk messaging, sync) exceed 6 minutes, waiting 5 minutes for the next cron trigger causes severe delays.
Use the **Cascading Continuation Trigger ("Cascade Pattern")**:

```
[Start Job] ──► Execute bounded steps
                     │
            Time > 4.5 minutes?
              ├── NO  ──► Continue next step
              └── YES ──► 1. Save cursor & state to _Jobs / Cache
                          2. Create one-shot trigger: ScriptApp.newTrigger('runJobs').timeBased().after(1000).create()
                          3. Store continuationTriggerId in properties
                          4. Exit cleanly before 6 min limit
                                 │
                                 ▼ (after() is a minimum delay — the start time varies)
                     [Continuation Trigger Wakes Up]
                          1. Delete self (ScriptApp.deleteTrigger)
                          2. Restore state from checkpoint
                          3. Resume execution immediately
```

`Jobs.gs` implements this already (`Jobs.kick_`: one one-off `after(1000)` trigger tracked in the `JOBS_KICK` property and deleted when it runs, plus the recurring worker as a fallback). Per `clockTrigger`, `after()` "specifies the minimum duration … the actual duration might vary" — never promise users a start within seconds.

### Core implementation rules:
1. **Safety margin:** Always check execution budget against `BUDGET_MS = 270000` (4.5 minutes, `JOBS_CONFIG.BUDGET_MS`). Never attempt to run until 5.9 minutes.
2. **Clean up continuation triggers:** On wake-up, the handler must immediately delete the one-shot trigger ID to avoid trigger leaks against the 20-trigger limit.
3. **Idempotency per step:** Record completion markers on each item (e.g. `remindedOn` column) within the same transaction so crash recovery never repeats work.

---

## 4. High-performance event-driven triggers (`onEdit`, `onChange`, `onFormSubmit`)

### High-performance `onEdit` optimization
Every keystroke in a sheet can invoke `onEdit`. Slow `onEdit` handlers lock the UI and fail silently:
1. **Line 1 fast return guards:** Inspect `e.range` without calling API services:
   ```js
   function onEditInstalled(e) {
     if (!e || !e.range) return;
     const sheet = e.range.getSheet();
     // Fast return if not target sheet or not target column
     if (sheet.getName() !== 'Orders' || e.range.columnStart !== 5) return;
     if (e.range.rowStart < 2) return; // header row guard
     handleStatusChange_(sheet, e);
   }
   ```
2. **The multi-cell paste trap:** When a user pastes multiple cells, `e.value` and `e.oldValue` are `undefined`! Always check:
   ```js
   const values = e.value !== undefined ? [[e.value]] : e.range.getValues();
   ```
3. **Debouncing rapid edits:** When users rapidly edit cells, debounce duplicate processing via `CacheService`:
   ```js
   const lockKey = 'edit:' + e.range.rowStart + ':' + e.range.columnStart;
   if (!CacheService.getScriptCache().get(lockKey)) {
     CacheService.getScriptCache().put(lockKey, '1', 5);
     // process edit
   }
   ```
4. **Script writes do not trigger onEdit:** Edits made via script or API never trigger `onEdit`. Always call update handlers explicitly after programmatic writes.

### Advance `onChange` triggers
Unlike `onEdit`, `onChange` catches non-cell structural changes:
- `e.changeType === 'INSERT_ROW'` or `INSERT_COLUMN`
- `e.changeType === 'REMOVE_ROW'` or `REMOVE_GRID`
- `e.changeType === 'OTHER'` (e.g. external data imports or Google Forms additions)

### Advance `onFormSubmit` triggers
- **Spreadsheet vs Form triggers:** Spreadsheet-linked `onFormSubmit` provides `e.namedValues` (keyed by question title) and `e.values` (array). Direct Form `onFormSubmit` provides `e.response`.
- **Handling concurrency spikes:** When 100 users submit a form simultaneously, 100 parallel trigger instances fire. Keep the trigger execution under 2 seconds: assign an ID, append to `_Jobs` or `_Inbox`, and return immediately. Offload PDF generation and emails to background workers.

---

## 5. Distributed concurrency: locks vs leases

In distributed Google Apps Script automations, concurrent executions can corrupt state:

| Mechanism | Tool | Duration | Scope | Best For |
|---|---|---|---|---|
| **Short Mutex Lock** | `LockService.getScriptLock()` | Seconds — no maximum hold time is documented; keeping it short is the kit's rule | Script-wide lock | Atomic read-modify-write, incrementing counters, claiming a queue item |
| **Distributed Lease** | Script Properties (`acquireLease_`) | 5 to 15 minutes | Durable property with auto-expiry | Long-running background jobs, queue processors (`processInbox`, `runJobs`) |

### Lease pattern (`Utils.gs`):
```js
// Prevents overlapping cron runners from processing the same queue simultaneously
function runWorker_() {
  if (!acquireLease_('inbox_worker', 300000)) { // 5 min lease
    Log.info('triggers', 'Worker already running under active lease; skipping');
    return;
  }
  try {
    processItems_();
  } finally {
    releaseLease_('inbox_worker');
  }
}
```
If an execution crashes or hits the 6-minute timeout, the lease expires automatically based on the timestamp, preventing deadlocks.

---

## 6. Durable background jobs engine (`Jobs.gs`)

For all long-running work (bulk messaging, data import, archiving):
```js
// AppJobs.gs — register handlers in an object literal (safe from file load-order bugs)
const APP_JOB_HANDLERS = {
  syncInventory: {
    clientCanStart: true,
    maxAttempts: 3,
    init: () => ({ cursor: '0', total: Db.all('Products').length }),
    step: (job) => {
      const BATCH = 50;
      const start = Number(job.cursor || 0);
      const rows = Db.all('Products').slice(start, start + BATCH);
      if (!rows.length) return { done: true, message: 'Sync complete' };

      // Process batch
      rows.forEach(r => syncProductWithExternalSystem_(r));

      const nextCursor = String(start + rows.length);
      return {
        cursor: nextCursor,
        processed: rows.length,
        done: start + rows.length >= job.total,
        message: 'Processed ' + (start + rows.length) + ' of ' + job.total
      };
    }
  }
};
```

---

## 7. Third-party automation triggers & synchronization

When orchestrating automations that connect to third-party apps:
1. **Webhook Kick Triggers (`after(1000)`):**
   When third-party webhooks (Stripe, Shopify, Meta WhatsApp) hit `doPost`, never execute long business logic synchronously. Instead, create a transient one-shot trigger:
   ```js
   ScriptApp.newTrigger('processInbox').timeBased().after(1000).create();
   ```
   This wakes the background worker soon after (a minimum delay, not a guarantee) without holding up the provider's request. `Jobs.kick_` already does this for jobs; the kit's `Webhook.gs` instead relies on the recurring `processInbox` trigger (every 5 minutes in `TRIGGER_SPECS`) — add a kick only if that delay matters, and keep within the 20-trigger limit.
2. **Polling Fallback Triggers for Non-Webhook APIs:**
   For third parties without webhooks (e.g. legacy ERPs, Airtable, accounting software):
   - Set an installable 15-minute time trigger.
   - Maintain a high-watermark timestamp in `PropertiesService` (`LAST_SYNC_AT`).
   - Query third-party endpoints using `?updated_since=` or `?modified_after=`.
   - Update watermark only after rows are durably written to the sheet.
3. **Pacing Outbound Triggers against Third-Party Rate Limits:**
   When outbound triggers push data to rate-limited third-party endpoints (every provider publishes its own limits and they change — read the provider's current page; the kit does not verify these numbers):
   - Enqueue records into `_Jobs`.
   - The job runner steps through bounded batches, applying micro-delays (`Utilities.sleep`) to respect provider rate limits without blowing up trigger execution quotas.

---

## 8. Self-healing triggers & observability

1. **Idempotent Installation (`Triggers.installAll()`):**
   - Declared in `TRIGGER_SPECS`.
   - Deletes existing triggers for listed handlers to prevent duplication.
   - Enforces valid intervals (`everyMinutes`: 1, 5, 10, 15, 30).
   - Verifies handler exists in global scope before creating.
   - Caps total triggers at 20.
2. **Dedicated Automation Account:**
   - Always run `installTriggers()` from a dedicated service/admin account.
   - Triggers created by personal accounts fail when an employee leaves or changes passwords.
3. **Trigger error boundaries:**
   - Never let triggers fail silently: wrap in `try...catch`, log via `Log.error`, and notify administrators upon repeated failures.
4. **Automated Health Check:**
   - `Triggers.list()` exposes active triggers, event types, and schedules to the admin dashboard.

---

## 9. Common failure modes & resolutions
| Symptom | Cause | Advance Fix |
|---|---|---|
| Duplicate executions / sends | Multiple triggers installed for same function; or overlapping cron runs | Use `Triggers.installAll()` to wipe duplicates; use `acquireLease_` to prevent overlapping runs |
| "This script has too many triggers" | Created trigger per user/schedule, hit 20-trigger cap | Adopt the Unified Dispatcher Pattern (`_Schedules` table) |
| "Exceeded maximum execution time" | Single run tried to process entire dataset in 6 min | Checkpointed jobs (`Jobs.gs`) with Cascading Continuation Triggers (`after(1000)`) |
| `onEdit` fails on email / HTTP calls | Simple trigger used for privileged service | Switch to Installable Edit Trigger (`ScriptApp.newTrigger().onEdit()`) |
| `onEdit` silent failure on cell paste | Handler only checked `e.value` which is undefined on paste | Check `e.range.getValues()` when `e.value` is undefined |
| Triggers stopped firing after departure | Creator left company / account deactivated | Re-run `installTriggers()` from shared service account |
| Third-party webhook timeouts (408/504) | Business logic or sheet writes executed inside `doPost` | Acknowledge at once (append to `_Inbox`, return) + one-shot kick trigger (`after(1000)`); if the provider still times out, put an edge relay in front (`templates/edge/`) |
| Trigger running at unexpected minute | `atHour()` randomizes minute within the target hour | Expected Google behavior; use `nearMinute()` or time-driven dispatcher with hour matching |
