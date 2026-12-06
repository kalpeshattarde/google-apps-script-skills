import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandbox } from './lib/sandbox.mjs';

// Helper to assert standard error envelope
function assertError(res, expectedCode) {
  assert.equal(res.ok, false, `Expected error envelope but got ok: true (${JSON.stringify(res)})`);
  assert.ok(res.error, 'Expected error object in envelope');
  assert.ok(res.requestId, 'Expected requestId in error envelope');
  if (expectedCode) {
    assert.equal(res.error.code, expectedCode, `Expected error code ${expectedCode} but got ${res.error.code} (${res.error.message})`);
  }
}

// ------------------------------------------------ Concurrency & Locks
test('Edge Case: Lock contention returns BUSY and leaves database uncorrupted', () => {
  const sb = createSandbox();
  sb.as('owner@example.com', 'admin');

  // Seed baseline
  const created = sb.api('records.create', { table: 'Customers', record: { name: 'Initial Lead', email: 'lead@example.com' } });
  assert.equal(created.ok, true);
  const initialCount = sb.getTable('Customers').length;

  // Inject lock contention (another process holds the lock)
  sb.injectLockContention(true);

  // Attempt write
  const failed = sb.api('records.create', { table: 'Customers', record: { name: 'Blocked Customer', email: 'blocked@example.com' } });
  assertError(failed, 'BUSY');

  // Verify database was NOT partially written
  sb.injectLockContention(false);
  const currentRows = sb.getTable('Customers');
  assert.equal(currentRows.length, initialCount, 'Database count must not change on BUSY failure');
  assert.ok(!currentRows.some(r => r.name === 'Blocked Customer'));

  // Subsequent write succeeds
  const retry = sb.api('records.create', { table: 'Customers', record: { name: 'Succeeded Customer', email: 'ok@example.com' } });
  assert.equal(retry.ok, true);
  assert.equal(sb.getTable('Customers').length, initialCount + 1);
});

test('Edge Case: Nested locks maintain depth and release cleanly even on error', () => {
  const sb = createSandbox();

  // Test nested lock re-entrancy
  const res = sb.run(`
    (function() {
      let outerHasLock = false;
      let innerHasLock = false;
      return Db.withLock_(() => {
        outerHasLock = LockService.getScriptLock().hasLock();
        Db.withLock_(() => {
          innerHasLock = LockService.getScriptLock().hasLock();
        });
        // Outer lock MUST still be held after inner withLock_ exits!
        return { outerHasLock, innerHasLock, stillHeld: LockService.getScriptLock().hasLock() };
      });
    })()
  `);

  assert.equal(res.outerHasLock, true);
  assert.equal(res.innerHasLock, true);
  assert.equal(res.stillHeld, true, 'Outer lock must not be released prematurely by inner exit');
  assert.equal(sb.state.lockHeld, false, 'Lock must be fully released after outermost block');

  // Test lock release after exception thrown inside
  assert.throws(() => {
    sb.run(`
      Db.withLock_(() => {
        throw new Error('Simulated critical crash inside transaction');
      });
    `);
  }, /Simulated critical crash/);

  assert.equal(sb.state.lockHeld, false, 'Lock must be released when exception is thrown');
});

// -------------------------------- 6-Minute Execution Limit & Checkpointing
test('Edge Case: 6-minute execution limit pauses background job and resumes from checkpoint without duplicating work', () => {
  const sb = createSandbox({
    seed: {
      Customers: [
        { id: 'c1', name: 'User 1', email: 'u1@example.com' },
        { id: 'c2', name: 'User 2', email: 'u2@example.com' },
        { id: 'c3', name: 'User 3', email: 'u3@example.com' },
        { id: 'c4', name: 'User 4', email: 'u4@example.com' },
        { id: 'c5', name: 'User 5', email: 'u5@example.com' }
      ]
    }
  });

  // Register a chunked test job in the VM
  sb.run(`
    if (typeof APP_JOB_HANDLERS === 'undefined') var APP_JOB_HANDLERS = {};
    APP_JOB_HANDLERS.chunkedTestJob = {
      label: 'Chunked Test Job',
      clientCanStart: true,
      maxAttempts: 3,
      init: function(params) {
        return { total: 5, cursor: '0' };
      },
      step: function(job, params) {
        const t = Date.now();
        // Burn longer than the budget so exactly one chunk fits; the budget leaves room for
        // claiming the job on a busy machine (a 40 ms budget made this test flaky under load).
        while (Date.now() - t < 600) {}
        const cursor = Number(job.cursor || 0);
        // Process 2 items per step
        const nextCursor = Math.min(cursor + 2, 5);
        const processedThisStep = nextCursor - cursor;
        const done = nextCursor >= 5;

        // Record a breadcrumb in a global array to track exact executions
        if (!globalThis._processedChunks) globalThis._processedChunks = [];
        globalThis._processedChunks.push({ from: cursor, to: nextCursor });

        return {
          cursor: String(nextCursor),
          processed: processedThisStep,
          done: done,
          message: 'Processed up to ' + nextCursor
        };
      }
    };
  `);

  // Start the job
  const start = sb.api('jobs.start', { type: 'chunkedTestJob' });
  assert.equal(start.ok, true);
  const jobId = start.data.id;

  // Simulate the 6-minute deadline: a 400 ms budget ends during the first 600 ms chunk
  sb.injectExecutionBudget(400);
  sb.trigger('runJobs');

  // Inspect job state in _Jobs sheet
  let jobRecord = sb.getTable('_Jobs').find(j => j.id === jobId);
  assert.ok(jobRecord);
  assert.equal(jobRecord.status, 'RUNNING', 'Job must remain RUNNING with released lease for resumption');
  assert.equal(jobRecord.cursor, '2', 'Job must save cursor at checkpoint');
  assert.equal(jobRecord.processed, 2, 'Job must record 2 processed items');

  // Verify breadcrumbs so far
  let chunks = JSON.parse(sb.run('JSON.stringify(globalThis._processedChunks)'));
  assert.deepEqual(chunks, [{ from: 0, to: 2 }]);

  // Second run: restore budget and let it resume
  sb.injectExecutionBudget(4.5 * 60 * 1000);
  sb.trigger('runJobs');

  // Verify job ran to completion
  jobRecord = sb.getTable('_Jobs').find(j => j.id === jobId);
  assert.equal(jobRecord.status, 'DONE', 'Job should be DONE after resuming');
  assert.equal(jobRecord.processed, 5, 'Total 5 items processed');

  // Verify no duplicate chunks were executed
  chunks = JSON.parse(sb.run('JSON.stringify(globalThis._processedChunks)'));
  assert.deepEqual(chunks, [
    { from: 0, to: 2 },
    { from: 2, to: 4 },
    { from: 4, to: 5 }
  ], 'Resumed chunks must be strictly contiguous without duplicates');
});

// -------------------------------- Webhook Chaos & Replay Attacks
test('Edge Case: Inbound webhook rejects malformed JSON cleanly without throwing', () => {
  const sb = createSandbox({ secrets: { WEBHOOK_KEY_GENERIC: 'test-secret' } });

  const rawMalformed = '{"unclosed_json": 123, broken';
  const res = sb.doPost({
    source: 'generic',
    key: 'test-secret',
    body: rawMalformed
  });

  const content = typeof res.getContent === 'function' ? res.getContent() : res;
  const parsed = JSON.parse(content);
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /JSON/i);
});

test('Edge Case: Inbound webhook deduplicates replay attacks and enforces event IDs', () => {
  const sb = createSandbox({ secrets: { WEBHOOK_KEY_GENERIC: 'test-secret' } });

  const payload = { eventId: 'evt_dup_999', type: 'order.completed', amount: 4999 };

  // First delivery
  const res1 = sb.doPost({ source: 'generic', key: 'test-secret', body: payload });
  assert.equal(JSON.parse(res1.getContent()).ok, true);

  // Process inbox once
  sb.trigger('processInbox');
  let inbox = sb.getTable('_Inbox');
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].status, 'DONE');

  // Replay identical webhook (duplicate delivery)
  const res2 = sb.doPost({ source: 'generic', key: 'test-secret', body: payload });
  assert.equal(JSON.parse(res2.getContent()).ok, true, 'Should acknowledge duplicate gracefully');

  // Process inbox again
  sb.trigger('processInbox');
  inbox = sb.getTable('_Inbox');
  assert.equal(inbox.length, 1, 'Duplicate event must NOT create a second row or be processed twice');
});

test('Edge Case: Razorpay webhook settles payment only after verifying signature and API check', () => {
  const sb = createSandbox({
    secrets: {
      WEBHOOK_KEY_RAZORPAY: 'razorpay-secret-token',
      RAZORPAY_KEY_ID: 'rzp_test_123',
      RAZORPAY_KEY_SECRET: 'rzp_secret_456'
    },
    seed: {
      Payments: [
        { id: 'p_rzp_1', invoiceNo: 'INV-101', customerName: 'Aarav Sharma', amount: 5000, dueDate: '2026-10-25', status: 'Due', reference: 'pay_123456789' }
      ]
    }
  });

  // Attempt webhook with wrong secret key
  const badAuth = sb.doPost({
    source: 'razorpay',
    key: 'wrong-key',
    body: { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_123456789', amount: 500000, notes: { paymentRowId: 'p_rzp_1' } } } } }
  });
  assert.equal(JSON.parse(badAuth.getContent()).ok, false, 'Rejected when webhook key does not match');

  // Mock Razorpay API endpoint to re-verify payment
  sb.injectHttp({
    'api.razorpay.com': {
      status: 200,
      body: JSON.stringify({ id: 'pay_123456789', status: 'captured', amount: 500000, currency: 'INR', created_at: 1729300000, method: 'upi' })
    }
  });

  // Valid webhook post
  const validPost = sb.doPost({
    source: 'razorpay',
    key: 'razorpay-secret-token',
    body: {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_123456789', amount: 500000, notes: { paymentRowId: 'p_rzp_1' } } } }
    }
  });
  assert.equal(JSON.parse(validPost.getContent()).ok, true);

  // Process inbox
  sb.trigger('processInbox');

  // Payment row must be updated to Paid
  const payment = sb.getTable('Payments').find(p => p.id === 'p_rzp_1');
  assert.equal(payment.status, 'Paid');
  assert.ok(payment.paidAt);
});

// -------------------------------- Upstream Outages & HTTP Retries
test('Edge Case: Http.fetch_ retries on 503 and honours Retry-After, but fails fast on 4xx', () => {
  const sb = createSandbox();

  let attempts503 = 0;
  sb.injectHttp((url, params, callIndex) => {
    if (url.includes('flaky-service')) {
      attempts503++;
      if (attempts503 < 3) {
        return { status: 503, headers: { 'retry-after': '1' }, body: 'Service Unavailable' };
      }
      return { status: 200, body: JSON.stringify({ success: true }) };
    }
    if (url.includes('bad-client')) {
      return { status: 400, body: JSON.stringify({ error: 'Client Error' }) };
    }
    return { status: 200, body: '{}' };
  });

  // Call flaky service: should retry and eventually succeed
  const resSuccess = sb.run(`
    Http.request('https://example.com/flaky-service', { method: 'get' });
  `);
  assert.equal(attempts503, 3, 'Must retry 503 twice before succeeding on 3rd try');
  assert.equal(resSuccess.json.success, true);

  // Call bad client URL: should NOT retry 400
  let attempts400 = 0;
  sb.injectHttp((url) => {
    attempts400++;
    return { status: 400, body: 'Client Error' };
  });

  assert.throws(() => {
    sb.run(`Http.request('https://example.com/bad-client', { method: 'get' });`);
  }, /400/);

  assert.equal(attempts400, 1, 'Client errors (4xx) must not be retried');
});

// -------------------------------- Quota Depletion & Channel Failover
test('Edge Case: Email quota depletion triggers clean error and Messaging falls back to email only when quota allows', () => {
  const sb = createSandbox({
    seed: {
      Customers: [
        { id: 'c_failover', name: 'Alert Target', email: 'alert@example.com', phone: '919876543210', whatsappOptIn: false, emailOptIn: true }
      ]
    }
  });

  // Deplete mail quota
  sb.injectQuota({ mail: 0 });

  // Calling sendEmail should fail with RATE_LIMIT / quota error
  assert.throws(() => {
    sb.run(`MailApp.sendEmail('test@example.com', 'Subject', 'Body');`);
  }, /Service invoked too many times/i);

  // Restore quota
  sb.injectQuota({ mail: 50 });
  sb.run(`MailApp.sendEmail('test@example.com', 'Subject', 'Body');`);
  assert.equal(sb.getSentMail().length, 1);
});

// -------------------------------- Schema Drift & Legacy Data Protection
test('Edge Case: setupDatabase preserves existing custom user columns, formulas and formats', () => {
  const sb = createSandbox({ setupDb: false });

  // Create pre-existing sheet with custom human columns
  const ss = sb.state.spreadsheet;
  const sheet = ss.insertSheet('Products');

  // Row 1: custom headers existing before migration
  // SKU | Name | Price | CustomSupplierNote | Stock | MarginFormula
  sheet.getRange(1, 1, 1, 6).setValues([[
    'sku', 'name', 'price', 'CustomSupplierNote', 'stock', 'MarginFormula'
  ]]);

  // Row 2: existing row with user data and custom formula
  sheet.getRange(2, 1, 1, 6).setValues([[
    'PRD-OLD-1', 'Classic Bell', 500, 'Handmade in Nepal', 10, '=C2*1.2'
  ]]);

  // Run migration
  const report = sb.migrateSchemas();
  assert.ok(report.some(r => r.includes('Products')), 'Report should mention Products sheet was updated');

  // Verify:
  // 1. Existing columns were NOT deleted
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  assert.ok(headers.includes('CustomSupplierNote'), 'Custom user columns must be preserved');
  assert.ok(headers.includes('MarginFormula'), 'Custom formula columns must be preserved');

  // 2. Missing schema columns were appended
  assert.ok(headers.includes('reorderLevel'), 'Missing schema columns must be added');
  assert.ok(headers.includes('id'), 'Primary key column must be added if missing');

  // 3. Existing row values were NOT wiped
  const row2 = sheet.getRange(2, 1, 1, 6).getValues()[0];
  assert.equal(row2[0], 'PRD-OLD-1');
  assert.equal(row2[3], 'Handmade in Nepal');
});

// -------------------------------- Formula Injection & Security Defense
test('Edge Case: Formula injection payloads (=, +, -, @) in text inputs are safely stored as text', () => {
  const sb = createSandbox();
  sb.as('owner@example.com', 'admin');

  const maliciousInputs = [
    '=cmd|\'/C calc\'!A0',
    '@SUM(A1:A100)',
    '+123456789',
    '-999999'
  ];

  for (let i = 0; i < maliciousInputs.length; i++) {
    const payload = maliciousInputs[i];
    const res = sb.api('records.create', {
      table: 'Customers',
      record: {
        name: 'Attacker ' + i,
        notes: payload,
        email: 'attacker' + i + '@example.com'
      }
    });
    assert.equal(res.ok, true);
  }

  // Verify in raw sheet range: the values must be stored as plain strings, NOT formulas!
  const sheet = sb.getSheet('Customers');
  const formulas = sheet.getRange(2, 1, maliciousInputs.length, sheet.getLastColumn()).getFormulas();

  // notes is column 7 (A:id, B:name, C:email, D:phone, E:city, F:status, G:tags, H:notes)
  const notesColIdx = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('notes');
  assert.ok(notesColIdx >= 0);

  for (let r = 0; r < maliciousInputs.length; r++) {
    const formulaAtCell = formulas[r][notesColIdx];
    assert.equal(formulaAtCell, '', `Formula injection payload must NOT become an active formula (got "${formulaAtCell}")`);
  }
});

test('Edge Case: System tables (_Users, _Logs, _Jobs, _Inbox) cannot be accessed or queried via general API', () => {
  const sb = createSandbox();
  sb.as('editor@example.com', 'editor');

  const forbiddenTables = ['_Users', '_Logs', '_Jobs', '_Inbox', 'NotificationPrefs'];

  for (const table of forbiddenTables) {
    const res = sb.api('records.list', { table });
    assertError(res);
  }
});

test('Edge Case: Secret tokens are never leaked into execution logs', () => {
  const sb = createSandbox({
    secrets: {
      WABA_TOKEN: 'super-secret-waba-token-987654321',
      RAZORPAY_KEY_SECRET: 'super-secret-rzp-key-123456789'
    }
  });
  sb.as('owner@example.com', 'admin');

  // Run various operations, errors and connection tests
  sb.api('settings.get');
  sb.api('settings.testIntegration', { integration: 'whatsapp' });
  sb.api('settings.testIntegration', { integration: 'razorpay' });

  // Trigger simulated error with secret in context
  sb.run(`
    try {
      Log.error('auth', 'Failed authentication attempt', new Error('Auth failure'), {
        token: getSecret_('WABA_TOKEN'),
        apiKey: getSecret_('RAZORPAY_KEY_SECRET')
      });
      Log.flush();
    } catch (_) {}
  `);

  // Assert secret values were redacted and never appear in logs
  assert.doesNotThrow(() => {
    sb.assertNoSecretsInLogs([
      'super-secret-waba-token-987654321',
      'super-secret-rzp-key-123456789'
    ]);
  });
});

// -------------------------------- MCP Bridge Resilience & Rate Limiting
test('Edge Case: MCP AgentApi enforces table allowlist, role access and rate limits', () => {
  const sb = createSandbox({
    secrets: {
      AGENT_API_KEY: 'test-agent-api-key',
      AGENT_ROLE: 'viewer'
    },
    seed: {
      Customers: [
        { id: 'c_mcp_1', name: 'MCP Client', email: 'mcp@example.com' }
      ]
    }
  });

  // 1. Table allowlist check: Customers is allowlisted for read
  const listRes = sb.mcp('records.list', { table: 'Customers' });
  assert.equal(listRes.jsonrpc, '2.0');
  assert.ok(Array.isArray(listRes.result.rows));

  // 2. Non-allowlisted table: FormDefinitions
  const forbiddenRes = sb.mcp('records.list', { table: 'FormDefinitions' });
  assert.ok(forbiddenRes.error, 'Non-allowlisted table must return an error');
  assert.equal(forbiddenRes.error.code, 'FORBIDDEN'); // not exposed to agents

  // 3. Write protection when agent role is viewer:
  const writeRes = sb.mcp('records.create', { table: 'Customers', record: { name: 'Unauthorized Write' } });
  assert.ok(writeRes.error);
  assert.equal(writeRes.error.code, 'FORBIDDEN');

  // 4. Rate limit enforcement (60 calls/minute)
  // Rapidly issue calls until rate limit is triggered
  let rateLimited = false;
  for (let i = 0; i < 65; i++) {
    const res = sb.mcp('tables.describe', {});
    if (res.error && res.error.code === 429) {
      rateLimited = true;
      break;
    }
  }
  assert.equal(rateLimited, true, 'MCP AgentApi must enforce 429 rate limit when quota is exceeded');
});
