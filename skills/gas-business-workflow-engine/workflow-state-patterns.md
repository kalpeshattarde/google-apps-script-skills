# Business Workflow State Patterns & Reliability

Implementation patterns for explicit state machines, approvals, and checkpointed background jobs in Google Apps Script.

---

## 1. Explicit State Machine Pattern

Never allow arbitrary string updates to record statuses. Define allowed transitions in an explicit state matrix:

```javascript
const MEMBER_TRANSITIONS = {
  'Pending': ['Active', 'Cancelled'],
  'Active': ['Grace Period', 'Expired', 'Cancelled'],
  'Grace Period': ['Active', 'Expired', 'Cancelled'],
  'Expired': ['Active', 'Cancelled'],
  'Cancelled': [] // Terminal state
};

function transitionMemberStatus_(memberId, nextStatus, note, ctx) {
  return Db.withLock_(function() {
    const member = Db.get('Members', memberId);
    const current = member.status || 'Pending';
    const allowed = MEMBER_TRANSITIONS[current] || [];
    
    if (allowed.indexOf(nextStatus) === -1) {
      throw new AppError('CONFLICT', 'Cannot transition member from "' + current + '" to "' + nextStatus + '".');
    }
    
    // Enforce role-based preconditions
    if (nextStatus === 'Active' && !Auth.atLeast(ctx.role, 'editor')) {
      throw new AppError('FORBIDDEN', 'Only editors or admins can activate members.');
    }
    
    const patch = {
      status: nextStatus,
      statusChangedAt: new Date().toISOString(),
      statusChangedBy: ctx.email
    };
    
    if (nextStatus === 'Active') {
      patch.joinedDate = member.joinedDate || formatDate_(new Date(), 'yyyy-MM-dd');
    }
    
    const updated = Db.update('Members', memberId, patch, ctx);
    Log.info('members', 'Member status changed', { id: memberId, from: current, to: nextStatus, by: ctx.email });
    return updated;
  });
}
```

---

## 2. Checkpointed Background Jobs (`Jobs.gs`)

Apps Script stops an execution after 6 minutes. Multi-step batch work (e.g. sending 500 renewal notices) runs as a job: the `runJobs` trigger calls your `step` repeatedly, saves the cursor after each call and stops before its own time budget (`JOBS_CONFIG.BUDGET_MS`), so your code never watches the clock. The contract is in the header of `templates/backend/Jobs.gs`; its `auditMissingEmails` handler is the tested example.

- `init(params)` (optional) → `{ cursor, total }` — only `cursor` and `total` are stored; anything else it returns is dropped.
- `step(job, params)` → `{ cursor, processed, done, message, state? }` — do **one** bounded chunk (well under a minute). `job.state` holds what the previous step returned as `state`.
- A crash after the work but before the checkpoint repeats that chunk, so mark each record in the same chunk you act on it.

```javascript
// An entry in an APP_JOB_HANDLERS object literal (Jobs.gs looks it up at call time).
// Start it with jobs.start { type: 'sendRenewalNotices', params: { cycle: '2026-11' } } or from a trigger.
// Needs a Members field  renewalNoticeFor: { type: 'string' }  and your own
// isExpiringSoon_(date) and sendRenewalEmail_(member) helpers.
const APP_JOB_HANDLERS = {
  sendRenewalNotices: {
    maxAttempts: 3,
    init: function (params) {
      return { cursor: 'started', total: dueForNotice_(params.cycle).length };
    },
    step: function (job, params) {
      // Members marked for this cycle drop out of the list, so a re-run after a crash
      // continues where it stopped and repeats at most the one member in flight.
      const batch = dueForNotice_(params.cycle).slice(0, 25);
      batch.forEach(function (m) {
        sendRenewalEmail_(m);
        Db.setFields('Members', m.id, { renewalNoticeFor: params.cycle });
      });
      const left = dueForNotice_(params.cycle).length;
      return { cursor: 'started', processed: batch.length, done: left === 0, message: left + ' left' };
    }
  }
};

function dueForNotice_(cycle) {
  return Db.all('Members').filter(function (m) {
    return m.status === 'Active' && m.email && m.renewalNoticeFor !== cycle && isExpiringSoon_(m.renewalDate);
  });
}
```

---

## 3. Workflow Recovery & Dead-Letter Handling

1. Track execution attempts: `Jobs` counts `attempts` and retries a step that throws up to the handler's `maxAttempts` (default 3).
2. A job that runs out of attempts is marked `FAILED` with the error message kept in `_Jobs`.
3. In the admin UI (page Automations, `PageAutomations.html`), administrators see failed jobs and can cancel running ones. Its **Retry** button queues a new job of the same type without the original `params`, so give jobs that need params their own retry action.

