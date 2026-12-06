# Project Context & Architecture — AKcelerateHQ Outreach OS

Comprehensive background, origin, operational constraints, and architectural decisions behind the **AKcelerateHQ Cold Email Engine & Outreach OS**.

---

## 1. Why This Exists

### The Breakdown of Traditional Cold Outreach
Traditional B2B cold email is largely broken. Mass-blasting generic templates through tools like Instantly or Apollo leads to:
1. **Spam Box Placement:** Aggressive sending patterns trigger email provider filters (Google and Yahoo 2024+ sender requirements).
2. **AI Buzzword Fatigue:** Prospects instantly delete emails filled with generic AI jargon ("hope this finds you well", "delve", "testament", "supercharge").
3. **Broken Conversational Flow:** Automated follow-ups sent as separate unthreaded messages clog inboxes and feel impersonal.
4. **Disconnection from Multi-Channel Reality:** Decision-makers in India, UAE, and global SMBs communicate faster on WhatsApp and LinkedIn than on email alone.

### The AKcelerateHQ Methodology
AKcelerateHQ Outreach OS replaces indiscriminate mass blasts with **high-intent, deeply researched multi-channel outreach**:
- **Specific Intelligence Anchors:** Every prospect record is evaluated across real business data: Google Maps review counts, store product niches, inquiry backlogs, and real founder names.
- **The Workflow Pilot Offer:** Email 1 rules out generic chatbot pitches and proposes an evaluation pilot directly on the prospect's real business friction. The pilot is never described as "free" (avoiding low-intent tire-kickers).
- **In-Thread Conversational Continuity:** All follow-ups (Bump and Breakup) are strictly delivered in the original RFC 2822 email thread.
- **Multi-Channel Synchrony:** Each lead is simultaneously prepared for both desktop inbox communication and rapid mobile WhatsApp/LinkedIn direct messaging.

---

## 2. Architecture & Ownership

- **Module:** AKcelerateHQ Cold Email Engine & Outreach OS
- **Repository:** [github.com/kalpeshattarde/google-apps-script-skills](https://github.com/kalpeshattarde/google-apps-script-skills) (`apps/cold-email-engine/`)

---

## 3. High-Level Architecture

The Outreach OS integrates four distinct operational layers:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        LEAD INTELLIGENCE LAYER                         │
│  - data/Combined_All_Leads_Final.xlsx (6,348 enriched B2B leads)       │
│  - Lead Finder Express Engine (2,492 IndiaMart verified manufacturers) │
│  - lib/copywriter.js (Anti-AI deterministic copy across 12 niches)     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      DATABASE & ENGINE REPOSITORY                      │
│  - Google Spreadsheet: Master Leads + Settings + CampaignSends         │
│  - Apps Script V8 Engine: CampaignEngine.gs + Config.gs + Mailer.gs    │
│  - Local Timezone Engine: 10:00 - 15:00 Lead Working Hours Window      │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
                    ▼                                ▼
┌──────────────────────────────────────┐ ┌───────────────────────────────┐
│       OUTBOUND DELIVERY MESH         │ │      TWO-WAY REPLY SCANNER    │
│ - Hostinger Mail API (team@...)      │ │ - Strips quoted text history  │
│ - Google Workspace / Gmail API       │ │ - Detects: Interested, No,    │
│ - Threaded RFC 2822 Headers          │ │   Unsubscribes, Bounces       │
│ - Automated Linear Warm-Up (100-1500)│ │ - 1-Click Branch Responses    │
└──────────────────────────────────────┘ └───────────────────────────────┘
```

---

## 4. Architectural Constraints & Non-Negotiables

1. **Safety First (Test Mode Default):** The system initializes with `TEST_MODE = TRUE`. Outreach cannot be sent to real prospects until the operator intentionally flips the dashboard toggle to Live Sending.
2. **Guaranteed Execution Safety:** Google Apps Script imposes a strict 6-minute ceiling per execution. every send loop checks a 4.5-minute time budget (`RUN_BUDGET_MS` in `Config.gs`), cleanly saving state and exiting before timeout.
5. **Nothing Spends By Itself:** No timer is installed automatically. Sends, scans and AI DM writing run only when the operator clicks; the only optional schedule is a once-a-day digest. AI calls are capped per day (`AI_DAILY_LIMIT`).
3. **No Unhandled Multi-Account Redirects:** To prevent Google Drive 404 errors in multi-profile Chrome sessions, the primary operator interface is accessible directly from the Google Sheets menu via an in-session modal dialog.
4. **Zero Double-Contacting on Inbound Reply:** Any inbound reply instantly terminates the automated follow-up cadence, queuing the prospect for a human review or a 1-click branch response.
