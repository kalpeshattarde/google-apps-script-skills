# Property Lead & Site Visit Tracker — hand-off

**Status (2026-11-20): v0.3.0, the pass before sale** ([CHANGES.md](CHANGES.md)): listing edits saved, one unit one buyer (reopen releases the unit; a held unit cannot be booked twice), shortlists only of available units, phone layout. **30/30** tests (`node --test "tests/*.test.mjs"`). Gumroad Wave 2: listing `deployment/gumroad/listings/property-lead-tracker.md`. The published Preview template is older (v0.1.0): push v0.3.0 before the real-copy check below.

**Known issues (2026-11-20):** a site visit can be marked Done or No-show before its time (Appointment Booking refuses it since v0.5.0; do the same here); with no agency name set, WhatsApp texts say "our office" (the page asks for the name); screens show the first 500 leads (REVIEW.md, B5).

The earlier status, kept for its record:

Status (2026-11-13): v0.1.0 **published as a Preview template** with explicit owner approval, on the TEMPLATE account in category 06 Real Estate. Synced `shared/kit/core/WebApp.gs` dialog fix (passes full boot context: user, role, timeZone, baseUrl). **26/26** local and headless-browser tests pass. Source read-back and public copy/guide access are checked; **a real copy's setup and workflow remain unverified.** Read [PRD.md](PRD.md), [MEMORY.md](MEMORY.md), [REVIEW.md](REVIEW.md) and the root AGENTS/RULES/CODE documents.

## Resume

1. Run `node --test "tests/*.test.mjs"` from this app (26/26 passed), and `npm run validate` / `npm test` from the repository root. Final 2026-11-13 results: validation 0 errors / 0 warnings; tools 47/47 and apps 495/495 across 13 apps, zero skipped. The browser workflow picks a separate future day to avoid the sample agency's default visit after midnight.
2. Open `localindex.html` for review. It runs the real sources on fakes and contains sample data only.
3. Publication completed with `push property-lead-tracker --preview --allow-dirty` and `share property-lead-tracker`. The bound script's three files match the local source; the Sheet, app folder and guide have public reader access. Copy links are in the external `AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md`; no IDs belong in tracked source.
4. Next: use the real-copy checklist below. Keep the Preview channel and live-copy blocker until setup and the workflow have actually been verified. Existing build approval covers this published artifact; do not ask again merely to finish its publication records.

## Real-copy checklist

1. From a second Google account make a copy, reload it, then menu **AKcelerateHQ Property Lead & Site Visit Tracker — Leads → Set up database sheets**. Approve access. Open the app in the dialog.
2. In Office settings save the agency name, optional RERA text and office phone. On an empty demonstration copy load sample data.
3. Open a lead, inspect the WhatsApp draft without sending to a sample number, and log a reply. Confirm the clock stops.
4. Schedule and move a visit, confirm its time in the business zone, record Done/No-show, set a follow-up, then book a compatible listing with brokerage.
5. Verify a second booking of that listing is refused, close another lead and confirm its pending visits disappear.
6. Add staff in `_Users` with email, role and active=true. Verify viewer/editor permissions. Plain-Gmail web-app identity remains unresolved; the bound Sheet dialog is the primary template surface.
7. Only with consent to actual email, install triggers from the automation owner's account and check a digest in the next 08:00 hour. Inspect failures and `_Notifications`; mailbox arrival is a separate check.
8. Promote from Preview only after documenting a successful real copy.

## Limits and rollback

See PRD for record display caps, matching suggestions and email-attempt deduplication. Do not use real customer data until the access model and copy are verified. There is no portal sync, automatic WhatsApp, Calendar sync or payment integration.

For a future web deployment: create a new version on the existing deployment; rollback selects the previous version. Template pushes affect future copies only. Existing copies retain their own code and data. Do not automatically change sharing or delete copies as part of rollback.
