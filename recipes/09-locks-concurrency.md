# 09 · Protect concurrent writes with locks (and know their limits)

**Problem.** Two users save at once and one change disappears; webhooks interleave; invoice numbers repeat; a long job holding the lock makes every save fail with "busy".

**Recommended solution.** Short critical sections around read-modify-write with `LockService.getScriptLock()`, flush before release, a re-entrant wrapper, optimistic concurrency for edits, and **leases** (not locks) for minute-long work.

**Prerequisites.** `templates/backend/Db.gs` (`withLock_`, `nextNumber_`), `Utils.gs` (`acquireLease_`).

## Short critical section (re-entrant) — Db.gs

```javascript
withLock_: function (fn) {
  if (this.lockDepth_ > 0) { this.lockDepth_++; try { return fn(); } finally { this.lockDepth_--; } }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new AppError('BUSY', 'The database is busy. Please try again.');
  this.lockDepth_ = 1;
  this.cache_ = {};                         // reads inside the lock must be fresh
  try { const r = fn(); SpreadsheetApp.flush(); return r; }   // flush before releasing (documented)
  finally { this.lockDepth_ = 0; lock.releaseLock(); }
}
```

Why re-entrant: `tryLock` "does nothing" when the lock is already held, so a nested helper that calls `releaseLock()` would silently end the outer section.

## Sequential numbers (invoices)

```javascript
const invoiceNo = Db.withLock_(() => {
  const no = Db.nextNumber_('INV', 'INV-', 6);          // counter in Script Properties
  Db.create('Payments', { invoiceNo: no, customerName, amount, dueDate });
  return no;
});
```

## Optimistic concurrency for edits

```javascript
gasRun('records.update', { table, id, patch, expectedUpdatedAt: row.updatedAt });
// server: CONFLICT if updatedAt changed since the client loaded the row
```

## Long work: leases, not locks

```javascript
function processInbox() {
  if (!acquireLease_('inbox', 7 * 60 * 1000)) return;   // lock held for milliseconds only
  try { /* minutes of work */ } finally { releaseLease_('inbox'); }
}
```
A lease is a timestamp in Script Properties written under a short lock; if the execution is killed at 6 minutes, the lease simply expires.

## Lock types
| Lock | Blocks | Notes |
|---|---|---|
| `getScriptLock()` | all users of the script | Use for shared data |
| `getUserLock()` | the same user only | Per-user state |
| `getDocumentLock()` | users of the container document | Returns `null` outside a container (standalone/web app) |

## Example
Two simultaneous `records.update` calls on the same row: the second waits (≤20 s), re-reads fresh data inside the lock; with `expectedUpdatedAt` it gets `CONFLICT` instead of overwriting.

## Test
`tests/backend.test.mjs` → "nested Db.withLock_ does not release the outer lock", "BUSY when the lock cannot be acquired", "update … detects conflicts".

## Common failures
- **Holding the script lock for minutes** (the original playbook's worker did): every other writer, including webhooks, times out.
- **No flush before release:** another execution may read stale values.
- **Assuming locks stop humans:** people editing the sheet are not blocked. Protect ranges or keep script-owned tables out of human hands.

Docs: [Lock](https://developers.google.com/apps-script/reference/lock/lock) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)
