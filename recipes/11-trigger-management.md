# 11 · Schedule and manage triggers safely

**Problem.** Duplicate triggers after every "setup" run, "This script has too many triggers", reports arriving at the wrong hour, triggers that nobody can see or delete because a former colleague created them.

**Recommended solution.** Declare triggers in code (`TRIGGER_SPECS`), install idempotently from **one service account**, use one dispatcher instead of many schedule-specific triggers, and show the list in an admin page.

**Prerequisites.** `templates/backend/Triggers.gs`. Scope `https://www.googleapis.com/auth/script.scriptapp`.

## Declare — `Triggers.gs`

```javascript
const TRIGGER_SPECS = [
  { handler: 'runJobs', type: 'minutes', every: 5 },            // allowed: 1, 5, 10, 15, 30
  { handler: 'processInbox', type: 'minutes', every: 5 },
  { handler: 'dailyMaintenance', type: 'daily', atHour: 3 },     // runs between 3:00 and 3:59, same minute daily
  { handler: 'weeklyReport', type: 'weekly', weekDay: 'MONDAY', atHour: 8 },
  { handler: 'onFormSubmitInstalled', type: 'formSubmit' }
];
```

## Install (idempotent) — run `installTriggers()` once from the service account

```javascript
function installTriggers() { return Triggers.installAll(); }
// installAll(): deletes THIS account's triggers for those handlers, checks the 20-trigger cap, recreates them.
```

## Dispatcher pattern (many schedules, one trigger)

```javascript
// _Schedules sheet: id | handler | frequency | hour | lastRun | active
function dispatchSchedules() {                                  // trigger: every 15 minutes
  const now = new Date(), hour = Number(formatDate_(now, 'H'));
  Db.all('Schedules').filter(s => s.active && Number(s.hour) === hour && formatDate_(new Date(s.lastRun || 0), 'yyyy-MM-dd') !== formatDate_(now, 'yyyy-MM-dd'))
    .forEach(s => {
      if (s.handler === 'emailReport') Jobs.enqueue('emailReport', { scheduleId: s.id }, null);
      Db.setFields('Schedules', s.id, { lastRun: now });
    });
}
```
(Schedules schema: `handler` enum allowlist, never `globalThis[s.handler]()`.)

## Admin view
`api('triggers.list')` → `[{ id, handler, eventType, source, schedule }]` — only triggers created by the **calling** account are visible (Apps Script rule).

## Example
Running `installTriggers()` twice leaves exactly 3–5 triggers, never duplicates. `Triggers.create_({ handler: 'x', type: 'minutes', every: 2 })` throws "everyMinutes must be one of 1, 5, 10, 15, 30".

## Test
`tests/backend.test.mjs` → "installAll is idempotent and validates everyMinutes". In Apps Script: Triggers page (clock icon) shows owner, last run, failure rate.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Duplicates | `newTrigger` without deleting | `installAll` (delete then create) |
| "too many triggers" | 20 per user per script | Dispatcher; delete one-off triggers after they fire |
| Trigger runs as someone who left | Installable triggers run as their creator | Re-install from the service account; delete old ones (only the creator or an admin can) |
| onEdit didn't fire | Script/API writes never fire onEdit | Call the logic directly after your script writes |
| Wrong hour | Script time zone / randomized minute | Set `timeZone`; use `nearMinute()` for ±15 min |

## Quotas
Triggers total runtime 90 min/day consumer, 6 h/day Workspace. Add-on time triggers: at most once per hour. Failures email the trigger owner ("Summary of failures for Apps Script").

Docs: [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) · [Quotas](https://developers.google.com/apps-script/guides/services/quotas)
