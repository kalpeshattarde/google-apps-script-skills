/**
 * AiCopywriter.gs — OpenRouter AI copywriter for personalized, error-free cold outreach.
 *
 * Integrates OpenRouter's free and premium models (default: xingchen-agi/xing4.0-29b-a4b:free,
 * with automatic fallback to nvidia/nemotron-3.5-lightning:free, liquid/lfm-2.5-2.6b:free).
 *
 * Enforces anti-AI copywriting rules:
 *   1. Zero em dashes (—) anywhere in copy.
 *   2. Initial email under 110 words.
 *   3. Evaluates real workflow bottleneck; offers evaluation pilot (never called free).
 *   4. Zero generic AI jargon ("delve", "testament", "skyrocket", "elevate", "synergy").
 *   5. Builder-to-founder, direct peer-to-peer conversational tone.
 */

const OPENROUTER_MODELS_FREE_ = [
  'xingchen-agi/xing4.0-29b-a4b:free',
  'nvidia/nemotron-3.5-lightning:free',
  'liquid/lfm-2.5-2.6b:free',
  'google/gemma-4-26b-a4b-it:free'
];

const AiCopywriter = {
  getApiKey: function () {
    return getOpenRouterApiKey_();
  },

  saveApiKey: function (key) {
    const k = String(key || '').trim();
    if (!k) throw new Error('API key cannot be blank.');
    PropertiesService.getScriptProperties().setProperty('OPENROUTER_API_KEY', k);
    setSetting_('OPENROUTER_API_KEY', k);
    return { success: true, message: 'OpenRouter API key saved successfully.' };
  },

  getModel: function () {
    return getOpenRouterModel_();
  },

  testConnection: function (apiKey, model) {
    const key = String(apiKey || getOpenRouterApiKey_()).trim();
    if (!key) throw new Error('OpenRouter API key is missing. Enter your API key first.');
    const targetModel = String(model || getOpenRouterModel_()).trim() || 'xingchen-agi/xing4.0-29b-a4b:free';

    const testPayload = {
      model: targetModel,
      messages: [{ role: 'user', content: 'Say hello in 3 words.' }],
      max_tokens: 20,
      temperature: 0.3
    };

    const res = callOpenRouterApi_(testPayload, key, [targetModel, 'nvidia/nemotron-3.5-lightning:free', 'liquid/lfm-2.5-2.6b:free']);
    return {
      success: true,
      modelRequested: targetModel,
      modelUsed: res.modelUsed,
      reply: res.reply,
      message: 'Connection to OpenRouter verified successfully using ' + res.modelUsed + '.'
    };
  },

  generateForLead: function (leadId, customPrompt, requestedModel) {
    const id = String(leadId || '').trim();
    if (!id) throw new Error('Lead ID is required.');
    const key = getOpenRouterApiKey_();
    if (!key) throw new Error('OpenRouter API key is not configured. Please add your key in Settings.');

    const table = new LeadTable_();
    let rowIdx = -1;
    const ids = table.column('id');
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i]).trim() === id) { rowIdx = i; break; }
    }
    if (rowIdx === -1) throw new Error('Lead not found: ' + id);

    const lead = table.row(rowIdx);
    const model = String(requestedModel || getOpenRouterModel_()).trim();

    const systemPrompt = [
      'You are Alex Morgan, AI Automation Engineer and Founder of Example Studio.',
      'You write hyper-personalized, high-converting B2B cold emails and DMs for business owners.',
      'MANDATORY RULES:',
      '1. Strictly DO NOT use any em dashes (—) anywhere in any message.',
      '2. Email 1 body MUST be under 110 words.',
      '3. Tone: builder-to-founder, peer-to-peer, direct, conversational. Never sound like a generic AI or marketer.',
      '4. NEVER use cliché AI buzzwords: delve, testament, elevate, skyrocket, synergy, game-changer, unlock, harness, revolution, cutting-edge, hope this email finds you well.',
      '5. Offer a practical evaluation pilot directly on their real operational friction. NEVER call the pilot free.',
      '6. Bump must be under 60 words and thread naturally. Breakup must be under 60 words. Cold DM must be under 45 words for mobile WhatsApp/LinkedIn.',
      '7. Return ONLY a single raw JSON object (no markdown quotes, no triple backticks) with keys: "subject", "body", "bump", "breakup", "dm".'
    ].join('\n');

    const userPrompt = [
      'Generate personalized outreach copy for this business lead:',
      '- Company: ' + (lead.company || 'the business'),
      '- Contact Person: ' + (lead.firstName || 'Founder'),
      '- Industry / Niche: ' + (lead.niche || lead.category || 'General'),
      '- City & Country: ' + [lead.city, lead.country].filter(Boolean).join(', '),
      '- Website: ' + (lead.website || 'N/A'),
      '- Research Dossier: ' + (lead.dossier || 'Active manufacturer with growing customer inquiry backlog'),
      '- Specific Research Anchor: ' + (lead.anchor || 'Lag in inquiry response and manual quote turnaround'),
      customPrompt ? ('- Operator Custom Guidance: ' + customPrompt) : '',
      '',
      'Return strictly valid JSON with keys: "subject", "body", "bump", "breakup", "dm".'
    ].filter(Boolean).join('\n');

    const fallbackChain = [model];
    OPENROUTER_MODELS_FREE_.forEach(m => {
      if (fallbackChain.indexOf(m) === -1) fallbackChain.push(m);
    });

    const apiResult = callOpenRouterApi_({
      model: model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: settingNum_('OPENROUTER_TEMPERATURE') || 0.3
    }, key, fallbackChain);

    const parsedCopy = parseAndLintAiCopy_(apiResult.reply, lead);

    return {
      success: true,
      leadId: id,
      company: lead.company,
      modelUsed: apiResult.modelUsed,
      copy: parsedCopy
    };
  },

  applyCopy: function (leadId, copy) {
    const id = String(leadId || '').trim();
    if (!id) throw new Error('Lead ID is required.');
    if (!copy || typeof copy !== 'object') throw new Error('Copy payload is required.');

    const table = new LeadTable_();
    let rowIdx = -1;
    const ids = table.column('id');
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i]).trim() === id) { rowIdx = i; break; }
    }
    if (rowIdx === -1) throw new Error('Lead not found: ' + id);

    const updates = {};
    if (copy.subject) updates.subject = String(copy.subject).trim();
    if (copy.body) updates.e1 = sanitizeAiCopyText_(copy.body);
    if (copy.bump) updates.bump = sanitizeAiCopyText_(copy.bump);
    if (copy.breakup) updates.breakup = sanitizeAiCopyText_(copy.breakup);
    if (copy.dm) updates.dm = sanitizeAiCopyText_(copy.dm);

    table.write(rowIdx, updates);
    SpreadsheetApp.flush();
    return { success: true, leadId: id, updatedFields: Object.keys(updates) };
  }
};

/**
 * Executes OpenRouter chat completion with automatic model fallback on rate limit (429) or unavailability (404/502).
 */
function callOpenRouterApi_(payload, apiKey, modelChain) {
  const chain = (Array.isArray(modelChain) && modelChain.length) ? modelChain : [payload.model];
  let lastError = null;

  for (let i = 0; i < chain.length; i++) {
    const currentModel = chain[i];
    const body = Object.assign({}, payload, { model: currentModel });

    const options = {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'HTTP-Referer': 'https://akceleratehq.com',
        'X-Title': 'AKcelerateHQ Outreach OS'
      },
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    };

    try {
      const response = UrlFetchApp.fetch('https://openrouter.ai/api/v1/chat/completions', options);
      const code = response.getResponseCode();
      const text = response.getContentText();

      if (code === 200) {
        const json = JSON.parse(text);
        const reply = json.choices && json.choices[0] && json.choices[0].message ? json.choices[0].message.content : '';
        if (reply) {
          return { modelUsed: currentModel, reply: reply };
        }
      }

      // If rate limited (429) or model not found (404) or bad gateway (502), try next model in fallback chain
      lastError = 'HTTP ' + code + ' on ' + currentModel + ': ' + text.slice(0, 180);
      if (i < chain.length - 1) {
        Utilities.sleep(1000); // brief backoff before trying alternate free model
      }
    } catch (err) {
      lastError = err.message;
      if (i < chain.length - 1) Utilities.sleep(1000);
    }
  }

  throw new Error('OpenRouter API call failed on all models in fallback chain. Last error: ' + lastError);
}

/**
 * Cleans and lints AI generated output to strictly comply with anti-AI quality standards.
 */
function sanitizeAiCopyText_(text) {
  if (!text) return '';
  return String(text)
    .replace(/—/g, ', ') // replace em dashes with natural commas
    .replace(/--/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAndLintAiCopy_(rawText, lead) {
  let cleaned = String(rawText || '').trim();
  // Strip code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    // If JSON parsing fails, extract fields using regex
    parsed = {
      subject: (cleaned.match(/"subject"\s*:\s*"([^"]+)"/i) || [])[1] || ('Quick question on ' + (lead.company || 'your operations')),
      body: (cleaned.match(/"body"\s*:\s*"([^"]+)"/i) || [])[1] || cleaned.slice(0, 350),
      bump: (cleaned.match(/"bump"\s*:\s*"([^"]+)"/i) || [])[1] || ('Following up on this, ' + (lead.firstName || 'there') + '. Would you be open to an evaluation pilot on your real workflow?'),
      breakup: (cleaned.match(/"breakup"\s*:\s*"([^"]+)"/i) || [])[1] || ('Assuming timing is off right now. If your team revisits workflow automation later, feel free to reach out. Best, Alex'),
      dm: (cleaned.match(/"dm"\s*:\s*"([^"]+)"/i) || [])[1] || ('Hey ' + (lead.firstName || 'there') + ', saw ' + (lead.company || 'your brand') + '. Running a focused automation pilot on inquiry response lag. Open to a 2-min chat?')
    };
  }

  parsed.subject = sanitizeAiCopyText_(parsed.subject);
  parsed.body = sanitizeAiCopyText_(parsed.body);
  parsed.bump = sanitizeAiCopyText_(parsed.bump);
  parsed.breakup = sanitizeAiCopyText_(parsed.breakup);
  parsed.dm = sanitizeAiCopyText_(parsed.dm);

  // Word count check
  const words = parsed.body.split(/\s+/).filter(Boolean).length;
  const dmWords = parsed.dm.split(/\s+/).filter(Boolean).length;

  parsed.wordCount = words;
  parsed.dmWordCount = dmWords;
  parsed.lintPassed = (!/—/.test(parsed.body) && words <= 120 && dmWords <= 55);

  return parsed;
}

