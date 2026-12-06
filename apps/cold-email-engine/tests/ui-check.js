/**
 * ui-check.js — Drives the dashboard (WebApp.html) and the local portal in headless Chrome.
 *
 *   npm run test:ui        → screenshots in tests/screenshots/, non-zero exit on any console/page error
 *
 * The dashboard talks to the REAL engine code (src/*.gs) running on the in-memory
 * Google mocks, loaded with dist/AKcelerateHQ-Outreach-Sheet.xlsx and seeded with a realistic
 * campaign (sends, replies, bounces, a branch reply), so every status and panel is exercised.
 */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const puppeteer = require('puppeteer-core');
const { createGasEnvironment, MockSheet } = require('./gas-mock');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));

function seededEnvironment() {
  const file = path.join(ROOT, 'dist', 'AKcelerateHQ-Outreach-Sheet.xlsx');
  if (!fs.existsSync(file)) throw new Error('Run "npm run build:sheet" first.');
  const rows = XLSX.utils.sheet_to_json(XLSX.readFile(file).Sheets['Master Leads'], { header: 1, defval: '' });
  const env = createGasEnvironment();
  env.ss.sheets.push(new MockSheet('Master Leads', rows, rows[0].length));
  env.exec('setupDatabase_()');

  const api = (a, p) => {
    const r = env.api(a, p);
    if (!r.success) throw new Error(a + ': ' + r.error);
    return JSON.parse(JSON.stringify(r.data));
  };
  const sheet = env.ss.getSheetByName('Master Leads');
  const col = h => sheet.data[0].indexOf(h);
  const rowOf = id => sheet.data.find(r => r[0] === id);
  const setSettingValue = (k, v) => { env.ss.getSheetByName('Settings').data.find(r => r[0] === k)[1] = v; };

  setSettingValue('TEST_MODE', 'FALSE');
  setSettingValue('SEND_WINDOW_START', '00:00');
  setSettingValue('SEND_WINDOW_END', '23:59');
  api('sendBatch', { batchSize: 60 });
  const sent = sheet.data.filter(r => r[col('Email Status')] === 'SENT_E1').map(r => r[0]);
  sent.slice(0, 30).forEach(id => { rowOf(id)[col('Last Contact Date')] = new Date(Date.now() - 4 * 86400000); });
  api('runFollowUps');

  const reply = (id, from, body, subject) => env.mailbox.injectReply(rowOf(id)[col('Gmail Thread ID')], {
    from: from || rowOf(id)[col('Send To Email')], subject: subject || 'Re: hello', body: body, date: new Date(Date.now() - Math.random() * 3600000)
  });
  reply(sent[0], null, 'Sounds interesting. Can we talk Thursday 3pm? My number is 98200 12345.');
  reply(sent[1], null, 'Not interested, thanks.');
  reply(sent[2], null, 'Who gave you my email?');
  reply(sent[3], null, 'Please remove me from your list.');
  reply(sent[4], 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', 'Address not found', 'Delivery Status Notification (Failure)');
  reply(sent[5], null, 'Tell me more — how much does it cost?');
  reply(sent[6], null, 'I am out of office until Monday.', 'Automatic reply: hello');
  api('scanReplies');
  api('sendBranchReply', { leadId: sent[5], branchType: 'MORE' });
  setSettingValue('TEST_MODE', 'TRUE');
  return env;
}

const SHIM = `
  window.google = { script: { get run() {
    let ok = () => {}, fail = () => {};
    const runner = {
      withSuccessHandler(f) { ok = f; return runner; },
      withFailureHandler(f) { fail = f; return runner; },
      api(action, payload) {
        window.__gasApi(action, JSON.stringify(payload || {}))
          .then(r => new Promise(res => setTimeout(() => res(r), 250)))
          .then(r => ok(JSON.parse(r)), e => fail(e));
      }
    };
    return runner;
  } } };
  window.confirm = () => true;
`;

async function main() {
  if (!CHROME) throw new Error('Chrome or Edge not found.');
  fs.mkdirSync(SHOTS, { recursive: true });
  const env = seededEnvironment();
  const problems = [];
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

  async function openPage(url, viewport, setup) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) problems.push(url.split('/').pop() + ' console: ' + m.text()); });
    page.on('pageerror', e => problems.push(url.split('/').pop() + ' page error: ' + e.message));
    if (setup) await setup(page);
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    return page;
  }
  const shot = (page, name, full) => page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full });
  const settle = page => page.waitForFunction(() => !document.querySelector('#leadsBody .muted') ||
    !/Loading/.test(document.querySelector('#leadsBody').textContent), { timeout: 30000 }).then(() => new Promise(r => setTimeout(r, 700)));

  const dashSetup = async page => {
    await page.exposeFunction('__gasApi', (action, payload) => JSON.stringify(env.api(action, JSON.parse(payload))));
    await page.evaluateOnNewDocument(SHIM);
  };
  const dashUrl = 'file:///' + path.join(ROOT, 'src', 'WebApp.html').replace(/\\/g, '/');

  // Desktop, dark
  let page = await openPage(dashUrl, { width: 1440, height: 1000 }, dashSetup);
  await settle(page);
  await shot(page, '01-dashboard-dark', true);

  // Needs-action filter via KPI card, then the preview modal
  await page.click('.kpi-card[data-filter="NEEDS_ACTION"]');
  await settle(page);
  await shot(page, '02-needs-action');
  const preview = await page.$('#leadsBody button[data-action="preview"]');
  if (preview) {
    await preview.click();
    await page.waitForSelector('#modal.open', { timeout: 10000 });
    await new Promise(r => setTimeout(r, 300));
    await shot(page, '03-lead-modal');
    await page.click('#modalClose');
  } else {
    problems.push('No lead rows in Needs Action view');
  }

  // Light mode + a test-mode batch (exercises busy state + result line)
  await page.click('#themeBtn');
  await page.select('#statusFilter', 'ALL');
  await settle(page);
  await page.click('#sendBatchBtn');
  await page.waitForFunction(() => /Sent|Error/.test(document.getElementById('lastResult').textContent), { timeout: 30000 });
  await settle(page);
  await shot(page, '04-dashboard-light', true);

  // Controls: settings form, targeting chips, bulk selection, editing a lead's email, pause.
  const lastResult = async re => {
    try {
      await page.waitForFunction(r => new RegExp(r).test(document.getElementById('lastResult').textContent), { timeout: 20000 }, re.source);
    } catch (e) {
      problems.push('Expected ' + re + ' in the result line, got: ' + (await page.$eval('#lastResult', el => el.textContent)) +
        ' | toast: ' + (await page.$eval('#toast', el => el.textContent)));
    }
  };
  // Buttons are disabled while an action and its refresh run; wait for that before the next click.
  const idle = () => page.waitForFunction(() => !document.getElementById('sendBatchBtn').disabled, { timeout: 30000 });
  const settingFields = await page.$eval('#settingsForm [data-setting]', els => els.length);
  if (settingFields < 10) problems.push('Settings form shows only ' + settingFields + ' fields');
  await page.$eval('#settingsForm [data-setting="BUMP_DELAY_DAYS"]', el => { el.value = '4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.click('#settingsSaveBtn');
  await lastResult(/Settings saved: BUMP_DELAY_DAYS/);
  await idle();
  if ((await page.$$eval('#targetCountries input', els => els.length)) < 1) problems.push('Targeting shows no countries');

  const boxes = await page.$$('#leadsBody [data-select]');
  if (boxes.length < 2) {
    problems.push('Lead rows have no selection boxes');
  } else {
    await boxes[0].click();
    await boxes[1].click();
    const bar = await page.$eval('#bulkBar', el => (el.classList.contains('show') ? el.textContent : ''));
    if (!/2 selected/.test(bar)) problems.push('Bulk bar did not show "2 selected": ' + bar);
    await page.click('#bulkBar [data-bulk="dnc"]');
    await lastResult(/updated/);
    await idle();
  }

  await page.select('#statusFilter', 'READY');
  await settle(page);
  await page.click('#leadsBody button[data-action="preview"]');
  await page.waitForSelector('#modal.open', { timeout: 10000 });
  await page.click('#m-tabs [data-tab="e1"]');
  await page.click('[data-edit="start"]');
  await page.$eval('#editBody', el => { el.value = 'hi,\n\nedited in the ui check\n\nAlex'; });
  await page.click('[data-edit="save"]');
  await page.waitForFunction(() => /edited in the ui check/.test(document.getElementById('m-body').textContent), { timeout: 30000 });
  await shot(page, '09-edit-email');
  await page.click('#modalClose');
  await idle();

  // Daily digest: off by default (no timers), on and off again from the switch.
  if (env.triggers.length) problems.push('Triggers installed without being asked: ' + env.triggers.map(t => t.getHandlerFunction()).join(', '));
  await page.click('#dailySwitch');
  await lastResult(/Daily digest scheduled/);
  await idle();
  if (env.triggers.map(t => t.getHandlerFunction()).join() !== 'dailyAutomatedSweepAndNotify') problems.push('Daily switch did not schedule exactly the digest');
  await page.click('#dailySwitch');
  await lastResult(/Daily digest removed/);
  await idle();

  // AI Cold DM writer: connect in the panel, write one lead's DM from its Cold DM tab, then a 2-lead bulk run.
  env.ai.reply = () => 'hey, saw your business listed online. quick one: who replies to new buyer enquiries right now? i automate replies and quotes from one sheet. worth a quick chat?';
  await page.select('#aiProvider', 'anthropic');
  await page.$eval('#aiKey', (el, k) => { el.value = k; el.dispatchEvent(new Event('input', { bubbles: true })); }, env.ai.keys.anthropic);
  await page.click('#aiConnectBtn');
  await lastResult(/AI connected: Claude/);
  await idle();
  if (!/^CONNECTED$/.test(await page.$eval('#aiBadge', el => el.textContent))) problems.push('AI badge does not show CONNECTED');
  if ((await page.$eval('#aiKey', el => el.value)) !== '') problems.push('API key field was not cleared after connecting');
  if ((await page.content()).includes(env.ai.keys.anthropic)) problems.push('The API key is visible in the page');
  await page.click('#leadsBody button[data-action="preview"]');
  await page.waitForSelector('#modal.open', { timeout: 10000 });
  await page.click('#m-tabs [data-tab="dm"]');
  await page.click('[data-edit="ai"]');
  try {
    await page.waitForFunction(() => /Written by: AI: claude-opus-5-5/.test(document.getElementById('m-edit').textContent), { timeout: 30000 });
  } catch (e) {
    problems.push('Single-lead AI DM did not show as AI-written: ' + (await page.$eval('#toast', el => el.textContent)));
  }
  if (!/Alex, example\.com$/.test(await page.$eval('#m-body', el => el.textContent))) problems.push('AI DM is missing its signature');
  await shot(page, '11-ai-dm');
  await page.click('#modalClose');
  await idle();
  const aiBoxes = await page.$$('#leadsBody [data-select]');
  await aiBoxes[2].click();
  await aiBoxes[3].click();
  await page.click('#bulkBar [data-bulk="aiDm"]');
  await lastResult(/AI DMs: 2 written/);
  await idle();
  await page.evaluate(() => document.getElementById('aiPanel').scrollIntoView());
  await shot(page, '12-ai-panel');

  // AI reply + deal pipeline: draft an answer for a lead who replied, send it, then book the call with a value.
  env.ai.reply = () => 'hi,\n\nthanks for getting back to me. the pilot runs on your real workflow, so you see the time it saves before committing. ' +
    'what time works for a 15 minute call this week?';
  await page.select('#statusFilter', 'NEEDS_ACTION');
  await settle(page);
  const aiReplyBtn = await page.$('#leadsBody button[data-action="aiReplyOpen"]');
  if (!aiReplyBtn) {
    problems.push('No "AI reply" button on leads that need a reply');
  } else {
    await aiReplyBtn.click();
    await page.waitForSelector('#modal.open', { timeout: 10000 });
    await page.click('[data-edit="aiReply"]');
    try {
      await page.waitForFunction(() => /Alex Morgan/.test(document.getElementById('m-body').textContent), { timeout: 30000 });
    } catch (e) {
      problems.push('AI reply draft did not appear: ' + (await page.$eval('#toast', el => el.textContent)));
    }
    await shot(page, '13-ai-reply');
    await page.click('[data-edit="sendDraft"]');
    await lastResult(/Reply sent to/);
    await idle();
    await page.waitForSelector('#m-pipeline [data-stage="CALL_BOOKED"]', { timeout: 10000 });
    await page.$eval('#dealValue', el => { el.value = '75000'; });
    await page.click('#m-pipeline [data-stage="CALL_BOOKED"]');
    await lastResult(/CALL_BOOKED · value 75,000/);
    await idle();
    await page.waitForSelector('#m-pipeline [data-stage="CALL_BOOKED"].active', { timeout: 10000 })
      .catch(() => problems.push('Lead popup did not show the new stage'));
    await page.waitForFunction(() => document.getElementById('k-calls').textContent !== '0', { timeout: 20000 })
      .catch(() => problems.push('Calls Booked KPI did not update'));
    if (!/75,000 open/.test(await page.$eval('#k-pilots-label', el => el.textContent))) problems.push('Open deal value missing from the KPI cards');
    await shot(page, '14-pipeline');
    await page.click('#modalClose');
    await idle();
  }

  // Address check over the real data: one dead domain among the next READY leads gets set aside.
  await page.select('#statusFilter', 'READY');
  await settle(page);
  const firstReady = await page.$eval('#leadsBody tr:first-child .small.muted', el => el.textContent.split(' · ')[0]);
  const deadDomain = env.exec('emailDomain_(new LeadTable_().sendTo(new LeadTable_().findIndexById(' + JSON.stringify(firstReady) + ')))');
  if (deadDomain && !env.exec('isFreemailDomain_(' + JSON.stringify(deadDomain) + ')')) env.dns.domains[deadDomain] = 'NXDOMAIN';
  await page.click('#verifyBtn');
  await lastResult(/Address check: [\d,]+ leads checked/);
  await idle();
  if (deadDomain && !env.exec('isFreemailDomain_(' + JSON.stringify(deadDomain) + ')') &&
      !/set aside as INVALID_EMAIL/.test(await page.$eval('#lastResult', el => el.textContent))) problems.push('Address check did not set aside the dead domain');

  // WhatsApp: clicking a lead's WhatsApp link records the DM (navigation to wa.me is blocked here to stay offline).
  await page.select('#statusFilter', 'ALL');
  await settle(page);
  const waLead = await page.evaluate(() => {
    const a = document.querySelector('#leadsBody a[data-wa]');
    if (!a) return '';
    a.addEventListener('click', e => e.preventDefault());
    a.click();
    return a.dataset.wa;
  });
  if (!waLead) {
    problems.push('No WhatsApp link in the lead table');
  } else {
    await page.waitForFunction(id => new RegExp('WhatsApp DM #1 recorded for ' + id).test(document.getElementById('toast').textContent), { timeout: 20000 }, waLead)
      .catch(() => problems.push('WhatsApp click was not recorded'));
    await idle();
    if (Number(env.exec('new LeadTable_().column("dmCount")[new LeadTable_().findIndexById(' + JSON.stringify(waLead) + ')]')) !== 1) problems.push('DM Count not saved');
  }

  // Never-contact list: add a domain from the targeting panel.
  // (Earlier steps already put unsubscribes, bounces and Do Not Contact leads on the list automatically.)
  const listCount = async () => Number((await page.$eval('#supCount', el => el.textContent)).replace(/\D/g, ''));
  const countBefore = await listCount();
  await page.$eval('#supInput', el => { el.value = 'competitor.example\nnot valid'; });
  await page.click('#supAddBtn');
  await lastResult(/Never-contact list: 1 added.*not understood: not, valid/);
  await idle();
  if (!(countBefore > 0) || (await listCount()) !== countBefore + 1) problems.push('Never-contact count wrong: ' + countBefore + ' → ' + (await listCount()));

  await page.click('#pauseSwitch');
  await page.waitForFunction(() => /PAUSED/.test(document.getElementById('modeBanner').textContent), { timeout: 30000 });
  await shot(page, '10-controls-paused', true);
  await page.close();

  // Mobile
  page = await openPage(dashUrl, { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 }, dashSetup);
  await settle(page);
  await shot(page, '05-dashboard-mobile', true);
  await shot(page, '05a-mobile-top');
  await page.evaluate(() => document.getElementById('leadsTable').scrollIntoView());
  await shot(page, '05b-mobile-leads');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 2) problems.push('Mobile dashboard scrolls horizontally by ' + overflow + 'px');
  await page.close();

  // Local portal
  page = await openPage('file:///' + path.join(ROOT, 'portal', 'AKcelerateHQ-Cold-Email-Portal.html').replace(/\\/g, '/'), { width: 1440, height: 1000 });
  await new Promise(r => setTimeout(r, 2500));
  await shot(page, '06-portal', false);
  const portalWa = await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="https://wa.me/"]')).slice(0, 5).map(a => a.href.split('?')[0]));
  portalWa.forEach(u => { if (!/^https:\/\/wa\.me\/\d{10,15}$/.test(u)) problems.push('Portal WhatsApp link malformed: ' + u); });
  const portalStats = await page.evaluate(() => ['stat-total', 'stat-emails', 'stat-phones', 'stat-visible'].map(id => document.getElementById(id).textContent));
  if (portalStats.some(v => v === '—' || v === '0')) problems.push('Portal stats not populated: ' + portalStats.join(', '));
  await page.select('#nicheFilter', 'Agencies & consulting');
  await new Promise(r => setTimeout(r, 300));
  const agencyCount = await page.evaluate(() => document.getElementById('stat-visible').textContent);
  if (agencyCount === '0') problems.push('Portal niche filter returns nothing for Agencies & consulting');
  await page.click('.tab-btn[data-tab="1"]');
  await page.click('#themeToggleBtn');
  await new Promise(r => setTimeout(r, 600));
  await shot(page, '07-portal-light-email-tab', false);
  await page.close();

  // Pricing page
  const pricingUrl = 'file:///' + path.join(ROOT, 'portal', 'AKcelerateHQ-GAS-Pricing-Updated.html').replace(/\\/g, '/');
  page = await openPage(pricingUrl, { width: 1440, height: 1000 });
  const sidePanel = await page.evaluate(() => [document.getElementById('price').textContent, document.getElementById('delivery').textContent]);
  if (sidePanel[0] !== '₹25K+' || !/1–2 week/.test(sidePanel[1])) problems.push('Pricing side panel initial state wrong: ' + sidePanel.join(' / '));
  await page.click('.selectrow button[data-plan="premium"]');
  const waHref = await page.evaluate(() => document.getElementById('waLink').href);
  if (!/wa\.me\/915550012345\?text=.*PREMIUM/.test(decodeURIComponent(waHref))) problems.push('Pricing WhatsApp link wrong: ' + waHref);
  await shot(page, '08-pricing-light', true);
  await page.click('#themeBtn');
  await shot(page, '09-pricing-dark', false);
  await page.close();
  page = await openPage(pricingUrl, { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 });
  await shot(page, '10-pricing-mobile', false);
  const pricingOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (pricingOverflow > 2) problems.push('Mobile pricing page scrolls horizontally by ' + pricingOverflow + 'px');
  await page.close();

  await browser.close();
  console.log('Screenshots → ' + path.relative(ROOT, SHOTS));
  console.log('Portal WhatsApp links sampled: ' + portalWa.join(', '));
  if (problems.length) {
    console.log('\nPROBLEMS:\n' + problems.map(p => ' - ' + p).join('\n'));
    process.exit(1);
  }
  console.log('No console or page errors.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
