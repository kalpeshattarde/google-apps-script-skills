# 29 · Safe testing sandbox, fault injection & production edge cases

**Problem.** Testing complex Google Apps Script systems (sheet schema migrations, webhook processors, background jobs, external payment gateways, MCP bridges) directly in production or a live development sheet risks data loss, formula corruption, and quota exhaustion. Additionally, critical failure modes—like 6-minute execution timeouts, lock contention, replay attacks, and upstream outages—are notoriously difficult to trigger on demand in the live environment.

**Recommended solution.** Use an isolated, zero-dependency in-memory staging sandbox harness (`tests/lib/sandbox.mjs`) paired with automated chaos testing (`tests/production-edge-cases.test.mjs`) and a dedicated CLI (`tools/sandbox.mjs`):

1. **State snapshot & rollback (`snapshot` / `restore` / `withRollback`):** Captures sheets, formatting, formulas, script properties, and cache state in memory. Any risky test or migration can be rolled back cleanly.
2. **Identity & role switching (`as`):** Switch between `admin`, `editor`, `viewer`, or custom roles to verify row-level security and permission boundaries.
3. **Full protocol dispatchers:** Directly exercise `api(action, payload)`, `doGet(params)`, `doPost(webhookPayload)`, `trigger(name)`, `job(type)`, and `mcp(method, params)` in a unified V8 runtime.
4. **Fault injection knobs:**
   - `injectLockContention(true)`: forces `tryLock()` to fail (simulating concurrent writer locks).
   - `injectExecutionBudget(ms)`: simulates reaching the 6-minute Apps Script hard deadline to verify background job checkpointing and resumption.
   - `injectQuota({ mail, whatsapp })`: simulates quota depletion to verify graceful degradation and failovers.
   - `injectHttp(responder)`: simulates 503 upstream outages, `Retry-After` headers, and 4xx client errors without real HTTP traffic.

**Prerequisites.** Node 22+ (uses built-in `node:test`, `node:vm`, and `node:crypto`). Works completely offline with zero real Google credentials or sheets.

---

## 1. Using the Sandbox in Unit & Integration Tests

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandbox } from './lib/sandbox.mjs';

test('Simulate background job 6-minute deadline interruption & resumption', () => {
  const sb = createSandbox({
    seed: {
      Customers: [
        { id: 'c1', name: 'User 1', email: 'u1@example.com' },
        { id: 'c2', name: 'User 2', email: 'u2@example.com' },
        { id: 'c3', name: 'User 3', email: 'u3@example.com' }
      ]
    }
  });

  // Start background job
  const { data: job } = sb.api('jobs.start', { type: 'auditMissingEmails' });

  // Simulate execution budget expiring after 50ms
  sb.injectExecutionBudget(50);
  sb.trigger('runJobs');

  // Verify checkpoint was saved and job paused cleanly
  const paused = sb.api('jobs.get', { id: job.id }).data;
  assert.equal(paused.status, 'RUNNING');
  assert.ok(paused.cursor, 'Job must persist progress cursor');

  // Restore budget and resume
  sb.injectExecutionBudget(4.5 * 60 * 1000);
  sb.trigger('runJobs');

  // Verify job completed without duplicating processed items
  const done = sb.api('jobs.get', { id: job.id }).data;
  assert.equal(done.status, 'DONE');
});
```

---

## 2. Testing Inbound Webhooks & Payment Gateways

Test webhook signature verification, replay deduplication, and transaction settlement without external tunnels (ngrok) or live accounts:

```javascript
test('Razorpay webhook settles payment only after verifying signature & API check', () => {
  const sb = createSandbox({
    secrets: {
      WEBHOOK_KEY_RAZORPAY: 'wh_secret_token',
      RAZORPAY_KEY_ID: 'rzp_id_123',
      RAZORPAY_KEY_SECRET: 'rzp_secret_456'
    },
    seed: {
      Payments: [
        { id: 'p_101', invoiceNo: 'INV-101', customerName: 'Aarav', amount: 5000, dueDate: '2026-10-25', status: 'Due' }
      ]
    }
  });

  // Mock upstream gateway verification endpoint
  sb.injectHttp({
    'api.razorpay.com': {
      status: 200,
      body: JSON.stringify({ id: 'pay_123', status: 'captured', amount: 500000, currency: 'INR', created_at: 1729300000, method: 'upi' })
    }
  });

  // 1. Post valid webhook
  const res = sb.doPost({
    source: 'razorpay',
    key: 'wh_secret_token',
    body: {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_123', amount: 500000, notes: { paymentRowId: 'p_101' } } } }
    }
  });
  assert.equal(JSON.parse(res.getContent()).ok, true);

  // 2. Process asynchronous inbox buffer
  sb.trigger('processInbox');

  // 3. Verify payment was marked Paid and paidAt timestamp was recorded
  const row = sb.getTable('Payments').find(p => p.id === 'p_101');
  assert.equal(row.status, 'Paid');
  assert.ok(row.paidAt);
});
```

---

## 3. CLI Staging Tool (`tools/sandbox.mjs`)

You can quickly dry-run operations, test webhooks, or inspect schema migrations from the command line:

```bash
# Run API action as specific role
node tools/sandbox.mjs api records.list '{"table":"Customers"}' --role viewer

# Simulate inbound webhook delivery and inbox processing
node tools/sandbox.mjs webhook razorpay '{"event":"payment.captured"}' --key secret

# Run background job with simulated budget limit
node tools/sandbox.mjs job auditMissingEmails '{"table":"Customers"}' --budget 100

# Dispatch MCP AgentApi method with allowlist checks
node tools/sandbox.mjs mcp tables.describe

# Dry-run database migration to verify legacy custom columns and formulas survive
node tools/sandbox.mjs migrate-check

# Run the complete production edge-case test suite
node tools/sandbox.mjs run-suite
```

---

## 4. Production Edge Cases & Failure Checklist

Before deploying changes to production, verify:
- [ ] **Lock contention & depth:** Does `withLock_` re-enter cleanly without dropping the outer lock? Does it release in `finally` even when exceptions occur?
- [ ] **Timeout resumption:** Does chunked work (`Jobs.gs`) persist `cursor` and resume from the checkpoint without repeating side effects?
- [ ] **Malformed webhooks:** Does `doPost` return a clean `{ ok: false }` on broken JSON or invalid signatures without unhandled errors?
- [ ] **Replay attacks:** Does `_Inbox` enforce unique `eventId` and reject duplicate deliveries?
- [ ] **Quota exhaustion:** Does messaging degrade or log actionable alerts when daily mail quota is depleted?
- [ ] **Formula injection defense:** Are untrusted user inputs beginning with `=`, `+`, `-`, or `@` properly sanitized?
- [ ] **System table isolation:** Are `_Users`, `_Logs`, `_Jobs`, and `_Inbox` shielded from client API query routes?
- [ ] **Credential redaction:** Are API keys, tokens, and authorization headers redacted in logs?

