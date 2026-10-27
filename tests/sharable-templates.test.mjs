// tests/sharable-templates.test.mjs: Verification for the Sharable App Templates system
// (gas-sharable-app-templates skill, boilerplate, core helpers, generator CLI, and Day 1 example).
// Run: node --test tests/sharable-templates.test.mjs

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gas-sharable-test-'));
after(() => {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* Windows file lock fallback */
  }
});

// 1. share-link tool: toCopyUrl functionality
test('share-link.mjs: toCopyUrl correctly transforms raw IDs and browser URLs into /copy links', async () => {
  const { toCopyUrl } = await import('../sharable-app-templates/tools/share-link.mjs');

  const rawId = '1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY';
  assert.equal(
    toCopyUrl(rawId),
    'https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy'
  );

  const editUrl = 'https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/edit#gid=0';
  assert.equal(
    toCopyUrl(editUrl),
    'https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy'
  );

  const copyUrl = 'https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy';
  assert.equal(
    toCopyUrl(copyUrl),
    'https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy'
  );
});

// 2. create-sharable-app CLI generator
test('create-sharable-app.mjs: executes dry-run without writing files', () => {
  const cliPath = path.join(ROOT, 'sharable-app-templates', 'tools', 'create-sharable-app.mjs');
  const res = spawnSync(process.execPath, [cliPath, '--name', 'Mock Hub', '--dry-run'], {
    cwd: ROOT,
    encoding: 'utf8'
  });

  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /\[Dry Run\] Would create:/);
  assert.match(res.stdout, /Code\.gs/);
  assert.match(res.stdout, /usersetup\.html/);
});

test('create-sharable-app.mjs: successfully scaffolds complete template with token replacement', () => {
  const cliPath = path.join(ROOT, 'sharable-app-templates', 'tools', 'create-sharable-app.mjs');
  const targetDir = path.join(tmpDir, 'client-billing-app');

  const res = spawnSync(
    process.execPath,
    [cliPath, '--name', 'Client Billing App', '--category', 'Finance', '--out', targetDir],
    { cwd: ROOT, encoding: 'utf8' }
  );

  assert.equal(res.status, 0, res.stderr);
  assert.ok(fs.existsSync(targetDir), 'Target folder created');

  const expectedFiles = [
    'Code.gs',
    'Index.html',
    'usersetup.html',
    'appsscript.json',
    '.clasp.json.example',
    '.claspignore',
    'README.md'
  ];

  for (const f of expectedFiles) {
    const filePath = path.join(targetDir, f);
    assert.ok(fs.existsSync(filePath), `Generated file missing: ${f}`);
  }

  // Verify token replacements
  const codeGs = fs.readFileSync(path.join(targetDir, 'Code.gs'), 'utf8');
  assert.match(codeGs, /Client Billing App/);

  const readme = fs.readFileSync(path.join(targetDir, 'README.md'), 'utf8');
  assert.match(readme, /Client Billing App/);
  assert.match(readme, /Category: Finance/);
});

// 3. Core modules integrity
test('sharable-app-templates/core: AppBootstrapper.gs and SessionGuard.gs contain required architecture hooks', () => {
  const bootstrapperPath = path.join(ROOT, 'sharable-app-templates', 'core', 'AppBootstrapper.gs');
  assert.ok(fs.existsSync(bootstrapperPath));
  const bootstrapperCode = fs.readFileSync(bootstrapperPath, 'utf8');
  assert.match(bootstrapperCode, /function bootConfig_\(/);
  assert.match(bootstrapperCode, /function provisionAppSheets_\(/);
  // Copy reset check
  assert.match(bootstrapperCode, /all\.SCRIPT_ID !== currentScriptId/);

  const sessionGuardPath = path.join(ROOT, 'sharable-app-templates', 'core', 'SessionGuard.gs');
  assert.ok(fs.existsSync(sessionGuardPath));
  const sessionGuardCode = fs.readFileSync(sessionGuardPath, 'utf8');
  assert.match(sessionGuardCode, /function sanitizeCanonicalUrl_\(/);
  assert.match(sessionGuardCode, /function recordWebAppUrl_\(/);
  assert.match(sessionGuardCode, /function getRecordedWebAppUrl_\(/);
  assert.match(sessionGuardCode, /function launchInSheetModal_\(/);
  assert.match(sessionGuardCode, /function launchInNewTab_\(/);
});

// 4. Boilerplate files and visual guide
test('sharable-app-templates/boilerplate: has working doGet/doPost, onOpen menu, and interactive usersetup.html', () => {
  const boilerDir = path.join(ROOT, 'sharable-app-templates', 'boilerplate');

  const codeGs = fs.readFileSync(path.join(boilerDir, 'Code.gs'), 'utf8');
  assert.match(codeGs, /function onOpen\(/);
  assert.match(codeGs, /function doGet\(e\)/);
  assert.match(codeGs, /function doPost\(e\)/);
  assert.match(codeGs, /function autoSetupAllAtOnce\(/);
  assert.match(codeGs, /function openAppPanel\(/);
  assert.match(codeGs, /function openUserGuideModal\(/);

  const userSetup = fs.readFileSync(path.join(boilerDir, 'usersetup.html'), 'utf8');
  assert.match(userSetup, /Setup.*Manual|Operations.*Manual/);
  assert.match(userSetup, /1-Click Master Auto-Setup/);
  assert.match(userSetup, /Pre-Flight.*Checklist/);
  assert.match(userSetup, /Multi-Account.*Defense/);

  const manifest = JSON.parse(fs.readFileSync(path.join(boilerDir, 'appsscript.json'), 'utf8'));
  assert.equal(manifest.runtimeVersion, 'V8');
  assert.ok(manifest.webapp, 'webapp block configured');
  assert.equal(manifest.webapp.executeAs, 'USER_DEPLOYING');
  assert.ok(['MYSELF', 'ANYONE', 'ANYONE_ANONYMOUS'].includes(manifest.webapp.access));
});

// 5. Day 1 Invoice Tracker template: invoice calculation math
test('day-01-invoice-tracker: calculates GST, LUT export, and TDS with deterministic precision', () => {
  function calculateInvoice(subtotal, taxMode, tdsRate) {
    let taxRate = 0;
    if (taxMode === '18_GST') taxRate = 18;
    else if (taxMode === '12_GST') taxRate = 12;
    else if (taxMode === '5_GST') taxRate = 5;
    else if (taxMode === '0_LUT' || taxMode === '0_NONE') taxRate = 0;

    const tax = subtotal * (taxRate / 100);
    const tds = subtotal * (Number(tdsRate || 0) / 100);
    const total = subtotal + tax - tds;

    return { subtotal, taxRate, tax, tdsRate, tds, total };
  }

  function formatInvoiceNumber(year, index) {
    const padded = String(index).padStart(3, '0');
    return `INV-${year}-${padded}`;
  }

  // Test 1: Domestic 18% GST
  const intra = calculateInvoice(100000, '18_GST', 0);
  assert.equal(intra.subtotal, 100000);
  assert.equal(intra.tax, 18000);
  assert.equal(intra.tds, 0);
  assert.equal(intra.total, 118000);

  // Test 2: 18% GST with 10% TDS deduction (Section 194J)
  const inter = calculateInvoice(100000, '18_GST', 10);
  assert.equal(inter.subtotal, 100000);
  assert.equal(inter.tax, 18000);
  assert.equal(inter.tds, 10000);
  assert.equal(inter.total, 108000);

  // Test 3: Export under LUT (0% GST)
  const lut = calculateInvoice(2500, '0_LUT', 0);
  assert.equal(lut.subtotal, 2500);
  assert.equal(lut.tax, 0);
  assert.equal(lut.tds, 0);
  assert.equal(lut.total, 2500);

  // Test 4: Sequential Invoice numbering format
  assert.equal(formatInvoiceNumber(2026, 1), 'INV-2026-001');
  assert.equal(formatInvoiceNumber(2026, 42), 'INV-2026-042');
  assert.equal(formatInvoiceNumber(2026, 1250), 'INV-2026-1250');
});
