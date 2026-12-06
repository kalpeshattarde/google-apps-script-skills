# AKcelerateHQ Enquiry & Quote Tracker — continuation / hand-off

**Status (2026-11-13):** v0.1.0 built. 20/20 tests (local on fakes + headless Chrome). Synced `shared/kit/core/WebApp.gs` dialog fix (passes full boot context: user, role, timeZone, baseUrl). Published as a **Preview** template on the template account. **Not live-verified.** Requirements: [PRD.md](PRD.md). Rules: [../AGENTS.md](../AGENTS.md).

## Resume prompt

```text
Continue AKcelerateHQ Enquiry & Quote Tracker in apps/enquiry-quote-tracker. Read ../../AGENTS.md,
AGENTS.md, docs/PRD.md and this file. Kit read-only; framework sections of src/Code.gs come from ../../shared/kit/.
Verify: node --test "tests/*.test.mjs" (expect 20/20). After changing src/: node tools/build-localindex.mjs
enquiry-quote-tracker (repo root), tests, then node deployment/scripts/publish-template.mjs push enquiry-quote-tracker --preview.
```

## Current state

| | |
|---|---|
| Built | `Enquiries.gs` (enquiries, activities, response clock, follow-ups, assignment, won/lost/junk/reopen, quotations + revisions, printable quotation, quotation defaults, insights, daily digest, WhatsApp texts) + the Index.html SPA |
| Reused | kit Customers, Notifications + Messaging (digest), Settings (business name/address/GSTIN), Auth/roles, Db locks |
| Local tests | 20/20 (2026-11-20, v0.2.1: editing a product saves again, see CHANGES) |
| Browser | headless-Chrome walk-through: intake → reply → quotation → preview → sent → accepted; every view; escaping. Screenshots in `../AKcelerateHQ-Template-Apps/Apps/02 Enquiry & Quote Tracker/screenshots/` |
| Template | Preview, pushed + shared 2026-11-12 |
| Live | **not run** |

## Live checklist (the owner, about 10 minutes)

1. Copy link → Make a copy (a second Google account) → reload → menu **AKcelerateHQ Enquiry & Quote Tracker — Enquiries**.
2. **Set up database sheets** → consent → you are admin. **Open app in dialog** → Store settings: name, address, GSTIN → Load sample data.
3. Open an unanswered enquiry → the WhatsApp reply button opens WhatsApp. Don't send: sample phones aren't real. Log a call.
4. New quotation → Save & preview → **Print / Save as PDF**. Check the PDF looks right on A4, and that the iframe print works in the Sheet dialog **and** in the web app.
5. Mark sent → Revise → Mark sent → Accepted → the enquiry is Won.
6. **Install triggers** → the next morning at about 09:00 the digest e-mail arrives.
7. If it all works: remove the blocker in `deployment/manifests/apps.json`, set `environments.template.status` to `verified`, and push without `--preview`.

## Next (v0.2 and later)

1. CSV import of enquiries (IndiaMART Lead Manager / TradeIndia exports) with column mapping.
2. Quotation to Invoice Manager (proforma / tax invoice) for won enquiries.
3. Per-line discount; price lists per buyer.
4. "Delete sample data" in Store settings.
5. Paid setups: IndiaMART / TradeIndia API pull, WhatsApp API with templates, e-mailing the quotation as a PDF (needs a Drive scope decision).

## Known limits

- **Printing** uses the browser's print dialog on a sandboxed iframe. It's checked in headless Chrome only (the content, not the print output). Real printing in the Apps Script dialog is untested.
- **GST** is as entered. Freight is added without GST. One currency.
- **Teams on plain Gmail are untested.** It's the same open decision as Sales CRM's SECURITY-REVIEW item A.
- The response clock counts calendar minutes, not business hours.
