---
name: akceleratehq-cold-email-engine
description: Master operational playbook and toolset for the AKcelerateHQ Google Apps Script Cold Email & Multi-Channel Outreach Engine. Covers RFC 2822 email threading, Hostinger Mail REST API delivery, 2-way reply classification, anti-AI copy generation across 12 niches, local timezone gating (10 AM-3 PM), automated warm-up ramp, and IndiaMart Lead Finder.
---

# AKcelerateHQ Cold Email Engine — Agent Skill Specification

This skill equips AI agents to operate, debug, test, and enhance the **AKcelerateHQ Outreach OS**.

---

## 1. Skill Capabilities & Trigger Routes

| Task | Primary File / Entry Point | Guidance Document |
|---|---|---|
| **Run tests and verify health** | `npm test` | [`VALIDATION-REPORT.md`](VALIDATION-REPORT.md) |
| **Deploy code updates to Google** | `npm run gas:push` / `npm run gas:release -- <target>` | [`AGENT-SETUP.md`](AGENT-SETUP.md) |
| **Inspect database schema** | `src/Config.gs` | [`CONNECTED_SHEETS.md`](CONNECTED_SHEETS.md) |
| **Update or craft cold copy** | `lib/copywriter.js` | [`PROMPT-GUIDE.md`](PROMPT-GUIDE.md) |
| **Write personalised Cold DMs with an AI model** | `src/AiWriter.gs` | [`USER-GUIDE.md`](USER-GUIDE.md) |
| **Search and import IndiaMart leads** | `lead-finder/server.js` | [`USER-GUIDE.md`](USER-GUIDE.md) |
| **Review platform lessons & bugs** | N/A | [`MEMORY.md`](MEMORY.md) |
| **Trace state machines and flows** | `src/CampaignEngine.gs` | [`APP-FLOWS.md`](APP-FLOWS.md) |

---

## 2. Invariable Technical Rules

1. **Test Verification Before Completion:** Always run `npm test` before concluding any turn. All tests must pass.
2. **Global Scope Protection:** Apps Script files share one global namespace and load alphabetically. Never execute code that reads another file's constants at global evaluation time.
3. **Execution Safety Guard:** `CampaignEngine.gs` stops every run after 4.5 minutes (`RUN_BUDGET_MS` in `Config.gs`) inside Google Apps Script's 6-minute window.
4. **Strict Copy Linting:**
   - No em dashes (`—`) permitted anywhere in email or DM templates.
   - Initial emails must offer a real workflow pilot, never referred to as "free".
   - Cold DMs must remain under 50 words for fast mobile scanning.
5. **No Hardcoded Secrets:** Store all API tokens (Hostinger, AI model keys, Google OAuth) in `Script Properties`.
6. **No Credit-Burning Timers:** Never install time-driven triggers automatically, and never call the AI model from a trigger. AI calls run only from an explicit dashboard click and respect `AI_DAILY_LIMIT`.
