# Working now

The task in flight, written **before** the work starts and updated after every step, so that any account or AI tool can pick it up if this session stops without warning. Rules: [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md). The long history is in [../CONTINUATION.md](../CONTINUATION.md); this file holds only the current task.

| | |
|---|---|
| **Status** | stopped cleanly |
| **Updated** | 2026-11-21, early hours |
| **By** | Antigravity |
| **Agent** | app-pass |
| **Branch** | `develop` (commit `9c786f7`; `main` not moved: it changes only by an approved release) |

## Next: `logistics-dispatch-tracker` pass (app-pass)

1. [x] **`insurance-policy-manager` listing** (listing-writer): `deployment/gumroad/listings/insurance-policy-manager.md`, setup guide (1 page PDF outside repo), upload pack (`limits: ok`). `products.json`: status `listing drafted`. Gumroad draft owed (needs connector on Claude account).
2. [x] **`inventory-manager` pass & listing** (app-pass & listing-writer):
   - Fixed PO number collision with existing records on file; removed hardcoded `AKcelerateHQ` from brand in `Config.gs` (removed from `KNOWN_VENDOR_NAMES`); fixed blank phone crash in WhatsApp preview; filtered discontinued products from auto-draft and reorder; excluded cancelled POs from supplier totals; added `po.cancel` route and Cancel button in UI; added whole number validation; sample data protection.
   - 8 failing tests on fixed clock in `tests/inventoryrules.test.mjs` (all failed on v0.4.0, now passing; 28/28). Version bumped to v0.5.0. Rebuilt preview.
   - Listing drafted in `deployment/gumroad/listings/inventory-manager.md`; guide (1 page PDF) and pack built (`limits: ok`). `products.json`: status `listing drafted`. Gumroad draft owed (needs connector).
3. [ ] **`logistics-dispatch-tracker` pass** (app-pass):
   - Walk through a real day on fakes: check fleet assignment, quiet trucks, cash with driver, status transitions, and WhatsApp messages.
   - Write failing tests on a fixed clock before fixing.
   - Money on server, dates through project time zone formatter, server role checks.
   - Bump version to v0.4.0 in `app.config.json`, `apps.json`, `products.json`.
   - Rebuild preview (`node tools/build-localindex.mjs logistics-dispatch-tracker`).
   - Run tests, `npm run validate`, `npm test`.
4. [ ] **`logistics-dispatch-tracker` listing, guide & pack** (listing-writer):
   - Draft `deployment/gumroad/listings/logistics-dispatch-tracker.md`.
   - `node tools/build-setup-guides.mjs logistics-dispatch-tracker`, `node tools/gumroad-pack.mjs logistics-dispatch-tracker`.
   - Update `products.json` status to `listing drafted`.
5. [ ] Then queue continues: equipment-rental-tracker, car-service-manager, sales-crm, agency-client-manager, recruitment-pipeline; then Wave 3.

## Done this session (2026-11-20/21)

- Insurance Policy & Renewal Manager v0.3.0: listing drafted, 1-page setup guide and upload pack built (`limits: ok`).
- Inventory Manager v0.5.0: full pass with 8 failing tests on fixed clock first, fixes, v0.5.0 bump, preview rebuild, 28/28 tests passing. Listing drafted, 1-page setup guide and upload pack built (`limits: ok`).
- Checks passing: `npm run validate` 0 errors, 0 warnings, 35 notes; `npm test` tools 101/101, apps 977/977 across 32 apps (Local fakes + headless Chrome; not Live).

- Gumroad: unpublished US$29 drafts for Salon, Gym, Appointment Booking, Property, Coworking and CA, each read back equal to its pack; Enquiry's Version row 0.2.1. The store: 11 products, all unpublished. No covers, files, copy links; nothing published; no Gumroad ID in the repository.
- Coworking v0.2.0 (pass, listing, guide, pack, draft). CA Practice & Compliance Tracker v0.4.0 (pass, listing, guide, pack, draft). Insurance Policy & Renewal Manager v0.3.0 (pass only). Details: [../CHANGES.md](../CHANGES.md) and each app's `docs/CHANGES.md`.
- Checks: see the latest checkpoint in [../CONTINUATION.md](../CONTINUATION.md).

## Blocked on the owner

- Real-copy check of each of the 11 drafts, then "promote `<app>` to verified" (Business Edition link, files, tour). Store settings. Appointment Booking's three decisions (hours in code, the "Group session" default, the time-zone line). Pushing the free templates again from the PC with the template registry: every fixed version is newer than the published template.
