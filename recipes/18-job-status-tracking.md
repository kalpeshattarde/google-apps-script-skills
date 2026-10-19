# 18 · Track background jobs, live refresh and notifications in the UI

**Problem.** Users click "Send reminders" and stare at a frozen screen; polling every second burns executions; nobody knows when a nightly job failed.

**Recommended solution.** Start a job (returns immediately), poll `jobs.get` with back-off **only while the tab is visible**, show an indeterminate bar while QUEUED (trigger start latency), percent while RUNNING, and a toast/notification when done. Same polling helper for log monitors.

**Prerequisites.** `Jobs.gs` (recipe 10), UiKit.

## Client helper

```javascript
/** Polls fn() until isDone(result); back-off 1.5 s → 5 s; pauses in hidden tabs; doubles delay on errors. */
function poll(fn, onUpdate, isDone, opts) {
  let delay = (opts && opts.start) || 1500, stopped = false;
  (async function tick() {
    if (stopped) return;
    if (document.hidden) return setTimeout(tick, 3000);
    try {
      const r = await fn();
      onUpdate(r);
      if (isDone(r)) return;
      delay = Math.min(delay * 1.25, (opts && opts.max) || 5000);
    } catch (err) {
      delay = Math.min(delay * 2, 30000);
    }
    setTimeout(tick, delay);
  })();
  return () => { stopped = true; };
}

async function runJob(type, params, box) {
  const job = await gasRun('jobs.start', { type, params });
  return poll(() => gasRun('jobs.get', { id: job.id }), j => {
    UI.mount(box,
      UI.badge(j.status, { DONE: 'success', FAILED: 'danger', RUNNING: 'info', QUEUED: 'warning' }[j.status]),
      UI.h('div', { class: 'progress' + (j.status === 'QUEUED' ? ' is-indeterminate' : ''), role: 'progressbar', 'aria-valuenow': String(j.percent || 0), 'aria-valuemin': '0', 'aria-valuemax': '100' },
        UI.h('span', { style: { width: (j.status === 'QUEUED' ? 35 : j.percent || 0) + '%' } })),
      UI.h('span', { class: 'muted small', 'aria-live': 'polite' }, j.message));
  }, j => ['DONE', 'FAILED', 'CANCELLED'].includes(j.status));
}
```

## Server routes (Api.gs)
`jobs.start` (editor, only `clientCanStart` types) · `jobs.get` · `jobs.list` · `jobs.cancel`. Job object: `{ id, type, status, processed, total, percent, message, attempts, createdAt, startedAt, finishedAt }`.

## Live refresh for monitors
Use the same `poll` with a fixed 15–60 s interval and an Auto-refresh toggle (see `mockups/automation/execution-logs-monitor.html`). Apps Script cannot push; WebSockets/SSE need an external backend.

## Notifications when done
For long jobs, have the last step call a `notify_(recipient, title, body, link)` helper that inserts into a `_Notifications` table (and optionally emails), instead of keeping a tab open.

## Example
`runJob('auditMissingEmails', { table: 'Customers' }, box)` → QUEUED (indeterminate) for ~10–60 s → RUNNING 45% "620 missing so far" → DONE "1370 rows…".

## Test
Mockups: automation-control-center (Run now, Cancel, failed job retry), payment-tracker (Remind all overdue). Backend: job tests in `tests/backend.test.mjs`.

## Common failures
- Polling every 500 ms for minutes → hits the 30 simultaneous executions limit for active users.
- No stop condition → polls forever after DONE.
- Treating QUEUED as stuck: one-off trigger start is not immediate.

Docs: [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) · [Quotas](https://developers.google.com/apps-script/guides/services/quotas)
