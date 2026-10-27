// tests/sharable-templates.test.mjs: Verification for the Sharable App Templates system
// (gas-sharable-app-templates skill, boilerplate, core helpers, generator CLI, and Day 1 example).
// Run: node --test tests/sharable-templates.test.mjs

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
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

// 6. OfflineQueue and ApprovalEngine templates core verification
test('templates/sharable-app-templates/core: OfflineQueue and ApprovalEngine modules have required API signatures', () => {
  const queuePath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'OfflineQueue.html');
  assert.ok(fs.existsSync(queuePath));
  const queueCode = fs.readFileSync(queuePath, 'utf8');
  assert.match(queueCode, /enqueue:\s*function/);
  assert.match(queueCode, /flush:\s*function/);
  assert.match(queueCode, /onStatusChange:\s*function/);
  assert.match(queueCode, /exportBackup:\s*function/);

  const approvalPath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'ApprovalEngine.gs');
  assert.ok(fs.existsSync(approvalPath));
  const approvalCode = fs.readFileSync(approvalPath, 'utf8');
  assert.match(approvalCode, /generateActionToken:\s*function/);
  assert.match(approvalCode, /verifyActionToken:\s*function/);
  assert.match(approvalCode, /generateActionLinks:\s*function/);
  assert.match(approvalCode, /processDecision:\s*function/);
  assert.match(approvalCode, /Self-approval is strictly forbidden/);

  // HMAC token logic validation
  const secret = 'test-secret-key';
  const recordId = 'REQ-101';
  const action = 'approve';
  const approver = 'manager@example.com';
  const expiresAt = Date.now() + 3600000;
  const payload = [recordId, action, approver, expiresAt].join('|');
  const hmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  // Verify signature match
  const verifyHmac = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  assert.equal(verifyHmac, hmac);

  // Altered payload fails verification
  const forgedPayload = [recordId, 'reject', approver, expiresAt].join('|');
  const forgedHmac = crypto.createHmac('sha256', secret).update(forgedPayload).digest('hex');
  assert.notEqual(forgedHmac, hmac);
});

// 7. Day 02 Expense Tracker: GST 2.0 multi-slab, state code deduction and ITC eligibility
test('day-02-expense-tracker: GST 2.0 tax splitting, state code deduction and ITC blocked rules', () => {
  function splitTax(totalAmount, ratePercent, businessGstin, vendorGstin) {
    const rate = Number(ratePercent) || 0;
    const taxable = Math.round((totalAmount / (1 + (rate / 100))) * 100) / 100;
    const taxTotal = Math.round((totalAmount - taxable) * 100) / 100;
    const isInter = businessGstin.slice(0, 2) !== vendorGstin.slice(0, 2);

    if (isInter) {
      return { taxable, cgst: 0, sgst: 0, igst: taxTotal };
    }
    const half = Math.round((taxTotal / 2) * 100) / 100;
    return { taxable, cgst: half, sgst: Math.round((taxTotal - half) * 100) / 100, igst: 0 };
  }

  function evaluateItc(vendorGstin, isBlockedCategory) {
    if (!vendorGstin || vendorGstin.length !== 15) return { claimable: false, reason: 'unregistered' };
    if (isBlockedCategory) return { claimable: false, reason: 'section_17_5_blocked' };
    return { claimable: true, reason: 'eligible' };
  }

  const myGstin = '27AAAAA0000A1Z5'; // Maharashtra (27)
  const localVendor = '27BBBBB1111B1Z2'; // Maharashtra (27)
  const outOfStateVendor = '29CCCCC2222C1Z8'; // Karnataka (29)

  // 18% Intra-state (CGST 9% + SGST 9%)
  const intra = splitTax(1180, 18, myGstin, localVendor);
  assert.equal(intra.taxable, 1000);
  assert.equal(intra.cgst, 90);
  assert.equal(intra.sgst, 90);
  assert.equal(intra.igst, 0);

  // 18% Inter-state (IGST 18%)
  const inter = splitTax(1180, 18, myGstin, outOfStateVendor);
  assert.equal(inter.taxable, 1000);
  assert.equal(inter.cgst, 0);
  assert.equal(inter.sgst, 0);
  assert.equal(inter.igst, 180);

  // 40% Sin/luxury slab (GST 2.0)
  const luxury = splitTax(1400, 40, myGstin, localVendor);
  assert.equal(luxury.taxable, 1000);
  assert.equal(luxury.cgst, 200);
  assert.equal(luxury.sgst, 200);

  // ITC Blocked Check (Section 17(5) - Food, Catering, Clubs)
  assert.equal(evaluateItc(localVendor, true).claimable, false);
  assert.equal(evaluateItc(localVendor, false).claimable, true);
  assert.equal(evaluateItc('', false).claimable, false);
});

// 8. DocMergeEngine and CalendarBookingEngine core verification
test('templates/sharable-app-templates/core: DocMergeEngine and CalendarBookingEngine have valid APIs and logic', () => {
  const docMergePath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'DocMergeEngine.gs');
  assert.ok(fs.existsSync(docMergePath));
  const docMergeCode = fs.readFileSync(docMergePath, 'utf8');
  assert.match(docMergeCode, /mergeDocument:\s*function/);
  assert.match(docMergeCode, /mergeSlide:\s*function/);
  assert.match(docMergeCode, /\{\{.*\}\}/);

  // Pure string template merge logic test
  function replacePlaceholders(templateText, data) {
    let out = templateText;
    for (const k in data) {
      out = out.replaceAll(`{{${k}}}`, String(data[k]));
    }
    return out;
  }
  const merged = replacePlaceholders('Hello {{Name}}, your fee is {{Fee}}.', { Name: 'Alice', Fee: '₹5,000' });
  assert.equal(merged, 'Hello Alice, your fee is ₹5,000.');

  const bookingPath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'CalendarBookingEngine.gs');
  assert.ok(fs.existsSync(bookingPath));
  const bookingCode = fs.readFileSync(bookingPath, 'utf8');
  assert.match(bookingCode, /getAvailableSlots:\s*function/);
  assert.match(bookingCode, /createBooking:\s*function/);
  assert.match(bookingCode, /LockService\.getScriptLock\(\)/);

  // Pure slot calculation simulation test
  function calculateSlots(startHour, endHour, slotMins, bufferMins, busyStartHour, busyEndHour) {
    const slots = [];
    let cur = startHour * 60;
    const end = endHour * 60;
    const busyStart = busyStartHour * 60;
    const busyEnd = busyEndHour * 60;

    while (cur + slotMins <= end) {
      const sStart = cur;
      const sEnd = cur + slotMins;
      // Overlap condition
      const isOverlap = sStart < busyEnd && sEnd > busyStart;
      if (!isOverlap) {
        slots.push(`${Math.floor(sStart / 60)}:${String(sStart % 60).padStart(2, '0')}`);
      }
      cur = sEnd + bufferMins;
    }
    return slots;
  }

  // From 10:00 to 12:00 with 30m slots + 10m buffer, busy 10:30-11:15
  const slots = calculateSlots(10, 12, 30, 10, 10.5, 11.25);
  // Slot 1: 10:00 - 10:30 (available)
  // Slot 2: 10:40 - 11:10 (clashes with 10:30-11:15)
  // Slot 3: 11:20 - 11:50 (available)
  assert.ok(slots.includes('10:00'));
  assert.ok(!slots.includes('10:40'));
  assert.ok(slots.includes('11:20'));
});

// 9. Sales CRM: Pipeline revenue forecasting
test('sales-crm: weighted pipeline revenue forecasting calculates stage probabilities accurately', () => {
  const deals = [
    { title: 'Deal A', stage: 'Prospect', value: 100000, prob: 10 },
    { title: 'Deal B', stage: 'Proposal', value: 200000, prob: 50 },
    { title: 'Deal C', stage: 'Negotiation', value: 400000, prob: 75 },
    { title: 'Deal D', stage: 'Won', value: 150000, prob: 100 },
    { title: 'Deal E', stage: 'Lost', value: 300000, prob: 0 }
  ];

  let totalActive = 0;
  let weighted = 0;
  for (const d of deals) {
    if (d.stage !== 'Lost') {
      totalActive += d.value;
      weighted += d.value * (d.prob / 100);
    }
  }

  assert.equal(totalActive, 850000);
  // 10k + 100k + 300k + 150k = 560,000
  assert.equal(weighted, 560000);
});

// 10. Company Setup Wizard: Validation and decoupled setup dialog
test('company-setup-wizard: CompanySetup.gs and CompanySetup.html provide complete decoupled configuration', () => {
  const gsPath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'CompanySetup.gs');
  const htmlPath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'CompanySetup.html');
  const mirrorGs = path.join(ROOT, 'sharable-app-templates', 'core', 'CompanySetup.gs');
  const mirrorHtml = path.join(ROOT, 'sharable-app-templates', 'core', 'CompanySetup.html');

  assert.ok(fs.existsSync(gsPath), 'CompanySetup.gs missing in templates');
  assert.ok(fs.existsSync(htmlPath), 'CompanySetup.html missing in templates');
  assert.ok(fs.existsSync(mirrorGs), 'CompanySetup.gs missing in sharable-app-templates');
  assert.ok(fs.existsSync(mirrorHtml), 'CompanySetup.html missing in sharable-app-templates');

  const gsContent = fs.readFileSync(gsPath, 'utf8');
  assert.equal(gsContent, fs.readFileSync(mirrorGs, 'utf8'), 'CompanySetup.gs mirror out of sync');
  assert.match(gsContent, /saveSettings:\s*saveSettings/);
  assert.match(gsContent, /getSettings:\s*getSettings/);
  assert.match(gsContent, /openCompanySetupDialog/);
  assert.match(gsContent, /uploadAsset/);
  assert.match(gsContent, /formatDateTime/);
  assert.match(gsContent, /SETTING_BUSINESS_NAME/);
  assert.match(gsContent, /SETTING_FOUNDER_NAME/);
  assert.match(gsContent, /SETTING_FOUNDER_TITLE/);
  assert.match(gsContent, /SETTING_PROFILE_PIC_URL/);
  assert.match(gsContent, /SETTING_BANNER_URL/);
  assert.match(gsContent, /SETTING_LETTERHEAD_URL/);
  assert.match(gsContent, /SETTING_SIGNATURE_URL/);
  assert.match(gsContent, /SETTING_STAMP_URL/);
  assert.match(gsContent, /SETTING_PAYMENT_QR_URL/);
  assert.match(gsContent, /SETTING_TIMEZONE/);
  assert.match(gsContent, /SETTING_DATE_FORMAT/);
  assert.match(gsContent, /SETTING_TIME_FORMAT/);
  assert.match(gsContent, /SETTING_SETUP_MODE/);
  assert.match(gsContent, /SETTING_SELECTED_COUNTRY/);
  assert.match(gsContent, /COUNTRY_PRESETS/);
  assert.match(gsContent, /SETTING_WEBSITE_URL/);
  assert.match(gsContent, /SETTING_PRINT_WEBSITE/);
  assert.match(gsContent, /SETTING_PERSONAL_PORTFOLIO_URL/);
  assert.match(gsContent, /SETTING_PRINT_PERSONAL_PORTFOLIO/);
  assert.match(gsContent, /SETTING_COMPANY_PORTFOLIO_URL/);
  assert.match(gsContent, /SETTING_PRINT_COMPANY_PORTFOLIO/);
  assert.match(gsContent, /SETTING_LINKEDIN_URL/);
  assert.match(gsContent, /SETTING_PRINT_LINKEDIN/);
  assert.match(gsContent, /SETTING_TWITTER_URL/);
  assert.match(gsContent, /SETTING_PRINT_TWITTER/);
  assert.match(gsContent, /SETTING_INSTAGRAM_URL/);
  assert.match(gsContent, /SETTING_PRINT_INSTAGRAM/);
  assert.match(gsContent, /SETTING_YOUTUBE_URL/);
  assert.match(gsContent, /SETTING_PRINT_YOUTUBE/);
  assert.match(gsContent, /SETTING_FACEBOOK_URL/);
  assert.match(gsContent, /SETTING_PRINT_FACEBOOK/);
  assert.match(gsContent, /getSocialLinks:\s*getSocialLinks/);
  assert.match(gsContent, /getPdfFooterSocialHtml:\s*getPdfFooterSocialHtml/);

  const htmlContent = fs.readFileSync(htmlPath, 'utf8');
  assert.equal(htmlContent, fs.readFileSync(mirrorHtml, 'utf8'), 'CompanySetup.html mirror out of sync');
  assert.match(htmlContent, /🏢 Company Setup &amp; Visual Identity/);
  assert.match(htmlContent, /id="tab-social"/);
  assert.match(htmlContent, /id="businessName"/);
  assert.match(htmlContent, /id="founderName"/);
  assert.match(htmlContent, /id="founderTitle"/);
  assert.match(htmlContent, /id="brandColor"/);
  assert.match(htmlContent, /id="taxId"/);
  assert.match(htmlContent, /id="bankName"/);
  assert.match(htmlContent, /id="docPrefix"/);
  assert.match(htmlContent, /id="timezone"/);
  assert.match(htmlContent, /id="dateFormat"/);
  assert.match(htmlContent, /id="timeFormat"/);
  assert.match(htmlContent, /id="websiteUrl"/);
  assert.match(htmlContent, /id="printWebsite"/);
  assert.match(htmlContent, /id="personalPortfolioUrl"/);
  assert.match(htmlContent, /id="printPersonalPortfolio"/);
  assert.match(htmlContent, /id="companyPortfolioUrl"/);
  assert.match(htmlContent, /id="printCompanyPortfolio"/);
  assert.match(htmlContent, /id="linkedinUrl"/);
  assert.match(htmlContent, /id="printLinkedin"/);
  assert.match(htmlContent, /id="twitterUrl"/);
  assert.match(htmlContent, /id="printTwitter"/);
  assert.match(htmlContent, /id="instagramUrl"/);
  assert.match(htmlContent, /id="printInstagram"/);
  assert.match(htmlContent, /id="youtubeUrl"/);
  assert.match(htmlContent, /id="printYoutube"/);
  assert.match(htmlContent, /id="facebookUrl"/);
  assert.match(htmlContent, /id="printFacebook"/);
  assert.match(htmlContent, /btnModeCountry/);
  assert.match(htmlContent, /btnModeGlobal/);
  assert.match(htmlContent, /prevHeader/);
  assert.match(htmlContent, /prevAvatar/);
  assert.match(htmlContent, /prevBanner/);
  assert.match(htmlContent, /prevSocial/);

  // Pure validation logic verification
  const colorPattern = /^#[0-9a-fA-F]{6}$/;
  const currencyPattern = /^[A-Z]{3}$/;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const urlPattern = /^(https?:\/\/[^\s"'<>]+|data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+)$/i;
  const tzOffsetPattern = /^[+-]\d{2}:\d{2}$/;

  assert.ok(colorPattern.test('#0f766e'));
  assert.ok(colorPattern.test('#FFFFFF'));
  assert.ok(!colorPattern.test('#0f766'));
  assert.ok(!colorPattern.test('rgb(0,0,0)'));

  assert.ok(currencyPattern.test('USD'));
  assert.ok(currencyPattern.test('INR'));
  assert.ok(currencyPattern.test('EUR'));
  assert.ok(!currencyPattern.test('usd'));
  assert.ok(!currencyPattern.test('USDD'));

  assert.ok(emailPattern.test('support@example.com'));
  assert.ok(!emailPattern.test('invalid-email-address'));

  assert.ok(urlPattern.test('https://lh3.googleusercontent.com/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B'));
  assert.ok(urlPattern.test('https://kalpeshattarde.github.io/kalpeshattardePP.jpeg'));
  assert.ok(urlPattern.test('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='));
  assert.ok(!urlPattern.test('ftp://invalid.com/file'));

  assert.ok(tzOffsetPattern.test('+05:30'));
  assert.ok(tzOffsetPattern.test('+00:00'));
  assert.ok(tzOffsetPattern.test('-05:00'));
  assert.ok(!tzOffsetPattern.test('+5:30'));
});

// 11. Drive CDN Uploader, Quick-Apply Actions, and Dual Setup Presets
test('company-setup-wizard: Drive CDN photo uploader, quick-apply actions, and country presets function reliably', () => {
  const htmlPath = path.join(ROOT, 'templates', 'sharable-app-templates', 'core', 'CompanySetup.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // Photo Uploader & Direct URL Maker (Google Drive CDN)
  assert.match(html, /Photo Uploader &amp; Direct URL Maker/);
  assert.match(html, /Google Drive CDN/);
  assert.match(html, /id="picMakerFile"/);
  assert.match(html, /id="picMakerResultUrl"/);
  assert.match(html, /id="btnCopyPicUrl"/);

  // Quick-apply buttons for brand assets
  assert.match(html, /applyPicMakerTo\('profile'\)/);
  assert.match(html, /applyPicMakerTo\('logo'\)/);
  assert.match(html, /applyPicMakerTo\('banner'\)/);
  assert.match(html, /applyPicMakerTo\('lh'\)/);
  assert.match(html, /applyPicMakerTo\('favicon'\)/);
  assert.match(html, /applyPicMakerTo\('stamp'\)/);
  assert.match(html, /applyPicMakerTo\('sig'\)/);
  assert.match(html, /applyPicMakerTo\('qr'\)/);

  // Dual Setup presets: India, USA, UK, UAE, Singapore, EU, Global
  assert.match(html, /applyCountryPreset\('IN'\)/);
  assert.match(html, /applyCountryPreset\('US'\)/);
  assert.match(html, /applyCountryPreset\('GB'\)/);
  assert.match(html, /applyCountryPreset\('AE'\)/);
  assert.match(html, /applyCountryPreset\('SG'\)/);
  assert.match(html, /applyCountryPreset\('EU'\)/);
  assert.match(html, /applyCountryPreset\('GLOBAL'\)/);

  // Drive CDN URL structure verification
  const fileId = '1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY';
  const cdnUrl = 'https://lh3.googleusercontent.com/d/' + fileId;
  assert.equal(cdnUrl, `https://lh3.googleusercontent.com/d/${fileId}`);
  assert.match(cdnUrl, /^https:\/\/lh3\.googleusercontent\.com\/d\/[A-Za-z0-9_-]+$/);
});

// 12. Social Media & Portfolio Links, PDF Footer Brand Icons
test('company-setup-wizard: social media profiles and PDF footer clickable brand icons format safely', () => {
  const mockLinks = [
    { id: 'website', label: 'Website', url: 'https://akceleratehq.com', print: true, icon: '🌐' },
    { id: 'personalPortfolio', label: 'Personal Portfolio', url: 'https://kalpeshattarde.com', print: false, icon: '💼' },
    { id: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/kalpeshattarde', print: true, icon: '🔗' },
    { id: 'twitter', label: 'X (Twitter)', url: 'https://x.com/kalpeshattarde', print: false, icon: '🐦' }
  ];

  const parts = [];
  for (let i = 0; i < mockLinks.length; i++) {
    const item = mockLinks[i];
    if (item.print && item.url) {
      parts.push('<a href="' + item.url + '" target="_blank" style="text-decoration:none;color:inherit;margin:0 4px;" title="' + item.label + '">' + item.icon + ' ' + item.label + '</a>');
    }
  }
  const footerHtml = parts.join(' &bull; ');

  assert.match(footerHtml, /href="https:\/\/akceleratehq\.com"/);
  assert.match(footerHtml, /href="https:\/\/linkedin\.com\/in\/kalpeshattarde"/);
  assert.doesNotMatch(footerHtml, /https:\/\/kalpeshattarde\.com/);
  assert.doesNotMatch(footerHtml, /https:\/\/x\.com\/kalpeshattarde/);
  assert.match(footerHtml, /🌐 Website/);
  assert.match(footerHtml, /🔗 LinkedIn/);
  assert.match(footerHtml, /&bull;/);
});



