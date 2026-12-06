// Code that skill guides show (AGENTS.md: code in skills must be tested) runs here on the
// in-memory fakes, taken straight from the Markdown so the guide and the test can't drift.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

/** The ```javascript block of a guide that contains `marker`. */
function snippet(file, marker) {
  const md = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const blocks = [...md.matchAll(/```javascript\n([\s\S]*?)```/g)].map(m => m[1]);
  const found = blocks.filter(b => b.includes(marker));
  assert.equal(found.length, 1, file + ': one code block with ' + marker);
  return found[0];
}

test('workflow-state-patterns: the renewal-notice job sends each notice once, in chunks, and survives a crash', () => {
  const env = loadGs(BACKEND_FILES);
  // What the guide says the example needs: a renewalNoticeFor field and two helpers of your own.
  env.run(`SCHEMAS.Members.fields.renewalNoticeFor = { type: 'string' };
    var SENT = [], FAIL_AT = 0;
    function isExpiringSoon_(d) { return new Date(d).getTime() < Date.now() + 30 * 86400000; }
    function sendRenewalEmail_(m) { if (FAIL_AT && SENT.length + 1 === FAIL_AT) { FAIL_AT = 0; throw new Error('mail quota'); } SENT.push(m.email); }`);
  env.run('setupDatabase()');
  env.run(snippet('skills/gas-business-workflow-engine/workflow-state-patterns.md', 'sendRenewalNotices'));
  env.run(`for (let i = 1; i <= 30; i++) Db.create('Members', { memberNumber: 'M' + i, name: 'Member ' + i, email: 'm' + i + '@example.com', plan: 'Annual', status: 'Active',
      joinedDate: '2025-11-01', renewalDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10) });
    Db.create('Members', { memberNumber: 'L1', name: 'Later', email: 'later@example.com', plan: 'Annual', status: 'Active', joinedDate: '2025-11-01', renewalDate: '2099-01-01' });
    Db.create('Members', { memberNumber: 'C1', name: 'Cancelled', email: 'gone@example.com', plan: 'Annual', status: 'Cancelled', joinedDate: '2025-11-01', renewalDate: new Date().toISOString().slice(0, 10) });`);

  // A crash on the 10th email: the job retries (after its back-off) and continues where it stopped.
  env.run(`FAIL_AT = 10; var JOB = Jobs.enqueue('sendRenewalNotices', { cycle: '2026-11' }, null); runJobs();`);
  assert.equal(env.run('Jobs.get(JOB.id).status'), 'QUEUED', 'retry queued after the error');
  env.run('Jobs.updateRow_(JOB.id, { leaseUntil: 0 }); runJobs();');
  const job = JSON.parse(JSON.stringify(env.run('Jobs.get(JOB.id)')));
  assert.equal(job.status, 'DONE', job.message);
  const sent = JSON.parse(env.run('JSON.stringify(SENT)'));
  assert.equal(sent.length, 30, 'each due member once');
  assert.equal(new Set(sent).size, 30, 'no duplicates after the crash');
  assert.ok(!sent.includes('later@example.com') && !sent.includes('gone@example.com'));

  // Running the same cycle again sends nothing.
  env.run(`SENT.length = 0; var AGAIN = Jobs.enqueue('sendRenewalNotices', { cycle: '2026-11' }, null); runJobs();`);
  assert.equal(env.run('Jobs.get(AGAIN.id).status'), 'DONE');
  assert.equal(env.run('SENT.length'), 0);
});

test('reporting-cookbook: membership metrics are deterministic and count only paid money in the period', () => {
  const env = loadGs([]);
  env.run(snippet('skills/gas-automated-reporting/reporting-cookbook.md', 'calculateMembershipMetrics_'));
  const m = JSON.parse(JSON.stringify(env.run(`calculateMembershipMetrics_(
    [{ status: 'Active', renewalDate: '2026-10-10' }, { status: 'Active', renewalDate: '2026-12-01' }, { status: 'Expired', renewalDate: '2026-10-20' }],
    [{ status: 'Paid', paidAt: '2026-10-05T10:00:00Z', amount: 1000.55 }, { status: 'Paid', paidAt: '2026-09-30T10:00:00Z', amount: 50 },
     { status: 'Due', paidAt: '', amount: 700 }, { status: 'Paid', paidAt: '2026-10-31T09:00:00Z', amount: '200' }],
    new Date('2026-10-01T00:00:00Z'), new Date('2026-10-31T23:59:59Z'))`)));
  delete m.generatedAt;
  assert.deepEqual(m, { totalMembers: 3, activeCount: 2, renewalsDueCount: 2, totalRevenue: 1200.55, paidCount: 2 });
});
