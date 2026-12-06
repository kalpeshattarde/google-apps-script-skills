/**
 * AiWriter.gs — Optional "bring your own AI model" writer for personalised Cold DMs (WhatsApp / LinkedIn / IG).
 *
 * Connect a model once on the dashboard (🤖 AI Cold DM Writer): Claude (Anthropic), OpenAI, Google Gemini, or
 * any OpenAI-compatible API (OpenRouter, Groq, DeepSeek, Together…). The API key lives in Script Properties,
 * never in the sheet, and is never sent back to the browser (only its last 4 characters).
 *
 * It runs ONLY when you click: "✨ Write with AI" on one lead, or "✨ AI Cold DMs" for up to 25 ticked leads.
 * No trigger calls it. AI_DAILY_LIMIT (Settings) caps the calls per day, and connecting checks the key with
 * the provider's model lookup, which costs no tokens.
 *
 * Every draft is cleaned (dashes, stray sign-offs) and checked against the DM rules: under 50 words with the
 * signature, no em/en dashes, never "free", no stock AI phrases, no links or placeholders. A draft that breaks
 * a rule gets ONE retry with the problems spelled out; if that breaks a rule too, nothing is saved for that lead.
 *
 * Saved DMs are marked in "DM Written By", so bulk runs skip them (no paying twice) and
 * "Update Email Copy From Rebuilt Sheet" never overwrites them.
 *
 * The same connection drafts email replies to leads who answered ("✨ Draft reply with AI" in the lead popup):
 * it reads their latest reply in full, writes an answer (30-120 words, same rules, links allowed) into
 * "AI Reply Draft", and nothing is sent until you click "Send this reply".
 *
 * Only literal constants at top level: this file loads before Config.gs (see AGENTS.md, global scope rules).
 */

const AI_PROVIDERS_ = {
  anthropic: { label: 'Claude (Anthropic)', defaultModel: 'claude-opus-5-5', suggestions: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'], placeholder: 'claude-opus-5-5' },
  openai: { label: 'OpenAI', defaultModel: '', suggestions: [], placeholder: 'model ID from platform.openai.com, e.g. gpt-5-mini' },
  gemini: { label: 'Google Gemini', defaultModel: '', suggestions: [], placeholder: 'model ID from ai.google.dev, e.g. gemini-2.5-flash' },
  openrouter: {
    label: 'OpenRouter (XingChen, Nemotron, LFM…)',
    defaultModel: 'xingchen-agi/xing4.0-29b-a4b:free',
    suggestions: [
      'xingchen-agi/xing4.0-29b-a4b:free',
      'nvidia/nemotron-3.5-lightning:free',
      'liquid/lfm-2.5-2.6b:free',
      'google/gemma-4-26b-a4b-it:free',
      'meta-llama/llama-3.3-70b-instruct'
    ],
    placeholder: 'xingchen-agi/xing4.0-29b-a4b:free',
    baseUrl: 'https://openrouter.ai/api/v1'
  },
  compatible: { label: 'OpenAI-compatible API (OpenRouter, Groq, DeepSeek…)', defaultModel: '', suggestions: [], placeholder: 'model ID on that service', needsBaseUrl: true }
};
const AI_PROP_KEYS_ = ['AI_PROVIDER', 'AI_MODEL', 'AI_API_KEY', 'AI_BASE_URL'];
const AI_ANTHROPIC_URL_ = 'https://api.anthropic.com/v1';
const AI_ANTHROPIC_VERSION_ = '2026-10-21';
const AI_ANTHROPIC_FALLBACK_BETA_ = 'server-side-fallback-2026-07-01';
const AI_OPENAI_URL_ = 'https://api.openai.com/v1';
const AI_GEMINI_URL_ = 'https://generativelanguage.googleapis.com/v1beta';
const AI_RETRY_CODES_ = [429, 500, 502, 503, 504, 529];
const AI_MAX_OUTPUT_TOKENS_ = 4000; // a ceiling, not a cost: a DM is ~60 tokens, the rest is room for reasoning models
const AI_BULK_MAX_ = 25;            // per click: keeps a run inside Apps Script's 6-minute limit and the spend visible
const AI_DM_MAX_WORDS_ = 49;        // "Cold DMs under 50 words" (AGENTS.md), signature included
const AI_FIELD_MAX_CHARS_ = 1200;   // per lead field sent to the model, so each call stays small
const AI_DM_SIGNATURE_ = 'Alex, example.com';
const AI_REPLY_SIGNATURE_ = 'Alex Morgan\n+91 55500 12345'; // same as the "Want to know more" template
const AI_REPLY_MAX_WORDS_ = 140;    // prompt asks for 30-120, plus the signature and some slack
const AI_DM_BANNED_ = [
  [/[—–]/, 'an em/en dash'], [/\bleverag/i, '"leverage"'], [/\bstreamlin/i, '"streamline"'], [/\bseamless/i, '"seamless"'],
  [/game[- ]?changer/i, '"game changer"'], [/\bunlock/i, '"unlock"'], [/\bsynerg/i, '"synergy"'], [/\brevolutioni[sz]/i, '"revolutionize"'],
  [/cutting[- ]edge/i, '"cutting-edge"'], [/\bdelve\b/i, '"delve"'], [/\belevate\b/i, '"elevate"'], [/\bempower/i, '"empower"'],
  [/i hope this (message |email |dm )?finds you/i, '"I hope this finds you"'], [/\{\w+\}|\[[^\]\n]{1,40}\]/, 'an unfilled placeholder'],
  [/https?:\/\/|www\./i, 'a link'], [/(^|\s)#\w/, 'a hashtag']
];

// ---------- connection ----------

/** The connected model, or null. Includes the key: never return this object to the browser. */
function aiConfig_() {
  const p = PropertiesService.getScriptProperties();
  const provider = p.getProperty('AI_PROVIDER') || '';
  const key = p.getProperty('AI_API_KEY') || '';
  const model = p.getProperty('AI_MODEL') || '';
  if (!AI_PROVIDERS_[provider] || !key || !model) return null;
  return { provider: provider, model: model, key: key, baseUrl: p.getProperty('AI_BASE_URL') || '' };
}

/** Safe for the browser: no key, only its last 4 characters. */
function aiStatus_() {
  const cfg = aiConfig_();
  const props = PropertiesService.getScriptProperties();
  const limit = aiDailyLimit_();
  const calls = aiCallsToday_();
  return {
    connected: !!cfg,
    provider: cfg ? cfg.provider : '',
    providerLabel: cfg ? AI_PROVIDERS_[cfg.provider].label : '',
    model: cfg ? cfg.model : '',
    baseUrl: cfg ? cfg.baseUrl : '',
    keyHint: cfg ? '••••' + cfg.key.slice(-4) : '',
    callsToday: calls,
    tokensToday: Number(props.getProperty(aiUsageKey_('TOKENS')) || 0),
    dailyLimit: limit,
    callsLeftToday: Math.max(0, limit - calls),
    bulkMax: AI_BULK_MAX_,
    maxWords: AI_DM_MAX_WORDS_ + 1,
    providers: Object.keys(AI_PROVIDERS_).map(id => ({
      id: id,
      label: AI_PROVIDERS_[id].label,
      defaultModel: AI_PROVIDERS_[id].defaultModel,
      suggestions: AI_PROVIDERS_[id].suggestions,
      placeholder: AI_PROVIDERS_[id].placeholder,
      needsBaseUrl: !!AI_PROVIDERS_[id].needsBaseUrl
    }))
  };
}

/**
 * Checks and saves a provider + model + key (+ base URL for OpenAI-compatible APIs).
 * Leave apiKey blank to change only the model of the provider that's already connected.
 * @param {{provider:string, model?:string, apiKey?:string, baseUrl?:string}} input
 */
function aiConnect_(input) {
  input = input || {};
  const provider = String(input.provider || '').trim();
  const meta = AI_PROVIDERS_[provider];
  if (!meta) throw new Error('Pick an AI provider.');
  const current = aiConfig_();
  const sameProvider = !!current && current.provider === provider;

  let key = String(input.apiKey || '').trim().replace(/^Bearer\s+/i, '');
  if (!key && sameProvider) key = current.key;
  if (!key) throw new Error('Paste your ' + meta.label + ' API key.');
  if (/\s/.test(key) || key.length < 16 || key.length > 400) throw new Error('That doesn\'t look like an API key (no spaces, 16+ characters).');

  const model = String(input.model || '').trim() || meta.defaultModel;
  if (!model) throw new Error('Type the model ID (from your provider\'s model list).');
  if (!/^[A-Za-z0-9._:\/@-]{2,120}$/.test(model)) throw new Error('"' + model + '" isn\'t a model ID (letters, digits and . _ : / @ - only).');

  let baseUrl = meta.baseUrl || '';
  if (meta.needsBaseUrl) {
    baseUrl = String(input.baseUrl || (sameProvider ? current.baseUrl : '') || '').trim()
      .replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
    if (!/^https:\/\/[^\s\/]+\.[^\s]+$/.test(baseUrl)) throw new Error('Enter the API base URL, starting with https:// (e.g. https://openrouter.ai/api/v1).');
  }

  const cfg = { provider: provider, model: model, key: key, baseUrl: baseUrl };
  const check = aiVerify_(cfg);
  const props = PropertiesService.getScriptProperties();
  props.setProperty('AI_PROVIDER', provider);
  props.setProperty('AI_MODEL', model);
  props.setProperty('AI_API_KEY', key);
  if (baseUrl) props.setProperty('AI_BASE_URL', baseUrl);
  else props.deleteProperty('AI_BASE_URL');
  return Object.assign(aiStatus_(), { verified: check.verified, note: check.note || '' });
}

function aiDisconnect_() {
  const props = PropertiesService.getScriptProperties();
  AI_PROP_KEYS_.forEach(k => props.deleteProperty(k));
  return aiStatus_();
}

/** Checks the key (and, where the API allows, the model) with a model lookup. Costs no tokens. */
function aiVerify_(cfg) {
  if (cfg.provider === 'anthropic') {
    aiFetch_(cfg, 'get', AI_ANTHROPIC_URL_ + '/models/' + encodeURIComponent(cfg.model));
    return { verified: true };
  }
  if (cfg.provider === 'openai') {
    aiFetch_(cfg, 'get', AI_OPENAI_URL_ + '/models/' + encodeURIComponent(cfg.model));
    return { verified: true };
  }
  if (cfg.provider === 'gemini') {
    aiFetch_(cfg, 'get', AI_GEMINI_URL_ + '/models/' + encodeURIComponent(geminiModelId_(cfg.model)));
    return { verified: true };
  }
  if (cfg.provider === 'openrouter') {
    try {
      aiFetch_(cfg, 'get', (cfg.baseUrl || 'https://openrouter.ai/api/v1') + '/models');
      return { verified: true };
    } catch (e) {
      if (e.status === 401 || e.status === 403) throw e;
      return { verified: true, note: 'OpenRouter verified; models loaded on demand.' };
    }
  }
  try {
    aiFetch_(cfg, 'get', cfg.baseUrl + '/models');
    return { verified: true };
  } catch (e) {
    if (e.status === 404 || e.status === 405) {
      return { verified: false, note: 'This API has no model list, so the key and model are checked on the first DM.' };
    }
    throw e;
  }
}

function geminiModelId_(model) {
  return String(model).replace(/^models\//, '');
}

// ---------- HTTP ----------

function aiAuthHeaders_(cfg) {
  if (cfg.provider === 'anthropic') return { 'x-api-key': cfg.key, 'anthropic-version': AI_ANTHROPIC_VERSION_ };
  if (cfg.provider === 'gemini') return { 'x-goog-api-key': cfg.key };
  if (cfg.provider === 'openrouter') {
    return {
      Authorization: 'Bearer ' + cfg.key,
      'HTTP-Referer': 'https://akceleratehq.com',
      'X-Title': 'AKcelerateHQ Outreach OS'
    };
  }
  return { Authorization: 'Bearer ' + cfg.key };
}

/** One API call. Retries twice on 429 / 5xx / 529, waiting as long as the API asks (max 30 s). */
function aiFetch_(cfg, method, url, body, extraHeaders) {
  const params = {
    method: method,
    headers: Object.assign(aiAuthHeaders_(cfg), extraHeaders || {}),
    muteHttpExceptions: true
  };
  if (body !== undefined) {
    params.contentType = 'application/json';
    params.payload = JSON.stringify(body);
  }
  for (let attempt = 0; ; attempt++) {
    const res = UrlFetchApp.fetch(url, params);
    const code = res.getResponseCode();
    const text = res.getContentText();
    if (code >= 200 && code < 300) {
      try {
        return text ? JSON.parse(text) : {};
      } catch (e) {
        throw aiHttpError_(cfg, code, 'The response was not JSON.');
      }
    }
    if (AI_RETRY_CODES_.indexOf(code) !== -1 && attempt < 2) {
      const headers = (res.getHeaders && res.getHeaders()) || {};
      const wait = Number(headers['Retry-After'] || headers['retry-after']) || (attempt + 1) * 5;
      Utilities.sleep(Math.min(30, Math.max(1, wait)) * 1000);
      continue;
    }
    throw aiHttpError_(cfg, code, text);
  }
}

/** A readable error that never contains the key. err.status marks it as an API failure (stops a bulk run). */
function aiHttpError_(cfg, code, text) {
  let detail = '';
  try {
    const j = JSON.parse(text);
    const e = j.error !== undefined ? j.error : j;
    detail = typeof e === 'string' ? e : (e && (e.message || e.type || e.status)) || '';
  } catch (err) {
    detail = text;
  }
  detail = String(detail || 'no details').split(cfg.key).join('••••').replace(/\s+/g, ' ').slice(0, 300);
  const who = AI_PROVIDERS_[cfg.provider].label;
  let msg;
  if (code === 401 || code === 403) msg = who + ' rejected the API key (' + code + '). Reconnect with a valid key.';
  else if (code === 404) msg = who + ' doesn\'t know the model "' + cfg.model + '" (404). Check the model ID: ' + detail;
  else if (code === 402) msg = who + ' says the account has no credit left (402): ' + detail;
  else if (code === 429) msg = who + ' rate limit or quota reached (429), even after waiting: ' + detail;
  else msg = who + ' API error (' + code + '): ' + detail;
  const err = new Error(msg);
  err.status = code;
  return err;
}

// ---------- one completion per provider ----------

/** Calls the connected model once (counted against AI_DAILY_LIMIT). Returns the reply text. */
function aiComplete_(cfg, system, user) {
  if (aiCallsLeftToday_() <= 0) throw aiLimitError_();
  let out;
  if (cfg.provider === 'anthropic') out = aiCallAnthropic_(cfg, system, user);
  else if (cfg.provider === 'gemini') out = aiCallGemini_(cfg, system, user);
  else out = aiCallOpenAiStyle_(cfg, system, user);
  aiRecordCall_(Number(out.inputTokens || 0) + Number(out.outputTokens || 0));
  const who = AI_PROVIDERS_[cfg.provider].label;
  if (out.refused) throw new Error(who + ' declined to write this one');
  if (!String(out.text || '').trim()) throw new Error(who + ' returned no text' + (out.truncated ? ' (it ran out of output tokens)' : ''));
  return out;
}

/** Claude Messages API, raw HTTP (Apps Script has no Anthropic SDK). No temperature/top_p: API 2026-10-21 rejects them. */
function aiCallAnthropic_(cfg, system, user) {
  const body = {
    model: cfg.model,
    max_tokens: AI_MAX_OUTPUT_TOKENS_,
    system: system,
    messages: [{ role: 'user', content: user }]
  };
  // Claude 5-generation models take an effort level; a short DM needs little reasoning, so low keeps the bill small.
  if (/^claude-(opus|sonnet|haiku|fable|mythos)-5/.test(cfg.model)) body.output_config = { effort: 'low' };
  const headers = {};
  // If a safety classifier declines, the API retries on a suitable model inside the same call.
  if (/^claude-(opus-5|fable-5|mythos-5|sonnet-5-5)/.test(cfg.model)) {
    body.fallbacks = 'default';
    headers['anthropic-beta'] = AI_ANTHROPIC_FALLBACK_BETA_;
  }
  const res = aiFetch_(cfg, 'post', AI_ANTHROPIC_URL_ + '/messages', body, headers);
  const usage = res.usage || {};
  return {
    text: (res.content || []).filter(b => b && b.type === 'text').map(b => b.text).join(''),
    refused: res.stop_reason === 'refusal',
    truncated: res.stop_reason === 'max_tokens',
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens
  };
}

/** OpenAI Chat Completions, also spoken by OpenRouter, Groq, DeepSeek, Together and most others. */
function aiCallOpenAiStyle_(cfg, system, user) {
  const isOpenAi = cfg.provider === 'openai';
  const body = {
    model: cfg.model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
  };
  // OpenAI's current models want max_completion_tokens; most compatible APIs still read max_tokens.
  if (isOpenAi) body.max_completion_tokens = AI_MAX_OUTPUT_TOKENS_;
  else body.max_tokens = AI_MAX_OUTPUT_TOKENS_;
  const res = aiFetch_(cfg, 'post', (isOpenAi ? AI_OPENAI_URL_ : cfg.baseUrl) + '/chat/completions', body);
  const choice = (res.choices || [])[0] || {};
  const content = choice.message ? choice.message.content : '';
  const usage = res.usage || {};
  return {
    text: Array.isArray(content) ? content.map(c => (c && c.text) || '').join('') : String(content || ''),
    refused: choice.finish_reason === 'content_filter' || !!(choice.message && choice.message.refusal),
    truncated: choice.finish_reason === 'length',
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens
  };
}

/** Google Gemini generateContent. */
function aiCallGemini_(cfg, system, user) {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { maxOutputTokens: AI_MAX_OUTPUT_TOKENS_ }
  };
  const url = AI_GEMINI_URL_ + '/models/' + encodeURIComponent(geminiModelId_(cfg.model)) + ':generateContent';
  const res = aiFetch_(cfg, 'post', url, body);
  const cand = (res.candidates || [])[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  const usage = res.usageMetadata || {};
  const reason = cand ? String(cand.finishReason || '') : '';
  return {
    text: parts.filter(p => p && !p.thought).map(p => p.text || '').join(''),
    refused: !cand || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(reason),
    truncated: reason === 'MAX_TOKENS',
    inputTokens: usage.promptTokenCount,
    outputTokens: Number(usage.candidatesTokenCount || 0) + Number(usage.thoughtsTokenCount || 0)
  };
}

// ---------- daily budget ----------

function aiUsageKey_(kind) {
  return 'AI_' + kind + '_' + todayKey_();
}

function aiDailyLimit_() {
  return Math.max(0, Math.floor(settingNum_('AI_DAILY_LIMIT')));
}

function aiCallsToday_() {
  return Number(PropertiesService.getScriptProperties().getProperty(aiUsageKey_('CALLS')) || 0);
}

function aiCallsLeftToday_() {
  return Math.max(0, aiDailyLimit_() - aiCallsToday_());
}

function aiRecordCall_(tokens) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty(aiUsageKey_('CALLS'), String(aiCallsToday_() + 1));
  props.setProperty(aiUsageKey_('TOKENS'), String(Number(props.getProperty(aiUsageKey_('TOKENS')) || 0) + (Number(tokens) || 0)));
}

function aiLimitError_() {
  const limit = aiDailyLimit_();
  const err = new Error(limit === 0
    ? 'AI writing is switched off (AI calls per day is 0 in Settings).'
    : 'Today\'s AI limit is used up (' + limit + ' calls; "AI calls per day" in Settings). It resets tomorrow.');
  err.limit = true;
  return err;
}

// ---------- the DM ----------

function aiDmSystemPrompt_() {
  const extra = settingStr_('AI_DM_INSTRUCTIONS');
  return [
    'You write one cold direct message (WhatsApp, LinkedIn or Instagram) from Alex Morgan of Example Studio to the business described in the lead data.',
    'Alex builds small, practical automations on tools a business already uses (Google Sheets, WhatsApp, email): instant replies to enquiries, quotes, follow-ups, payment and appointment reminders, order updates. He can build a working pilot on their real workflow before they commit to anything.',
    '',
    'Write it like a busy founder texting another founder:',
    '- 20 to 40 words, plain text, mostly lowercase, one or two short paragraphs.',
    '- Start with "hey <first name>," or just "hey," when no first name is given.',
    '- Mention one specific, true detail from the lead data (what they sell, where they are, or a fact from the research). Never invent facts, numbers, reviews or names.',
    '- Ask exactly one short question about a manual task their kind of business usually has, say in a few words what Alex could automate for them, and end with a soft ask such as "worth a quick chat?".',
    '- Never use em dashes or en dashes. Never use the word "free": the pilot is never free. No emojis, hashtags, links, quotes or placeholders.',
    '- Avoid salesy or AI-sounding words: leverage, streamline, seamless, unlock, game changer, synergy, revolutionize, cutting-edge, delve, elevate, empower.',
    '- Do not sign off. The signature "' + AI_DM_SIGNATURE_ + '" is added after your text.',
    '',
    'Reply with the message text only.'
  ].join('\n') + (extra ? '\n\nExtra instructions from the sender (the rules above still apply): ' + extra : '');
}

/** The lead's facts for the model, each field trimmed so one call stays small. */
function aiDmLeadPrompt_(lead) {
  const clip = v => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, AI_FIELD_MAX_CHARS_);
  const fields = [
    ['First name', lead.firstName], ['Company', lead.company], ['Country', lead.country], ['City', lead.city],
    ['Niche', lead.niche], ['Category', lead.category], ['Website', lead.website],
    ['Research anchor', lead.anchor], ['Research dossier', lead.dossier],
    ['Current template DM (context only, write something better, do not copy it)', lead.dm]
  ].filter(f => {
    const v = clip(f[1]);
    return v && v !== 'Unknown' && v !== 'your team';
  });
  return 'Lead data (scraped from public directories, may be messy):\n' +
    fields.map(f => '- ' + f[0] + ': ' + clip(f[1])).join('\n') + '\n\nWrite the DM.';
}

/** Tidies a model reply into the stored DM: no wrapping quotes or labels, no dashes, our signature at the end. */
function finishAiDm_(raw) {
  return finishAiText_(raw, AI_DM_SIGNATURE_);
}

/** Same clean-up for any AI text (DMs, email replies), then the given signature. */
function finishAiText_(raw, signature) {
  let t = String(raw || '').replace(/\r\n?/g, '\n').trim();
  t = t.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/, '').trim();
  t = t.replace(/^(message|dm|draft|reply|email|here(?:'s| is) (?:the|your|my) (?:message|dm|reply|email|draft))\s*:\s*/i, '');
  t = t.replace(/^subject:[^\n]*\n+/i, ''); // replies go in the thread with its own subject
  if (/^["“].*["”]$/s.test(t)) t = t.slice(1, -1).trim();
  // Drop a sign-off the model added anyway (whole closing lines only, e.g. "Cheers," / "- Alex" / a phone number).
  const lines = t.split('\n');
  const signOff = /^\s*[-–—]*\s*((best|kind|warm)?\s*regards|best|cheers|thanks|thank you|alex(\s+morgan)?\b[^\n]{0,40}|example\.com|\+?\d[\d\s().-]{7,})?[\s,.!]*$/i;
  while (lines.length > 1 && signOff.test(lines[lines.length - 1])) lines.pop();
  t = lines.join('\n');
  // Never ship a dash: "a — b" → "a, b" (within a line; a dash opening a line is dropped).
  t = t.replace(/[ \t]*[—–][ \t]*/g, ', ').replace(/^, /gm, '').replace(/,[ \t]*([,.?!])/g, '$1');
  t = t.replace(/^[=+\-@\s]+/, ''); // never starts like a spreadsheet formula
  t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return t ? t + '\n\n' + signature : '';
}

/** Problems with a finished DM (empty = OK). The lead's own company name is ignored, like copywriter.js's lint. */
function lintAiDm_(text, company) {
  return lintAiText_(text, company, { maxWords: AI_DM_MAX_WORDS_, minWords: 10, allowLinks: false });
}

/**
 * Problems with finished AI text (empty = OK).
 * @param {{maxWords:number, minWords:number, allowLinks:boolean}} rules
 */
function lintAiText_(text, company, rules) {
  if (!String(text || '').trim()) return ['is empty'];
  const name = String(company || '').trim();
  const ours = name.length > 2 ? String(text).split(name).join(' ') : String(text);
  const problems = [];
  AI_DM_BANNED_.forEach(b => {
    if (rules.allowLinks && b[1] === 'a link') return;
    if (b[0].test(ours)) problems.push('uses ' + b[1]);
  });
  if (/\bfree\b/i.test(ours.replace(/\bfeel free\b/gi, ''))) problems.push('uses the word "free" (the pilot is never free)');
  const words = String(text).split(/\s+/).filter(Boolean).length;
  if (words > rules.maxWords) problems.push('is ' + words + ' words (the limit is ' + rules.maxWords + ' including the signature)');
  if (words < rules.minWords) problems.push('is only ' + words + ' words');
  return problems;
}

/** One call, plus one retry with the problems spelled out if the draft breaks a rule. Throws if both break one. */
function aiWriteChecked_(cfg, system, user, finish, lint, kind) {
  let draft = aiComplete_(cfg, system, user);
  let text = finish(draft.text);
  let problems = lint(text);
  if (problems.length) {
    const retry = user + '\n\nYour last draft was:\n' + String(draft.text).trim().slice(0, 1500) +
      '\n\nAfter adding the signature it ' + problems.join('; ') + '. Write a new ' + kind + ' that follows every rule.';
    draft = aiComplete_(cfg, system, retry);
    text = finish(draft.text);
    problems = lint(text);
    if (problems.length) throw new Error('the AI draft broke the ' + kind + ' rules twice (it ' + problems.join('; ') + '), so nothing was saved');
  }
  return text;
}

/** Writes one lead's DM. */
function aiWriteDmForLead_(cfg, lead) {
  return aiWriteChecked_(cfg, aiDmSystemPrompt_(), aiDmLeadPrompt_(lead), finishAiDm_, t => lintAiDm_(t, lead.company), 'DM');
}

// ---------- AI reply to someone who answered ----------

function aiReplySystemPrompt_() {
  const extra = settingStr_('AI_REPLY_INSTRUCTIONS');
  const booking = settingStr_('BOOKING_LINK');
  return [
    'You write Alex Morgan\'s email reply to a business owner who answered his cold email.',
    'About Alex: he runs Example Studio and builds small, practical automations on tools a business already uses (Google Sheets, WhatsApp, email): instant replies to enquiries, quotes, follow-ups, payment and appointment reminders, order updates.',
    'How he starts with a new client: a 15 minute call where they walk him through the workflow; then he builds a pilot on their real workflow so they see the time and cost it saves; if it is worth it, they agree one fixed price for the full setup before he starts; they own everything, and most setups are live in 1 to 2 weeks. Past work: example.com/work',
    '',
    'Rules:',
    '- Answer what they actually wrote. If they asked something, answer plainly from the facts above. If the facts above do not cover it (an exact price, a guarantee), say it depends on their workflow and the short call settles it.',
    '- Interested or asking for details: answer, then propose the 15 minute call and ask for a time that suits them or their number.' +
      (booking ? ' Also offer his booking link so they can pick a time themselves: ' + booking : ''),
    '- Said no or not now: thank them in a line or two, do not push, leave the door open.',
    '- Unclear: ask one short question to understand what they need.',
    '- 30 to 120 words, plain text email, friendly and direct, mostly lowercase like his other emails. Start with "hi <first name>," or just "hi," when no first name is given.',
    '- Never use em dashes or en dashes. Never say the pilot or anything else is "free". Never invent prices, clients, results or facts. No placeholders like [time] or {name}.',
    '- Do not sign off and do not write a subject line: his signature is added after your text and the reply goes in the same thread.',
    '',
    'Reply with the email body only.'
  ].join('\n') + (extra ? '\n\nExtra instructions from the sender (the rules above still apply): ' + extra : '');
}

function aiReplyLeadPrompt_(lead, reply) {
  const clip = (v, max) => String(v === null || v === undefined ? '' : v).trim().slice(0, max || AI_FIELD_MAX_CHARS_);
  const facts = [
    ['First name', lead.firstName], ['Company', lead.company], ['Country', lead.country], ['City', lead.city],
    ['Niche', lead.niche], ['Website', lead.website], ['Research anchor', lead.anchor]
  ].filter(f => {
    const v = clip(f[1]);
    return v && v !== 'Unknown' && v !== 'your team';
  });
  return 'Lead:\n' + facts.map(f => '- ' + f[0] + ': ' + clip(f[1]).replace(/\s+/g, ' ')).join('\n') +
    (lead.intent ? '\n\nOur classifier read their reply as: ' + clip(lead.intent, 80) : '') +
    (String(lead.e1 || '').trim() ? '\n\nThe cold email Alex sent them first:\n"""\n' + clip(lead.e1, 1500) + '\n"""' : '') +
    '\n\nTheir latest reply (quoted history removed):\n"""\n' + clip(reply.text, 3000) + '\n"""\n\nWrite Alex\'s reply.';
}

function finishAiReply_(raw) {
  return finishAiText_(raw, AI_REPLY_SIGNATURE_);
}

function lintAiReply_(text, company) {
  return lintAiText_(text, company, { maxWords: AI_REPLY_MAX_WORDS_, minWords: 8, allowLinks: true });
}

/**
 * Drafts a reply to a lead who answered: reads their latest reply in full, writes an answer with the connected
 * model (counted against AI_DAILY_LIMIT) and saves it in "AI Reply Draft". Nothing is sent: you check it, edit it
 * if needed, and send it from the dashboard ("Send this reply" → sendBranchReply_ with DRAFT).
 */
function aiDraftReply_(leadId) {
  const cfg = aiConfig_();
  if (!cfg) throw new Error('No AI model is connected. Connect one under "🤖 AI Cold DM Writer" on the dashboard.');
  if (aiCallsLeftToday_() <= 0) throw aiLimitError_();
  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  const lead = table.row(i);
  if (ENGAGED_STATUSES.indexOf(lead.status) === -1) {
    throw new Error('AI replies are for leads who answered you. ' + leadId + ' is ' + lead.status + '.');
  }
  const reply = latestReplyText_(lead);
  if (!reply.text) throw new Error('Couldn\'t find ' + leadId + '\'s reply text. Click "Scan Inbox" first.');
  const draft = aiWriteChecked_(cfg, aiReplySystemPrompt_(), aiReplyLeadPrompt_(lead, reply), finishAiReply_,
    t => lintAiReply_(t, lead.company), 'reply');
  table.ensureColumns([REPLY_DRAFT_HEADER]);
  table.write(i, { replyDraft: draft });
  return { leadId: String(leadId), draft: draft, theirReply: reply.text, replySource: reply.source, model: cfg.model, callsLeftToday: aiCallsLeftToday_() };
}

/**
 * Writes and saves AI Cold DMs for the given leads (max 25 per call).
 * Leads whose DM was already written by AI or edited by hand are skipped unless opts.force (single-lead "rewrite").
 * Stops early on an API error (bad key, unknown model, quota), the daily AI limit, or the run time budget.
 */
function aiWriteDms_(leadIds, opts) {
  opts = opts || {};
  const cfg = aiConfig_();
  if (!cfg) throw new Error('No AI model is connected. Connect one under "🤖 AI Cold DM Writer" on the dashboard.');
  const ids = [];
  (Array.isArray(leadIds) ? leadIds : [leadIds]).forEach(v => {
    const id = String(v === null || v === undefined ? '' : v).trim();
    if (id && ids.indexOf(id) === -1) ids.push(id);
  });
  if (!ids.length) throw new Error('Pick at least one lead.');
  if (ids.length > AI_BULK_MAX_) throw new Error('At most ' + AI_BULK_MAX_ + ' leads per click (Apps Script\'s time limit, and it keeps the AI spend visible).');
  if (aiCallsLeftToday_() <= 0) throw aiLimitError_();
  pruneSendCounters_();

  const table = new LeadTable_();
  table.ensureColumns(table.colIndex('dm') === -1 ? [COLS.dm[0], DM_BY_HEADER] : [DM_BY_HEADER]);
  const pos = {};
  table.column('id').forEach((v, i) => { pos[String(v).trim()] = i; });
  const dmBy = table.column('dmBy');
  const deadline = Date.now() + RUN_BUDGET_MS;
  const res = { requested: ids.length, written: 0, skippedExisting: 0, notFound: 0, failed: 0, errors: [], stoppedEarly: false, message: '', dms: [] };

  for (let n = 0; n < ids.length; n++) {
    const id = ids[n];
    if (Date.now() > deadline) {
      res.stoppedEarly = true;
      res.message = OUT_OF_TIME_MESSAGE;
      break;
    }
    const i = pos[id];
    if (i === undefined) { res.notFound++; continue; }
    if (!opts.force && String(dmBy[i] || '').trim()) { res.skippedExisting++; continue; }
    if (aiCallsLeftToday_() <= 0) { res.message = aiLimitError_().message; break; }
    try {
      const dm = aiWriteDmForLead_(cfg, table.row(i));
      table.write(i, { dm: dm, dmBy: 'AI: ' + cfg.model + ', ' + fmtDate_(new Date()) });
      res.written++;
      res.dms.push({ leadId: id, dm: dm });
    } catch (e) {
      res.failed++;
      res.errors.push(id + ': ' + e.message);
      if (e.status || e.limit) { // the rest would fail the same way: don't keep spending
        res.message = e.message;
        break;
      }
    }
  }
  SpreadsheetApp.flush();
  if (ids.length === 1 && res.failed === 1) throw new Error(res.errors[0].replace(/^[^:]*:\s*/, ''));
  const st = aiStatus_();
  res.model = cfg.model;
  res.callsToday = st.callsToday;
  res.callsLeftToday = st.callsLeftToday;
  return res;
}

// ---------- Personalised Cold Email (Email 1, Bump, Breakup) ----------

function aiEmailSystemPrompt_() {
  const extra = settingStr_('AI_DM_INSTRUCTIONS');
  return [
    'You write a personalised, high-converting B2B cold email sequence from Alex Morgan of Example Studio (example.com) to a business founder.',
    'Alex designs practical automations on tools businesses already use (Google Sheets, WhatsApp, email) to eliminate manual quote turnaround, enquiry response lag, and repetitive admin.',
    '',
    'RULES FOR EMAIL 1 (Initial Outreach):',
    '- 50 to 95 words (strictly under 110 words total).',
    '- Tone: direct, conversational, builder-to-founder, peer-to-peer. Never sound like a generic AI or marketer.',
    '- Mention one specific, true detail from the lead data (what they sell, where they are, or their real reputation/catalog). Never invent facts or numbers.',
    '- Identify the typical operational bottleneck in their industry (e.g. quote turnaround delay on enquiries, manual quotation prep from Excel).',
    '- Offer a practical evaluation pilot on their real workflow to evaluate time saved. NEVER use the word "free": the pilot is never free labor.',
    '- Strictly NO em dashes (—) or en dashes (–) anywhere.',
    '- Avoid generic AI buzzwords: delve, testament, elevate, skyrocket, synergy, game-changer, unlock, harness, revolutionize, cutting-edge, empower, "hope this email finds you well".',
    '- Sign off with "Alex".',
    '',
    'RULES FOR BUMP (Follow-up 1):',
    '- Under 50 words. Threaded naturally in the same conversation. No em dashes, never "free". Sign off with "Alex".',
    '',
    'RULES FOR BREAKUP (Final follow-up):',
    '- Under 50 words. Polite closure assuming timing is not right now. Sign off with "Alex".',
    '',
    'FORMAT:',
    'Return ONLY valid JSON (no markdown triple backticks) with keys: "subject", "body", "bump", "breakup".'
  ].join('\n') + (extra ? '\n\nExtra instructions from the sender (the rules above still apply): ' + extra : '');
}

function aiEmailLeadPrompt_(lead) {
  const clip = v => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, AI_FIELD_MAX_CHARS_);
  const fields = [
    ['First name', lead.firstName], ['Company', lead.company], ['Country', lead.country], ['City', lead.city],
    ['Niche', lead.niche], ['Category', lead.category], ['Website', lead.website],
    ['Research anchor', lead.anchor], ['Research dossier', lead.dossier]
  ].filter(f => {
    const v = clip(f[1]);
    return v && v !== 'Unknown' && v !== 'your team';
  });
  return 'Lead data:\n' +
    fields.map(f => '- ' + f[0] + ': ' + clip(f[1])).join('\n') + '\n\nWrite the Email 1 subject, Email 1 body, Bump, and Breakup as JSON.';
}

function parseAiEmailResponse_(raw) {
  let text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    parsed = {
      subject: (text.match(/"subject"\s*:\s*"([^"]+)"/i) || [])[1] || 'Quick question on your workflow',
      body: (text.match(/"body"\s*:\s*"([^"]+)"/i) || [])[1] || text.slice(0, 350),
      bump: (text.match(/"bump"\s*:\s*"([^"]+)"/i) || [])[1] || 'Following up on this. Worth a 15-minute workflow review call?',
      breakup: (text.match(/"breakup"\s*:\s*"([^"]+)"/i) || [])[1] || 'Assuming timing is off right now. If your team revisits workflow automation later, feel free to reach out. Best, Alex'
    };
  }

  const clean = s => String(s || '').replace(/[—–]/g, ', ').replace(/\s+/g, ' ').trim();
  return {
    subject: clean(parsed.subject),
    body: clean(parsed.body),
    bump: clean(parsed.bump),
    breakup: clean(parsed.breakup)
  };
}

function lintAiEmail_(email, company) {
  if (!email || !email.body || !email.subject) return ['Email 1 body or subject is missing'];
  const allText = [email.subject, email.body, email.bump, email.breakup].join('\n');
  const problems = [];
  if (/[—–]/.test(allText)) problems.push('contains em/en dashes');
  if (/\bfree\b/i.test(allText)) problems.push('uses the prohibited word "free"');
  const words = email.body.split(/\s+/).filter(Boolean).length;
  if (words > 120) problems.push('Email 1 body is ' + words + ' words (must be under 110 words)');
  if (words < 20) problems.push('Email 1 body is too short (' + words + ' words)');
  AI_DM_BANNED_.forEach(([re, desc]) => {
    if (re.test(allText)) problems.push('contains ' + desc);
  });
  return problems;
}

function aiWriteEmailForLead_(leadId, opts) {
  opts = opts || {};
  const cfg = aiConfig_();
  if (!cfg) throw new Error('No AI model is connected. Connect one under "🤖 AI Cold DM Writer" on the dashboard.');
  if (aiCallsLeftToday_() <= 0) throw aiLimitError_();

  const table = new LeadTable_();
  const i = table.findIndexById(leadId);
  const lead = table.row(i);

  let draft = aiComplete_(cfg, aiEmailSystemPrompt_(), aiEmailLeadPrompt_(lead));
  let email = parseAiEmailResponse_(draft.text);
  let problems = lintAiEmail_(email, lead.company);

  if (problems.length) {
    const retryPrompt = aiEmailLeadPrompt_(lead) + '\n\nYour previous draft had problems: ' + problems.join('; ') +
      '. Rewrite it following every rule strictly. Under 110 words, no em dashes, never use "free", return valid JSON.';
    draft = aiComplete_(cfg, aiEmailSystemPrompt_(), retryPrompt);
    email = parseAiEmailResponse_(draft.text);
    problems = lintAiEmail_(email, lead.company);
    if (problems.length) throw new Error('AI draft broke email rules twice (' + problems.join('; ') + '), so nothing was saved.');
  }

  table.ensureColumns(['Email Written By', 'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)', 'Email 4 Body (Breakup)']);
  const timestamp = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm');
  table.write(i, {
    subject: email.subject,
    e1: email.body,
    bump: email.bump,
    breakup: email.breakup,
    emailBy: 'AI: ' + cfg.model + ', ' + timestamp
  });
  SpreadsheetApp.flush();

  return {
    success: true,
    leadId: String(leadId),
    subject: email.subject,
    body: email.body,
    bump: email.bump,
    breakup: email.breakup,
    model: cfg.model,
    callsLeftToday: aiCallsLeftToday_()
  };
}

function aiWriteEmails_(leadIds, opts) {
  opts = opts || {};
  const cfg = aiConfig_();
  if (!cfg) throw new Error('No AI model is connected. Connect one under "🤖 AI Cold DM Writer" on the dashboard.');
  const ids = [];
  (Array.isArray(leadIds) ? leadIds : [leadIds]).forEach(v => {
    const id = String(v === null || v === undefined ? '' : v).trim();
    if (id && ids.indexOf(id) === -1) ids.push(id);
  });
  if (!ids.length) throw new Error('Pick at least one lead.');
  if (ids.length > AI_BULK_MAX_) throw new Error('At most ' + AI_BULK_MAX_ + ' leads per click.');

  let written = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];

  for (let n = 0; n < ids.length; n++) {
    if (aiCallsLeftToday_() <= 0) break;
    try {
      aiWriteEmailForLead_(ids[n], opts);
      written++;
    } catch (err) {
      if (err.limit) break;
      failed++;
      errors.push(ids[n] + ': ' + err.message);
    }
  }

  return {
    written: written,
    skipped: skipped,
    failed: failed,
    errors: errors,
    callsLeftToday: aiCallsLeftToday_(),
    message: 'Generated ' + written + ' AI cold email' + (written === 1 ? '' : 's') + '.' +
      (failed ? ' (' + failed + ' failed)' : '')
  };
}
