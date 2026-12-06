# CHANGES — AKcelerateHQ Agency Client & Retainer Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Morning briefing** (every day at 08:00).
- **New for this trade:** **Deliverables due this week** (every Monday at 09:00); **Retainers up for renewal** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — copy buttons say "copied" only when something was copied (not yet in the published template)

- The **Copy** button in the three WhatsApp dialogs said "copied" without waiting for the browser. When the browser refuses (it can inside Google's app frame), the clipboard kept whatever was copied before, and staff could paste that, perhaps another client's message, into this client's chat.
- Now: the browser's clipboard first; if it refuses, the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C.
- Checked in headless Chrome on the local preview (refused, older command, allowed). `tools/tests/clipboard.test.mjs` now fails on any copy button in any app that does not wait. Not checked live.

## [0.2.0] — 2026-11-15

- **Domain Workflows: 1-Click WhatsApp Client Review, Billing, Overages & Retainer Updates:**
  - Added `agency.whatsapp` route in `AgencyModule` and `APP_ROUTES` supporting 4 dedicated workflows:
    - `review` / `deliverable`: Pre-drafts WhatsApp message to client contact with creative title, deliverable type (Post/Reel/Ad), target due date, review asset link, and revision count.
    - `invoice` / `billing`: Sends monthly retainer billing statement notification with statement number, total fee, balance due, and payment due date.
    - `overage`: Sends extra work scope proposal with description, unit count, and estimated cost for client approval.
    - `client`: Sends retainer renewal update notice with renewal date and scope review notice.
  - In `Index.html`:
    - Added 1-click `💬 WhatsApp` buttons across Work Board cards, Clients table, Monthly Billing statements, and Scope & Overages tables.
    - Added dedicated modals with phone number formatting (`+91...`), copy button, and direct `Open WhatsApp` (`https://wa.me/...`) link.
  - Added unit test in `tests/agency.test.mjs`; all 30 tests pass; rebuilt `localindex.html`.

## [0.1.1] — 2026-11-13

- **Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`):** `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 28/28 tests passing.

## [0.1.0] — 2026-11-13

Initial release of AKcelerateHQ Agency Client & Retainer Manager:

- **Retainer Clients:** Manage client contracts with monthly fees, included posts/reels/ads counts, contract start dates, renewal dates, account owners, and optional customer portal approval emails.
- **Monthly Work Generation:** Start-of-month snapshotting for fees and deliverables, generating planned work slots with retry resilience.
- **Deliverable Workflow:** Kanban-style and filtered list board tracking deliverables from Planned → In progress → Awaiting approval → Changes requested / Approved → Delivered. Revision locking prevents edits to submitted/approved assets.
- **Customer Portal:** Dedicated portal view for authenticated customer contacts (`portalEmail`) to review submitted HTTPS assets, approve versions, or request changes with notes.
- **Scope & Overages:** Propose out-of-scope work with unit rates and quantities; record approvals before work can be added.
- **Monthly Billing Statements:** Generate itemized monthly billing drafts combining snapshotted retainer fees and approved extras. Lock statements on issue.
- **Manual Receipts:** Record payments against billing statements with reference/amount deduplication and balance caps.
- **Renewals & Metrics:** 30-day renewal radar, MRR calculations, overdue deliverable tracking, and outstanding balance summaries.
- **Automation:** Bounded daily staff digest (`agencyDailyDigest_`) with lease locking to prevent overlaps.
- **Verification:** 28 tests passing across backend logic, security roles, browser UI, and standalone local preview.
