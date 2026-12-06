# User & Operator Guide — AKcelerateHQ Outreach OS

**Repository:** [github.com/kalpeshattarde/google-apps-script-skills](https://github.com/kalpeshattarde/google-apps-script-skills) (`apps/cold-email-engine/`)

Complete step-by-step user manual for marketing operators, growth leads, and campaign managers running outbound campaigns with the **AKcelerateHQ Outreach OS**.

---

## 1. Quick Start: Opening the Outreach Dashboard

To open the operator dashboard without experiencing multi-account Google Drive 404 errors:

1. Open your Google Spreadsheet (**AKcelerateHQ Outreach Sheet**).
2. Look at the top Google Sheets menu bar and click **`AKcelerateHQ Outreach`**.
3. Select **`Open Dashboard`**.
4. A full-featured modal dialog opens immediately inside your Google Sheets window.

> **Tip:** You can also open the dashboard in a separate tab (or on your phone) with **🔗 Copy private dashboard link**. The link carries a private key, so it works whichever Google accounts the browser is signed in to. Keep it to yourself; **♻️ Reset Dashboard Link** in the sheet menu replaces it if it leaks.

---

## 2. Initial Setup & Self-Test Verification

Before sending any outreach emails, execute a self-test:

1. In the Google Sheets menu, click **`AKcelerateHQ Outreach`** $\to$ **`Setup & Self-Test`**.
2. The system checks:
   - Spreadsheet permissions and column schemas
   - Advanced Gmail API connectivity
   - Hostinger Mail API status (if connected)
   - RFC 2822 email threading headers
   - Scheduled runs (it confirms nothing runs on a timer, and removes the old 10-minute auto-send trigger if an earlier version installed it)
   - The AI DM writer connection (optional)
3. Results are saved to the **`SelfTest`** tab in the sheet. Confirm all checks show `PASS`. The self-test never schedules anything.

---

## 3. Connecting Hostinger Mailbox (`sender@example.com`)

To send cold emails from your custom domain mailbox:

1. Open the Google Sheets menu $\to$ **`AKcelerateHQ Outreach`** $\to$ **`Connect Hostinger Mailbox`**.
2. Paste your Hostinger Mail API Token (generated in your Hostinger control panel under *Email API*).
3. The system tests connection to the Inbox and Sent folders.
4. Once verified, the dashboard displays your sending mailbox address (e.g. `sender@example.com`).
   *(If disconnected or left empty, the engine automatically falls back to your Google Workspace account).*

---

## 4. Using the IndiaMart Lead Finder Subsystem

The Lead Finder app lets you explore 2,492+ verified Indian manufacturers and import them directly into the campaign:

1. Start the Lead Finder server locally:
   ```powershell
   npm run finder
   ```
2. Open `http://localhost:3000` in your browser.
3. Use filters to narrow down high-intent leads:
   - **Industry / Category:** Industrial Machinery, Hardware, Packaging, etc.
   - **Indian State:** Maharashtra, Gujarat, Delhi NCR, Tamil Nadu, etc.
   - **Paid Membership Tier:** TrustSEAL, Star Supplier, Verified Exporter.
   - **Keywords:** Comma-separated product terms (e.g. `cnc, lathe, tooling`).
4. Review lead cards, quality scores, and contact information.
5. Click **`Import Selected to Campaign`**. Leads are pushed directly into `Master Leads` as `READY` with personalized research dossiers and anti-AI copy.

---

## 5. Transitioning from Test Mode to Live Sending

By default, the engine starts in **Test Mode** to protect your reputation:

1. In Test Mode, every email sent goes directly to your own email address as a preview.
2. In the dashboard header, locate the **`Test Mode / Live Sending`** toggle.
3. Switch the toggle to **`Live Sending`**.
4. Click **`Send Next Batch`** when you want to send. Each lead only gets Email 1 inside its own local send window (10:00 AM – 3:00 PM by default); leads outside it are skipped and go out on a later click. Click **`Send Due Follow-Ups`** for Bumps and Breakups.

> **Nothing sends on its own.** There is no auto-send timer: every batch, follow-up run, inbox scan and AI DM happens when you click. That keeps Apps Script quota, Hostinger API calls and AI credits under your control.

---

## 6. Managing Inbound Replies & 1-Click Answers

When a prospect replies to an outreach email:

1. Click **`Scan Inbox`** on the dashboard (the follow-up and sweep buttons scan first too, and so does the optional daily digest).
2. Quoted text is stripped to prevent false positives.
3. The lead's status updates in the dashboard:
   - **`REPLIED_MORE`:** Prospect is interested or requested details.
   - **`REPLIED_NO`:** Prospect declined; cadence is stopped immediately.
4. In the dashboard lead table, click on the lead to open the details drawer:
   - Click **`Reply: More Info`** to send the pre-staged pilot proposal into their thread.
   - Click **`Reply: Said No`** to send a polite closure message.
   - Or click the **`WhatsApp`** button to launch an instant WhatsApp chat with a pre-filled direct message.

---

## 7. Digest Email (On Demand, or Optionally Once a Day)

Click **`Sweep + Digest`** on the dashboard any time: it scans replies, sends due follow-ups and emails you a summary containing:
- Leads waiting for your personal reply
- Inbound replies received in the last 24 hours
- Yesterday's outbound delivery volume and bounce rates
- Today's warm-up send allowance
- Geographic funnel breakdown

Want it every morning without clicking? Turn on **Daily digest** in the dashboard's Sending panel (or sheet menu → **⏰ Schedule Daily Digest**). It runs once a day around `DIGEST_HOUR` (9 AM by default). That is the only scheduled run the system can have, and it never calls the AI model. Turn it off from the same switch or with **🛑 Remove All Scheduled Runs**.

---

## 8. AI Cold DM Writer (Optional, Bring Your Own Model)

Write a personalised WhatsApp / LinkedIn / Instagram DM for a lead with your own AI model API key.

**Connect once** (dashboard → **🤖 AI Cold DM Writer**):
1. Pick a provider: **Claude (Anthropic)**, **OpenAI**, **Google Gemini**, or **OpenAI-compatible API** (OpenRouter, Groq, DeepSeek, Together…; also enter its base URL, e.g. `https://openrouter.ai/api/v1`).
2. Type the model ID. Claude defaults to `claude-opus-5-5`; `claude-sonnet-5-5` and `claude-haiku-5-5` are cheaper. For the others, copy the model ID from your provider's model list.
3. Paste the API key and click **🔌 Connect & check key**. The key is checked with the provider's model lookup, which costs no tokens. It is stored in Script Properties, never in the sheet, and the dashboard only ever shows its last 4 characters.

**Write DMs** (nothing happens until you click):
- **One lead:** open the lead → **Cold DM** tab → **✨ Write with AI** (or **Rewrite with AI**). The new DM is saved and used by the WhatsApp button straight away.
- **Several leads:** tick up to 25 leads → **✨ AI Cold DMs**. Leads whose DM was already written by AI or edited by hand are skipped, so you never pay twice.

**Keeping the spend under control:**
- **AI calls per day** (Settings, default 50; 0 turns AI writing off). Each lead uses 1 call, or 2 if the first draft breaks a rule. Today's calls and tokens are shown in the AI panel.
- Every DM is checked against the same rules as the templates: under 50 words with the signature, no em dashes, never the word "free", no stock AI phrases, links or placeholders. A draft that breaks a rule gets one retry; if that fails too, nothing is saved for that lead.
- A bulk run stops at the first API problem (wrong key, unknown model, no credit, rate limit) instead of failing for every lead.
- **Extra instructions for the AI** (Settings) adds one line of guidance, e.g. "mention we work with Indian manufacturers".

---

## 9. AI Replies to People Who Answered (Optional)

When a lead replies, the fixed "More info" / "Said no" templates often don't fit what they actually asked. With an AI model connected (section 8):

1. Open the lead (or click **✨ AI reply** in the lead table) and go to the **✨ AI Reply** tab.
2. Click **✨ Draft reply with AI**. It reads their latest reply in full (not just the short snippet), removes the quoted history, and drafts an answer: it answers their questions, proposes the 15 minute call when they're interested, and closes politely when they said no.
3. Read it. Click **✏️ Edit** to change anything, or **Redraft** for another version.
4. Click **📤 Send this reply**. It goes into their existing thread, from the same mailbox, and the lead leaves **Need Your Reply**.

Nothing is sent when you draft. Each draft uses 1 AI call (2 if the first draft breaks a rule) from your daily limit. Add guidance such as your booking link with **Extra instructions for AI replies** in Settings.

---

## 10. Deal Pipeline: From Reply to Won

Track what happens after a positive reply, right in the lead popup:

- **Deal stage** buttons: **📅 Call booked → 🧪 Pilot → 🏆 Won** (or **✖ Lost**). Add a **Value** (e.g. `120000`) and click **💾 Save value**, or set it together with a stage.
- The dashboard's KPI cards show **Calls Booked**, **Pilots** (with the open deal value) and **Won** (with the won value). Click a card to list those leads. The digest email shows the same numbers.
- Leads you reached on WhatsApp can go into the pipeline too. A lead in the pipeline never gets a cold Email 1.
- If a lead in the pipeline writes again, its stage stays as you set it, but it comes back to **Need Your Reply** until you answer (or move its stage).

---

## 11. Bounce Guard (Automatic Pause)

Too many bounces damage your sending domain's reputation. Whenever an inbox scan (Scan Inbox, Send Due Follow-Ups, Sweep or the optional daily digest) finds **new** bounces, the system checks the leads emailed in the last 14 days. If at least 20 were emailed and more than **3%** bounced, it:

- switches on **Pause all sending**,
- shows the reason in the yellow banner on the dashboard and in the digest,
- emails you once.

Check where those leads came from, then switch off **Pause all sending** to carry on (that also clears the note). The current 14-day bounce rate is always shown in the Sending panel. Change the threshold with **Auto-pause above this bounce rate (%)** in Settings; `0` turns it off.

---

## 12. Check Addresses Before Sending (Free)

Some scraped addresses belong to domains that no longer exist or can't receive email. Sending to them only creates bounces, which hurt your domain and can trigger the bounce guard (section 11).

1. In **Manual Operations**, click **🔎 Check next 100 addresses** before your next **Send Next Batch**.
2. It looks up the email domains of the next READY leads (in the order they'd be sent, skipping countries and niches you switched off) with Google's free DNS service. Gmail, Yahoo, Outlook and similar addresses are marked OK without a lookup.
3. Leads whose domain can't receive mail become **INVALID_EMAIL** and are never emailed. The rest are marked OK in the **Email Check** column, so they're never checked twice.
4. The result line says how many were checked, how many were set aside and how many READY leads are still unchecked. Click again for the next 100.

If a lookup fails (a temporary DNS problem), that lead stays READY and is retried on your next click: a lead is never marked bad because of a failed lookup. If you know an address is fine, open the lead and click **↻ Reset to READY**; it won't be checked again. It costs nothing (no AI, no email) and uses 1–2 of Apps Script's daily URL-fetch calls per domain.

---

## 13. Booking Link

Let interested leads book the call themselves:

1. Settings → **Booking link for calls**: paste your Google Calendar booking page or Calendly link (it must start with `https://`) and save.
2. Every **Reply: More Info** now ends with *"or if it's easier, pick a time here: <your link>"* just above your signature. Open a lead's **Reply: Want More** tab to see exactly what will be sent.
3. AI-drafted replies (section 9) also offer the link when the lead is interested.

The link is added when the reply is sent, not saved into each lead's template, so changing it in Settings updates every future reply. It's never added to the "said no" reply, and never twice. Clear the setting to stop adding it.

---

## 14. WhatsApp DMs With a Follow-Up

WhatsApp messages get a cadence like email, as long as you send them from the dashboard's **WhatsApp** buttons (the lead table or the lead popup):

1. Clicking **WhatsApp** opens the chat with the lead's Cold DM typed in, and records it (`DM Sent`, `DM Count`). You still press send in WhatsApp.
2. After **3 days** (Settings → **Days before a WhatsApp DM follow-up**), if they haven't replied, the lead appears under the **DM Follow-ups Due** card (or the **💬 WhatsApp follow-up due** filter) with a **💬 DM follow-up** link that opens a short, ready-made follow-up.
3. Got a reply on WhatsApp? Open the lead and click **✔ They replied on WhatsApp**: no follow-up will be suggested. Then set a deal stage (section 10) if it's going somewhere.

There is only one follow-up per lead. Leads who replied by email, are in the deal pipeline, unsubscribed or are Do Not Contact are never due, and the WhatsApp button is hidden for the last two.

---

## 15. Never-Contact List

Keep current clients, partners, competitors and anyone who asked you to stop out of every campaign, permanently:

1. **🎯 Who gets emails → 🚫 Never contact**: type email addresses or whole domains, one per line (`client@company.com`, `competitor.com`), and click **Add to never-contact list**. A domain also covers its subdomains (`competitor.com` covers `mail.competitor.com`).
2. Leads on the list never get Email 1 or a follow-up, even if they're imported again later. Adding an entry immediately stops matching leads that haven't replied yet (they become Do Not Contact). People already talking to you are not affected, and you can still reply to them.
3. Unsubscribes, bounced addresses and leads you mark **Do Not Contact** are added automatically.
4. The **IndiaMart Lead Finder** never offers anyone on the list, and skips them when adding leads.

The list is the **Suppression** tab in your Google Sheet. To remove an entry, delete its row there.
