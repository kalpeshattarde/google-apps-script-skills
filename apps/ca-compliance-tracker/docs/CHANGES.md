# CHANGES — AKcelerateHQ CA Practice & Compliance Tracker

## 2026-11-20 — v0.4.0: manual returns work, a filed return stays filed, months read right, and WhatsApp says only what is true (not yet in the published template)

The pass before sale. Each fault below has a test that fails on v0.3.0 (`tests/filingrules.test.mjs`, 6 tests, checked) or a check in headless Chrome (`tests/filings.browser.test.mjs`).

**Fixed**
- **"+ Manual Filing" never worked.** The page sent the new return to the edit route, which needs an existing return: every ITR, audit or ROC return failed with "Filing not found". The route now creates it: client on file, period and statutory due date required, the same client, return and period refused twice (naming the one on file), the return's checklist added. The form no longer fills in a due date 30 days out or "AY 2026-27"; after saving, the month filter is cleared so the new return shows.
- **A month like "2026-09" is a date in Google Sheets.** Written to the sheet, it becomes a date cell (1 September) and came back as a timestamp. Live, the Filings page (filtered to the month by default) showed nothing, and the chase list, WhatsApp messages and briefings printed "2026-08-31T18:30:00.000Z". Every read now turns it back into the month ("Sep 2026", or "Jul–Sep 2026" for a TDS return).
- **A filed return could be moved back to any stage by any staff member**, while the same staff could not record its fee: the whole return was locked, yet the Friday "Filed but not billed" list asks them to bill it. Now staff cannot move a filed return or change its due date, tax, challan or ARN (an admin can reopen it), and can still record its fee as billed or paid, with a receipt reference and notes.
- **Money:** a fee marked Billed or Paid with no amount was accepted; a negative fee or tax became 0 without a word. Both are refused now. The date of filing cannot be after today.
- **The dashboard's "Update" button wiped data.** It opened the edit form with a short copy of the return (no fee, challan, ARN or notes), and saving wrote those blanks back. It now opens with the whole return.
- **WhatsApp:**
  - The "📜 Filed ARN" tab drafted "has been successfully filed" for a return not filed yet; it is refused now ("This return is not filed yet").
  - The filing confirmation said "The signed acknowledgement receipt is on record", which the app does not hold; removed.
  - The tax message could ask a client to pay ₹0; it now needs the tax entered first. When the due date has passed, it says so instead of "before the due date".
  - The documents message could ask for documents with none missing; refused now.
  - Due and filing dates are in words ("11 Oct"), and the period reads "Sep 2026".
  - On any refusal, the page drafted a reminder of its own with no documents listed; it now shows the reason. An edit to the text now goes into the WhatsApp link.
- **The morning briefing's description** promised "documents to chase and fees to bill"; it lists each person's returns due in the next 3 days or overdue. The description says so now. Its lines name the period in words, and the returns are sorted by due date.
- **The dashboard:** the overdue list shows the most overdue first (it was sheet order). The card "Unbilled / Due Fee" counted only fees billed and not paid; it is called **Fees Billed, Not Paid** now.

**For an existing copy:** no new columns, Script Properties or scopes. Push the code, then **Deploy → Manage deployments → Edit → New version**. To roll back, choose the previous version there.

**Tests:** 27/27 (20 before, plus 6 in `filingrules.test.mjs` and 1 in `filings.browser.test.mjs`), on in-memory fakes and headless Chrome (every view and the manual filing form fit a 390 px phone). Not checked live, and no message was sent.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Morning briefing** (every day at 08:00).
- **New for this trade:** **This week’s filing deadlines** (every Monday at 09:00); **Filed but not billed** (every Friday at 16:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. The WhatsApp chase message gave the due date as a timestamp.

## 2026-11-15 — v0.3.0: due dates that are right, returns by each client's frequency, and "Documents to chase" (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A CA practice runs on statutory due dates and on chasing clients for documents.

**Fixed**
- **The January–March TDS return was due "31 April"**, a day that does not exist. Quarterly TDS returns are now due 31 Jul, 31 Oct, 31 Jan and 31 May.
- **Quarterly (QRMP) GST clients got monthly returns.** The generator ignored each client's GST frequency: a QRMP client got GSTR-1 and GSTR-3B every month, with monthly due dates. Now monthly filers get them every month (GSTR-1 by the 11th, GSTR-3B by the 20th); quarterly and QRMP filers only for the quarter's last month (GSTR-1 by the 13th; GSTR-3B by the 22nd or the 24th, by the state in the client's GSTIN); clients with GST "None" get none.
- **A period like "2026-Q3" quietly got a due date 30 days from today.** Periods are months now ("2026-09" for July to September); anything else is refused with that example.
- These are the standard dates, before any extension the government announces: an extended date is changed on the filing by hand.

**Added**
- **Documents to chase** (new page in the menu): every client who still owes documents for an open return, overdue and soonest first, with each return, its due date and what is missing. **WhatsApp the full list** opens one message per client listing everything, return by return, in the practice's own name (from Settings); you can edit it before sending. It records when the client was last chased. Server routes `compliance.chase.list` (any signed-in role) and `compliance.chase.whatsapp` (editors and admins).
- The per-filing WhatsApp messages also use the practice's own name from Settings now.
- TDS returns are labelled by their quarter ("Oct–Dec 2026") on the chase list and in its message, not by a month. The "Filing Period" label now hides with its box on pages that have none.
- **Copy buttons** (every one in this app) say "copied" only when something was copied: the browser’s clipboard first; if it refuses (it can inside Google’s app frame), the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C. Before, they said "copied" regardless, and staff could paste the previous clipboard, perhaps another client’s message.

**For an existing copy:** after updating the code, run **Set up database sheets** once (it adds the column `Clients.lastChasedAt`). Returns created by the old generator stay as they were: cancel monthly returns made for quarterly clients, and correct the due date of any January–March TDS return. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new column can stay.

**Tests:** `tests/duedates.test.mjs` (3, all failing on v0.2.0: checked) and `tests/chase.browser.test.mjs` (headless Chrome: the cards in server order, the full list in WhatsApp, an edit carried into the link). 20/20. Local fakes and headless Chrome only: not checked live, and no message was sent.

## 2026-11-15 — domain workflows: 1-click WhatsApp document chase, challan alerts, and ARN confirmations

- Added `compliance.whatsapp` route in `ComplianceModule` supporting multi-mode WhatsApp messaging:
  - `docs`: chases pending document checklist items for upcoming returns (GSTR-1, GSTR-3B, TDS, ITR) with deadline warning.
  - `challan`: communicates tax computation payable amount and challan/CIN reference before statutory cutoff.
  - `arn`: sends official filing acknowledgement receipt and ARN reference confirmation once filed.
- Enhanced `Index.html`:
  - Added 1-click `💬 WhatsApp` button directly into the Statutory Due Date Radar for overdue client returns.
  - Upgraded WhatsApp modal with multi-mode tab switcher (`📄 Docs Chase`, `💳 Tax Challan`, `📜 Filed ARN`), auto-filled phone, copy-to-clipboard, and direct `Open WhatsApp` (`https://wa.me/...`) link.
- Added comprehensive unit tests in `tests/compliance.test.mjs` verifying auto-detection and custom modes for docs, challans, and ARNs. Rebuilt `localindex.html`. All 16 tests pass.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Added the framework's `NotificationPrefs` table (missing: in-app notifications and preferences failed); the other framework tables now match the standard definitions.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.2] — 2026-11-13

- **UI Visual Elevation & Modern Design System:**
  - Added gradient hero banner (`--hero-grad`) in Statutory Due Date Radar with 1-click obligation generation.
  - Multi-stop gradient accent indicator bars on top of each of the 6 KPI cards (Teal, Blue, Rose, Amber, Emerald, Violet).
  - Hover lift (`translateY(-3px)`) and subtle elevation glows on cards and checklist items.
  - Pill-shaped gradient status chips with refined borders.
  - Glassmorphic top bar with sticky positioning and backdrop filter blur.
  - Rebuilt `localindex.html` and verified green on all 15 tests.

## [0.1.1] — 2026-11-13

- **Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`):** `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 15/15 tests passing.

## [0.1.0] — 2026-11-13

Initial release of AKcelerateHQ CA Practice & Compliance Tracker:

- **Client Master Directory:** Track client profiles with entity types (Individual, Proprietorship, LLP, Company, Partnership, Trust), 10-char PAN, 15-char GSTIN, primary contact details, phone normalization, annual practice fee, and compliance flags (`gstApplicable`, `tdsApplicable`, `auditApplicable`).
- **Recurring Obligation Generation:** Automated, idempotent generation of monthly GSTR-1, GSTR-3B, and quarterly TDS-26Q filings using composite periodKey (`clientId#returnType#period`) preventing duplicates.
- **Smart Document Checklist:** Return-specific statutory document checklists (GSTR-1, GSTR-3B, TDS-26Q, TDS-24Q, ITR, Tax Audit) with toggleable status, custom item creation, and auto-progression to "Docs received" upon completion.
- **WhatsApp Document Chase:** Instant draft generator formatting pre-filled reminders for pending checklist items with 1-click WhatsApp web/app launch.
- **Statutory Workflow & ARN Recording:** Complete progression through Document Collection → Computation → Challan Payment → Ready to File → Filed. Enforces mandatory acknowledgement / ARN number on marking Filed. Edits on filed returns locked for non-admins.
- **Tax Liability & Challan Tracking:** Record tax payable and BSR/CIN challan references.
- **Fee Billing:** Track practice fees, billing status (Unbilled, Billed, Paid), and manual receipt references.
- **Statutory Due Date Radar:** Dashboard with key practice metrics (active clients, open obligations, overdue returns, due in 7 days, returns filed, unbilled fees) and urgent overdue alert list.
- **Daily Staff Digest:** Private 8 AM digest (`complianceDailyDigest_`) notifying assigned staff of upcoming deadlines and overdue filings with lease locking.
- **Verification:** 15/15 tests passing across backend logic, security roles, local preview, and headless Chrome browser integration.
