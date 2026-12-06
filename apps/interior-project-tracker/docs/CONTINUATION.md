# CONTINUATION — AKcelerateHQ Interior Project & Payment Tracker

## Current State
- **Product**: Product #15 AKcelerateHQ Interior Project & Payment Tracker (`apps/interior-project-tracker/`).
- **Niche**: `interiors` (Folder `09 Interior Design, Construction & Architecture`), keyword `PROJECT`.
- **Backend**: Strict consolidated `src/Code.gs` (203 KB) with 14 shared core framework modules, `InteriorProjectsModule` feature logic, schemas, and routes.
- **Frontend**: Responsive single-page web app in `src/Index.html` (32 KB) with Overview radar, Projects, Milestones, BOQ Items, Vendor POs, Site Logs, Snags, and Settings tabs. Light/dark theme toggle, accessible dialogs, and mobile layout.
- **Preview**: Offline preview built in `localindex.html` (324 KB) using in-memory V8 Google services fakes.
- **Tests**: 18/18 tests passing (unit smoke, domain workflows, offline localindex, headless Chrome CDP browser integration).
- **Global Checks**: `npm run validate` clean (0 errors, 0 warnings); `npm run shared:check` clean.
- **Template Deployed**: Published to Google Drive as Preview template (`PROJECT`), shared by link, signed-out copy and guide access checked.
- **Content Pack**: Complete content pack generated in `../AKcelerateHQ-Template-Apps/Apps/07 Interior Project & Payment Tracker/` (3 reels EN/Hinglish, social media kit, DM reply template, setup checklist, and 10 screenshots).

## Hand-off Checklist for Next Operator
1. **Real-Copy Verification**:
   - Make a copy from the verified copy link and run `setupDatabase` and one project flow.
   - Promote to verified status once tested.
2. **Social Assets**:
   - Record reels and schedule posts using pre-written copy.

## Known issues (audit 2026-11-14)

Fixed on 2026-11-14 & 2026-11-15: see [CHANGES.md](CHANGES.md). All resolved:

1. ~~**Daily digest:**~~ Implemented with public `interiorDailyDigest()` trigger handler dispatching notifications via `NotificationsModule.notify` with script lock deduplication (`LEASE_INTERIOR_DIGEST`).
2. ~~**Published Preview is older:**~~ Pushed and published on 2026-11-15 via `publish-template.mjs push interior-project-tracker --preview`. Signed-out copy link verified.
