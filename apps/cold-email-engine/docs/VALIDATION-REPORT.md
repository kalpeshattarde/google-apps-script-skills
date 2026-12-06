# Validation & Quality Assurance Report — AKcelerateHQ Outreach OS

**Date of Audit:** 2026-11-05  
**Engine Version:** v1.8.0  
**Test Suite:** Node.js native test runner (`node:test`), `npm test`  
**Results:** **73 Passed / 0 Failed / 0 Skipped**  
**UI Check:** `npm run test:ui` (headless Chrome against the real engine on in-memory Google mocks): no console or page errors

---

## 1. Automated Test Suite Summary

All 73 unit and integration tests run against in-memory Google Apps Script mocks (`test/gas-mock.js`), including mocked Hostinger Mail, AI model and DNS APIs (Anthropic, OpenAI, Gemini, OpenAI-compatible):

```
✔ AI writer: nothing is called until you connect; connecting checks the key for free and keeps it out of the sheet
✔ AI writer, one lead: Claude request shape, the reply is cleaned, signed, saved and marked, usage is counted
✔ AI writer: a draft that breaks the DM rules gets one retry; two bad drafts save nothing
✔ AI writer, DM rules: same limits as the copywriter, signature included
✔ AI writer, bulk: skips DMs already written by AI or by hand, stops at the daily AI limit, 25 per click
✔ AI writer: retries a rate limit; a bad key stops a bulk run at the first lead
✔ AI writer speaks OpenAI, Gemini and any OpenAI-compatible API
✔ AI reply: reads their whole reply, drafts an answer that is saved but not sent, and sends it in the thread only when you click
✔ AI reply: finds a reply that arrived outside the thread, keeps the rules, and is only for leads who answered
✔ AI writer: "Update Email Copy" keeps AI-written and hand-edited DMs
✔ IndiaMart sellers get IndiaMart copy: where we found them, enquiry replies and quotation follow-ups
✔ every segment produces clean copy that passes the rules
✔ openers use the most specific true detail
✔ email 1 rules out generic AI chatbots and offers a pilot before the ask
✔ the "want to know more" reply follows through on the pilot, without calling it free
✔ store copy uses the store brand, not the GST legal name
✔ real estate copy names the right portals per country
✔ street addresses never appear as a city
✔ product detection avoids false matches
✔ copy is deterministic per lead and varies across leads
✔ lint catches AI-sounding phrases
✔ full campaign lifecycle
✔ warm-up ramp: 100 on day one, +100 per sending day, capped at DAILY_SEND_LIMIT
✔ no timers: the old 10-minute auto-send trigger removes itself, setup cleans it up, and the old setting is retired
✔ dashboard toggles: go live; auto-send is gone; the daily digest is opt-in and can be switched off
✔ self-test passes end-to-end, writes the SelfTest sheet, and schedules nothing
✔ manual batch stops cleanly at the run time budget
✔ copy update: new copy for uncontacted leads only, matched by Lead ID, tracking untouched
✔ send window applies in each lead's own time zone: live email only reaches leads inside it
✔ settings: the old 9-19 window (script time) moves to 10-15 in the lead's local time; edited hours are kept
✔ send window can be changed from the dashboard or by typing times in the Settings sheet
✔ settings editor: every key setting is editable, values are checked, and a bad value changes nothing
✔ edit a lead's emails in the dashboard: saved to the sheet and used for the next send
✔ pause stops every send to leads (but not replies to people who answered); targeting switches off countries and niches
✔ bulk actions: Do Not Contact, reset to READY, and send Email 1 to the ticked leads only
✔ Lead Finder endpoint: needs the key, lists campaign contacts, imports new leads as READY without duplicates
✔ hostinger: connect checks the token, finds Inbox/Sent, and the dashboard shows the mailbox
✔ hostinger: previews, live Email 1, threaded bump, replies and bounces, branch reply
✔ hostinger sends, Workspace receives: forwarded replies and bounces are found in Gmail, nobody who replied gets bumped
✔ hostinger: retries rate limits, waits for a slow Sent copy, and the self-test passes
✔ router rejects unknown actions without throwing
✔ WebApp.html script parses
✔ standalone first run: dashboard asks for setup, then setup creates the sheet and imports seeded leads
✔ free Gmail account gets conservative defaults (100/day, warm-up from 50)
✔ web app access: opening the sheet pins its ID, links are cleaned, and the web app never creates a stray sheet
✔ web app open to anyone, but only the private link works: no page and no data without the key
✔ CSV lines with quotes and commas split correctly
✔ leads are cleaned and scored: company names, first names, email quality, paid members
✔ filters: industry, keywords (comma = any), state, email quality, paid, and leads already in the campaign
✔ a picked lead becomes a Master Leads row with IndiaMart copy that passes the copy rules
✔ CSV export guards against spreadsheet formulas
✔ only the private dashboard link is accepted
✔ Lead Finder app: connect, search, preview, export, and add to campaign through the private link
✔ domains on the campaign's never-contact list are never offered (subdomains included)
✔ negative replies are never read as interested
✔ quoted original email does not make every reply "interested"
✔ interested replies
✔ unsubscribe requests
✔ bounces and auto-replies
✔ stripQuotedReply_ keeps only the new text
✔ pickPrimaryEmail_ picks one usable address, preferring people over role inboxes
✔ normalizeWhatsAppNumber_ produces wa.me-ready numbers
✔ leadTimeZone_ times each lead to its city, else its country
✔ parseTimeOfDay_ reads the times people type; formatTimeOfDay_ writes them back
✔ deal pipeline: stages and values, KPIs and digest, and a new reply flags the lead without changing its stage
✔ bounce guard: too many bounces pause all sending, alert you once, and the dashboard says why
✔ bounce guard waits for 20 sends before judging the rate
✔ booking link: added to the "Want to know more" reply above the signature, offered by AI replies, validated in Settings
✔ never-contact list: emails and whole domains get no Email 1 or follow-up; leads already talking to you are left alone
✔ unsubscribes, bounces and Do Not Contact are added automatically, so a re-imported row is never emailed
✔ address check: dead domains are set aside before they bounce; failed lookups never mark a lead bad
✔ address check: stops at the domain limit and says how many are left
✔ WhatsApp DMs are recorded, and one follow-up is due a few days later unless they replied
```

---

## 2. Platform Safety & Quota Compliance

| Category | Verification Method | Outcome |
|---|---|---|
| **No Automatic Timers** | Tests assert no trigger is installed by setup, the self-test, dashboard switches or settings saves; the old `autoSendTick` trigger deletes itself | **PASS**: Nothing runs or spends quota unless the operator clicks. The optional daily digest (1 run/day) is the only schedulable trigger. |
| **AI Spend Control** | Daily cap (`AI_DAILY_LIMIT`), 25-lead bulk cap, stop-on-API-error, skip already-written DMs | **PASS**: Never more calls than the cap; a revoked key costs one failed call, not 25. |
| **Bounce Guard** | Tests inject bounces into live threads and check the 14-day rate, the 20-send minimum, the alert email and that lifting the pause does not re-trigger | **PASS**: Sending pauses itself above `BOUNCE_PAUSE_PERCENT`; only new bounces trigger it. |
| **AI Replies Never Auto-Send** | Tests assert drafting adds no outbound mail; sending needs the explicit DRAFT reply call | **PASS**: The AI writes drafts only. |
| **Address Check** | Mock DNS answers for every outcome: NXDOMAIN, null MX, no MX + A, no records, HTTP 500, free mail | **PASS**: Dead domains become INVALID_EMAIL and are never sent to; failed lookups leave leads READY. |
| **Never-Contact List** | Emails, domains and subdomains; auto-adds from unsubscribes, bounces and Do Not Contact; re-imported rows; Lead Finder import and search | **PASS**: Listed people get no Email 1, follow-up or import; replies to people who answered still work. |
| **WhatsApp Follow-up Cadence** | Due only after DM_FOLLOWUP_DAYS, once, never for replied / pipeline / stopped leads; follow-up text passes the DM lint | **PASS** |
| **AI Key Safety** | Key only in Script Properties; dashboard payloads, sheets and error messages scanned for it | **PASS**: Only the last 4 characters ever reach the browser. |
| **Execution Ceiling** | Every send loop checks `RUN_BUDGET_MS` (4.5 min) before each lead | **PASS**: Runs stop cleanly with *Stopped early* and 1.5 minutes to spare before the 6-minute Apps Script limit. |
| **Warm-Up Bounds** | Test verifying +100/day increment capped at `DAILY_SEND_LIMIT` | **PASS**: Daily send ceiling is strictly enforced. |
| **Email Threading** | Verified RFC 2822 `In-Reply-To` and `References` headers on raw MIME messages | **PASS**: Follow-ups and branch replies land in the original thread. |
| **Copy Rules (templates + AI)** | `lib/copywriter.js` lint and `lintAiDm_()`: em dashes, "free", stock AI phrases, word limits | **PASS**: Zero em dashes; Cold DMs under 50 words including the signature. |
| **Multi-Account Browser** | In-sheet modal + private keyed link | **PASS**: No `/u/1/` container 404s. |
| **Formula Injection Defense** | Imported leads are written as plain text (`setNumberFormat('@')`); AI DMs never start with `=`, `+`, `-` or `@` | **PASS**: Cell values are never evaluated as formulas. |

---

## 3. UI & Responsive Verification

- **Dashboard UI (`gas-cold-email-system/WebApp.html`):** desktop (1440px) dark and light, and mobile (390px) with no horizontal scroll. The UI check also drives the Daily digest switch on and off, connects an AI model in the AI panel, writes one lead's DM from its Cold DM tab, and runs a 2-lead bulk AI write.
- **Local Outreach Portal (`portal/AKcelerateHQ-Cold-Email-Portal.html`):** loads the 6,348-lead dataset; stats, niche filters and WhatsApp links checked.
- **Pricing page (`portal/AKcelerateHQ-GAS-Pricing-Updated.html`):** side panel and WhatsApp link checked.
- **Lead Finder UI (`lead-finder/public/index.html`):** covered by `test/lead-finder.test.js` (connect, search, preview, export, add to campaign).
