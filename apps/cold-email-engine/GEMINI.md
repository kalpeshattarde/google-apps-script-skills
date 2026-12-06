# Instructions for Gemini CLI and Google Antigravity

The core instructions for every AI agent working in this repository are defined in [AGENTS.md](AGENTS.md). Read it first, followed by [docs/CONTINUATION.md](docs/CONTINUATION.md) for current operational status.

@./AGENTS.md

---

### Key Project Context for Google Antigravity & Gemini CLI:

- **Module:** **AKcelerateHQ Cold Email Engine & Outreach OS** (part of `google-apps-script-skills`).
- **Application:** AKcelerateHQ Cold Email Engine & Outreach OS — multi-channel cold outreach system (Email + WhatsApp + LinkedIn/IG DMs).
- **Architecture:**
  - **Apps Script Backend:** `src/` (V8 runtime, Gmail API RFC 2822 threading, Hostinger Mail REST API sending, 2-way reply scanner, optional AI Cold DM writer in `AiWriter.gs`).
  - **Database:** Google Spreadsheet (`Master Leads`, `Settings`, `CampaignSends`, `SelfTest`). See [docs/CONNECTED_SHEETS.md](docs/CONNECTED_SHEETS.md).
  - **Lead Intelligence:** `lib/copywriter.js` (anti-AI template copy across 12 niches), `scripts/build_sheet_import.js`, `lead-finder/` (local Lead Finder on port 3000).
  - **Frontend UI:** `src/WebApp.html` (single-page dashboard with Dark/Light mode, KPI cards, mobile responsive cards, in-place email editor, AI DM panel); local pages in `portal/`.
  - **No timers:** nothing is scheduled automatically. Never add a trigger that runs on its own or calls the AI model (AGENTS.md rule 7).
- **Core Verification Commands:**
  - `npm test` (all engine, AI writer, copy and Lead Finder tests; must pass 100%)
  - `npm run test:ui` (headless Chrome UI check of the dashboard and portal pages)
  - `npm run finder` (launches the local IndiaMart Lead Finder server)
  - `npm run gas:push` (pushes code to Google Apps Script via clasp)
  - `npm run gas:release -- <target>` (deploys the updated version to the production deployment)
