# AKcelerateHQ Coaching Academy Manager — Memory

Durable facts the code doesn't show. Running log: [CHANGES.md](CHANGES.md); hand-off: [CONTINUATION.md](CONTINUATION.md).

## Kit edits (2026-11-07)

- **2026-11-07, set-up guard:**
  - `setupDatabase()`, `seedSampleData()` and `installTriggers()` call `requireOwnerOrAdmin_()`: only the account the script runs as (`Session.getEffectiveUser`) or an admin.
  - Internal callers use `setupDatabase_()` / `seedSampleData_(ctx)`.
  - Kit-file edits in `Code.gs`, in the Triggers and Schemas sections. Keep them when regenerating from the kit.

## Facts

- Tests: `node --test "tests/*.test.mjs"` → **29/29** (2026-11-07; logic on in-memory fakes + headless-browser tests). Nothing is live-tested.
