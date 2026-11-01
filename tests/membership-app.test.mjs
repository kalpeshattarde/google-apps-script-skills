// End-to-end integration fixture & test for Membership Management Application
// Exercises the full orchestration: requirements -> data modeling -> scaffolding ->
// registration -> renewals -> deterministic KPIs -> scheduled reporting -> AI guardrails -> responsive UI.
// Run: node --test tests/membership-app.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, loadGs } from './lib/load-gs.mjs';
import { planApp, writeApp } from '../tools/lib/create-app.mjs';
import { findBrowser, launch, fileUrl } from './lib/cdp.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-membership-'));
after(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows locks */ } });

function loadApp(dir, order = (a) => a, user = 'owner@example.com') {
  const files = fs.readdirSync(path.join(dir, 'src')).filter(f => f.endsWith('.gs')).map(f => path.join(dir, 'src', f));
  return loadGs(order(files), { activeUser: () => user });
}

test('Membership application: end-to-end orchestration, data modeling, workflows, reporting and AI guardrails', async (t) => {
  // 1. Scaffolding & Plan verification
  const plan = planApp({
    blueprint: 'membership',
    name: 'MemberFlow',
    company: 'Fitness & Wellness Club',
    color: '#0f766e',
    auth: 'both',
    locale: 'en-US',
    currency: 'USD',
    timeZone: 'America/New_York'
  });

  assert.equal(plan.options.blueprint.id, 'membership');
  assert.ok(plan.options.pages.includes('Dashboard'));
  assert.ok(plan.options.pages.includes('Customers'));
  assert.ok(plan.options.pages.includes('Register'));
  assert.ok(plan.options.pages.includes('Payments'));
  assert.ok(plan.options.pages.includes('Reports'));
  assert.ok(plan.options.pages.includes('AiCopilot'));
  assert.ok(plan.tables.includes('Members'));
  assert.ok(plan.tables.includes('Payments'));
  assert.ok(plan.tables.includes('ReportSchedules'));

  const appDir = path.join(tmp, 'memberflow');
  writeApp(plan, appDir, { date: '2026-10-22' });

  // 2. Load order independence (no top-level cross-file variable references)
  const reversed = loadApp(appDir, (files) => [...files].reverse());
  assert.ok(reversed, 'loads in reverse file order');

  const env = loadApp(appDir);
  const { run } = env;

  // 3. Database initialization
  run('setupDatabase()');
  const tables = JSON.parse(JSON.stringify(run('Object.keys(SCHEMAS)')));
  assert.ok(tables.includes('Members'), 'Members table exists in SCHEMAS');
  assert.ok(tables.includes('Payments'), 'Payments table exists in SCHEMAS');
  assert.ok(tables.includes('ReportSchedules'), 'ReportSchedules table exists in SCHEMAS');

  // 4. Member registration & input validation
  const memberData = {
    memberNumber: 'M-1001',
    name: 'Alice Smith',
    email: 'alice@example.com',
    phone: '+12025550143',
    plan: 'Premium',
    status: 'Active',
    joinedDate: '2026-01-15',
    renewalDate: '2027-01-15',
    fee: 150
  };

  const createRes = JSON.parse(JSON.stringify(run(`api('records.create', { table: 'Members', record: ${JSON.stringify(memberData)} })`)));
  assert.equal(createRes.ok, true, 'Member created successfully');
  assert.ok(createRes.data.id, 'UUID generated for member');
  const memberId = createRes.data.id;

  // Duplicate email prevention
  const dupeEmailRes = JSON.parse(JSON.stringify(run(`api('records.create', { table: 'Members', record: ${JSON.stringify(Object.assign({}, memberData, { memberNumber: 'M-1002' }))} })`)));
  assert.equal(dupeEmailRes.ok, false, 'Duplicate email was rejected');
  assert.equal(dupeEmailRes.error.code, 'VALIDATION');

  // Duplicate memberNumber prevention
  const dupeNumRes = JSON.parse(JSON.stringify(run(`api('records.create', { table: 'Members', record: ${JSON.stringify(Object.assign({}, memberData, { email: 'other@example.com' }))} })`)));
  assert.equal(dupeNumRes.ok, false, 'Duplicate memberNumber was rejected');
  assert.equal(dupeNumRes.error.code, 'VALIDATION');

  // Formula injection defense
  const injectionRecord = {
    memberNumber: 'M-9999',
    name: '=cmd|/C calc!A0',
    email: 'hacker@example.com',
    plan: 'Standard',
    status: 'Active',
    joinedDate: '2026-01-15',
    renewalDate: '2027-01-15',
    fee: 50
  };
  const injRes = JSON.parse(JSON.stringify(run(`api('records.create', { table: 'Members', record: ${JSON.stringify(injectionRecord)} })`)));
  assert.equal(injRes.ok, true);
  const memberSheet = run("getSpreadsheet_().getSheetByName('Members')");
  const formulas = memberSheet.getRange(3, 1, 1, memberSheet.getLastColumn()).getFormulas();
  const nameCol = memberSheet.getRange(1, 1, 1, memberSheet.getLastColumn()).getValues()[0].indexOf('name');
  assert.equal(formulas[0][nameCol], '', 'Formula injection payload must not become an active formula');

  // 5. Payments and renewal tracking
  const paymentRecord = {
    customerId: memberId,
    customerName: 'Alice Smith',
    customerEmail: 'alice@example.com',
    amount: 150,
    plan: 'Premium',
    status: 'Paid',
    paidAt: new Date().toISOString(),
    dueDate: '2026-10-22',
    method: 'Card'
  };
  const payRes = JSON.parse(JSON.stringify(run(`api('records.create', { table: 'Payments', record: ${JSON.stringify(paymentRecord)} })`)));
  assert.equal(payRes.ok, true, 'Payment recorded');

  // 6. Deterministic KPI calculations
  const kpiRes = JSON.parse(JSON.stringify(run("api('dashboard.kpis', { range: '30d' })")));
  assert.equal(kpiRes.ok, true, 'dashboard.kpis returned ok');
  assert.equal(kpiRes.data.kpis.collected, 150, 'Deterministic collected sum calculated accurately in code');
  assert.ok(kpiRes.data.byPlan.some(p => p.plan === 'Premium' && p.amount === 150), 'Plan revenue accurately aggregated');

  // 7. Scheduled reporting & duplicate send prevention
  const scheduleRes = JSON.parse(JSON.stringify(run(`api('reports.schedule', {
    config: { dataset: 'Members', groupBy: 'plan', metric: 'count' },
    frequency: 'weekly',
    recipients: 'director@example.com'
  })`)));
  assert.equal(scheduleRes.ok, true, 'Report scheduled');
  assert.ok(scheduleRes.data.id);

  // Direct report execution
  const runReportRes = JSON.parse(JSON.stringify(run(`api('reports.run', { dataset: 'Members', groupBy: 'plan', metric: 'count' })`)));
  assert.equal(runReportRes.ok, true);
  assert.deepEqual(runReportRes.data.columns, ['plan', 'count']);
  assert.ok(runReportRes.data.rows.length >= 1);

  // Set nextRunAt to the past to simulate due trigger execution
  run(`Db.setFields('ReportSchedules', '${scheduleRes.data.id}', { nextRunAt: new Date(Date.now() - 60000) })`);
  const sentCount1 = run('AnalyticsModule.runDue_()');
  assert.equal(sentCount1, 1, 'First run due sends 1 scheduled report');

  // Immediate second run should send 0 (nextRunAt has advanced to next week)
  const sentCount2 = run('AnalyticsModule.runDue_()');
  assert.equal(sentCount2, 0, 'Duplicate immediate run sends 0 reports (idempotent)');

  // 8. Governed AI Assistant safeguards
  // Missing API key must yield CONFIG error, never hallucinated text
  const aiChatRes = JSON.parse(JSON.stringify(run("api('ai.chat', { message: 'How many active members?' })")));
  assert.equal(aiChatRes.ok, false);
  assert.equal(aiChatRes.error.code, 'CONFIG', 'Missing ANTHROPIC_API_KEY returns clear CONFIG error');

  // AI Tool Dispatch: allowlisted table query
  const allowlistCtx = { email: 'ai-agent@local', role: 'viewer', tables: { Members: { read: true, write: false } } };
  const queryToolRes = JSON.parse(JSON.stringify(run(`AiTools.dispatch('query_records', { table: 'Members' }, ${JSON.stringify(allowlistCtx)})`)));
  assert.equal(queryToolRes.success, true);
  assert.ok(queryToolRes.data.rows.length >= 1);

  // AI Tool Dispatch: unauthorized table access rejected
  const secretToolRes = JSON.parse(JSON.stringify(run(`AiTools.dispatch('query_records', { table: '_Users' }, ${JSON.stringify(allowlistCtx)})`)));
  assert.equal(secretToolRes.success, false);
  assert.equal(secretToolRes.code, 'FORBIDDEN', 'Access to non-allowlisted table _Users is strictly rejected');

  // AI Tool Dispatch: write operation without permission rejected
  const writeToolRes = JSON.parse(JSON.stringify(run(`AiTools.dispatch('create_record', { table: 'Members', record: { name: 'Bob' } }, ${JSON.stringify(allowlistCtx)})`)));
  assert.equal(writeToolRes.success, false);
  assert.equal(writeToolRes.code, 'FORBIDDEN', 'Write operation on read-only table rejected');
});

// 9. Multi-viewport Responsive Layout Verification
const HAS_BROWSER = !!findBrowser();
const browserOpts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found', timeout: 120000 };

test('Multi-viewport responsive rendering across declared viewports (320px to 1920px)', browserOpts, async () => {
  const browser = await launch();
  try {
    const viewports = [
      { width: 320, height: 700, label: 'compact mobile' },
      { width: 390, height: 844, label: 'standard mobile' },
      { width: 430, height: 932, label: 'large mobile' },
      { width: 768, height: 1024, label: 'tablet portrait' },
      { width: 1366, height: 768, label: 'laptop baseline' },
      { width: 1920, height: 1080, label: 'desktop monitor' }
    ];

    const testMockups = [
      'mockups/dashboards/dashboard-kpi.html',
      'mockups/tables/crud-data-table.html',
      'mockups/forms/multi-step-form.html',
      'mockups/reports/report-builder.html',
      'mockups/business/ai-copilot.html'
    ];

    for (const vp of viewports) {
      const page = await browser.newPage({ width: vp.width, height: vp.height, mobile: vp.width < 600 });
      for (const m of testMockups) {
        page.errors.length = 0;
        const targetUrl = fileUrl(path.join(ROOT, m));
        await page.goto(targetUrl, 1000);
        const overflow = await page.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
        assert.ok(overflow <= 0, `${m} at ${vp.width}x${vp.height} (${vp.label}) has horizontal overflow: ${overflow}px`);
        assert.equal(page.errors.length, 0, `${m} at ${vp.width}x${vp.height} had console errors: ${page.errors.join('; ')}`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
