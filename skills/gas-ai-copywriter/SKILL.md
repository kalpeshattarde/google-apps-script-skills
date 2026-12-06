---
name: gas-ai-copywriter
description: High-converting AI copywriting and personalization for cold outreach, emails, and DMs on Google Apps Script. 12 B2B niche prompt frameworks, strict anti-AI linting (no em dashes, mobile DMs under 50 words, emails under 120 words), dynamic token merging, API rate limiting, and daily budget guards. Use when generating personalized cold copy, sales emails, and social DMs.
---

# High-Converting AI Copywriting & Personalization Engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational architecture extracted from `apps/cold-email-engine/lib/copywriter.js` and `src/AiWriter.gs`.

## 1. The Anti-AI Copywriting Rules

Prospects immediately delete emails that read like standard AI output. All generated copy must strictly adhere to these non-negotiable linting rules:

| Rule | Violation Example | Correct Pattern |
|---|---|---|
| **Zero Em Dashes (`—`)** | "We help founders—especially in tech—grow." | Use commas or short periods: "We help founders, especially in tech. We drive growth." |
| **No Robotic AI Jargon** | "Delve into", "testament", "tapestry", "seamlessly", "revolutionary", "supercharge" | Plain conversational language: "look at", "shows", "smoothly", "grow", "fix" |
| **Mobile-First Length Cap** | 300-word wall of text | **Cold DMs:** under 50 words. **Initial cold emails:** under 120 words. |
| **Single Concrete Call-to-Action** | Asking for a 30-min call, sending a deck, and asking for referrals in one email | Single low-friction ask: "Open to seeing a 2-min workflow demo?" |
| **Genuine Pilot, Never "Free"** | "Offering a 100% free trial" (triggers spam filters) | "Open to trying a 14-day workflow pilot for your team?" |

---

## 2. The 12 B2B Industry Niche Frameworks

The engine provides specialized prompt hooks across 12 distinct industries:

1. **Software & SaaS:** Focus on reducing churn, accelerating user onboarding, and engineering team velocity.
2. **Manufacturing & Industrial:** Focus on equipment downtime, raw material waste, and supplier lead times.
3. **Healthcare & Clinics:** Focus on patient no-shows, appointment scheduling, and HIPAA/NABH compliance paperwork.
4. **Real Estate & Property:** Focus on lead response time (< 5 min), broker commission tracking, and buyer site visits.
5. **E-Commerce & D2C:** Focus on abandoned cart recovery, RTO (Return to Origin) reduction, and repeat purchase rates.
6. **Financial Services & Accounting:** Focus on reconciliation turnaround, GST/tax filing deadlines, and A/R aging.
7. **Coaching & EdTech:** Focus on student attendance, batch fee collection, and assignment grading automation.
8. **Logistics & Warehousing:** Focus on fleet route optimization, fuel leakage, and proof-of-delivery tracking.
9. **Consulting & Agencies:** Focus on billable utilization, client reporting automation, and proposal-to-close cycle.
10. **Hospitality & Events:** Focus on group booking conversions, banquet hall utilization, and review generation.
11. **Solar & Clean Energy:** Focus on rooftop solar subsidy processing, site inspection scheduling, and inverter telemetry.
12. **Retail & Franchises:** Focus on store inventory audits, supplier purchase orders, and daily cash reconciliation.

---

## 3. Dynamic Token Merging Engine

Merge variables must handle missing data gracefully without rendering raw placeholders:

```javascript
function mergeTokens_(template, lead) {
  const defaults = {
    FirstName: lead.firstName || 'there',
    Company: lead.company ? lead.company.trim() : 'your team',
    City: lead.city || 'your area',
    PainPoint: lead.painPoint || 'manual spreadsheet reconciliation',
    Offer: lead.offer || 'an automated workflow pilot'
  };

  return template.replace(/\{\{(\w+)\}\}/g, function (match, key) {
    return Object.prototype.hasOwnProperty.call(defaults, key) ? defaults[key] : match;
  });
}
```

---

## 4. API Rate Limiting & Daily Budget Guard

AI calls must run under strict quota protection:
- **Never from Triggers:** Never call generative AI models from automated background triggers. AI generation runs only from an explicit user dashboard click.
- **Daily Limit:** Enforce `AI_DAILY_LIMIT` (e.g. 50 calls/day) tracked in `Script Properties`.
- **Backoff & Jitter:** Handle HTTP 429 rate limits from Gemini / Claude APIs with exponential backoff.

```javascript
function callAiWriter_(prompt, ctx) {
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const countKey = 'AI_USAGE_' + today;
  const currentCount = parseInt(props.getProperty(countKey) || '0', 10);
  const dailyLimit = parseInt(props.getProperty('AI_DAILY_LIMIT') || '50', 10);

  if (currentCount >= dailyLimit) {
    throw AppError('RATE_LIMIT', 'Daily AI generation quota reached (' + dailyLimit + '/day). Resets at midnight.');
  }

  const responseText = AiClient.generateText(prompt);
  props.setProperty(countKey, String(currentCount + 1));
  return responseText;
}
```

---

## 5. Verification Checklist

- [ ] All generated copy checked against anti-AI lint rules (zero em dashes, no forbidden buzzwords).
- [ ] Word counts validated: DMs $\le$ 50 words; initial cold emails $\le$ 120 words.
- [ ] Fallback tokens defined so missing lead fields never output `{{FirstName}}` or `undefined`.
- [ ] AI calls restricted to interactive user actions; zero AI invocations inside background triggers.
- [ ] Daily API budget counter checked and incremented in `Script Properties`.
