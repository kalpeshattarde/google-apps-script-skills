# Agency Client & Retainer Manager — hand-off

Status (2026-11-15): v0.2.0 **published as a Preview template**, on the TEMPLATE account in category 03 Agencies & B2B Services. 1-click WhatsApp client messaging added (`agency.whatsapp`) for asset review requests, monthly retainer statements, extra scope proposals, and renewal notices. **30/30** local and headless-browser tests pass. Validation passes with 0 errors and 0 warnings. Local preview built at [localindex.html](../localindex.html). Read [PRD.md](PRD.md), [REVIEW.md](REVIEW.md), [MEMORY.md](MEMORY.md), and the root AGENTS/RULES/CODE documents.

## Resume

1. Run tests:
   ```bash
   node --test "apps/agency-client-manager/tests/*.test.mjs"
   npm run validate
   npm test
   ```
2. Open `apps/agency-client-manager/localindex.html` for hands-on local preview. It runs the real backend and frontend SPA on in-memory Google fakes with sample data.
3. **Template publishing status:** Published and shared as Preview on 2026-11-13. The Sheet, app folder and setup guide have public reader access. Copy links are recorded in the external `AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md`; no IDs belong in tracked source. Next: the operator runs the real-copy checklist below before promoting.

## Real-copy checklist

1. From a secondary Google account, create a copy of the spreadsheet, reload it, and run **AKcelerateHQ Agency Client & Retainer Manager — Retainers → Set up database sheets**. Authorize requested permissions. Open the app via **Open app in dialog**.
2. In **Office settings**, enter the agency name. If testing on a blank copy, click **Load sample agency** (4 synthetic clients with active retainers, deliverables, overages, and billing drafts).
3. **Clients & retainers:** Create a client with monthly fee, included posts/reels/ads, contract start date, renewal date, and account owner.
4. **Start month:** Click "Start client month" to snapshot the agreed fee and scope and generate included deliverable slots.
5. **Workflow progression:** Open a deliverable, add an HTTPS asset review link, move to "In progress", then "Submit for approval". Confirm submitted versions cannot be edited. Record client approval/changes. Mark approved work as "Delivered".
6. **Scope & overages:** Propose additional units (e.g., extra reel with unit rate). Record client approval with evidence. Add the approved extra work to the deliverable board.
7. **Billing:** Click "Prepare monthly draft". Confirm the draft aggregates the snapshotted retainer fee and approved overages. Mark the draft as "Issued" (freezes scope and marks overages billed).
8. **Receipts:** Record a manual receipt with a reference and amount. Verify balance decreases and overpayment is rejected.
9. **Renewals:** Inspect the "Renewals" tab for retainers due within 30 days. Record an agreed renewal date and new fee; confirm past month snapshots remain untouched.
10. **Team access:** Add team members in `_Users` sheet (`email | role | active`). Verify role boundaries (`viewer`, `editor`, `admin`, `customer`).

## Limits and rollback

- Maximum 100 included deliverables and 100 overage proposals per client month.
- Single currency, whole-month fees; no automatic tax calculation, proration, or credit notes. Billing drafts are statements for reconciliation, not GST tax invoices.
- Customer review portal requires verified Google Workspace domain identity or a tested sign-in model before external client exposure.
- Daily staff digest (`agencyDailyDigest_`) sends email via `MailApp` to staff owners; no automatic client communication or WhatsApp API sends.
- Rollback: create a new version on the existing deployment or restore the previous Apps Script version. Existing Sheet copies maintain their own data independently.
