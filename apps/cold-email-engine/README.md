# AKcelerateHQ — Cold Email & Multi-Channel Outreach Engine (Outreach OS)

**Repository:** [github.com/kalpeshattarde/google-apps-script-skills](https://github.com/kalpeshattarde/google-apps-script-skills) (`apps/cold-email-engine/`)

A cold email and multi-channel outreach system built on **Google Apps Script (V8)**, **Google Sheets**, the **Hostinger Mail REST API** and **Node.js**, for 6,348+ researched B2B leads. Nothing runs on a timer: you click, it sends.

---

## 1. System Capabilities

| Feature | Technical Implementation | Operational Benefit |
|---|---|---|
| **Two sending engines** | Hostinger Mail REST API (`sender@example.com`) or the Gmail API | Cold outreach from your branded domain; replies still read from Workspace. |
| **True RFC 2822 threading** | `In-Reply-To`, `References` and `threadId` on every follow-up | Bump (after 3 days) and Breakup (after 8 more) stay in the prospect's original thread. |
| **2-way reply classifier** | Strips quoted history with `stripQuotedReply_()`, classifies into 6 intents | "Not interested" is never read as interested; any reply stops the cadence. |
| **Local time zone sending** | `leadTimeZone_()` from city/country; sends only 10:00–15:00 lead-local | Emails land in working hours. |
| **Automatic warm-up** | 100/day, +100 per sending day, up to 1,500/day | Protects domain reputation. |
| **Anti-AI template copy** | `lib/copywriter.js`, deterministic across 12 niches, linted | No em dashes, no AI clichés, offers a real workflow pilot (never "free"). |
| **AI Cold DM writer (optional)** | `AiWriter.gs`: Claude, OpenAI, Gemini or any OpenAI-compatible API; key in Script Properties | Personalised WhatsApp/LinkedIn/IG DMs on click, capped per day, checked against the copy rules. |
| **WhatsApp follow-ups + never-contact list** | WhatsApp DMs opened from the dashboard are tracked with one follow-up; a `Suppression` sheet of emails and domains blocks every automatic send and import | DMs get a cadence like email; clients and competitors are never cold-emailed, even after a re-import. |
| **AI replies + deal pipeline** | AI drafts an answer to what the lead actually wrote (you edit, then send in-thread); Call booked → Pilot → Won/Lost with deal values | Turns replies into calls and tracks revenue, not just reply rate. |
| **Bounce guard + address check** | Auto-pause when >3% of the last 14 days' sends bounced; a free DNS check sets aside addresses whose domain can't receive mail | Protects the sending domain from a bad batch. |
| **No credit-burning timers** | No trigger is installed automatically; the daily digest is an opt-in switch (1 run/day) | Apps Script quota, Hostinger calls and AI credits are spent only when you click. |
| **IndiaMart Lead Finder** | Local web app (`lead-finder/`, port 3000) | Filter, score and 1-click import manufacturers into the Google Sheet. |
| **Multi-account safe dashboard** | In-sheet modal + private keyed web app link | No Google Drive 404s with several signed-in accounts. |

---

## 2. Repository Layout

```
apps/cold-email-engine/
├── README.md · AGENTS.md · GEMINI.md   Entry points (agents: start with AGENTS.md)
├── package.json                        npm scripts (test, build, deploy)
├── .clasp.json                         clasp: pushes src/ only
│
├── src/              Apps Script backend + dashboard (deployed with clasp)
│   ├── AiWriter.gs                     AI Cold DM writer (bring your own model)
│   ├── CampaignEngine.gs               Batches, follow-ups, branch replies, analytics, digest
│   ├── Code.gs                         Menu, web app entry, api() router
│   ├── Config.gs · Controls.gs · CopyUpdate.gs · HostingerMail.gs
│   ├── LeadUtils.gs · Mailer.gs · ReplyScanner.gs · Setup.gs
│   ├── WebApp.html                     Dashboard UI
│   └── README.md                       Operator manual for the engine
│
├── lib/copywriter.js                   Template copy for every message + its lint rules
├── scripts/                            build_sheet_import.js · upload_sheet.js · make_seed.js
│   └── legacy/                         Superseded one-off scripts (reference only)
├── lead-finder/                        IndiaMart Lead Finder (server.js, lib/, public/)
├── portal/                             Local pages: index.html (hub), Cold Email Portal, pricing page
├── data/                               Combined_All_Leads_Final.xlsx, leads_emails_data.json
├── tests/                               node:test suites, Google/Hostinger/AI mocks, UI check
└── docs/                               All other documentation
```

Full file-by-file map: [`docs/PROJECT-STRUCTURE.md`](docs/PROJECT-STRUCTURE.md).

---

## 3. Quick Start

### 3.1 Install and test
```powershell
npm install
npm test            # engine, AI writer, copy and Lead Finder tests on mocked Google services
```

### 3.2 Local tools
- **Control center:** open `portal/index.html` in a browser (links to the lead/copy portal, Lead Finder and pricing page).
- **IndiaMart Lead Finder:** `npm run finder`, then visit `http://localhost:3000`.

### 3.3 Deploy to Google Apps Script
```powershell
npx clasp login        # first time only
npm run gas:push       # push src/
npm run gas:release -- <target>    # update the versioned web app deployment
```
Then follow the setup steps in [`src/README.md`](src/README.md#3-setup).

### 3.4 Optional: AI Cold DMs
Dashboard → **🤖 AI Cold DM Writer** → pick a provider, type the model ID, paste your API key, **Connect & check key**. Then use **✨ Write with AI** in a lead's Cold DM tab, or tick up to 25 leads → **✨ AI Cold DMs**. Spend is capped by **AI calls per day** in Settings. Details: [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md#8-ai-cold-dm-writer-optional-bring-your-own-model).

---

## 4. Documentation

| Document | Purpose |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Ground rules, code conventions and boundaries for AI agents and contributors |
| [`GEMINI.md`](GEMINI.md) | Instructions for Google Antigravity and Gemini CLI |
| [`docs/CONTINUATION.md`](docs/CONTINUATION.md) | Current status, milestones and next tasks |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Ranked feature ideas for the Apps Script project, with status |
| [`docs/MEMORY.md`](docs/MEMORY.md) | Engineering memory: incidents, root causes and permanent fixes |
| [`docs/PROJECT-STRUCTURE.md`](docs/PROJECT-STRUCTURE.md) | File-by-file map of the repository |
| [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) | Operator manual: dashboard, Lead Finder, AI DMs |
| [`docs/CONNECTED_SHEETS.md`](docs/CONNECTED_SHEETS.md) | Google Sheet schema, settings and Script Properties |
| [`docs/APP-FLOWS.md`](docs/APP-FLOWS.md) | Mermaid diagrams of every workflow |
| [`docs/CHANGES.md`](docs/CHANGES.md) | Version history |
| [`docs/VALIDATION-REPORT.md`](docs/VALIDATION-REPORT.md) | Test results and safety checks |
| [`docs/CONTEXT.md`](docs/CONTEXT.md) | Business background and architectural principles |
| [`docs/AGENT-SETUP.md`](docs/AGENT-SETUP.md) | AI coding agent onboarding |
| [`docs/APPS-SCRIPT-SKILLS.md`](docs/APPS-SCRIPT-SKILLS.md) | Apps Script limits, quotas and best practices |
| [`docs/SKILL.md`](docs/SKILL.md) · [`docs/SKILL-AND-RECIPE-GUIDE.md`](docs/SKILL-AND-RECIPE-GUIDE.md) | Agent skill spec and implementation recipes |
| [`docs/PROMPT-GUIDE.md`](docs/PROMPT-GUIDE.md) | Prompt templates for operators and AI agents |
| [`docs/strategy.md`](docs/strategy.md) | Outreach strategy playbook |

---

## 5. Contact & Support

Open-source module maintained in [google-apps-script-skills](https://github.com/kalpeshattarde/google-apps-script-skills). See [`AGENTS.md`](AGENTS.md) and [`src/README.md`](src/README.md) for setup and development details.
