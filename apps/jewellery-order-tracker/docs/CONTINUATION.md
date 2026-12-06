# Continuation Guide — AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

## Current Status

- Product #26 is fully built, tested, and verified locally.
- **Version 0.2.0 (2026-11-16):** GST on the bill, hallmark and weighing before handover, refunds kept, metal tracked with each karigar until it comes back, Gold with Karigars page, the metal/payment/gemstone dialogs that were missing, a phone layout ([CHANGES.md](CHANGES.md)). The published Preview template is older until the owner approves a re-push. An existing copy runs **Set up database sheets** once.
- Test suite: `21/21` passed (`app.test.mjs`, `jewellery.test.mjs`, `goldrules.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`, `karigars.browser.test.mjs`). Local fakes and headless Chrome; not live-verified.
- Local preview: `localindex.html` (328 KB) functional and tested via CDP.

## Next Steps for Production Deployment

1. Configure Google Cloud OAuth credentials and deploy to target Google Sheet via clasp.
2. Initialize database schema via `setupDatabase()`.
3. Set up time-driven 8 AM atelier briefing trigger via `installTriggers()`.
4. Connect WhatsApp business API webhook or web intent for artisan and client notifications.

## Known issues (audit 2026-11-14)

Fixed on 2026-11-14 & 2026-11-15: see [CHANGES.md](CHANGES.md). All resolved:

1. ~~**Daily digest:**~~ Implemented with public `jewelleryDailyDigest()` trigger handler dispatching notifications via `NotificationsModule.notify` with script lock deduplication (`LEASE_JEWELLERY_DIGEST`).
2. ~~**Product copies of framework functions:**~~ Cleaned up; redundant redeclarations removed.
3. ~~**Internal table isolation:**~~ Tables protected against direct generic writes.
4. ~~**No settings screen:**~~ Added 2026-11-15 via shared `shared/ui/settings.js` business settings modal (accessible beside inbox bell).
5. ~~**Published Preview is older:**~~ Updated and pushed on 2026-11-15 via `publish-template.mjs push jewellery-order-tracker --preview`. Signed-out copy link verified.
