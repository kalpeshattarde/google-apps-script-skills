# Continuation Guide — AKcelerateHQ Banquet & Catering Event Manager

## Current Status

- Product #25 is fully built, tested, and verified locally.
- **Version 0.2.0 (2026-11-15):** final guest count (locked 3 days before; bill never below it), honest settlement, Final Count & Countdown page with the host's WhatsApp ([CHANGES.md](CHANGES.md)). The published Preview template is older until the owner approves a re-push. An existing copy runs **Set up database sheets** once.
- Test suite: `21/21` passed (`app.test.mjs`, `catering.test.mjs`, `finalcount.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`, `countdown.browser.test.mjs`). Local fakes and headless Chrome; not live-verified.
- Known limit: the kitchen list is a starter list of seven ingredients per guest, not built from the event's menu (dishes have no recipes yet).
- Local preview: `localindex.html` (385 KB) functional and tested via CDP.

## Next Steps for Production Deployment

1. Configure Google Cloud OAuth credentials and deploy to target Google Sheet via clasp.
2. Initialize database schema via `setupDatabase()`.
3. Set up time-driven 8 AM kitchen briefing trigger via `installTriggers()`.
4. Connect WhatsApp business API webhook or web intent for crew and client notifications.

## Known issues (audit 2026-11-14)

Fixed on 2026-11-14 & 2026-11-15: see [CHANGES.md](CHANGES.md). All resolved:

1. ~~**Daily digest:**~~ Implemented with public `cateringDailyDigest()` trigger handler dispatching notifications via `NotificationsModule.notify` with script lock deduplication (`LEASE_CATERING_DIGEST`).
2. ~~**Product copies of framework functions:**~~ Cleaned up; redundant redeclarations removed.
3. ~~**Business name hard-coded:**~~ Fixed 2026-11-15 using dynamic `businessName_()` helper.
4. ~~**No settings screen:**~~ Added 2026-11-15 via shared `shared/ui/settings.js` business settings modal (accessible beside inbox bell).
5. ~~**Published Preview is older:**~~ Pushed and published on 2026-11-15 via `publish-template.mjs push catering-event-manager --preview`. Signed-out copy link verified.
