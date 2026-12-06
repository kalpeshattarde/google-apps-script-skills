# CONTINUATION — AKcelerateHQ Salon & Spa Appointment Manager

**Product ID:** `salon-spa-manager`  
**Current State:** Product #20 built, fully tested, documented, published as Preview on Google Drive, with complete marketing content pack and screenshots.  
**Test Status:** 26/26 tests passing (2026-11-19: `app.test.mjs`, `salon.test.mjs`, `booking.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`, `walkin.browser.test.mjs`).  
**Version:** 0.4.0 (2026-11-19): every visit paid once at its booked price, prepaid sessions within their validity, days and times read as Sheets keeps them, no invented text to clients. Before that, 0.3.0 (2026-11-15): no double-booked stylist or chair (refused with the next free time), menu prices, statuses in order, **Walk-in now** ([CHANGES.md](CHANGES.md)). The published Preview template is v0.2.0 until the owner approves a re-push.  
**Monorepo Status:** `npm run shared:check` green, `npm run validate` zero errors (0 errors, 0 warnings).

---

## 1. Accomplishments

1. **Standard 2-File Architecture**:
   - `apps/salon-spa-manager/src/Code.gs` (189 KB) incorporating all 14 shared core modules, `SalonModule`, `SCHEMAS`, and `APP_ROUTES`.
   - `apps/salon-spa-manager/src/Index.html` (76 KB) featuring a responsive SPA with Berry Rose & Vibrant Fuchsia gradients, 6 color-coded KPI cards with gradient accent indicator strips, Executive Salon & Spa Radar, Appointments Scheduler, Client Beauty Profiles & Allergy Tracker, Services Menu, Stylist Floor Roster, Prepaid Packages & Passes, POS Invoicing & Billing, and 1-click WhatsApp message draft generators.
   - `apps/salon-spa-manager/src/appsscript.json` with minimal Google Workspace scopes.
2. **Environment Manifests & Configuration**:
   - `app.config.json` configured with `srcDir: "src"`.
   - `config/defaults.json`, `config/DEV.json`, `config/DEMO.json`, `config/LIVE.json`, `config/TEMPLATE.json` created.
3. **Shared UI & Local Preview**:
   - Synchronized `shared/ui/theme.css` via `npm run shared:sync`.
   - `localindex.html` built (378 KB) with offline IndexedDB database and role simulation.
4. **Template Publication (Preview)**:
   - Published to Google Drive under the template account (`SALON`), shared by link, verified accessible signed out.
5. **Marketing Content Pack & Screenshots**:
   - Optional external marketing content pack (`../AKcelerateHQ-Template-Apps/Apps/12 Salon & Spa Appointment Manager/`, kept outside this repo): 3 reels EN/Hinglish, social kit, DM reply template, setup checklist, and 10 screenshots.

---

## 2. Next Immediate Task

1. Test real-copy setup and salon appointment booking workflow on a clean Google account using `SETUP-CHECKLIST.md`.
2. Produce video reels from pre-written scripts.

## Known issues (audit 2026-11-14)

Fixed on 2026-11-14 & 2026-11-15: see [CHANGES.md](CHANGES.md). All resolved:

1. ~~**Daily digest:**~~ Implemented with public `salonDailyDigest()` trigger handler dispatching notifications via `NotificationsModule.notify` with script lock deduplication (`LEASE_SALON_DIGEST`).
2. ~~**Product copies of framework functions:**~~ Cleaned up; redundant redeclarations removed.
3. ~~**Business name hard-coded:**~~ Fixed 2026-11-15 using dynamic `businessName_()` helper.
4. ~~**No settings screen:**~~ Added 2026-11-15 via shared `shared/ui/settings.js` business settings modal (accessible beside inbox bell).
5. ~~**Published Preview is older:**~~ Pushed and published on 2026-11-15 via `publish-template.mjs push salon-spa-manager --preview`. Signed-out copy link verified. Updated again on 2026-11-16 from `ab58e02` (v0.3.0, read back identical).

6. ~~**A booking past midnight stopped blocking its slot; "today" was UTC's day:**~~ Fixed 2026-11-17 with tests (see [CHANGES.md](CHANGES.md)). Remaining limit: a booking just after midnight on the next date does not see one that ran over from the night before.
7. ~~**Package and bill numbers said 2026 for ever and could repeat; package expiry from UTC's day:**~~ Fixed 2026-11-19 with a fixed-clock test (see [CHANGES.md](CHANGES.md)). Not yet in the published template.
8. ~~**A bill's amounts came from the page; a visit counted at booking; packages past expiry; invented text to clients; days from Date cells:**~~ Fixed 2026-11-19 in v0.4.0 with tests (see [CHANGES.md](CHANGES.md)). Not yet in the published template; not checked live.
