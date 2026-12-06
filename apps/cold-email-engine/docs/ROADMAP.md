# Feature Roadmap — AKcelerateHQ Outreach OS (Apps Script project)

Ideas for what to add next to `src/`, ranked by how much they help turn replies into calls, pilots and paid work. Written 2026-11-05, after v1.5.0 (no timers + AI Cold DM writer).

**Ground rules for every item** (see `AGENTS.md` rule 7):
- Nothing runs on a timer. Every feature is click-to-run; the only allowed trigger is the opt-in once-a-day digest.
- Anything that calls the AI model is click-only and counts against `AI_DAILY_LIMIT`.
- Keep the copy rules: no em dashes, never "free", Cold DMs under 50 words.

Status key: **Planned** · **Next** · **In progress** · **Done**

---

## Top 3 (built in v1.6.0, 2026-11-05)

How to use them: [`USER-GUIDE.md`](USER-GUIDE.md) sections 9–11.

### 1. AI reply drafting for people who answered — Done (v1.6.0)
- **Problem:** a reply gets one of two fixed templates ("More info" / "Said no"). "Needs review" replies (`REPLIED_GENERAL`) have nothing.
- **Build:** "✨ Draft reply with AI" in the lead modal (new **AI Reply** tab). It fetches their latest reply in full (Gmail message or Hostinger inbox, quoted history stripped; snippet as fallback), sends it to the connected model with the lead facts and the Email 1 they received, and saves the draft in a new `AI Reply Draft` column. You edit it if needed, then "📤 Send this reply" sends it in their thread.
- **Reuse:** `AiWriter.gs` (connection, `aiFetch_`, daily cap, clean + lint + one retry), `sendBranchReply_` (threaded send) with a new `DRAFT` branch type, `stripQuotedReply_`.
- **Rules:** 30–120 words, answer what they actually asked, interested → propose the 15-minute call, said no → thank and close, never invent prices or results, never "free", no em dashes. Optional `AI_REPLY_INSTRUCTIONS` setting (e.g. a booking link).
- **Cost:** 1–2 AI calls per draft, on click only.

### 2. Deal pipeline after the reply — Done (v1.6.0)
- **Problem:** statuses stop at "replied", so the dashboard shows reply rate but not calls, pilots or revenue.
- **Build:** new statuses `CALL_BOOKED` → `PILOT` → `WON` / `LOST`, plus `Deal Value` and `Stage Updated` columns. Stage buttons and a value field in the lead modal; KPI cards for Calls booked, Pilots and Won (with value); status filter options; pipeline line in the digest.
- **Behaviour:** pipeline leads keep their stage when they reply again (the scanner never downgrades them) but show up in **Need Your Reply** until you answer or move the stage. WhatsApp-only leads (`NO_EMAIL`) can enter the pipeline too. A lead in the pipeline never gets a cold Email 1.
- **Cost:** none.

### 3. Auto-pause when the bounce rate is high — Done (v1.6.0)
- **Problem:** one bad batch can damage the Hostinger domain's reputation for weeks.
- **Build:** whenever an inbox scan finds new bounces, check the leads emailed in the last 14 days. If at least 20 were emailed and more than `BOUNCE_PAUSE_PERCENT` (default 3%, 0 = off) bounced, switch on Pause, record the reason, log it and email you. The dashboard shows the reason and the 14-day bounce rate.
- **Cost:** none (it runs inside scans you already trigger).

---

## Built in v1.7.0 (2026-11-05)

How to use them: [`USER-GUIDE.md`](USER-GUIDE.md) sections 12–13. The build notes below are kept as a record of the design.

### 4. Verify addresses before sending — Done (v1.7.0)
**Goal:** catch addresses whose domain can't receive email before Email 1 goes out, so the bounce guard rarely has to step in.

**Build notes:**
1. **Status:** add `INVALID_EMAIL` to `STATUS` in `Config.gs` (not READY, so it's never sent; not in `CONTACTED_STATUSES`). Add a badge style and a filter option in `WebApp.html`.
2. **Column:** `Email Check` (e.g. `OK 2026-11-06` / `NO_MAIL_SERVER 2026-11-06`) via `COLS` + `table.ensureColumns([...])`, so leads aren't checked twice.
3. **Function** `verifyNextEmails_(limit)` (new `Verify.gs`, literal constants only at top level):
   - Walk READY leads in the same order as `sendInitialEmails_()` (skip `isTargeted_()` = false and leads with `Email Check` filled) until `limit` (default 100) **distinct domains** are collected.
   - Skip free-mail domains with `isFreemailDomain_()` (`emailDomain_()` gives the domain): gmail/yahoo always accept mail; mark them `OK`.
   - Per domain: `UrlFetchApp.fetch('https://dns.google/resolve?name=' + encodeURIComponent(domain) + '&type=MX', { muteHttpExceptions: true })`, parse JSON. `Status === 3` (NXDOMAIN), or no MX **and** no A record (second query with `&type=A`), means `NO_MAIL_SERVER`. Anything else means `OK`. A DNS/HTTP error means skip and leave the lead unchecked (never mark a lead bad on a failed lookup).
   - Write `status: INVALID_EMAIL` + `Email Check` for bad ones, `Email Check` only for good ones. Stop at `RUN_BUDGET_MS`.
   - Return `{ domainsChecked, leadsChecked, invalid, skippedErrors, stoppedEarly }`.
4. **API + UI:** route `verifyEmails: () => withLock_(() => verifyNextEmails_(payload.limit))` in `Code.gs`; a "🔎 Check next 100 addresses" button in the Manual Operations panel with a result line. Click-only, no trigger (AGENTS.md rule 7).
5. **Tests:** add a `dns.google` route to `UrlFetchApp` in `tests/gas-mock.js` (answer MX for good domains, `{"Status":3}` for a dead one, HTTP 500 for one) and assert: dead domain → `INVALID_EMAIL` and never emailed by `sendBatch`; failed lookup → still READY; free-mail skipped without a request; a second click checks new leads only.

**Cost:** free. Each domain takes 1–2 UrlFetch calls (daily quota 20,000 on free Gmail, 100,000 on Workspace).

### 8. Booking link — Done (v1.7.0)
**Goal:** let interested leads book the call themselves.

**Build notes:**
1. **Setting:** `BOOKING_LINK` in `SETTING_DEFAULTS` (`Config.gs`) and `EDITABLE_SETTINGS_` (`Controls.gs`, group `Email`, type `text`, max 200). Validate it starts with `https://`.
2. **Template reply:** in `sendBranchReply_()` (`CampaignEngine.gs`), for `MORE` only, if `BOOKING_LINK` is set and the body doesn't already contain it, insert `or if it's easier, pick a time here: <link>` on its own line just before the signature (`Alex Morgan`). Don't change the stored template, so changing the link later updates every future reply.
3. **AI replies:** in `aiReplySystemPrompt_()` (`AiWriter.gs`), when the link is set, add the rule: "When they're interested, offer this booking link as well: <link>". Links are already allowed in AI replies.
4. **Tests:** MORE reply contains the link once (twice-proof), NO reply doesn't, the AI reply request's `system` contains it, and blank setting changes nothing.

**Cost:** none.

---

## Also worth doing

| # | Feature | What it does | Effort | Cost |
|---|---|---|---|---|
| 4 | **Verify addresses before sending** — *done in v1.7.0, see above* | Button: check the next 100 READY addresses' domains through Google's free DNS-over-HTTPS (`dns.google/resolve?type=MX`) and mark domains that can't receive mail, before they bounce | Small | Free (UrlFetch quota only) |
| 5 | **WhatsApp/DM tracking** — *done in v1.8.0 (USER-GUIDE §14)* | Clicking the WhatsApp button records a "DM Sent" date; a "DM follow-up due" list gives DMs a cadence like email | Small | None |
| 6 | **Global do-not-contact list** — *done in v1.8.0 (USER-GUIDE §15)* | A `Suppression` sheet of emails and domains (clients, competitors, past unsubscribes) checked before every send and every Lead Finder import; survives re-imports | Small | None |
| 7 | **Save branch replies as Gmail drafts** | "Create draft" instead of send, so you can tweak the reply in Gmail first (Gmail sending only; Hostinger has no drafts API) | Small | None |
| 8 | **Booking link** — *done in v1.7.0, see above* | A `BOOKING_LINK` setting (Google Calendar booking page or Calendly) added to the "More info" reply and given to the AI reply writer | Tiny | None |
| 9 | **Subject-line A/B test** | Two subject variants per niche, assigned per lead; reply rate per variant on the dashboard | Medium | None |
| 10 | **AI-written first line for Email 1** | Personalise only the opener with the AI writer, under the Email 1 rules (under 120 words, no em dashes, never "free") | Small | AI credits, on click |

---

## Not recommended

- **Open/click tracking pixels:** they hurt cold-email deliverability, and Apple Mail Privacy Protection makes open data unreliable anyway.
- **Instant Telegram/WhatsApp alerts for new replies:** they need a timer polling the inbox, which is exactly the quota burn removed in v1.5.0. The optional daily digest covers this.

---

## Working on this from another machine

1. `git pull`, then `npm install` (or `npm ci`).
2. Read `AGENTS.md`, then `docs/CONTINUATION.md` (current status) and this file.
3. `npm test` must pass before and after each change; `npm run build:sheet && npm run test:ui` when you touch `WebApp.html`.
4. Deploy with `npm run gas:push` and `npm run gas:release -- <target>` (needs `npx clasp login` on that machine first).
5. Update the status of an item here, and `docs/CHANGES.md`, when you finish it.
