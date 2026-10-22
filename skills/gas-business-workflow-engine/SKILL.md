---
name: gas-business-workflow-engine
description: Implement reliable business workflows in Google Apps Script, including approvals, status transitions, assignments, reminders, escalations and checkpointed background processing. Use when an app needs multi-step business operations or scheduled follow-up.
---

# Business workflow engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `templates/backend/Jobs.gs`, `Triggers.gs`, `Db.gs`, existing business modules and `skills/gas-business-workflow-engine/workflow-state-patterns.md`.
## Procedure
1. Define workflow states, allowed transitions, actor/role per transition, preconditions, deadlines, cancellation and recovery before coding.
2. Use explicit state-transition functions; reject illegal jumps server-side. Store actor, timestamp, reason and correlation ID for meaningful transitions.
3. Reuse `Jobs`, `APP_JOB_HANDLERS`, leases and the shared trigger dispatcher. Do not create a new trigger per workflow instance.
4. Make every job step bounded and resumable. Persist cursors/checkpoints before returning; stay under the runtime budget. Never sleep or call external HTTP while holding data locks.
5. Use idempotency/deduplication keys for reminders, reports, invoices and notifications. Use capped retries/backoff and a terminal failed/dead-letter state.
6. Validate current state and authorization again when a queued action executes; permissions or record state may have changed after enqueue.
7. Log useful errors and job outcomes without credentials or unnecessary personal data. Surface retries and failed jobs in the admin UI.
8. Test duplicate triggers, repeated delivery, lock contention, mid-job timeout, resume from checkpoint, expired permissions, invalid transitions and notification failures.

## Acceptance criteria
Legal transitions succeed; illegal transitions fail; jobs resume from checkpoints; duplicate delivery does not repeat external actions; retries stop at the configured limit; failures are visible and actionable.
