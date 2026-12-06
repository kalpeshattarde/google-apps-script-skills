/**
 * Tests for src/AiWriter.gs (run: npm test): the optional AI Cold DM writer, against
 * in-memory Anthropic / OpenAI / Gemini / OpenAI-compatible APIs (MockAi in gas-mock.js).
 */
const test = require('node:test');
const assert = require('node:assert');
const { createGasEnvironment, MockSheet, MockSpreadsheet } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'City (Standardized)',
  'Lead Segment / Niche', 'Website (Standardized)', 'Email (Standardized)', 'Lead Research Dossier', 'Research Anchor',
  'Email 1 Subject', 'Email 1 Body', 'Personalized Cold DM (LinkedIn/IG/WhatsApp)'];
const DM = 'Personalized Cold DM (LinkedIn/IG/WhatsApp)';

const GOOD = 'hey Ravi, saw Shree Packaging makes corrugated boxes in Pune. quick one: who sends quotes when a buyer asks on IndiaMart? ' +
  'i automate replies and quotes from one sheet. worth a quick chat?';
const SIGNED = GOOD + '\n\nAlex, example.com';
const LONG_FREE = 'hey Ravi, ' + 'we build things for packaging companies like yours every single week and '.repeat(5) +
  'i can do a free pilot for you. worth a quick chat?';

function lead(n) {
  return ['LEAD-' + n, n === 1 ? 'Shree Packaging' : 'Company ' + n, n === 1 ? 'Ravi' : '', 'India', 'Pune', 'Packaging & printing',
    'company' + n + '.in', 'hello@company' + n + '.in', 'Makes corrugated boxes for FMCG brands; 4.8★ from 120 Google reviews.',
    'quotes on IndiaMart enquiries', 'quick question', 'hi,\n\nemail one\n\nAlex', 'hey, template dm for company ' + n + '\n\nAlex, example.com'];
}

function campaign(n) {
  const env = createGasEnvironment();
  const rows = [HEADERS];
  for (let i = 1; i <= n; i++) rows.push(lead(i));
  env.ss.sheets.push(new MockSheet('Master Leads', rows, HEADERS.length));
  env.exec('setupDatabase_()');
  return env;
}

function call(env, action, payload) {
  return JSON.parse(JSON.stringify(env.api(action, payload)));
}

function ok(env, action, payload) {
  const res = call(env, action, payload);
  assert.ok(res.success, action + ' failed: ' + res.error);
  return res.data;
}

function cell(env, leadId, header) {
  const sheet = env.ss.getSheetByName('Master Leads');
  const v = sheet.data.find(r => r[0] === leadId)[sheet.data[0].indexOf(header)];
  return v === undefined ? '' : v;
}

function setSetting(env, key, value) {
  const row = env.ss.getSheetByName('Settings').data.find(r => r[0] === key);
  assert.ok(row, 'setting ' + key + ' exists');
  row[1] = value;
}

function connect(env, provider, extra) {
  return ok(env, 'aiConnect', Object.assign({ provider: provider, apiKey: env.ai.keys[provider] }, extra || {}));
}

test('AI writer: nothing is called until you connect; connecting checks the key for free and keeps it out of the sheet', () => {
  const env = campaign(2);
  assert.strictEqual(ok(env, 'aiStatus').connected, false);
  assert.match(call(env, 'aiWriteDms', { leadIds: ['LEAD-1'] }).error, /No AI model is connected/);
  assert.strictEqual(env.ai.requests.length, 0);

  assert.match(call(env, 'aiConnect', { provider: 'anthropic', apiKey: 'sk-ant-wrong-key-0000000000' }).error, /rejected the API key/);
  assert.match(call(env, 'aiConnect', { provider: 'anthropic', apiKey: env.ai.keys.anthropic, model: 'claude-nope' }).error, /doesn't know the model "claude-nope"/);
  assert.match(call(env, 'aiConnect', { provider: 'anthropic', apiKey: 'short' }).error, /doesn't look like an API key/);
  assert.match(call(env, 'aiConnect', { provider: 'skynet', apiKey: env.ai.keys.anthropic }).error, /Pick an AI provider/);
  assert.strictEqual(env.props.AI_API_KEY, undefined, 'nothing saved while the key or model is wrong');

  const st = connect(env, 'anthropic'); // blank model = the provider default
  assert.strictEqual(st.connected, true);
  assert.strictEqual(st.verified, true);
  assert.strictEqual(st.model, 'claude-opus-5-5');
  assert.strictEqual(st.keyHint, '••••' + env.ai.keys.anthropic.slice(-4));
  const check = env.ai.requests[env.ai.requests.length - 1];
  assert.deepStrictEqual([check.method, check.path], ['get', '/v1/models/claude-opus-5-5'], 'checked with the free model lookup');
  assert.strictEqual(check.headers['anthropic-version'], '2026-10-21');
  assert.strictEqual(env.ai.completions.length, 0, 'connecting spends no tokens');

  // The key lives in Script Properties only: never in the sheet, never sent to the browser.
  assert.strictEqual(env.props.AI_API_KEY, env.ai.keys.anthropic);
  const everything = JSON.stringify(ok(env, 'getDashboard')) + JSON.stringify(ok(env, 'aiStatus')) + JSON.stringify(env.ss.sheets.map(s => s.data));
  assert.ok(!everything.includes(env.ai.keys.anthropic), 'the key never leaves Script Properties');

  // Change only the model: the stored key is kept.
  assert.strictEqual(ok(env, 'aiConnect', { provider: 'anthropic', model: 'claude-haiku-5-5' }).model, 'claude-haiku-5-5');
  assert.strictEqual(env.props.AI_API_KEY, env.ai.keys.anthropic);

  assert.strictEqual(ok(env, 'aiDisconnect').connected, false);
  assert.ok(!Object.keys(env.props).some(k => /^AI_(PROVIDER|MODEL|API_KEY|BASE_URL)$/.test(k)), 'disconnect deletes the key');
});

test('AI writer, one lead: Claude request shape, the reply is cleaned, signed, saved and marked, usage is counted', () => {
  const env = campaign(2);
  connect(env, 'anthropic');
  // Wrapped in quotes, with an em dash and its own sign-off: all three get cleaned up.
  env.ai.replies.push('"hey Ravi — saw Shree Packaging makes corrugated boxes in Pune. quick one: who sends quotes when a buyer asks on IndiaMart? ' +
    'i automate replies and quotes from one sheet. worth a quick chat?\n\nAlex"');

  const res = ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'], force: true });
  assert.strictEqual(res.written, 1);
  assert.strictEqual(res.callsToday, 1);

  const req = env.ai.completions[0];
  assert.strictEqual(req.url, 'https://api.anthropic.com/v1/messages');
  assert.strictEqual(req.headers['anthropic-version'], '2026-10-21');
  assert.strictEqual(req.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.strictEqual(req.body.model, 'claude-opus-5-5');
  assert.deepStrictEqual(req.body.output_config, { effort: 'low' });
  assert.strictEqual(req.body.fallbacks, 'default');
  ['temperature', 'top_p', 'top_k'].forEach(k => assert.ok(!(k in req.body), k + ' is not sent (API 2026-10-21 rejects it)'));
  assert.match(req.body.system, /Never use the word "free"/);
  assert.match(req.body.system, /Never use em dashes/);
  const prompt = req.body.messages[0].content;
  ['Ravi', 'Shree Packaging', 'Pune', 'corrugated boxes', 'quotes on IndiaMart enquiries'].forEach(s => assert.ok(prompt.includes(s), 'prompt has ' + s));

  assert.strictEqual(cell(env, 'LEAD-1', DM), 'hey Ravi, saw Shree Packaging makes corrugated boxes in Pune. quick one: who sends quotes when a buyer asks on IndiaMart? ' +
    'i automate replies and quotes from one sheet. worth a quick chat?\n\nAlex, example.com', 'quotes, em dash and the model\'s own sign-off are cleaned up');
  assert.match(cell(env, 'LEAD-1', 'DM Written By'), /^AI: claude-opus-5-5, \d{4}-\d\d-\d\d \d\d:\d\d$/);
  assert.strictEqual(cell(env, 'LEAD-2', DM), lead(2)[12], 'other leads untouched');

  const st = ok(env, 'aiStatus');
  assert.deepStrictEqual([st.callsToday, st.tokensToday, st.callsLeftToday], [1, 340, 49]);
  const detail = ok(env, 'getLeadDetail', { leadId: 'LEAD-1' });
  assert.match(detail.dmBy, /^AI: /);
  assert.ok(ok(env, 'getLeads', { statusFilter: 'ALL' }).leads.find(l => l.id === 'LEAD-1').dm.startsWith('hey Ravi'), 'the WhatsApp link uses the new DM');

  // Models without server-side fallback (Haiku 5.5) don't get the fallbacks parameter.
  ok(env, 'aiConnect', { provider: 'anthropic', model: 'claude-haiku-5-5' });
  env.ai.replies.push(GOOD);
  ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'], force: true });
  const haiku = env.ai.completions[1];
  assert.strictEqual(haiku.body.fallbacks, undefined);
  assert.strictEqual(haiku.headers['anthropic-beta'], undefined);
  assert.deepStrictEqual(haiku.body.output_config, { effort: 'low' });
});

test('AI writer: a draft that breaks the DM rules gets one retry; two bad drafts save nothing', () => {
  const env = campaign(2);
  connect(env, 'anthropic');

  env.ai.replies.push(LONG_FREE, GOOD);
  assert.strictEqual(ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'], force: true }).written, 1);
  assert.strictEqual(env.ai.completions.length, 2);
  const retry = env.ai.completions[1].body.messages[0].content;
  assert.match(retry, /Your last draft was/);
  assert.match(retry, /uses the word "free"/);
  assert.match(retry, /words \(the limit is 49/);
  assert.strictEqual(cell(env, 'LEAD-1', DM), SIGNED);

  env.ai.replies.push(LONG_FREE, 'hey, {first_name} quick one about [Company] workflows and order updates today. worth a quick chat?');
  const res = call(env, 'aiWriteDms', { leadIds: ['LEAD-2'], force: true });
  assert.strictEqual(res.success, false);
  assert.match(res.error, /broke the DM rules twice .*placeholder.*nothing was saved/);
  assert.strictEqual(cell(env, 'LEAD-2', DM), lead(2)[12], 'the template DM is kept');
  assert.strictEqual(cell(env, 'LEAD-2', 'DM Written By'), '');
  assert.strictEqual(ok(env, 'aiStatus').callsToday, 4, 'every call counts against the daily limit');

  env.ai.refuseNext = 1;
  assert.match(call(env, 'aiWriteDms', { leadIds: ['LEAD-2'], force: true }).error, /declined to write this one/);
});

test('AI writer, DM rules: same limits as the copywriter, signature included', () => {
  const env = campaign(1);
  const lint = (text, company) => JSON.parse(JSON.stringify(env.exec('lintAiDm_(' + JSON.stringify(text) + ', ' + JSON.stringify(company || '') + ')')));
  const finish = raw => env.exec('finishAiDm_(' + JSON.stringify(raw) + ')');

  assert.deepStrictEqual(lint(SIGNED), []);
  assert.deepStrictEqual(lint(GOOD.replace('worth a quick chat?', 'feel free to say no.') + '\n\nAlex, example.com'), [], '"feel free" is fine');
  assert.match(lint(GOOD.replace('worth a quick chat?', 'happy to do a free pilot.')).join(), /"free"/);
  assert.match(lint(GOOD + ' let us leverage it.').join(), /"leverage"/);
  assert.match(lint(GOOD + ' see https://x.co').join(), /a link/);
  assert.deepStrictEqual(lint('hey, saw Empower Tools on IndiaMart in Pune. who replies to buyer enquiries there? i automate replies from one sheet. worth a chat?', 'Empower Tools'), [],
    'the lead\'s own company name is not our wording');
  assert.match(lint('hey there, worth a chat?').join(), /only 5 words/);

  assert.strictEqual(finish('```\nhey Ravi – quick one\n```'), 'hey Ravi, quick one\n\nAlex, example.com');
  assert.strictEqual(finish('=hey Ravi\n\nCheers,\nAlex'), 'hey Ravi\n\nAlex, example.com', 'no formula prefix, no second sign-off');
  assert.strictEqual(finish('hey Ravi, quick one.\nthanks for reading, worth a chat?\n— Alex'),
    'hey Ravi, quick one.\nthanks for reading, worth a chat?\n\nAlex, example.com', 'a real last line that starts with "thanks" stays');
  assert.strictEqual(finish('   '), '');
});

test('AI writer, bulk: skips DMs already written by AI or by hand, stops at the daily AI limit, 25 per click', () => {
  const env = campaign(6);
  connect(env, 'anthropic');
  env.ai.reply = () => GOOD;
  ok(env, 'updateLeadCopy', { leadId: 'LEAD-2', field: 'dm', value: 'hey, my own hand-written dm for this lead. worth a quick chat?' });
  assert.match(cell(env, 'LEAD-2', 'DM Written By'), /^Edited by hand/);
  setSetting(env, 'AI_DAILY_LIMIT', '3');

  const ids = ['LEAD-1', 'LEAD-2', 'LEAD-3', 'LEAD-4', 'LEAD-5', 'LEAD-404'];
  const res = ok(env, 'aiWriteDms', { leadIds: ids });
  assert.strictEqual(res.written, 3);
  assert.strictEqual(res.skippedExisting, 1);
  assert.match(res.message, /AI limit is used up \(3 calls/);
  assert.strictEqual(res.callsLeftToday, 0);
  assert.strictEqual(env.ai.completions.length, 3, 'never more calls than the limit');
  assert.strictEqual(cell(env, 'LEAD-2', DM), 'hey, my own hand-written dm for this lead. worth a quick chat?', 'hand edit kept');
  assert.strictEqual(cell(env, 'LEAD-5', DM), lead(5)[12], 'not reached');

  assert.match(call(env, 'aiWriteDms', { leadIds: ['LEAD-5'] }).error, /AI limit is used up/);
  assert.strictEqual(env.ai.completions.length, 3);

  setSetting(env, 'AI_DAILY_LIMIT', '100');
  const again = ok(env, 'aiWriteDms', { leadIds: ids });
  assert.deepStrictEqual([again.written, again.skippedExisting, again.notFound], [1, 4, 1], 'a second run only pays for what is new');

  assert.match(call(env, 'aiWriteDms', { leadIds: Array.from({ length: 26 }, (_, i) => 'LEAD-' + i) }).error, /At most 25 leads/);
  setSetting(env, 'AI_DAILY_LIMIT', '0');
  assert.match(call(env, 'aiWriteDms', { leadIds: ['LEAD-6'] }).error, /switched off/);
});

test('AI writer: retries a rate limit; a bad key stops a bulk run at the first lead', () => {
  const env = campaign(4);
  connect(env, 'anthropic');
  env.ai.reply = () => GOOD;

  env.ai.failNext = [429];
  assert.strictEqual(ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'] }).written, 1);
  assert.strictEqual(env.ai.completions.length, 2, 'one 429, then the retry');

  env.ai.keys.anthropic = 'sk-ant-rotated-0123456789abcdef'; // key revoked at the provider
  const before = env.ai.completions.length;
  const res = ok(env, 'aiWriteDms', { leadIds: ['LEAD-2', 'LEAD-3', 'LEAD-4'] });
  assert.deepStrictEqual([res.written, res.failed], [0, 1]);
  assert.match(res.message, /rejected the API key/);
  assert.strictEqual(env.ai.completions.length, before + 1, 'stops instead of failing the same way for every lead');
  assert.ok(!JSON.stringify(res).includes('sk-ant-'), 'errors never echo a key');
});

test('AI writer speaks OpenAI, Gemini and any OpenAI-compatible API', () => {
  const env = campaign(1);
  env.ai.reply = () => GOOD;
  const write = () => ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'], force: true });
  const last = () => env.ai.requests[env.ai.requests.length - 1];

  assert.match(call(env, 'aiConnect', { provider: 'openai', apiKey: env.ai.keys.openai }).error, /Type the model ID/);
  connect(env, 'openai', { model: 'gpt-test' });
  assert.deepStrictEqual([last().url, last().headers.Authorization], ['https://api.openai.com/v1/models/gpt-test', 'Bearer ' + env.ai.keys.openai]);
  write();
  assert.strictEqual(last().url, 'https://api.openai.com/v1/chat/completions');
  assert.deepStrictEqual(last().body.messages.map(m => m.role), ['system', 'user']);
  assert.strictEqual(last().body.max_completion_tokens, 4000);

  connect(env, 'gemini', { model: 'models/gemini-test' });
  assert.deepStrictEqual([last().url, last().headers['x-goog-api-key']],
    ['https://generativelanguage.googleapis.com/v1beta/models/gemini-test', env.ai.keys.gemini]);
  write();
  assert.strictEqual(last().url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
  assert.match(last().body.systemInstruction.parts[0].text, /cold direct message/);
  assert.strictEqual(last().body.generationConfig.maxOutputTokens, 4000);

  assert.match(call(env, 'aiConnect', { provider: 'compatible', apiKey: env.ai.keys.compatible, model: 'vendor/model-x' }).error, /base URL/);
  const st = connect(env, 'compatible', { model: 'vendor/model-x', baseUrl: 'https://llm.example.com/v1/chat/completions' });
  assert.strictEqual(st.baseUrl, 'https://llm.example.com/v1');
  assert.strictEqual(last().url, 'https://llm.example.com/v1/models');
  write();
  assert.strictEqual(last().url, 'https://llm.example.com/v1/chat/completions');
  assert.strictEqual(last().body.max_tokens, 4000);
  assert.strictEqual(cell(env, 'LEAD-1', DM), SIGNED);
  assert.match(cell(env, 'LEAD-1', 'DM Written By'), /^AI: vendor\/model-x, /);
});

const REPLY_GOOD = 'hi Ravi,\n\nthanks for getting back to me. yes, the pilot runs on your real quotation workflow, so you see the time it saves ' +
  'before you commit to anything. a 15 minute call is the quickest way to map it. what time works for you this week, or should i call you?';

/** A live campaign where LEAD-1 got Email 1 and wrote back a long reply (longer than the 220-character snippet). */
function repliedCampaign() {
  const env = campaign(3);
  [['SEND_WINDOW_START', '0'], ['SEND_WINDOW_END', '24'], ['SEND_DAYS', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat'], ['TEST_MODE', 'FALSE']]
    .forEach(([k, v]) => setSetting(env, k, v));
  ok(env, 'sendInitialToLead', { leadId: 'LEAD-1' });
  env.mailbox.injectReply(cell(env, 'LEAD-1', 'Gmail Thread ID'), {
    from: 'Ravi <hello@company1.in>', subject: 'Re: quick question', date: new Date(Date.now() - 3600000),
    body: 'Hi Alex, this sounds interesting. We get around forty IndiaMart enquiries a week and my team sends every quotation by hand ' +
      'from Excel, which takes most of the afternoon. How would the pilot work and what do you need from us to start? ' +
      'PS: we invoice from Tally, does that matter?\n\nOn Mon, Alex wrote:\n> hi Ravi, came across Shree Packaging on IndiaMart'
  });
  ok(env, 'scanReplies');
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'REPLIED_MORE');
  connect(env, 'anthropic');
  return env;
}

test('AI reply: reads their whole reply, drafts an answer that is saved but not sent, and sends it in the thread only when you click', () => {
  const env = repliedCampaign();
  const sentBefore = env.mailbox.sentLog.length;
  env.ai.replies.push('Subject: Re: quick question\n\n' + REPLY_GOOD + '\n\nBest,\nAlex\n+91 55500 12345');

  const r = ok(env, 'aiDraftReply', { leadId: 'LEAD-1' });
  assert.strictEqual(r.replySource, 'gmail');
  const req = env.ai.completions[0];
  const prompt = req.body.messages[0].content;
  assert.ok(prompt.includes('we invoice from Tally, does that matter?'), 'the full reply is sent, not just the 220-character snippet');
  assert.ok(!prompt.includes('came across Shree Packaging on IndiaMart'), 'quoted history is stripped');
  assert.ok(prompt.includes('email one'), 'the cold email they received is included');
  assert.match(req.body.system, /Never say the pilot or anything else is "free"/);
  assert.match(req.body.system, /15 minute call/);

  const saved = REPLY_GOOD + '\n\nAlex Morgan\n+91 55500 12345';
  assert.strictEqual(r.draft, saved, 'subject line and the model\'s own sign-off are removed, the real signature added');
  assert.strictEqual(cell(env, 'LEAD-1', 'AI Reply Draft'), saved);
  assert.strictEqual(env.mailbox.sentLog.length, sentBefore, 'drafting never sends anything');
  assert.strictEqual(ok(env, 'getDashboard').overview.needsAction, 1);
  assert.strictEqual(ok(env, 'getLeadDetail', { leadId: 'LEAD-1' }).replyDraft, saved);

  // You edit it, then send: it goes into their thread, the status stays, and the lead stops waiting on you.
  ok(env, 'updateLeadCopy', { leadId: 'LEAD-1', field: 'replyDraft', value: saved.replace('this week', 'on Thursday') });
  const sent = ok(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'DRAFT' });
  assert.strictEqual(sent.to, 'hello@company1.in');
  const mail = env.mailbox.sentLog[env.mailbox.sentLog.length - 1];
  assert.match(mail.body, /what time works for you on Thursday/);
  assert.strictEqual(mail.threadId, cell(env, 'LEAD-1', 'Gmail Thread ID'), 'sent inside their thread');
  assert.strictEqual(mail.subject, 'Re: quick question');
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'REPLIED_MORE');
  assert.strictEqual(ok(env, 'getDashboard').overview.needsAction, 0);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[5] === 'Response: AI-Drafted Reply'));
});

test('AI reply: finds a reply that arrived outside the thread, keeps the rules, and is only for leads who answered', () => {
  const env = repliedCampaign();
  // Replies to mail sent through Hostinger arrive in Gmail outside the stored conversation: found by address instead.
  setCell(env, 'LEAD-1', 'Gmail Thread ID', '');
  env.ai.replies.push('hi Ravi, ' + 'happy to help with that, it is exactly what we do for packaging companies like yours. '.repeat(2) +
    'and the pilot is free for you. want to talk?', REPLY_GOOD + '\n\nmore examples of my work: example.com/work');
  const r = ok(env, 'aiDraftReply', { leadId: 'LEAD-1' });
  assert.strictEqual(r.replySource, 'gmail-search');
  assert.match(env.ai.completions[1].body.messages[0].content, /uses the word "free"/, 'a draft that says "free" gets one retry');
  assert.match(r.draft, /example\.com\/work/, 'links are allowed in email replies (not in DMs)');

  assert.match(call(env, 'aiDraftReply', { leadId: 'LEAD-2' }).error, /for leads who answered you\. LEAD-2 is READY/);
  assert.match(call(env, 'sendBranchReply', { leadId: 'LEAD-2', branchType: 'DRAFT' }).error, /only for leads who replied/);
  setCell(env, 'LEAD-1', 'AI Reply Draft', '');
  setCell(env, 'LEAD-1', 'Gmail Thread ID', 'thread-x');
  assert.match(call(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'DRAFT' }).error, /No AI reply draft for LEAD-1/);

  // Leads in the deal pipeline can get AI replies too, and keep their stage when you send one.
  ok(env, 'setPipeline', { leadId: 'LEAD-1', stage: 'CALL_BOOKED' });
  env.ai.replies.push(REPLY_GOOD);
  assert.strictEqual(ok(env, 'aiDraftReply', { leadId: 'LEAD-1' }).leadId, 'LEAD-1');
});

function setCell(env, leadId, header, value) {
  const sheet = env.ss.getSheetByName('Master Leads');
  sheet.data.find(r => r[0] === leadId)[sheet.data[0].indexOf(header)] = value;
}

test('AI writer: "Update Email Copy" keeps AI-written and hand-edited DMs', () => {
  const env = campaign(3);
  connect(env, 'anthropic');
  env.ai.reply = () => GOOD;
  ok(env, 'aiWriteDms', { leadIds: ['LEAD-1'] });
  ok(env, 'updateLeadCopy', { leadId: 'LEAD-2', field: 'dm', value: 'hey, my own words for this lead and their packaging line. worth a quick chat?' });

  const SRC = 'REBUILT-SHEET-0123456789';
  const src = new MockSpreadsheet(SRC);
  src.sheets.push(new MockSheet('Master Leads', [HEADERS].concat([1, 2, 3].map(n => {
    const r = lead(n);
    r[12] = 'REBUILT template dm ' + n;
    return r;
  })), HEADERS.length));
  env.addSpreadsheet(src);
  const res = JSON.parse(JSON.stringify(env.exec('updateCopyFromSheet_(' + JSON.stringify(SRC) + ')')));
  assert.strictEqual(res.keptDms, 2);
  assert.strictEqual(cell(env, 'LEAD-1', DM), SIGNED);
  assert.match(cell(env, 'LEAD-2', DM), /my own words/);
  assert.strictEqual(cell(env, 'LEAD-3', DM), 'REBUILT template dm 3', 'template DMs still update');
});

const EMAIL_JSON_GOOD = JSON.stringify({
  subject: 'Quick question on quote turnaround for Shree Packaging',
  body: 'Hi Ravi, saw Shree Packaging manufactures corrugated boxes in Pune. Most packaging manufacturers face inquiry lag when buyers request custom box dimensions. Alex designs practical automations in Google Sheets and WhatsApp to cut quote preparation time. Would you be open to an evaluation pilot on your real inquiry flow to see how much admin time you save? Best, Alex',
  bump: 'Following up on this, Ravi. Worth a quick 10-minute workflow review on WhatsApp?',
  breakup: 'Assuming timing is not right for Shree Packaging right now. If your team revisits quote automation down the line, you are welcome to reach out. Best, Alex'
});

test('AI writer: OpenRouter connection, model verification and headers', () => {
  const env = campaign(2);
  const st = connect(env, 'openrouter', { model: 'xingchen-agi/xing4.0-29b-a4b:free' });
  assert.strictEqual(st.connected, true);
  assert.strictEqual(st.verified, true);
  assert.strictEqual(st.model, 'xingchen-agi/xing4.0-29b-a4b:free');
  assert.strictEqual(st.providerLabel, 'OpenRouter (XingChen, Nemotron, LFM…)');

  // Verify headers sent to OpenRouter
  const lastReq = env.ai.requests[env.ai.requests.length - 1];
  assert.strictEqual(lastReq.headers['HTTP-Referer'], 'https://akceleratehq.com');
  assert.strictEqual(lastReq.headers['X-Title'], 'AKcelerateHQ Outreach OS');
  assert.strictEqual(lastReq.headers.Authorization, 'Bearer ' + env.ai.keys.openrouter);
});

test('AI writer: generate error-free cold email sequence for single lead and bulk', () => {
  const env = campaign(3);
  connect(env, 'openrouter', { model: 'xingchen-agi/xing4.0-29b-a4b:free' });
  env.ai.reply = () => EMAIL_JSON_GOOD;

  // Single lead generation
  const res = ok(env, 'aiWriteEmail', { leadId: 'LEAD-1' });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.leadId, 'LEAD-1');
  assert.strictEqual(res.subject, 'Quick question on quote turnaround for Shree Packaging');
  assert.match(res.body, /evaluation pilot/);
  assert.doesNotMatch(res.body, /—/);
  assert.doesNotMatch(res.body, /\bfree\b/i);

  // Check sheet persistence
  assert.strictEqual(cell(env, 'LEAD-1', 'Email 1 Subject'), res.subject);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email 1 Body'), res.body);
  assert.strictEqual(cell(env, 'LEAD-1', 'Follow-up: Ignored (Bump)'), res.bump);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email 4 Body (Breakup)'), res.breakup);
  assert.match(cell(env, 'LEAD-1', 'Email Written By'), /^AI: xingchen-agi/);

  // Bulk generation
  const bulkRes = ok(env, 'aiWriteEmails', { leadIds: ['LEAD-2', 'LEAD-3'] });
  assert.strictEqual(bulkRes.written, 2);
  assert.match(cell(env, 'LEAD-2', 'Email Written By'), /^AI: xingchen-agi/);
  assert.match(cell(env, 'LEAD-3', 'Email Written By'), /^AI: xingchen-agi/);
});

test('follow-up allow/disallow: ALLOW_FOLLOWUPS setting and toggle', () => {
  const env = campaign(2);
  // Default is ALLOW_FOLLOWUPS: TRUE
  assert.strictEqual(ok(env, 'getDashboard').settings.allowFollowups, true);

  // Toggle off
  const toggled = ok(env, 'toggleFollowups');
  assert.strictEqual(toggled.allowFollowups, false);
  assert.strictEqual(ok(env, 'getDashboard').settings.allowFollowups, false);

  // When disallowed, runFollowUps sends nothing and reports message
  const res = ok(env, 'runFollowUps');
  assert.strictEqual(res.sentCount, 0);
  assert.match(res.message, /disallowed/i);

  // Toggle back on
  const toggledBack = ok(env, 'toggleFollowups');
  assert.strictEqual(toggledBack.allowFollowups, true);
  assert.strictEqual(ok(env, 'getDashboard').settings.allowFollowups, true);
});
