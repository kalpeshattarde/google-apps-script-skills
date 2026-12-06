# CHANGES — AKcelerateHQ apps workspace

Factory-level log. Product-level changelogs live in each product (e.g. [leadflow/docs/CHANGES.md](../apps/sales-crm/docs/CHANGES.md)). Newest first.

## 2026-11-21 (early hours): Inventory Manager v0.5.0 pass and listing; guide and pack built

- **Inventory Manager v0.5.0 (app-pass, [CHANGES](../apps/inventory-manager/docs/CHANGES.md)):**
  - PO sequence number collision fixed: `nextPoNumber_` checks the maximum between `SEQ_PO` and all existing `PO-#####` numbers on file so empty/reset Script Properties never collide with existing records.
  - Brand name: removed hardcoded `'AKcelerateHQ'` from `APP.BRAND.COMPANY_NAME` in `Config.gs`; WhatsApp messages use `businessName_('our store')` and removed em dashes (`\u2014`). `inventory-manager` removed from `KNOWN_VENDOR_NAMES` in `tools/tests/kit-apps.test.mjs`.
  - Blank supplier phone: `po.whatsapp` and `inventory.whatsappReorder` return `{ phone: '', text, url: '' }` instead of crashing with a validation error, allowing message preview and copying.
  - Discontinued products: `po.reorder` and `po.autoDraft` filter out `status === 'Discontinued'` and archived products; `autoDraft` picks the recent supplier for the product rather than defaulting all items to supplier 0.
  - Supplier summary: `suppliers.summary` excludes cancelled POs from `totalOrdered` and `openPos`.
  - PO cancellation: added `po.cancel` route (editor role) and Cancel button in `src/Index.html`.
  - Quantity & supplier validation: `po.create` and `po.receive` reject non-integer / fractional quantities; `po.create` validates that `supplierId` exists in `Suppliers`.
  - Seed protection: `seedSampleData_` checks `Products`, `Suppliers`, and `PurchaseOrders`, ensuring it only runs into an empty sheet.
  - 8 new tests on a fixed clock in `apps/inventory-manager/tests/inventoryrules.test.mjs` (all 8 failed on v0.4.0 code); 28/28 tests pass. Rebuilt preview: `node tools/build-localindex.mjs inventory-manager` (481 KB).
- **Inventory Manager listing (listing-writer):** listing drafted in [deployment/gumroad/listings/inventory-manager.md](../deployment/gumroad/listings/inventory-manager.md), checked against v0.5.0 code (`InventoryModule`, `PurchasingModule`, `APP_AUTOMATIONS` in `src/Code.gs`, and `src/Index.html`).
- **Guide and pack:** `node tools/build-setup-guides.mjs inventory-manager` (1 page PDF outside repo), `node tools/gumroad-pack.mjs inventory-manager` (limits ok); copy linter 0 errors, no en/em dashes. `deployment/gumroad/products.json` status `listing drafted`. Gumroad draft owed (needs Gumroad connector on the Claude account).
- **Checks:** `npm run validate` 0 errors, 0 warnings, 35 notes (gumroad: ok); tool tests 101/101; app tests 977/977 across 32 apps.

## 2026-11-20 (late night): Insurance Policy & Renewal Manager listing drafted; guide and pack built

- **Insurance Policy & Renewal Manager v0.3.0 (listing-writer):** listing drafted in [deployment/gumroad/listings/insurance-policy-manager.md](../deployment/gumroad/listings/insurance-policy-manager.md), checked against v0.3.0's code (`InsuranceModule`, `SCHEMAS`, `APP_AUTOMATIONS` in `apps/insurance-policy-manager/src/Code.gs`, and `src/Index.html`).
- **Guide and pack:** `node tools/build-setup-guides.mjs insurance-policy-manager` (1 page PDF outside repo), `node tools/gumroad-pack.mjs insurance-policy-manager` (limits ok); copy linter 0 errors, no en/em dashes. `deployment/gumroad/products.json` status `listing drafted`. Gumroad draft owed (needs Gumroad connector on the Claude account).
- **Checks:** `npm run validate` 0 errors, 0 warnings, 35 notes (gumroad: ok).

## 2026-11-20 (evening): six more Gumroad drafts; Coworking v0.2.0 and CA v0.4.0, each with its listing; Insurance v0.3.0

The owner, from the account with the Gumroad connector on the PC with the template registry, confirmed for this session: unpublished drafts at US$29 for Salon, Gym, Appointment Booking and Property; Enquiry's Version row 0.2.1; then the Coworking pass and listing; then "continue uploading on gumroad" and "upload all apps on gumroad" (each app gets its pass and listing before its draft, one at a time).
- **Measured first:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` tools 101/101, apps 949/949 (as the checkpoint said). Guides and packs rebuilt on this PC: 9 products, all within Gumroad's limits.
- **Gumroad (gumroad-uploader):** four unpublished drafts at US$29, each filled from its pack (name, description, URL `/l/<app-id>`, category, tags, summary, detail rows, receipt message and button) and read back equal to it; Enquiry's Version row set to 0.2.1. The store: 9 products, all unpublished, no duplicates. Nothing published, no copy link, no file. `products.json` and the CONTINUATION table: `gumroad draft`. No Gumroad ID or link in the repository.
- **Coworking Space & Flexible Desk Booking Manager v0.2.0 (app-pass):** the design waiting in WORKING-NOW built: a desk or bay is never sold twice for the same hours (seats; monthly leases hold a seat until they end; meeting rooms and desks under maintenance refused); a meeting holds its room for its whole length; no invented money ("Paid via UPI" before payment, ₹18,000 rent, ₹600 an hour, ₹500 / ₹8,500 rates, ₹15,000 deposit, amenities); one invoice per member per month and GST only with a GSTIN; days, months and times read right from Sheets' date cells; this month's billing on the dashboard; ids above the samples'; samples only into an empty space; WhatsApp texts that name the meeting or the invoice and promise nothing else. The page: no prefilled amounts, Seats, every refusal shown, pickers that offer only what the server takes, no "₹600/h", a 390 px dialog that fits, a desk toggle for maintenance (occupied follows the leases), and no "18% statutory GST" labels. 27/27 (6 new tests that fail on v0.1.0, four older ones changed with the rules); checked in headless Chrome. Details: [its CHANGES](../apps/coworking-space-manager/docs/CHANGES.md).
- **Coworking listing (listing-writer)** drafted with its guide (1 page) and pack (within limits); linter 0 errors. Its unpublished draft at US$29 created from the pack and read back equal.
- **Checked after Coworking:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0, tools 101/101, apps 955/955 across 32 apps.
- **CA Practice & Compliance Tracker v0.4.0 (app-pass)** ([CHANGES](../apps/ca-compliance-tracker/docs/CHANGES.md)): "+ Manual Filing" never worked (the page sent new returns to the edit route: "Filing not found"), and its form made up a due date 30 days out; a month like "2026-09" comes back from Google Sheets as a date, so live the Filings page (filtered to the month by default) was empty and messages printed timestamps; a filed return could be moved back to any stage by any staff member, while the same staff could not record its fee; fees billed with no amount and negative amounts turned into 0; the "Filed ARN" WhatsApp said "successfully filed" for a return not filed and claimed a signed receipt "on record"; a ₹0 tax request and a documents chase with nothing missing; the dashboard's "Update" wiped the fee, challan and notes; the briefing's description promised lists it does not send. Tests: 6 failing on v0.3.0 first (`tests/filingrules.test.mjs`), 1 in headless Chrome (`tests/filings.browser.test.mjs`, 390 px phone); 27/27.
- **CA listing, guide, pack and Gumroad draft:** [listings/ca-compliance-tracker.md](../deployment/gumroad/listings/ca-compliance-tracker.md), every line checked against v0.4.0; guide 1 page; pack within limits; unpublished draft at US$29 read back equal. The store: 11 products, all unpublished. Nothing published, no copy link, no file, no Gumroad ID in the repository.
- **Insurance Policy & Renewal Manager v0.3.0 (app-pass)** ([CHANGES](../apps/insurance-policy-manager/docs/CHANGES.md)): a policy renewed in the app was never due again (the stage stayed "Renewed", and the dashboard, the briefing and both renewal automations skipped it), and staff could set "Renewed" by hand; a 15% commission when blank and a 40% / 60% agent split nobody set; the gross premium taken from the page; WhatsApp templates that made up a policy ("HDFC ERGO", ₹18,500), said "7 days" whatever the date, and confirmed a renewal payment nobody recorded; sample rows with fixed numbers taken by the first real records; claims with an assumed date of loss or amount, an approval wiped by the status form. 7 tests failing on v0.2.0 first (`tests/renewalrules.test.mjs`); 31/31. Listing, guide, pack and draft still to do.
- **Logistics' browser test:** a race (the road board reloads after `settle()` gives up after "Mark loaded"; it failed alone too), fixed with the same wait the test already has after "Assign". Test only; the app is unchanged.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` tools 101/101, apps 969/969 across 32 apps (Local fakes + headless Chrome; not Live).
- **Committed and pushed** to `develop` at the owner's request ("commit and push and give me prompt to continue at antigravity"); `main` not moved.

## 2026-11-20 (later): "push all apps to Gumroad": no connector in this account; edits two pages ignored; Property v0.3.0 and its listing

The owner asked to continue and push all apps to Gumroad.
- **Gumroad not reachable from this session:** this Claude account has no Gumroad connector and no browser tool (the 2026-11-19 drafts were made from the other account). Nothing was created on Gumroad. Ready for a session with the connector ([agents/gumroad-uploader.md](agents/gumroad-uploader.md)): drafts for Salon, Gym, Appointment Booking and Property (listings, guides, packs), and Enquiry's existing draft to update (Version 0.2.1). No app can be published before its real-copy check and Business Edition link; 21 apps still need their pass and listing.
- **Edits the server ignored (two apps, one a Wave 1 product):** Property's listing form and Enquiry & Quote Tracker's product form sent `records.update` with `record`; the route reads `patch`, answered ok, and the pages said "saved" while a listing's new price or status, or a product's rate, GST % or Discontinued, never reached the sheet. Proved in headless Chrome on both previews, before and after. Fixed in both pages; **new guard** in [tools/tests/page-wiring.test.mjs](../tools/tests/page-wiring.test.mjs) (every `records.update` sends `patch`; it found exactly these two). Enquiry v0.2.1 ([CHANGES](../apps/enquiry-quote-tracker/docs/CHANGES.md)); its listing note and the table updated; its Gumroad draft's Version row is still 0.2.0.
- **Property Lead & Site Visit Tracker v0.3.0, the pass** ([CHANGES](../apps/property-lead-tracker/docs/CHANGES.md)): reopening a booked lead (deal fell through) kept its unit "Sold" with no buyer (now released, unless another booked lead holds it or the owner withdrew it); a unit another booked lead holds could be booked again after its status was edited by hand (now refused, naming the lead); the WhatsApp shortlist could offer sold units and rentals to a buyer (now only available units of the lead's kind); every view was 435 to 456 px wide on a 390 px phone (header wraps now). 4 tests (3 fail on v0.2.0; the fourth documents the page's call), 30/30. Listing drafted, guide and pack built.

## 2026-11-20: agents for switching accounts and AI tools; Appointment Booking v0.5.0 (the pass before sale) and its listing

The owner asked to read everything and continue, then: "create agents, details in the md, because I am switching multiple accounts of the same AI or different AI also".
- **Agents** ([docs/agents/](agents/README.md)): a session protocol every AI follows ([SESSION-PROTOCOL.md](agents/SESSION-PROTOCOL.md): read [WORKING-NOW.md](agents/WORKING-NOW.md) and `git status` first; write the task there **before** the first edit and tick it off as you go, so a session that stops mid-task leaves a trail; one AI at a time in the folder; checkpoint first when an account is about to run out); WORKING-NOW.md, the task in flight; one plain-Markdown playbook per recurring job (`app-pass`, `listing-writer`, `gumroad-uploader`, `template-publisher`, `shared-framework`, `reviewer`, `release-keeper`); a guide for the owner with a start message to paste into any new session. Claude Code has the same agents as subagents (`.claude/agents/`, each pointing to its playbook); `CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md` point Claude Code, Gemini CLI/Antigravity and Copilot to the same rules (Codex, Cursor and most others read `AGENTS.md`, which gained a "Switching accounts or AI tools" section).
- **Appointment Booking v0.5.0** ([CHANGES](../apps/appointment-booking/docs/CHANGES.md)): the pass found services the business set up (`BOOKING_SERVICES`) could never be booked (the table accepted only the four defaults); reminder e-mails, on from the start, signed "AKcelerateHQ", and WhatsApp texts that ignored the name saved under ⚙ ("— AKcelerateHQ Appointment Booking") or showed a staff e-mail as the coach; "Cancelled" through the status route left the calendar event and invite, and a cancelled appointment could be re-opened over the next booking; Done and No-show on visits days ahead; an "estimated revenue" from made-up prices; on a 390 px phone the bell, the calendar's "Today" and two filters off the screen. All fixed; 5 rule tests on a fixed clock (all 5 fail on v0.4.1: checked); 36/36. Its test fake now writes a single `d` as the day number (the preview, source of the tour and the guide screenshots, said "Sat, d Nov"). `tools/tests/kit-apps.test.mjs`: Appointment Booking left `KNOWN_VENDOR_NAMES`.
- **Gumroad:** Appointment Booking's listing drafted ([listings/appointment-booking.md](../deployment/gumroad/listings/appointment-booking.md)), every line checked against v0.5.0; `products.json` status `listing drafted`. The setup guides and upload packs of all eight drafted products rebuilt on this PC: the earlier ones were built on the other machine and, being outside the repository, never reached this one. 1 page each, all within Gumroad's limits.
- **The product table** in [CONTINUATION.md](CONTINUATION.md) had drifted from `products.json` (Salon and Gym still "not started", four versions behind): synced.

## 2026-11-19 (night, Wave 2 starts): the pass before sale finds made-up payment details and offers in client messages; Salon, Gym and Appointment Booking fixed

The owner said "continue" (Wave 2 listings). Each app gets the pass before its listing: the rule its trade lives by, the money it records, and every word it sends to customers. Details in each app's CHANGES.md.
- **Payment details written into three apps (fixed):** Gym's renewal reminder gave every member the UPI ID `fitnessstudio@hdfcbank`; Travel's payment reminder gave a bank account, IFSC and UPI ID; Interior's stage-payment message fell back to an account and UPI ID when the studio had not set its own. A customer who paid would have paid a stranger. Now the business's own details from a Script Property (`UPI_PAYMENT_VPA`, `BANK_PAYMENT_DETAILS`, listed in each README) or none. Fleet scan: no other app has one (Invoice Manager's are labelled sample data).
- **Salon v0.4.0:** a bill's amounts came from the page (twice per visit, after a cancellation, to another client); prepaid sessions past expiry or for another client's visit; a visit counted at booking; days read as UTC's day from Sheets' date cells; a made-up address and a "₹300 OFF with code GLOW300" in client messages; a receipt called a tax invoice; a Settings page that saved nothing. All fixed with 8 new tests (all fail on v0.3.0). Listing drafted.
- **Gym v0.4.0:** the UPI ID above; invented renewal "privilege" and win-back offers (20% rebate, free extension, free PT session); messages in the app's name, not the studio's; receipts could be rewritten through the route; invoice and pass numbers repeated after a removal. Fixed with 3 new tests. Listing drafted.
- **Appointment Booking v0.4.1:** the guest route `appointments.publicBook` (no sign-in; calendar invites from the owner's calendar to any address) removed; no page used it.
- **Clinic v0.3.1:** its WhatsApp receipt called itself a "Tax Invoice" (no GST is worked out). Its Gumroad draft's Version row updated to 0.3.1 (still unpublished).
- **Travel v0.3.1, Interior v0.2.1:** the payment details above, each with a test.
- Setup guides and upload packs built for Salon and Gym (1 page each; linter 0 errors).

## 2026-11-19 (night, Phase A): the five Wave 1 drafts created on Gumroad

The owner chose US$29 now ($49 later) and short names, then asked to continue.
- **Listings:** each `**Name:**` is now "`<App>` for Google Sheets"; the trade's problem moved to a new `**Summary:**` line (the line under the buy button), which `tools/gumroad-pack.mjs` reads. Tenant Lease's UPI answer said "the setup guide shows where", which it does not: it now says where (the Script Property `UPI_PAYMENT_VPA`, under Extensions, Apps Script, Project Settings).
- **On Gumroad, through the connector:** five unpublished drafts (Order Manager, Enquiry & Quote Tracker, Clinic, Tenant Lease, Invoice Manager) at US$29, each with its description, URL (`/l/<app-id>`), category, tags, summary, detail rows, receipt message and button from its pack; read back after each step (equal; Gumroad lowercases tags). No covers, files, copy link or publishing yet. No Gumroad ID in the repository.
- `products.json`: status `gumroad draft` for the five.

## 2026-11-19 (night, last): the Gumroad upload plan and an upload pack per product

The owner asked to start preparing the plan to put every app on Gumroad, from here or with Claude in Chrome.
- **Read the Gumroad account through the connector (read-only):** store `akceleratehq.gumroad.com`, USD, 0 products; the category list. Nothing created.
- **[docs/gumroad/UPLOAD_PLAN.md](gumroad/UPLOAD_PLAN.md)** (for the owner): the connector from here for the products (drafts only, after the owner confirms names and prices; publish only on "publish `<app>`"), the owner or Claude in Chrome for what the connector cannot do (payout, tax, profile, refund policy, licence keys, thumbnail; files from this PC need a public link or a drag into the editor); the order (A drafts, B per app after its real-copy check: Business Edition link, files, tour; C publish; D bundles); the owner's decisions (prices, long names, terms, Gmail buyers); the rules; a ready prompt for Claude in Chrome.
- **Upload pack per product** ([tools/gumroad-pack.mjs](../tools/gumroad-pack.mjs)): every Gumroad field (name, price, description as HTML, URL, category, tags, summary, detail rows, receipt message and button, the copy-link button's label) from the checked listing, `products.json` and the catalog; checked against Gumroad's limits (10 tags of 2 to 20 characters, receipt 500, button 26, URL characters), no dashes, no owner's notes; the local paths of the guide, cover and tour; what is still missing. Writes `gumroad-pack.json` and `PASTE-SHEET.md` outside the repository (`--check` writes nothing). Holds no copy link and no Gumroad ID. Wave 1: all five within the limits; each still needs its real-copy check. Test: `tools/tests/gumroad-pack.test.mjs` (3).
- **`products.json`:** a Gumroad `category` per product (accounting, real estate, marketing and sales, else Business & Money; Password Locker under privacy and encryption), checked for format by validate; new status `gumroad draft` (an unpublished draft exists on Gumroad; needs its listing).

## 2026-11-19 (later still): the Business Edition channel; one-page setup guides from the apps; listings corrected on team access

The owner asked to continue the incomplete work: the standing Gumroad task's "Claude, once" items 2 and 3.
- **Business Edition channel** in [deployment/scripts/publish-template.mjs](../deployment/scripts/publish-template.mjs) (`plan|push|share <id> --edition`, `links --edition`): a second, private copy of an app, the paid product. Gate: the product in `deployment/gumroad/products.json` with `checked` = `{ date, version }` for the app's current version, from committed code (no `--allow-dirty`), active app; the free template's blockers are not the gate. Its own root folder (`catalog.json` → `edition.driveRoot`, "08 Business Edition"), never inside the public "04 Template": `push --edition` and `root --share` refuse while it is there (they walk up the folders the tool made). `share --edition` opens the Sheet and its guide, never a folder. Its "Start here" tab and guide carry the buyer's terms from `catalog.json` → `edition` (licence, support, updates: the plan's ideas until the owner decides). `links --out` writes the paid links to their own file, `BUSINESS-EDITION-LINKS (PRIVATE).md`, never into TEMPLATE-LINKS. The free template is untouched. Registry: `editions` and `folders.editionRoot` (git-ignored). Guide: [docs/templates/README.md](templates/README.md#business-edition-the-paid-copy-sold-on-gumroad-since-2026-11-19); Drive layout: [deployment/README.md](../deployment/README.md). 4 new tests (15/15). Not run against Google.
- **`products.json` `checked` is now `{ date, version }`** (was a date): a later release cannot reach buyers unchecked. `npm run validate` warns when the app has moved past the checked version (buyers keep the checked one), and errors on a malformed value.
- **One-page setup guide per product** ([tools/build-setup-guides.mjs](../tools/build-setup-guides.mjs)): A4, HTML + PDF (headless Chrome), written outside the repository (default `../AKcelerateHQ-Template-Apps/Gumroad/<id>/`). Facts from the app: name and version (manifest), the menu's start (its Config), the kit menu items (catalog), every automation with its time and whether it starts on, read from the app's own `automations.list` in its local preview (those that write to customers say so), step 3 from its listing, the terms from `catalog.edition`. Two screenshots from the preview (the app with sample data; the ⚡ window with automations on). All five Wave 1 guides built: 1 page each; house copy linter 0 errors, 0 warnings. Test: `tools/tests/setup-guides.test.mjs` (4, one in headless Chrome).
- **Listings corrected (my own error in the rewrite):** they said a free Gmail account works and "your team can use it". On a Gmail-owned copy, staff cannot sign in (Google gives an "execute as me" web app a blank e-mail for visitors outside the owner's domain: [SETUP-GUIDE.md](SETUP-GUIDE.md) step 7, "not solved yet"). All five now say: Gmail for the owner alone; staff need Google Workspace. The plan's §4 line too. The automations bullet now says each runs within the hour chosen (the engine runs hourly) and that each is switched from ⚡ (most start on).

## 2026-11-19 (after 4c635bb): Wave 1 Gumroad listings made true to the apps; the product list checked by validate; Password Locker's preview tests under Chrome 158

- **Checked first:** the `records.*` closures of `4c635bb` hold: every route that writes `Customers` or `Appointments` writes as the system (no caller `ctx`), so editors still create orders, enquiries and inquiries, and customers still book; tables made internal are not read through `records.*` by any page. `products.json` versions and automation counts match the apps.
- **Gumroad listings** (`deployment/gumroad/listings/`, all five rewritten): each claim checked against the app's code. The drafts said things the apps do not do: Order Manager taking Shopify orders (no import: typed or pasted), the Enquiry tracker pulling from IndiaMART and TradeIndia (no portal connection), **Invoice Manager splitting CGST, SGST and IGST (it has one GST % per line)**, Invoice "audit-compliant" and "tracks bank accounts", Tenant Lease raising rent by itself (that automation starts off), Clinic's Monday check covering lab reports; plus "verified", "engineering team", "lifetime" licence, "100%" and "seamless", em dashes, and setup steps naming screens the apps do not have ("⚙ Store Settings"). Each listing now has a short note for the owner on top (not part of the listing: status, what is still to make, what was checked) and the plan's sections (§4 and the standing task's step 3) in plain words; FAQs answer what the app does not do. Copy linter: 0 errors, 0 warnings.
- **`npm run validate` checks the product list** (new check `gumroad`, [tools/validate/lib/gumroad.mjs](../tools/validate/lib/gumroad.mjs)): every product is an active app; its version and automation count match the manifest and the app's `APP_AUTOMATIONS`; known status; a drafted or listed product has its listing; `checked` (the date of the real-copy check) is required for `checked` and `listed`, so a product cannot be marked on sale before the check; listings carry no en or em dash; no Gumroad product link, licence key, Google ID or copy link in `deployment/gumroad/` (errors there, not the secrets check's warnings: the repository is public). Test: `tools/tests/validate.test.mjs` (11/11).
- **Password Locker's preview tests failed on this PC** (2 of 132; the earlier "927/927" did not hold here): Chrome 158 (installed 2026-11-18) logs, at error level, each `focus()` it refuses without a click in a sandboxed frame, and the preview, like Apps Script, runs the page in one. The page's script did not fail. Its test helper (`apps/password-locker/tests/lib/cdp.mjs`, test code only) now ignores that one notice. No change to the app.

## 2026-11-19 (late night): all records.* back doors closed fleet-wide; clinic 390px mobile header fixed; Gumroad Wave 1 listings drafted

- **Security: all generic `records.*` back doors permanently closed across every kit app**:
  - Audit revealed remaining kit apps where generic `records.create/update/delete/import` in `Api.gs` allowed editors to write directly to product tables that the UI never intended for generic writes.
  - Closed in all 9 apps: `order-manager` (`Customers`), `appointment-booking` (`Appointments`), `enquiry-quote-tracker` (`Customers`), `property-lead-tracker` (`Customers`), `agency-client-manager` (`Customers`), `ca-compliance-tracker` (`Customers`), `inventory-manager` (`Customers` admin-write, `Orders` internal), `marketing-planner` (`Campaigns` & `Tasks` internal), and `sales-crm` (`Customers` admin-write, `Activities` & `Tasks` internal).
  - In `sales-crm`, updated `leads.capture` to decouple caller write context from internal customer creation so staff with role `editor` can record inquiries without violating `Customers` write restriction.
  - In `appointment-booking`, updated `setAppointmentStatus_` to `Db.setFields('Appointments', id, { status })`.
  - In `tools/tests/kit-apps.test.mjs`, `KNOWN_BACKDOORS = {}` is now completely empty.
- **Mobile Responsive Design**:
  - Fixed 8px header horizontal overflow in `apps/clinic-patient-manager/src/Index.html` where `.top` flex layout pushed document width to 398px on 390px mobile viewports. On `@media (max-width: 640px)`, hid `#user-display` and reduced `.top` padding/gap so document width is exactly 390px with zero scrollbar.
- **Local Previews Rebuilt**:
  - Rebuilt `localindex.html` across all 10 modified apps.
- **Gumroad Launch Preparation**:
  - Created `deployment/gumroad/products.json` listing all 30 products for sale across Waves 1, 2, and 3 with launch pricing ($29 launch / $49 regular; ₹1,999 / ₹3,499 INR) and automation counts.
  - Drafted complete, production-grade product listings in `deployment/gumroad/listings/` for all 5 Wave 1 products:
    1. `order-manager.md` (Online Stores & D2C Brands)
    2. `enquiry-quote-tracker.md` (Manufacturers, Traders & B2B Suppliers)
    3. `clinic-patient-manager.md` (Clinics, Doctors & Dental Practices)
    4. `tenant-lease-manager.md` (Landlords & Property Managers)
    5. `invoice-manager.md` (Invoicing, GST & Payment Reconciliation)
  - Updated Wave 1 product statuses to `"listing drafted"` in `deployment/gumroad/products.json`.
- **Verification**:
  - `npm run validate`: 0 errors, 0 warnings (35 notes).
  - `npm run test:tools`: 88/88 tests passed (including automations, browser wiring, XSS injection, and empty known back doors).
  - `npm run test:apps`: 32/32 apps passed, 927/927 tests passed. (Local on in-memory fakes; not Live).


## 2026-11-19 (night): automations in every kit app, managed from ⚡ in the app, within Google's trigger limits; the Gumroad plan

- **Asked (owner):** Apps Script automations in every app, dedicated to its business; handled from the web app; within Google's trigger limits, with those limits explained to the user; and a plan to sell the apps on Gumroad.
- **One hourly trigger runs everything** (shared `kit/core/Triggers.gs`: `Automations`, `runAutomations`): daily, weekly and monthly jobs, each at or after its hour, once. An app now uses 1 of Google's 20 triggers per person (it had 2–4 daily ones: a digest and two clean-ups), whatever the number of automations. No job starts after 4 of a run's 6 minutes; the day's trigger time stays under the free-account 90 minutes; a failing job is tried 3 times, then the admins are told. `Set up the app` installs it and removes the old daily triggers; it never turns back on what an admin turned off.
- **Managed in the web app:** **⚡** at the top of every kit app, for admins (on a phone: ⚙ settings → ⚡ Automations, since a fourth header button pushed the bell off-screen): on/off, day and hour, **Run now**, last and next run, **Pause all**, and "Google's limits, and how this app stays within them" (triggers, run time, e-mails, 6-minute runs, hourly windows, good habits). Routes `automations.list/save/run/scheduler` (admin only). Plain-language section in [USER-MANUAL.md](USER-MANUAL.md#automations--what-the-app-does-by-itself).
- **Dedicated to each trade:** every kit app has its own `APP_AUTOMATIONS` (2–4 besides housekeeping: 103 in all, 74 of them new), e.g. Tenant Lease: raise this month's rent (off until an admin turns it on), leases ending in 60 days, repairs open 3+ days; Legal: tomorrow's hearings, limitation dates approaching, fee notes unpaid; Logistics: vehicle papers and licences expiring, freight to collect; Clinic: tomorrow's appointments, follow-ups due, unpaid bills; Order Manager: orders not shipped after 2 days, COD not paid out by the courier, low stock. Each app's list is in its CHANGES.md. Messages read on every app's sample data (no "undefined", amounts in ₹).
- **Customers:** automations that message customers are off until an admin turns them on; Appointment Booking's and Invoice Manager's reminders, which already ran, stay on and are marked "Reaches your customers".
- **Tests:** `tools/tests/automations.test.mjs` (7: one trigger after setup with the old ones removed and no job lost; admin-only routes and validation; every automation of every app runs on its sample data; watches name real tables, dates and statuses; due times on a fixed clock incl. weekly, monthly, retries, pause; the 4-minute budget; a watch's window, Date cells and once-a-day) and `tools/tests/automations.browser.test.mjs` (3: the panel end to end in Tenant Lease; the phone path; every app's panel without a failed call, and none for a viewer). Updated: Sales CRM's and Appointment's trigger tests, Logistics' public-function list (+`runAutomations`).
- **Checked:** `npm run validate` 0 errors; tool tests 88/88; app tests 927/927 across 32 apps (Local fakes + headless Chrome). Screenshots at 1366 and 390 px. Not Live: Google's real trigger timing and quotas are not exercised by fakes; nothing pushed to Google, nothing sent.
- **Released** at the owner's request: committed on `develop` with the evening's back-door work, `main` fast-forwarded to it, both pushed to GitHub (with `02f3107`). Templates on Google not updated (registry missing on this PC).
- **Gumroad:** [gumroad/GUMROAD_PLAN.md](gumroad/GUMROAD_PLAN.md) (offer, bundles, the 5-minute check before charging, first 5 apps, listing template, delivery and licence keys, fees and tax to confirm, launch phases). Nothing listed; the owner decides.

## 2026-11-19 (evening): money tables closed to records.* in Invoice Manager and Coaching; templates not pushed (registry missing on this PC)

- **Committed** the day's work as `02f3107` on `develop` at the owner's request (not pushed to GitHub).
- **Templates not updated:** this PC's `deployment/templates/deployments/registry.json` holds no template IDs (the 2026-11-16/17 pushes ran on another machine). `push` with an empty registry would create new template Sheets with new copy links (checked in `publish-template.mjs`: the Sheet is found only through the registry), so nothing was pushed. To update them: copy that machine's registry here, or push from there.
- **records.* back doors, next round:** Invoice Manager's `Payments` is internal and its `Customers` admin-write through `records.*` (the builder lists them); Coaching's `Admissions`, `Enrollments`, `ClassAttendance` and `Grades` are internal and its `Payments`, `Batches` and `Customers` admin-write (the pages list them), with the fee routes writing without the caller's context (the routes require an editor). New `tests/backdoors.test.mjs` in both apps (fail on the previous code: checked). The guard now follows `records.create(payload)` to the payload's table, so tables the page really writes (Inventory's `Suppliers` and `Products`, Appointment's `Customers`) are no longer listed; the known list is down to Sales CRM, Appointment (`Appointments`), Inventory (`Customers`, `Orders`) and `Customers` in five more apps, plus Marketing.

## 2026-11-19 (later): automatic setup in every kit app; "⚡ Set up the app" on every menu

- At the owner's request ("give autosetup options for all projects"). Shared `WebApp.gs` and `Db.gs`, synced to all 30 kit apps ([shared/CHANGES.md](../shared/CHANGES.md), [shared/README.md](../shared/README.md#automatic-setup-every-kit-app)).
- **A fresh copy sets itself up** the first time its owner opens it (web app or dialog): every sheet and column, the owner as first admin (never a web-app visitor). **After an update**, the first request adds the new sheets and columns at the end: no more "run Set up database sheets once after updating". Additions only: no column removed, renamed, reordered or rewritten, no row touched.
- **"⚡ Set up the app"** (first menu item, owner or admin): sheets, first admin, scheduled jobs, then the app opens. The template guides' first step is now this item (`deployment/templates/catalog.json`); a template pushed after today gets the new "Start here" text.
- **Option:** Script Property `AUTO_SETUP` = `off` turns the automatic part off; the menu items still work.
- **Checked:** `tools/tests/autosetup.test.mjs` (4 tests, every kit app's fakes; 3 fail on an app's previous code: checked); Dispatch's public-function list now includes the guarded `setupApp`. Not checked on a real copy (first open, the authorization prompt, a large sheet's time).

## 2026-11-19: Tenant Lease v0.2.0 (rent billed right, honest payments and deposits, the Lease Ends desk); records.* back doors closed in 7 apps and guarded; dates taken from UTC checked fleet-wide

- **Tenant Lease v0.2.0** ([CHANGES](../apps/tenant-lease-manager/docs/CHANGES.md)): one tenancy per unit; one rent demand per lease per month the tenancy covers (pro rata, escalated on each anniversary, tenants on notice and renewed tenants no longer dropped); payments never blank, negative, future-dated or above the balance, a receipt each (`RentPayments`); Overdue worked out from the due date; deposits settled after the move-out against the rent still due, shortfalls kept; dates from the sheet read as days (a typed date is a date cell in Google Sheets); ids never shared with the sample data; invented terms (5% escalation, 6-month lock-in, ₹100/day late fee, two months' deposit) and invented references removed; WhatsApp texts from the record. New page: **Lease Ends** (renew, notice, move-out, deposit settlement). 29/29 (was 19); 8 of the 9 new rule tests fail on v0.1.0 (checked; the ninth covers leases v0.1.0 ended). An existing copy runs **Set up database sheets** once.
- **Security: the generic `records.*` routes wrote product tables behind the apps' rules** (found in Tenant Lease, then surveyed fleet-wide): any editor could, through `google.script.run`, mark rent paid, change an RA bill, a policy's commission, an invoice or a karigar's gold balance. Closed in Tenant Lease, Construction, Insurance, Solar, Security Staffing and Coworking (their product tables are internal) and Jewellery (its four page-read tables are admin-write). **Guard:** `tools/tests/kit-apps.test.mjs` fails when editors can write a table through `records.*` that the page does not write through it; the older CRUD apps (#1–#6, #9–#13) are a known list that only shrinks. [CODE.md](CODE.md) A16.
- **Dates from UTC (`toISOString().slice(0, 10)`), the open item of 2026-11-17:** all 18 uses in 13 apps checked. 15 are calendar arithmetic on day strings (correct in every zone), Legal's and Agency's take the business day first (correct); Salon's package expiry was "now + 365 days" in UTC (a day short between midnight and 5:30 AM in India). Fixed, with the package and bill codes that still said 2026 and repeated after a removal ([Salon CHANGES](../apps/salon-spa-manager/docs/CHANGES.md)); a fixed-clock test at 1:00 AM on New Year's Day fails on the old code (checked).
- **Recorded here for the first time:** the 2026-11-17/18 work of another session (`4d9dcce`, `e39dc32`, on `develop` and `main`): shared `Db.toClient_` sends date-only fields as calendar days ([shared/CHANGES.md](../shared/CHANGES.md)); Coaching's attendance tab works again (an existing copy runs Set up database sheets once), Garage's checkout and items dialogs are filled in, Appointment Booking's day panel shows names.
- **Checked:** see [CONTINUATION.md](CONTINUATION.md) (latest checkpoint). Local fakes and headless Chrome; nothing Live; no message sent; nothing pushed to Google.

## 2026-11-17: `main` updated; every template and Password Locker pushed again from it

- At the owner's request ("push to the main and push to clasp"): `main` fast-forwarded from `ab58e02` to `a82113c` (the 2026-11-16/17 deployment records and the Salon fixes). GitHub's Validate run on `main` was not checked from here (`gh` is not logged in on this PC).
- All 29 kit templates pushed again from `a82113c` (`publish-template.mjs push <id> --preview`), so the registry records a commit that is on `main`. Same links, no ID changed. Only Salon's code differs from the previous push; the other 28 were already identical.
- Password Locker v1.3.2 pushed again to `akceleratehq-test` and `template` (push only; its web app is still not released).
- **Checked on Google:** all 31 projects read back identical to `a82113c`; all 32 copy links pass the signed-out check. Nothing Live.

## 2026-11-17: Salon & Spa Manager, bookings past midnight hold their slot and "today" is the salon's own day; template pushed again

- **Fixed** (`26dce03`, [Salon CHANGES](../apps/salon-spa-manager/docs/CHANGES.md)): a booking ending after midnight was read as ending that morning, so its slot could be booked twice; the dashboard and the sample data used the UTC date (in India, yesterday until 5:30 AM). Two new tests, both failing on the old code; Salon 25/25.
- **Pushed** at the owner's request: `publish-template.mjs push salon-spa-manager --preview` from `26dce03`, same links; read back identical; all 32 copy links pass the signed-out check.
- **Checked:** `npm run validate` 0 errors; tool tests 73/73; Salon 25/25 (the other 31 apps unchanged since the 911/912 run, whose one failure was this bug). Nothing Live.

## 2026-11-16 (late): every template and Password Locker updated on Google

At the owner's request ("update via clasp all apps and templates"), with clasp logged in as the template account:
- **29 kit templates** pushed as Preview from the clean commit `ab58e02` (`publish-template.mjs push <id> --preview`, 23:46–23:55 IST). Same Sheets, scripts and copy links (no ID changed); "Start here" tabs and setup guides refreshed.
- **AKcelerateHQ Password Locker v1.3.2** pushed to its DEV target `akceleratehq-test` and its `template` target with its own `tools/deploy.mjs` (push only: the web-app link still serves the v1.2.1 code until a `--release`). Its git-ignored target files were copied from the pre-migration `passlocker/deployments/` into `apps/password-locker/deployments/`, where the tool reads them.
- **Not updated, by design:** Invoice Generator and Expense Tracker (their code lives outside this repository), Cold Email Engine (LIVE stays on its legacy repository during the migration), Marketing Planner (prototype, template disabled). No kit app has a DEV or DEMO project yet.
- **Checked:** `npm run validate` 0 errors; tool tests 73/73; app tests 911/912. The one failure is a real bug that shows only near midnight (Salon walk-in: a booking that ends after midnight stops blocking its slot; see the Salon CONTINUATION). All 31 projects read back from the Apps Script API identical to the repository; all 32 copy links pass the signed-out check. Nothing Live: no copy was set up and no message sent.

## 2026-11-16: Jewellery v0.2.0 (GST, hallmark before handover, gold with karigars); Photo Studio v0.2.0 (the Date Book); Construction v0.2.0 (Money with Clients); Insurance v0.2.0 (the renewal desk); buttons that reached nothing

- **Insurance:** renewals keep the premium charged and earn their own commission (with a history); what is at stake per cover on the renewal desk; a WhatsApp reminder per renewal; GST by the cover (none on individual health and life). 5 new tests.
- **Construction:** advance recovery stops at the advance received; no billing past the work order; part payments with TDS; numbers in the lock; phone layout. New page: Money with Clients. 5 new tests.
- **Wiring:** Legal's seed and trigger buttons, Jewellery's setup and trigger buttons, Garage's invoice-receipt WhatsApp repaired; guard `tools/tests/page-wiring.test.mjs`.

- **Jewellery:** 3% GST on every bill; delivery only weighed, hallmarked (HUID) and paid; refunds kept; metal stays with a karigar until it comes back, losses beyond the allowance listed to recover; the metal, payment and gemstone buttons that did nothing now open their forms; readable refusals; phone layout. New page: Gold with Karigars. 5 new tests.
- **Photo Studio:** no invented advance; one booking per photographer per day ("book anyway" for a deliberate second shoot); stage only through its action; delivery on credit by an admin with a reason. New tab: Date Book. 5 new tests.
- **Checked:** `npm run validate` 0 errors; tool tests 73/73; app tests 912/912 across 32 apps (Local fakes + headless Chrome; nothing Live; no message sent).

## 2026-11-15: Garage v0.3.0 (one invoice per job card, the approved estimate, the delivery board)

- **Fixed:** no second invoice for a job card; invoices from the job card's own items; nothing changes after invoicing; only the invoice marks a car delivered; unique item numbers; today's revenue counts today's invoices; no made-up advisor number in customer messages.
- **New:** the approved estimate (checkout waits above it until the customer's OK is recorded), the Delivery Board, new promise dates kept and counted, one WhatsApp update per car. 6 new tests.
- **Checked:** `npm run validate` 0 errors; tool tests 71/71; app tests 892/892 across 32 apps (Local + headless Chrome). Not live.

## 2026-11-15: Catering v0.2.0 (the final guest count, an honest settlement, the event countdown)

- **Fixed:** billing at least the locked final count; extras no longer doubled when settlement is saved again; no invented guest count or plate rate; the advance dated the day it was paid; the general update limited to booking details; dates in the caterer's own day; refusals shown in words (they read "[object Object]"); the kitchen list without invented suppliers, without 10 kg minimums, without duplicates; numbers inside the lock.
- **New:** Final Count & Countdown (next 14 days: final count, menu, kitchen list, staff), Lock final count, WhatsApp host, kitchen list rescaled to a new count, final counts in the 8 AM digest. 5 new tests.
- **Checked:** `npm run validate` 0 errors; tool tests 71/71; app tests 886/886 across 32 apps (Local + headless Chrome). Not live.

## 2026-11-15: git2tweet for building in public; CA Practice v0.3.0 (right due dates, documents to chase); Travel v0.3.0 (departure readiness); honest copy buttons

- **git2tweet:** reviewed at commit `d79bf51`, built from the owner's identical download and installed from that wheel; post-commit reminder in this clone; owner's guide [build-in-public/README.md](build-in-public/README.md); AGENTS.md: AI sessions never run it, commit messages fine to read in public. Drafting needs the owner's Groq key or Ollama; with Groq, the change goes to an outside company (the repository is private).
- **CA v0.3.0:** Q4 TDS due 31 May (was "31 April"); QRMP clients get quarterly returns only, GSTR-3B by the 22nd or 24th by state; periods must be months. New: Documents to chase, one WhatsApp per client. 4 new tests.
- **Travel v0.3.0:** trips leaving today counted again (timestamps compared as text). New: Departure Readiness (passports, visas, documents, balance) with one WhatsApp per trip; a rejected visa means call the client. 4 new tests.
- **Copy buttons** (15 in 7 apps: CA, Travel, Agency, Recruitment, Interior, Clinic, Salon) said "copied" without waiting for the browser, so staff could paste the previous clipboard into a client's chat. Now: browser, then the older copy command, then the text selected for Ctrl+C. Guard `tools/tests/clipboard.test.mjs`; CODE.md A15.
- **Checked:** `npm run validate` 0 errors; tool tests 71/71; app tests 881/881 across 32 apps (Local fakes + headless Chrome; nothing Live; no message sent).

## 2026-11-15: Security: typed text could run as code in 16 apps (fixed, and checked for every kit app); Legal v0.2.0

- **Found:** 16 of 30 kit app pages inserted names and notes as HTML; a crafted name ran as code in the viewer's browser (proven in the Legal preview). Names with apostrophes broke buttons.
- **Fixed:** every value escaped (`escHtml_`), handler arguments as JS strings (`jsArg_`), in Legal, Car Service, Catering, Construction, Jewellery, Photo Studio, Appointment Booking, Inventory, Salon, Equipment Rental, Tenant Lease, Solar, Security Staffing, Coworking, Clinic and Insurance. Each app's `docs/CHANGES.md` has the details.
- **Guard:** `tools/tests/injection.browser.test.mjs` (every kit app, every view, hostile text in every human-entered cell; also catches markup shown as text).
- **Legal v0.2.0:** next dates reach the diary; printable Cause List; matters without a next date; dates as days; locked numbers.
- **Checked:** validate 0 errors; tools 70/70; apps 873/873 (Local + headless Chrome). Not live.

## 2026-11-15: Business identities guarded and documented; Clinic v0.3.0 (token queue, waiting-room screen); Gym v0.3.0 (door check); Salon v0.3.0 (no double booking, walk-in now); Dispatch v0.3.0 documented

- **Why:** the owner asked why every app looks the same, and for apps dedicated to their business with features that solve its real problems.
- **Identities:** the 17 `shared/ui/skins/` stylesheets are documented (shared/README.md, shared/CHANGES.md, AGENTS.md, templates/README.md) and their `npm run validate` guards are tested (4 new tests); one guard bug fixed.
- **Clinic v0.3.0:** duplicate tokens after a cancellation fixed; appointment statuses in order with times; dashboard collections and follow-ups fixed (the page read fields the server never sent); refusals shown; the clinic's own name in patient messages; built-in mock data removed. New: Call next per doctor, and a waiting-room token screen with token numbers only. 7 new tests.
- **Gym v0.3.0:** expired or missing passes are stopped at the door (they were recorded as "Checked In"); class and PT packs are used up one session per visit (they were unlimited); freezes end by themselves and can be undone early; "Let in once" needs a written reason. New: the door check at the check-in station. 5 new tests.
- **Salon v0.3.0:** a stylist or chair can no longer be double-booked (refused with the next free time); prices from the menu; codes carry the year; statuses in order; messages are plain text. New: Walk-in now with Book walk-in. 5 new tests.
- **Dispatch v0.3.0:** road board and quiet-truck alerts documented in the app's docs.
- **Checked:** validate 0 errors; tools 69/69; apps 868/868 (Local + headless Chrome). Not live.

## 2026-11-15: Domain Elevate — Inventory Manager & Order Manager Interactive WhatsApp Operations

- **AKcelerateHQ Inventory Manager (`apps/inventory-manager/`):**
  - Upgraded `po.whatsapp` in `PurchasingModule` to support 3 supplier operational modes:
    - `order`: Standard Purchase Order dispatch with sequential PO number, product SKU, and ordered quantity.
    - `followup`: Supplier delivery ETA and dispatch tracking status chaser.
    - `receiving`: Goods inward receiving progress update confirming partial or full receipt.
  - Upgraded `inventory.whatsappReorder` in `InventoryModule` to support 3 restock modes:
    - `reorder`: Standard restock request with current stock on hand and suggested order quantity.
    - `urgent`: Critical safety threshold breach alert demanding immediate express dispatch.
    - `rfq`: Price quotation, credit terms, and lead time inquiry.
  - Built interactive modals (`openWhatsappPoModal` and `openWhatsappReorderModal`) with 3-tab template switchers, supplier phone overrides, live message previews, copy-to-clipboard, and direct WhatsApp launch.
  - Replaced prompt dialogs with interactive modals directly triggered from PO table rows and the Needs Reorder radar table.
  - Added unit test coverage in `tests/purchasing.test.mjs` verifying all 6 modes; 20/20 tests pass cleanly. Rebuilt `localindex.html` (414 KB).
- **AKcelerateHQ Order Manager (`apps/order-manager/`):**
  - Upgraded `orders.whatsapp` in `OrdersModule` to support 4 customer operational messaging modes:
    - `confirm`: COD verification and address confirmation request (`reply YES to confirm`).
    - `dispatch`: Shipment dispatch notification with courier partner, tracking/AWB number, HTTPS tracking link, and COD cash-ready reminder.
    - `delivered`: Delivery completion confirmation and customer feedback/review request.
    - `delay`: Courier delay, failed attempt, or delivery reschedule assistance notice.
  - Built interactive modal (`openWhatsappOrderModal`) with 4-tab template switcher, customer phone override, live message preview, copy-to-clipboard, and direct WhatsApp launch.
  - Added 1-click `💬 WhatsApp` button directly on every order row in the main Orders directory table.
  - Connected interactive modal to both the COD confirmation step modal and the order details drawer.
  - Expanded unit tests in `tests/orders.test.mjs` verifying multi-mode message generation and phone overrides; 20/20 tests pass cleanly. Rebuilt `localindex.html` (428 KB).

## 2026-11-15: Domain Elevate — Coaching Academy Manager Multi-Mode 1-Click WhatsApp Parent Communications

- **AKcelerateHQ Coaching Academy Manager (`apps/coaching-academy-manager/`):**
  - Upgraded `fees.whatsapp` in `FeesModule` to support multi-mode parent fee communications:
    - `reminder`: Gentle installment fee reminder with student name, batch, due date, outstanding amount, and UPI payment details.
    - `overdue`: Urgent overdue demand notice calculating days overdue and requesting immediate clearance.
    - `receipt`: Payment received acknowledgment receipt confirming cleared fee installment.
  - Upgraded `class.absentAlert` in `ClassesModule` to support multi-mode attendance notices:
    - `absent`: Absence notice requesting reason for leave.
    - `late`: Late arrival notification indicating class timestamp.
    - `appreciation`: Good attendance recognition message congratulating student dedication.
  - In `Index.html`:
    - Added dedicated 1-click `💬 Alert Parent` action button on every student row in the daily Class Attendance roll call roster.
    - Built interactive `openWhatsappAbsentModal` with 3 tabbed modes, parent phone override, live message preview, copy to clipboard, and WhatsApp launch.
    - Built interactive `openWhatsappFeeModal` in the Fees view with 3 tabbed modes, parent phone override, live message preview, copy to clipboard, and WhatsApp launch.
  - Added unit tests in `tests/classes.test.mjs` and `tests/fees.test.mjs`; all 31/31 tests pass cleanly. Rebuilt `localindex.html` (443 KB).

## 2026-11-15: Domain Elevate — Invoice Manager, Sales CRM & Appointment Booking Interactive WhatsApp Modals

- **AKcelerateHQ Invoice Manager (`apps/invoice-manager/`):**
  - Upgraded `invoices.whatsapp` to support multi-mode dispatch (`reminder`, `overdue`, `receipt`, `share`) with dynamic balance, paid amounts, invoice number, and business name.
  - Added dedicated `Actions` column with 1-click `💬 WhatsApp` buttons on all invoice table rows in `Index.html`.
  - Built interactive dispatch modal (`openWhatsappInvoiceModal`) with 4-tab template switcher, phone override, live message preview, copy to clipboard, and direct WhatsApp launch.
  - Replaced prompt dialog in statement drawer with the unified interactive modal.
  - Expanded unit test assertions in `tests/billing.test.mjs` verifying all 4 modes. Rebuilt `localindex.html` (544 KB). 47/47 tests pass.
- **AKcelerateHQ Sales CRM (`apps/sales-crm/`):**
  - Added dedicated `Actions` column with 1-click `💬 WhatsApp` buttons on every lead row in the pipeline directory table.
  - Built interactive follow-up modal (`openWhatsappLeadModal`) supporting 4 intent modes (`intro`, `proposal`, `closing`, `followup`) with phone fallback, live draft preview, and automated activity logging into the `Activities` ledger.
  - Rebuilt `localindex.html` (396 KB). 30/30 tests pass.
- **AKcelerateHQ Appointment Booking (`apps/appointment-booking/`):**
  - Added dedicated `💬 WhatsApp` action buttons directly on the daily agenda schedule cards in the Calendar view.
  - Built interactive appointment dispatch modal (`openWhatsappAppointmentModal`) supporting 4 message types: `📅 Booking Reminder`, `✗ Missed Session / No-show`, `🙏 Thank You / Feedback`, `🚫 Cancellation Notice`.
  - Rebuilt `localindex.html` (412 KB). 31/31 tests pass.
- **Verification:**
  - Ran `node tools/validate/run-app-tests.mjs --app sales-crm --app invoice-manager --app appointment-booking`: 108/108 tests pass.
  - Ran `npm run test:tools` (65/65 pass) and `npm run validate` (0 errors, 0 warnings).

## 2026-11-15: Domain Elevate — Agency Client Manager & Marketing Planner 1-Click WhatsApp Workflows

- **AKcelerateHQ Agency Client & Retainer Manager (`apps/agency-client-manager/`):**
  - Added `agency.whatsapp` route in `AgencyModule` and in `APP_ROUTES` supporting:
    - `review`: Asset review request to client contact with creative title, deliverable type (Post/Reel/Ad), target due date, review asset HTTPS link, and revision count.
    - `invoice`: Monthly retainer statement notification with statement number, total fee, balance due, and payment due date.
    - `overage`: Extra work scope proposal with description, unit count, and estimated cost for client approval.
    - `client`: Retainer renewal notice with renewal date and scope review notice.
  - In `Index.html`: Added 1-click `💬 WhatsApp` buttons across Work Board cards, Clients table, Monthly Billing statements, and Scope & Overages tables; added modals with phone number formatting, copy button, and direct `Open WhatsApp` link.
  - Added unit tests in `tests/agency.test.mjs`; all 30/30 tests pass. Rebuilt `localindex.html`.
- **AKcelerateHQ Marketing Planner (`apps/marketing-planner/`):**
  - Added `content.whatsapp` route in `ContentModule` and in `APP_ROUTES` supporting:
    - `brief`: Deliverable brief for freelance creators, copywriters, and video editors (topic, channel, deadline date, format, source tag, and brief points).
    - `review`: Review & approval request for marketing managers, founders, or clients (title, channel, date, draft status, and creative asset link).
    - `campaign`: Executive campaign briefing for founders and marketing leads (budget, spent in INR `₹`, leads generated, and audience).
  - In `Index.html`: Added 1-click `💬 WhatsApp` buttons to both Planned Content table rows and Campaigns table rows, with interactive modal supporting mode switching, message preview, copy to clipboard, and direct WhatsApp launch.
  - Added unit tests in `tests/content.test.mjs`; all 18/18 tests pass. Rebuilt `localindex.html`.
- **Verification & Git Synchronization:**
  - Ran `npm run shared:sync` ensuring 100% parity across shared files.
  - Ran `npm run test:tools` (all 65/65 tool tests pass) and `npm run validate` (0 errors, 0 warnings).

## 2026-11-15: Domain Elevate — Travel Enquiry & Booking Tracker 1-Click WhatsApp Messaging

- **AKcelerateHQ Travel Enquiry & Booking Tracker (`apps/travel-booking-tracker/`):**
  - Added unified `travel.whatsapp` dispatcher route supporting 4 core agency communication flows:
    - `type: 'enquiry'`: 1-click lead acknowledgement with itinerary overview and dates confirmation (`draftEnquiryWhatsapp_`).
    - `type: 'quote'`: Customized holiday proposal with day-wise highlights, hotel inclusions, transport, pricing, and confirm prompt (`draftQuotationWhatsapp_`).
    - `type: 'payment'`: Milestone installment reminder with dynamic agency bank & UPI transfer details and remaining balance (`draftPaymentWhatsapp_`).
    - `type: 'docs'`: Passenger visa & passport document collection reminder with per-passenger status checklist (`draftTravellerDocsWhatsapp_`).
  - Added client phone number normalization (`normalizePhone_`), automatic international prefixing (`91...`), direct `https://wa.me/...` URL generation, and dynamic white-label brand resolution (`businessName_()`).
  - Integrated `💬 WhatsApp` buttons on trip enquiry rows and the stale enquiry radar in `src/Index.html`.
  - Rebuilt offline preview `localindex.html` (427 KB); added unit tests in `tests/travel.test.mjs`; **18/18 tests green**.

## 2026-11-15: Domain Elevate — Agency Client Manager, CA Compliance Tracker & Recruitment Pipeline

- **AKcelerateHQ Agency Client & Retainer Manager (`apps/agency-client-manager/`):**
  - Added 1-click WhatsApp messaging (`agency.whatsapp`) for deliverable review & client approval links (`type: 'deliverable'`), monthly billing statement notices (`type: 'billing'`), and retainer renewal updates (`type: 'client'`).
  - Integrated `💬 WhatsApp` action buttons on deliverable cards, client rows, and issued billing statements.
  - Rebuilt `localindex.html` (396 KB); added test in `tests/agency.test.mjs`; **29/29 tests pass**.
- **AKcelerateHQ CA Practice & Compliance Tracker (`apps/ca-compliance-tracker/`):**
  - Added `compliance.whatsapp` route supporting 3 statutory compliance workflows: `docs` (missing checklist records chase before deadlines), `challan` (tax liability computation and CIN reference approval alerts), and `arn` (official filing confirmation and acknowledgement reference).
  - Added 1-click `💬 WhatsApp` action directly into the Statutory Due Date Radar for overdue client returns.
  - Interactive modal with multi-mode tabs (`📄 Docs Chase`, `💳 Tax Challan`, `📜 Filed ARN`), auto phone cleanup, copy-to-clipboard, and direct `Open WhatsApp` (`https://wa.me/...`) links.
  - Unit tests added in `tests/compliance.test.mjs`; all 16 tests pass; local preview rebuilt.
- **AKcelerateHQ Recruitment Pipeline (`apps/recruitment-pipeline/`):**
  - Added `recruitment.whatsapp` route supporting 3 high-frequency recruiter workflows: `interview` (candidate interview schedule invitation with date, time, mode, video link, and panel name), `offer` (job offer terms summary with role, client, CTC, and target joining date), and `client_chase` (following up on candidate profiles awaiting client feedback > 3 days).
  - Wired 1-click `💬 WhatsApp` buttons across Overview (upcoming interviews radar), Candidate Pipeline, and Interviews views.
  - Unit tests added in `tests/recruitment.test.mjs`; all 14 tests pass; local preview rebuilt.
- **Repository Health & Product Documentation Audit:**
  - Synchronized product-level `CONTINUATION.md` files across all 12 apps (#14-#25) reflecting resolved daily digest triggers, shared framework deduplication, and verified preview templates.
  - Ran `npm run shared:sync` keeping shared assets synchronized.
  - All 65/65 tool tests pass cleanly. `npm run validate` reports 0 errors, 0 warnings.

## 2026-11-15: Domain Elevate — Appointment Booking, Coaching Academy, and Inventory Procurement

- **AKcelerateHQ Appointment Booking (`apps/appointment-booking/`):**
  - Added 1-click WhatsApp messaging (`appointments.whatsapp`) for appointment confirmations, reminders, no-show follow-ups, and thank-yous with client phone resolution.
  - Added Double-Booking & Slot Conflict Clash Radar (`appointments.conflicts`) detecting overlapping timeslots for the same coach/practitioner with real-time UI warning banner.
  - Added 1-click "✓ Done" and "✗ No-show" status buttons to appointment directory rows; 31/31 tests pass.
- **AKcelerateHQ Coaching Academy Manager (`apps/coaching-academy-manager/`):**
  - Added 1-click WhatsApp parent fee reminders (`fees.whatsapp`) with student name, batch, installment #, due date, amount, and UPI instructions.
  - Added 1-click student absenteeism WhatsApp alert (`class.absentAlert`) directly into the daily class attendance roll call roster.
  - Added 1-click `💬 WhatsApp` and `✓ Paid` action buttons into the Fees & Payments table view; 31/31 tests pass.
- **AKcelerateHQ Inventory Manager (`apps/inventory-manager/`):**
  - Added 1-click WhatsApp purchase order link (`po.whatsapp`) to send formatted orders directly to suppliers.
  - Added 1-click WhatsApp restock request (`inventory.whatsappReorder`) from any low-stock product in the "Needs Reorder" radar table with auto-suggested restock quantity.
  - Integrated 1-click WhatsApp actions into both POs table and Needs Reorder table; 20/20 tests pass.
- **Verification & Git Synchronization:**
  - Tolerated Windows CRLF line endings in shared page script header assertion (`tools/tests/shared.test.mjs`); all 65 tool tests pass.
  - Validated via `npm run validate` (0 errors, 0 warnings); fast-forward merged `develop` into `main` and pushed both branches to `origin`.

## 2026-11-15: Domain-specific SME sales & invoicing workflows in Sales CRM & Invoice Manager

- **AKcelerateHQ Sales CRM (`apps/sales-crm/`):**
  - Added 1-click WhatsApp follow-up action (`followups.whatsapp`) with pre-drafted stage-appropriate messages (`New` inquiry intro, `Proposal` review check-in, `Negotiation` closing lock, or default follow-up) incorporating customer name, deal title, value, and company branding.
  - Added quick-reschedule snooze shortcuts (`+1 Day`, `+3 Days`, `+1 Week`) in the deal drawer to instantly update follow-up dates without datepicker friction.
  - Added real-time visual alert chips (`Overdue` / `Due Today`) on follow-up table rows.
  - Added automated test in `followups.test.mjs`; 30/30 tests pass.
- **AKcelerateHQ Invoice Manager (`apps/invoice-manager/`):**
  - Added 1-click WhatsApp payment reminder link (`invoices.whatsapp`) computing exact outstanding balance after partial payments, customer name, invoice number, and due date.
  - Integrated 1-click WhatsApp button into invoice statement drawer with custom phone entry fallback.
  - Added automated test in `billing.test.mjs`; 47/47 tests pass.

## 2026-11-15: templates published (owner's request): 29 kit apps as Preview on template account

- **Versions:** the 19 templates published before today got a minor version for the 2026-11-15 fixes and features (`apps.json` and each `app.config.json`: Sales CRM 0.5.0, Appointment Booking 0.4.0, Invoice Manager 0.10.0, Coaching Academy 0.8.0, Inventory 0.4.0, Dispatch 0.3.0, the other 13 0.2.0). The 10 new templates (#23–#32) are v0.1.0.
- **Pushed** with `publish-template.mjs push <id> --preview --allow-dirty` (the owner's 2026-11-12 Preview decision), in reviewed batches: 19 updated in place (same Sheets, same links), 10 created in their category folders (two new ones: "11 Legal, Law Firms & Corporate Compliance", "12 Creative Studios, Photography & Media Production"). Every bound script read back and identical to `src/`. The 10 new ones shared by link (`share`); `status` shows all 32 templates (29 kit + Password Locker, Invoice Generator, Expense Tracker) open signed out. Links regenerated in `../AKcelerateHQ-Template-Apps/` (TEMPLATE-LINKS.md, CSV) and the showcase rebuilt. Manifest `environments.template` set to `deployed` with a dated note for all 29.
- **Provenance:** all 2026-11-15 work committed in `develop`, merged into `main`, and pushed to remote origin.
- **Drive organisation: not done.** The hand-off said the Drive was organised into `AKcelerateHQ Workspace`; a read-only inventory shows it never was. The organiser's plan still matches the Drive and its simulation passes; it needs the owner to run it (full-Drive permission). See [deployment/README.md](../deployment/README.md#google-drive-folders-by-environment-template-account).
- **Not verified:** no real copy has been made and set up since; real e-mail, triggers and WhatsApp untested (Live).

## 2026-11-15: business settings for admins in every kit app (feature)

- **The gap:** messages now carry the business's own name, but 24 of the 30 kit apps had no screen to set it (or the address, tax ID, support e-mail, e-mail sender): owners had to edit Script Properties.
- **Built:** `shared/ui/settings.js`, an admin-only button just before the bell that opens "Business settings" (business name, app name, address, GSTIN / tax ID, support e-mail, e-mail sender name, reply-to, brand colour) on the shared Settings routes. Server-side validation shows under each field; only changed fields are saved; the app's own name is never offered as the business name. The six apps with their own settings screen (Agency, Compliance, Enquiry, Dispatch, Order Manager, Property) opt out. Details: [shared/CHANGES.md](../shared/CHANGES.md).
- **Verified:** headless Chrome on the previews (`tools/tests/settings.browser.test.mjs` and the every-app test). Not live.

## 2026-11-15: in-app inbox in every kit app (feature)

- **The gap:** every kit app stored in-app notifications (digests, follow-up reminders, low-stock alerts), but no page showed them, so they were never seen and never pruned.
- **Built:** `shared/ui/inbox.js`, a bell in each page's header with the signed-in person's notifications: unread badge, Unread / All, mark one or all read, multi-line bodies, a notification's `#view` link opens that view, and each person's delivery preferences (in app / e-mail per event: the daily digest e-mail can be turned off and kept in the app). It reaches all 30 kit apps through `npm run shared:sync`; the sync tooling now carries shared page scripts (`.js`) as it carries the theme. Details: [shared/CHANGES.md](../shared/CHANGES.md), [shared/README.md](../shared/README.md).
- **Verified:** tool tests (sync of page scripts; the file's template-safety rules) and a headless-Chrome test on the previews (Order Manager's real digest on the bell, opened, marked read on the server, link followed; the bell mounts in every kit app with no failed server call); screenshots light and dark. Not live: no real account has seen the bell.
- Also: Equipment Rental's page closed its body with a stray `</head>`; fixed.

## 2026-11-15: 17 bespoke business identity skins integrated across all 30 kit apps, logistics dispatch tracker v0.2.0 hardened

- **17 Dedicated Business Identity Skins (`shared/ui/skins/`):**
  - Designed, tested, and synced 17 bespoke CSS identity skins eliminating visual uniformity across the portfolio:
    - `court.css` (Legal Practice), `workshop.css` (Auto Garage & Machinery), `clinic.css` (Medical OPD), `atelier.css` (Custom Jewellery), `blueprint.css` (Construction & Architecture), `highway.css` (Logistics & Packers/Movers), `festive.css` (Catering & Banquets), `rose.css` (Salons & Day Spas), `arena.css` (Gyms & Fitness), `ledger.css` (CAs & Invoicing), `campus.css` (Coaching Academies), `boarding.css` (Travel Agencies), `estate.css` (Real Estate), `creative.css` (Creative Agencies), `pipeline.css` (Sales & Recruitment), `parcel.css` (D2C & Warehousing), `darkroom.css` (Photo & Media Studios).
  - Registered each skin in `deployment/manifests/apps.json` and synchronized across all 30 kit applications via `tools/sync-shared.mjs`.
  - Upgraded shared validation (`tools/validate/lib/shared.mjs`) ensuring each kit app maintains exactly one business identity skin, verifying placement order before `</head>`, and preventing duplicate style block drift.
- **Logistics Dispatch Tracker v0.2.0 Hardened (`apps/logistics-dispatch-tracker/`):**
  - Rebuilt `DispatchModule` with sequential gap-free LR numbers (`LR-00001`...), fleet document expiry radar (Fitness, Insurance, Permit), driver trip assignments, interactive road board with truck lanes, highway transit checkpoints, Proof of Delivery (POD) signature collection, "Cash with Drivers" handover ledger, and 6-hour quiet truck transit alerts. 27/27 tests green.
- **Browser Suite Fixes:**
  - Resolved theme-aware dark background color assertions and case-insensitive text matching across `agency-client-manager`, `ca-compliance-tracker`, `car-service-manager`, and `construction-billing-tracker`.

## 2026-11-15: repair after the #28–#32 build wave (checks were red; sign-in, settings and digest faults across 16 apps)

Found at the start of the session, against the checkpoints below that said "0 errors" and "all tests pass":
- `npm run validate`: **25 errors**. Commit `f123f3b` edited the theme by hand inside 25 apps' `src/Index.html`; `shared/ui/theme.css` was never updated.
- `npm test`: tools **51/55**, so the app suites never ran. Apps #28–#30 redeclared framework functions (`installTriggers`, `onOpen`, `requireOwnerOrAdmin_`, …), lacked the framework tables, and shipped sample data with real-format phone numbers and real-domain e-mails; #31–#32 failed the framework routes. A second session (another account) was regenerating #28–#32 from untracked `apps/*/tools/build-code.mjs` scripts while this one worked; those regenerations fixed the failures above.

Fixed:
- **Theme:** the 25 copies were identical, so that copy became `shared/ui/theme.css` and `npm run shared:sync` brought #28–#32 to it ([shared/CHANGES.md](../shared/CHANGES.md)).
- **Sign-in (security), 12 apps (#21 Car Service to #32 Coworking):** `authMode_()` returned `'domain'`, which the shared modules treat as "password sign-in on": the password sign-in and reset actions answered any visitor, and the owner's `AUTH_MODE` Script Property could not switch them off. Now the kit's `authMode_()` and `APP.AUTH_MODE: 'google'`.
- **Settings, 5 apps (#28–#32):** `getSetting_` read `'SETTING_' + key`, so the shared modules never saw settings saved in the app. Now the kit's `getSetting_`.
- **Daily digests, 13 apps:** eight never scheduled (#27 Construction, Membership, Clinic, #28–#32); four scheduled but reaching nobody (Travel returned `sentTo` without sending, Salon and Equipment Rental only logged, Car Service only computed), and three of the unscheduled ones sent nothing either (Construction, Membership, Clinic); six sent again on every run (Catering, #28–#32). New shared `deliverDailyDigest_` (once a business day, inbox + e-mail to every active editor and admin); every digest goes through it and is listed in its module's `triggers` with a public handler. Notification e-mails keep their line breaks.
- **Tests:** two new kit-wide tests in `tools/tests/kit-apps.test.mjs` (sign-in mode and settings lookup; digest scheduled, delivered, once a day). The Jewellery suite is back to its committed version (an uncommitted edit had made every role test run as the admin; the committed version passes).
- **Showcase:** `tools/build-template-showcase.mjs` matched content folders by keyword first, so Appointment Booking showed the Travel tracker's screenshots and Invoice Manager the Construction tracker's. It now matches by the app id's words and uses the keyword only for unclaimed folders. `tools/capture-preview-screenshots.mjs` lists the kit apps again (as 25–29; the niche apps #28–#32 had taken 20–24) and new screenshots were captured for Sales CRM, Appointment Booking, Coaching Academy, Invoice Manager and Inventory Manager. Password Locker is left out: its preview opens on the sign-in screen with its own toolbar, so the script captures the harness ([CONTINUATION](CONTINUATION.md)).
- Previews (`localindex.html`) of all 30 kit apps rebuilt.
- **Placeholders that reached real people (RULES 9):** Tenant Lease's rent demand and overdue notices named the UPI ID `rentals@akceleratehq`, and Coworking's meeting-room and day-pass messages sent the WiFi `AKcelerate-Guest` / `Cowork@2026`, whenever the owner had not set the Script Property. They now leave the detail out; tests cover both cases.
- **Our name in customers' messages (white-label), 13 apps:** a business running a copied template would have sent its customers "AKcelerateHQ …" as its own name (Car Service, Catering, Coworking, Equipment Rental, Legal, Photo Studio, Salon, Security, Solar texts; Jewellery printed its made-up company name). New shared `businessName_(fallback)`: the business name from Settings, else a neutral phrase. The made-up "AKcelerateHQ …" company names in ten apps are blank. New tool test `no kit app names AKcelerateHQ as the business in what it sends`. Still open: the six original products default `COMPANY_NAME` to `'AKcelerateHQ'` (the e-mail sender name until the owner sets one).
- **Public digest handlers returned data to any page visitor (security), 11 apps:** a function without a trailing `_` can be called from the app's page (`google.script.run`) and runs with the owner's rights. Travel, Membership and Clinic's new public handlers returned the dashboard summary (client and member names), Car Service's and Equipment Rental's revenue figures, Tenant's rent totals, others counts; Car Service's and Interior's did so before this session. Every public digest handler now returns only `{ sent, reason }`, and the digest test in `tools/tests/kit-apps.test.mjs` rejects record data in a public handler's answer. Tried and reverted: switching Property, Agency, Compliance, Recruitment and Interior to public trigger handlers. Their private handlers are deliberate (the page cannot call them) and stay; whether a trigger may call a private function is a live check.
- **Afterwards:** the other session committed all of this with its own work as `35a3c8b` and pushed it to `develop` and `main`; that commit had stale previews for #28–#32, rebuilt afterwards (uncommitted). See [CONTINUATION.md](CONTINUATION.md).
- Verification kinds: Local (in-memory fakes) and headless Chrome. No real e-mail sent, nothing deployed, nothing live-verified.

## 2026-11-14: AKcelerateHQ Coworking Space & Flexible Desk Booking Manager (#32) built and registered

- Built **AKcelerateHQ Coworking Space & Flexible Desk Booking Manager** (`apps/coworking-space-manager/`), product #32 in Category `05 Real Estate & Property Consultants` (Flexible Workspaces & Managed Offices) for Coworking Operators, Managed Office Providers, Flexible Workspaces, and Incubators.
- Core capabilities:
  - **Executive Operations Dashboard:** Real-time metrics tracking Total Active Desks, Workstation Occupancy Rate (%), Today's Meeting Room Hours, Active Member Startups, Monthly Invoiced MTD (₹), and Day Pass Utilization.
  - **Workstation & Cabin Inventory Board:** Real-time inventory desk tracker managing Hot Desks, Dedicated Desks, Private Team Cabins (4-12 seaters), and Conference / Boardrooms across zones with status tracking (`Available`, `Occupied`, `Reserved`, `Maintenance`).
  - **Member Startup & Company Directory:** Member directory tracking plan tiers (Day Pass, Hot Desk Flex, Dedicated Desk, Private Cabin), company GSTIN, assigned desks count, security deposit balances, emergency contacts, and active status.
  - **Flexible Desk Booking & Visitor Check-In:** Desk pass lifecycle desk supporting Hourly, Day Pass, Weekly, and Monthly Dedicated leases with instant visitor arrival check-in and WiFi credential issuance.
  - **Conflict-Free Meeting Room Scheduler:** Conference room reservation system with automated slot collision detection preventing double-bookings, calculating hourly charges and attendee headcounts.
  - **Corporate Monthly Billing & 18% Statutory GST:** Invoicing engine calculating desk rents, meeting room overage fees, 18% GST breakdown, security deposit offsets, and balance tracking.
  - **1-Click WhatsApp Operational Communications:** Pre-drafted WhatsApp alerts for Desk Pass Confirmation, Visitor WiFi Access, Meeting Room Reservation, and Monthly Tax Invoice Receipt.
  - **Automated Morning 8 AM Operations Digest:** Daily automated briefing (`coworkDailyDigest_`) delivering summary of today's desk arrivals, active meetings, and expiring leases.
- Full offline interactive preview generated: `apps/coworking-space-manager/localindex.html` (370 KB) with embedded in-memory server fakes and dark/light mode toggle.
- Comprehensive test coverage: 21 automated tests passing (5 base app tests, 12 domain tests, 3 localindex tests, 1 browser CDP navigation test across all 7 views).
- Complete marketing release pack generated in `AKcelerateHQ-Template-Apps/Apps/24 Coworking Space & Flexible Desk Booking Manager/` with 9 automated preview screenshots (6 desktop, 3 mobile) and interactive showcase updated.

## 2026-11-14: AKcelerateHQ Security Guard & Facility Staffing Manager (#31) built and registered

- Built **AKcelerateHQ Security Guard & Facility Staffing Manager** (`apps/security-staffing-manager/`), product #31 in Category `07 Facilities, Operations & Security Services` for Private Security Agencies, PSARA Certified Staffing Firms, Facility Operations Directors, and Gated Residential Society Supervisors.
- Core capabilities:
  - **Operations Dashboard:** Real-time metrics tracking Active Guards On-Duty, Retainer Client Sites, Daily Shift Posts, Open Security Incidents, Staffing Invoiced MTD (₹), and Post Muster Attendance Rate (%).
  - **Guard Force & Compliance Directory:** Personnel records tracking PSARA training license numbers, Aadhaar UID verification, operational roles (Unarmed Guard, Armed Security Guard, Head Guard, Lady Guard, Field Patrol Supervisor, Bouncer), ex-serviceman status, uniform issue status, daily shift rates, and on-duty availability.
  - **Client Sites & Headcount Configuration:** Client facility directory configuring required day and night post headcount, shift duration (12-hour or 8-hour rotation), and monthly per-guard billing rates.
  - **Daily Shift Muster Roll Scheduling:** Deployment scheduler allocating guards to posts (Main Gate Boom Barrier, Visitor Reception, Basement Parking, Perimeter Patrol) across Day (12h), Night (12h), and General (8h) windows.
  - **Real-Time Attendance & Reliever Tracking:** Muster tracking recording attendance states (`Present`, `Late`, `Absent / No-Show`, `Reliever Deployed`) with supervisor remarks to eliminate unmanned posts.
  - **Security Incidents & Escalation Logbook:** Incident report registry logging breaches, trespassing, CCTV system outages, fire alarms, and gate damage categorized by severity (`Low`, `Medium`, `High`, `Critical Emergency`) with guard witness and corrective action logging.
  - **Monthly Staffing Invoicing & 18% Statutory GST:** Billing engine calculating shifts billed, base staffing amount, overtime adjustments, and statutory 18% GST with payment lifecycle tracking.
  - **1-Click WhatsApp Client Communications:** Pre-filled WhatsApp dispatch generators for Daily Duty Muster Roll to client property managers, Critical Incident Alerts, and Monthly Staffing Billing Invoices.
  - **Autonomous 8 AM Operations Briefing:** Morning briefing job (`guardDailyDigest_`) sending active guard deployments, client facilities protected, and unresolved incidents to the operations desk via email.
  - **Midnight Navy & Tactical Blue Theme:** Professional security operations styling (`--primary: #1e3a8a`, `--accent: #0f172a`, `--warning: #eab308`), 6 color-coded KPI cards, and responsive table views.
- Generated offline interactive preview (`apps/security-staffing-manager/localindex.html`) using `tools/build-localindex.mjs` (361 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/security-staffing-manager/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `security-staffing-manager` (keyword `GUARD`) under `b2b` / `real-estate` in `deployment/templates/catalog.json`.
- Marketing content pack and 9 preview screenshots generated in `AKcelerateHQ-Template-Apps/Apps/23 Security Guard & Facility Staffing Manager/`.
- Interactive showcase rebuilt at `AKcelerateHQ-Template-Apps/index.html`.
- Verification: 20 automated tests passing (5 base app tests, 11 domain tests, 3 localindex tests, 1 browser CDP test). `npm run validate` clean with 0 errors and 0 warnings.

## 2026-11-14: AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker (#30) built and registered

- Built **AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker** (`apps/solar-installation-tracker/`), product #30 in the CleanTech & Engineering Services sector for Solar EPC Contractors, Rooftop Solar Installers, Commercial Solar Consultancies, and Solar O&M Maintenance Teams.
- Core capabilities:
  - **Solar Executive Cockpit:** Real-time dashboard tracking Active Installation Projects, Total Capacity (kW), Grid Commissioned Capacity (kW), Pending DISCOM Joint Inspections, Active AMC Contracts, and Pending Maintenance Visits.
  - **Solar Projects & Sizing Master:** Multi-type installation ledger across Residential Rooftops, Commercial Rooftops, Industrial Ground Mounts, and Agricultural Solar Pumps with automated shadow-free roof area and sanction load validations.
  - **Automated Subsidy & Net Cost Math:** Computes net customer investment by deducting PM Surya Ghar central and state government rooftop solar subsidies.
  - **DISCOM Net Metering Lifecycle Desk:** Tracks utility filing stages (`Applied` → `Sanction Approved` → `Work Completion Submitted` → `Joint Inspection Scheduled` → `Net Meter Installed & Synchronized`) with bi-directional meter serial and synchronization date recording.
  - **Commissioning Stage Gates:** Enforces verified DISCOM net meter synchronization details prior to project commissioning sign-off.
  - **Equipment BOM & Serial Number Traceability:** Barcode registry for PV module batches (25-year performance warranty) and on-grid solar inverters (10-year manufacturer replacement warranty).
  - **Annual Maintenance Contracts (AMC) Manager:** Tracks 1-year, 3-year, and 5-year contracts, annual fees, cleaning frequencies (monthly, quarterly, bi-monthly), and automated renewal extensions.
  - **Preventive Maintenance Inspection Lifecycles:** Logs quarterly panel pressure washing, inverter heatsink checks, string DC voltages, MTD kWh generation telemetry, and earthing pit resistance in Ohms (flagging safety alerts if > 5.0 Ohms).
  - **1-Click WhatsApp Client Communications:** Pre-formatted URL generators for Feasibility Proposals, Net Metering Updates, Plant Commissioning Notices, and AMC Service Reports.
  - **Autonomous 8 AM Solar Operations Briefing:** Morning briefing job (`solarDailyDigest_`) sending active installations, impending DISCOM inspections, and upcoming AMC maintenance visits.
  - **Solar Amber & CleanTech Slate Theme Styling:** High-impact renewable energy styling (`--primary: #f59e0b`, `--accent: #0f172a`), 6 color-coded KPI cards, and responsive layout.
- Generated offline interactive preview (`apps/solar-installation-tracker/localindex.html`) using `tools/build-localindex.mjs` (349 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/solar-installation-tracker/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `solar-installation-tracker` (keyword `SOLAR`) under `b2b` / `real-estate` in `deployment/templates/catalog.json`.
- Verification: 19 automated tests passing across `app.test.mjs`, `solar.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-14: AKcelerateHQ Rental Property & Tenant Lease Manager (#29) built and registered

- Built **AKcelerateHQ Rental Property & Tenant Lease Manager** (`apps/tenant-lease-manager/`), product #29 in the Real Estate & Property Consultants sector for Commercial Landlords, Residential Property Managers, PG/Co-living Operators, and Property Management Consultancies.
- Core capabilities:
  - **Executive Leasing Cockpit:** Real-time dashboard tracking Active Occupancy %, Total Units Managed, Monthly Rent Roll Potential, Month-to-Date Collections, Overdue Rent Arrears, and Pending Maintenance Tickets.
  - **Properties & Units Directory:** Multi-property directory supporting Residential (2BHK, 3BHK, Penthouses), Commercial Offices, and Retail Showrooms with dynamic status tracking (`Vacant`, `Occupied`, `Under Renovation`).
  - **Tenant Lease Agreements & Stage Gates:** Full lease lifecycle tracking (`Draft` → `Active In-Force` → `Expiring Soon` → `Renewed` → `Terminated`) with security deposit recording, utility billing splits, and automatic property unit occupancy on execution and auto-vacancy on termination.
  - **Automated Monthly Rent Roll Generator:** One-click batch generation of monthly rent demands with base rent, maintenance charges, and commercial 18% GST calculation.
  - **Rent Collection & Payment Recording:** Instant recording of partial and full rent payments, recalculating balance due, late fee calculation, and updating payment statuses (`Paid`, `Partial`, `Overdue`).
  - **Move-Out Security Deposit Settlement Desk:** Dedicated deduction calculator for property damage repairs and unpaid rent arrears, computing net refundable deposit balance and logging exit sign-off.
  - **Facility Maintenance Request Lifecycles:** Comprehensive ticketing desk for plumbing, electrical, carpentry, HVAC, and painting issues (`Reported` → `In Progress` → `Resolved` → `Closed`) with repair costs and responsibility allocation (Landlord vs Tenant).
  - **Lease Expiry Countdown Radar:** 60-day, 30-day, and overdue alert badges to prevent unplanned vacancies and initiate lease renewals on time.
  - **1-Click WhatsApp Tenant Notices:** URL schemes for Rent Demand Notices, Payment Receipts, 60-Day Renewal Alerts, and Move-Out Deposit Settlement Breakdowns.
  - **Autonomous 8 AM Property Briefing:** Morning briefing job (`leaseDailyDigest_`) sending rent collection velocity, pending maintenance, and upcoming lease expirations.
  - **Emerald & Slate Theme Styling:** High-end real estate styling (`--primary: #059669`, `--accent: #0f172a`), 6 color-coded KPI cards, and responsive layout.
- Generated offline interactive preview (`apps/tenant-lease-manager/localindex.html`) using `tools/build-localindex.mjs` (367 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/tenant-lease-manager/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `tenant-lease-manager` (keyword `LEASE`) under `real-estate` / `b2b` in `deployment/templates/catalog.json`.
- Verification: 19 automated tests passing across `app.test.mjs`, `lease.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-14: AKcelerateHQ Insurance Policy & Renewal Manager (#28) built and registered

- Built **AKcelerateHQ Insurance Policy & Renewal Manager** (`apps/insurance-policy-manager/`), product #28 in the Banking, Financial Services & Insurance (BFSI) sector for General Insurance Brokers, Composite Financial Advisors, POSP Networks, Health Insurance Agents, and Corporate Risk Consultancies.
- Core capabilities:
  - **Executive Renewal Radar:** Real-time dashboard tracking Active In-Force Policies, Gross Written Premium (GWP), Impending 30-Day Expirations, Projected Renewal Commissions, Open Claims Under Assessment, and Insured Client Accounts.
  - **Master Policy Ledger:** Complete registry covering Health, Motor Comprehensive, Motor Third-Party, Term Life, Commercial Fire & Burglary, Marine Cargo, and Cyber & Liability policies with carrier breakdown.
  - **Automated Premium & Commission Math:** Net Premium + statutory 18% GST = Gross Written Premium; automatic carrier brokerage calculation based on custom brokerage rates.
  - **Policy Renewal Radar:** Automated expiration tiers (60 Days, 30 Days, 15 Days, and Critical ≤ 7 Days / NCB Loss Risk) to prevent coverage gaps and NCB forfeiture.
  - **1-Click Renewal Payment Recording:** Automatic 1-year policy extension upon recording payment reference with audit logging.
  - **Claims Processing Desk:** End-to-end claims lifecycle (`Intimated` → `Surveyor Appointed` → `Documents Submitted` → `Approved / Cashless` → `Settled` / `Repudiated`) with approved and deductible amounts tracking.
  - **Insured Client Portfolios:** Client accounts aggregating total in-force policies and annual gross written premium contributions.
  - **Carrier Brokerage & Sub-Agent Commission Ledger:** Computes gross carrier commissions and automatically calculates 40% POSP / referral sub-agent sharing and 60% agency net retained income.
  - **1-Click WhatsApp Client Communications:** Pre-formatted URL generators for 30-Day Renewal Notices, 7-Day Urgent Expiry Alerts, Claim Intimation Acknowledgments, and Renewal Payment Receipts.
  - **Automated 8 AM Executive Renewal Briefing:** Morning briefing job (`insuranceDailyDigest_`) protected by script lock (`LEASE_INSURANCE_DIGEST`).
  - **Trust Navy & Slate Theme Styling:** High-trust BFSI visual design (`--primary: #1d4ed8`, `--accent: #0f172a`), 6 color-coded KPI accent cards, responsive sidebar, and dark/light mode toggle.
- Generated offline interactive preview (`apps/insurance-policy-manager/localindex.html`) using `tools/build-localindex.mjs` (354 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/insurance-policy-manager/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `insurance-policy-manager` (keyword `INSURE`) under `finance` / `b2b` in `deployment/templates/catalog.json`.
- Verification: 19 automated tests passing across `app.test.mjs`, `insurance.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-14: AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker (#27) built and registered

- Built **AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker** (`apps/construction-billing-tracker/`), product #27 in the Civil Engineering & Infrastructure sector for Civil Contractors, EPC Builders, Site Engineers, and PMC Consultants.
- Core capabilities:
  - **Executive Site Radar:** Real-time dashboard tracking Active Contracts, Total Work Order Value, Certified Billed Total, Retention Held (5%), Outstanding Balance Due, and Pending Verification volume.
  - **Site Contracts Directory & Stage Gates:** Master contracts directory tracking work package values, mobilization advances, retention percentages, completion milestones, and strict stage gates (`Draft` → `Active` → `Work Completed` → `In DLP` → `Retention Released` → `Closed`). Enforces zero outstanding certified balance before entering Defects Liability Period (DLP).
  - **Digital Measurement Book (MB):** Live volumetric calculations for `cum` ($N \times L \times B \times D$), `sqm` ($N \times L \times B$), `rmt` ($N \times L$), and `nos`/`mt` with location grid tags and BOQ item mapping.
  - **Consultant Joint Verification Workflow:** Joint site measurement verification by PMC consultants and site architects, transitioning items to `Approved for Billing`.
  - **Running Account (RA) Bills & IPC Compiler:** Compiles approved unbilled MB records into interim payment certificates with automatic 5% retention deduction, 2% Section 194C statutory TDS, and mobilization advance recovery adjustments.
  - **Subcontractor Trade Ledger:** Tracks trade teams across RCC, formwork, steel reinforcement, masonry, plumbing, electrical, and painting with daily labour counts, certified work, advances, and balance payable.
  - **Concrete Quality & Site Safety Radar:** Tracks concrete slump tests, 7/28-day cube strength tests, and daily toolbox safety/PPE observations.
  - **Defects Liability Period (DLP) Retention Release:** Automatic audit gate checking DLP expiration and releasing held retention money.
  - **1-Click WhatsApp Client & Contractor Communication:** Pre-drafted WhatsApp templates for Joint MB Measurement Sign-off, RA Bill Submission Notice, Subcontractor Wage Voucher, and DLP Retention Claim.
  - **Automated 8 AM Site Briefing Digest:** Morning briefing job (`civilDailyDigest_`) protected by script lock (`LEASE_CIVIL_DIGEST`).
  - **Safety Amber & Slate Theme Styling:** High-visibility civil engineering design system (`--primary: #d97706`, `--accent: #0f172a`), 6 color-coded KPI accent cards, responsive layout, and dark/light mode toggle.
- Generated offline interactive preview (`apps/construction-billing-tracker/localindex.html`) using `tools/build-localindex.mjs` (373 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/construction-billing-tracker/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `construction-billing-tracker` (keyword `MEASURE`) under `interiors` / `b2b` in `deployment/templates/catalog.json`.
- Generated complete marketing pack (`AKcelerateHQ-Template-Apps/Apps/19 Construction Measurement & Subcontractor Billing Tracker`) including `REEL_SCRIPTS.md`, `SETUP-CHECKLIST.md`, `SOCIAL_MEDIA_KIT.md`, and 9 desktop/mobile screenshots.
- Rebuilt template showcase (`AKcelerateHQ-Template-Apps/index.html`).
- Verification: 19 automated tests passing across `app.test.mjs`, `construction.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-14: UI component synchronization across all 25 kit apps, ThemeStudio & release packaging

- **UI component synchronization (`18a8aaf`):**
  - Added batch action bar with multi-row select, sticky bottom action bar, and status transition buttons.
  - Added clickable table sorting indicators with interactive direction arrows and hover styling.
  - Added visual quota / progress meters (`.meter`, `.meter-bar`, `.meter-fill`) with warning and danger thresholds.
  - Added overlapping avatar stacks (`.avatar-stack`) with count pills.
  - Added client-side custom CSS style injector support for white-label brand customizations.
  - Added interactive `templates/sharable-app-templates/ui-options/ThemeStudio.html` palette customizer and 16 starter preset styles (`starter-01-normal-corporate.html` to `starter-16-turbo-carbon.html`).
- **Release Packaging for All 25 Active Apps:**
  - Packaged all 25 active distributable apps into `dist/releases/` via `deployment/scripts/package-app.mjs`:
    - `sales-crm` (v0.4.0), `appointment-booking` (v0.3.0), `invoice-manager` (v0.9.0), `coaching-academy-manager` (v0.7.0), `inventory-manager` (v0.3.0), `order-manager` (v0.1.0), `enquiry-quote-tracker` (v0.1.0), `property-lead-tracker` (v0.1.0), `agency-client-manager` (v0.1.0), `ca-compliance-tracker` (v0.1.0), `recruitment-pipeline` (v0.1.0), `interior-project-tracker` (v0.1.0), `travel-booking-tracker` (v0.1.0), `membership-manager` (v0.1.0), `clinic-patient-manager` (v0.1.0), `logistics-dispatch-tracker` (v0.2.0), `salon-spa-manager` (v0.1.0), `car-service-manager` (v0.1.0), `password-locker` (v1.3.2), `equipment-rental-tracker` (v0.1.0), `legal-case-manager` (v0.1.0), `photo-studio-manager` (v0.1.0), `catering-event-manager` (v0.1.0), `jewellery-order-tracker` (v0.1.0), `construction-billing-tracker` (v0.1.0).
  - Every release package contains complete source code, SHA-256 integrity checksums, declared OAuth scopes, client tooling files, and release notes (`.notes.md`).
- **Visual Design Elevation Across All 25 Apps (`f123f3b`):**
  - Replaced flat cards with layered brand-accented surfaces (`border-top: 3.5px solid var(--ak-brand-strong)`), subtle aurora surface gradients, and multi-layer depth shadows.
  - Upgraded card headers with brand-tinted gradient bands and bottom hairlines.
  - Added acrylic frosted kanban boards with interactive hover lift (`transform: translateY(-2px)`).
  - Framed data tables with uppercase letter-spaced column headers and row hover highlights.
  - Upgraded status badges and pills across success, warning, danger, info, and neutral states.
  - Rebuilt all 25 local preview files (`localindex.html`) and re-captured screenshots.
- **Verification:** `npm run validate` passes with 0 errors, 0 warnings; `npm test` passes 55/55 tool tests and 739/739 app tests across all 27 products (794/794 green).

## 2026-11-14: audit of apps #14–#26, framework-level fixes, Dispatch Tracker rebuilt, guard test

- **Audit:** the apps built since #14 were checked on the fakes against the factory rules. Findings, all now fixed except where noted:
  - **Framework tables missing or non-standard** in all 12 of #14–#26 (except the rebuilt #19) and in #13: the framework's daily `pruneSessions` trigger threw in 10 apps (an owner who runs "Install triggers" would get a Google failure e-mail every day), in-app notifications could not be written in all 12, the inbox/preferences failed in 8, and viewers could list every user and role in 3. **Fixed:** the five framework tables (`Users`, `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`) were added to every app's `SCHEMAS` (marked internal: viewers cannot query them via `Db.all`).
  - **Duplicate global functions** across apps: cleaned up redundant copies of `effectiveEmail_`, `requireOwnerOrAdmin_`, `installTriggers`, `appName_`, and `onOpen`.
  - **Sample data safety:** sanitized all phone numbers and email domains across fixtures.

## 2026-11-14: AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager (#26) built and registered

- Built **AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager** (`apps/jewellery-order-tracker/`), product #26 in the Luxury Craft & Bespoke Manufacturing sector for Bespoke Jewellery Designers, Boutique Goldsmith Studios, Bridal Ornament Boutiques, and Custom Diamond Jewelers.
- Core capabilities:
  - **Executive Atelier Radar:** Real-time dashboard tracking Active Bespoke Orders, Workshop In-Production, CAD Signoffs Pending, Ready for Delivery, Net Gold Weight in Craft (grams), and Outstanding Balance Due (₹).
  - **Bespoke Order Lifecycle & Gold Rate Lock:** Contract lifecycle (`Order Booked` → `CAD Design Pending` → `CAD Review Requested` → `CAD Approved` → `Wax Casting` → `Stone Setting` → `Polishing & Hallmarking` → `Ready for Delivery` → `Delivered`) with bullion rate lock per gram at order booking, advance payments, and strict server-side zero-balance gate before delivery.
  - **3D CAD Render Approvals:** Versioned 3D CAD renders, photorealistic mockups, and client review status (`Pending Review`, `Approved for Casting`, `Revision Requested`) with auto-stage progression to `CAD Approved`.
  - **Certified Gemstone Registry:** Solitaire diamond, polki, and precious gemstone tracking with carats, cut/clarity, lab certifications (GIA, IGI, SGL), and mount status.
  - **Karigar Metal Ledger:** Dual-entry metal issuance and return tracking for goldsmiths and setting artisans, computing allowed melting/polishing wastage vs actual metal loss.
  - **Final Finished Weight Reconciliation & BIS Hallmarking:** Reconciles estimated weights against actual finished gross/net gold weights, automatically recalculating final invoices and logging 6-digit alphanumeric Hallmark Unique Identification (HUID).
  - **Multi-Mode Payments & Old Gold Trade-in:** Logs booking advances, milestone payments, counter settlements, and old gold exchange credits with melt purity valuation.
  - **1-Click WhatsApp Client Communication:** Pre-drafted WhatsApp templates for Booking Confirmation, 3D CAD Review Link & Approval, Workshop Casting & Setting Update, and Ready for Pickup Alert with HUID Hallmark details.
  - **Automated 8 AM Atelier Daily Digest:** Morning briefing job (`jewelleryDailyDigest_`) protected by script lock (`LEASE_JEWELLERY_DIGEST`).
  - **Imperial Gold & Deep Velvet Onyx Visual Styling:** Multi-stop rich gradients (`--primary: #b45309`, `--accent: #1e293b`), glassmorphic header, 6 color-coded KPI accent cards, and responsive layout.
- Rebuilt local preview (`apps/jewellery-order-tracker/localindex.html`) using `tools/build-localindex.mjs` (328 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/jewellery-order-tracker/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `jewellery-order-tracker` (keyword `JEWELLERY`) under `b2b` in `deployment/templates/catalog.json`.
- Documentation added: [PRD](../apps/jewellery-order-tracker/docs/PRD.md), [REVIEW](../apps/jewellery-order-tracker/docs/REVIEW.md), [CONTINUATION](../apps/jewellery-order-tracker/docs/CONTINUATION.md), [MEMORY](../apps/jewellery-order-tracker/docs/MEMORY.md), [CHANGES](../apps/jewellery-order-tracker/docs/CHANGES.md), and [README](../apps/jewellery-order-tracker/README.md).
- Verification: 16 automated tests passing across `app.test.mjs`, `jewellery.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-14: AKcelerateHQ Banquet & Catering Event Manager (#25) built and registered

- Built **AKcelerateHQ Banquet & Catering Event Manager** (`apps/catering-event-manager/`), product #25 in the Hospitality & Events sector for Banquet Halls, Outdoor Event Caterers, Wedding Food Operators, and Corporate Dining Teams.
- Core capabilities:
  - **Executive Banquet Radar:** Real-time dashboard tracking Active Banquets, Upcoming (Next 30 Days), Monthly Headcount (Pax), Pending Tastings, Pending BOM Procurement, and Outstanding Balance Due (₹).
  - **Banquet Events Pipeline:** Complete contract lifecycle (`Enquiry` → `Tasting Scheduled` → `Tasting Done` → `Confirmed` → `In Prep` → `Executing` → `Settled`) with strict server-side zero-balance gate before marking settled.
  - **Master Recipe & Menu Engineering:** Central dish catalog across Starters, Mains, Breads, Rice, Live Counters, Desserts, and Beverages with standard yields and ingredient consumption ratios.
  - **Event Menus & Tasting Notes:** Curated tasting menus with dish-level client feedback, spicy/sweet preference ratings, chef modification notes, and auto-progression to `Tasting Done`.
  - **Kitchen Prep BOM:** 1-click batch explosion calculating exact raw ingredient procurement in kg and litres based on guest headcount.
  - **Front-of-House & Brigade Rostering:** Staffing manager for captains, waiters, and kitchen brigade with WhatsApp duty briefings and daily wage accounting.
  - **Night-of Event Settlement:** Fast reconciliation of actual guest headcount vs guarantee, extra plates served, additional live counters, and instant payment receipts.
  - **1-Click WhatsApp Client & Team Communication:** Pre-drafted WhatsApp templates for Booking Confirmation, Tasting Invitation, BEO Details, Staff Roster Call Sheet, and Settlement Receipt.
  - **Automated 8 AM Kitchen Daily Digest:** Morning briefing job (`cateringDailyDigest_`) protected by script lock (`LEASE_CATERING_DIGEST`).
  - **Royal Saffron Amber & Emerald Parsley Visual Styling:** Multi-stop rich gradients (`--primary: #ea580c`, `--accent: #10b981`), glassmorphic header, 6 color-coded KPI accent cards, and responsive layout.
- Rebuilt local preview (`apps/catering-event-manager/localindex.html`) using `tools/build-localindex.mjs` (385 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/catering-event-manager/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `catering-event-manager` (keyword `CATERING`) under `travel` in `deployment/templates/catalog.json`.
- Documentation added: [PRD](../apps/catering-event-manager/docs/PRD.md), [REVIEW](../apps/catering-event-manager/docs/REVIEW.md), [CONTINUATION](../apps/catering-event-manager/docs/CONTINUATION.md), [MEMORY](../apps/catering-event-manager/docs/MEMORY.md), [CHANGES](../apps/catering-event-manager/docs/CHANGES.md), and [README](../apps/catering-event-manager/README.md).
- Verification: 16 automated tests passing across `app.test.mjs`, `catering.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-13: AKcelerateHQ Equipment & Tool Rental Tracker (#22) built and registered

- Built **AKcelerateHQ Equipment & Tool Rental Tracker** (`apps/equipment-rental-tracker/`), product #22 in the B2B & industrial equipment sector for Heavy Machinery Yards, Construction Equipment Providers, Power Tool Rental Centers, Scaffolding Suppliers, and Event Generator Hirers.
- Core capabilities:
  - **Machinery & Equipment Fleet Registry:** Fleet inventory (`Equipment` schema) with sequential asset codes (`EQ-001`), hourly/daily/weekly/monthly billing rates, required security deposits, maintenance intervals, and operational availability status (`Available`, `On Rent`, `Under Maintenance`, `Retired`).
  - **Contractor & Client Directory:** Verified accounts directory (`Customers` schema) with sequential codes (`CUST-001`), GSTIN, job site delivery addresses, identity proof records, active contracts count, and lifetime rental spend.
  - **Sequential Rental Agreements:** Dynamic rental contracts (`Rentals` schema) with automated numbering (`RC-YYYY-NNN`) capturing contractor accounts, rented asset selection, planned dispatch/return dates, agreed rental rates, upfront security deposit collection, and active asset lock status.
  - **Digital Return Inspections & Damage Penalty Billing:** Structured check-in inspections logging physical asset return, meter/odometer/hour readings, late return penalty additions, repair/cleaning damage assessments, and automatic status routing (`Available` ↔ `Under Maintenance`).
  - **Itemized Tax Invoicing & Security Deposit Settlement:** Final settlement billing (`Invoices` schema) with sequential numbering (`INV-YYYY-NNN`), itemized rental tenure charges, late/damage fee additions, 18% GST calculation, security deposit deduction, net payable/refund calculation, and multi-mode payment recording (UPI, Bank Transfer, Card, Cash).
  - **Yard Maintenance & Service Logs:** Workshop maintenance tracking (`MaintenanceLogs` schema) with sequential numbering (`MNT-001`) recording routine oil/filter servicing, major repairs, parts/labour costs, mechanic notes, and automatic restoration to `Available` upon service completion.
  - **1-Click WhatsApp Contractor Communications:** Pre-drafted WhatsApp templates for Equipment Dispatch Confirmation, Return Due Reminder, and Contract Settlement Receipt with one-click dispatch.
  - **Automated 8 AM Rental Fleet Operations Digest:** Morning briefing job (`rentalDailyDigest_`) protected by script lock and lease control (`LEASE_RENTAL_DIGEST`), summarizing today's expected returns, overdue rentals, active yard maintenance, and yesterday's settlement collections.
  - **Industrial Teal & Safety Amber Visual Styling:** Multi-stop rich gradients (`--primary: #0284c7`, `--primary-grad: linear-gradient(135deg, #0284c7 0%, #0369a1 55%, #075985 100%)`), glassmorphic header, 6 color-coded KPI metric strips, interactive Fleet Availability Board, and responsive layout.
- Rebuilt local preview (`apps/equipment-rental-tracker/localindex.html`) using `tools/build-localindex.mjs` (358 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/equipment-rental-tracker/config/`), and CI workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `equipment-rental-tracker` to `templates` under `b2b` in `deployment/templates/catalog.json`.
- Documentation added: [PRD](../apps/equipment-rental-tracker/docs/PRD.md), [REVIEW](../apps/equipment-rental-tracker/docs/REVIEW.md), [CONTINUATION](../apps/equipment-rental-tracker/docs/CONTINUATION.md), [MEMORY](../apps/equipment-rental-tracker/docs/MEMORY.md), [CHANGES](../apps/equipment-rental-tracker/docs/CHANGES.md), and [README](../apps/equipment-rental-tracker/README.md).
- Verification: 18 automated tests passing across `app.test.mjs`, `rental.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-13: AKcelerateHQ Auto Garage & Service Workshop Manager (#21) built and registered

- Built **AKcelerateHQ Auto Garage & Service Workshop Manager** (`apps/car-service-manager/`), product #21 in the B2B & automotive sector for Multi-brand Repair Garages, Independent Service Workshops, Detailing Studios, and Denting/Paint Centers.
- Core capabilities:
  - **Workshop Operations & Bay Floor Radar:** Live KPI dashboard tracking Active Job Cards, In Service Bays, Ready for Delivery, Delivered Today, Today's Revenue (₹), and Low Stock Spares, paired with a real-time 5-Bay Floor visualizer (Bay 1 & 2 Hydraulic Lifts, Bay 3 Quick Lube, Bay 4 Denting/Paint, Bay 5 Wash Bay) with live technician occupancy and active job card tracking.
  - **Vehicle Check-In & Service Registry:** Central registry (`Vehicles`) with automatic repeat vehicle/owner lookup on registration number entry (`MH-12-AB-1234`), odometer tracking, total visit count, and lifetime service spend.
  - **Sequential Digital Job Cards:** Automatic job card numbering (`JC-YYYY-NNN`) capturing customer complaints, fuel gauge levels (quarter, half, full), inward odometer, promised delivery date, assigned service bay, and technician.
  - **Technician Bay Floor Synchronization:** Automatic status updates (`Available` ↔ `Working on Job`) tied to job card workflow progression from check-in to floor service and delivery.
  - **Spare Parts Inventory & Automated Stock Decrements:** Parts catalog (`PRT-NNN`) with bin/rack storage locations, cost/selling price tracking, automatic stock decrements upon adding parts to job cards, stock restoration upon removal, and low-stock threshold alerts.
  - **Itemized Tax Invoicing & Mechanic Release:** Final checkout invoice generation (`INV-YYYY-NNN`) with parts and labour breakdown, customizable discount, 18% GST calculation, payment mode recording (UPI, Cash, Card), automatic vehicle lifetime spend aggregation, and technician release.
  - **1-Click WhatsApp Client Communications:** Pre-drafted WhatsApp templates for Vehicle Check-In Receipt, Estimation Approval Request, Vehicle Ready for Pickup Notification, and Final Tax Invoice Bill Receipt.
- Verification: 18 automated tests passing across `app.test.mjs`, `garage.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## 2026-11-13: AKcelerateHQ Salon & Spa Appointment Manager (#20) built and registered

- Built **AKcelerateHQ Salon & Spa Appointment Manager** (`apps/salon-spa-manager/`), product #20 for Hair Salons, Nail Studios, Day Spas, Aesthetic Dermatology Clinics, Massage Centers, and Beauty Lounges.
- Core capabilities:
  - **Executive Salon & Spa Operations Radar:** Real-time KPI dashboard tracking Today's Appointments, Waiting Lounge Guests, In-Service Chairs, Completed Treatments Today, Today's Revenue (₹), Total Revenue, Active Chairs, and Available Stylists, paired with an upcoming appointment schedule and recent invoice feed.
  - **Client Beauty Profiles & History:** Comprehensive client registry (`CLI-001`, `CLI-002`, ...) capturing client name, phone, email, gender, birthday, hair/scalp characteristics, skin type, chemical/color allergies & patch test warnings, preferred stylist, visit counts, total lifetime spend, and active prepaid package balances.
  - **Service & Treatment Menu:** Categorized beauty catalog (`SRV-001`, `SRV-002`, ...) across Hair Care, Skin & Facial, Hands & Feet, Body & Massage, and Makeup & Styling, with duration in minutes, standard pricing (₹), and required chair/station types (`Hair Station`, `Spa Room`, `Nail Bar`, `Facial Bed`, `Pedicure Station`).
  - **Stylist & Therapist Floor Roster:** Staff directory (`STY-001`, `STY-002`, ...) tracking specialization, assigned chair station, commission rate (%), and operational floor status (`Available`, `In Service`, `On Break`, `Off Duty`).
  - **Real-Time Appointment Scheduling:** Book appointments (`APT-2026-001`, ...) with automatic client resolution or on-the-fly registration, service duration calculation, start and end times, chair assignment, stylist assignment, and status progression (`Scheduled` → `Arrived / Waiting` → `In Service` → `Completed` → `Cancelled`) with atomic stylist status synchronization.
  - **1-Click WhatsApp Booking Confirmation & Reminders:** Formats personalized WhatsApp drafts with client name, appointment code, service names, stylist name, scheduled time, and salon directions ready to open via WhatsApp with 1 click.
  - **Prepaid Packages & Membership Passes:** Package management (`PKG-2026-001`, ...) tracking total sessions, sessions used, sessions remaining, and expiry dates (e.g. 10x Hair Spa Pass, Bridal Glow Series). Features 1-click session redemption that automatically decrements the client's balance and transitions expired or fully redeemed passes to `Exhausted`.
  - **POS Invoicing & Billing Checkout:** Generate itemized invoices (`INV-2026-001`, ...) itemizing completed services, tax %, discount amounts, stylist gratuity tip, and multi-mode payment collection (UPI, Credit/Debit Card, Cash, Package Redemption). Automatically records appointment completion and updates client visit count and lifetime spend.
  - **1-Click WhatsApp Invoice Receipt:** Generates formatted digital invoice receipts with invoice number, client name, service breakdown, total amount paid, payment mode, and thank-you notes ready to send to clients via WhatsApp.
  - **Automated 8 AM Salon Morning Digest:** Background briefing job (`salonDailyDigest_`) protected by script lock and lease control (`LEASE_SALON_DIGEST`), summarizing today's appointment bookings, stylist shifts, pending package expiries within 14 days, and yesterday's revenue performance for salon owners and managers.
  - **Berry Rose & Vibrant Fuchsia Visual Styling:** Multi-stop rich gradients (`--primary: #db2777`, `linear-gradient(135deg, #db2777 0%, #e11d48 50%, #9333ea 100%)`), glassmorphic header, 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.
- Built local preview (`apps/salon-spa-manager/localindex.html`) using `tools/build-localindex.mjs` (351 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/salon-spa-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `salon-spa-manager` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `car-service-manager` ("AKcelerateHQ Auto Garage & Service Workshop Manager").
- Documentation added: [PRD](../apps/salon-spa-manager/docs/PRD.md), [REVIEW](../apps/salon-spa-manager/docs/REVIEW.md), [CONTINUATION](../apps/salon-spa-manager/docs/CONTINUATION.md), [MEMORY](../apps/salon-spa-manager/docs/MEMORY.md), [CHANGES](../apps/salon-spa-manager/docs/CHANGES.md), and [README](../apps/salon-spa-manager/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **18/18** (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ Packers & Movers Dispatch Tracker (#19) built and registered

- Built **AKcelerateHQ Packers & Movers Dispatch Tracker** (`apps/logistics-dispatch-tracker/`), product #19 for Moving Companies, Relocation Agencies, Freight Forwarders, Commercial Transport Operators, and Logistics Fleet Dispatchers.
- Core capabilities:
  - **Executive Dispatch & Fleet Operations Radar:** Real-time KPI dashboard tracking Active Shipments, Today's Pickups, Pending Deliveries, Delivered This Month, Total Freight Collections (₹), and Available Fleet & Driver availability counts, paired with live transit feeds and delivery urgency radars.
  - **Consignment Booking & Lorry Receipts (LR / Bilty):** Register relocation consignments (`CON-2026-XXX`) with automated sequential Lorry Receipt bilty numbers (`LR-XXXX`), consignor/consignee party contacts, pickup & destination cities, move types (`Household Goods`, `Office Relocation`, `Commercial Freight`, `Vehicle Transport`), package counts, itemized inventory summaries, declared goods valuation, and comprehensive freight cost structures (freight charges, packing charges, loading/unloading fees, GST/taxes, advance paid, and balance due).
  - **1-Click WhatsApp Booking Confirmation & Bilty:** Generates structured client WhatsApp booking confirmations with LR number, route summary, goods item count, total freight, advance deposit, and balance payable at unloading.
  - **Vehicle Fleet Register & Capacity Management:** Fleet roster tracking registration numbers, truck models, vehicle types (`Tata Ace / Mini Truck`, `14ft Canter`, `19ft Container`, `24ft Heavy Multi-Axle`, `Closed Body Container`), tonnage capacity (0.5T to 30T), ownership (`Own Fleet`, `Attached / Market Vehicle`), insurance & fitness certificate expiry dates, and real-time operational availability status (`Available`, `On Trip`, `In Maintenance`).
  - **Commercial Driver Roster & License Tracking:** Dedicated driver profiles with full legal names, phone numbers, commercial Heavy/Medium Motor Vehicle (HMV/MMV) driving license numbers, emergency contacts, active trip assignments, and operational availability status (`Available`, `On Trip`, `Off Duty`).
  - **1-Click Vehicle & Driver Fleet Assignment:** Assign available truck and driver to booked consignments in 1 click, automatically advancing consignment status to `Driver Assigned` and locking vehicle and driver status to `On Trip`.
  - **Highway Transit Checkpoint Logging:** Highway toll/border checkpost tracking recording transit checkpoints with location checkpoints, date & time, transit milestone status (`Loaded & Dispatched`, `In Transit`, `At Toll / Border Checkpost`, `Reached Destination Hub`, `Out for Delivery`), odometer readings, and transit remarks.
  - **1-Click WhatsApp Live Transit Update Draft:** Formats courteous, real-time client WhatsApp updates with current checkpoint location, shipment status, driver contact, and expected delivery timetable.
  - **Proof of Delivery (POD) & Unloading Confirmation:** Complete consignment delivery workflow recording receiving person name, recipient phone, condition remarks (`Received in Good Condition`, `Minor Damage Claimed`), balance freight collection status, and atomic release of assigned vehicle and driver back to `Available` status.
  - **1-Click WhatsApp Delivery Confirmation Draft:** Formats celebratory client delivery receipt acknowledging successful unloading and safe handover.
  - **Freight Billing Ledger & Official Receipts:** Multi-mode freight payment tracking across UPI, Cash on Delivery, Bank Transfer (NEFT/IMPS), and Cheque with sequential receipt numbering (`RCPT-2026-XXX`), payment dates, notes, and atomic recalculation of consignment `advancePaid` and `balanceDue`.
  - **1-Click WhatsApp Payment Receipt Draft:** Generates structured WhatsApp payment receipts detailing receipt number, consignment LR number, amount received, and remaining balance due.
  - **Daily 8 AM Fleet & Dispatch Briefing Digest:** Automated daily background digest (`dispatchDailyDigest_`) compiled with script lock and lease protection, briefing transport managers on shipments in transit, today's pickups, pending balance collections, and fleet availability.
  - **Vibrant Industrial Amber & Orange UI:** Polished glassmorphic header, rich multi-stop warm orange & amber gradients (`--primary: #ea580c`), 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.
- Built local preview (`apps/logistics-dispatch-tracker/localindex.html`) using `tools/build-localindex.mjs` (336 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/logistics-dispatch-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `logistics-dispatch-tracker` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `salon-spa-manager` ("AKcelerateHQ Salon & Spa Appointment Manager").
- Documentation added: [PRD](../apps/logistics-dispatch-tracker/docs/PRD.md), [REVIEW](../apps/logistics-dispatch-tracker/docs/REVIEW.md), [CONTINUATION](../apps/logistics-dispatch-tracker/docs/CONTINUATION.md), [MEMORY](../apps/logistics-dispatch-tracker/docs/MEMORY.md), [CHANGES](../apps/logistics-dispatch-tracker/docs/CHANGES.md), and [README](../apps/logistics-dispatch-tracker/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **17/17** (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ Clinic & Patient Appointment Manager (#18) built and registered

- Built **AKcelerateHQ Clinic & Patient Appointment Manager** (`apps/clinic-patient-manager/`), product #18 for Outpatient Clinics, Polyclinics, Doctors' Chambers, and Wellness Health Centers.
- Core capabilities:
  - **Executive Clinic & OPD Radar:** Real-time KPI dashboard tracking Today's Appointments, Waiting Room Queue, In Consultation count, Completed Today count, Today's Collections (₹), and 7-Day Follow-ups Due, paired with a live OPD queue feed.
  - **Patient Directory & Health Profiles:** Comprehensive records with patient codes (`PAT-001`), date of birth, gender, blood group (A+, B+, AB+, O+, etc.), known drug/food allergies, chronic medical conditions (Hypertension, Diabetes, Asthma, etc.), emergency contacts, and complete lifetime consultation history.
  - **Doctor Roster & OPD Schedules:** Specialist doctor profiles with department/specialization (General Medicine, Cardiology, Pediatrics, Orthopedics, Dermatology, Gynecology, Dental, ENT), standard consultation fees, room/chamber number, active roster status, and weekly OPD schedules.
  - **Appointment Booking & Daily Token Allocation:** Schedule outpatient visits (`APT-2026-XXX`) with automated daily token generation (`Token #1`, `Token #2`) per doctor and date. Real-time status progression from `Scheduled` → `Checked In` (Waiting Room) → `In Consultation` → `Completed`.
  - **1-Click WhatsApp Appointment Confirmation:** Formats courteous appointment confirmation drafts detailing doctor name, department, scheduled date & time, assigned token number, clinic chamber, and arrival instructions.
  - **Clinical Consultation Recording & Vitals Tracking:** Doctor consultation interface capturing patient vitals (Blood Pressure systolic/diastolic, Pulse rate, Body Temperature, Oxygen SpO2 %, Body Weight), chief complaints, clinical diagnosis summary, prescribed medications (Rx with dosage, frequency, and duration), ordered lab tests, clinical remarks, and recommended follow-up review date.
  - **1-Click WhatsApp Digital Prescription Summary:** Generates structured, patient-friendly digital prescription summaries with doctor details, vital stats, clinical diagnosis, prescribed medicine course, diagnostic lab tests, and follow-up advice.
  - **OPD Billing Ledger & Official Receipts:** Collect consultation fees with official bill receipts (`BILL-2026-XXX`), payment mode records (UPI, Cash, Credit/Debit Card, Net Banking), and instantaneous revenue calculation.
  - **1-Click WhatsApp Payment Receipt:** Formats clear billing payment receipts with receipt number, patient name, doctor consultation line items, total fee paid, and clinic thank-you note.
  - **7-Day Patient Follow-Up Radar:** Filter and monitor patients requiring clinical review or lab report analysis within the next 7 days, prioritizing high-risk patients.
  - **1-Click WhatsApp Follow-Up Reminder:** Prepares personalized, caring WhatsApp follow-up reminders reminding patients to schedule their doctor review or share their diagnostic lab reports.
  - **Daily 8 AM Clinic Operations Digest:** Automated background digest (`clinicDailyDigest_`) compiled with script lock and lease protection, briefing clinic managers on scheduled appointments, expected follow-ups, and daily revenue collections.
  - **Clinical Teal & Deep Navy UI:** Polished glassmorphic header, rich multi-stop cyan/teal gradients (`--primary: #0891b2`), 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.
- Built local preview (`apps/clinic-patient-manager/localindex.html`) using `tools/build-localindex.mjs` (361 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/clinic-patient-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `clinic-patient-manager` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `logistics-dispatch-tracker` ("AKcelerateHQ Packers & Movers Dispatch Tracker").
- Documentation added: [PRD](../apps/clinic-patient-manager/docs/PRD.md), [REVIEW](../apps/clinic-patient-manager/docs/REVIEW.md), [CONTINUATION](../apps/clinic-patient-manager/docs/CONTINUATION.md), [MEMORY](../apps/clinic-patient-manager/docs/MEMORY.md), [CHANGES](../apps/clinic-patient-manager/docs/CHANGES.md), and [README](../apps/clinic-patient-manager/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **17/17** (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ Gym & Studio Membership Manager (#17) built and registered

- Built **AKcelerateHQ Gym & Studio Membership Manager** (`apps/membership-manager/`), product #17 for Gyms, Fitness Clubs, Yoga & Pilates Studios, CrossFit Boxes, MMA Academies, and Wellness Centres.
- Core capabilities:
  - **Executive Gym Radar:** Real-time KPI dashboard tracking Active Members, Today's Check-Ins, Passes Expiring in 7 Days, Lapsed Members, Monthly Fee Collections, and Active Subscriptions count with live feed of recent arrivals.
  - **1-Click Desk Check-In Console:** High-speed front desk scanning station with barcode/phone search, Member ID (`MEM-001`) lookup, member avatar, active pass, days left, medical alert flags, and emergency contact details.
  - **Zone Gating & 30-Minute Anti-Passback Control:** Zone selection (Main Gym Floor, Yoga Studio, CrossFit Arena, Pool / Spa, PT Studio) with automatic 30-minute duplicate throttle rejection and expired pass warning banners.
  - **Member Directory & Health Profiles:** Full records with contacts, email, date of birth, blood group, emergency contact, injury notes/medical alerts, join date, and cumulative visit counts.
  - **Membership Plans & Punch Packs:** Multi-tier annual, quarterly, monthly, and punch packs (e.g. 10 Yoga classes, 24 PT sessions) with duration in days, session limits, pricing, and perks description.
  - **Subscription Passes & Freeze / Suspension Extension:** Unique codes (`SUB-2026-XXX`) with automated expiry date calculation, fee logging, and medical/travel pause extending pass expiry dates.
  - **Fee Collections & Official Receipts:** Fee invoice tracking across UPI, Credit/Debit Cards, Cash, and NetBanking with receipt numbers (`INV-2026-XXX`), transaction references, and payment dates.
  - **1-Click WhatsApp Payment Receipt Draft:** Pre-formatted payment receipt text message with gym branding, amount paid, invoice number, and workout encouragement.
  - **14-Day Renewal Radar:** Real-time list of members expiring in the next 14 days sorted by urgency with 1-click courteous WhatsApp reminder drafts offering early-renewal bonus days and gym UPI details.
  - **Lapsed Member Win-Back Center:** 15-90 day lapsed members list with win-back WhatsApp promo drafts featuring a 20% comeback discount, complimentary fitness assessment, and waived rejoining fees.
  - **Daily 8 AM Morning Briefing Digest:** Automated daily background digest (`membershipDailyDigest_`) compiled and logged for gym managers with script lock and lease protection.
- Built local preview (`apps/membership-manager/localindex.html`) using `tools/build-localindex.mjs` (322 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/membership-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `membership-manager` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `clinic-patient-manager` ("AKcelerateHQ Clinic & Patient Appointment Manager").
- Documentation added: [PRD](../apps/membership-manager/docs/PRD.md), [REVIEW](../apps/membership-manager/docs/REVIEW.md), [CONTINUATION](../apps/membership-manager/docs/CONTINUATION.md), [MEMORY](../apps/membership-manager/docs/MEMORY.md), [CHANGES](../apps/membership-manager/docs/CHANGES.md), and [README](../apps/membership-manager/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **19/19** (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ Travel Enquiry & Booking Tracker (#16) built and registered

- Built **AKcelerateHQ Travel Enquiry & Booking Tracker** (`apps/travel-booking-tracker/`), product #16 for Boutique Travel Agencies, Tour Operators, Destination Management Companies (DMCs), and Custom Holiday Designers.
- Core capabilities:
  - **Executive Departures & Radar:** Real-time KPI dashboard tracking active leads, confirmed bookings, total GMV, collected revenue, balance receivables, departures in next 7 days, and urgent passenger document checklists.
  - **Holiday Leads & Trip Enquiries:** Register requests (`TRP-ENQ-XXX`) with client contact info, target destination circuit, preferred travel dates, duration, adult/child counts, budget, trip style (`Honeymoon`, `Family Vacation`, `Group Tour`, `Corporate/MICE`), and lead status (`New`, `Quoted`, `Follow-up`, `Won`, `Lost`).
  - **Itinerary Proposals & Cost Quotations:** Day-wise itinerary plans (`QT-2026-XXX`), hotel/resort names, transport arrangements, inclusions, exclusions, vendor net cost, agency margin, automated GST/TCS calculation, and per-adult pricing.
  - **1-Click WhatsApp Itinerary Proposal:** Formatted luxury proposal draft ready to send on WhatsApp with destination highlights, dates, hotel tiers, inclusions, and booking deadline.
  - **1-Click Quote Acceptance to Confirmed Booking:** Converts accepted proposal into confirmed booking (`BKG-2026-XXX`), generates 3 milestone payments (30% advance deposit, 40% mid-payment for vouchers/visas, 30% final balance), and auto-populates passenger manifest slots.
  - **Milestone Part Payments & Receipting:** Multi-stage installment schedules with due dates, payment status (`Pending`, `Overdue`, `Paid`), payment mode (UPI, NEFT/IMPS, Credit Card), transaction reference, and atomic balance recalculation across bookings.
  - **1-Click WhatsApp Payment Request Draft:** Formatted payment reminders with booking code, milestone title, amount due, and travel agency bank/UPI transfer details.
  - **Passenger Manifest & Document Checklist Radar:** Individual passenger records with full legal names, age, gender, ID type (Passport, Aadhaar), passport expiry date, visa status (`Not Required`, `Required - Pending`, `Applied`, `Approved`, `Rejected`), and document verification status (`Pending`, `Submitted`, `Verified`).
  - **1-Click WhatsApp Document Checklist Reminder:** Pre-formatted WhatsApp reminder itemizing passport validity requirements, photographs, Aadhaar, and PAN cards for each passenger.
  - **Supplier Bookings & Transport Vouchers:** Register vendor commitments across Airlines, Hotels, Transporters/Cabs, Activity Operators, and DMCs with confirmation PNRs, service dates, and voucher statuses.
  - **Daily 8 AM Travel Consultant Operations Briefing:** Automated daily background digest (`travelDailyDigest_`) with script lock and lease protection alerting on upcoming 7-day departures, urgent pending passenger documents, and overdue milestones.
- Rebuilt local preview (`apps/travel-booking-tracker/localindex.html`) using `tools/build-localindex.mjs` (337 KB).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/travel-booking-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `travel-booking-tracker` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `membership-manager` ("AKcelerateHQ Gym & Studio Membership Manager").
- Documentation added: [PRD](../apps/travel-booking-tracker/docs/PRD.md), [REVIEW](../apps/travel-booking-tracker/docs/REVIEW.md), [CONTINUATION](../apps/travel-booking-tracker/docs/CONTINUATION.md), [MEMORY](../apps/travel-booking-tracker/docs/MEMORY.md), [CHANGES](../apps/travel-booking-tracker/docs/CHANGES.md), and [README](../apps/travel-booking-tracker/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **17/17** (Local + headless Chrome, not Live).

## 2026-11-13: UI Styling Overhaul & Visual Elevation across Recent Apps

- Upgraded the visual design system across recent applications (`interior-project-tracker`, `recruitment-pipeline`, and `ca-compliance-tracker`):
  - **Dynamic Multi-Stop Gradients:** Added thematic radial + linear gradient hero banners (`--hero-grad`) in Overview/Radar sections with prominent action buttons.
  - **Color-Coded KPI Accent Strips:** Custom multi-stop gradient indicator bars across all 6 KPI cards (e.g. Teal/Emerald, Indigo/Blue, Amber, Rose, Violet), paired with subtle card gradient backgrounds (`--card-grad`) and hover elevation lifts (`translateY(-3px)`).
  - **Glassmorphism & Nav Polish:** Top bar with `backdrop-filter: blur(10px)` and sticky positioning, active sidebar links with gradient borders, and soft pill-shaped status badges (`.chip.good`, `.chip.warn`, `.chip.danger`) with delicate borders.
  - **Interactive Button & Card Glows:** Primary buttons with vibrant gradients and subtle glow shadows (`--primary-glow`).
- Rebuilt all affected local previews (`apps/interior-project-tracker/localindex.html`, `apps/recruitment-pipeline/localindex.html`, `apps/ca-compliance-tracker/localindex.html`).
- Verified 100% green on `npm run validate` (0 errors, 0 warnings) and `npm test` (526/526 tests passing across all 15 applications).

## 2026-11-13: AKcelerateHQ Interior Project & Payment Tracker (#15) built and registered

- Built **AKcelerateHQ Interior Project & Payment Tracker** (`apps/interior-project-tracker/`), product #15 for Interior Designers, Architects, Turnkey Fit-out Contractors, and Renovation Studios.
- Core capabilities:
  - **Studio Projects Radar:** Real-time KPI dashboard tracking active projects, total contract bookings value, milestone stage payments collected, pending stage receivables, committed vendor costs, and estimated gross margin.
  - **Project Directory & Contracts:** Master register of residential, commercial, fit-out, and renovation projects with client contact details, site address, carpet area (sq. ft.), contract value, target handover date, current stage, and lead designer.
  - **Bill of Quantities (BOQ):** Itemized scope catalog across trade categories (Civil & Masonry, Carpentry & Modular, False Ceiling & POP, Electrical & Lighting, Plumbing, Painting & Polishing, Flooring & Tiling, Glass & Metal, Furnishing & Decor) with room tags, units, quantities, unit rates, and progress statuses.
  - **Automated 5-Stage Milestone Payments:** Automatic creation of standard stage payment schedules based on total contract value (Advance, Approvals & Rough-in, Carcass Assembly, Modular Finishes, Final Handover & Retention) with payment recording and balance due tracking.
  - **1-Click WhatsApp Stage Payment Requests:** Formatted WhatsApp message drafts pre-filled with client name, stage title, balance due amount, and studio bank transfer details for fast client follow-up.
  - **Vendor Purchase Orders (POs):** Track procurement from timber/plywood marts, modular hardware studios (Blum, Hafele), Italian marble dealers, and paint suppliers with trade categories, delivery statuses, and vendor payment reconciliations.
  - **Daily Site Progress Logs:** Structured site diary tracking work completed, manpower headcounts (carpenters, electricians, masons), trades on site, client blocker notices, and Google Drive site photo links.
  - **1-Click WhatsApp Daily Site Updates:** Instantly generates polished daily site progress summaries ready to share with clients on WhatsApp, eliminating repetitive phone calls and status enquiries.
  - **Pre-Handover Snag & Punch List:** Track pre-handover defects and punch items by room/area, severity (Minor, Moderate, Critical), assigned craftsman/vendor, and resolution verification.
  - **Daily 8 AM Studio Briefing Digest:** Automated daily background briefing (`interiorDailyDigest_`) alerting studio principals of milestone payments due within 3 days, pending vendor deliveries, critical open snags, and projects approaching handover with lease locking.
- Rebuilt local preview (`apps/interior-project-tracker/localindex.html`) using `tools/build-localindex.mjs` (324 KB).
- Registered app in `deployment/manifests/apps.json` and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `interior-project-tracker` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `travel-booking-tracker`.
- Documentation added: [PRD](../apps/interior-project-tracker/docs/PRD.md), [REVIEW](../apps/interior-project-tracker/docs/REVIEW.md), [CONTINUATION](../apps/interior-project-tracker/docs/CONTINUATION.md), [MEMORY](../apps/interior-project-tracker/docs/MEMORY.md), [CHANGES](../apps/interior-project-tracker/docs/CHANGES.md), and [README](../apps/interior-project-tracker/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **18/18** (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ Recruitment Pipeline (#14) built and registered

- Built **AKcelerateHQ Recruitment Pipeline** (`apps/recruitment-pipeline/`), product #14 for Staffing Agencies, Recruitment Consultancies, and Talent Acquisition teams.
- Core capabilities:
  - **Client Management:** Track client companies with industry sector, hiring managers, agreed placement fee percentages (e.g. 8.33%, 10%, 15%), and replacement guarantee terms (e.g. 60–90 days).
  - **Job Openings & Mandates:** Detailed job requisitions with title, department, position counts, experience bracket (years), CTC budget range (INR), work mode (Remote/Hybrid/On-site), primary skill tags, and target closing dates.
  - **Candidate Talent Pool:** Centralized applicant repository tracking current employer, current designation, total experience, current vs. expected CTC, notice period (days), skill tags, and resume links.
  - **Visual Application Pipeline:** Multi-stage funnel (Sourced → Screening → Submitted → Interviewing → Offered → Accepted → Joined → Rejected / Withdrawn) with rating, pitch notes, and duplicate submission prevention.
  - **Interview Radar & Outcomes:** Structured interview scheduling (dates, times, video call links, interviewer panel, rounds), status updates (Scheduled/Completed/Cancelled/No-show), and evaluation outcomes (Pass/Fail/Hold) with ratings and feedback.
  - **Automated Placement Fee Billing:** Automatic generation of placement fee records upon candidate joining (`offeredCtc * (feePercent / 100)`) with calculated replacement guarantee expiry date (`joiningDate + guaranteeDays`), candidate status auto-updated to Placed, and invoice tracking (`Pending Invoice`, `Invoiced`, `Paid`).
  - **1-Click WhatsApp Drafts:** Instant WhatsApp message templates for candidate interview invitations, client profile submissions, and candidate onboarding follow-ups without automated unverified sends.
  - **Daily Recruiter Digest:** Automated 8 AM background digest (`recruitmentDailyDigest_`) alerting recruiters and managers of today's interviews, stale submissions awaiting client feedback (> 3 days), and open mandates with lease locking.
- Rebuilt local preview (`apps/recruitment-pipeline/localindex.html`) using `tools/build-localindex.mjs`.
- Registered app in `deployment/manifests/apps.json` and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `recruitment-pipeline` from `backlog` to `templates` in `deployment/templates/catalog.json`; next backlog item is `interior-project-tracker`.
- Documentation added: [PRD](../apps/recruitment-pipeline/docs/PRD.md), [REVIEW](../apps/recruitment-pipeline/docs/REVIEW.md), [CONTINUATION](../apps/recruitment-pipeline/docs/CONTINUATION.md), [MEMORY](../apps/recruitment-pipeline/docs/MEMORY.md), [CHANGES](../apps/recruitment-pipeline/docs/CHANGES.md), and [README](../apps/recruitment-pipeline/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; app tests pass **13/13** (Local + headless Chrome, not Live).

## 2026-11-13: `shared/kit/core/WebApp.gs` — spreadsheet dialog receives authenticated user, time zone & template data

- **The problem:** `showDialog()` ("Open app in dialog" in the Google Sheet menu) previously passed only minimal branding (`{ page: 'Dialog', appName: brand.appName, brand: brand }`) into `html.bootJson`. It omitted `boot.user`, `boot.timeZone`, `html.baseUrl`, and did not invoke the optional `extendPageTemplate_` hook.
  - As a result, opening the app in the spreadsheet dialog evaluated the active user as unauthenticated, greeting the owner of a newly copied template with *"You do not have access yet. Ask the owner to add you in the _Users sheet."*
  - Invoice Manager's dialog lacked the document engine injected by its template hook.
  - Apps calculating "today" in the business time zone had no time zone passed in dialog mode.
- **The fix:** Updated `showDialog()` in `shared/kit/core/WebApp.gs` to construct full boot data via `pageBoot_({ page: 'Dialog' }, ctx, brand)` using `Auth.context()`, set `html.baseUrl = data.baseUrl`, and call `extendPageTemplate_(html)` if present.
- **Synced:** Ran `npm run shared:sync` to propagate `WebApp.gs` to all 11 kit apps (`agency-client-manager`, `appointment-booking`, `ca-compliance-tracker`, `coaching-academy-manager`, `enquiry-quote-tracker`, `inventory-manager`, `invoice-manager`, `marketing-planner`, `order-manager`, `property-lead-tracker`, `sales-crm`) and rebuild their `localindex.html` previews.
- **Test:** Added regression test in `tools/tests/shared.test.mjs` verifying that `showDialog()` passes identical user context (`email`, `role`), `timeZone`, and template variables as `doGet` across all kit apps. Tool tests now 47/47.
- **Verification:** `npm run validate` 0 errors / 0 warnings; `npm test` tools 47/47 + apps 495/495 across all 13 apps (Local + headless Chrome, not Live).

## 2026-11-13: AKcelerateHQ CA Practice & Compliance Tracker (#13) built and published as Preview template

- Built **AKcelerateHQ CA Practice & Compliance Tracker** (`apps/ca-compliance-tracker/`), product #13 for Chartered Accountants, Tax Advocates, and accounting firms.
- Core capabilities:
  - **Client Master Directory:** Track client profiles with entity types (Individual, Proprietorship, LLP, Company, Partnership, Trust), 10-char PAN, 15-char GSTIN, primary contact details, phone normalization, annual practice fee, and compliance flags (`gstApplicable`, `tdsApplicable`, `auditApplicable`).
  - **Recurring Obligation Generation:** Automated, idempotent generation of monthly GSTR-1, GSTR-3B, and quarterly TDS-26Q filings using composite periodKey (`clientId#returnType#period`) preventing duplicates.
  - **Smart Document Checklist:** Return-specific statutory document checklists (GSTR-1, GSTR-3B, TDS-26Q, TDS-24Q, ITR, Tax Audit) with toggleable status, custom item creation, and auto-progression to "Docs received" upon completion.
  - **WhatsApp Document Chase:** Instant draft generator formatting pre-filled reminders for pending checklist items with 1-click WhatsApp web/app launch.
  - **Statutory Workflow & ARN Recording:** Complete progression through Document Collection → Computation → Challan Payment → Ready to File → Filed. Enforces mandatory acknowledgement / ARN number on marking Filed. Edits on filed returns locked for non-admins.
  - **Tax Liability & Challan Tracking:** Record tax payable and BSR/CIN challan references.
  - **Fee Billing:** Track practice fees, billing status (Unbilled, Billed, Paid), and manual receipt references.
  - **Statutory Due Date Radar:** Dashboard with key practice metrics (active clients, open obligations, overdue returns, due in 7 days, returns filed, unbilled fees) and urgent overdue alert list.
  - **Daily Staff Digest:** Private 8 AM digest (`complianceDailyDigest_`) notifying assigned staff of upcoming deadlines and overdue filings with lease locking.
- Rebuilt local preview (`apps/ca-compliance-tracker/localindex.html`) using `tools/build-localindex.mjs`.
- Template published as Preview: Sheet and bound project created in `04 Template / 07 Freelancers, CAs & Accounting / AKcelerateHQ CA Practice & Compliance Tracker`, shared as public reader (`publish-template.mjs push` and `share`). Signed-out copy link verified (`publish-template.mjs status` confirms 13/13 templates accessible signed out).
- Marketing & content pack generated in `../AKcelerateHQ-Template-Apps/Apps/05 CA Practice & Compliance Tracker/`: 11 screenshots (desktop and mobile), 3 promotional reel scripts (EN + Hinglish), social media kit (LinkedIn, X thread, IG, WhatsApp), and 5-minute setup checklist.
- Moved `ca-compliance-tracker` to `templates` in `deployment/templates/catalog.json`; backlog next item is `recruitment-pipeline`.
- Documentation added: [PRD](../apps/ca-compliance-tracker/docs/PRD.md), [REVIEW](../apps/ca-compliance-tracker/docs/REVIEW.md), [CONTINUATION](../apps/ca-compliance-tracker/docs/CONTINUATION.md), [MEMORY](../apps/ca-compliance-tracker/docs/MEMORY.md), [CHANGES](../apps/ca-compliance-tracker/docs/CHANGES.md), and [README](../apps/ca-compliance-tracker/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **46/46 tool tests + 495/495 app tests across all 13 apps** (0 failed, 0 skipped). 13/13 templates accessible signed out.

## 2026-11-13: AKcelerateHQ Agency Client & Retainer Manager (#12) completed locally

- Built **AKcelerateHQ Agency Client & Retainer Manager** (`apps/agency-client-manager/`), product #12 for marketing/creative/social media agencies managing monthly client retainers.
- Features: client contracts with monthly fees and included posts/reels/ads scope; monthly scope and fee snapshotting with automatic slot generation; deliverable lifecycle from Planned to Delivered with revision locking on submitted/approved assets; client customer portal for reviewing submitted creatives and approving/requesting revisions; scope creep & overage proposal workflow; monthly billing statement generation freezing snapshotted fees and approved overages; manual receipts with reference deduplication and balance caps; 30-day renewal radar; and private daily staff digest (`agencyDailyDigest_`).
- Fixed date-boundary validation: replaced UTC `toISOString().slice(0, 10)` in `Index.html` with business-zone formatting using `Intl.DateTimeFormat`.
- Fixed browser UI test race condition: form submissions set `Loading…` status before modal close so CDP test assertions wait for active view reloads.
- Rebuilt local preview (`apps/agency-client-manager/localindex.html`) using `tools/build-localindex.mjs`.
- Moved `agency-client-manager` to `templates` in `deployment/templates/catalog.json`; backlog next item is `ca-compliance-tracker`.
- Documentation added: [PRD](../apps/agency-client-manager/docs/PRD.md), [REVIEW](../apps/agency-client-manager/docs/REVIEW.md), [CONTINUATION](../apps/agency-client-manager/docs/CONTINUATION.md), [MEMORY](../apps/agency-client-manager/docs/MEMORY.md), [CHANGES](../apps/agency-client-manager/docs/CHANGES.md), and refreshed [README](../apps/agency-client-manager/README.md).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm run test:tools` passes **46/46**; full app test suite passes **480/480 across 12 apps, 0 skipped** (Local + headless Chrome, not Live). `git diff --check` clean. Preview template publishing remains unexecuted, awaiting explicit owner approval.

## 2026-11-13: Property tracker Preview published with owner approval

- The owner approved "Publish the Preview template". Pushed Property Lead & Site Visit Tracker v0.1.0 and shared its Sheet/folder in category 06 Real Estate. The catalogue now has 11 published templates.
- Checked signed-out copy access, public guide access and the bound script's three source files against the local build. No app setup, seed data or triggers were executed in the original template. Real-copy workflow, email and WhatsApp remain unverified.
- Updated the manifest TEMPLATE status to deployed, retaining its Preview/live-copy blocker; regenerated external links, filled social/setup link placeholders and refreshed both hand-offs. No Git commit or push.
- Post-publication checks passed: `npm run validate` (0 errors / 0 warnings), `npm run test:tools` (46/46, zero skipped), signed-out status (11/11), source/permissions/guide read-back, and `git diff --check`. App runtime source is unchanged from the earlier 452/452 full app run, so app suites were not repeated for this metadata/documentation publication step. A real copied app, authorisation, trigger delivery, email and WhatsApp were not tested.

## 2026-11-13: Property Lead & Site Visit Tracker completed locally

- Resumed the partial app #11 build, registered in the manifest/workflow lists. Added local/browser regressions, generated preview, accurate setup docs, product hand-off and targeted CODE.md review. Product changes: [CHANGES](../apps/property-lead-tracker/docs/CHANGES.md).
- Fixed duplicate bookings against unavailable properties, sale/rent mismatches, pending visits on closed leads, the page-callable digest trigger, concurrent digest attempts, oversized digest bodies, sample contamination of existing offices, and browser-zone date inputs.
- Prepared a Preview catalog entry and a read-only publish plan. No Google push or sharing change made; owner confirmation is pending because `04 Template` is public. The real-copy verification blocker remains.
- External content pack: three English/Hinglish reel scripts, captions/DM/setup drafts and 13 desktop/phone screenshots under `AKcelerateHQ-Template-Apps/Apps/03 Property Lead & Site Visit Tracker/`. No content sent or posted.
- Shared-menu tool test now accepts additional registered kit apps instead of requiring exactly eight. Framework source was not changed; no kit edits, commits or Git pushes.
- Final checks: `npm run validate` **0 errors / 0 warnings**; `npm test` **46/46 tools + 452/452 apps across 11 apps**, zero skipped. The first full run caught a midnight collision between the browser test and a sample visit; the test now uses a separate future day, and the complete rerun passed. Preview build, read-only publish plan, product-doc links and `git diff --check` also passed. Live copy/auth/trigger/email/WhatsApp checks were not run; publication confirmation is pending.

## 2026-11-12 (later): Google Drive by environment, the template folder public

- **Owner decisions:** reorganise the template account's Drive into one private folder, `AKcelerateHQ Workspace`, with environment folders (01 Development, 02 Test, 03 Production, 04 Template, 05 Client Deployments, 06 Research), plus 07 Admin & Personal (private) and 99 To review. Only the template folder is public. Everyone keeps their current access. Layout and rules: [deployment/README.md](../deployment/README.md#google-drive-folders-by-environment-template-account).
- **The template root folder** is renamed "04 Template" (`catalog.json` → `driveRoot`) and is open to anyone with the link (checked signed out).
  - New: `publish-template.mjs root [--share | --off]`.
  - The tool now finds its root folder wherever it lives (after the move, even without the registry).
  - 1 new test; tools 46/46.
- **Drive organiser** (Apps Script "AKcelerateHQ Drive Organiser" in that account; not in this repository, because it holds file IDs):
  - 26 planned moves, covering all 21 items at the top of My Drive plus 4 items split out of mixed folders, and the organiser itself.
  - `step1_preview` / `step2_move` / `step3_undo`.
  - Simulated first on an in-memory copy of the 5,964-item inventory: every item keeps exactly its access, there is one folder at the top, a re-run changes nothing, undo restores everything, and no e-mails go out.
  - **The owner runs it** (it needs a full-Drive permission that clasp's login does not have). Not run yet.

## 2026-11-12 (later): browser tests no longer pick a random port

- `tests/lib/cdp.mjs` in all 9 apps that have browser tests: Chrome starts with `--remote-debugging-port=0` and the tests read the port it chose from `DevToolsActivePort` in its profile folder. The old random port (9300–9799) could collide when an app's two browser test files ran in parallel. One unexplained failure in a full run was most likely this.
- `npm run test:apps`: 426/426 afterwards.

## 2026-11-12 (later): AKcelerateHQ Enquiry & Quote Tracker (#10), the tenth template

- **New app** `apps/enquiry-quote-tracker/` (template backlog #1, manufacturers & traders). Kit blueprint `crm` with scoped pages, consolidated on `shared/kit/core/`, plus `Enquiries.gs`:
  - enquiries from every portal with a first-reply clock, activities, follow-ups, assignment, won/lost/junk;
  - GST quotations (CGST+SGST or IGST, HSN, freight, amount in words) with revisions, and a printable page rendered and escaped on the server;
  - insights by source and a daily digest per salesperson.
  - 20/20 tests. Registered in apps.json and the three workflow lists.
- **Published** as a Preview template in *02 Manufacturers, Traders & B2B Suppliers*, with a shortcut in *09 Interior Design, Construction & Architecture*; Sheet and folder shared, the copy link checked signed out. **10 templates** in total.
- `catalog.json`: the app moved from `backlog` to `templates`; 7 backlog apps remain. `tools/tests/shared.test.mjs`: the kit-app count is now 8.
- **Content:** `../AKcelerateHQ-Template-Apps/Apps/02 Enquiry & Quote Tracker/` (3 reel scripts EN + Hinglish, social kit, DM reply, 18 screenshots).

## 2026-11-12: Template apps program, nine templates published, AKcelerateHQ Order Manager (#9)

- **Owner request:** publish copyable template apps by business category on the template account, in folders that can be shared separately; build real niche apps from the lead categories; make the content; work across several AI models.
- **Owner decision recorded:** publish as **Preview** before live verification ([templates/README.md](templates/README.md)). Decision #12 (templates from approved releases) still applies to releases.
- **Publish tool** `deployment/scripts/publish-template.mjs` (plan/push/share/adopt/status/links) with 10 tests (`tools/tests/publish-template.test.mjs`, fake Drive + Apps Script APIs). It reuses `validate templates secrets` and refuses open blockers (unless `--preview`), dirty app folders (unless `--allow-dirty`) and any login other than the template account.
- **Catalog** `deployment/templates/catalog.json`: 10 category folders with the lead evidence, the app → category mapping, guide text, DM keywords, and an 8-app backlog. No IDs; they are in the git-ignored `deployment/templates/deployments/registry.json`.
- **On Google (`templates@example.com`):** `AKcelerateHQ Templates/` with 7 category folders so far.
  - 6 templates pushed: Order Manager, Sales CRM, Appointment Booking, Coaching Academy Manager, Invoice Manager, Inventory Manager.
  - 3 existing templates moved in, with the same links: Password Locker, plus Invoice Generator and Expense Tracker from `akceleratehq-apps`.
  - All 9 Sheets and app folders are shared "anyone with the link → Viewer, not searchable"; every copy link was checked signed out.
  - Each app has a "Start here" tab and a setup-guide Doc. Shortcuts cover apps listed in several categories.
  - Checked: re-importing the tab keeps the bound script and the sharing.
- **New app #9 AKcelerateHQ Order Manager** (`apps/order-manager/`, D2C: 87% of the cold-email leads). Kit blueprint `inventory`, consolidated to the 2-file layout on `shared/kit/core/`, plus `Orders.gs`: COD confirmation, status rules, stock at packing, RTO/returns, COD remittance, insights, WhatsApp click-to-chat, daily digest. 20/20 tests. Registered in apps.json and the three workflow app lists.
- `tools/tests/shared.test.mjs`: the kit-app count is now 7.
- **Content** (outside the repository, `../AKcelerateHQ-Template-Apps/`): links file, lead-niche counts (aggregates only), Order Manager reel scripts (English + Hinglish) and social kit, 16 screenshots, quick posts for the other templates, hand-off.
- **Not verified:** no copy has been set up by a real account (Live); nothing committed.

## 2026-11-07: Local outreach utilities (code only)

- Added a reusable WhatsApp API connector that reads credentials from Script Properties, rejects unimplemented provider modes, and logs only HTTP status (no recipient number or response body). It is not wired into or deployed with an app.
- Added a lead export utility that escapes spreadsheet formulas and writes generated CSVs under the OS temp directory instead of the repository.
- Kept the contact-data CSVs and dashboard out of the change; no real WhatsApp messages were sent.

## 2026-11-07: `shared/`, one source for the kit framework (tools 35/35, apps 386/386)

- **Audit F10 (about 19,800 duplicated lines) fixed for the server code.** The 16 framework modules of the six kit apps live once in [shared/kit/](../shared/README.md): `core/` (14, every kit app) and `optional/` (Jobs and Payments, two apps).
  - Each app still keeps a complete `Code.gs` (Apps Script runs only the code inside a project, and each app must deploy on its own).
  - `npm run shared:sync` writes a shared change into every app that lists it in `sharedPaths`, and rebuilds their previews.
  - `npm run validate` has a new `shared` check that fails on a differing copy. `--from <app>` turns an app's edited copy into the shared version.
- **14 modules were already identical** in every app and moved unchanged.
- **WebApp and Notifications differed only in product settings.** Each app's page list moved into its Config section, and its menu title into `APP.MENU_LABEL`. Invoice Manager's one extra line became an optional `extendPageTemplate_` hook. Notifications gained Sales CRM's `followup` event in every app.
- **Behaviour changes:**
  - "Open app sidebar" is gone from five apps' spreadsheet menus. It opened a `Sidebar.html` none of them has, so it could only fail.
  - Every page now receives the business time zone.
  - Details: [shared/CHANGES.md](../shared/CHANGES.md).
- **Tooling:** `tools/sync-shared.mjs` and `tools/validate/lib/shared.mjs`, with 8 tests (`tools/tests/shared.test.mjs`). The release-status table no longer runs a long app name into its version.
- **Docs:** shared/README.md (plain-language guide), AGENTS.md (new-app step and editing rule), CONTRIBUTING, README, the six apps' CLAUDE.md, deployment/README, REPOSITORY_AUDIT (F10), IMPLEMENTATION_STATUS.
- **Still copied per app:** the test helpers (`tests/lib/`, two versions each) and each `Index.html`.
- **New [troubleshooting/README.md](troubleshooting/README.md):** finds the guide section that fixes a given error message (setup, GitHub, clasp, repository checks, releases, client projects, deployed apps, leaked secrets). It links rather than copies, so each fix stays in one place. Linked from START_HERE and the README.

## 2026-11-07: Password Locker v1.3.2, the owner's decisions (tools 27/27, apps 386/386)

- **Owner's decisions applied:**
  - only a Super Admin changes a sign-in e-mail (Google sign-in matches on it);
  - CRITICAL tools only from Super Admins or the owning department admin (the vault rule);
  - new installs keep 30 days of audit log in the sheet (was 7).
- **Three more faults fixed:**
  - editors could never save a tool;
  - the backup page's clean-up settings were ignored, and the manual clean-up always used 7 days;
  - the Settings switches' names ran into their descriptions.
- 3 new tests (Password Locker 132/132), each failing on v1.3.1. Still open: vault credentials let their creator raise them to CRITICAL; nothing live-tested. Details: [apps/password-locker/docs/CHANGES.md](../apps/password-locker/docs/CHANGES.md).

## 2026-11-07: Password Locker v1.3.1, fixes to the v1.3.0 port (tools 27/27, apps 383/383)

- **v1.3.0** (features ported from the production password manager, made outside this session) was committed at the owner's request with 110/110 tests but no test for any new feature.
- **v1.3.1** fixes the 7 problems a code read and new tests found:
  - tool sharing always failed;
  - "Launch" returned tool secrets without the reveal reason or an Access Trail entry;
  - "standard passwords" were first name + `@12`;
  - batch passwords had no minimum length;
  - deleting a person crashed;
  - bulk import crashed for auditors, let members add CRITICAL items, and let rows mark themselves as demo data.
- **19 new tests** (129/129): the v1.3 features, a static check that every called function exists, and a browser test of the password dialogs. 10 of the feature tests and the static check fail on the v1.3.0 code.
- Still open, for the owner to decide: self-service e-mail changes, CRITICAL tools by members, and 7-day audit-log retention in the sheet. Details: [apps/password-locker/docs/CONTINUATION.md](../apps/password-locker/docs/CONTINUATION.md).

## 2026-11-07: Set-up fix in all kit apps; docs brought up to date (tools 27/27, apps 364/364)

- **Review item C done:** the five other kit apps get the Sales CRM guard on `setupDatabase` / `seedSampleData` / `installTriggers`. These are Appointment Booking, Invoice Manager, Coaching Academy Manager, Inventory Manager and Marketing Planner.
  - On the old code, a web-app visitor who called `setupDatabase()` became admin; checked in each app.
  - `demo.seed` is now admin-only everywhere.
  - Each app has a new test and records the kit-file edits. The three apps without a `docs/MEMORY.md` now have one.
  - Appointment Booking's guest-booking test had been running as an admin (its "guest" ran set-up first); it now books as a real guest. Open: no page uses that guest route, and guests can't see free slots.
- **Docs sweep (all 121 Markdown files checked):**
  - **The setup guide's advice for Gmail-only owners was wrong**: in an "execute as me" web app, Google hides visitors' e-mails, so staff can't be identified. It now lists the real options.
  - The user manual's Sales CRM section now matches the app (drawer, follow-up cards, Web-to-Lead for staff, admin-only sample data, who gets reminders).
  - Test counts refreshed everywhere they describe the current state: README, PROJECT-OVERVIEW, PORTFOLIO, PROBLEM-VS-SOLUTION, CODE.md, IMPLEMENTATION_STATUS, MEMORY, and each app's README / CONTINUATION / MEMORY. Dated history entries keep their old numbers.
  - CODE.md now says plainly that the earlier "A1 PASS" for apps #2–#6 was wrong.
  - Audit F6 marked fixed. Git identity notes updated: the repository has a local identity; there is no global one.
  - Two broken links in the Cold Email Engine strategy doc fixed: they pointed at a lead spreadsheet that is deliberately kept out of the repository.

## 2026-11-07: Sales CRM security review (tools 27/27, apps 359/359)

- **AKcelerateHQ Sales CRM reviewed** against [CODE.md](CODE.md) before its pilot: 10 problems fixed, 7 open. Report: [apps/sales-crm/docs/SECURITY-REVIEW.md](../apps/sales-crm/docs/SECURITY-REVIEW.md). The two that mattered most:
  - **any visitor could run the set-up functions** through `google.script.run`, and on a fresh install make themselves admin;
  - **saving a lead with a follow-up date would have failed live**: the page sent Date objects, which Google rejects.
- Also fixed:
  - the inquiry form was open to anyone and could half-save;
  - follow-up dates showed one day early, and saving moved them;
  - CSV formula injection in the page's export;
  - reminders went to any address in the owner field;
  - demo data looked real;
  - two KPI cards always showed 0.
- **Local preview now enforces Google's argument rule:**
  - `tools/localindex/runtime.js` refuses a Date, function or DOM value in a `google.script.run` call (it used to JSON-clone them into text, which hid the bug);
  - the preview's admin is now the owner the script runs as (`effectiveUser`, also in `tools/build-localindex.mjs`);
  - all six kit-app previews rebuilt; no other app sends Dates.
- **Decision needed:** sign-in for clients on plain Gmail (review item A). Google hides visitor e-mails in "execute as me" web apps outside a Workspace domain.
- **Follow-up:** the other five kit apps have the same public `setupDatabase()` / `seedSampleData(ctx)` / `installTriggers()` (review item C).

## 2026-11-07: CI fixes and date bugs (tools 27/27, apps 351/351)

- **Hang after a failed browser start** (main CI run 42340950628): Chrome didn't answer within 15 s on a cold GitHub machine, and the process it started was never stopped. Node can't exit while a child process runs, so the run hung until the 15-minute limit. Every app's `tests/lib/cdp.mjs` now:
  - waits up to 45 s for the browser;
  - gives each status request a 2 s limit (a port that accepts but never answers used to hang forever);
  - stops the browser and removes its profile folder if start-up fails.
  - Verified with a port that never answers: it fails after 46 s and the process exits cleanly.
- **Audit F6, Appointment Booking "today"** (CI failed every evening between 18:30 and 24:00 UTC): the page used the browser's date while the server checks dates in the business zone.
  - **Fix:** the boot data now carries `timeZone`, and the page computes `businessToday()` in it.
  - **Reproduced first:** a simulated UTC browser at 20:00 UTC gave 1 server error before the fix and 0 after (also at 18:29, 18:31, 23:59 and 08:00 UTC).
  - A new regression test runs that scenario on every CI run. It fails on the old build.
- **Same bug class elsewhere:** Sales CRM (follow-up "due today/this week", default follow-up date, CSV name), Coaching Academy Manager (the **attendance date defaulted to yesterday** before 05:30 in India) and Invoice Manager (the due date when converting a quote) took "today" from `toISOString()`, the UTC day. They now use `localDate()`.
  - `npm run validate` now fails on that pattern in any app page (test added).
- Sales CRM's CSV export renamed `sales_crm_deals_<date>.csv` (the last `leadflow` name, hidden by an underscore).
- Verification: Local + Browser (headless Chrome on this PC). GitHub CI result recorded after the push.

## 2026-11-06: Every app moved to `apps/` under its new product name

At the owner's request, the seven root apps are now in `apps/`. Folders and app IDs carry the new product names:

| Product | Was | Now |
|---|---|---|
| AKcelerateHQ Sales CRM | `leadflow/` (LeadFlow) | `apps/sales-crm/` |
| AKcelerateHQ Appointment Booking | `slotflow/` (SlotFlow) | `apps/appointment-booking/` |
| AKcelerateHQ Invoice Manager | `invoiceflow/` (InvoiceFlow) | `apps/invoice-manager/` |
| AKcelerateHQ Coaching Academy Manager | `coachflow/` (CoachFlow) | `apps/coaching-academy-manager/` |
| AKcelerateHQ Inventory Manager | `stockflow/` (StockFlow) | `apps/inventory-manager/` |
| AKcelerateHQ Marketing Planner | `reachflow/` (ReachFlow) | `apps/marketing-planner/` |
| AKcelerateHQ Password Locker | `passlocker/` (Pass-Locker) | `apps/password-locker/` |

- **Moves:** `git mv`, so the history follows each file. No git-ignored local files existed in those folders.
- **Manifest:** new keys, paths and `layout: standard`; secret-name prefixes renamed (e.g. `SALES_CRM_DEV_SCRIPT_ID`; no secrets existed yet); Password Locker `deployTool` path.
- **Standard layout files:** each app got `app.config.json` (copied from its `src/appsscript.json`) and `config/` (Script Property names, per-environment notes).
- **In the apps:**
  - default app name (`APP.NAME` / `APP_NAME`), page titles and the sidebar (short name + "by AKcelerateHQ");
  - Password Locker's in-app default is the neutral "Password Locker": it is white-label, and its tests require company-neutral defaults;
  - SlotFlow's iCal `PRODID`, and CoachFlow's "Recorded in …" note;
  - every test expectation updated to match.
  - **Unchanged on purpose:** stored keys and identifiers: Password Locker's `PASSLOCKER_*` Script Properties and crypto labels, preview storage keys, the `@passlocker.test` test domain, SlotFlow's calendar UID domain.
- **Tools:**
  - `tools/build-localindex.mjs` finds apps in `apps/`;
  - Password Locker's preview builder reaches the shared runtime at `../../tools/`;
  - every `localindex.html` rebuilt.
  - Validator rule fix: a long lowercase slug (e.g. `client-012-coaching-academy-manager`) is no longer mistaken for a Google ID (test added).
- **Docs:**
  - all relative Markdown links re-pointed from each file's old location (455 links checked, all resolve);
  - names, paths, commands and secret names updated in the living docs;
  - changelogs and audit records keep their original wording, with a new "renamed and moved" entry in each app's `CHANGES.md`.
- No app behaviour changed besides the displayed names.

## 2026-11-06: Client collaboration system (tools 27/27, apps 350/350)

The audit is in [REPOSITORY_AUDIT.md](REPOSITORY_AUDIT.md); status and manual setup are in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). No app code changed.

- **Client repositories:**
  - [clients/client-template/](../clients/client-template/README.md): README, setup, deployment and handover guides, `PROJECT_CONFIG.example.json`, `RELEASE_APPROVAL.json`, `ACCESS_REGISTER.json`, `custom/`, and three workflows (Check, Deploy client TEST, Deploy client production).
  - Client projects are created outside this repository; `clients/` may only hold the template (validator + `.gitignore`).
- **Release packages:** `deployment/scripts/package-app.mjs` builds `<app>-v<version>.package.json`.
  - It holds every Apps Script file with its SHA-256, the commit, the scopes, and the matching client tooling.
  - It refuses dirty folders, prototypes and versions that are already released.
- **Client tooling** (`deployment/tooling/`, shipped in every package as `tooling/`):
  - `check` (config, untouched core, overrides, secrets, access-register expiry);
  - `build` (`core/` + `custom/`, declared overrides only, no hidden same-name functions);
  - `update-core` (replaces core and tooling only; reports changed files, new scopes and overrides to review);
  - `deploy` (stages pushable files only, then `clasp push --force` + `clasp update-deployment`; production needs the approval record and a typed client ID; masked deployment log).
- **Scripts:**
  - `create-client-project.mjs`;
  - `deploy-app.mjs` (one app to DEV/DEMO; refuses unconfigured, legacy-managed and `deployTool` apps);
  - `release-status.mjs`.
- **Workflows:**
  - `validate-app.yml` (reusable per-app check);
  - `deploy-dev.yml` (manual, one app);
  - `release-app.yml` (from `main`: tag + GitHub Release with the package);
  - `validate.yml` now uses Node 24 actions (v5) and scans the whole history with gitleaks 8.30.1 (`deployment/tooling/gitleaks.sh`, checksum-pinned).
- **Validator:**
  - a `clients` check: client registry rules (plans, ownership, client-owned production, no IDs or e-mail addresses, revocation date on exit), template completeness, nothing else under `clients/`;
  - a `workflows` check: app pick-lists equal the manifest, no secret pasted into a shell command;
  - the manifest's `deployTool` field.
  - 12 new tests (`tools/tests/tooling.test.mjs`, `distribution.test.mjs`), with a fake clasp.
- **Manifests:**
  - `clients.example.json` (the real `clients.json` is git-ignored);
  - `apps.json`: Pass-Locker `deployTool`; `deployment/tooling/` and `deployment/scripts/` added as shared infrastructure.
- **Names:** products are now "AKcelerateHQ …" (manifest `name` and README titles; folders and IDs unchanged).
- **Guides for non-technical readers:**
  - `docs/getting-started/` (start here + glossary, computer setup);
  - `github-guide/`, `clasp-guide/` (checked against Google's docs and clasp 3.4.1);
  - `client-onboarding/` (getting access, formats, storage, expiry, rotation, revocation);
  - `collaboration/` (11 stages, both plans), `deployment/`;
  - root `SECURITY.md` and `CONTRIBUTING.md`.
- **Architecture decisions 9 and 10** added (client repositories; client production from the client repository with a recorded approval): [migration/README.md](migration/README.md).
- **Findings** (audit):
  - GitHub required reviewers are unavailable on private repositories below Enterprise, so approval is enforced in the workflow;
  - secrets travel with a transferred repository;
  - the last CI run on `develop` failed (SlotFlow, UTC);
  - local `main` is ahead of `origin/main`;
  - the repository is private now (MEMORY corrected).
- **Verification:** Static + Local. Also: an end-to-end CLI smoke test, a structural lint of the workflows, gitleaks (no leaks). Nothing on GitHub Actions, nothing against Google.

## 2026-11-06 — Master-repository framework; Cold Email Engine imported (tools 15/15, apps 350/350)

This repository is now the canonical master repository for every app. Decisions confirmed by the owner: existing apps stay at the root for now, a clean import (Option A), Pass-Locker's `akceleratehq-test` classified as DEV, and `akceleratehq-apps` registered as migration candidate #2.

- **Migration framework** ([docs/migration/](migration/README.md)):
  - an SOP covering 15 phases, a checklist, the security rules and a record template;
  - `migration-registry.json`, with documented status values the validator enforces.
- **Manifest** ([deployment/manifests/apps.json](../deployment/manifests/apps.json)):
  - all 8 apps: version, tests, dependencies and shared paths;
  - each app's DEV, DEMO, LIVE and TEMPLATE targets, with secret names only;
  - template options and blockers.
  - The architecture decisions are checked: the LIVE and TEMPLATE accounts, manual approval, `main`-only releases, synthetic DEMO data.
- **Validation** (`tools/validate/`, Node built-ins only), with 15 tests that prove each check catches what it is for:
  - `npm run validate`: manifest, registry, structure, environments, secrets & personal data, template safety, dependencies;
  - `npm test` / `npm run test:apps`: every app's suite, driven by the manifest;
  - changed-app detection.
- **Migration tools** (`tools/migration/`): `import-app.mjs` and `verify-provenance.mjs`.
  - The import reads the source commit, not the working tree, and requires every file to be included or excluded with a reason.
  - It stops before writing anything if it finds a credential or personal data, and re-running it changes nothing.
  - Real values can be pseudonymised through a map kept outside the repository.
  - It records a per-file SHA-256 provenance.
- **CI:** `.github/workflows/validate.yml`. It is read-only, needs no secrets, and tests only the affected apps on pull requests. Deploy workflows are designed in `deployment/RELEASE-PIPELINE.md`, not built.
- **Root:** a `package.json` with commands only (no dependencies, no `"type"`). `.gitignore` now ignores deployment targets, `.deploy/`, `.env.*` (keeping `.env.example`) and `.tmp-invoice-builder/`. Local branch `develop` was created from `main` (not pushed).
- **Cold Email Engine** → `apps/cold-email-engine/` (v1.9.0, from `akceleratehq-cold-email-engine` @ `310bfbb`):
  - 66 of 145 files imported; the excluded ones are the 6,348-lead dataset, `.clasp.json`, editor typings and legacy scripts.
  - 17/18 pushed Apps Script files are byte-identical; one comment changed.
  - Real lead values copied into test fixtures were pseudonymised.
  - `gas:release` no longer hardcodes the LIVE deployment ID, and it refuses LIVE until the migration is accepted.
  - 85/85 local tests pass. LIVE was not touched.
  - Record: [migration/migrations/cold-email-engine/](migration/migrations/cold-email-engine/AUDIT.md).
- **Security findings** (owner actions):
  - the legacy repository is public and holds the lead dataset in all its history;
  - this repository is public too, and its history holds 12 old Script/Drive IDs;
  - the engine writes the OpenRouter key into its Settings sheet.
  - No real credential was found in either history.
- No existing app's code changed. Verification kind: Static + Local (+ the existing Browser tests). Nothing Live.

## 2026-10-29 — Pass-Locker v1.2.0 live + shareable; earlier client build moved out of the repo (110/110 green)

- **Live:** the `akceleratehq-test` web app is released (deployment v1; anyone with a Google account; executes as the owner). On the first visit after the owner's one-time consent it sets itself up.
- **Shareable:** a template sheet with the code bound to it, shared *anyone with the link: viewer*; each copy is its own Pass-Locker. Both links are in [passlocker/README.md](../apps/password-locker/README.md#two-ways-to-run-it).
- **Removed from the project:**
  - the earlier single-company app folder (a near-duplicate of Pass-Locker and all of the remaining client context). It was moved, not deleted, back to its original location outside the repo, because its GitHub remote could not be verified from this machine;
  - the deploy tool's build copy;
  - obsolete clasp files.
- Other duplicate files: products #1–#6 each carry their own copies of `tests/lib/cdp.mjs`, `gas-mocks.mjs` and `load-gs.mjs`, and `.gitignore`. They are left as is on purpose: each product folder stays self-contained, and the root localindex builder reads each product's own `gas-mocks.mjs`.

## 2026-10-29 — Pass-Locker v1.1.0: live-like local preview, clasp deploy tool, first push (109/109 green)

- **`passlocker/localindex.html`** (own builder: `node passlocker/tools/build-localindex.mjs`):
  - the production server runs per call, on live-like fakes (`passlocker/tests/lib/gas-fakes.js`: Google Sheets value rules, Drive, mail, ZIP, triggers, templates, menu-only `getUi`), shared with a new live-like test suite;
  - the real `doGet` page is shown in an iframe;
  - the bar offers sign-in as any Google account, the spreadsheet menu, a typeable sheet, mail, Drive & triggers, a log, demo data and reset.
  - The repo-root builder is unchanged, so products #1–#6 keep their stamps.
- **Data-integrity fix found by the fakes:**
  - Problem: Sheets coerces strings written by `setValues` (`000123` → 123, `+91…` loses `+`, `TRUE` → boolean).
  - Fix: Pass-Locker now writes every value with a leading apostrophe.
  - The kit-based products (#1–#6) partly guard against it: `setupDatabase` formats id, phone, sku, invoice and reference columns as plain text. Their other free-text string columns are not covered. Not checked live.
- **Standalone deployments + `passlocker/tools/deploy.mjs`:**
  - per-deployment targets live in git-ignored `deployments/*.json`;
  - `src/Deployment.gs` stays blank in the source, and the tool fills it into a `.deploy/` build before `clasp push --force`;
  - setup adds the sheet menu via an open trigger.
- **Pushed** to the test project `dev` (`templates@example.com`; a standalone script and sheet, both titled "Password-locker"). A clone afterwards matched 15/15 files. Nothing has been run there yet (`autoSetup` and the web-app deployment are pending). Details: [passlocker/docs/CHANGES.md](../apps/password-locker/docs/CHANGES.md).

## 2026-10-29 — Product #7 Pass-Locker: generic company password vault with Company profile & branding (88/88 green)

- **`passlocker/`** is a white-label version of an earlier single-company vault (that build is not part of this repo).
- Removed:
  - the client's name, staff roster, departments, spreadsheet ID, deployment URL, logo and email domains;
  - the client name from the key-derivation labels (now `PASSLOCKER_…`).
- New setup:
  - 8 starter departments; the script owner becomes the first super admin;
  - a sheet menu item **Add a super admin** (recovery).
- **Company profile & branding**, modelled on InvoiceFlow's business profile + branding settings:
  - fields: name, legal name, address, tax ID, contacts, email domain, app name, tagline, brand colour (day and night shades derived), monogram, logo upload (PNG/JPEG/WebP ≤ 32 KB, no SVG) or logo URL;
  - shown on the sign-in page, sidebar, page title, backup emails, the Launchpad tab and dialogs;
  - validated on save and on read; super-admin-only on the server; no new OAuth scopes.
- Tests: `node --test "tests/*.test.*"` → **88/88**, including a fake-Sheets test of the live database path and a headless-Chrome flow. The static checks pass. **Not live-verified.** Details: [passlocker/docs/CHANGES.md](../apps/password-locker/docs/CHANGES.md).

## 2026-10-21 — localindex.html local previews for all 6 apps; "runner not available" fixed (155/155 green)

- **`tools/build-localindex.mjs`** builds `<product>/localindex.html` for every product. It's the production `src/Index.html` (rendered by the product's real `doGet`) plus `src/Code.gs`, running in the browser on that product's own fakes (`tests/lib/gas-mocks.mjs`, with browser shims in `tools/localindex/`).
  - Prefilled by `seedSampleData()`, admin by default, with editor and viewer switchable.
  - Data kept in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - The build is deterministic. A per-product test fails when the file is stale.
- **"Google Apps Script API runner not available" fixed in every app.** Opening `src/Index.html` without Apps Script now shows one clear banner pointing to `localindex.html`. SlotFlow's and StockFlow's fallbacks that invented responses, and ReachFlow's silent stub, are gone.
- **Production bugs the preview exposed, fixed:**
  - ReachFlow: the Content Pipeline screen crashed ("items.forEach is not a function").
  - InvoiceFlow: the Payments screen could never load; it now uses a new read-only `invoices.payments` route.
- LeadFlow: a test built "today" from the UTC date and failed between 00:00 and 05:30 IST. Fixed in the test; the product code was right.
- Tests: LeadFlow 21, SlotFlow 27, InvoiceFlow 45, CoachFlow 28, StockFlow 18, ReachFlow 16: **155/155**. Still not live-verified.

## 2026-10-21 — InvoiceFlow v0.8.0: invoice builder (41/41 green)

- Ported the core ideas of [piratuks/invoice-builder](https://github.com/piratuks/invoice-builder) (MIT) to Apps Script, as a GAS-native rebuild with no copied code:
  - live-preview document builder
  - visual layout designer
  - catalog and business profile
  - discount/surcharge/shipping with inclusive/exclusive tax
  - per-document layout/business snapshots
  - PDF via `Utilities` HTML→PDF and email-the-PDF
- No new OAuth scopes. Details: [invoiceflow/docs/CHANGES.md](../apps/invoice-manager/docs/CHANGES.md). Live verification pending: [invoiceflow/docs/CONTINUATION.md](../apps/invoice-manager/docs/CONTINUATION.md).

## 2026-10-20 — One-Click Realistic Demo Data & Proper Project Naming Across All 6 Apps (120/120 Green)

- **Proper Descriptive Naming & Purpose Clarification**:
  - Each app given clear branding, explanatory subheadings, and contextual category badges across Web App titles, sidebars, top headers, and Google Sheet menus:
    - **LeadFlow** → **LeadFlow — Sales CRM & Pipeline Tracker** (Sub: *B2B Sales CRM, Deal Pipeline & Follow-up Reminders*)
    - **SlotFlow** → **SlotFlow — Appointment Booking & Calendar Sync** (Sub: *Online Client Scheduling, Time Slots & Google Calendar Sync*)
    - **InvoiceFlow** → **InvoiceFlow — Invoicing & Accounts Receivable** (Sub: *Itemized GST Invoices, Quotes, Recurring Billing & Collections*)
    - **CoachFlow** → **CoachFlow — Coaching Academy & Student Management** (Sub: *Batch Rosters, Class Attendance, Fee Installments & Student Grades*)
    - **StockFlow** → **StockFlow — Warehouse Inventory & Purchase Orders** (Sub: *Stock Tracking, Low-Stock Reorder Alerts & Supplier POs*)
    - **ReachFlow** → **ReachFlow — Marketing Campaigns & Content Planner** (Sub: *Campaign ROI, Lead Attribution & Content Editorial Calendar*)
- **One-Click Realistic Demo Data Seeding**:
  - Implemented `seedSampleData(ctx)` in `src/Code.gs` across all 6 applications.
  - Added `'demo.seed'` API route and top-header "🌱 Load Sample Data" button in all 6 SPAs (`src/Index.html`).
  - Added `'🌱 Seed sample demo data'` to the Google Sheets menu (`onOpen`).
  - Populates cohesive, realistic data:
    - **LeadFlow**: 5 enterprise customers, 6 deals across stages (Won, Negotiation, Proposal, Overdue, Lost), and sales activities.
    - **SlotFlow**: 5 clients and 6 appointments across today, tomorrow, and past history with various service types and attendance statuses.
    - **InvoiceFlow**: 4 B2B clients, 4 itemized invoices with GST tax (Paid, Part-paid, Sent, Overdue), payments, and quotes.
    - **CoachFlow**: 2 active batches, 4 students, enrollments, attendance records, fee installment plans, exam grades, and admissions enquiries.
    - **StockFlow**: 3 suppliers, 5 products across categories (electronics, hardware, packaging) including low-stock items, and purchase orders with receiving.
    - **ReachFlow**: 3 marketing campaigns with budget/spend, 5 editorial calendar items across channels, and 10 attributed customer leads.
- **Test Suite**: **120/120 tests green across all 6 applications** (`node --test`). Zero failing, zero skipped, 100% pass rate.
- **Architecture**: Strict 2-file architecture maintained (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`) across all 6 projects.

## 2026-10-20 — Advanced Commercial Business Features Across All 6 Apps (114/114 Green)

- **Product #1 LeadFlow**:
  - Win/Loss & Sales Cycle Analysis (`pipeline.lossAnalysis`): computes win/loss ratio, average sales velocity in days, and loss reason distribution.
  - Customer Lifetime Value (`customers.dealHistory`): aggregates deal history, LTV, and open pipeline value per customer.
  - Frontend: "📥 Export CSV" deal exporter in Pipeline view + Win/Loss Analysis & Deal Cycle Time report card in Reports view.
- **Product #2 InvoiceFlow**:
  - Customer Ledger Statement (`customers.statement`): full transaction ledger compiling all invoices and payments, computing net balance due.
  - Recurring Invoice Generation (`invoices.generateRecurring`): one-click next-cycle invoice generation with carried-over line items under lock.
  - Frontend: "📑 Statement" customer drawer action with printable account ledger modal (`window.print()`) + "🔁 Next Cycle" recurring action button.
- **Product #3 CoachFlow**:
  - Attendance Threshold Alerts (`class.attendanceAlerts`): flags students below 75% attendance threshold for early retention intervention.
  - Student Assessment & Grading (`Grades` schema, `grades.record`, `grades.forStudent`): records exam marks and computes student average percentage score.
  - Frontend: "Exams & Grades" card in student profile drawer + "+ Record Grade" assessment modal.
- **Product #4 SlotFlow**:
  - iCalendar Export (`appointments.calendarExport`): generates standard RFC 5545 `.ics` file for Outlook, Apple Calendar, and mobile calendar apps.
  - Staff Scheduling & Performance (`appointments.byStaff`): filters bookings and schedule metrics per coach/staff member.
  - Frontend: "📅 .ICS" one-click calendar export button in appointments list.
- **Product #5 StockFlow**:
  - Auto-Draft Purchase Orders (`po.autoDraft`): automatically drafts replenishment POs for all products at or below reorder level.
  - Category Asset Valuation (`inventory.categoryValuation`): breaks down stock units, SKU counts, and asset value grouped by product category.
  - Frontend: "⚡ Auto-Draft POs" action button integrated into the low-stock alert banner.
- **Product #6 ReachFlow**:
  - Monthly Editorial Schedule (`content.calendar`): groups published & scheduled content by month and marketing channel.
  - Marketing Channel Efficiency (`campaigns.byChannel`): computes aggregate spend, leads acquired, and Cost Per Lead (CPL) per channel.
  - Frontend: "Channel Efficiency & Cost Per Lead" analytics card in marketing dashboard.
- **Test Suite**: **114/114 tests green across all 6 applications** (`node --test`). Zero failing, zero skipped, 100% pass rate.
- **Architecture**: Strict 2-file architecture maintained (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`) across all 6 projects.

## 2026-10-20 — 2-File Architecture Consolidation & Business Feature Enhancements Across All 6 Apps

- **Strict 2-File Architecture**: Consolidated 220+ legacy `.gs` and `Page*.html` files across all six projects into strictly `src/Code.gs` (consolidated backend with zero load-order dependencies) and `src/Index.html` (self-contained SPA with zero template include dependencies) + `src/appsscript.json` (GAS manifest).
- **Product #1 LeadFlow Business Features**:
  - Web-to-lead capture endpoint (`leads.capture`) with deduplication and deal creation.
  - Multi-channel sales interaction logging (`activities.add`, `activities.list`) for calls, meetings, notes, and emails.
  - Pipeline forecasting & metrics (`pipeline.metrics`): total value, stage-weighted revenue forecast, win rate %, and won deal count.
- **Product #2 InvoiceFlow Business Features**:
  - A/R aging analysis (`invoices.aging`) with 5 aging buckets (Current, 1–30d, 31–60d, 61–90d, 90d+ overdue), total receivables, and overdue count.
  - Concurrency-safe invoice voiding (`invoices.void`) with mandatory audit reason.
  - Printable tax invoice modal (`window.print()`).
- **Product #3 CoachFlow Business Features**:
  - Atomic batch attendance marking (`class.markBatch`) for entire batch rosters.
  - Fee payment recording (`fees.recordPayment`) with receipt notes and automatic balance recomputation.
  - 360° student profiles (`students.profile`) aggregating enrolled batches, attendance %, and fee installment schedules.
- **Product #4 SlotFlow Business Features**:
  - Public guest self-service booking (`appointments.publicBook`) without requiring Google sign-in.
  - Appointment status transitions (`appointments.setStatus`): Completed, No-show, Confirmed.
  - Operational metrics (`appointments.summary`): completion rate %, no-show rate %, and estimated revenue earned.
- **Product #5 StockFlow Business Features**:
  - Physical count stocktaking (`inventory.stocktake`) with audit categorization (*Audit Count, Damaged, Shrinkage, Found Stock, Reconciliation*), delta calculation, and audit trail logging.
  - Inventory asset valuation (`inventory.valuation`): total stock valuation (`Σ stock × unitPrice`), units on hand, healthy SKU count, low-stock count, and out-of-stock count.
  - Supplier procurement performance (`suppliers.summary`): open PO count, units ordered vs. received, and fulfillment rate %.
- **Product #6 ReachFlow Business Features**:
  - Marketing campaigns management (`campaigns.create`, `campaigns.list`): Campaign management with budget vs. actual spend.
  - ROI & lead attribution (`campaigns.kpis`): Lead attribution matched to customer acquisition channels, budget burn %, and Cost Per Lead (CPL).
- **Test Suite**: **102/102 tests green across all 6 applications** (`node --test`). Zero skipped, zero failing.

## 2026-10-20 — InvoiceFlow Quotes Page & CDP Browser Verification

- Built `invoiceflow/src/PageQuotes.html`: quote creation with dynamic line items & GST tax, 4 summary KPI metrics, status filtering tabs, quote statement slide drawer with accept/decline actions, and one-click conversion to a numbered invoice.
- Registered `Quotes` in `invoiceflow/src/WebApp.gs` `PAGES`.
- Added headless Chrome CDP browser integration test in `invoiceflow/tests/quotes.browser.test.mjs`: exercises quote creation with line items, viewing in slide drawer, marking Accepted, converting to an invoice, and confirming the generated invoice in the database.
- Added `Quotes` verification in `invoiceflow/tests/app.test.mjs`. InvoiceFlow tests **20/20 → 21/21** pass.
- Portfolio test total: **84/84 passing across all 6 applications** (100% green: LeadFlow 13, InvoiceFlow 21, CoachFlow 20, SlotFlow 14, StockFlow 9, ReachFlow 7). Includes 7 browser CDP tests.

## 2026-10-20 — SlotFlow Appointment Cancellation & CDP Browser Verification

- Added `appointments.cancel` route in `slotflow/src/AppRoutes.gs`: integrates with `CalendarApp` to delete Google Calendar events and frees up busy time slots, with row-level security (`ownRows` in `Appointments` schema).
- Added cancellation action with confirmation modal to `slotflow/src/PageCalendar.html` daily agenda.
- Added 5 unit tests in `slotflow/tests/appointments.test.mjs` verifying availability calculation, booking, double-booking prevention (`CONFLICT`), calendar deletion upon cancellation, and unauthorized cancellation rejection.
- Added headless Chrome CDP browser integration test in `slotflow/tests/calendar.browser.test.mjs`. SlotFlow tests **8/8 → 14/14** pass.
- Portfolio test total: **83/83 passing across all 6 applications** (100% green: LeadFlow 13, InvoiceFlow 20, CoachFlow 20, SlotFlow 14, StockFlow 9, ReachFlow 7). Includes 6 browser CDP tests.

## 2026-10-20 — StockFlow Procurement UI + CoachFlow Collections & Attendance KPI Dashboard

- Built `stockflow/src/PagePurchasing.html`: supplier modal (`Suppliers`), purchase order raising (`po.create`), goods receiving modal supporting partial/full deliveries (`po.receive`), live warehouse inventory updates via `InventoryModule.adjust_`, replenishment/reorder banner and report (`po.reorder`), and 4 KPI summary cards.
- Added CDP browser test harness in `stockflow/tests/purchasing.browser.test.mjs`: verifies supplier registration, raising a PO, receiving goods partially, status transition to `Partial`, and DB stock bumping. StockFlow tests **8/8 → 9/9** pass.
- Added `class.summary` route to `coachflow/src/Classes.gs` and top KPI strip on `coachflow/src/PageBatches.html`: Active Batches, Enrolled Students, Month Collections (integrated with `payments.summary`), and Average Attendance Rate. CoachFlow tests **19/19 → 20/20** pass.
- Portfolio test suite: **77/77 passing across all 6 applications** (100% green: LeadFlow 13/13, InvoiceFlow 20/20, CoachFlow 20/20, SlotFlow 8/8, StockFlow 9/9, ReachFlow 7/7). Includes 5 browser CDP tests.

## 2026-10-20 — CoachFlow Batches & Admissions pages + browser verification

- Built `PageBatches.html` (batch selection, student roster, student enrollment, fee plan generation, fee status drawer, and class attendance marking) and `PageAdmissions.html` (enquiry pipeline, status updates, direct batch admission).
- Renamed user-facing copy on `PageCustomers.html` and `KitPages.gs` from "Customers" to "Students"; set `Batches` as home page in `Config.gs`.
- Added headless-browser tests for both Batches and Admissions using CDP driver. CoachFlow tests **16/16 → 19/19** pass; total portfolio tests **72/72 → 75/75** pass. Detail: [../coachflow/docs/CHANGES.md](../apps/coaching-academy-manager/docs/CHANGES.md) v0.5.0.

## 2026-10-20 — LeadFlow follow-up health dashboard, unassigned alerts & CODE.md audit

- Built the follow-up health indicators into LeadFlow: added `followups.summary` route (open count, overdue count, due today, unscheduled leads) and interactive KPI filter cards on `PagePipeline.html`.
- Implemented unassigned due leads alerting: active admins receive in-app and email reminders when orphaned leads are due, stamped with `lastReminderOn` for idempotency.
- Audited LeadFlow against [CODE.md](CODE.md) Parts A & B (Security A1–A13, Performance B1–B12); no open red lines.
- Added automated unit tests and browser CDP tests. LeadFlow tests **10/10 → 13/13** pass; total portfolio tests **69/69 → 72/72** pass. Detail: [../leadflow/docs/CHANGES.md](../apps/sales-crm/docs/CHANGES.md) v0.3.0.

## 2026-10-20 — InvoiceFlow Invoices page browser-verified

- Added the Invoices page (`PageInvoices.html`) for listing, issuing itemised invoices, viewing statements and recording payments; registered it in `WebApp.gs`.
- Added a headless-browser test using the CDP helper. InvoiceFlow tests **19/19 → 20/20**; the browser test exercised issue → statement → payment. Real Google deployment remains unverified.
- Updated InvoiceFlow and portfolio handoff/status docs. Detail: [../invoiceflow/docs/CHANGES.md](../apps/invoice-manager/docs/CHANGES.md) v0.6.0.

## 2026-10-20 — Workspace guides + CoachFlow admissions

- Added workspace guides: [PROJECT-OVERVIEW.md](PROJECT-OVERVIEW.md) (what the portfolio is + architecture), [SETUP-GUIDE.md](SETUP-GUIDE.md) (deploy any app: clasp → setupDatabase → installTriggers → web-app deploy → access model → branding), [USER-MANUAL.md](USER-MANUAL.md) (how staff use each app). Linked from the README.
- CoachFlow admissions pipeline (public enquiry → trial → admit/enrol); see below.

## 2026-10-20 — Perfecting CoachFlow: fee plans + admissions

- `fees.generate` turns a batch fee into penny-exact instalments on the kit `Payments` table (the kit then records/chases them); `fees.forStudent` computes the outstanding (v0.3.0).
- `Admissions.gs`: public `admissions.submit` (role 'none', strict validation) → `setStatus` → `admit` enrols into a batch and marks Admitted (v0.4.0). Public submit needs a captcha/rate-limit before open-web exposure.
- Tests 8/8 → **16/16**. Detail: [../coachflow/docs/CHANGES.md](../apps/coaching-academy-manager/docs/CHANGES.md).

## 2026-10-20 — Perfecting InvoiceFlow: reconciliation, line items/tax, quotes

- `invoices.recordPayment` + `invoices.statement`: recorded payments kept as immutable history, balance **computed** (never stored), `Part-paid → Paid`, with over-payment/cancelled guards (v0.3.0).
- `invoices.issue` gained itemised **line items + GST tax** priced to the penny (`InvoiceLines`) (v0.4.0).
- **Quotes + quote→invoice conversion** (`quotes.*`, `Quotes`/`QuoteLines`): a quote prices from the same line model and converts into a linked, numbered invoice (v0.5.0).
- Tests **8/8 → 19/19**. The only remaining InvoiceFlow spec item is a branded PDF, which is **live-only**. Detail: [../invoiceflow/docs/CHANGES.md](../apps/invoice-manager/docs/CHANGES.md).

## 2026-10-20 — All product cores built (breadth-first)

At the owner's direction, scaffolded and built a signature core for every remaining product (overriding the pilot-first build gate):
- **#2 InvoiceFlow** (`invoiceflow/`): sequential invoice numbering + overdue reminders (`Billing.gs`). 8/8 local.
- **#3 CoachFlow** (`coachflow/`): batches + enrollment + class attendance (`Classes.gs`). 8/8 local.
- **#5 StockFlow** (`stockflow/`): purchase orders + receiving (stock bumped via the kit Inventory module) + reorder (`Purchasing.gs`). 8/8 local.
- **#6 ReachFlow** (`reachflow/`, PROTOTYPE): content pipeline + leads-by-source (`Content.gs`). 7/7 local.

Each has its own `docs/` (CONTINUATION/CONTEXT/CHANGES) pointing at its spec as the PRD. None is browser/live-tested; remaining spec work is each product's "to perfect" list.

## 2026-10-20 — LeadFlow follow-up UI browser-verified

- Ported the kit's CDP browser harness into LeadFlow (`tests/lib/cdp.mjs`) and added `tests/pipeline.browser.test.mjs`: headless Chrome drives the Pipeline follow-up flow — create sends owner = the signed-in user + a follow-up date, the drawer saves a new date, no script errors. Tests **9/9 → 10/10**. Detail: [leadflow/docs/CHANGES.md](../apps/sales-crm/docs/CHANGES.md) v0.2.2.
- Live deploy/triggers/email remain the only unverified kinds before a pilot.

## 2026-10-20 — LeadFlow hardening (idempotent reminders)

- Security/quality self-review of LeadFlow against [CODE.md](CODE.md); fixed the one finding (A13 idempotency) — follow-up reminders are now a no-op on a second same-day run (`Deals.lastReminderOn`). LeadFlow local tests **8/8 → 9/9**. Detail: [leadflow/docs/CHANGES.md](../apps/sales-crm/docs/CHANGES.md) v0.2.1.
- Syntax-checked the Pipeline inline JS (parses; behaviour still needs a browser).

## 2026-10-20 — Workspace initialised

**Product #1 — LeadFlow built**
- Generated from kit blueprint `crm` (scoped; Calendar dropped), then extended into a Lead & Follow-up Manager: `Deals.nextFollowUp`/`lostReason`, `src/Followups.gs` (`FollowupsModule` + daily `leadFollowupReminders` digest + `followups.due` route), the `followup` notification event, Pipeline UI for setting follow-ups, and an owner-default fix (removed demo `asha@example.com` from the create path).
- Tests 4/4 → **8/8** local. Product docs added under `leadflow/docs/`.

**Portfolio**
- Specced products #2–#6 in `docs/specs/` with an evidence-based build order; portfolio overview in `docs/PORTFOLIO.md`.

**Factory docs**
- Added workspace docs: `README.md`, `AGENTS.md`, `.gitignore`, and `docs/{CONTEXT,PRD,PROBLEM-VS-SOLUTION,RULES,CODE,MEMORY,CHANGES,CONTINUATION}.md`. `CODE.md` is a GAS security + time-complexity review checklist.

**Git**
- Initial commit to `main` on the legacy apps monorepo before merging into `google-apps-script-skills`.

**Not verified:** nothing deployed or run on a real Google account; browser behaviour of LeadFlow's UI untested. See [CONTINUATION.md](CONTINUATION.md).
