# CONTINUATION — AKcelerateHQ apps workspace (hand-off)

Factory-level hand-off: where the whole workspace stands and what's next. Each product also has its own (e.g. [apps/sales-crm/docs/CONTINUATION.md](../apps/sales-crm/docs/CONTINUATION.md), which has AKcelerateHQ Sales CRM's live-verification checklist). Rewrite the state/next sections at each checkpoint.

## Resume prompt

```text
Continue AKcelerateHQ's app work in `apps/` (inside `google-apps-script-skills`). You have no memory of earlier
sessions. First follow docs/agents/SESSION-PROTOCOL.md: docs/agents/WORKING-NOW.md holds the task
in flight (the user switches accounts and AI tools mid-task) and `git status` its half-done edits.
Then read, in order: docs/CONTINUATION.md, README.md, AGENTS.md, docs/RULES.md,
docs/CODE.md, docs/MEMORY.md, docs/PORTFOLIO.md. The reusable kit lives alongside apps/ at the repo
root (`skills/`, `templates/`, `tools/`). "tests pass" means local-on-fakes
unless stated; nothing is live-verified yet. Verify current state before building:
npm run validate ; npm test  (expect 0 errors; tools and apps suites green across 32 apps). Then continue from the latest checkpoint below.
Every app lives in apps/<app-id>/ (sales-crm, appointment-booking, invoice-manager, coaching-academy-manager,
inventory-manager, order-manager, enquiry-quote-tracker, property-lead-tracker, agency-client-manager, ca-compliance-tracker, recruitment-pipeline, interior-project-tracker, travel-booking-tracker, membership-manager, clinic-patient-manager, logistics-dispatch-tracker, salon-spa-manager, car-service-manager, equipment-rental-tracker, legal-case-manager, photo-studio-manager, catering-event-manager, jewellery-order-tracker, construction-billing-tracker, insurance-policy-manager, tenant-lease-manager, solar-installation-tracker, security-staffing-manager, coworking-space-manager, marketing-planner, password-locker, cold-email-engine). Product names are "AKcelerateHQ <what it does>".
Template apps (copyable, by business category, for the template account): docs/templates/README.md
(external exports go to optional sibling folder `../AKcelerateHQ-Template-Apps/`). One app per session.
Client collaboration system: read docs/IMPLEMENTATION_STATUS.md (status, manual setup, pilot tests) and docs/REPOSITORY_AUDIT.md.
Migrations into this repository: read docs/migration/README.md and docs/migration/migration-registry.json first.
Git identity: configure a local git user name and email before committing.
Check for foreign active sessions before editing to avoid concurrent overwrites.
Spec products in parallel if asked, but don't start a second build until AKcelerateHQ Sales CRM pilots.
Templates on Google: push them only from a machine whose deployment/templates/deployments/registry.json lists the
template IDs (on a PC where it is empty a push makes new Sheets with new copy links). There: git pull main, then per
template publish-template.mjs plan/push <id> --preview, read back, status, links --out (docs/templates/README.md).
Gumroad: set up every product for sale with "Gumroad setup — every product" below, docs/gumroad/GUMROAD_PLAN.md and
docs/gumroad/UPLOAD_PLAN.md (how: the Gumroad connector from here, drafts only);
one product at a time; nothing listed or priced without the owner's go.
```

## Gumroad setup — every product (standing task, from 2026-11-19)

The owner wants every product on Gumroad. Strategy, prices to test, fees and tax: [gumroad/GUMROAD_PLAN.md](gumroad/GUMROAD_PLAN.md). How to upload them (connector or Claude in Chrome, the order, the rules): [gumroad/UPLOAD_PLAN.md](gumroad/UPLOAD_PLAN.md); every field from `node tools/gumroad-pack.mjs`. **Nothing is listed, priced or published without the owner's go:** Claude prepares everything in the repository; the owner creates the products on Gumroad (account, payout, tax, prices) and decides each listing. The repository is public: never put Gumroad product IDs, licence keys, copy links or buyer data in it.

**Owner, once:** decide the offer and the launch prices (plan §2); the refund and licence wording (§4); whether to use Gumroad licence keys (§5: one more Google permission in every app); create the Gumroad account and payout method; confirm fees and tax on Gumroad's own pages and with the CA (§6).

**Claude, once (when the owner says go):**
1. ~~`deployment/gumroad/products.json`: one entry per product below, checked by `npm run validate` like the manifest.~~ Done 2026-11-19 (check `gumroad`, `tools/validate/lib/gumroad.mjs`). Status: `not started` → `checked` → `listing drafted` → `listed`; `checked` holds the date of the real-copy check and is required for `checked` and `listed` (a listing may be drafted before it, as Wave 1's were).
2. ~~A "Business Edition" channel in `deployment/scripts/publish-template.mjs` (with tests).~~ Done 2026-11-19: `push|share <id> --edition` ([templates/README.md](templates/README.md#business-edition-the-paid-copy-sold-on-gumroad-since-2026-11-19)); only the version in `products.json` `checked` goes to buyers. Not run against Google yet.
3. ~~The listing and setup-guide templates (plan §4).~~ Done 2026-11-19: listings in `deployment/gumroad/listings/` (each line checked against the code); guides by `node tools/build-setup-guides.mjs [<id>]` (from the app itself; PDFs outside the repository, ../AKcelerateHQ-Template-Apps/Gumroad/).

**Per product, one at a time, in wave order:**
1. **Check on a real copy** (plan §3, about 5 minutes, a second Google account): Make a copy → **⚡ Set up the app** → sample data → the app's main job once → open it on a phone → **⚡ Automations**: Turn on, Run now on the morning briefing; the next morning, confirm it ran by itself (last run) and the e-mail arrived. A failure is fixed first, released, and the templates pushed again.
2. The owner says "promote `<app>` to verified": Claude records `"checked": { "date", "version" }` and status `checked` in `products.json`, removes the free template's "never deployed" blocker (templates/README.md, "Promote a preview"), then `push <id> --edition` and `share <id> --edition` from the PC with the template registry; the copy link goes into the Gumroad product, never into the repository.
3. **Listing** in `deployment/gumroad/listings/<app-id>.md`: "<App name> for Google Sheets: <the trade's problem>"; two-line description; 5–7 bullets of what it really does, its automations included ("works for you every morning"); what you get (copy link, setup guide, video, 12 months of updates, 14 days of e-mail support, licence for one business); what you need (a Google account; in one line, Google's limits: about 90 minutes of automations and 100 e-mails a day on a free account, more on Google Workspace); setup in 3 steps (Make a copy → ⚡ Set up the app → your business name under ⚙ Settings); FAQ (your data stays in your Drive; WhatsApp messages are prepared, you press send; changes are the setup service; refunds); tags. Status `listing drafted`.
4. **Assets:** the one-page setup guide (`node tools/build-setup-guides.mjs <id>`, rebuild after each release); a 1280×720 cover; the 60-second tour video (`product-tour.mjs`, akceleratehq-skill repository).
5. **The owner** creates the Gumroad product (listing text, guide, cover, the Business Edition copy link as the content, price); Claude marks it `listed` (no Gumroad IDs in the repository).
6. When all apps of a bundle are listed: the bundle; when wave 1 sells: All-Access and the Done-for-you setup service (plan §2).

**The 30 products for sale** (free Preview templates of all of them are already published; "Automations" = the app's own besides housekeeping):

| Wave | Product (`app id`) | Bundle | Version | Automations | Gumroad status |
|---|---|---|---|---|---|
| 1 | Order Manager (`order-manager`) | Sales & agencies | 0.2.0 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 1 | Enquiry & Quote Tracker (`enquiry-quote-tracker`) | Trade & logistics | 0.2.1 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 1 | Clinic & Patient Appointment Manager (`clinic-patient-manager`) | Clinics, salons & gyms | 0.3.1 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 1 | Rental Property & Tenant Lease Manager (`tenant-lease-manager`) | Property | 0.2.0 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 1 | Invoice Manager (`invoice-manager`) | Accounts & compliance | 0.10.0 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Salon & Spa Appointment Manager (`salon-spa-manager`) | Clinics, salons & gyms | 0.4.0 | 4 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Gym & Studio Membership Manager (`membership-manager`) | Clinics, salons & gyms | 0.4.0 | 3 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Appointment Booking (`appointment-booking`) | Clinics, salons & gyms | 0.5.0 | 3 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Property Lead & Site Visit Tracker (`property-lead-tracker`) | Property | 0.3.0 | 3 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Coworking Space & Flexible Desk Booking Manager (`coworking-space-manager`) | Property | 0.2.0 | 3 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | CA Practice & Compliance Tracker (`ca-compliance-tracker`) | Accounts & compliance | 0.4.0 | 3 | Gumroad draft (unpublished, US$29); real-copy check owed |
| 2 | Insurance Policy & Renewal Manager (`insurance-policy-manager`) | Accounts & compliance | 0.3.0 | 4 | listing drafted; guide and pack built (1 page, ok); Gumroad draft owed (needs connector) |
| 2 | Inventory Manager (`inventory-manager`) | Trade & logistics | 0.5.0 | 2 | listing drafted; guide and pack built (1 page, ok); Gumroad draft owed (needs connector) |
| 2 | Packers & Movers Dispatch Tracker (`logistics-dispatch-tracker`) | Trade & logistics | 0.3.0 | 3 | not started |
| 2 | Equipment & Tool Rental Tracker (`equipment-rental-tracker`) | Trade & logistics | 0.2.0 | 3 | not started |
| 2 | Auto Garage & Service Workshop Manager (`car-service-manager`) | Trade & logistics | 0.3.0 | 4 | not started |
| 2 | Sales CRM (`sales-crm`) | Sales & agencies | 0.5.0 | 3 | not started |
| 2 | Agency Client & Retainer Manager (`agency-client-manager`) | Sales & agencies | 0.2.0 | 3 | not started |
| 2 | Recruitment Pipeline (`recruitment-pipeline`) | Sales & agencies | 0.2.0 | 4 | not started |
| 3 | Construction Measurement & Subcontractor Billing Tracker (`construction-billing-tracker`) | Build & install | 0.2.0 | 4 | not started |
| 3 | Interior Project & Payment Tracker (`interior-project-tracker`) | Build & install | 0.2.1 | 4 | not started |
| 3 | Solar EPC Installation & AMC Maintenance Tracker (`solar-installation-tracker`) | Build & install | 0.1.0 | 3 | not started |
| 3 | Banquet & Catering Event Manager (`catering-event-manager`) | Events, travel & studios | 0.2.0 | 3 | not started |
| 3 | Travel Enquiry & Booking Tracker (`travel-booking-tracker`) | Events, travel & studios | 0.3.1 | 4 | not started |
| 3 | Photography & Studio Shoot Manager (`photo-studio-manager`) | Events, travel & studios | 0.2.0 | 3 | not started |
| 3 | Custom Jewellery & Made-to-Order Studio Manager (`jewellery-order-tracker`) | Events, travel & studios | 0.2.0 | 3 | not started |
| 3 | Coaching Academy Manager (`coaching-academy-manager`) | Stand-alone | 0.8.0 | 4 | not started |
| 3 | Legal Practice & Case Hearing Manager (`legal-case-manager`) | Stand-alone | 0.2.0 | 4 | not started |
| 3 | Security Guard & Facility Staffing Manager (`security-staffing-manager`) | Stand-alone | 0.1.0 | 3 | not started |
| 3 | Password Locker (`password-locker`) | Stand-alone | 1.3.2 | — | not started |

Not for sale: Marketing Planner (a prototype) and Cold Email Engine (runs AKcelerateHQ's own outreach). Password Locker is not a kit app: no ⚡ Automations (its own scheduled backup), and its template is pushed with `node apps/password-locker/tools/deploy.mjs template`; its real-copy check follows its own guide.

## Latest checkpoint — 2026-11-21, early hours (Insurance listing & pack; Inventory v0.5.0 pass, listing, guide & pack)

Antigravity session continuing the queue:
- **Measured start:** clean tree at `develop` (commit `9c786f7`); guides and packs rebuilt outside repo (`tools/build-setup-guides.mjs`, `tools/gumroad-pack.mjs`).
- **Insurance Policy & Renewal Manager v0.3.0 (listing-writer):** listing drafted in `deployment/gumroad/listings/insurance-policy-manager.md`, checked against v0.3.0 code; guide (1 page PDF) and pack generated (`limits: ok`); `deployment/gumroad/products.json` status `listing drafted`. Gumroad draft owed (needs Gumroad connector on the Claude account).
- **Inventory Manager v0.5.0 (app-pass & listing-writer):**
  - PO sequence number collision fixed (`nextPoNumber_` checks max against existing `PO-#####` records on file).
  - Brand name: removed hardcoded `'AKcelerateHQ'` from `Config.gs`, WhatsApp messages use `businessName_('our store')`, removed em dashes; removed from `KNOWN_VENDOR_NAMES` in `tools/tests/kit-apps.test.mjs`.
  - Blank supplier phone numbers handled cleanly without validation crash in `po.whatsapp` and `inventory.whatsappReorder`.
  - Discontinued products filtered out in `po.reorder` and `po.autoDraft`; `autoDraft` preserves supplier affinity.
  - Supplier summary excludes cancelled POs from `totalOrdered` and `openPos`.
  - Added `po.cancel` route (editor role) and UI Cancel button.
  - Integer quantity validation for creation and receiving; supplier existence check on PO creation.
  - Seed protection: sample data seeds only into empty tables.
  - 8 failing tests on fixed clock in `apps/inventory-manager/tests/inventoryrules.test.mjs` (all failed on v0.4.0, now passing); suite 28/28. Rebuilt preview: `node tools/build-localindex.mjs inventory-manager` (481 KB).
  - Listing drafted in `deployment/gumroad/listings/inventory-manager.md`, guide (1 page PDF) and pack generated (`limits: ok`). `products.json` updated to `listing drafted`.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 101/101, apps 977/977 across 32 apps (Local fakes + headless Chrome; not Live).
- **Next:**
  - Logistics Dispatch Tracker (`logistics-dispatch-tracker`): pass (failing tests on fixed clock first), then listing, guide and pack.

## Previous checkpoint — 2026-11-20, night (eleven Gumroad drafts; Coworking v0.2.0 and CA v0.4.0, each with its listing; Insurance v0.3.0)

The owner switched to the account with the Gumroad connector, on the PC with the template registry, and confirmed for this session: four drafts, Enquiry's Version row, then the Coworking pass and listing; then "continue uploading on gumroad" and "upload all apps on gumroad". Details in [CHANGES.md](CHANGES.md).
- **Start:** clean tree; `develop` and `main` fast-forwarded to `a445a04`; guides and packs rebuilt (9 products, all "ok"); measured `npm run validate` 0 errors, 0 warnings, 35 notes, `npm test` tools 101/101, apps 949/949: no difference from the last checkpoint.
- **Gumroad (`akceleratehq.gumroad.com`):** unpublished drafts at US$29 for **Salon, Gym, Appointment Booking, Property**, and, each after its pass and listing, **Coworking** and **CA Practice & Compliance Tracker**, filled from their packs and read back equal (Gumroad lowercases tags); **Enquiry**'s Version row 0.2.1. The store now has **11 products, all unpublished**, no duplicates. "Upload all apps": the other 19 need their pass and listing first; one at a time. Nothing published, no copy link, no file, no Gumroad ID in the repository.
- **Coworking v0.2.0** (the pass): seats and leases (no desk sold twice), meeting rooms held for the whole booking, no invented money, one invoice a month with GST only with a GSTIN, dates read right, honest WhatsApp texts, page fixes. 27/27; the six parked tests are now `tests/bookingrules.test.mjs`. Listing, guide, pack, draft. Checked after it: `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` tools 101/101, apps 955/955.
- **CA Practice & Compliance Tracker v0.4.0** (the pass, [CHANGES](../apps/ca-compliance-tracker/docs/CHANGES.md)): "+ Manual Filing" works (it always failed); months stored by Sheets as dates read right (the Filings page was empty live); a filed return stays filed while staff can still bill its fee; fees and the filing date checked; WhatsApp says only what is on file; the dashboard's "Update" no longer wipes the fee, challan and notes. 27/27 (6 tests failing on v0.3.0 first, 1 in headless Chrome with the 390 px phone). Listing, guide (1 page), pack, draft.
- **Insurance Policy & Renewal Manager v0.3.0** (the pass, [CHANGES](../apps/insurance-policy-manager/docs/CHANGES.md)): a policy renewed in the app comes due again next year (it dropped off the dashboard, the briefing and both renewal automations for good); "Renewed" is no longer set by hand; no commission rate or 40/60 agent split assumed; the gross premium worked out on the server; WhatsApp templates only from what is on file; samples only into an empty copy, numbers never repeat; claims with a real date of loss and amount; client totals from the policies in force. 31/31 (7 tests failing on v0.2.0 first). **Listing drafted ([listing](../deployment/gumroad/listings/insurance-policy-manager.md)), setup guide (1 page) and pack built (ok); Gumroad draft owed (needs Gumroad connector).**
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` tools 101/101, apps 968/969 across 32 apps, the one a race in Logistics' browser test (the road board reloads after `settle()` gives up; it failed alone too, and passed with a wait, as after Assign): the wait added, Logistics 27/27, so 969/969 (Local fakes + headless Chrome; not Live).
- **Committed and pushed** to `develop` at the owner's request ("commit and push and give me prompt to continue at antigravity"); `main` not moved (it changes only by an approved release).
- **Next:**
  1. **Owner:** for each of the eleven drafts, the real-copy check, then "promote `<app>` to verified" (Business Edition link, files, tour). Appointment Booking's three decisions still stand (hours in code, the "Group session" default, the time-zone line); store settings; push the free templates again (they are older than every fixed version).
  2. **Any AI:** the steps in [agents/WORKING-NOW.md](agents/WORKING-NOW.md): Insurance's listing, guide and pack; its Gumroad draft needs the Gumroad connector (the Claude account used on 2026-11-20); then inventory, logistics, equipment rental, car service, Sales CRM, agency, recruitment (pass, listing, guide, pack, draft each); then Wave 3.

## Previous checkpoint — 2026-11-20, later ("push all apps to Gumroad": blocked here; Property v0.3.0 listed as a draft; edits two pages ignored)

The owner said "continue push all apps to the gumroad". Details in [CHANGES.md](CHANGES.md).
- **Gumroad: nothing created.** This Claude account has no Gumroad connector and no browser tool; the 2026-11-19 drafts were made from the other account. **Ready to upload** from a session with the connector ([agents/gumroad-uploader.md](agents/gumroad-uploader.md), drafts only, US$29): Salon, Gym, Appointment Booking, Property (listing, guide, pack each); update Enquiry's draft (Version 0.2.1). `node tools/gumroad-pack.mjs --check`: 9 products within Gumroad's limits. Publishing needs each app's real-copy check and Business Edition link first.
- **Fixed: edits the server ignored** in Property (listings) and Enquiry & Quote Tracker (products: rate, GST %, Discontinued), proved before and after in headless Chrome; guard for every app in `tools/tests/page-wiring.test.mjs`. Enquiry v0.2.1.
- **Property Lead & Site Visit Tracker v0.3.0** (the pass): one unit, one buyer (a fallen-through deal releases its unit; a held unit cannot be booked twice), shortlists only of available units of the lead's kind, phone layout. 30/30. Listing drafted ([listing](../deployment/gumroad/listings/property-lead-tracker.md)), guide and pack built.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 101/101, apps 949/949 across 32 apps (Local fakes + headless Chrome); both previews by headless-Chrome scripts (forms save; Property's six views at 390 px). **Not Live**; nothing pushed to Google or Gumroad; nothing sent.
- **Coworking pass started, nothing built:** its faults and design are in [agents/WORKING-NOW.md](agents/WORKING-NOW.md) (desks and rooms double-booked, "Paid via UPI" and other invented amounts, duplicate invoices, GST without a GSTIN, dates that fail live, invented amenities in messages); 6 tests that fail on v0.1.0 are parked in `apps/coworking-space-manager/tests/pending/` (outside the runner, so the suite stays green). Its source is unchanged.
- **Committed and pushed** at the owner's request ("commit and push for now to the main branch with this continuation prompt"): one commit on `develop` with all of 2026-11-20's work, `main` fast-forwarded to it, both pushed to GitHub (see `git log`).
- **Next:**
  1. **Owner:** connect Gumroad to this account (claude.ai connector settings), or open the account that has it and paste the quick start ([agents/README.md](agents/README.md)): it will upload the four ready drafts and update Enquiry's. The decisions of the previous checkpoint still stand.
  2. **Claude:** build the Coworking pass from [agents/WORKING-NOW.md](agents/WORKING-NOW.md), then its listing; then CA, insurance, inventory, logistics, equipment rental, car service, Sales CRM, agency, recruitment.

## Previous checkpoint — 2026-11-20 (agents for switching accounts and AI tools; Appointment Booking v0.5.0 and its listing)

The owner asked to read everything and continue, then for agents with their details in Markdown, because the work moves between accounts of the same AI and between different AIs. Details in [CHANGES.md](CHANGES.md).
- **Agents:** [agents/README.md](agents/README.md) (for the owner: the message to paste into any new session, which agent for which job, how each AI tool finds the rules), [agents/SESSION-PROTOCOL.md](agents/SESSION-PROTOCOL.md) (every AI: read [agents/WORKING-NOW.md](agents/WORKING-NOW.md) and `git status` first; write the task there before the first edit and tick it off; one AI at a time; checkpoint first when an account runs low; files outside the repository stay on their PC), 7 playbooks (`app-pass`, `listing-writer`, `gumroad-uploader`, `template-publisher`, `shared-framework`, `reviewer`, `release-keeper`). Claude Code subagents in `.claude/agents/`; entry files `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`; a section in [AGENTS.md](../AGENTS.md); this file's resume prompt.
- **Appointment Booking v0.5.0, the pass before sale** ([CHANGES](../apps/appointment-booking/docs/CHANGES.md)): the business's own services (`BOOKING_SERVICES`) can be booked (they never could); reminder e-mails and WhatsApp texts signed with ⚙ → Business name, unsigned until it is set (they said "AKcelerateHQ"); no staff e-mail as the coach in customer texts; status by the clock (Done from the visit's day, No-show after its start, a cancelled appointment never re-opened, "Cancelled" removes the calendar event); the made-up revenue figure removed; phone layout at 390 px. 5 rule tests on a fixed clock, each failing on v0.4.1 (checked); 36/36. Appointment Booking left `KNOWN_VENDOR_NAMES` (kit test).
- **Gumroad:** Appointment Booking's listing drafted ([listing](../deployment/gumroad/listings/appointment-booking.md)), guide (1 page) and pack built. The guides and packs of all eight drafted products rebuilt on this PC (the 2026-11-19 ones were made on the other machine, outside the repository); all within Gumroad's limits; each still needs its cover, tour and real-copy check.
- **Product table below** synced with `products.json` (6 rows had drifted: Salon and Gym "not started", versions of Clinic, Travel, Interior).
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 100/100, apps 945/945 across 32 apps (Local fakes + headless Chrome; was 940: +5 Appointment Booking rule tests); Appointment Booking's preview by a headless-Chrome script at 1366 and 390 px (buttons only where the rules allow them, nothing off-screen outside the swipeable table, no script errors). **Not Live:** calendar events, invites and reminder e-mails on a real account; nothing pushed to Google or Gumroad; nothing sent.
- **Not committed.** This work is on this PC only: to continue on the other PC, commit and push first (owner's go).
- **Next:**
  1. **Owner:** open [agents/README.md](agents/README.md) (the quick start for any new session); read Appointment Booking's listing and decide: its fixed hours (9 to 6, in code: setup service, or an hours setting in the app), the "Group session" default (books one customer), the time-zone line ("ask us before you buy"). Standing: store settings, the Wave 1 real-copy checks, pushing the free templates again from the PC with the template registry (they are from `a82113c`).
  2. **Claude:** the next Wave 2 app, `property-lead-tracker`: its pass, then its listing ([agents/app-pass.md](agents/app-pass.md), [agents/listing-writer.md](agents/listing-writer.md)); then coworking, CA, insurance, inventory, logistics, equipment rental, car service, Sales CRM, agency, recruitment.

## Previous checkpoint — 2026-11-19, night (Wave 2 starts: Salon and Gym fixed and listed; made-up payment details removed in three apps)

The owner said "yes and continue" (commit, then Wave 2), then "commit and push all files to the main". Details in [CHANGES.md](CHANGES.md).
- **Committed `9442a0c` on `develop`** (Gumroad tooling and Wave 1), then this checkpoint's work, pushed to `develop` and `main` at the owner's request.
- **Each Wave 2 app gets the pass before its listing** (its trade's rule, its money records, every word it sends customers). It found real-money risks: made-up UPI IDs and bank accounts in Gym, Travel and Interior messages (fixed), invented offers in Salon and Gym (removed), bills priced by the page in Salon (fixed), an open guest route in Appointment Booking (closed).
- **Wave 2 status:** Salon v0.4.0 and Gym v0.4.0 listing drafted (guide and pack built). Appointment Booking v0.4.1 fixed; its listing is next: its services and durations come from the Script Property `BOOKING_SERVICES` (JSON) or the defaults in code (Consultation 45, Follow-up 30, Group session 60, Assessment 60), working hours 9 to 18 in code; say so in the listing.
- **Clinic v0.3.1** (Gumroad draft's Version row updated). Travel v0.3.1, Interior v0.2.1 (Wave 3).
- **Fleet scan still open** (for their passes): `String(x.date).slice(0, 10)` in ca-compliance, car-service, coworking, marketing-planner, recruitment (7), security-staffing; prefilled form values that may save nothing in equipment-rental and photo-studio.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 100/100, apps 940/940 across 32 apps (Local fakes + headless Chrome; was 927). Not checked live; nothing pushed to Google; Gumroad drafts unpublished.
- **Next:** Appointment Booking listing; then property-lead-tracker, coworking, ca-compliance, insurance, inventory, logistics, equipment-rental, car-service, sales-crm, agency, recruitment, one at a time, each pass before its listing. Owner: store settings, the real-copy checks of Wave 1, pushing the free templates again (they are from `a82113c`).

## Previous checkpoint — 2026-11-19, night (Phase A: the five Wave 1 drafts on Gumroad)

The owner chose US$29 now ($49 later) and short names, then asked to continue. Details in [CHANGES.md](CHANGES.md).
- **On Gumroad (`akceleratehq.gumroad.com`):** five **unpublished drafts** at US$29, URLs `/l/<app-id>`, every text field from its pack and read back equal. Nothing published; no cover, file or copy link yet.
- **Listings:** short names plus a `**Summary:**` line; Tenant Lease's UPI answer now says where the UPI ID goes.
- `products.json`: the five at `gumroad draft`.
- **Checked:** `npm run validate` 0 errors, 0 warnings; tools 100/100; apps unchanged since the last full run (927/927). On Gumroad: `list_products` shows the five, all unpublished, US$29, no duplicates.
- **Not committed.**
- **Next (Phase B, per Wave 1 app):**
  1. **Owner:** push the free templates again (they are from `a82113c`), do the 5-minute real-copy check, say "promote `<app>` to verified"; upload its 16:9 tour to YouTube (unlisted is fine). Store settings (UPLOAD_PLAN.md §2) before the first publish. Clinic: its privacy line confirmed before it is published.
  2. **Claude, then:** `push|share <id> --edition` on the PC with the template registry, `add_content_link` ("Make your copy (Business Edition)"), the YouTube tour as first cover; the guide PDF and the thumbnail dragged in by the owner or added from a public link; `get_product` read-back.
  3. **Owner:** "publish `<app>`" (Phase C). Bundles when a bundle's apps are listed (Phase D).
  4. **Claude, meanwhile:** the Wave 2 listings, guides and packs, one app at a time; the per-app pass.

## Previous checkpoint — 2026-11-19, night (the Gumroad upload plan; an upload pack per product)

The owner asked to continue and to prepare the plan to upload every app to Gumroad, from here or with Claude in Chrome. Details in [CHANGES.md](CHANGES.md).
- **Gumroad account read through the connector (read-only):** `akceleratehq.gumroad.com`, USD, **0 products**. Nothing created, priced or published.
- **Plan written:** [gumroad/UPLOAD_PLAN.md](gumroad/UPLOAD_PLAN.md). Recommended: the connector from here for the products (drafts only, after the owner confirms names and prices), the owner or Claude in Chrome for the settings the connector cannot reach; files need a public link or a drag into the editor.
- **Upload packs built** for the five Wave 1 products (`tools/gumroad-pack.mjs`, in ../AKcelerateHQ-Template-Apps/Gumroad/<id>/): within Gumroad's limits; guide, cover and tour found; each still needs its real-copy check.
- `products.json`: `category` per product; status `gumroad draft` added.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 100/100 (new: 3 upload-pack tests), apps 927/927 across 32 apps. The connector calls were reads only (get_account, list_products, list_categories).
- **Not committed.**
- **Next:**
  1. **Owner:** the store settings (UPLOAD_PLAN.md §2) and the decisions (§3: prices, names, terms, Gmail buyers). Then say "create the Wave 1 drafts" (Phase A: Claude, with the connector, drafts only).
  2. **Owner, per Wave 1 app:** push the free templates again (from `a82113c`), the real-copy check, "promote `<app>` to verified" (Phase B), upload its tour to YouTube.
  3. **Claude:** the Wave 2 listings, guides and packs, one app at a time (UPLOAD_PLAN.md §4), and the per-app pass.

## Previous checkpoint — 2026-11-19, later still (Business Edition channel; setup guides from the apps; listings corrected on team access)

The owner asked to continue the incomplete work: "Claude, once" items 2 and 3 of the standing Gumroad task. Details in [CHANGES.md](CHANGES.md).
- **Business Edition channel built** (`publish-template.mjs plan|push|share <id> --edition`): a private copy per product, from the version recorded as checked on a real copy; its own root "08 Business Edition", refused inside the public "04 Template"; only its Sheet and guide are ever shared; paid links in their own private file. `products.json` `checked` is now `{ date, version }`. Tried on the real repository: `plan order-manager --edition` refuses (no check recorded yet), as it should.
- **Setup guides built for all five Wave 1 apps** (`tools/build-setup-guides.mjs`): one A4 page each, from the app itself (its automations read from its own route in its preview), in ../AKcelerateHQ-Template-Apps/Gumroad/<id>/. House linter 0 errors.
- **Listings corrected:** a free Gmail copy is for the owner alone (staff cannot sign in: SETUP-GUIDE.md step 7); my earlier rewrite said a team could use it.
- **Checked:** `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` exit 0: tools 97/97 (new: 4 Business Edition, 4 setup guides), apps 927/927 across 32 apps (Local fakes + headless Chrome). Guides: 5 PDFs, 1 page each, house linter 0 errors. **Not Live:** the edition channel ran only on the fake Drive/Apps Script; nothing pushed to Google or Gumroad.
- **Not committed.**
- **Next:**
  1. **Owner:** read the five listings and guides (PDFs in ../AKcelerateHQ-Template-Apps/Gumroad/); decide prices and the terms in `catalog.json` → `edition` (licence, support, updates); say whether a Gmail-only buyer (no staff access) is acceptable for each app, or which apps need Workspace stated in the title.
  2. **Owner, per Wave 1 app:** push the free templates again first (they are from `a82113c`), then the 5-minute real-copy check, then "promote `<app>` to verified" (standing task step 2).
  3. **Claude:** the per-app pass (Solar, Security Staffing, Coworking, Equipment Rental, Inventory, …), one app at a time; the cover image per Wave 1 app when the owner wants it.

## Previous checkpoint — 2026-11-19, after 4c635bb (Wave 1 listings made true to the apps; product list checked by validate; Password Locker tests under Chrome 158)

The owner pasted `4c635bb` (another session's commit, on `develop` and `main`, pushed) and asked to continue. At the start: the owner's fast-forward of `develop` to `origin/main` at 20:38 touched 183 files at once; no other session was editing. Details in [CHANGES.md](CHANGES.md).
- **Measured first:** `npm run validate` 0 errors; tools 88/88; apps **925/927**, not 927/927: Password Locker's two preview tests fail on this PC (Chrome 158, installed 2026-11-18; see below).
- **`4c635bb` reviewed:** the `records.*` closures hold (every route that writes the closed tables writes without the caller's `ctx`; no page reads a table made internal); `products.json` versions and automation counts match the apps.
- **The five Wave 1 listings rewritten** from the apps' code: the drafts claimed a Shopify import, an IndiaMART pull, a CGST/SGST/IGST split in Invoice Manager, automatic rent raising, lab-report reviews, "verified", an "engineering team", a lifetime licence; and broke the copy rules (dashes, "100%", "seamless"). Each now opens with a note for the owner (not part of the listing).
- **New check `gumroad` in `npm run validate`**, with its test (standing task's "Claude, once" item 1 done).
- **Password Locker:** test helper ignores Chrome 158's "focus-without-user-activation" notice (test code only; the app unchanged).
- **Checked (after the changes):** `npm run validate` 0 errors, 0 warnings, 35 notes (new check `gumroad`: ok); `npm test` exit 0: tools 89/89, apps 927/927 across 32 apps (Local fakes + headless Chrome 158). Listings: the house copy linter 0 errors, 0 warnings (its `lintText`; the script's command line prints nothing on this PC). **Not Live:** nothing pushed to Google or Gumroad, nothing sent.
- **Not committed.** Commit and push only when the owner asks; `main` should move only by an approved release from `develop` (AGENTS.md): `4c635bb` reached `main` directly.
- **Next:**
  1. **Owner:** read the five listings in `deployment/gumroad/listings/` (the note on top of each says what is still owed); decide the prices (plan §2) and whether to say "Business Edition" before that channel exists.
  2. **Owner, per Wave 1 app:** the 5-minute real-copy check (plan §3). The templates on Google are still from `a82113c` (no automations, Tenant Lease v0.1.0): they need pushing again from the PC that holds the template registry first.
  3. **Claude, when the owner says go:** "Claude, once" items 2 (Business Edition channel in `publish-template.mjs`) and 3 (the one-page setup guide per app, from the same checked facts as the listing).
  4. The per-app pass continues (Solar, Security Staffing, Coworking, Equipment Rental, Inventory, …), one app at a time.

## Previous checkpoint — 2026-11-19, late night (records.* back doors closed fleet-wide; KNOWN_BACKDOORS cleared; clinic 390px mobile header fixed; Gumroad Wave 1 listings drafted)

- **Security: all generic `records.*` back doors closed fleet-wide:**
  - Audited and closed remaining `records.*` routes in 9 apps: `order-manager` (`Customers`), `appointment-booking` (`Appointments`), `enquiry-quote-tracker` (`Customers`), `property-lead-tracker` (`Customers`), `agency-client-manager` (`Customers`), `ca-compliance-tracker` (`Customers`), `inventory-manager` (`Customers` admin-write, `Orders` internal), `marketing-planner` (`Campaigns` & `Tasks` internal), and `sales-crm` (`Customers` admin-write, `Activities` & `Tasks` internal).
  - In `sales-crm`, updated `leads.capture` to decouple direct caller write permissions from internal customer creation so staff with role `editor` can record inquiries.
  - In `appointment-booking`, updated `setAppointmentStatus_` to `Db.setFields('Appointments', id, { status })`.
  - In `tools/tests/kit-apps.test.mjs`, `KNOWN_BACKDOORS = {}` is now completely empty.
- **Mobile responsiveness:**
  - Fixed 8px header horizontal overflow in `apps/clinic-patient-manager/src/Index.html` where `.top` flex layout pushed document width to 398px on 390px mobile viewports. On `@media (max-width: 640px)`, hid `#user-display` and reduced `.top` padding/gap so document width is exactly 390px with zero scrollbar.
- **Local previews rebuilt:**
  - Rebuilt `localindex.html` across all 10 modified apps.
- **Gumroad preparation:**
  - Created `deployment/gumroad/products.json` listing all 30 products for sale with launch pricing ($29 launch / $49 regular; ₹1,999 / ₹3,499 INR) and automation counts.
  - Drafted complete, production-grade product listings in `deployment/gumroad/listings/` for all 5 Wave 1 products:
    1. `order-manager.md` (Online Stores & D2C Brands)
    2. `enquiry-quote-tracker.md` (Manufacturers, Traders & B2B Suppliers)
    3. `clinic-patient-manager.md` (Clinics, Doctors & Dental Practices)
    4. `tenant-lease-manager.md` (Landlords & Property Managers)
    5. `invoice-manager.md` (Invoicing, GST & Payment Reconciliation)
  - Updated Wave 1 product statuses to `"listing drafted"` in `deployment/gumroad/products.json` and the table above.
- **Checked:**
  - `npm run validate`: 0 errors, 0 warnings (35 notes).
  - `npm run test:tools`: 88/88 tests passed.
  - `npm run test:apps`: 32/32 apps passed, 927/927 tests passed. (Local on in-memory fakes; not Live).
- **Next:**
  1. **Owner:** review drafted Gumroad Wave 1 listings (`deployment/gumroad/listings/`), decide final pricing, and perform the 5-minute real-copy verification check for Wave 1 apps on a real Google account.
  2. The pass, one app at a time for remaining business domains: Solar, Security Staffing, Coworking, Equipment Rental, Inventory, etc.

## Previous checkpoint — 2026-11-19, night (automations in every kit app, managed from ⚡, within Google's trigger limits; the Gumroad plan)

The owner asked: "add app script based automations in all apps dedicated to that business, allow user to handle automations from web app itself, but keep in mind of trigger limitations so give that idea to user also; also plan to add all this product to gumroad". Details in [CHANGES.md](CHANGES.md) and [shared/CHANGES.md](../shared/CHANGES.md).
- **Engine (shared `Triggers.gs`):** every daily/weekly/monthly job runs inside one hourly trigger, `runAutomations` (an app uses 1 of Google's 20 triggers per person); 4-minute budget per run, 90-minute daily allowance kept, 3 tries then the admins are told, pause-all switch (`AUTOMATIONS` = `off`), per-automation settings in Script Properties. `Set up the app`/`Install triggers` install it and remove the old daily triggers. Declared per app in `APP_AUTOMATIONS` (section `AppAutomations.gs`): `run`, `handler` or `watch` (records whose date falls in a window, sent to the team once a day). Guide: [shared/README.md](../shared/README.md#automations-every-kit-app).
- **Web app:** ⚡ at the top for admins (phones: ⚙ → ⚡ Automations): on/off, day and hour, Run now, last/next run, Pause all, and Google's limits explained (`shared/ui/automations.js`; routes `automations.*`, admin only). Plain words for users: [USER-MANUAL.md](USER-MANUAL.md#automations--what-the-app-does-by-itself).
- **Per trade:** 103 automations across the 30 kit apps (74 new; each app's list in its CHANGES.md). Customer-messaging ones are off until an admin turns them on, except the two that already ran (Appointment, Invoice reminders). Tenant Lease's "Raise this month's rent" starts off. Legal's and Jewellery's own setup buttons now say "Turn on automations".
- **Gumroad:** plan written, [gumroad/GUMROAD_PLAN.md](gumroad/GUMROAD_PLAN.md) (nothing listed; owner decides offer, prices, the licence-key option).
- **Checked:** `npm run validate` 0 errors, 0 warnings; tool tests 88/88 (new: `automations.test.mjs` 7, `automations.browser.test.mjs` 3); app tests 927/927 across 32 apps (Local fakes + headless Chrome). Screenshots at 1366 and 390 px (Tenant Lease, Clinic). **Not Live:** Google's real trigger timing, quotas and e-mail are not exercised by fakes; nothing pushed to Google; nothing sent.
- **Committed and pushed** at the owner's request ("commit and push to the main"): one commit on `develop` with the evening's back-door work ("feat: automations in every app…"), on top of `02f3107`; `main` fast-forwarded to it as the release; both pushed to GitHub. The templates on Google are still from `a82113c` (registry missing on this PC).
- **Next:**
  1. **Owner:** the template registry file (see the previous checkpoint) so the templates can carry automations; the Gumroad decisions (plan, section 8).
  2. **First live check of automations** on a real copy (5 minutes, with the Gumroad pre-sale check): ⚡ Set up the app → ⚡ → Turn on → Run now on the briefing → the next morning, confirm it ran by itself (last run) and the e-mail arrived; Triggers page shows only `runAutomations`.
  3. The remaining `records.*` back doors and the per-app pass (unchanged, previous checkpoint's items 2–4).
  4. Clinic's page is 8 px wider than a 390 px phone (its own header; seen while checking ⚡): fix in Clinic's pass.

## Previous checkpoint — 2026-11-19 (Tenant Lease v0.2.0 and its Lease Ends desk; records.* back doors closed in 7 apps and guarded; dates from UTC checked fleet-wide)

The owner asked to read the Markdown and start working. Read in full: the factory docs (this file, AGENTS, RULES, CODE, MEMORY, PORTFOLIO, CHANGES' recent entries, shared/README and CHANGES, templates/README, IMPLEMENTATION_STATUS, SECURITY, CONTRIBUTING, CONTEXT, README) and every doc of each app changed below; the other apps' docs (about 2 MB of Markdown in all) only where they bore on the work. Details in [CHANGES.md](CHANGES.md).
- **Git:** at the start the folder was on `main` (the owner's pull at 14:09 brought `4d9dcce` and `e39dc32`, another session's work of 2026-11-17/18, onto `main` and `develop` on GitHub). Switched to `develop` and fast-forwarded it to `e39dc32`. **This session's work is not committed**: commit and push only when the owner asks.
- **Measured first:** `npm run validate` 0 errors; tool tests 73/73; apps 914/914 (as the resume prompt said).
- **Dates from UTC (the item left open on 2026-11-17):** closed. Of the 18 `toISOString().slice(0, 10)` uses in 13 apps, 15 are calendar arithmetic on day strings and Legal's and Agency's start from the business day: all correct. Salon's package expiry was "now + 365 days" in UTC: fixed, with Salon's package, bill and booking codes (they said 2026 and could repeat after a removal). Fixed-clock test at 1:00 AM on New Year's Day; Salon 26/26. Found on the way, not fixed: Salon's bill amounts come from the page (its CONTINUATION, item 8).
- **Tenant Lease v0.2.0** ([CHANGES](../apps/tenant-lease-manager/docs/CHANGES.md)): the pass of 2026-11-15/16, next app in line. The core rule failed at almost every step of a real sequence (let, bill, part-pay, notice, move out, settle, renew): a unit let twice; tenants on notice and renewed tenants never billed, future leases billed, escalation never applied; a blank payment recorded the whole rent, overpayments vanished, no receipts; nothing ever overdue; deposits settled with typed dues while those months stayed overdue, while the tenant still lived there, twice; Sheets' date cells would have billed everyone again on every click; sample ids reused by real records; `records.*` open to editors; invented 5% / 6-month / ₹100-a-day terms; WhatsApp receipts claiming "zero pending balance". All fixed with 9 rule tests on a fixed clock (8 fail on v0.1.0: checked). New: **Lease Ends** (renew at the lease's escalation, notice, move-out, deposit settlement against the rent still due), a receipt ledger, a phone layout. 29/29. An existing copy runs **Set up database sheets** once.
- **Security, fleet-wide:** shared `Api.gs` serves `records.create/update/delete/import` for every table that is not internal; 18 of 30 kit apps left product tables open, so any editor could change rent, RA bills, policies, invoices or a karigar's gold behind the apps' rules. Closed in Tenant Lease, Construction, Insurance, Solar, Security Staffing, Coworking (tables internal) and Jewellery (page-read tables admin-write). Guard in `tools/tests/kit-apps.test.mjs` (fails on a new back door; the older CRUD apps are a known list that only shrinks; checked to flag Insurance and Tenant Lease on their old code). [CODE.md](CODE.md) A16.
- **Dispatch's browser test** failed under the full run ("the assigned truck has a lane": 0) and passed alone 3/3; it now waits for the board's reload (test only).
- **Automatic setup, every kit app** (owner: "give autosetup options for all projects"): a fresh copy sets itself up on its owner's first open; after an update the first request adds the new sheets and columns (additions only); menu **⚡ Set up the app** (sheets, first admin, scheduled jobs, opens the app); Script Property `AUTO_SETUP` = `off` turns the automatic part off. Shared `WebApp.gs` + `Db.gs`, synced to all 30 kit apps; `tools/tests/autosetup.test.mjs`. "An existing copy runs Set up database sheets once" in older app notes is no longer needed (still works by hand). Template guides' step one is the new item ([shared/README.md](../shared/README.md#automatic-setup-every-kit-app)).
- **Checked** (after the automatic setup too): `npm run validate` 0 errors (35 notes); tool tests 78/78; app tests 925/925 across 32 apps (Local fakes + headless Chrome). Screenshots of Tenant Lease (light, dark, 390 px). Nothing Live, no message sent, nothing pushed to Google: the templates there are still from `a82113c` (2026-11-17).
- **Committed** at the owner's request: `02f3107` on `develop` (not pushed to GitHub). Later the same evening, uncommitted: Invoice Manager's and Coaching's money tables closed to `records.*` (see [CHANGES.md](CHANGES.md)).
- **Templates NOT updated (blocked):** the owner approved pushing them, but this PC's `deployment/templates/deployments/registry.json` is empty; the 2026-11-16/17 pushes ran on another machine. A push here would make new template Sheets with new copy links. Unblock: copy that registry file into `deployment/templates/deployments/` here (then push all 29 with `--preview`, read back, `status`, `links`), or push from that machine after `git pull`.
- **Next:**
  1. **Owner:** the registry file (above); whether to push `develop` to GitHub and commit the evening's work.
  2. **The remaining back doors** (`KNOWN_BACKDOORS` in `tools/tests/kit-apps.test.mjs`): Appointment's `Appointments` (customers book their own rows: the booking routes rely on the caller for `ownRows`, so review them before any change), Inventory's `Orders` and `Customers` (and its `Products`, which the page creates through `records.create`, stock included: move to a route in Inventory's pass), Sales CRM's `Activities`, `Tasks`, `Customers`; `Customers` in Order, Enquiry, Property, Agency, CA; Marketing's `Campaigns`, `Tasks`. Read each route before changing a table: a module that passes the caller into its writes is blocked by `write: 'admin'`.
  3. **The pass**, one app at a time (check the core rule with a real sequence first, then one trade view): Solar, Security Staffing, Coworking, Equipment Rental, Inventory, Order Manager, Enquiry & Quote, Property, Agency, Recruitment, Interior, Coaching, Appointment, Invoice, Marketing; Salon's bill pricing.
  4. Phone-width screenshots of every kit app at 390 px (done for Tenant Lease, Jewellery, Photo Studio, Construction).

## Previous checkpoint — 2026-11-16/17, late (every template and Password Locker updated on Google; Salon's midnight and time-zone fixes)

At the owner's request ("update via clasp all apps and templates", then "yes" to fixing Salon and pushing it again, then "push to the main and push to clasp"). Details in [CHANGES.md](CHANGES.md).
- **Git:** `develop` and `main` hold the same commits (`main` fast-forwarded on 2026-11-17 at the owner's request; GitHub's Validate run not checked from here, `gh` is not logged in).
- **On Google now (`templates@example.com`):** all 29 kit templates pushed from `main` at `a82113c` (Preview; same copy links), and Password Locker v1.3.2 in its `dev` and `template` projects. Every project was read back identical to `a82113c`; all 32 copy links pass `publish-template.mjs status`.
- **Password Locker's web app is not released:** its link serves the v1.2.1 code until `node apps/password-locker/tools/deploy.mjs dev --release`. That deployment still waits for the owner's one-time consent, so nothing has run there.
- **Salon & Spa Manager fixed and pushed again (`26dce03`):** a booking that ran past midnight no longer stops blocking its slot (`salonBusy_` reads an end at or before the start as the next day), and the dashboard's today, today's revenue and the sample data use the salon's time zone instead of UTC's date (in India, yesterday until 5:30 AM). Two new tests, each failing on the old code; Salon 25/25. Both bugs were found because the suite was run near midnight: 13 other apps use the UTC date idiom (`toISOString().slice(0, 10)`) once or twice each in `src/Code.gs` (Insurance and Agency twice; CA, Catering, Clinic, Construction, Interior, Jewellery, Legal, Membership, Photo Studio, Recruitment, Travel once). Not audited: some may be "today" checks with the same fault, some harmless (dates months ahead, like Salon's remaining three package expiries). Next: check each, fix the "today" ones with `Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')` and a fixed-clock test like Salon's.
- **Not updated, by design:** Invoice Generator and Expense Tracker (code outside this repository), Cold Email Engine (legacy LIVE during migration), Marketing Planner (prototype). No kit app has a DEV or DEMO project.
- **Private files:** `deployment/templates/deployments/registry.json` updated by the push (backup before it: `registry.backup-2026-11-16-prepush.json`, same folder, git-ignored); `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md` regenerated.

## Previous checkpoint — 2026-11-16 (Jewellery v0.2.0: GST, hallmark and gold with karigars; Photo Studio v0.2.0: the Date Book; Construction v0.2.0: Money with Clients; Insurance v0.2.0: the renewal desk; buttons that reached nothing)

The 2026-11-15 work below is committed and pushed (`d605620` on `develop` and `main`; GitHub Validate passed on both). This checkpoint was committed and pushed to `develop` and `main` at the owner's request on 2026-11-16 (see `git log`). Commit and push again only when the owner asks.

- **Custom Jewellery & Made-to-Order Studio Manager v0.2.0** ([CHANGES](../apps/jewellery-order-tracker/docs/CHANGES.md)):
  - Fixed: bills had no GST (3% on gold, making and stones; "No GST" for an unregistered shop); a gold piece could be delivered unweighed and without its 6-character BIS hallmark HUID; a refund due vanished (balance set to ₹0); gold still at a karigar's bench was counted as lost (each metal entry needed the return at once); **three buttons did nothing** ("+ Issue / Return Metal", "+ Record Payment / Gold", "+ Add Gemstone Lot" called functions that did not exist, so payments could not be entered and an order whose advance did not cover the bill could never be delivered); refusals read "[object Object]"; a made-up design link on every order; a blank delivery date became today; dates a day early; numbers outside the lock; every page squeezed beside a 250 px menu on phones.
  - Added: **Gold with Karigars** (fine gold each karigar holds now, pieces due to a customer within 2 days still at the bench, pieces out over 14 days, losses beyond the allowed wastage to recover in grams and rupees), **Record return** (in parts or complete), making charges as a % of gold value, the metal / payment / gemstone dialogs, a phone layout.
  - Tests: `tests/goldrules.test.mjs` (4, each failing on v0.1.0: checked), `tests/karigars.browser.test.mjs`; three older tests now expect GST and the weighing before delivery. 21/21. An existing copy runs **Set up database sheets** once (5 new columns); orders booked before get 3% GST when finalised unless the shop is unregistered.
- **Photography & Studio Shoot Manager v0.2.0** ([CHANGES](../apps/photo-studio-manager/docs/CHANGES.md)):
  - Fixed: a blank advance was recorded as 30% paid with a "Paid" receipt; a photographer could be booked twice on the same day; the general update could change the stage and skip the payment check; any editor could deliver an unpaid shoot with a hidden switch (now an admin with a written reason, kept on the shoot); dates a day early; numbers outside the lock; the phone top bar pushed "+ New Shoot" off screen.
  - Added: **Date Book** (booked days in the next 45 days with who is free; "Is a date free?"; gear not checked before a shoot within 2 days), and "Book anyway" for a deliberate second, shorter shoot that day.
  - Tests: `tests/datebook.test.mjs` (4, each failing on v0.1.0: checked), `tests/datebook.browser.test.mjs`; the older delivery test now gives a reason. 21/21. No new columns.
- **Construction Measurement & Subcontractor Billing Tracker v0.2.0** ([CHANGES](../apps/construction-billing-tracker/docs/CHANGES.md)):
  - Fixed: every RA bill deducted 10% "advance recovery" for ever, with or without an advance (the contract did not record it; now recovery stops at the advance received, and older contracts keep their behaviour until it is recorded); bills could run past the work order (now refused until it is amended); a payment marked the whole bill paid (now part payments with TDS, "Part Paid" until all in); numbers outside the lock; invented "PMC Consultant" / "BANK-NEFT"; a phone layout.
  - Added: **Money with Clients** (bills waiting for certification, certified bills unpaid, approved work not billed, retention due back after the defect liability period, advance still to recover, 90% of the work order); Work completed / Retention received / Record the advance; a payment dialog; advance and DLP on the contract form.
  - Tests: `tests/money.test.mjs` (4, each failing on v0.1.0: checked), `tests/money.browser.test.mjs`; the older RA-bill test records its advance. 21/21. An existing copy runs **Set up database sheets** once (7 new columns).
- **Insurance Policy & Renewal Manager v0.2.0** ([CHANGES](../apps/insurance-policy-manager/docs/CHANGES.md)):
  - Fixed: a renewal dropped the new premium the form sent (every renewal kept last year's premium and commission); renewal commission never reached the ledger; 18% GST on every premium (individual health and life are exempt since 22 September 2025: GST is now set by the cover and can be changed); a blank sum insured became ₹5,00,000; the WhatsApp notices fell back to a made-up phone number; renewal dates ignored grace periods and break-ins.
  - Added: **What is at stake** under every renewal (motor: no grace, uninsured after expiry, no-claim bonus lost after 90 days; health and life: 30-day grace; others end on expiry), a **WhatsApp reminder** per renewal, a renewal history (`PolicyRenewals`) with its commission in the ledger.
  - Tests: `tests/renewaldesk.test.mjs` (4, each failing on v0.1.0: checked), `tests/renewaldesk.browser.test.mjs`; the old renewal test now uses dates from today (its fixed date would have broken next month), the client-total test no longer expects GST on health. 24/24. An existing copy runs **Set up database sheets** once.
- **Buttons that reached nothing, fleet-wide:** a scan of every kit app found Legal's "Seed Demo Data" (missing function) and its Seed Sample Data and Install triggers (missing server actions), Jewellery's Set up database and Install triggers, and Garage's invoice receipt WhatsApp (`whatsapp.invoiceReceipt`; the action is `whatsapp.billReceipt`). All repaired and clicked in headless Chrome. **Guard:** `tools/tests/page-wiring.test.mjs` fails when an inline handler calls a function the page does not define, or a page action has no server route.
- **Checked:** `npm run validate` 0 errors; tool tests 73/73; app tests 912/912 across 32 apps (Local fakes + headless Chrome; nothing Live; no message sent).
- **Next:**
  1. **Owner:** approve re-pushing the changed Preview templates (now also Jewellery, Photo Studio, Construction, Insurance, and Legal and Garage again); git2tweet key or Ollama if wanted.
  2. The same pass for the next apps, one at a time: Tenant Lease, Solar, Security Staffing, Coworking, Equipment Rental, Inventory, Order Manager, Enquiry & Quote, Property, Agency, Recruitment, Interior, Coaching, Appointment, Invoice, Marketing. Check the core rule first.
  3. Pages squeezed on phones (Jewellery, Photo, Construction were fixed): worth screenshotting every kit app at 390 px.
  4. Seen once under full-suite load (2026-11-16), passed 3/3 alone: Legal's `localindex.test.mjs` "saved record survives a reload" (0 rows after the reload). The preview saves synchronously after each call, so the cause is not clear yet; if it comes back, look at what runs between the create and the reload.

## Previous checkpoint — 2026-11-15 (git2tweet for building in public; CA Practice v0.3.0 and Travel v0.3.0: their core rules fixed and one trade view each; honest copy buttons in 7 apps; Catering v0.2.0: the final guest count; Garage v0.3.0: one invoice per job card, the approved estimate, the delivery board)

- **git2tweet** (owner: "integrate https://github.com/Vex-15/git2tweet.git"): a tool that drafts a tweet from a commit. Its code was read before installing: it takes the last commit's message and up to 6,000 characters of its change, blanks secret-looking lines and skips files such as `.env` and keys, asks Groq's AI (or Ollama on this PC) for a draft, shows it, and opens X's compose page only after a yes. It never posts by itself.
  - Installed for the Windows user with `uv`, first from GitHub pinned to the reviewed commit `d79bf51`; then, at the owner's request ("build and continue"), built with `uv build` from the owner's download (`Downloads\git2tweet-main`, checked identical to `d79bf51`, wheel files compared too) and reinstalled from that wheel (`Downloads\git2tweet-main\dist`). This clone's `.git/hooks/post-commit` prints "git2tweet: tweet this? Run git tweet" (checked on cd40e9e); a new clone needs `git2tweet init`.
  - **This repository is private on GitHub**, so drafting with Groq shows the change to an outside company; Ollama keeps it on the PC. The owner's guide says so: [build-in-public/README.md](build-in-public/README.md) (plain words: set up, daily use, rules, how to turn it off).
  - [AGENTS.md](../AGENTS.md) (Git): AI sessions never run `git tweet` or `git2tweet`; commit messages must be fine to read in public and never name a client.
  - **Owner, once:** `git2tweet config` with a free Groq key, or install Ollama. Not done: the key is the owner's.
- **CA Practice & Compliance Tracker v0.3.0** ([CHANGES](../apps/ca-compliance-tracker/docs/CHANGES.md)):
  - Fixed: the January–March TDS return was due "31 April", a day that does not exist (now 31 May); quarterly (QRMP) GST clients got monthly GSTR-1 and GSTR-3B (now only in the quarter's last month, GSTR-3B by the 22nd or 24th by the state in the GSTIN; GST "None" gets none); a period like "2026-Q3" quietly got a due date 30 days from today (periods are months now, anything else is refused).
  - Added: **Documents to chase**: every client who still owes documents for an open return, overdue and soonest first; one WhatsApp per client lists everything, return by return, in the practice's own name, and records when the client was last chased. TDS returns read by their quarter ("Oct–Dec 2026").
  - Tests: `tests/duedates.test.mjs` (3, each failing on v0.2.0: checked) and `tests/chase.browser.test.mjs`. 20/20. An existing copy runs **Set up database sheets** once (new column) and corrects returns the old generator made (its CHANGES says which).
- **Travel Enquiry & Booking Tracker v0.3.0** ([CHANGES](../apps/travel-booking-tracker/docs/CHANGES.md)):
  - Fixed: trips leaving today were missing from "departing in 7 days" and the urgent documents count (dates from the sheet were compared as timestamps).
  - Added: **Departure Readiness**: confirmed trips in the next 45 days marked Ready, Needs attention or At risk (passport valid 6 months after the return, visas, documents, balance), and one WhatsApp per trip asking the client only for what they can do. A rejected visa shows **Call the client** instead: no message is drafted.
  - Tests: `tests/departures.test.mjs` (3, each failing on v0.2.0: checked) and `tests/departures.browser.test.mjs`. 22/22.
- **Copy buttons said "copied" without waiting for the browser** in 7 apps (15 buttons: CA 3, Travel 2, Agency 3, Recruitment 3, Interior 2, Clinic 1, Salon 1). When the browser refuses (it can inside Google's app frame), the clipboard keeps what was copied before, and staff could paste that, perhaps another client's message, into a client's chat. Now, like Password Locker's `copyText`: the browser's clipboard first, then the older copy command on the selected text, and only if both fail the text stays selected with "press Ctrl+C".
  - Checked: CA's and Travel's browser tests (refused, older command, allowed); the other dialogs by a headless-Chrome script, one per app, all three cases. Guard: `tools/tests/clipboard.test.mjs` fails on any copy button in any app that does not wait. [CODE.md](CODE.md) A15.
- **Banquet & Catering Event Manager v0.2.0** ([CHANGES](../apps/catering-event-manager/docs/CHANGES.md)):
  - Fixed: the bill followed the guests who turned up, never the count the kitchen cooked for; settling twice charged the extras twice (the form sends the extras already on the bill and the server added them again); a blank guest count or rate became 100 guests at ₹1,200; the advance was dated on the event day; the general update could settle an event or type over its payments; dates read a day early; every refusal read "[object Object]"; the kitchen list invented supplier brands, ordered 10 kg of anything that rounded to 0, and doubled when made twice.
  - Added: **Final Count & Countdown**: events in the next 14 days with the final count (due 3 days before, then locked: never billed below it, can only go up), menu and tastings, kitchen list (for the current count? still to order?), staff; **Lock final count**; **WhatsApp host**; the kitchen list scales to a new count; the 8 AM digest lists counts due. Sample events dated from today.
  - Tests: `tests/finalcount.test.mjs` (4, each failing on v0.1.0: checked) and `tests/countdown.browser.test.mjs`. 21/21. An existing copy runs **Set up database sheets** once (5 new columns). Known limit: the kitchen list is a 7-ingredient starter list per guest, not built from the menu (dishes have no recipes yet).
- **Auto Garage & Service Workshop Manager v0.3.0** ([CHANGES](../apps/car-service-manager/docs/CHANGES.md)):
  - Fixed: a job card could be invoiced twice (and the car's visits and spend counted twice); the invoice took its amounts from the page; parts and labour could change after invoicing, and any status could be set (delivered without an invoice); item numbers repeated after a removal; today's revenue missed today's invoices (₹0: payment dates read a day early); the check-in WhatsApp gave every customer a made-up advisor number.
  - Added: **the approved estimate** (recorded with who and when; checkout refused above it until the customer's OK for the new amount is recorded); **Delivery Board** (late, due today, ready for pickup, tomorrow, later; bill against the approved estimate; what is wrong); **New promise date** (first promise kept, moves counted); **WhatsApp update** per car. Sample: one car over its estimate.
  - Tests: `tests/board.test.mjs` (5, each failing on v0.2.0: checked) and `tests/board.browser.test.mjs`. 24/24. An existing copy runs **Set up database sheets** once (6 new columns).
- **Checked:** `npm run validate` 0 errors; tool tests 71/71; app tests 892/892 across 32 apps (Local fakes + headless Chrome; nothing Live; no message sent).
- **Committed and pushed at the owner's request (2026-11-15):** `ab718dd` on `develop`, and `main` fast-forwarded to the same commit (it held nothing else). Another session on this PC also commits and pushes this folder: check `git log -3` before editing.
- **Next:**
  1. **Owner:** set up git2tweet (Groq key or Ollama); approve re-pushing the changed Preview templates (Clinic, Gym, Salon, Dispatch, Legal, CA, Travel, Catering, Garage, and the apps with the security and copy-button fixes).
  2. The same pass for the next apps, one at a time (still to do: Jewellery, Photo Studio, Construction, Insurance, Tenant Lease, Solar, Security Staffing, Coworking, Equipment Rental, Inventory, Order Manager, Enquiry & Quote, Property, Agency, Recruitment, Interior, Coaching, Appointment, Invoice, Marketing). Check the core rule first. Catering could later build its kitchen list from the menu (recipes per dish).

## Previous checkpoint — 2026-11-15 (Security: typed text could run as code in 16 apps, fixed and guarded fleet-wide; Legal v0.2.0)

- **Security (stored script injection), found while reading the Legal app:** 16 of the 30 kit apps put names, notes and other typed text straight into their tables as HTML: template literals in Legal, Car Service, Catering, Construction, Jewellery and Photo Studio; string joins in Appointment Booking, Inventory, Salon, Equipment Rental, Tenant Lease, Solar, Security Staffing and Coworking; names inside button handlers in Clinic and Insurance. A name containing markup ran as code in the browser of whoever opened the page, with that person's permissions (any staff member who can add a record, against the owner). Names with an apostrophe broke buttons. Proven in the Legal preview before the fix.
  - **Fixed** in all 16 pages: every value escaped (`escHtml_`), values in click handlers written as JS strings (`jsArg_`). Two tools in the scratchpad did the edits (a template-literal scanner, and a parser-based rewrite for string joins); every change was then checked by the new test, and four over-escapes it found (markup shown as text) were undone by hand.
  - **Guard:** `tools/tests/injection.browser.test.mjs` opens every kit app's preview, adds markup, quotes and an apostrophe to every human-entered text cell of every table, opens every view, and fails if injected code runs, an element is injected, a button handler no longer parses, or (on the plain sample data) a view shows markup as text. Before the fix it flagged 11 apps (the other 5 were fixed first); now all 30 pass. [docs/CODE.md](CODE.md) A5 says how to pass values to inline handlers.
  - **Not verified live**; each app's published Preview template still has the old page until it is pushed again (owner's go-ahead).
- **Legal Practice & Case Hearing Manager v0.2.0** ([CHANGES](../apps/legal-case-manager/docs/CHANGES.md)): next dates logged on an outcome now become hearings in the diary (before, only the matter got the date, so it never showed on that day's list); a printable **Cause List** tab (next court day by default, by court and item number, with the limitation deadlines of those matters) and **Matters without a next date**; dates leave the server as days (timestamps read a day early in India); numbers taken inside the lock. 21/21.
- **Checked:** `npm run validate` 0 errors; tool tests 70/70; app tests 873/873 across 32 apps (Local fakes + headless Chrome; nothing Live).
- **Next:** CA Practice (the month's due dates with what is waiting on the client) and Travel (departures missing a passport or visa), the same way: check the core rule first, then one view only that trade has. Re-push the changed Preview templates once the owner approves.

## Previous checkpoint — 2026-11-15 (Business identities documented and guarded; Clinic, Gym and Salon v0.3.0: their core rules fixed and one trade-specific view each; Dispatch v0.3.0 documented)

The owner asked why every app looks the same as every other app, and asked for apps dedicated to their business, with features that solve its real problems.

- **Identities** (`shared/ui/skins/`, 17, one per kind of business; every kit app lists exactly one; committed earlier in 080d782): now documented in [shared/README.md](../shared/README.md#what-is-shared) (what each looks like, who uses it, how to add one) and [shared/CHANGES.md](../shared/CHANGES.md); [AGENTS.md](../AGENTS.md) step 4 and [templates/README.md](templates/README.md) say to pick one. The `npm run validate` guards (two identities, an identity above the theme, a hand-pasted copy of a shared block, a page's own `<style>` after the look) are tested now: four new tests in `tools/tests/shared.test.mjs`. One guard was wrong: an identity being switched counted as the page's own style. Fixed.
- **Dispatch Tracker v0.3.0** (built earlier the same day): road board (a lane per truck, pickup city to delivery city), quiet-truck alerts (goods on the truck, no news for 6 hours: rose lane, Call button, digest line), highway identity. Its CHANGES, README, PRD and CONTINUATION now say so.
- **Clinic & Patient Appointment Manager v0.3.0** ([CHANGES](../apps/clinic-patient-manager/docs/CHANGES.md)):
  - Fixed: the same token handed to two patients after a cancellation; any status from any status (Advance on a cancelled appointment marked it Completed); the dashboard read fields the server never sent, so collections showed ₹0 and follow-ups nothing; refused bookings said "successfully booked"; patient messages carried the product's name; a built-in mock filled an unconnected page with invented patients.
  - Added: **Call next** per doctor on the OPD Queue page, and a **waiting-room screen** for a TV (token now being seen per doctor and room, next tokens, refreshed every 20 s, token numbers only: no names on a public screen).
  - Tests: `tests/queue.test.mjs` (6, each failing on v0.2.0: checked) and `tests/queue.browser.test.mjs` (headless Chrome). 24/24.
- **Gym & Studio Membership Manager v0.3.0** ([CHANGES](../apps/membership-manager/docs/CHANGES.md)):
  - Fixed: an expired pass, or no pass at all, was still recorded as "Checked In" (the warning came afterwards); class and PT packs were unlimited (their session count was never used up); a freeze never ended, and a frozen member was told "expired, renew".
  - Added: a **door check** at the check-in station (Let in on which pass and until when, or Do not let in with the reason and the fix: issue, renew, sell a new pack, unfreeze); one session used per visit, in the right room (a PT pack in the PT Studio, the membership on the gym floor); freezes with a last day and an early **Unfreeze** that gives unused days back; **Let in once** with a written reason, recorded with the staff member's e-mail.
  - Tests: `tests/door.test.mjs` (5, each failing on v0.2.0: checked); the old check-in and browser tests now expect the real desk behaviour. 24/24. An existing copy needs **Set up database sheets** once after updating (two new columns).
- **Salon & Spa Appointment Manager v0.3.0** ([CHANGES](../apps/salon-spa-manager/docs/CHANGES.md)):
  - Fixed: a stylist or chair could be double-booked (never checked); the form sent "Chair #1" for every booking; prices and lengths came from the page; booking codes said APT-2026 whatever the year; any status from any status; pop-up messages inserted names as HTML.
  - Added: **Walk-in now** above the day's schedule (free now and for how long, busy until when, on a break, still in service past the planned end) with **Book walk-in**; a clash is refused with the next free time.
  - Tests: `tests/booking.test.mjs` (4, each failing on v0.2.0: checked) and `tests/walkin.browser.test.mjs`. 23/23.
- **Checked:** `npm run validate` 0 errors; tool tests 69/69; app tests 868/868 across 32 apps (Local fakes + headless Chrome; nothing Live). Screenshots of every kit app in light and dark mode, the Dispatch board at phone width, the Clinic queue and its waiting-room screen.
- **Next:**
  1. **Owner:** approve re-pushing the Clinic, Gym, Salon and Dispatch templates; the published Previews are older (`publish-template.mjs push <id> --preview`).
  2. The same pass for the other apps, one at a time: first check that the app's core rule really works (the Clinic's, the Gym's and the Salon's did not), then add one view only that trade has, built from the app's own data. Ideas to check against each app before building: Legal, tomorrow's cause list to print for court; CA, the month's due dates with what is waiting on the client; Travel, departures with a missing passport or visa; Catering, event-day countdown with the pax locked; Garage, a promised-by time per job card.
  3. Other sessions are adding WhatsApp workflows app by app in this same folder: check `git log -3` and recently changed files before editing an app.
  4. Seen once under full-suite load (2026-11-15), not reproduced in three runs alone or in the next full run: the Clinic's `localindex.test.mjs` failed with "Inspected target navigated or closed" (the browser was asked something during a page reload). If it comes back, make that test wait for the reload to finish before its next question.

## Previous checkpoint — 2026-11-15 (Domain Workflows for SMEs, 17 Bespoke Skins, In-App Inbox, Business Settings & Fleet Synchronization)

- **Dedicated SME Business Problem Solving Workflows Built & Verified:**
  - **Agency Client & Retainer Manager (`apps/agency-client-manager/`):** 1-click WhatsApp creative asset review requests (`agency.whatsapp`, `type: 'review'`) with deliverable title, channel, target due date, revision count, and direct HTTPS creative link; monthly retainer billing statements (`type: 'invoice'`) with statement ID, total fee, balance due, and due date; extra-work overage scope proposals (`type: 'overage'`) with scope description, unit count, and estimated fee. Interactive modals with direct WhatsApp launch and text copy across Work Board, Billing, and Scope views. 29/29 tests pass.
  - **Marketing Planner (`apps/marketing-planner/`):** 1-click WhatsApp deliverable briefs (`content.whatsapp`, `type: 'brief'`) for freelance copywriters, creators, and editors with topic, channel, deadline date, format, tag, and brief points; draft review requests (`type: 'review'`) with preview links for manager/client approval; campaign executive briefings (`type: 'campaign'`) with budget vs spend in INR `₹`, lead count, and audience notes. Modals in both Content Pipeline and Campaigns views. 18/18 tests pass.
  - **CA Practice & Compliance Tracker (`apps/ca-compliance-tracker/`):** 1-click WhatsApp document checklist chasing (`compliance.whatsapp`), tax liability and CIN payment approval alerts, and official filing acknowledgement (ARN) confirmations directly in the Statutory Due Date Radar and Filings workflow tables. Multi-mode tabs (`📄 Docs Chase`, `💳 Tax Challan`, `📜 Filed ARN`). 16/16 tests pass.
  - **Travel Enquiry & Booking Tracker (`apps/travel-booking-tracker/`):** 1-click WhatsApp enquiry acknowledgments (`draftEnquiryWhatsapp_`), custom holiday proposal itinerary dispatches (`draftQuotationWhatsapp_`), milestone installment payment dues with white-label bank/UPI details (`draftPaymentWhatsapp_`), and passenger document collection reminders (`draftTravellerDocsWhatsapp_`) via unified `travel.whatsapp` route. Direct `https://wa.me/91XXXXXXXXXX?text=...` URL generation, automatic phone normalization, and dynamic `businessName_()`. 18/18 tests pass.
  - **Recruitment Pipeline (`apps/recruitment-pipeline/`):** 1-click WhatsApp candidate interview invitations (`recruitment.whatsapp`), job offer congratulations with CTC breakdown & target joining date, and client hiring manager feedback chasing for stale submissions (> 3 days). Wired across Overview, Candidate Pipeline, and Interviews tables. 14/14 tests pass.
  - **Appointment Booking (`apps/appointment-booking/`):** 1-click WhatsApp interactive modal (`appointments.whatsapp`) with 4 tabbed modes (`📅 Booking Reminder`, `✗ Missed Session / No-show`, `🙏 Thank You / Feedback`, `🚫 Cancellation Notice`), agenda card WhatsApp triggers, and double-booking conflict clash radar. 31/31 tests pass.
  - **Coaching Academy Manager (`apps/coaching-academy-manager/`):** 1-click WhatsApp multi-mode parent fee reminders (`fees.whatsapp`: `⏰ Fee Reminder`, `🚨 Overdue Notice`, `🧾 Fee Receipt`) and student absenteeism alerts (`class.absentAlert`: `🚨 Absent Alert`, `⏰ Late Arrival`, `🌟 Good Attendance`) directly on class roll call roster with interactive modal, phone overrides, and clipboard copy. 31/31 tests pass.
  - **Inventory Manager (`apps/inventory-manager/`):** 1-click WhatsApp interactive modals for supplier PO dispatch (`po.whatsapp`: `📄 Purchase Order`, `🚚 Delivery ETA Chaser`, `📦 Inward Receipt`) and low-stock reorder restock requests (`inventory.whatsappReorder`: `📦 Restock Order`, `⚡ Urgent Low-Stock`, `📊 Price & RFQ Quote`) directly on PO table rows and the Needs Reorder radar table. 20/20 tests pass.
  - **Order Manager (`apps/order-manager/`):** 1-click WhatsApp interactive modal (`orders.whatsapp`: `📋 Confirm Order / COD`, `🚚 Shipping & Tracking`, `🎉 Delivered & Feedback`, `⚠️ Delivery Delay Alert`) with 1-click row triggers on the main Orders table, step confirmation modal, and detail drawer. 20/20 tests pass.
  - **Sales CRM (`apps/sales-crm/`):** 1-click WhatsApp interactive modal (`followups.whatsapp`) with 4 intent modes (`intro`, `proposal`, `closing`, `followup`), quick snooze buttons (`+1d`, `+3d`, `+1w`), pipeline row triggers, and automated activity touchpoint logging. 30/30 tests pass.
  - **Invoice Manager (`apps/invoice-manager/`):** 1-click WhatsApp interactive modal (`invoices.whatsapp`) supporting 4 modes (`reminder`, `overdue`, `receipt`, `share`) with remaining balance post-partial payments and dedicated table row action buttons. 47/47 tests pass.
  - **Agency Client & Retainer Manager (`apps/agency-client-manager/`):** 1-click WhatsApp deliverable review & asset approval links (`type: 'deliverable'`), monthly billing statement notices (`type: 'billing'`), and retainer renewal updates (`agency.whatsapp`). 29/29 tests pass.
  - **Logistics Dispatch Tracker v0.2.0 (`apps/logistics-dispatch-tracker/`):** Rebuilt `DispatchModule` with sequential gap-free LR numbers (`LR-00001`...), fleet document expiry radar (Fitness, Insurance, Permit), driver trip assignments, interactive road board with truck lanes, highway transit checkpoints, Proof of Delivery (POD) signature collection, "Cash with Drivers" handover ledger, and 6-hour quiet truck transit alerts. 27/27 tests green.
- **Audit & Fleet Hardening Across All 32 Apps:**
  - **Security & Sign-in Fixed (12 apps, #21 Car Service to #32 Coworking):** Corrected `authMode_()` and config that previously caused the shared framework to treat password sign-in as enabled. All apps now strictly enforce Google authentication unless explicitly toggled on by the administrator, and password reset/login routes are gated.
  - **Settings Lookup Standardized (apps #28–#32):** Fixed setting key lookups that previously looked under mismatched prefixes, ensuring admin settings changes persist and take effect immediately.
  - **Daily Operations Digest Scheduling & Dispatch (13 apps):** Ensured all 8 AM morning briefing digests are properly scheduled via installable time-driven triggers, dispatch notifications via `NotificationsModule.notify` (email with retained line breaks + in-app inbox) to all active editors and admins, and enforce once-a-day deduplication.
  - **White-Label Business Name Dynamic Resolution:** Customer-facing messages (WhatsApp, receipts, quotes) dynamically call `businessName_()` rather than hardcoding "AKcelerateHQ ...", allowing template copy owners to white-label their communications cleanly.
  - **Fixed Placeholder Secrets in Customer Templates:** Prevented synthetic/placeholder UPI IDs (`rentals@akceleratehq`) and default WiFi keys from leaking into customer notices unless explicitly configured in settings.
- **17 Dedicated Business Identity Skins (`shared/ui/skins/`):**
  - Designed, tested, and synced 17 bespoke CSS identity skins eliminating visual uniformity across the portfolio:
    - `court.css` (Legal Practice), `workshop.css` (Auto Garage & Machinery), `clinic.css` (Medical OPD), `atelier.css` (Custom Jewellery), `blueprint.css` (Construction & Architecture), `highway.css` (Logistics & Packers/Movers), `festive.css` (Catering & Banquets), `rose.css` (Salons & Day Spas), `arena.css` (Gyms & Fitness), `ledger.css` (CAs & Invoicing), `campus.css` (Coaching Academies), `boarding.css` (Travel Agencies), `estate.css` (Real Estate), `creative.css` (Creative Agencies), `pipeline.css` (Sales & Recruitment), `parcel.css` (D2C & Warehousing), `darkroom.css` (Photo & Media Studios).
  - Assigned each skin in `deployment/manifests/apps.json` for all 30 kit apps, synchronized via `tools/sync-shared.mjs`.
- **Shared UI Enhancements Synced Across All 30 Kit Apps:**
  - **In-App Notification Inbox (`shared/ui/inbox.js`, element `#akc-inbox-ui`):** Added notification bell in top navigation with unread badge counter, sliding popover drawer, unread/all filtering, mark-as-read, direct deep links, and a modal Preferences view allowing staff to toggle email notifications per category (followups, digests, bookings).
  - **Admin Business Settings Modal (`shared/ui/settings.js`, element `#akc-settings-ui`):** Added administrative settings button beside the inbox bell for instant configuration of Business Name, App Name, Address, Tax ID / GSTIN, Support Email, and Brand Colors with real-time server validation. Opted out 6 apps that have dedicated settings screens.
  - Synchronized via `tools/sync-shared.mjs` across all 30 kit apps with zero template collisions; previews rebuilt.
- **Verification, Testing & Git State:**
  - Fixed Windows CRLF tolerance in shared test assertions (`tools/tests/shared.test.mjs`); 65/65 tool tests pass.
  - `npm run validate`: 0 errors, 0 warnings.
  - All feature commits merged to `main` and pushed to `origin/main` and `origin/develop`.
  - Signed-out accessibility check: **32/32 templates** (29 kit + 3 adopted: Password Locker, Invoice Generator, Expense Tracker) confirmed accessible signed-out (`publish-template.mjs status`).
  - Master link tables regenerated at `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md` and `template-links.csv`. Interactive showcase portal updated at `../AKcelerateHQ-Template-Apps/index.html` (265 KB, 29 galleries).
  - Updated manifest `deployment/manifests/apps.json` setting `environments.template.status` to `deployed` for all 29 kit apps.
- **Drive Organiser Prepared:**
  - Verified `AKcelerateHQ-migration-private/drive-organiser/`: simulated 26 moves across the 6,057-item Drive with 0 permission changes, 0 errors, and working undo. Ready for the owner to execute `step1_preview` and `step2_move` in the browser with full Drive permissions.
- **Verification Summary:**
  - `npm run validate`: **0 errors, 0 warnings, 35 notes**.
  - `node --test tools/tests/*.test.mjs`: **65/65 tool tests passed** (including CDP browser automation for inbox & business settings).
  - App suites: **851/851 tests passed across all 32 apps, 0 skipped**.
- **Git Delivery & Branches:** All fleet hardening, 17 skins, UI sync, documentation, and template releases committed cleanly on `develop`, fast-forward merged into `main`, and pushed to `origin/main` and `origin/develop`.

## Previous checkpoint — 2026-11-15 (Fleet Health Restored, Coworking Space & Flexible Desk Booking Manager #32 Built & Verified)

- **Completed AKcelerateHQ Coworking Space & Flexible Desk Booking Manager (#32)** locally (`apps/coworking-space-manager/`). Local preview: [localindex.html](../apps/coworking-space-manager/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/coworking-space-manager/docs/CONTINUATION.md).
- App tests: **21/21** local + headless Chrome, zero skipped:
  - Emerald Teal & Deep Slate visual styling (`--primary: #0d9488`, `--accent: #0f172a`, `--warning: #f59e0b`) with responsive sidebar, 6 real-time KPI accent cards, and dark/light mode toggle.
  - Workstation & Cabin Inventory Board (`DeskInventory` schema) tracking Hot Desks, Dedicated Desks, Private Team Cabins (4-12 seaters), and Conference Rooms with live status (`Available`, `Occupied`, `Reserved`, `Maintenance`).
  - Member Startup & Company Directory (`MemberCompanies` schema) tracking plan tiers, active desks count, GSTIN, security deposits, and primary billing contacts.
  - Flexible Desk Booking & Visitor Check-In (`DeskBookings` schema) supporting Day Passes, Weekly passes, and Monthly leases with instant visitor arrival check-in and WiFi credential issuance.
  - Conflict-Free Meeting Room Scheduler (`MeetingRoomReservations` schema) with automated slot collision detection preventing double-bookings, calculating hourly charges and attendee counts.
  - Corporate Monthly Billing & 18% Statutory GST (`CoworkInvoices` schema) calculating base rent, meeting room overage fees, 18% GST breakdown, security deposit offsets, and payment lifecycle tracking.
  - 1-Click WhatsApp Client Communications: Pre-filled dispatch URLs for Desk Pass Confirmation, Visitor WiFi Access, Meeting Room Reservation, and Monthly Tax Invoice Receipt.
  - Autonomous 8 AM Operations Briefing (`coworkDailyDigest_`) sending today's desk arrivals, active meeting reservations, and expiring passes to the operations desk via email.
  - Full suite verified: 21/21 PASS in 13.3s via `node tools/validate/run-app-tests.mjs --app coworking-space-manager`.
- Marketing content pack and 9 preview screenshots generated in `AKcelerateHQ-Template-Apps/Apps/24 Coworking Space & Flexible Desk Booking Manager/`. Interactive template showcase rebuilt at `AKcelerateHQ-Template-Apps/index.html`.
- Monorepo validation: `npm run validate` (0 errors, 0 warnings, 35 notes), `npm run test:tools` (51/51 pass), and `npm run shared:check` (100% matching).

## Previous checkpoint — 2026-11-14 (Security Guard & Facility Staffing Manager #31 Built & Verified)

- **Completed AKcelerateHQ Security Guard & Facility Staffing Manager (#31)** locally (`apps/security-staffing-manager/`). Local preview: [localindex.html](../apps/security-staffing-manager/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/security-staffing-manager/docs/CONTINUATION.md).
- App tests: **20/20** local + headless Chrome, zero skipped:
  - Midnight Navy & Tactical Blue visual styling (`--primary: #1e3a8a`, `--accent: #0f172a`, `--warning: #eab308`) with responsive sidebar, 6 real-time KPI accent cards, and dark/light mode toggle.
  - Guard Force & Compliance Directory (`GuardProfiles` schema) supporting Armed Security Guards, Unarmed Guards, Head Guards, Lady Guards, Supervisors, and Bouncers with PSARA license verification, Aadhaar records, ex-serviceman status, and uniform tracking.
  - Client Facilities & Post Requirements (`ClientSites` schema) configuring required Day/Night guard headcount, 12h/8h shift windows, and monthly retainer billing rates.
  - Daily Shift Muster Roll Scheduling (`DutyDeployments` schema) tracking post allocation across Main Gate Boom Barrier, Visitor Reception, Basement Parking, and Perimeter Patrol with attendance states (`Present`, `Late`, `Absent / No-Show`, `Reliever Deployed`).
  - Security Incidents & Escalation Logbook (`IncidentReports` schema) tracking trespassers, CCTV faults, fire alarms, and gate damage by severity (`Low`, `Medium`, `High`, `Critical Emergency`) with guard witness and action logging.
  - Monthly Staffing Invoicing & 18% Statutory GST (`MonthlyInvoices` schema) calculating shift headcount rates, overtime adjustments, and statutory 18% GST with payment lifecycle tracking.
  - 1-Click WhatsApp Client Communications: Pre-filled dispatch URLs for Daily Duty Muster Roll, Critical Incident Alert, and Monthly Staffing Billing Invoices.
  - Autonomous 8 AM Operations Briefing (`guardDailyDigest_`) sending active guard deployments, client facilities protected, and unresolved incidents to the operations desk via email.
  - Full suite verified: 20/20 PASS in 13.0s via `node tools/validate/run-app-tests.mjs --app security-staffing-manager`.
- Marketing content pack and 9 preview screenshots generated in `AKcelerateHQ-Template-Apps/Apps/23 Security Guard & Facility Staffing Manager/`. Interactive template showcase rebuilt at `AKcelerateHQ-Template-Apps/index.html`.
- Monorepo validation: `npm run validate` (0 errors, 0 warnings, 34 notes), `npm run test:tools` (51/51 pass), and `npm run shared:check` (100% matching).

## Previous checkpoint — 2026-11-14 (Solar EPC Installation & AMC Maintenance Tracker #30 Built & Verified)

- **Completed AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker (#30)** locally (`apps/solar-installation-tracker/`). Local preview: [localindex.html](../apps/solar-installation-tracker/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/solar-installation-tracker/docs/CONTINUATION.md).
- App tests: **19/19** local + headless Chrome, zero skipped:
  - Solar Amber & CleanTech Slate visual styling (`--primary: #f59e0b`, `--accent: #0f172a`) with responsive sidebar, 6 real-time KPI accent cards, and dark/light mode toggle.
  - Solar Installation Project Registry (`Projects` schema) supporting Residential Rooftops, Commercial Rooftops, Industrial Ground Mounts, and Agricultural Solar Pumps with sequential codes (`SLR-YYYY-NNN`).
  - Automated Statutory Math: Net Customer Cost = Total Project Cost - Approved PM Surya Ghar Subsidies, with shadow-free area and sanction load validations.
  - DISCOM Net Metering Lifecycle Desk (`NetMetering` schema) tracking `NM-NNN`: `Applied` → `Sanction Approved` → `Work Completion Submitted` → `Joint Inspection Scheduled` → `Net Meter Installed & Synchronized` with bi-directional meter serial and sync date.
  - Commissioning Stage Gates: Strict server-side verification blocking plant commissioning without recorded DISCOM bi-directional net meter synchronization.
  - Equipment BOM & Serial Barcode Registry (`EquipmentBOM` schema) tracking individual PV module barcodes (25-year warranty) and on-grid solar inverters (10-year warranty).
  - Annual Maintenance Contracts Manager (`AMCContracts` schema) tracking 1-year, 3-year, and 5-year contracts, annual fees, cleaning frequencies, and renewal extensions.
  - Preventive Maintenance Inspection Logs (`MaintenanceVisits` schema) recording quarterly panel cleaning, inverter heatsink checks, string DC voltages, MTD kWh generation units, and earthing pit resistance in Ohms (flagging issues if > 5.0 Ohms). Auto-advances next AMC scheduled date by 90 days.
  - 1-Click WhatsApp Client Communications: Feasibility & Capacity Proposal, DISCOM Net Metering Update, Plant Commissioned & Grid Synchronization Notice, and AMC Maintenance Service Report.
  - Automated 8 AM Executive Solar Briefing Digest (`solarDailyDigest_`) with script lock and lease control (`LEASE_SOLAR_DIGEST`).
- Built interactive offline preview (`localindex.html`) using `tools/build-localindex.mjs` (349 KB).
- Registered app in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and CI workflows (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Verification: 19 automated tests passing across `app.test.mjs`, `solar.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## Earlier checkpoint — 2026-11-14 (Rental Property & Tenant Lease Manager #29 Built & Verified)

- **Completed AKcelerateHQ Rental Property & Tenant Lease Manager (#29)** locally (`apps/tenant-lease-manager/`). Local preview: [localindex.html](../apps/tenant-lease-manager/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/tenant-lease-manager/docs/CONTINUATION.md).
- App tests: **19/19** local + headless Chrome, zero skipped:
  - Emerald & Slate visual styling (`--primary: #059669`, `--accent: #0f172a`) with responsive sidebar, 6 real-time KPI accent cards, and dark/light mode toggle.
  - Multi-Property & Unit Registry (`Properties` schema) supporting Residential (2BHK, 3BHK, Penthouses), Commercial Offices, and Retail Showrooms with dynamic status tracking (`Vacant`, `Occupied`, `Under Renovation`).
  - Tenant Lease Agreements & Stage Gates (`Leases` schema) tracking full lease lifecycles (`LSE-YYYY-NNN`): `Draft` → `Active In-Force` → `Expiring Soon` → `Renewed` → `Terminated` with security deposit recording, utility billing splits, automatic unit occupancy on execution, and auto-vacancy on termination.
  - Automated Monthly Rent Roll Generator (`RentRoll` schema) creating monthly rent demands (`RNT-YYYY-MM-NNN`) with rent amount, maintenance fees, and commercial 18% GST calculation.
  - Rent Collection & Payment Recording updating payment amounts, remaining balance, late fee assessment, and payment statuses (`Paid`, `Partial`, `Overdue`).
  - Move-Out Security Deposit Settlement Desk (`Deposits` schema) with dedicated deduction calculator for damage repairs and unpaid rent arrears (`DEP-YYYY-NNN`), computing net refundable balance and recording exit settlement.
  - Facility Maintenance Request Lifecycles (`MaintenanceRequests` schema) tracking issues (`TKT-YYYY-NNN`): `Reported` → `In Progress` → `Resolved` → `Closed` with repair costs and responsibility allocation (Landlord vs Tenant).
  - Lease Expiry Countdown Radar with 60-day, 30-day, and overdue alert badges.
  - 1-Click WhatsApp Tenant Notices: Rent Demand Notice, Payment Receipt, 60-Day Renewal Alert, and Move-Out Settlement Breakdown.
  - Automated 8 AM Executive Property Briefing Digest (`leaseDailyDigest_`) with script lock and lease control (`LEASE_PROPERTY_DIGEST`).
- Built interactive offline preview (`localindex.html`) using `tools/build-localindex.mjs` (367 KB).
- Registered app in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and CI workflows (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Verification: 19 automated tests passing across `app.test.mjs`, `lease.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## Earlier checkpoint — 2026-11-14 (Insurance Policy & Renewal Manager #28 Built & Verified)

- **Completed AKcelerateHQ Insurance Policy & Renewal Manager (#28)** locally (`apps/insurance-policy-manager/`). Local preview: [localindex.html](../apps/insurance-policy-manager/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/insurance-policy-manager/docs/CONTINUATION.md).
- App tests: **19/19** local + headless Chrome, zero skipped:
  - Trust Navy & Slate visual styling (`--primary: #1d4ed8`, `--accent: #0f172a`) with responsive sidebar, 6 real-time KPI accent cards, and dark/light mode toggle.
  - Master Policy Ledger (`Policies` schema) covering Health, Motor Comprehensive, Term Life, Commercial Fire & Burglary, Marine Cargo, and Cyber & Liability policies with sequential codes (`POL-YYYY-NNN`).
  - Automated Statutory Math: Net Premium + 18% GST = Gross Written Premium (GWP), and dynamic carrier brokerage calculation based on custom commission percentages.
  - Policy Renewal Expiration Radar with automated urgency tiers (60 Days, 30 Days, 15 Days, and Critical ≤ 7 Days / NCB Loss Risk) to eliminate leaked renewal commissions.
  - 1-Click Renewal Payment Recording automatically extending policy expiry date by 1 calendar year with payment reference and audit logging.
  - Claims Processing Desk (`Claims` schema) tracking full claim lifecycles (`CLM-YYYY-NNN`): `Intimated` → `Surveyor Appointed` → `Documents Submitted` → `Approved / Cashless` → `Settled` / `Repudiated` with claimed, approved, and deductible amounts.
  - Insured Client Portfolio Management (`Clients` schema) with sequential codes (`CLI-NNN`) accumulating total active policies and annual gross written premium contributions.
  - Carrier Brokerage & Sub-Agent Commission Ledger tracking gross commissions, 40% POSP / referral sub-agent sharing, and 60% agency net retained income.
  - 1-Click WhatsApp Client Communications: 30-Day Renewal Notice, 7-Day Urgent Expiry Alert, Claim Intimation Acknowledgment, and Renewal Payment Confirmation.
  - Automated 8 AM Executive Renewal Briefing Digest (`insuranceDailyDigest_`) with script lock and lease control (`LEASE_INSURANCE_DIGEST`).
- Built interactive offline preview (`localindex.html`) using `tools/build-localindex.mjs` (354 KB).
- Registered app in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and CI workflows (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Verification: 19 automated tests passing across `app.test.mjs`, `insurance.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs`.

## Earlier checkpoint — 2026-11-14 (Construction Measurement & Subcontractor Billing Tracker #27 Built & Verified)

- **Completed AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker (#27)** locally (`apps/construction-billing-tracker/`). Local preview: [localindex.html](../apps/construction-billing-tracker/localindex.html); requirements, PRD, and hand-off are in [its docs](../apps/construction-billing-tracker/docs/CONTINUATION.md).
- App tests: **19/19** local + headless Chrome, zero skipped:
  - Safety Amber & Deep Slate styling (`--primary: #d97706`, `--accent: #0f172a`) with responsive navigation and 6 real-time KPI accent cards.
  - Site Contracts Directory (`SiteContracts` schema) with sequential codes (`CNT-YYYY-NNN`), work package values, mobilization advances, retention percentages, completion milestones, and strict stage gates (`Draft` → `Active` → `Work Completed` → `In DLP` → `Retention Released` → `Closed`). Enforces zero outstanding certified balance before entering Defects Liability Period (DLP).
  - Digital Measurement Book (`MeasurementBook` schema) with volumetric dimension formulas (cum: $N \times L \times B \times D$, sqm: $N \times L \times B$, rmt: $N \times L$, nos), location grid tags, unit rates, and total amounts.
  - Consultant Joint Verification Workflow advancing measurement entries to `Approved for Billing`.
  - Running Account (RA) Bills & IPC Compiler (`RunningAccountBills` schema) with automated 5% retention deduction, 2% Section 194C statutory TDS, and mobilization advance recovery adjustments.
  - Subcontractor Trade Ledger (`Subcontractors` schema) with sequential codes (`SUB-NNN`) tracking trade teams across RCC, formwork, steel reinforcement, masonry, plumbing, electrical, and painting with daily labour counts, certified work, advances, and balance payable.
  - Concrete Quality & Site Safety Radar (`SafetyQualityLogs` schema) logging slump tests, 7/28-day cube strength tests, and daily toolbox safety/PPE observations.
  - Defects Liability Period (DLP) Retention Release releasing held retention money once DLP obligations are fulfilled.
  - 1-Click WhatsApp client & contractor communications: Joint MB Measurement Sign-off Request, RA Bill Submission & IPC Notice, Subcontractor Wage & Measurement Voucher, and DLP Retention Claim.
  - Automated 8 AM Site Briefing Digest (`civilDailyDigest_`) with active sites, unbilled approved MB quantity, unpaid certified bills, and safety flags.
- Built interactive offline preview (`localindex.html`) using `tools/build-localindex.mjs` (373 KB).
- Registered app in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and CI workflows.
- Generated marketing content pack (`AKcelerateHQ-Template-Apps/Apps/19 Construction Measurement & Subcontractor Billing Tracker`) including `REEL_SCRIPTS.md`, `SETUP-CHECKLIST.md`, `SOCIAL_MEDIA_KIT.md`, and 9 desktop/mobile screenshots.
- Rebuilt template showcase (`AKcelerateHQ-Template-Apps/index.html`).

## Earlier checkpoint — 2026-11-14 (Full Suite Verification, UI Synchronization Across All 25 Apps & Release Packaging)

- **Synchronized UI components across all 25 kit apps (`18a8aaf`):**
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
- **Full Verification & Health:**
  - `npm run validate`: **0 errors, 0 warnings, 35 notes**.
  - `npm test`: **57/57 tools tests pass, all app tests green**.

## Earlier checkpoint — 2026-11-14 (Custom Jewellery & Made-to-Order Studio Manager #26 Built & Verified)

- **Completed AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager (#26)** locally (`apps/jewellery-order-tracker/`). Local preview: [localindex.html](../apps/jewellery-order-tracker/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/jewellery-order-tracker/docs/CONTINUATION.md).
- App tests: **16/16** local + headless Chrome, zero skipped:
  - Imperial Gold & Deep Velvet Onyx visual styling (`--primary: #b45309`, `--accent: #1e293b`) with responsive navigation and 6 real-time KPI accent cards.
  - Bespoke Order Lifecycle Registry (`Orders` schema) with sequential codes (`JWL-YYYY-NNN`), customer phone, metal karat (22K Yellow Gold, 18K Rose Gold, 18K White Gold, Platinum 950), locked booking gold rate (₹/g), estimated gross & net weights, making charges (Flat or Per-Gram), advance paid, and promised delivery date. Enforced stage progression gate requiring `balanceDue <= 0` before transitioning to `Delivered`.
  - 3D CAD Design Approvals (`CADApprovals` schema) with codes (`CAD-NNN`), versioned render links, designer notes, and client review signoffs (`Pending Review`, `Approved for Casting`, `Revision Requested`) auto-advancing order stage to `CAD Approved`.
  - Certified Gemstone Registry (`Gemstones` schema) with codes (`GEM-NNN`) tracking diamond and precious stone parcels, cut/shape, carats, lab certificates (GIA, IGI, SGL), and mount status (`In Vault`, `Issued to Setter`, `Mounted on Ornament`).
  - Karigar Metal Ledger (`MetalLedger` schema) with codes (`MTL-NNN`) tracking gold issuance, returned scrap, and allowable wastage tolerances against artisan leakage.
  - Pre-Delivery Weight Reconciliation & BIS Hallmarking engine updating final invoices based on actual finished net gold weight × locked gold rate and recording 6-digit alphanumeric Hallmark Unique Identification (HUID).
  - Multi-Channel Payments & Old Gold Exchange (`Payments` schema) with codes (`PMT-NNN`) tracking advance receipts, bank transfers, and old gold purity melt valuations.
  - 1-Click WhatsApp client communications: Booking Confirmation with locked gold rate, 3D CAD Design Review Link & Approval, Workshop Casting & Setting Update, and Ready for Pickup Alert with HUID Hallmark details.
  - Automated morning 8 AM atelier briefing digest (`jewelleryDailyDigest_`) with script lock and lease control (`LEASE_JEWELLERY_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs jewellery-order-tracker` (328 KB). Added product documentation ([PRD](../apps/jewellery-order-tracker/docs/PRD.md), [REVIEW](../apps/jewellery-order-tracker/docs/REVIEW.md), [CONTINUATION](../apps/jewellery-order-tracker/docs/CONTINUATION.md), [MEMORY](../apps/jewellery-order-tracker/docs/MEMORY.md), [CHANGES](../apps/jewellery-order-tracker/docs/CHANGES.md), and [README](../apps/jewellery-order-tracker/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/jewellery-order-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `jewellery-order-tracker` (keyword `JEWELLERY`) under niche `b2b` (`02 Manufacturers, Traders & B2B Suppliers`) in `deployment/templates/catalog.json`. Next expansion backlog app is Construction Measurement & Subcontractor Billing Tracker (`construction-billing-tracker`).
- Marketing pack generated in `../AKcelerateHQ-Template-Apps/Apps/18 Custom Jewellery & Made-to-Order Studio Manager/` with 3 reel scripts, social kit, setup checklist, and 9 automated desktop and mobile screenshots. Rebuilt showcase portal `../AKcelerateHQ-Template-Apps/index.html`.
- Verification: `npm run validate` passes with **0 errors, 0 warnings, 29 notes**; `npm test` passes **51/51 tool tests and 714/714 app tests across all 26 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-14 (Banquet & Catering Event Manager #25 Built & Verified)

- **Completed AKcelerateHQ Banquet & Catering Event Manager (#25)** locally (`apps/catering-event-manager/`). Local preview: [localindex.html](../apps/catering-event-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/catering-event-manager/docs/CONTINUATION.md).
- App tests: **16/16** local + headless Chrome, zero skipped:
  - Royal Saffron Amber & Emerald Parsley visual styling (`--primary: #ea580c`, `--accent: #10b981`) with responsive navigation and 6 real-time KPI accent cards.
  - Banquet Events Lifecycle Registry (`Events` schema) with sequential codes (`EVT-YYYY-NNN`), guaranteed pax, actual pax, agreed per-plate rate, total contract value, advance paid, and balance due. Enforced stage progression gate requiring `balanceDue <= 0` before transitioning to `Settled`.
  - Master Recipe & Menu Engineering (`MenuItems` schema) with sequential codes (`MENU-NNN`) and raw ingredient consumption coefficients.
  - Event Menus & Tasting Notes (`EventMenu` schema) with codes (`EVM-NNN`), dish-level spicy/sweet feedback, chef modifications, and auto-progression from `Tasting Scheduled` to `Tasting Done`.
  - Kitchen Prep BOM (Bill of Materials) (`KitchenPrepBOM` schema) with codes (`BOM-NNN`) calculating bulk kg/L raw ingredients from headcount.
  - Service Staff & Kitchen Brigade Roster (`ServiceStaffRoster` schema) with codes (`STF-NNN`), WhatsApp shift briefing dispatch, and daily wage accounting.
  - Night-of Pax Settlement (`EventBilling` schema) with codes (`BIL-YYYY-NNN`) reconciling extra plates, live counter additions, and generating digital receipts.
  - 1-Click WhatsApp client & crew communications: Booking Confirmation, Tasting Invitation, BEO Details, Staff Roster Call Sheet, and Settlement Receipt.
  - Automated morning 8 AM kitchen briefing digest (`cateringDailyDigest_`) with script lock and lease control (`LEASE_CATERING_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs catering-event-manager` (385 KB). Added product documentation ([PRD](../apps/catering-event-manager/docs/PRD.md), [REVIEW](../apps/catering-event-manager/docs/REVIEW.md), [CONTINUATION](../apps/catering-event-manager/docs/CONTINUATION.md), [MEMORY](../apps/catering-event-manager/docs/MEMORY.md), [CHANGES](../apps/catering-event-manager/docs/CHANGES.md), and [README](../apps/catering-event-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/catering-event-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added template `catering-event-manager` (keyword `CATERING`) under niche `travel` (`10 Travel, Events & Hospitality`) in `deployment/templates/catalog.json`. Next expansion backlog app is Custom Jewellery & Made-to-Order Studio Manager (`jewellery-order-tracker`).
- Marketing pack generated in `../AKcelerateHQ-Template-Apps/Apps/17 Banquet & Catering Event Manager/` with 3 reel scripts, social kit, setup checklist, and 10 automated desktop and mobile screenshots. Rebuilt showcase portal `../AKcelerateHQ-Template-Apps/index.html`.
- Verification: `npm run validate` passes with **0 errors, 0 warnings, 28 notes**; `npm test` passes **51/51 tool tests and 698/698 app tests across all 25 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-14 (Photography & Studio Shoot Manager #24 Built & Verified)

- **Completed AKcelerateHQ Photography & Studio Shoot Manager (#24)** locally (`apps/photo-studio-manager/`). Local preview: [localindex.html](../apps/photo-studio-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/photo-studio-manager/docs/CONTINUATION.md).
- App tests: **16/16** local + headless Chrome, zero skipped:
  - Studio Violet & Aperture Gold visual styling (`--primary: #7c3aed`, `--accent: #f59e0b`) with responsive navigation and 6 real-time KPI accent cards.
  - Live Shoots Lifecycle Registry (`Shoots` schema) with sequential codes (`SHT-YYYY-NNN`), package fees, deposit requirements, balance due, and production stage progression (`Inquiry` → `Booked` → `Pre-Production` → `Shoot Day` → `Proofing` → `Retouching` → `Delivered`).
  - Automated 3-tier milestone installment billing (`MilestonePayments` schema) with sequential codes (`PMT-YYYY-NNN`) (30% Booking Advance, 40% Midway / Shoot Day, 30% Final Delivery) with balance due zero-lock blocking delivery file dispatch before full payment.
  - Digital gear checklists (`GearChecklists` schema) with codes (`GEAR-NNN`), pre-departure packup verification and post-shoot return security audit.
  - Location shot lists (`ShotLists` schema) with codes (`SHOT-NNN`), priority tags, scene lighting notes, and styling props.
  - Proofing gallery manager (`ProofingGalleries` schema) with codes (`GAL-NNN`), client selection locking to eliminate endless client revisions and auto-advance to `Retouching`.
  - 1-Click WhatsApp client communications: Pre-drafted WhatsApp templates for Booking Confirmation, Call Sheet Details, Proofing Selection Ready, and Delivery File Release.
  - Automated morning 8 AM studio briefing digest (`photoDailyDigest_`) with script lock and lease control (`LEASE_PHOTO_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs photo-studio-manager` (384 KB). Added product documentation ([PRD](../apps/photo-studio-manager/docs/PRD.md), [REVIEW](../apps/photo-studio-manager/docs/REVIEW.md), [CONTINUATION](../apps/photo-studio-manager/docs/CONTINUATION.md), [MEMORY](../apps/photo-studio-manager/docs/MEMORY.md), [CHANGES](../apps/photo-studio-manager/docs/CHANGES.md), and [README](../apps/photo-studio-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/photo-studio-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added Category 12 (`12 Creative Studios, Photography & Media Production`, niche `media`) and template `photo-studio-manager` (keyword `SHOOT`) in `deployment/templates/catalog.json`. Next expansion backlog app is Banquet & Catering Event Manager (`catering-event-manager`).
- Marketing pack generated in `../AKcelerateHQ-Template-Apps/Apps/16 Photography & Studio Shoot Manager/` with 3 reel scripts, social kit, setup checklist, and 9 automated desktop and mobile screenshots. Rebuilt showcase portal `../AKcelerateHQ-Template-Apps/index.html`.
- Verification: `npm run validate` passes with **0 errors, 0 warnings, 27 notes**; `npm test` passes **51/51 tool tests and 682/682 app tests across all 24 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Legal Practice & Case Hearing Manager #23 Built & Verified)

- **Completed AKcelerateHQ Legal Practice & Case Hearing Manager (#23)** locally (`apps/legal-case-manager/`). Local preview: [localindex.html](../apps/legal-case-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/legal-case-manager/docs/CONTINUATION.md).
- App tests: **16/16** local + headless Chrome, zero skipped:
  - High-Court Executive Navy & Gold multi-stop gradient visual styling (`--primary: #1e3a8a`, `--accent: #d97706`) with glassmorphic top header, 6 color-coded KPI indicator strips, and responsive navigation.
  - Real-time Court Cause List & Practice Radar tracking Total Active Matters, Hearings Scheduled Today, Upcoming This Week, Urgent Limitations (<7 Days), Pending Out-of-Pocket Disbursements (₹), and Outstanding Legal Fees (₹).
  - Case Matters Registry (`Matters` schema) with sequential codes (`MAT-YYYY-NNN`), forum/court classification (Supreme Court, High Court, District Court, NCLT, DRT, Consumer Forum), case type, opposing party details, presiding judge/bench, and active litigation status.
  - Daily Cause List & Hearing Diary (`Hearings` schema) with sequential codes (`HRG-NNN`), courtroom number, daily item board number, hearing stage (Admission, Framing of Issues, Cross Examination, Final Arguments, Order/Judgment), appearance notes, and atomic next-hearing date sync on parent matter.
  - Statutory Limitation Period Countdown Radar (`LimitationTracker` schema) with sequential numbering (`LIM-NNN`) tracking statutory limitation periods under the Limitation Act 1963 (appeals, written statements, revision petitions, execution) with 4-stage color-coded urgency countdown (30d, 15d, 7d, 2d).
  - Out-of-Pocket Case Disbursements Ledger (`Disbursements` schema) with sequential codes (`DSP-NNN`) tracking court filing fees, process fees, senior counsel briefing retainers, and travel charges, linked to billing status (`Unbilled` ↔ `Billed`).
  - Professional Tax Fee Notes Builder (`FeeNotes` schema) with sequential numbering (`FEE-YYYY-NNN`), professional drafting/hearing appearance charges, automatic aggregation of unbilled disbursements, 18% GST calculation, and multi-mode payment settlement (NEFT/RTGS, UPI, Cheque).
  - 1-Click WhatsApp Client Communications: Pre-drafted WhatsApp templates for Court Hearing Date & Bench Notice, Post-Hearing Outcome & Next Listing Brief, Urgent Statutory Limitation Warning, and Professional Fee Note Bill Receipt.
  - Automated morning 8 AM court diary briefing digest (`legalDailyDigest_`) with script lock and lease control (`LEASE_LEGAL_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs legal-case-manager` (354 KB). Added product documentation ([PRD](../apps/legal-case-manager/docs/PRD.md), [REVIEW](../apps/legal-case-manager/docs/REVIEW.md), [CONTINUATION](../apps/legal-case-manager/docs/CONTINUATION.md), [MEMORY](../apps/legal-case-manager/docs/MEMORY.md), [CHANGES](../apps/legal-case-manager/docs/CHANGES.md), and [README](../apps/legal-case-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/legal-case-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Added Category 11 (`11 Legal, Law Firms & Corporate Compliance`, niche `legal`) and template `legal-case-manager` (keyword `LEGAL`) in `deployment/templates/catalog.json`. Next expansion backlog app is Photography & Studio Shoot Manager (`photo-studio-manager`).
- Verification: `npm run validate` passes with **0 errors, 0 warnings, 26 notes**; `npm test` passes **51/51 tool tests and 666/666 app tests across all 23 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Showcase Portal + Portfolio Expansion #23-#27 + Dist Packaging + Client Factory)

- **Interactive Template Showcase Portal:**
  - Authored `tools/build-template-showcase.mjs`: dynamically compiles `deployment/templates/catalog.json`, `deployment/templates/deployments/registry.json`, and `deployment/manifests/apps.json` into a responsive single-page web app at `../AKcelerateHQ-Template-Apps/index.html` (156 KB).
  - Features real-time client-side search, category filter pills across all 10 business categories, 1-click "Make a Copy" links, setup guide links, reel video script viewing modals, and light/dark theme toggle.
- **Portfolio Expansion Specifications (#23–#27 Authored):**
  - Authored [docs/PORTFOLIO_EXPANSION.md](PORTFOLIO_EXPANSION.md) detailing complete architectural specifications and database schemas for the next wave of high-leverage business applications addressing real lead clusters from `LEAD-NICHES.md`:
    - **#23 Legal Practice & Case Hearing Manager** (`legal-case-manager`, `LEGAL`): Court cause list diary, limitation period radar & legal fee notes.
    - **#24 Photography & Studio Shoot Manager** (`photo-studio-manager`, `SHOOT`): Gear check-in/out, shot list, proofing lock & installment billing.
    - **#25 Banquet & Catering Event Manager** (`catering-event-manager`, `CATERING`): Per-plate costing, menu tastings, kitchen prep BOM & Pax settlement.
    - **#26 Custom Jewellery & Made-to-Order Studio Manager** (`jewellery-order-tracker`, `JEWELLERY`): Gold rate lock, CAD approvals, karat weights & hallmark certs.
    - **#27 Construction Measurement & Subcontractor Billing Tracker** (`construction-billing-tracker`, `MEASURE`): Digital Measurement Book (MB), RA bills & retention release radar.
- **Release Packaging for All 21 Distributable Apps:**
  - Built release packages (`.package.json`) and release notes (`.notes.md`) in `dist/releases/` for all 21 distributable apps via `deployment/scripts/package-app.mjs`:
    - `sales-crm` (v0.4.0), `appointment-booking` (v0.3.0), `invoice-manager` (v0.9.0), `coaching-academy-manager` (v0.7.0), `inventory-manager` (v0.3.0), `order-manager` (v0.1.0), `enquiry-quote-tracker` (v0.1.0), `property-lead-tracker` (v0.1.0), `agency-client-manager` (v0.1.0), `ca-compliance-tracker` (v0.1.0), `recruitment-pipeline` (v0.1.0), `interior-project-tracker` (v0.1.0), `travel-booking-tracker` (v0.1.0), `membership-manager` (v0.1.0), `clinic-patient-manager` (v0.1.0), `logistics-dispatch-tracker` (v0.1.0), `salon-spa-manager` (v0.1.0), `car-service-manager` (v0.1.0), `password-locker` (v1.3.2), `cold-email-engine` (v1.9.0), `equipment-rental-tracker` (v0.1.0).
  - Each package embeds full source code, SHA-256 integrity checksums, declared OAuth scopes, and client tooling scripts.
- **Client Project Factory Tested:**
  - Created test client project at `../client-projects/client-001-sales-crm` via `create-client-project.mjs`.
  - Verified client integrity: `node tooling/check.mjs` passed with 0 warnings; `node tooling/build.mjs` built `build/` cleanly with 0 overrides.
- **Drive Template Fleet Re-Synchronization & Remote Verification:**
  - Re-pushed all older templates on Google Drive (`sales-crm`, `agency-client-manager`, `appointment-booking`, `ca-compliance-tracker`, `coaching-academy-manager`, `enquiry-quote-tracker`, `inventory-manager`, `invoice-manager`, `order-manager`, `property-lead-tracker`) to sync the `WebApp.gs` dialog context fix.
  - Remote verification (`verify-template.mjs`) confirmed bound project files, setup guides, and sharing permissions match disk source byte-for-byte.
  - All 22 templates verified live and accessible signed-out (`node deployment/scripts/publish-template.mjs status` returns `✓` for all 22).

## Earlier checkpoint — 2026-11-13 (Complete Portfolio Packaging + Client Repo Generator + Template Sync)

- **Release Packaging for All 21 Distributable Apps:**
  - Built release packages (`.package.json`) and release notes (`.notes.md`) in `dist/releases/` for all 21 distributable apps via `deployment/scripts/package-app.mjs`:
    - `sales-crm` (v0.4.0), `appointment-booking` (v0.3.0), `invoice-manager` (v0.9.0), `coaching-academy-manager` (v0.7.0), `inventory-manager` (v0.3.0), `order-manager` (v0.1.0), `enquiry-quote-tracker` (v0.1.0), `property-lead-tracker` (v0.1.0), `agency-client-manager` (v0.1.0), `ca-compliance-tracker` (v0.1.0), `recruitment-pipeline` (v0.1.0), `interior-project-tracker` (v0.1.0), `travel-booking-tracker` (v0.1.0), `membership-manager` (v0.1.0), `clinic-patient-manager` (v0.1.0), `logistics-dispatch-tracker` (v0.1.0), `salon-spa-manager` (v0.1.0), `car-service-manager` (v0.1.0), `password-locker` (v1.3.2), `cold-email-engine` (v1.9.0), `equipment-rental-tracker` (v0.1.0).
  - Each package embeds full source code, SHA-256 integrity checksums, declared OAuth scopes, and client tooling scripts.
- **Client Project Factory Tested:**
  - Created test client project at `../client-projects/client-001-sales-crm` via `create-client-project.mjs`.
  - Verified client integrity: `node tooling/check.mjs` passed with 0 warnings; `node tooling/build.mjs` built `build/` cleanly with 0 overrides.
- **Drive Template Fleet Re-Synchronization & Remote Verification:**
  - Re-pushed all older templates on Google Drive (`sales-crm`, `agency-client-manager`, `appointment-booking`, `ca-compliance-tracker`, `coaching-academy-manager`, `enquiry-quote-tracker`, `inventory-manager`, `invoice-manager`, `order-manager`, `property-lead-tracker`) to sync the `WebApp.gs` dialog context fix.
  - Remote verification (`verify-template.mjs`) confirmed bound project files, setup guides, and sharing permissions match disk source byte-for-byte.
  - All 22 templates verified live and accessible signed-out (`node deployment/scripts/publish-template.mjs status` returns `✓` for all 22).

## Earlier checkpoint — 2026-11-13 (Full 22-Template Fleet Published on Google Drive + Marketing Packs & Screenshots + UI Sync)

- **Complete 22-Template Fleet Published on Google Drive:**
  - Published remaining 9 portfolio template apps to Google Drive under the template account (`templates@example.com`) via `deployment/scripts/publish-template.mjs push <id> --preview` and `share <id>`:
    - #14 `recruitment-pipeline` (HIRING)
    - #15 `interior-project-tracker` (PROJECT)
    - #16 `travel-booking-tracker` (TRIP)
    - #17 `membership-manager` (MEMBERS)
    - #18 `clinic-patient-manager` (PATIENT)
    - #19 `logistics-dispatch-tracker` (DISPATCH)
    - #20 `salon-spa-manager` (SALON)
    - #21 `car-service-manager` (GARAGE)
    - #22 `equipment-rental-tracker` (RENTAL)
  - All 22 templates verified accessible signed out via `publish-template.mjs status` (all green checks).
  - Regenerated `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md` and `template-links.csv`.
  - Updated `environments.template.status: "deployed"` and notes in `deployment/manifests/apps.json` for all 9 apps.
- **Shared UI & Token Synchronization:**
  - Added `"shared/ui/"` to `sharedPaths` in `deployment/manifests/apps.json` for apps #19–#22.
  - Ran `npm run shared:sync`: synchronized `shared/ui/theme.css` and rebuilt `localindex.html` across all 4 apps, clearing validator notes.
- **Marketing Content Packs & Automated Screenshot Capture:**
  - Created and ran `tools/generate-marketing-packs.mjs`: generated complete content packs (`REEL_SCRIPTS.md`, `SOCIAL_MEDIA_KIT.md`, and `SETUP-CHECKLIST.md`) across all 9 folders (`06 Recruitment Pipeline` through `14 Equipment & Tool Rental Tracker`) in `../AKcelerateHQ-Template-Apps/Apps/`.
  - Created and ran `tools/capture-preview-screenshots.mjs`: automated CDP capture of 9 to 11 desktop and mobile screenshots per app directly from offline `localindex.html`.
- **Validation & Test Suite Status:**
  - `npm run validate` passes with **0 errors, 0 warnings** (25 notes).
  - `npm test` passes **51/51 tool tests and 650/650 app tests across all 22 apps, 0 skipped** (Local + headless Chrome, not Live).
- **Next Primary Priorities:**
  1. Real-copy verification on a clean/disposable Google account for top templates (following each app's `SETUP-CHECKLIST.md`).
  2. Live account verification & deployment preparation for Product #1 AKcelerateHQ Sales CRM (`apps/sales-crm/docs/CONTINUATION.md`).

## Earlier checkpoint — 2026-11-13 (Equipment & Tool Rental Tracker #22)

- Completed **AKcelerateHQ Equipment & Tool Rental Tracker (#22)** locally (`apps/equipment-rental-tracker/`). Local preview: [localindex.html](../apps/equipment-rental-tracker/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/equipment-rental-tracker/docs/CONTINUATION.md).
- App tests: **18/18** local + headless Chrome, zero skipped. Includes:
  - Industrial Teal, Safety Amber, and Steel Slate multi-stop gradient visual styling (`--primary: #0284c7`) with glassmorphic top header, 6 color-coded KPI indicator strips, and responsive navigation.
  - Interactive Fleet Availability Board tracking Available, On Rent, Under Maintenance, and Retired assets with real-time category filters and search.
  - Machinery & Fleet Registry (`Equipment` schema) with sequential codes (`EQ-001`), hourly/daily/weekly rates, security deposits, and asset locking.
  - Contractor Profiles & Directory (`Customers` schema) with sequential codes (`CUST-001`), GSTIN, site addresses, ID proofs, and rental history.
  - Rental Contract Lifecycle (`Rentals` schema) with automated numbering (`RC-YYYY-NNN`), expected return dates, security deposits, and active asset locking.
  - Digital Return Inspections assessing machine condition, calculating late return fees, assessing repair/damage penalties, and automatic status routing (`Available` ↔ `Under Maintenance`).
  - Itemized Tax Invoicing & Security Deposit Settlement (`Invoices` schema) with sequential numbering (`INV-YYYY-NNN`), rental charges, damage/late fee additions, 18% GST calculation, and deposit deduction settlement.
  - Yard Maintenance & Service Logs (`MaintenanceLogs` schema) with sequential numbering (`MNT-001`) tracking routine servicing, repairs, costs, and mechanic notes.
  - 1-Click WhatsApp Client Communications: Pre-drafted WhatsApp templates for Equipment Dispatch Confirmation, Return Due Reminder, and Contract Settlement Receipt.
  - Automated morning 8 AM equipment rental digest (`rentalDailyDigest_`) with script lock and lease control (`LEASE_RENTAL_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs equipment-rental-tracker` (358 KB). Added product documentation ([PRD](../apps/equipment-rental-tracker/docs/PRD.md), [REVIEW](../apps/equipment-rental-tracker/docs/REVIEW.md), [CONTINUATION](../apps/equipment-rental-tracker/docs/CONTINUATION.md), [MEMORY](../apps/equipment-rental-tracker/docs/MEMORY.md), [CHANGES](../apps/equipment-rental-tracker/docs/CHANGES.md), and [README](../apps/equipment-rental-tracker/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/equipment-rental-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **51/51 tool tests and 650/650 app tests across all 22 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Auto Garage & Service Workshop Manager #21)

- Completed **AKcelerateHQ Auto Garage & Service Workshop Manager (#21)** locally (`apps/car-service-manager/`). Local preview: [localindex.html](../apps/car-service-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/car-service-manager/docs/CONTINUATION.md).
- App tests: **18/18** local + headless Chrome, zero skipped. Includes:
  - Cobalt Garage Blue, Racing Amber, and Charcoal Slate multi-stop gradient visual styling (`--primary: #2563eb`) with glassmorphic top header, 6 color-coded KPI indicator strips, and responsive navigation.
  - Real-time Workshop Operations & Bay Floor Radar tracking Active Job Cards, In Service Bays, Ready for Delivery, Delivered Today, Today's Revenue (₹), and Low Stock Spares, paired with a live 5-Bay Floor visualizer (Hydraulic Lifts, Quick Lube, Denting/Paint, Wash Bay) with live technician occupancy and active job card tracking.
  - Vehicle Check-In & Service Registry (`Vehicles` schema) with automatic repeat vehicle/owner lookup on registration number entry (`MH-12-AB-1234`), odometer tracking, total visit count, and lifetime service spend.
  - Sequential Digital Job Cards (`JobCards` schema) with automated numbering (`JC-YYYY-NNN`) capturing customer complaints, fuel gauge levels (quarter, half, full), inward odometer, promised delivery date, assigned service bay, and technician.
  - Technician Bay Floor Synchronization (`Mechanics` schema) with atomic status updates (`Available` ↔ `Working on Job`) tied to job card workflow progression from check-in to floor service and delivery.
  - Spare Parts Inventory & Automated Stock Decrements (`Parts` schema) with bin/rack storage locations, cost/selling price tracking, automatic stock decrements upon adding parts to job cards, stock restoration upon removal, and low-stock threshold alerts.
  - Itemized Line Items & Bill Builder (`JobCardItems` schema) supporting parts and labour charges with dynamic GST calculation.
  - Itemized Tax Invoicing & Mechanic Release (`Invoices` schema) with sequential numbering (`INV-YYYY-NNN`), parts and labour breakdown, customizable discount, 18% GST calculation, payment mode recording (UPI, Cash, Card), automatic vehicle lifetime spend aggregation, and technician release.
  - 1-Click WhatsApp Client Communications: Pre-drafted WhatsApp templates for Vehicle Check-In Receipt, Estimation Approval Request, Vehicle Ready for Pickup Notification, and Final Tax Invoice Bill Receipt.
  - Automated morning 8 AM workshop operations digest (`garageDailyDigest_`) with script lock and lease control (`LEASE_GARAGE_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs car-service-manager` (356 KB). Added product documentation ([PRD](../apps/car-service-manager/docs/PRD.md), [REVIEW](../apps/car-service-manager/docs/REVIEW.md), [CONTINUATION](../apps/car-service-manager/docs/CONTINUATION.md), [MEMORY](../apps/car-service-manager/docs/MEMORY.md), [CHANGES](../apps/car-service-manager/docs/CHANGES.md), and [README](../apps/car-service-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/car-service-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `car-service-manager` to `templates` under `b2b` in `deployment/templates/catalog.json`; next backlog item is `equipment-rental-tracker` ("AKcelerateHQ Equipment & Tool Rental Tracker").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **51/51 tool tests and 632/632 app tests across all 21 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Salon & Spa Appointment Manager #20)

- Completed **AKcelerateHQ Salon & Spa Appointment Manager (#20)** locally (`apps/salon-spa-manager/`). Local preview: [localindex.html](../apps/salon-spa-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/salon-spa-manager/docs/CONTINUATION.md).
- App tests: **18/18** local + headless Chrome, zero skipped. Includes:
  - Berry Rose, Vibrant Fuchsia, and Violet Orchid multi-stop gradient visual styling (`--primary: #db2777`) with glassmorphic top bar, 6 color-coded KPI indicator strips, and responsive navigation.
  - Real-time Executive Salon & Spa Radar tracking Today's Appointments, Waiting Lounge Guests, In-Service Chairs, Completed Treatments Today, Today's Revenue (₹), Total Revenue, Active Chairs, and Available Stylists.
  - Client Beauty Profiles & Directory (`Clients` schema) with sequential codes (`CLI-001`), hair/scalp characteristics, skin type, chemical/color allergies, patch test notes, preferred stylist, total visits, and lifetime spend.
  - Categorized Service & Treatment Menu (`Services` schema) across Hair Care, Skin & Facial, Hands & Feet, Body & Massage, Makeup & Styling, duration in minutes, standard prices, and required station types.
  - Stylist Floor Roster (`Stylists` schema) with specializations, chair stations, commission percentages, and live operational status (`Available`, `In Service`, `On Break`, `Off Duty`).
  - Appointment Booking & Scheduler (`Appointments` schema) with sequential codes (`APT-2026-001`), duration-based end time calculation, chair station assignment, and status progression (`Scheduled` → `Arrived / Waiting` → `In Service` → `Completed` → `Cancelled`).
  - Atomic stylist floor status synchronization linked to appointment check-in, service start, completion, and cancellation.
  - 1-Click WhatsApp appointment confirmation, upcoming reminder, and post-service follow-up draft generators.
  - Prepaid Packages & Passes Ledger (`Packages` schema) tracking session balances, expiry dates, and 1-click session redemption with automatic status transition to `Exhausted`.
  - POS Invoicing & Checkout System (`Bills` schema) with sequential invoice numbers (`INV-2026-001`), itemized services, tax/discount calculation, stylist gratuity tip, multi-mode payment (UPI, Card, Cash, Package Redemption), and client lifetime spend updating.
  - 1-Click WhatsApp digital invoice receipt draft generator.
  - Automated morning 8 AM salon operations digest (`salonDailyDigest_`) with script lock and lease control (`LEASE_SALON_DIGEST`).
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs salon-spa-manager` (351 KB). Added product documentation ([PRD](../apps/salon-spa-manager/docs/PRD.md), [REVIEW](../apps/salon-spa-manager/docs/REVIEW.md), [CONTINUATION](../apps/salon-spa-manager/docs/CONTINUATION.md), [MEMORY](../apps/salon-spa-manager/docs/MEMORY.md), [CHANGES](../apps/salon-spa-manager/docs/CHANGES.md), and [README](../apps/salon-spa-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/salon-spa-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `salon-spa-manager` to `templates` under `wellness` in `deployment/templates/catalog.json`; next backlog item is `car-service-manager` ("AKcelerateHQ Auto Garage & Service Workshop Manager").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 614/614 app tests across all 20 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Packers & Movers Dispatch Tracker #19)

- Completed **AKcelerateHQ Packers & Movers Dispatch Tracker (#19)** locally (`apps/logistics-dispatch-tracker/`). Local preview: [localindex.html](../apps/logistics-dispatch-tracker/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/logistics-dispatch-tracker/docs/CONTINUATION.md).
- App tests: **17/17** local + headless Chrome, zero skipped. Includes:
  - Vibrant Industrial Amber & Orange gradient visual styling with glassmorphic top header, 6 color-coded KPI indicator strips, and responsive navigation.
  - Real-time Dispatch & Fleet Operations Radar tracking Active Shipments, Today's Pickups, Pending Deliveries, Delivered This Month, Total Collections (₹), and Fleet & Driver availability.
  - Consignment Booking with automated sequential Lorry Receipt bilty numbering (`LR-XXXX`), itemized inventory summaries, declared goods valuation, and comprehensive freight cost structures.
  - 1-Click WhatsApp booking confirmation & bilty generator ready to send to clients.
  - Fleet Register tracking registration numbers, truck models, vehicle types, tonnage capacity, ownership (`Own Fleet`, `Attached`), and fitness/insurance expiry dates.
  - Commercial Driver Roster tracking HMV/MMV driving license numbers, emergency contacts, and active trip assignments.
  - 1-Click fleet & driver assignment updating trip sheets and locking assigned vehicles/drivers to `On Trip`.
  - Highway Transit Checkpoint Logger tracking location stations, odometer remarks, and milestone status progression.
  - 1-Click WhatsApp live transit update draft generator.
  - Proof of Delivery (POD) and unloading confirmation with recipient signature recording and atomic vehicle/driver release.
  - 1-Click WhatsApp delivery confirmation draft generator.
  - Freight Billing Ledger tracking advance booking deposits, packaging charges, and balance freight due at unloading with official receipt numbering (`RCPT-2026-XXX`).
  - 1-Click WhatsApp official freight payment receipt generator.
  - Automated daily 8 AM fleet and dispatch operations briefing digest (`dispatchDailyDigest_`) with script lock and lease protection.
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs logistics-dispatch-tracker` (336 KB). Added product documentation ([PRD](../apps/logistics-dispatch-tracker/docs/PRD.md), [REVIEW](../apps/logistics-dispatch-tracker/docs/REVIEW.md), [CONTINUATION](../apps/logistics-dispatch-tracker/docs/CONTINUATION.md), [MEMORY](../apps/logistics-dispatch-tracker/docs/MEMORY.md), [CHANGES](../apps/logistics-dispatch-tracker/docs/CHANGES.md), and [README](../apps/logistics-dispatch-tracker/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/logistics-dispatch-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `logistics-dispatch-tracker` to `templates` under `b2b` in `deployment/templates/catalog.json`; next backlog item is `salon-spa-manager` ("AKcelerateHQ Salon & Spa Appointment Manager").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 596/596 app tests across all 19 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Clinic & Patient Appointment Manager #18)

- Completed **AKcelerateHQ Clinic & Patient Appointment Manager (#18)** locally (`apps/clinic-patient-manager/`). Local preview: [localindex.html](../apps/clinic-patient-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/clinic-patient-manager/docs/CONTINUATION.md).
- App tests: **17/17** local + headless Chrome, zero skipped. Includes:
  - Clinical Teal & Deep Navy gradient visual styling with glassmorphic top bar, 6 color-coded KPI indicator strips, and responsive navigation.
  - Real-time Clinic & OPD Radar with live queue feed and 7-day follow-up review alerts.
  - Patient Directory with health profiles, blood groups, known allergies, chronic conditions, and emergency contacts.
  - Doctor Roster with specializations, standard consultation fees, chamber numbers, and weekly schedules.
  - Outpatient Appointment Booking with daily sequential doctor token allocation (`Token #1`, `Token #2`) and status lifecycle advancement (`Scheduled` → `Checked In` → `In Consultation` → `Completed`).
  - 1-Click WhatsApp appointment confirmation draft generator.
  - Clinical Consultation recording with vital signs (BP, Pulse, Temp, SpO2, Weight), diagnosis summary, Rx medications course, and ordered lab investigations.
  - 1-Click WhatsApp digital prescription summary generator.
  - OPD Billing Ledger with official receipts (`BILL-2026-XXX`) and multi-mode payment tracking (UPI, Cash, Card, Net Banking).
  - 1-Click WhatsApp payment receipt draft generator.
  - 7-Day Patient Follow-Up Radar with 1-click WhatsApp review reminder generator.
  - Automated daily 8 AM clinic operations briefing digest (`clinicDailyDigest_`) with script lock and lease protection.
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs clinic-patient-manager` (361 KB). Added product documentation ([PRD](../apps/clinic-patient-manager/docs/PRD.md), [REVIEW](../apps/clinic-patient-manager/docs/REVIEW.md), [CONTINUATION](../apps/clinic-patient-manager/docs/CONTINUATION.md), [MEMORY](../apps/clinic-patient-manager/docs/MEMORY.md), [CHANGES](../apps/clinic-patient-manager/docs/CHANGES.md), and [README](../apps/clinic-patient-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/clinic-patient-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `clinic-patient-manager` to `templates` under `wellness` in `deployment/templates/catalog.json`; next backlog item is `logistics-dispatch-tracker` ("AKcelerateHQ Packers & Movers Dispatch Tracker").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 579/579 app tests across all 18 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Gym & Studio Membership Manager #17)

- Completed **AKcelerateHQ Gym & Studio Membership Manager (#17)** locally (`apps/membership-manager/`). Local preview: [localindex.html](../apps/membership-manager/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/membership-manager/docs/CONTINUATION.md).
- App tests: **19/19** local + headless Chrome, zero skipped. Includes:
  - Athletic Emerald Green gradient UI with glassmorphic top header, 6 color-coded KPI indicator strips, and responsive navigation.
  - 1-Click Desk Check-In Console with barcode/phone quick lookup, member profile photo/avatar card, emergency contacts, medical injury alerts, zone gating, and 30-minute duplicate throttle anti-passback protection.
  - Member Directory with comprehensive health and medical injury alert profiles.
  - Plans grid with flexible session packs and unlimited duration passes.
  - Subscription passes (`SUB-2026-XXX`) with automated expiry calculation, fee recording, and pass freeze/suspension extension.
  - Payment ledger with 1-click WhatsApp tax receipt generator.
  - 14-Day Renewal Radar with polite WhatsApp reminder drafts offering early-renewal bonus days.
  - Lapsed Member Win-Back Center with pre-filled WhatsApp 20% comeback discount drafts.
  - Automated daily 8 AM operations briefing digest (`membershipDailyDigest_`) with script lock and lease protection.
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs membership-manager` (322 KB). Added product documentation ([PRD](../apps/membership-manager/docs/PRD.md), [REVIEW](../apps/membership-manager/docs/REVIEW.md), [CONTINUATION](../apps/membership-manager/docs/CONTINUATION.md), [MEMORY](../apps/membership-manager/docs/MEMORY.md), [CHANGES](../apps/membership-manager/docs/CHANGES.md), and [README](../apps/membership-manager/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/membership-manager/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `membership-manager` to `templates` under `wellness` in `deployment/templates/catalog.json`; next backlog item is `clinic-patient-manager` ("AKcelerateHQ Clinic & Patient Appointment Manager").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 562/562 app tests across all 17 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Travel Enquiry & Booking Tracker #16)

- Completed **AKcelerateHQ Travel Enquiry & Booking Tracker (#16)** locally (`apps/travel-booking-tracker/`). Local preview: [localindex.html](../apps/travel-booking-tracker/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/travel-booking-tracker/docs/CONTINUATION.md).
- App tests: **17/17** local + headless Chrome, zero skipped. Includes:
  - Holiday lead enquiry register (`TRP-ENQ-XXX`) with travel dates, passenger counts, budget, and trip style.
  - Itinerary proposals and quotations (`QT-2026-XXX`) with day-wise plans, hotel/meal tiers, dedicated cabs, inclusions/exclusions, net vendor costs, agency gross margins, and GST/TCS tax calculations.
  - 1-click WhatsApp luxury holiday proposal generator.
  - 1-click quotation acceptance auto-generating confirmed bookings (`BKG-2026-XXX`), 3 installment payment milestones (30% advance deposit, 40% mid-payment for vouchers/visas, 30% final balance), and passenger manifest slots.
  - Milestone payment receipting with atomic balance due and total collected recalculation on bookings.
  - 1-click WhatsApp installment payment request generator with agency bank/UPI transfer details.
  - Passenger manifest and document verification radar for passport validity, visa status, and ID verification.
  - 1-click WhatsApp document checklist reminder itemizing passport, photograph, Aadhaar, and PAN card requirements.
  - Supplier purchase vouchers across Airlines, Hotels, Cabs, Activities, and DMCs with confirmation PNRs.
  - Daily 8 AM morning operations briefing (`travelDailyDigest_`) with lease protection alerting on upcoming 7-day departures, urgent pending passenger documents, and overdue milestones.
  - Mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs travel-booking-tracker` (337 KB). Added product documentation ([PRD](../apps/travel-booking-tracker/docs/PRD.md), [REVIEW](../apps/travel-booking-tracker/docs/REVIEW.md), [CONTINUATION](../apps/travel-booking-tracker/docs/CONTINUATION.md), [MEMORY](../apps/travel-booking-tracker/docs/MEMORY.md), [CHANGES](../apps/travel-booking-tracker/docs/CHANGES.md), and [README](../apps/travel-booking-tracker/README.md)).
- Registered app in `deployment/manifests/apps.json`, environment config (`apps/travel-booking-tracker/config/`), and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `travel-booking-tracker` to `templates` in `deployment/templates/catalog.json`; next backlog item is `membership-manager` ("AKcelerateHQ Gym & Studio Membership Manager").
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 543/543 app tests across all 16 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (UI Styling Overhaul & Visual Elevation across Recent Apps)

- **Elevated UI Styling across recent products:** Following user feedback on flat, plain styling, upgraded the visual design system across recent apps (`interior-project-tracker`, `recruitment-pipeline`, and `ca-compliance-tracker`):
  - **Dynamic Multi-Stop Gradients:** Added thematic radial + linear gradient hero banners (`--hero-grad`) in Overview/Radar sections with prominent action buttons.
  - **Color-Coded KPI Accent Strips:** Custom multi-stop gradient indicator bars across all 6 KPI cards (e.g. Teal/Emerald, Indigo/Blue, Amber, Rose, Violet), paired with subtle card gradient backgrounds (`--card-grad`) and hover elevation lifts (`translateY(-3px)`).
  - **Glassmorphism & Nav Polish:** Top bar with `backdrop-filter: blur(10px)` and sticky positioning, active sidebar links with gradient borders, and soft pill-shaped status badges (`.chip.good`, `.chip.warn`, `.chip.danger`) with delicate borders.
  - **Interactive Button & Card Glows:** Primary buttons with vibrant gradients and subtle glow shadows (`--primary-glow`).
- **Rebuilt all 3 local previews:** `node tools/build-localindex.mjs interior-project-tracker`, `recruitment-pipeline`, and `ca-compliance-tracker`.
- **Full Verification Suite:**
  - `npm run shared:check`: Clean match across all apps.
  - `npm run validate`: **0 error(s), 0 warning(s), 18 note(s)**.
  - `npm test`: **47/47 tool tests passed, 526/526 app tests passed across all 15 applications** (0 failed, 0 skipped).
- **Next Backlog Item:** Product #16 — `travel-booking-tracker` (`AKcelerateHQ Travel Enquiry & Booking Tracker`).

## Earlier checkpoint — 2026-11-13 (Interior Project & Payment Tracker)

- Completed **AKcelerateHQ Interior Project & Payment Tracker (#15)** locally (`apps/interior-project-tracker/`). Local preview: [localindex.html](../apps/interior-project-tracker/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/interior-project-tracker/docs/CONTINUATION.md).
- App tests: **18/18** local + headless Chrome, zero skipped. Includes turnkey project registry with carpet area and contract values, itemized Bill of Quantities (BOQ) with unit rates and trade categories, automated 5-stage milestone payment schedule generation (Advance, Approvals/Rough-in, Carcass Assembly, Modular Finishes, Handover Retention), stage payment receipts with balance tracking, 1-click WhatsApp payment request drafts with studio bank details, vendor purchase orders across trade categories (Plywood, Hardware, Marble, Paint, Labour) with delivery tracking, daily site progress logs with workforce manpower headcounts and active trades, 1-click WhatsApp daily site progress updates with Google Drive media links, pre-handover snag and punch list resolution, daily 8 AM briefing digest (`interiorDailyDigest_`) with lease protection, mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs interior-project-tracker` (324 KB). Added product documentation ([PRD](../apps/interior-project-tracker/docs/PRD.md), [REVIEW](../apps/interior-project-tracker/docs/REVIEW.md), [CONTINUATION](../apps/interior-project-tracker/docs/CONTINUATION.md), [MEMORY](../apps/interior-project-tracker/docs/MEMORY.md), [CHANGES](../apps/interior-project-tracker/docs/CHANGES.md), and [README](../apps/interior-project-tracker/README.md)).
- Registered app in `deployment/manifests/apps.json` and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `interior-project-tracker` to `templates` in `deployment/templates/catalog.json`; next backlog item is `travel-booking-tracker`.
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 526/526 app tests across all 15 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (Recruitment Pipeline)

- Completed **AKcelerateHQ Recruitment Pipeline (#14)** locally (`apps/recruitment-pipeline/`). Local preview: [localindex.html](../apps/recruitment-pipeline/localindex.html); requirements, targeted CODE.md review, and hand-off are in [its docs](../apps/recruitment-pipeline/docs/CONTINUATION.md).
- App tests: **13/13** local + headless Chrome, zero skipped. Includes client company directory with placement fee % and replacement guarantee terms, job opening mandates with CTC budgets and skill tags, candidate talent pool with compensation and notice periods, multi-stage application pipeline (Sourced to Joined) with duplicate prevention, structured interview scheduling radar with video links and evaluation outcomes, automated placement fee generation upon candidate joining (`offeredCtc * feePercent / 100`) with replacement guarantee expiry tracking, placement fee billing (Pending Invoice, Invoiced, Paid), 1-click WhatsApp message drafts, morning 8 AM recruiter digest (`recruitmentDailyDigest_`) with lease protection, mobile responsive layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs recruitment-pipeline`. Added product documentation ([PRD](../apps/recruitment-pipeline/docs/PRD.md), [REVIEW](../apps/recruitment-pipeline/docs/REVIEW.md), [CONTINUATION](../apps/recruitment-pipeline/docs/CONTINUATION.md), [MEMORY](../apps/recruitment-pipeline/docs/MEMORY.md), [CHANGES](../apps/recruitment-pipeline/docs/CHANGES.md), and [README](../apps/recruitment-pipeline/README.md)).
- Registered app in `deployment/manifests/apps.json` and workflow files (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
- Moved `recruitment-pipeline` to `templates` in `deployment/templates/catalog.json`; next backlog item is `interior-project-tracker`.
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 508/508 app tests across all 14 apps, 0 skipped** (Local + headless Chrome, not Live).

## Earlier checkpoint — 2026-11-13 (`shared/kit/core/WebApp.gs` dialog fix synced across all 11 kit apps)

- **Fixed spreadsheet dialog boot context (`WebApp.gs`):** `showDialog()` previously only passed minimal branding (`{ page: 'Dialog', appName: brand.appName, brand: brand }`), omitting `boot.user`, `boot.timeZone`, `html.baseUrl`, and failing to invoke `extendPageTemplate_`.
  - When template owners clicked "Open app in dialog", the app evaluated the user as unauthenticated and displayed *"You do not have access yet. Ask the owner to add you in the _Users sheet."*
  - Invoice Manager's dialog lacked its document engine template value.
  - Time-zone sensitive dates defaulted without the business time zone.
- `showDialog()` now mirrors `renderPage_`: constructs full boot context with `pageBoot_({ page: 'Dialog' }, ctx, brand)` using `Auth.context()`, assigns `html.baseUrl`, and invokes `extendPageTemplate_(html)` if present.
- Propagated to all 11 kit apps via `npm run shared:sync`: `agency-client-manager`, `appointment-booking`, `ca-compliance-tracker`, `coaching-academy-manager`, `enquiry-quote-tracker`, `inventory-manager`, `invoice-manager`, `marketing-planner`, `order-manager`, `property-lead-tracker`, `sales-crm`.
- Rebuilt all 11 local previews (`localindex.html`) using `tools/build-localindex.mjs`.
- Added test in `tools/tests/shared.test.mjs` verifying that `showDialog()` provides identical user context, timeZone, and template variables across all kit apps. Tool tests: **47/47**.
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **47/47 tool tests and 495/495 app tests across all 13 apps, 0 skipped**.
- Published template copies in Drive will incorporate this fix on their next push.

## Earlier checkpoint — 2026-11-13 (CA Practice & Compliance Tracker)

- Completed and published **AKcelerateHQ CA Practice & Compliance Tracker (#13)** as a Preview template (`apps/ca-compliance-tracker/`). Local preview: [localindex.html](../apps/ca-compliance-tracker/localindex.html); requirements, targeted CODE.md review, and real-copy checklist are in [its docs](../apps/ca-compliance-tracker/docs/CONTINUATION.md).
- App tests: **15/15** local + headless Chrome, zero skipped. Includes client directory management with PAN/GSTIN/entity-type validation, 1-click recurring obligation generation for GST (GSTR-1, GSTR-3B) and TDS (TDS-26Q) with composite periodKey idempotency, smart document checklists by return type with automatic status progression to "Docs received", WhatsApp document reminder draft generator with 1-click launch, statutory filing workflow, mandatory acknowledgement / ARN recording, edit lock on filed returns, tax liability and challan CIN/BSR references, practice fee billing, statutory due date radar with overdue alerts, daily 8 AM staff digest (`complianceDailyDigest_`), mobile layout, light/dark themes, and injection safety.
- Rebuilt local preview with `node tools/build-localindex.mjs ca-compliance-tracker`. Added product documentation ([PRD](../apps/ca-compliance-tracker/docs/PRD.md), [REVIEW](../apps/ca-compliance-tracker/docs/REVIEW.md), [CONTINUATION](../apps/ca-compliance-tracker/docs/CONTINUATION.md), [MEMORY](../apps/ca-compliance-tracker/docs/MEMORY.md), [CHANGES](../apps/ca-compliance-tracker/docs/CHANGES.md), and [README](../apps/ca-compliance-tracker/README.md)).
- Moved `ca-compliance-tracker` to `templates` in `deployment/templates/catalog.json`; next backlog item is `recruitment-pipeline`.
- Published as Preview: pushed to Google Drive and shared as public reader (`publish-template.mjs push ca-compliance-tracker --preview --allow-dirty` and `share ca-compliance-tracker`). Template Sheet, bound Apps Script project, setup guide, and shortcuts created in `04 Template / 07 Freelancers, CAs & Accounting / AKcelerateHQ CA Practice & Compliance Tracker`.
- Signed-out copy link verified (`publish-template.mjs status` confirms **13/13** templates accessible signed out).
- External links regenerated: `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md` and `template-links.csv`. Full content pack in `../AKcelerateHQ-Template-Apps/Apps/05 CA Practice & Compliance Tracker/` with 3 reel scripts (EN + Hinglish), social media kit, 5-minute setup checklist, and 11 screenshots.
- Verification: `npm run validate` passes with **0 errors, 0 warnings**; `npm test` passes **46/46 tools and 495/495 app tests across 13 apps, 0 skipped** (Local + headless Chrome, not Live). `git diff --check` clean. Real-copy checklist remains the next owner task before promotion. No live copy, triggers, real email/WhatsApp, or Git commit/push executed.

## Earlier checkpoint — 2026-11-13 (Agency Client & Retainer Manager)

- Completed **AKcelerateHQ Agency Client & Retainer Manager (#12)** locally (`apps/agency-client-manager/`). Local preview: [localindex.html](../apps/agency-client-manager/localindex.html); requirements, targeted CODE.md review and real-copy checklist are in [its docs](../apps/agency-client-manager/docs/CONTINUATION.md).
- App tests: **28/28** local + headless Chrome, zero skipped. Includes retainer client management, start-of-month fee/scope snapshotting, deliverable lifecycle (Planned → In progress → Awaiting approval → Changes requested/Approved → Delivered), asset review links, revision locking, customer review portal with authenticated identity check, out-of-scope overage proposals and approvals, monthly billing statements, manual receipts with deduplication and balance bounds, 30-day renewal radar, private daily staff digest (`agencyDailyDigest_`), mobile layout, light/dark themes, and injection safety.
- Fixed UTC day-boundary issue in `src/Index.html` (Intl formatting with business time zone) and resolved modal closing race condition in browser tests.
- Rebuilt local preview with `node tools/build-localindex.mjs agency-client-manager`. Added product documentation ([PRD](../apps/agency-client-manager/docs/PRD.md), [REVIEW](../apps/agency-client-manager/docs/REVIEW.md), [CONTINUATION](../apps/agency-client-manager/docs/CONTINUATION.md), [MEMORY](../apps/agency-client-manager/docs/MEMORY.md), [CHANGES](../apps/agency-client-manager/docs/CHANGES.md), and [README](../apps/agency-client-manager/README.md)).
- Moved `agency-client-manager` to `templates` in `deployment/templates/catalog.json`; next backlog item is `ca-compliance-tracker`.
- Verification: `npm run validate` passed with **0 errors, 0 warnings**; `npm test` passed **46/46 tools and 480/480 app tests across 12 apps, 0 skipped** (Local + headless Chrome, not Live). `git diff --check` passed.
- **Template publication status:** **Published as Preview 2026-11-13**: ran `push agency-client-manager --preview --allow-dirty` and `share agency-client-manager`. Sheet and folder shared as public readers in category 03 Agencies & B2B Services. Signed-out copy link verified (`publish-template.mjs status` confirms **12/12** templates accessible signed out). External TEMPLATE-LINKS.md/csv regenerated; full content pack in `AKcelerateHQ-Template-Apps/Apps/04 Agency Client & Retainer Manager/` with 3 reel scripts, social kit, DM reply template and 11 screenshots. Real-copy checklist remains the next owner task before promotion. No live copy, triggers, real email/WhatsApp, or Git commit/push executed.

## Earlier checkpoint — 2026-11-13 (Property tracker)

- Completed the partial **Property Lead & Site Visit Tracker (#11)** locally. Open [its generated preview](../apps/property-lead-tracker/localindex.html); requirements, targeted CODE.md review and real-copy checklist are in [its docs](../apps/property-lead-tracker/docs/CONTINUATION.md).
- App tests: **26/26** local + headless Chrome, zero skipped. Includes the full lead → reply → matched listing → visit → outcome → booking workflow, phone layout, escaping, UTC day-boundary inputs, sample isolation and booking/visit/digest regression checks. The workflow test now selects a separate future day to avoid the sample agency's default slot after midnight.
- Final verification: `npm run validate` passed with **0 errors, 0 warnings**; `npm test` passed **46/46 tools and 452/452 app tests across 11 apps, 0 skipped** (Local + headless Chrome, not Live). The first aggregate run exposed the browser fixture collision (451/452); after selecting a separate future slot, the complete rerun passed. `git diff --check` passed, and the product docs' local Markdown links resolve.
- **Preview published 2026-11-13 with explicit owner approval** (the owner selected "Publish the Preview template"). Ran `push property-lead-tracker --preview --allow-dirty` and `share property-lead-tracker`: the Sheet/app folder are public readers in category 06. All three bound source files match the local build; copy and setup-guide access were checked signed out. TEMPLATE status is deployed; the live-copy blocker remains. No setup, sample data, triggers, real email/WhatsApp or Git commit/push were executed.
- `publish-template.mjs status` confirms **11/11** template copy links accessible signed out. External TEMPLATE-LINKS.md / CSV regenerated; the property content's copy-link placeholders filled. Publication approval is satisfied; do not ask for it again for this completed artifact.
- Post-publication verification: `npm run validate` 0 errors / 0 warnings; `npm run test:tools` 46/46, zero skipped; source/permissions/public-guide read-back and `git diff --check` passed. Runtime source did not change during publication, so the earlier 452/452 app result remains the latest app run; app suites were not repeated for metadata/docs only. Real-copy setup/auth, triggers and real messages remain unverified.
- External content: `../AKcelerateHQ-Template-Apps/Apps/03 Property Lead & Site Visit Tracker/` has three English/Hinglish reel scripts, social/DM/setup drafts and 13 desktop/phone screenshots. No videos or posts were made. Screens were inspected locally.
- Next: the owner runs the property app's real-copy checklist before promotion or social posting. The publication/content hand-off is complete. Agency Client & Retainer Manager is next for a future build session; do not start another app in this publication turn. The existing Drive organiser and earlier templates' real-copy checks are still owner tasks.
- Product limitations remain explicit: 500 lead/listing screen cap, 200 buyer search results, best-effort digest email without retry, office-wide staff access, plain-Gmail web-app identity and live Google concurrency unverified. See [REVIEW.md](../apps/property-lead-tracker/docs/REVIEW.md).

## Earlier factory state

Test counts measured 2026-11-12 with `npm test` (426/426, Local + headless-Chrome; nothing Live):

| App | Tests |
|---|---|
| Sales CRM | 29 |
| Appointment Booking | 29 |
| Invoice Manager | 46 |
| Coaching Academy Manager | 29 |
| Inventory Manager | 19 |
| Order Manager | 20 |
| Enquiry & Quote Tracker | 20 |
| Marketing Planner | 17 |
| Password Locker | 132 |
| Cold Email Engine | 85 |

**Security (2026-11-07):**
- Sales CRM had its full pre-pilot review: 10 fixes ([SECURITY-REVIEW.md](../apps/sales-crm/docs/SECURITY-REVIEW.md)).
- The review's set-up-function fix (item C) is now in all six kit apps: `setupDatabase`, `seedSampleData` and `installTriggers` refuse web-app visitors. On the old code a visitor became admin, which was checked in each app.
- Password Locker v1.3.1 fixes 7 problems found in the v1.3.0 port (tool sharing, tool secrets skipping the reveal rules, guessable "standard passwords", and others), with 19 new tests; v1.3.2 adds the owner's three decisions (admin-only e-mail changes, CRITICAL tools, 30-day audit log) and 3 more tests. A code read, not a full review ([CHANGES.md](../apps/password-locker/docs/CHANGES.md)).

The per-product rows below describe each app.

| | |
|---|---|
| Product #1 AKcelerateHQ Sales CRM (`apps/sales-crm/`, was LeadFlow) | Consolidated `Code.gs` + `Index.html` SPA. Staff inquiry capture ("Web-to-Lead", editors only), activities, win/loss cycle metrics, customer LTV, CSV export, and admin-only demo data seeding. Security-reviewed 2026-11-07 |
| Product #2 AKcelerateHQ Invoice Manager (`apps/invoice-manager/`, was InvoiceFlow) | Consolidated `Code.gs` + `Index.html` SPA. Itemized GST tax invoices, quote conversion, recurring billing, A/R aging buckets, printable ledger statement, and one-click demo data seeding. |
| Product #3 AKcelerateHQ Coaching Academy Manager (`apps/coaching-academy-manager/`, was CoachFlow) | Consolidated `Code.gs` + `Index.html` SPA. Batches, admissions pipeline, student attendance tracking, fee installment plans, exam grades tracking, and one-click demo data seeding. |
| Product #4 AKcelerateHQ Appointment Booking (`apps/appointment-booking/`, was SlotFlow) | Consolidated `Code.gs` + `Index.html` SPA. Online bookings, Google Calendar sync, iCal (.ics) export, staff scheduling, status transitions, and one-click demo data seeding. |
| Product #5 AKcelerateHQ Inventory Manager (`apps/inventory-manager/`, was StockFlow) | Consolidated `Code.gs` + `Index.html` SPA. Warehouse stock levels, low-stock reorder alerts, supplier POs, goods receiving, physical stocktake audit, and one-click demo data seeding. |
| Product #6 AKcelerateHQ Marketing Planner (`apps/marketing-planner/`, was ReachFlow) | Prototype, not for sale. Campaigns with budget/spend tracking, CPL lead attribution, monthly editorial calendar. |
| Product #7 AKcelerateHQ Password Locker (`apps/password-locker/`, was Pass-Locker) | Generic, white-label company password vault (added 2026-10-29): company profile & branding page, a live-like `localindex.html` and a clasp deploy tool. Multi-file `src/`. In-app default name is the neutral "Password Locker". **Live web app released** (target `dev`, v1) and a **shareable template** published; setup steps in [../apps/password-locker/README.md#two-ways-to-run-it](../apps/password-locker/README.md#two-ways-to-run-it). Next: the owner opens the live link once and approves (first-visit setup), then the live checklist in [../apps/password-locker/docs/CONTINUATION.md](../apps/password-locker/docs/CONTINUATION.md). Its stored keys (`PASSLOCKER_*` Script Properties, crypto labels) were kept on purpose |
| Product #8 AKcelerateHQ Cold Email Engine (`apps/cold-email-engine/`) | **Migrated in** (2026-11-06) from `akceleratehq-cold-email-engine` @ `310bfbb` (v1.9.0). Status `imported`. LIVE (`live@example.com`) runs in the operator's production environment (nothing here touched it). Record: [migration/migrations/cold-email-engine/AUDIT.md](migration/migrations/cold-email-engine/AUDIT.md). |
| Local outreach utilities (2026-11-07) | Two code-only helpers are proposed for this repository: a Script-Properties-based WhatsApp API connector and a lead-to-import CSV exporter. Neither is integrated into an app or deployed. Export data is written to the OS temp directory; lead datasets and the contact-filled dashboard remain local and are not part of the change. |
| Repository structure | Every app in `apps/<app-id>/` with the standard layout (`src/`, `tests/`, `config/`, `docs/`, `app.config.json`, `README.md`). Top level: `apps/`, `clients/`, `deployment/`, `docs/`, `tools/` + README, AGENTS, SECURITY, CONTRIBUTING. Products #1–#7 moved and renamed 2026-11-06 (`git mv`, history kept) |
| Master repository | [Manifest](../deployment/manifests/apps.json) with DEV/DEMO/LIVE/TEMPLATE per app; [migration framework](migration/README.md); `npm run validate` + `npm test`; CI [validate.yml](../.github/workflows/validate.yml) (+ gitleaks). Workflows `validate-app`, `deploy-dev` (one app, manual) and `release-app` (from `main`) are built but have not run against Google yet. DEMO/LIVE/TEMPLATE are designed only ([RELEASE-PIPELINE.md](../deployment/RELEASE-PIPELINE.md)) |
| Client collaboration system (2026-11-06) | **Committed and pushed.** It includes: [clients/client-template/](../clients/client-template/README.md); release packages (`deployment/scripts/package-app.mjs`); `create-client-project.mjs`; the client tooling (`deployment/tooling/`: check, build, update-core, deploy); the client registry example and its validation; the plain-language guides ([getting-started](getting-started/START_HERE.md), github-guide, clasp-guide, client-onboarding, collaboration, deployment); SECURITY.md and CONTRIBUTING.md. Status and manual steps: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) |
| Architecture | **Strict 2-File Architecture** for products #1–#6: only `Code.gs` (backend), `Index.html` (frontend SPA) and `appsscript.json` (GAS manifest); self-contained, no `include()`. Password Locker and the Cold Email Engine are multi-file. **Shared framework (2026-11-07):** the 16 framework modules of #1–#6 live once in [shared/kit/](../shared/README.md). Each app's `Code.gs` keeps a synced copy (`npm run shared:sync`); `npm run validate` fails on a differing copy. Change them only in `shared/` |
| Live deployment | #1–#6, #9 and #10: no live projects; Sales CRM, Appointment Booking, Invoice Manager, Coaching Academy Manager, Inventory Manager, Order Manager and Enquiry & Quote Tracker are published as Preview **templates** (2026-11-12, see "Template apps track"). Password Locker: DEV project `dev` + template (pushed 2026-10-29, not live-verified). Cold Email Engine: production, managed from its legacy repository |
| Test suite | **426/426** app tests across 10 apps + **45/45** tool tests (`npm test`, 2026-11-12; Local, plus headless-Chrome tests). `npm run validate`: 0 errors, 0 warnings. The local preview (`localindex.html`) refuses Date arguments in `google.script.run` calls, as Google does |
| Git | Historical 2026-11-06/07 development on the private monorepo before the open-source merge into `google-apps-script-skills`: client collaboration system + restructure committed on `develop` and fast-forwarded to `main`, CI & date fixes, Sales CRM security review (`6a2bffa`), Password Locker v1.3.0 enterprise features ported + v1.3.1/v1.3.2 fixes (`7e60b15`), and `shared/` extraction (`597cffb`). Remaining open points for Password Locker are under "Still open" in [apps/password-locker/docs/CONTINUATION.md](../apps/password-locker/docs/CONTINUATION.md). |

## Template apps track (started 2026-11-12)

**Measured 2026-11-12:**
- `npm run validate`: 0 errors;
- `npm test`: tools 45/45; apps 426/426 across 10 apps (Local + headless Chrome; nothing Live).

| | |
|---|---|
| Program | [templates/README.md](templates/README.md): where things live, the publish tool, the owner's Preview decision, "build the next template app" steps, multi-model rules |
| Published | 11 templates (checked signed out 2026-11-13) in `04 Template/<category>/<app>/` on the template account (the folder itself is public by link since 2026-11-12; the Drive organiser moves it into `AKcelerateHQ Workspace/`, see [deployment/README.md](../deployment/README.md#google-drive-folders-by-environment-template-account)), each app folder + Sheet shared by link. 8 pushed by the tool (Order Manager, Enquiry & Quote Tracker, Property Lead & Site Visit Tracker + 5 kit apps, all **Preview**), 3 moved in with unchanged links (Password Locker, Invoice Generator, Expense Tracker) |
| New apps | #9 [AKcelerateHQ Order Manager](../apps/order-manager/) (D2C) and #10 [AKcelerateHQ Enquiry & Quote Tracker](../apps/enquiry-quote-tracker/) (B2B), 20/20 tests each, Preview templates |
| Tool | `deployment/scripts/publish-template.mjs`, 10 tests; IDs in git-ignored `deployment/templates/deployments/registry.json` |
| Content | `../AKcelerateHQ-Template-Apps/`: TEMPLATE-LINKS.md, lead-niche counts, Order Manager reel scripts + social kit + screenshots, quick posts for the others, HANDOFF.md |
| Not verified | no copy has been set up by a real account (Live); nothing committed |

**Next:**
1. Owner: make one real copy of Order Manager (5 minutes; the checklist is in its [CONTINUATION](../apps/order-manager/docs/CONTINUATION.md)). Then promote the templates that work.
2. Owner: decide on committing this work (all of it is on `develop`, uncommitted).
3. Property Lead & Site Visit Tracker publication/content checkpoint is complete (2026-11-13); the owner tests a real copy before promotion. Agency Client & Retainer Manager is now the first catalog backlog entry for a future build session.

## Next step for the client collaboration system

1. **Owner, manual setup** ([IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) section 3):
   - the GitHub organisation on the Team plan;
   - branch protection on `main` and `develop`;
   - the `dev` environment and its secrets;
   - a decision on whether each client gets its own deploy account;
   - a Git identity: done for this repository (local); a global one is still unset.
2. ~~**Fix audit F6**~~: done 2026-11-07 (business time zone for "today", regression test; the same bug class fixed in three more apps). The Validate check can now be required by branch protection.
3. **First real DEV deploy** of one app (Sales CRM): set up its DEV project once by hand, set `environments.dev.status` to `configured`, run **Deploy to DEV**.
4. **Pilot client:** run the 12 pilot tests (IMPLEMENTATION_STATUS.md section 5), starting with "who does the web app run as after an agency update".

## Next step (highest-leverage)

**Take AKcelerateHQ Sales CRM to a live pilot**, the single thing that validates the factory thesis:
1. Live-verify it on a throwaway Google account using the checklist in [../apps/sales-crm/docs/CONTINUATION.md](../apps/sales-crm/docs/CONTINUATION.md):
   - deploy;
   - run `setupDatabase` and `installTriggers`;
   - run the reminder loop, and confirm the e-mail and the Pipeline follow-up screen;
   - decide the access model for a Gmail owner (see the first decision below).
2. ~~Security review + CODE.md checklist~~: done 2026-11-07, 10 fixes in ([SECURITY-REVIEW.md](../apps/sales-crm/docs/SECURITY-REVIEW.md)). Item C (the same set-up fix in the other five kit apps) is done too. Open there: A (sign-in decision), B, D–G. Each other app still needs its own full review before it pilots.
3. Put it in front of one target customer for a two-week paid pilot.

## Migration track (parallel to the pilot)

The owner does these first:
- make `akceleratehq-cold-email-engine` private (personal data in its public history);
- record which version LIVE runs;
- rotate the OpenRouter key if it was ever saved to a shared or copied sheet;
- check the 12 old Drive files whose IDs are in this repository's history;
- protect `main` and `develop`, and create the GitHub Environments `dev`, `demo`, `live` and `template`.

Then:
1. Create DEV and DEMO projects for the Cold Email Engine with synthetic leads, and a synthetic lead workbook so `npm run test:ui` can run. Verify both in a browser.
2. Fix S3 (the OpenRouter key written to the Settings sheet) in its own change.
3. LIVE: compatibility and rollback (rehearse on DEV), then acceptance, the first LIVE release from `main`, and archival. Follow [migration/MIGRATION_CHECKLIST.md](migration/MIGRATION_CHECKLIST.md); the app's copy is `migration/migrations/cold-email-engine/CHECKLIST.md`.
4. Run `deploy-dev.yml` (now built) for the first time only after a manual DEV deploy has worked ([RELEASE-PIPELINE.md](../deployment/RELEASE-PIPELINE.md)).
5. Migration candidate #2: `akceleratehq-apps` (expense-tracker, invoice-generator). Audit its `share-template.js` / `validate-apps.js` for reuse first.

## After that

- **All six cores are built** (breadth-first, 2026-10-20, at the owner's direction). The next phase is **live-verify + pilot** (start with Sales CRM and Appointment Booking) and **perfecting each one** from its own `docs/CONTINUATION.md`. Order and rationale: [PORTFOLIO.md](PORTFOLIO.md).
- Keep **#6 Marketing Planner** a prototype; don't sell it.
- ~~`shared/` for the duplicated kit code~~: done 2026-11-07 ([shared/README.md](../shared/README.md)). Still copied per app: the test helpers and each `Index.html`.
- Revisit pricing with real delivery/support time once a pilot runs.

## Decisions waiting on you

- **How staff sign in when a client uses plain Gmail** (blocks the Sales CRM pilot unless the client has Google Workspace).
  - Google hides visitor e-mails in "execute as me" web apps outside a Workspace domain.
  - Options:
    - Workspace clients only;
    - app passwords (`AUTH_MODE=password`, untested live);
    - "execute as the user" + share the spreadsheet (weak).
  - Details: Sales CRM SECURITY-REVIEW.md item A.
- A deploy account per client, or one shared development account (credentials guide, section 5).
- GitHub organisation and plan; whether to move this repository into the organisation.
- Confirm or reorder the build sequence (a concrete buyer in any niche overrides it).
- WhatsApp reminders yes/no (WABA + approved templates cost per customer).
