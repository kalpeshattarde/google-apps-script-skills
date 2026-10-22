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

Apps Script has a strict 6-minute execution limit. Multi-step batch workflows (e.g. sending 500 renewal notices) must be resumable:

```javascript
// Register in APP_JOB_HANDLERS
const APP_JOB_HANDLERS = {
  sendRenewalNotices: {
    init: function(params) {
      const expiring = Db.all('Members').filter(m => m.status === 'Active' && isExpiringSoon_(m.renewalDate));
      return { memberIds: expiring.map(m => m.id), cursor: 0, sentCount: 0 };
    },
    
    step: function(state, budget) {
      const ids = state.memberIds || [];
      let cursor = state.cursor || 0;
      let sent = state.sentCount || 0;
      
      while (cursor < ids.length) {
        // Check execution budget (stop if < 30s remaining)
        if (budget && budget.nearDeadline()) {
          return { cursor: cursor, sentCount: sent, done: false, message: 'Paused: processed ' + cursor + ' of ' + ids.length };
        }
        
        const member = Db.get('Members', ids[cursor]);
        if (member && member.email) {
          sendRenewalEmail_(member);
          sent++;
        }
        cursor++;
      }
      
      return { cursor: cursor, sentCount: sent, done: true, message: 'Completed: sent ' + sent + ' renewal notices.' };
    }
  }
};
```

---

## 3. Workflow Recovery & Dead-Letter Handling

1. Track execution attempts: `Jobs` automatically tracks `attempts` and caps retries at `maxAttempts: 3`.
2. Failed jobs are marked `failed` with the error message preserved in `_Jobs`.
3. In the admin UI (`PageAutomations.html`), administrators can inspect failed jobs and trigger a manual retry or cancel.

