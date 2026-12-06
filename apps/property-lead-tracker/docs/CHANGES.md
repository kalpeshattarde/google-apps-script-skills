# Property Lead & Site Visit Tracker — changes

## 2026-11-20 — v0.3.0: the pass before sale (one unit, one buyer; listing edits saved; phone layout; not yet in the published template)

Found by walking the agency's rule through a real sequence (book, the deal falls through, book again) and by reading the page's calls. Each fault has a test in `tests/bookingrules.test.mjs` that fails on v0.2.0 (checked: 3 of the 4; the fourth documents the page's corrected call, which the factory guard below covers).
- **Edits to a listing saved nothing.** The listing form sent `records.update { record }`; the route reads `patch`, so it answered ok and the page said "Listing saved" while a new price, status or owner never reached the sheet (proved in headless Chrome on the preview: the price stayed ₹45 L). The form now sends `patch`. The same fault was in Enquiry & Quote Tracker's product form (fixed there, v0.2.1). Guard for every app: `tools/tests/page-wiring.test.mjs`.
- **A deal that fell through kept its unit off the market.** Reopening a booked lead cleared its deal but left the listing "Sold" or "Rented" with no buyer, so nobody could book it. Now the reopen puts the unit back on the market (Available) and says so on the lead, unless another booked lead holds it or the owner withdrew it meanwhile.
- **One unit could be booked twice.** The booking check read only the listing's status, and listings are edited on their page: a sold unit set back to Available by hand could take a second buyer. A unit another booked lead holds is now refused, with that lead's number.
- **A shortlist could offer sold units and rentals to a buyer.** The WhatsApp shortlist used whatever listings the page sent. It now keeps only units still available, of the kind the lead wants (sale or rent).
- **Phone layout (390 px):** every view was 435 to 456 px wide (the header's buttons in one row). The header wraps now and the user pill is hidden on phones; all six views measure 390 px, nothing off-screen.
- **Checked:** 30/30 app tests (Local fakes + headless Chrome); the preview in headless Chrome (the listing form saves; every view at 390 px; no script errors). Not on a live Google account. Not changed: a visit can still be marked done or a no-show before its time (CONTINUATION, known issues).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Morning briefing** (every day at 08:00).
- **New for this trade:** **Tomorrow’s site visits** (every day at 18:00); **Visits without an outcome** (every day at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-13 — Spreadsheet dialog boot context fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 26/26 tests passing.

## 2026-11-13 — Preview template published

- The owner explicitly approved publication and sharing. Pushed v0.1.0 with `--preview --allow-dirty`, then shared the Sheet and app folder as public readers in category 06 Real Estate on the TEMPLATE account.
- Checked the copy link signed out; read back the bound project's three source files; verified the setup guide's public reader access and Preview label. Regenerated the external links and filled the content pack's copy-link placeholders.
- Updated TEMPLATE status to deployed while retaining the Preview/live-copy blocker. No setup, samples, triggers, real email or WhatsApp sends were run on the template. No Git commit or push.
- Post-publication `npm run validate`: 0 errors / 0 warnings; `npm run test:tools`: 46/46, zero skipped; template status: 11/11 signed-out copy links accessible. Bound source, guide and sharing checks passed. App suites were not repeated because no runtime source changed since the 26/26 product and 452/452 aggregate app run.

## 2026-11-13 — v0.1.0 local build completed

- Resumed the partial crm-based build: leads, reply timing, matched listings, site visits, outcomes, follow-ups, booking/brokerage, source insights and WhatsApp drafts.
- Prevented duplicate bookings of sold/rented properties, archived/unavailable listing selection and sale/rent mismatches. Closing a lead cancels its pending visits and releases the agent slot.
- Made the daily trigger handler private (`propertyDailyDigest_`), added an overlapping-run lease, indexed digest joins, bounded notification bodies and exposed email failure counts.
- Blocked sample seeding into offices with existing leads, visits, activity, listings or contacts; checks and sample creation share a lock.
- Used the business zone for date and datetime inputs and displays, including the day boundary in a UTC browser.
- Added browser workflow, phone overflow, escaping and date-boundary checks, preview persistence/role/reset checks, and local regressions for the safety fixes. Rebuilt the preview.
- Replaced scaffold setup instructions with the actual menu/dialog workflow, property configuration and known limits. Prepared the template catalog entry and content pack; publication requires confirmation.
- No live copy, real email, WhatsApp send, deployment, sharing, commit or push performed in this checkpoint.
- Verified: preview builder; **26/26** product tests; root `npm run validate` (0 errors / 0 warnings); root `npm test` (**46/46 tools, 452/452 apps**, no skipped tests); read-only Preview publication plan; product doc links; `git diff --check`. The browser workflow uses a separate future slot after a midnight sample-visit collision was caught in the first aggregate run. Live checks remain pending publication confirmation and a real copied Sheet.
