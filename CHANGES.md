# Changelog

All notable changes to the kit. Dates are ISO (YYYY-MM-DD). The format follows "Keep a Changelog": Added, Changed, Fixed, Security, Known gaps.

## [Unreleased]

### Added / Changed (Open-source Unification — 2026-12-06)

- **Unified Repository (`apps/` + Skills Kit):** Merged the 32-application business portfolio (`apps/`, `shared/`, `clients/`, `deployment/`, `docs/`, validation/packaging/sync tools) into `google-apps-script-skills` as a single open-source repository.
- **Privacy & Open-Source Scrubbing:** Removed personal names, phone numbers, personal/operational emails, local workstation paths, and live Sheet/Script/deployment IDs across `apps/`, `templates/`, `sharable-app-templates/`, `deployment/`, `skills/`, `tests/`, and documentation.
- **Documentation & CI Updates:** Updated `README.md`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/`, `CONTINUATION.md`, and `.github/workflows/validate.yml` for the unified layout.

### Added

- **Google Sites Web App Deployment & Embedding Skill (`gas-google-sites`)** (2026-12-07):
  - Added portable skill `skills/gas-google-sites/SKILL.md` (registered in `catalog/src/skills.mjs`, `SKILL.md`, `README.md`, `SKILL-AND-RECIPE-GUIDE.md`, `AGENT-SETUP.md`, and `CONTEXT.md`; counts updated to `72` specialized skills / `73` total; cross-linked from `gas-web-app-access`, `gas-deployment-maintenance`, `gas-html-service`, and recipes 05 & 21). Documents both the active Apps Script `/exec` + Google Sites **Insert > Embed > By URL** / **Full page embed** workflow and the deprecation status of `developers.google.com/workspace/sites/docs/developers_guide` (Google Sites Data API for Classic Sites only) and `SitesApp`.
  - Added opt-in embedding support in `templates/backend/Config.gs` (`ALLOW_EMBED: false` default) and `templates/backend/WebApp.gs` (`xFrameOptionsMode_()` returning `HtmlService.XFrameOptionsMode.ALLOWALL` only when `APP.ALLOW_EMBED` or Script Property `ALLOW_EMBED=true`), preserving `XFrameOptionsMode.DEFAULT` clickjacking protection by default, with tests in `tests/backend.test.mjs` and `tests/gas-local.test.mjs`.
  - Added verified official documentation links (`xFrameOptionsMode`, `sitesDevelopersGuide`, `sitesEmbedHelp`, `sitesPublishHelp`, `sitesCustomDomain`) in `catalog/src/docs.mjs` and recorded sourced platform facts in `research/sources.md`.

- **Slide-over Activity & Audit Drawer, Orders Card Grid View Switcher, Multi-Segment Stacked Distribution Bar, and GAS Config Exporter (Session UX8)** (2026-11-15):
  - **Slide-over Activity & Audit Drawer (`.drawer-backdrop`, `.drawer-panel`, `.drawer-head`, `.drawer-body`):**
    - Right slide-in panel with smooth spring entry triggered by header "Activity" button (`#btnOpenDrawer`).
    - Chronological event stream covering Apps Script triggers, Razorpay webhooks, Drive asset creation, and LockService lifecycle.
    - Accessible dialog semantics (`role="dialog"`, `aria-modal="true"`), close trigger (`#btnCloseDrawer`), click-outside dismissal, and keyboard `Escape` dismissal.
  - **Table vs Card Grid View Mode Switcher for Orders (`#orderViewToggle`, `.orders-card-grid`, `.order-item-card`):**
    - Segmented toggle buttons (`[ ☷ Table ]` and `[ ⊞ Cards ]`) to effortlessly switch between high-density table and rich card grid.
    - Responsive card layout displaying status pills, plan badges, bold currency amounts, and `.btn-view-order` triggers wired to the Order Details Modal.
  - **Multi-Segment Stacked Portfolio Distribution Bar (`.progress-stacked`, `.progress-segment`, `.stacked-legend`):**
    - Added to Velocity & SLAs panel: 4-segment allocation bar showing Reconciled (58%), In Production (24%), Intake (12%), and Escalated (6%).
    - Accessible progress bar with percentage tags, monetary tooltip hints, and color-coded legend dots.
  - **Studio Apps Script Config Exporter (`#copyGasConfig`):**
    - Added "Copy GAS config" action in Studio header, copying clean `const APP_THEME_CONFIG = { ... }` configuration directly for Apps Script backends (`Code.gs` or `Branding.gs`).
  - **System Parity & Starter Generation:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`) and `ThemeStudio.html`.
    - Synchronized all starters, ThemeStudio, tokens, and guide (`templates/sharable-app-templates/ui-options/`).
    - Automated tests pass 7/7 (`theme-options.test.mjs`) and 14/14 (`static.test.mjs`).

- **Pipeline Kanban Board, Attachment KYC Dropzone, Header Notification Popover, and Theme JSON Exporter (Session UX7)** (2026-11-14):
  - **Pipeline Kanban Board View (`.kanban-board`, `.kanban-col`, `.kanban-card`):**
    - Added 5th navigation tab: "Pipeline Board" (`#tabPipeline`, `#panelPipeline`).
    - 4 distinct operational stages: *1. Intake & Proposal*, *2. CAD & Spec Review*, *3. Setting & Production*, *4. Ready for Dispatch*.
    - Interactive cards with order codes, client names, price/tier tags, and `.btn-move-next` stage advancement triggers.
    - Card click opens the Order Details Modal dialog with live parameter binding.
  - **Attachment & KYC Dropzone Widget (`.dropzone`, `.file-chip-list`, `.file-chip`):**
    - Dashed file dropzone inside `#clientForm` with cloud upload icon, hover states, and interactive file chips (`gst_certificate_2026.pdf`, `pan_verification.png`).
    - Wired chip deletion button (`.file-chip-del`) to dynamically remove attachments from the DOM.
  - **Header Notification Bell & Flyout Popover (`.header-notif-wrap`, `.notif-btn`, `.notif-popover`):**
    - Bell icon in top header with unread badge counter (`3`).
    - Clickable popover displaying real-time system alerts (Razorpay Webhook payment, Email quota alert, GSTN IRN verification).
    - Dismissable via click-outside, and wired `#btnMarkRead` to clear badge and toast status.
  - **Studio Theme JSON Exporter (`#copyJson`):**
    - Added "Copy theme JSON" button in Studio header actions, copying active tokens formatted as JSON via `copyText(JSON.stringify(tokens(), null, 2), 'Theme JSON')`.
  - **System Parity & Starter Generation:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`) and `ThemeStudio.html`.
    - Synchronized all starters, ThemeStudio, tokens, and guide (`templates/sharable-app-templates/ui-options/`).
    - Passed all unit, static, and browser tests in both repositories.

- **Interactive Order Details Modal Dialog, Modern Form Toggle Switches, Currency Input Addons, Quarterly Comparative Bar Chart, and 🎲 Shuffle Mood Harmonizer (Session UX6)** (2026-11-14):
  - **Interactive Order Details Modal Dialog (`.modal-backdrop`, `.modal-box`, `.modal-head`, `.modal-summary-grid`):**
    - Accessible dialog with `role="dialog"`, `aria-modal="true"`, frosted glass backdrop filter blur, and pop-in spring animation.
    - Summary grid presenting Client Name, Subscription Plan, Invoice Amount, and Payment Status with status pill color coding.
    - Full keyboard and pointer dismissals: Close button (`#btnModalClose`), Done button (`#btnModalDone`), Backdrop click-outside, and `Escape` key event listener.
    - Wire interactive row inspection on `.btn-view-order` table triggers with live parameter binding from row `data-*` attributes.
    - Interactive "Print Receipt" trigger (`#btnModalPrint`) dispatching feedback toast.
  - **Modern Toggle Switch Inputs (`.switch-row`, `.switch-label-wrap`, `.switch`, `.switch-slider`):**
    - Clean toggle switch control using native checkbox semantics, smooth sliding transition, focus ring indicators (`:focus-visible`), and theme primary color activation.
    - Integrated into client registration form (`#clientForm`) for "Auto-Generate GST E-Invoice" toggle.
  - **Currency & Unit Input Addon Groups (`.input-addon-group`, `.input-addon`, `.input-addon-end`):**
    - High-density flexbox input group with currency prefix (`₹`) and interval suffix (`/ mo`), supporting seamless `:focus-within` outline illumination.
    - Integrated into client registration form (`#clientForm`) for monthly retainer amounts.
  - **Multi-Bar Quarterly Comparative Performance Chart (`.bar-comp-grid`, `.bar-comp-stage`, `.bar-pillar`, `.bar-target`, `.bar-actual`):**
    - Dual-pillar performance comparison for Q1–Q4 target vs. actual metric tracking.
    - Theme primary gradient fill and glow on actuals with theme surface fill on targets, complete with percentage completion labels (112%, 108%, 116%, 88%).
  - **Studio Instant Palette Mood Shuffler (`#btnShuffleMood`):**
    - `🎲 Shuffle` button in Instant Mood Harmonizer that randomly picks from 12 curated, contrast-compliant harmonic palettes.
    - Automatically derives full brand harmony tokens via `ThemeExport.deriveBrand` and immediately applies them to the live preview canvas.
  - **System Parity & Starter Generation:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`) and `ThemeStudio.html`.
    - Passed all 472 kit tests (`node tests/run-all.mjs`), 7/7 `theme-options.test.mjs`, and 14/14 `static.test.mjs`.

- **Batch Selection Floating Action Bar, Interactive Column Sorting, Quota Meters, Avatar Stacks, and Studio Custom CSS Live Injector (Session UX5)** (2026-11-14):
  - **Batch Selection & Floating Action Bar (`.batch-bar`, `.batch-count`, `.batch-actions`):**
    - Select-all header checkbox (`#selectAllOrders`) and row selection checkboxes (`.order-select`).
    - Floating action pill bar automatically reveals with smooth animation on selection, showing selected count and quick batch triggers (*Mark Paid*, *Export CSV*, *Clear Selection*).
  - **Interactive Column Header Sorting & Table Footer Pagination (`.sort-btn`, `.sort-icon`, `.table-foot`, `.btn-page`):**
    - Clickable column sort headers for Order ID, Client Name, and Monetary Amount with directional indicator icons (`▲`, `▼`, `↕`).
    - Responsive table pagination footer displaying active row range (`1–4 of 4`) and Prev/Next navigation controls.
  - **Operational Capacity & Resource Quota Meters (`.meter-grid`, `.meter-card`, `.meter-track`, `.meter-fill`, `.meter-meta`):**
    - 3 system quota meters: Daily Workspace Email Quota (82% used, warning fill), Script Execution Time Budget (40% used, primary gradient fill), and Sheet Cell Capacity (14% used, success fill).
  - **Stacked Collaborator Avatar Group (`.avatar-stack`, `.avatar-item`, `.avatar-dot`, `.avatar-more`):**
    - Overlapping circular avatar rings with team initials, theme-bordered rings, online/away status indicators, and overflow counter (`+3`) integrated into the top header.
  - **Theme Studio Live Editing Supercharge:**
    - **Preset Quick Search Filter (`#presetSearch`):** Fast real-time theme filter matching title, tier, and description.
    - **Gradient Angle Slider (`#slideGradAngle`):** Real-time 0° to 360° rotation control for the primary gradient.
    - **Glass Backdrop Blur Slider (`#slideBlur`):** 0px to 30px slider control for frosted glass card diffusion.
    - **Live Custom CSS Overrides (`#customCssInput`, `#studioCustomCss`):** Interactive textarea allowing real-time CSS injection directly into the live preview canvas.
  - **System Parity & Cross-Repository Sync:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`), `ThemeStudio.html`, and `reference/ui-ux-templates-guide.md`.
    - Synchronized all 16 starters, `ThemeStudio.html`, and guide (later unified into `templates/sharable-app-templates/ui-options/`).
    - Synchronized shared theme stylesheet across all 25 kit apps with `0 errors, 0 warnings` in `npm run validate`.
    - Automated tests pass 7/7 (`theme-options.test.mjs`), 14/14 (`static.test.mjs`), 55/55 tools tests, and all build `--check` commands clean.

- **16 Card Architecture Styles, Operational Velocity Cards, Accordion Drawers, 5-Star CSAT, and Palette Mood Harmonizer (Session UX4)** (2026-11-14):
  - **Expansion to 16 Modular Card Styles (`CARD_STYLES` in `tools/lib/theme-options.mjs` & `ThemeStudio.html`):**
    - Added 4 advanced architectural card styles:
      - 13. `morphic-inset`: Neumorphic soft-carved inset card with debossed dual-shadow depth and recessed indicators.
      - 14. `holographic`: Holographic iridescent card with subtle multi-angle spectral gradient border and specular highlights.
      - 15. `bento-grid`: Bento-style asymmetric card with compact rounded headers, accent corner pill, and modular density.
      - 16. `retro-terminal`: Retro CRT phosphor terminal card with monospace headings, scanline border, and amber/green text accents.
    - All 16 card styles generated dynamically in Theme Studio and supported seamlessly across all 16 starter templates.
  - **Differentiated Frontend Components, Visuals & Graphics:**
    - **4th Tab Navigation Strip:** Added "Velocity & SLAs" tab (`#tabMetrics`, `#panelMetrics`) to the multi-tab navigation strip.
    - **Operational Velocity Cards (`.velocity-grid`, `.velocity-card`):** 3 metric cards featuring responsive SVG area trend charts, sparkline stroke fills, and delta indicators (Revenue Velocity ▲24.8%, Dispatch Latency ▼42m, SLA Compliance 99.4%).
    - **Interactive Accordion Workflow Drawers (`.accordion-card`, `.accordion-item`, `.accordion-trigger`):** Collapsible audit protocols (GST 2.0 Reverse-Charge & E-Invoice Audit, Payment Reconciliation & Dunning Cadence, Priority Escalation Matrix) with animated chevron toggles and expanding content panels.
    - **Interactive 5-Star CSAT Rating Widget (`.rating-widget`, `.rating-star`):** Interactive star SVGs with click and hover handling, dynamic score feedback, and toast notification integration.
  - **Theme Studio Live Editing & Mood Harmonizer:**
    - **Instant Palette Mood Harmonizer (`#moodHarmonizer`):** Added 6 1-click harmonized palette mood buttons (Forest Emerald, Sunset Coral, Cyber Neon, Royal Gold, Ocean Azure, Imperial Velvet) using `ThemeExport.deriveBrand` to immediately update primary, accent, and sidebar tokens with live contrast check recalculation.
  - **System Parity & Sister Repo Sync:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`), `ThemeStudio.html`, and `reference/ui-ux-templates-guide.md`.
    - Synchronized all 16 starters, `ThemeStudio.html`, `theme-tokens.css`, and reference guide (later unified into `templates/sharable-app-templates/ui-options/`).
    - Automated tests pass 7/7 (`theme-options.test.mjs`) and 472/472 full suite.

- **Multi-Tab Navigation, Filter Chips, Radial Gauge Cards, Activity Timeline Stream, and Preset Tier Filters (Session UX3)** (2026-11-14):
  - **Multi-Tab Navigation Strip (`.tab-strip`, `.tab-btn`, `.tab-badge`):** Accessible ARIA tablist for sub-views ("Recent Orders", "Target Completion", "Activity Stream") with live view switching and badge counters.
  - **Filter Chips Tag Cloud (`.chip-group`, `.chip`, `.chip-count`):** Interactive toggle chips for plan type filtering with count badges and reset handling.
  - **Radial Target Completion Progress Cards (`.progress-card`, `.ring-svg`, `.ring-bar`):** High-impact SVG circular stroke gauges with percentage labels for goals (e.g. 88% revenue pacing, 92% retention).
  - **Live Fulfillment Activity Stream (`.timeline`, `.timeline-node`, `.timeline-meta`):** Vertical event stream with status-coded nodes (success, info, warning) and responsive layout.
  - **Empty State Illustration Box (`.empty-box`, `.empty-graphic`):** Clean SVG graphic and guidance message displayed when search/filter queries return zero rows, with "Reset all filters" button.
  - **Theme Studio Live Editing Enhancements:**
    - Preset tier filters (`#tierFilters`): 1-click filter for `All (16)`, `Normal`, `Elevated`, `Premium`, `Ultra-Premium`, and `Modern`.
    - Text color picker (`pickText`): Direct customization of `--theme-text` color with live WCAG AA contrast check.
  - **System Parity & Sister Repo Sync:**
    - Rebuilt all 16 starters (`starter-01` through `starter-16`) and `ThemeStudio.html`.
    - Synchronized all 16 starters, `ThemeStudio.html`, and tokens (later unified into `templates/sharable-app-templates/ui-options/`).
    - Automated tests pass 7/7 (`theme-options.test.mjs`) and 472/472 full suite.

- **16 Full UI/UX Aesthetic Themes, 12 Modular Card Styles, and Differentiated Frontend Components (Session UX2)** (2026-11-14):
  - **Expansion from 10 to 16 Production Presets in `theme-tokens.css`:**
    - Added 6 new presets spanning Elevated to Ultra-Premium:
      - 11. `imperial-velvet`: "Imperial Velvet & Gold" (Ultra-premium, Dark only, gold hairline cards).
      - 12. `court-executive`: "High-Court Executive" (Premium, Dual Light & Dark, elevated cards).
      - 13. `royal-saffron`: "Royal Saffron & Emerald" (Elevated, Dual Light & Dark, gradient-border cards).
      - 14. `studio-aperture`: "Studio Violet & Gold" (Elevated, Dual Light & Dark, elevated cards).
      - 15. `rose-wellness`: "Rose Quartz & Wellness" (Premium, Dual Light & Dark, glass cards).
      - 16. `turbo-carbon`: "Turbo Carbon & Crimson" (Modern, Dark only, cyber cards).
    - Every stop of every multi-stop gradient and background mathematically verified for WCAG AA contrast (≥ 4.5:1 text on solid/surface/bg, ≥ 3:1 focus ring).
  - **Expansion from 8 to 12 Modular Card Styles in `CARD_STYLES` (`tools/lib/theme-options.mjs`):**
    - Added `minimal-clean`, `neon-glow`, `skeuomorphic`, and `bordered-pill` card styles.
    - Implemented with single-line token-driven CSS rules across `ThemeStudio.html` and all generated starters.
  - **Interactive Differentiated Frontend Visual Components:**
    - Added segmented control timeframe filters (`.segmented`, `.seg-btn`), 5-stage milestone stepper (`.stepper`, `.step-*`), alert callout banner (`.callout-banner`), and status badge pill matrix (`.pill-solid-*`, `.pill-outline`).
    - Added visual density switcher (`.density-compact`, `.density-spacious`, Standard).
    - Added shadow depth slider (`slideShadow`: Flat, Subtle, Norm, Deep) and sidebar color picker (`pickSidebar`).
  - **Core Bridging & Sister Repo Synchronization:**
    - Updated `Branding.gs`, `Settings.gs`, `PageSettings.html`, and `settings-configuration.html` validation allowlist to all 16 presets.
    - Updated `mockups/shared/mock.js` DevBar switcher and `mockups/shared/ui.css` dark-mode presets and `@media (prefers-color-scheme: dark)` inheritance blocks.
    - Synchronized all 16 starters, `theme-tokens.css`, `ThemeStudio.html`, and `README.md` with the apps portfolio UI templates (unified into `templates/sharable-app-templates/ui-options/`).
    - Updated `tests/theme-options.test.mjs` (7/7 tests pass) and verified full test suite (`node tests/run-all.mjs`: 472/472 pass).

- **Review and Hardening of Sharable Templates Days 7–10 and Theme Presets Core Isolation (Session RV)** (2026-11-14):
  - **Theme Presets Core Isolation & Contrast Guard (RV-5):**
    - Isolated theme presets (`theme-tokens.css`) from overriding default kit apps: `Branding.gs` and `AppShell.html` now default to empty (`''`), preserving the kit's contrast- and chart-validated `#0f766e` teal design system unless a preset is explicitly configured.
    - Enforced strict allowlist validation for known preset IDs (`normal-corporate`, `modern-saas`, `emerald-botanical`, `sunset-agency`, `aurora-executive`, `obsidian-glass`, `champagne-gold`, `neo-brutalist`, `cyber-hud`, `claymorphic`) across `Branding.gs`, `Settings.gs`, `PageSettings.html`, and `settings-configuration.html`.
    - Extended `ui.css` bridge to support automatic OS dark mode inheritance (`@media (prefers-color-scheme: dark)`) for all 5 dual-mode presets without requiring explicit `data-theme="dark"` attribute.
    - Bridged status soft background tokens (`--success-soft: var(--theme-success-bg)` etc.), `color-scheme`, dark overlay, grid, and chart series to prevent pale-on-pale status badge contrast bugs.
    - Added live theme preset switcher to `mockups/shared/mock.js` DevBar for interactive evaluation on any mockup.
    - Added automated headless browser contrast assertion in `tests/theme-options.test.mjs` verifying ≥ 4.5:1 text contrast across all 11 presets × 2 theme modes (7/7 tests pass).
  - **Sharable Templates Days 7–10 Hardening (RV-1 through RV-4):**
    - **Day 10 (Helpdesk SLA Portal):** Restricted anonymous visitors to public ticket creation and tracking via UUID access keys (stored only as SHA-256 hashes); gated all management endpoints and internal notes to authenticated agents in `Agents` table. Implemented high-water mark sequential IDs (`TKT-YYYY-NNNN`) and request throttling.
    - **Day 7 (Appointment Booking):** Enforced staff authorization for booking lists (`isStaff_`); restricted clients to their own booking via 32-hex UUID cancellation codes. Enforced server-computed availability slot verification, row-first write before Google Calendar sync, and formula injection sanitization.
    - **Day 8 (Clinic Patient Manager):** Gated patient medical records to authorized clinic staff (`isClinicUser_`). Replaced heuristic dispensing with explicit frequency mapping (QID = 4/day; unknown codes require clinician entry). Enforced adult-only screening categorization for WHO BMI and AHA/ACC 2017 blood pressure metrics with official citations in `catalog/src/docs.mjs` and `research/sources.md`.
    - **Day 9 (Property Site-Visit & Lead Tracker):** Gated CRM and token booking endpoints to sales team (`isStaff_`). Replaced random hex IDs with sequential counter IDs (`LEAD-0001`, `VIS-0001`, `TOK-0001`). Added atomic unit availability verification inside `LockService` to prevent double-booking. Sanitized buyer inputs against spreadsheet formula injection.
  - **System Verification & Behavior Tests (RV-6):**
    - Added comprehensive behavior test suite `tests/sharable-apps-behaviour.test.mjs` (16 tests running in headless Chrome and Node Apps Script fakes).
    - Fixed recipe count in `README.md` (50 task recipes) and updated `recipes/48-property-lead-site-visit-tracker.md` lifecycle stages.
    - Rebuilt all catalog, standalone, and mockup artifacts. All three `--check` builders pass cleanly.
    - Full test suite `node tests/run-all.mjs` passes with 472/472 passing tests (zero skips, zero failures).

- **Milestone 50 Recipes, Complete 10-Day Sharable App Matrix, and Architecture Contracts** (2026-11-14):
  - **Milestone Recipe 50 (`recipes/50-viral-sharable-app-distribution.md`):**
    - Task guide on building and distributing viral 1-click container-bound business applications.
    - Demonstrates `/copy` link generation, dynamic ID discovery, auto-purging inherited properties on clone detection, 1-click master auto-setup (`autoSetupAllAtOnce`), and multi-account session defense via in-sheet modal dialogs (`showModalDialog`).
  - **Full 10-Day Sharable Business App Suite Matrix & CLI Scaffold:**
    - Updated `sharable-app-templates/README.md` with full directory tree and master architectural matrix across all 10 templates (Days 1–10) detailing problem domains, pure calculation engines, concurrency/locking guarantees, relational schemas, and direct links to mockups and recipes.
    - Enhanced `create-sharable-app.mjs` with `--list-days` and `--from-day <1-10>` flags to instantiate any of the 10 verified business templates with their domain math services and tests.
    - Added `usersetup.html`, `autoSetupAllAtOnce` alias, `.clasp.json.example`, `.claspignore`, and in-sheet visual operations manual launcher to `day-02-expense-tracker` (and mirrored to `templates/`).
    - Added Tests 25 & 26 to `tests/sharable-templates.test.mjs` verifying structural contracts, safety invariants, and `--from-day` CLI scaffolding. All 26/26 tests pass.
    - Updated `skills/gas-sharable-app-templates/SKILL.md` with CLI options and Recipe 50 link.
  - **System Synchronizations:**
    - Recipes: 49 -> 50 recipes (Milestone 50).
    - Synchronized `README.md`, `CONTEXT.md`, `SKILL.md`, `SKILL-AND-RECIPE-GUIDE.md`, `recipes/README.md`, `MEMORY.md`, and `VALIDATION-REPORT.md`.

- **Sharable App Templates Day 10, Mockup 45, Recipe 49, and System Synchronization** (2026-11-13):
  - **Day 10 Template (`day-10-helpdesk-sla-portal`), Mockup 45 (`helpdesk-sla-portal.html`), and Component 107 (`helpdesk-sla-portal`):**
    - Customer Support SLA Helpdesk & Ticket Portal template with `HelpdeskService.gs`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, and unit tests in `tests/test-helpdesk-math.mjs`.
    - Pure mathematical business-hours calculation engine (09:00 AM – 06:00 PM, Monday–Friday) with overnight rollover, weekend rollover, P1–P4 priority resolution targets, remaining time calculation, and sequential ticket ID generator (`TKT-YYYY-XXXX`).
    - Queue & Filter panel + Ticket Detail & Thread panel with private internal note toggle. 100% pure DOM via safe element creation, zero `innerHTML` with user data.
    - Container-bound backend with `autoSetupAllAtOnce` (provisioning `Tickets`, `Messages`, `Agents`, `Categories` tables), in-sheet modal dialog launcher (`showModalDialog`), dynamic ID discovery, and `LockService(10000)` transactional lock.
    - Added Recipe 49: `recipes/49-helpdesk-sla-ticket-portal.md`.
  - **System Synchronizations:**
    - Components: 106 -> 107.
    - Standalone mockups: 44 -> 45 (48 standalone files in `dist/standalone/`).
    - Recipes: 48 -> 49.
    - Sharable Templates: 9 -> 10 complete templates (Day 1 through Day 10).
    - Synchronized `README.md`, `CONTEXT.md`, `SKILL.md`, `SKILL-AND-RECIPE-GUIDE.md`, `recipes/README.md`, `MEMORY.md`, and `tests/skills-catalog.test.mjs`.

- **Sharable App Templates Day 7, Day 8, Day 9, Mockups 42–44, Recipes 46–48, and Core Theme Integration** (2026-11-13):
  - **Core Theme Integration (TH1):**
    - Sourced `@import` of `theme-tokens.css` into `mockups/shared/ui.css` and cleaned `@import` during `UiKit.html` generation.
    - Updated `#kit-brand` in `templates/backend/Branding.gs` and `ui.js` to target `:root, :root[data-theme-preset]` so dynamic user branding colors maintain precedence and 4.5:1 text contrast over theme preset defaults.
    - Wired theme preset selection and preview into `templates/modules/Settings.gs`, `Config.gs`, and `PageSettings.html`.
  - **Day 7 Template (`day-07-appointment-booking`), Mockup 42 (`appointment-booking.html`), and Component 104 (`appointment-booking-portal`):**
    - Full self-bootstrapping template with `appsscript.json`, `BookingService.gs`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, and unit tests `test-booking-math.mjs`.
    - Pure slot generation engine computing break buffers, operating windows, and interval overlaps without touching platform globals.
    - Double-booking prevention via `LockService.getScriptLock(10000)` transactional booking reservation guard.
    - Two-way Google Calendar event synchronization and cancellation token verification.
    - Added Recipe 46: `recipes/46-appointment-booking-slot-scheduling.md`.
  - **Day 8 Template (`day-08-clinic-patient-manager`), Mockup 43 (`clinic-patient-manager.html`), and Component 105 (`clinic-patient-manager`):**
    - Complete clinical consultation and EMR template with `ClinicService.gs`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, and unit tests `test-clinic-math.mjs`.
    - Vital signs evaluation engine: BMI classification against WHO adult categories and Blood Pressure staging against AHA/ACC 2017 guidelines.
    - Total drug unit calculator parsing dosing shorthand patterns (`1-0-1`, `OD`, `BD`, `TDS`, `QID`).
    - Atomic prescription and consultation recording under `LockService(10000)` with `Patients`, `Visits`, `Prescriptions`, and `Medicines` tables.
    - Added Recipe 47: `recipes/47-clinic-patient-prescription-manager.md`.
  - **Day 9 Template (`day-09-property-lead-tracker`), Mockup 44 (`property-lead-tracker.html`), and Component 106 (`property-lead-tracker`):**
    - Real estate CRM & inventory management template with `PropertyService.gs`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, and unit tests `test-property-math.mjs`.
    - Commission calculation engine handling percentage splits and integer currency subunits with zero drift.
    - Anti-double-tokening unit reservation guard under `LockService(10000)` flipping inventory status atomically from `Available` to `Under Token`.
    - Lead stage validation pipeline (`New` -> `Contacted` -> `Site Visit Scheduled` -> `Negotiation` -> `Token Received` -> `Closed Won` / `Lost`).
    - Added Recipe 48: `recipes/48-property-lead-site-visit-tracker.md`.
  - **System Synchronizations:**
    - Components: 103 -> 106.
    - Standalone mockups: 41 -> 44 (47 standalone files in `dist/standalone/`).
    - Recipes: 45 -> 48.
    - Synchronized `README.md`, `CONTEXT.md`, `SKILL.md`, `SKILL-AND-RECIPE-GUIDE.md`, `recipes/README.md`, and `tests/skills-catalog.test.mjs`.

- **UI-UX Design System, 10 Themes & Card Architectures, and Live Theme Studio (review & repair UXR)** (2026-11-13):
  - 10 verified UI/UX design tiers from Normal (Minimal Corporate) to Ultra-Premium (Aurora Executive, Obsidian Glass, Champagne Gold, Cyber HUD, Neo-Brutalist, and Claymorphic 3D).
  - 8 token-driven card architectures (`card-style-flat`, `elevated`, `glass`, `gradient-border`, `cyber`, `gold`, `brutalist`, `clay`), reading radius and border width from theme tokens.
  - Source of truth `theme-tokens.css`: complete `--theme-*` token definitions for all 10 presets with light/dark variants; `tools/lib/theme-options.mjs` measures WCAG AA contrast (minimum 4.5:1 text, 3:1 focus ring).
  - Generator wired into `tools/build-catalog.mjs`: writes `starter-01` through `starter-10` self-contained HTML files, inline token/data blocks in `ThemeStudio.html`, and `reference/ui-ux-templates-guide.md`.
  - Live Theme Studio (`ThemeStudio.html`) with interactive theme/card switching, real-time color pickers, border radius/thickness sliders, font selection, contrast check list, and 1-click CSS / page export.
  - New test suite `tests/theme-options.test.mjs` (6/6 pass): unit checks on tokens, contrast, skeleton extraction, export functions, and headless Chrome verification of Theme Studio controls, live updates, and all 10 starters at 1366 px and 390 px with zero horizontal overflow.
  - Doc counts synchronized across README, SKILL.md, CONTEXT.md, and MEMORY.md with a guard test in `tests/skills-catalog.test.mjs`.

- **Completed SP2 codebase dashboard and graph comparison** (2026-11-12): `tools/understand-project.mjs` produces Markdown/Mermaid, graph JSON, and an offline HTML dashboard with search, layer switches, node details and a guided tour. `--compare` reports node/role/relationship changes and distinguishes current calls to missing route declarations from former dependencies. Single-file `// MODULE:` sections retain source line numbers and preamble code.
  - Fixed inline route-handler table/property/service extraction, declaration precedence over page references, and callback chains in `google.script.run`. Mermaid now draws observed graph edges; lock and auth summaries explicitly require manual verification.
  - Dashboard JSON safely preserves HTML delimiters, node selection handles unusual IDs, keyboard focus survives redraw, and the graph pane is bounded so details remain reachable on small screens.
  - Updated the mental-model skill, catalog guidance and command/resource tables. Registered both skills-catalog and analyzer suites in `tests/run-all.mjs`; added regressions for nested handlers, declaration ordering, source sections, comparison, CLI outputs, browser interactions and untrusted display data.
  - **Validation:** full local suite 430/430 pass (zero skips); all three build freshness checks clean; dashboard inspected at 1366/390 px in light/dark. Browser checks run outside the sandbox because Chrome disconnected inside it. External URL sweep and live Google deployment checks not run.

- **Skills by use as one source of truth, a complete button-wise Skills Command Center, and `gas-marketing-content-planner`** (integrate and develop new skills, segregate them use-wise, add button-wise panel, integrate portfolio skills). 2026-11-12, session SP2.
  - **Found at the start:** the panel (`SkillPanel.gs`) listed 40 of 70 skills and its page said "58 skills"; the mockup hand-copied an even smaller subset; `SKILL-CATEGORIES.md` was hand-written; skill counts disagreed across README (68/69/70), CONTEXT (66), MEMORY (58), SKILL-AND-RECIPE-GUIDE (70/54) and plugin.json (35).
  - **New source of truth `catalog/src/skills.mjs`** (generator `tools/lib/skills-catalog.mjs`): nine use-wise categories and one entry per skill (categories, badge, summary, when to use, how to use, inputs, key kit files, quick action, agent prompt). `node tools/build-catalog.mjs` joins it with every `skills/*/SKILL.md` frontmatter, validates it (one entry per folder and one folder per entry, 1–3 known categories, key files exist, the prompt names the skill, known quick actions) and generates `SKILL-CATEGORIES.md`, `catalog/skills.json`, `reference/skills.md`, the marked data block in `templates/sharable-app-templates/core/SkillPanel.gs`, the byte-identical mirrors in `sharable-app-templates/core/`, the MOCK data in `mockups/navigation/skills-panel.html` and the skills list (with categories) in `previews/catalog-data.js`. `--check` fails while any copy is stale.
  - **Skills Command Center (`SkillPanel.gs` + `SkillPanel.html`):** all 71 skills in the 9 categories (a skill appears in each category it serves; counts are unique skills); the drawer shows when/how/inputs, key kit files, the other categories and the `skills/<id>/SKILL.md` path with a copy button; the copied prompt names the SKILL.md to load and the installed command names; search also matches ids, descriptions and key files; honest **pre-flight checks** (container, time zone, Script Properties, Db / `setupDatabase` / `api()` / CompanySetup present, script lock, effective user) replace the former constant "all good" message; the `openAppMaker` quick action answers with the real local command; in a 300 px sidebar the drawer stays closed until a skill is chosen and the quick-action buttons wrap.
  - **New skill `skills/gas-marketing-content-planner/SKILL.md`** (from the sister repo's Marketing Planner, product #6): content calendar Idea → Draft → Approved → Published, leads-by-source rollup, campaign budget and cost per lead, honest about not publishing or attributing. Routed in `SKILL.md`, listed in README, cross-referenced in `SKILL-AND-RECIPE-GUIDE.md`, categorised in the catalog.
  - **Tests:** new `tests/skills-catalog.test.mjs` (every folder covered, generated copies agree, the panel's server code runs on the fakes with honest pre-flight results, the mockup's data, and the skill counts quoted in README / AGENT-SETUP / SKILL-AND-RECIPE-GUIDE / CONTEXT / SKILL-CATEGORIES / SKILL.md must equal the folder count); the two older panel assertions in `tests/sharable-templates.test.mjs` accept the generated JSON format.
  - **Docs:** AGENTS.md (§2 build outputs, §3 generated files, §4 and §5 "Add a skill"), counts fixed everywhere, plugin manifest description no longer quotes a number (version 1.7.0).

- **Sharable App Template Day 5 (`day-05-coaching-academy-hub`), Interactive Mockup 40 (`coaching-management.html`), and Component 102 (`coaching-academy-portal`)** (user requests: "continue and build more mockups , templates and skills", "continue"). 2026-11-12.
  - **Day 5 Sharable App Template (`day-05-coaching-academy-hub`):**
    - Complete self-bootstrapping template with `appsscript.json`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, `.clasp.json.example`, `.claspignore`, and unit test `test-coaching-math.mjs`.
    - Auto-setup creates and pre-seeds 5 database sheets: `Batches`, `Admissions`, `Students`, `FeeInstalments`, and `Attendance`.
    - Atomic admission workflow under `LockService.getScriptLock(10000)`: converts enquiry to student record, increments batch enrolled count, and calculates penny-exact fee instalment plans.
    - Zero-drift penny-exact fee calculation algorithm: distributes uneven fees across N instalments with remainder assigned deterministically to the first payment, losing 0 paise/cents.
    - Automated payment reminder dispatch via `MailApp.sendEmail` with daily trigger support.
    - Full mobile-responsive UI in `Index.html` with zero `innerHTML` with user data.
    - Operations manual in `usersetup.html` detailing batch scheduling, admissions pipeline, fee math, and attendance roll calls.
  - **Interactive Mockup 40 `mockups/business/coaching-management.html` & Component 102 `coaching-academy-portal`:**
    - Visual console with Batches & Rosters, Admissions Pipeline (stage filter and 1-click enroll), Penny-Exact Fee Instalment Calculator, Upcoming/Overdue Dues ledger with WhatsApp dunning triggers, and Class Session Roll Call.
    - Added to `mockups/shared/shell.js` NAV (`coaching-management`) and `catalog/src/components.mjs` (`coaching-academy-portal`).
    - Catalog outputs and standalone builders updated: **102 components**, **40 mockups**, **43 standalone files**.
  - **Verification:** All 19/19 sharable template tests, 14/14 static tests, 49/49 modules tests, 57/57 backend tests, 6/6 installer tests, and 16/16 browser tests (testing all 40 mockups at 1366 px light and 390 px dark) passing cleanly.

- **Sharable App Templates Day 3 & Day 4 (`day-03-client-vault-locker` & `day-04-qr-attendance-kiosk`), QR Attendance Mockup & Component 101, and 71-Skill Ecosystem Registration** (user requests: "continue and build more mockups , templates and skills", "continue working"). 2026-11-12.
  - **Day 3 Sharable Template Companion Files (`day-03-client-vault-locker`):**
    - Added `usersetup.html`: Interactive, responsive zero-trust operations manual explaining the Encrypt-then-MAC envelope model, ephemeral 15s reveal countdown, and 30s clipboard auto-clear.
    - Added `README.md`: Complete documentation with copy link, directory structure, schemas (`Credentials`, `_VaultAudit`), and Web App deployment instructions.
    - Added `.clasp.json.example`, `.claspignore`, and `tests/test-vault-crypto.mjs` verifying HMAC-SHA256 signature verification and tamper detection.
  - **Day 4 Sharable App Template (`day-04-qr-attendance-kiosk`):**
    - Full self-bootstrapping template with `appsscript.json`, `Code.gs`, `Index.html`, `usersetup.html`, `README.md`, `.clasp.json.example`, `.claspignore`, and `tests/test-attendance-qr.mjs`.
    - Auto-setup creates `Attendees`, `Attendance`, and `_ScanLogs` sheets with pre-seeded sample personnel.
    - Concurrency-safe punch-in writes under `LockService.getScriptLock(10000)`, HMAC badge generation with 5-minute sliding window, and Haversine geofence calculation.
  - **Interactive Mockup `mockups/business/qr-attendance.html` & Component 101 (`qr-attendance-kiosk`):**
    - Responsive camera kiosk with animated scanning laser, target box, simulated punch triggers, attendee badge view with dynamic 60s countdown ring, and today's punch ledger.
    - Added to `mockups/shared/shell.js` NAV (`qr-attendance`) and `catalog/src/components.mjs` (`qr-attendance-kiosk`).
    - Catalog regenerated: **101 components**, **39 mockups**, **42 standalone files**.
  - **Complete Registration of 71 Skills Across Ecosystem:**
    - Fully registered `gas-saas-billing-and-subscriptions` and `gas-multitenant-sharding` in `README.md`, `SKILL.md`, `SKILL-CATEGORIES.md`, `AGENT-SETUP.md`, `SKILL-AND-RECIPE-GUIDE.md`, `SkillPanel.gs`, and `mockups/navigation/skills-panel.html`.
    - `node tools/install-skills.mjs --agent all --dry-run` detects all 71 skills across Claude Code, OpenAI Codex, Google Antigravity, Gemini CLI, Cursor, and GitHub Copilot.
  - **Verification:** All 18/18 sharable template tests, 14/14 static tests, 49/49 modules tests, 57/57 backend tests, and 6/6 installer tests passing cleanly.

- **Understand-Anything & REA Reverse Engineering Architecture (`gas-codebase-mental-model`, `gas-blackbox-disassembler`, and `tools/understand-project.mjs`)** (user request: "https://github.com/Egonex-AI/Understand-Anything.git https://github.com/morluto/rea.git use this repo as refrence and try to build for us"). 2026-11-12.
  - **`tools/understand-project.mjs` (Automated Mental Model & Topology Analyzer):**
    - Zero-dependency Node.js CLI tool that scans any Google Apps Script project or directory.
    - Extracts data stores/tables, server action routes, public entry points, client HTML templates, external APIs, and script properties.
    - Generates executive Markdown reports and interactive Mermaid architecture flowcharts (`flowchart TD`).
  - **`gas-codebase-mental-model` (Codebase Mental Model & Knowledge Graph Architect):**
    - 6-dimension mental model framework: Executive Purpose, Architecture Topology Diagram, Entity Lifecycles, Critical Invariants & Gotchas, Secrets & Permissions Matrix, and Kit Handoff.
    - Disassembles multi-file apps or monolithic scripts into clear visual entity graphs.
  - **`gas-blackbox-disassembler` (Black-Box Formula & Webhook Disassembler):**
    - Formula decomposition protocol translating complex `ARRAYFORMULA`, `LAMBDA`, and `QUERY` chains into pure V8 transforms.
    - Inspection relay for black-box SaaS webhooks inferring payload schemas and identifying idempotency keys.
    - Golden Master characterization testing capturing 50+ rows of legacy output before refactoring to guarantee zero functional regressions.
  - Kit expanded to **68 specialized skills** (+ 1 master router = **69 skills total**). Verified across `tests/sharable-templates.test.mjs` (16/16), `tests/static.test.mjs` (14/14), `tests/install-skills.test.mjs` (6/6), and `tests/modules.test.mjs` (49/49).

- **Five Production Recipes from the `apps/` Portfolio (Recipes 41–45)** (user request: "continue more features and skills"). 2026-11-12.
  - **[Recipe 41: High-volume outreach and RFC 2822 email threading](recipes/41-high-volume-outreach-and-email-threading.md):**
    - High-volume cold email delivery via external REST transactional mail APIs (Hostinger Mail API / SendGrid).
    - True RFC 2822 email threading via custom `In-Reply-To` and `References` headers preserving conversational chains.
    - Quote-stripping heuristic before reply intent classification (`stripQuotedReply_`) to prevent false-positive positive detections.
    - Timezone-gated sending window (10:00 AM – 3:00 PM recipient local time) with jittered anti-burst pacing (15–45s).
    - 4.5-minute execution safety budget checkpointing (`TIME_BUDGET_MS` = 270,000).
  - **[Recipe 42: Encrypted in-sheet secret vault](recipes/42-encrypted-in-sheet-secret-vault.md):**
    - Zero-trust envelope encryption in Google Sheets using AES-256-CBC with PBKDF2-HMAC-SHA256 key derivation (`Utilities.computeHmacSha256Signature`).
    - Encrypt-then-MAC authentication tag (HMAC-SHA256) preventing ciphertext tampering and padding oracle attacks.
    - Granular RBAC (`super_admin`, `dept_admin`, `member`, `auditor`).
    - Ephemeral client-side exposure: 15-second auto-concealment countdown and 30-second clipboard clearing via `navigator.clipboard`.
    - Immutable audit trail recording user and action while redacting secret values.
  - **[Recipe 43: Mobile QR attendance and camera barcode scanner](recipes/43-mobile-qr-attendance-check-in.md):**
    - Tamper-evident dynamic QR badge generation with HMAC-SHA256 signatures and expiration timestamps.
    - Zero-dependency client-side camera scanning in `HtmlService` using native `BarcodeDetector` web API.
    - Atomic check-in and check-out writes to the `Attendance` sheet under `Db.withLock_`.
    - Workplace geofence validation using the Haversine distance formula.
    - Offline scan buffer in `localStorage` with automated sync when connection is restored.
  - **[Recipe 44: Coaching academy admissions, batch scheduling, and fee instalments](recipes/44-coaching-admissions-batch-management.md):**
    - End-to-end education management: Public enquiry -> Admission -> Batch enrollment -> Automated instalment schedule generation.
    - Multi-session student attendance tracking per batch.
    - Automated daily payment reminders via WhatsApp and Email for instalments due in next 3 days.
  - **[Recipe 45: GST compliant invoicing, quote-to-cash, and accounts receivable aging](recipes/45-gst-invoicing-quote-to-cash.md):**
    - Indian GST 2.0 dual tax calculation engine (intra-state CGST+SGST vs inter-state IGST based on 2-digit GSTIN state prefixes).
    - Export under LUT zero-rated billing and TDS deductions.
    - 1-Click quote-to-invoice conversion with fiscal year sequential numbering (`INV-2627-XXXX`).
    - Accounts Receivable (A/R) aging calculation buckets: Current, 1-30, 31-60, 61-90, 90+ days overdue.
  - Updated recipe indexes in `recipes/README.md`, `SKILL-AND-RECIPE-GUIDE.md` (now 45 recipes with reverse mapping table), `SKILL.md`, and `README.md`.

- **Four Advanced Specialized Skills & In-Sheet Catalog Exporter (`gas-ai-copywriter`, `gas-lead-finder-ingestion`, `gas-qr-attendance`, `gas-quote-to-invoice`, `exportCatalogToSheet`)** (user request: "continue more features and skills"). 2026-11-12.
  - **`gas-ai-copywriter` (AI Copywriting & Outreach Personalization):**
    - High-converting cold copy generation across 12 B2B industry niches (SaaS, Manufacturing, Healthcare, Real Estate, E-Commerce, Financial Services, EdTech, Logistics, Consulting, Hospitality, Solar, Retail).
    - Strict anti-AI linting: zero em dashes (`—`), no robotic jargon ("delve", "testament", "seamlessly"), word count caps (DMs $\le$ 50 words, emails $\le$ 120 words), and single low-friction CTAs.
    - Dynamic merge variable engine with safe defaults (`FirstName`, `Company`, `City`, `PainPoint`, `Offer`).
    - API rate limiting, daily budget tracking (`AI_DAILY_LIMIT`), and ban on trigger-driven AI calls.
  - **`gas-lead-finder-ingestion` (Lead Ingestion & Deduplication Pipeline):**
    - Multi-source intake pipeline (IndiaMart, Apollo, webhooks, CSV) into normalized Google Sheets tables.
    - Company name cleaning heuristics stripping legal suffixes ("Pvt Ltd", "LLC", "Inc").
    - Strict E.164 phone number formatting (`+91...`).
    - Multi-layer deduplication engine across email, phone, and 30-day domain throttling with `NeverContact` suppression list matching.
  - **`gas-qr-attendance` (Tamper-Proof QR & Mobile Camera Check-In):**
    - Dynamic QR badge generation using signed HMAC payloads preventing badge forgery.
    - Browser camera scanning in HtmlService via native `BarcodeDetector` API without external CDNs.
    - Atomic attendance logging in `Attendance` sheet under `Db.withLock_` preventing duplicate simultaneous check-ins.
    - Offline scanning queue in `localStorage` with automatic background sync upon reconnection.
  - **`gas-quote-to-invoice` (Quote-to-Invoice Conversion & GST Tax Engine):**
    - 1-Click conversion of approved quotes/estimates into binding itemized invoices.
    - Indian GST 2.0 multi-slab tax engine (CGST/SGST intra-state vs IGST inter-state from 2-digit GSTIN prefix) + Export LUT zero-rated bills + TDS deduction.
    - Automated Accounts Receivable (A/R) aging bucket math (Current, 1-30, 31-60, 61-90, 90+ days overdue).
    - Itemized PDF invoice generation and private Google Drive folder archiving.
  - **Skills Command Center Feature Enhancement (`exportCatalogToSheet`):**
    - Built-in quick action in `SkillPanel.gs` & `SkillPanel.html` that exports a formatted, frozen, and styled `_SkillsCatalog` tab into the active spreadsheet workbook.
    - Header button in `SkillPanel.html` and `mockups/navigation/skills-panel.html` allowing 1-click in-sheet reference generation.
  - Kit expanded to **66 specialized skills** (+ 1 master router = **67 skills total**). Verified across `tests/sharable-templates.test.mjs` (16/16), `tests/static.test.mjs` (14/14), `tests/modules.test.mjs` (49/49).

- **Fleet Production Skills from the `apps/` Portfolio (`gas-cold-email-engine`, `gas-encrypted-vault`, `gas-client-onboarding-and-release`, `gas-fleet-app-migration`)**. 2026-11-12.
  - **`gas-cold-email-engine` (Outreach OS & High-Volume Email Threading):**
    - High-volume cold outreach architecture bypassing Google daily email quotas (1,500/day Workspace / 100/day Consumer) via Hostinger Mail REST API or external SMTP gateway.
    - RFC 2822 MIME threading headers (`In-Reply-To: <messageId>`, `References: <messageId>`, Gmail `threadId`) ensuring drip sequence follow-ups stay in a single conversational thread.
    - Quote-stripping heuristic (`stripQuotedReply_`) removing prospect quoted text before classification to eliminate false-positive intent detections.
    - 2-Way automated reply classification (`INTERESTED`, `SAID_NO`, `UNSUBSCRIBE`, `BOUNCE`, `AUTO_REPLY`, `NEEDS_REVIEW`).
    - Local timezone send-window gating (10:00 AM – 3:00 PM recipient local time) with dynamic city/country timezone resolution.
    - Linear warm-up ramp schedule progression and 4.5-minute execution safety budget (`RUN_BUDGET_MS` = 270,000).
    - Multi-account Drive 404 bypass (modal in-sheet execution and `SPREADSHEET_ID` pinning).
  - **`gas-encrypted-vault` (Company Password Vault & AES-256 In-Sheet Storage):**
    - Zero-trust encrypted credential and password storage in Google Sheets using AES-256-CBC and PBKDF2-HMAC-SHA256 key derivation (`Utilities.computeHmacSha256Signature`).
    - Encrypt-then-MAC (HMAC-SHA256) data integrity protection preventing padding oracle attacks and ciphertext tampering.
    - Granular RBAC: Super Admin, Dept Admin, Member, Auditor (reads metadata and audit logs, never passwords), and Viewer.
    - Immediate access suspension: revoking access terminates active sessions on the very next request.
    - Ephemeral client safety: 15-second reveal auto-hide countdown and auto-clearing clipboard protection (30s).
    - Immutable append-only audit logging (`_AuditLog`) recording all views, reveals, and edits with secrets redacted.
    - Automated off-hours daily encrypted backup exports to a private Google Drive folder with admin email notifications.
  - **`gas-client-onboarding-and-release` (Client Credential Governance & Release Pipeline):**
    - 10 Golden Rules of client credential safety: never request client Google passwords, file sharing over account impersonation, least-privilege sheet access, zero secrets over chat/email.
    - 4-Tier deployment environment pipeline: `DEV` (internal sandbox), `DEMO` (synthetic data), `LIVE` (client production), and `TEMPLATE` (sharable `/copy` links).
    - Client deployment repository scaffolding (`clients/client-template/`) with selective updates (`update-core.mjs`) preserving client customizations.
    - Formal production deployment approval gates backed by `RELEASE_APPROVAL.json` with written owner sign-off.
    - Offboarding protocol and `ACCESS_REGISTER.json` credential tracking.
  - **`gas-fleet-app-migration` (Standalone-to-Monorepo App Migration):**
    - 7-Phase migration standard operating procedure: Source Audit, Backup Freeze, Git History Strategy (Clean Import vs Subtree), Deep Security & PII Audit, Pre-Import Sanitization, Monorepo Reorganization (`apps/<slug>/`), and Shared Framework Linkage.
    - Automated provenance tracking and hash verification linking migrated files to source commits.
    - History scanning for hardcoded secrets, client tokens, and real customer spreadsheet IDs.
    - Test fixture replacement substituting real records with realistic synthetic data.
  - Total kit skills increased from 58 specialized skills to **62 specialized skills** (+ 1 master router = **63 skills total**). All 4 skills registered in `SKILL.md`, `SKILL-CATEGORIES.md`, `README.md`, `SkillPanel.gs`, and `skills-panel.html`. Tested in `tests/sharable-templates.test.mjs` (16/16 green).

- **New Skills & 9 Use-Wise Categories with Skills Command Center Button Panel (`gas-reverse-engineering`, `gas-idea-to-architecture`, `gas-portfolio-manager`, `SKILL-CATEGORIES.md`, `SkillPanel.gs`/`SkillPanel.html`)** (9 use-wise categories, Understand-Anything & REA references, multi-app portfolio practices, and button-wise Apps Script command panel). 2026-11-12.
  - **9 Use-Wise Categories Master Segregation (`SKILL-CATEGORIES.md`):**
    - 🛠️ 1. **Development:** Full-stack GAS backend, responsive HTML, database, workflows, APIs, and AI copilots.
    - 🚀 2. **Production:** Hardening, security review, multi-account browser resilience, quotas, clasp, and automated reporting.
    - 📦 3. **Template (with Dummy Data):** Production blueprints pre-seeded with realistic synthetic test data for client demos.
    - 🌐 4. **Sharable Template:** Distributable "Make a copy" solutions with zero-config cloning, setup wizards, and white-label branding.
    - 📂 5. **Portfolio:** Multi-app factory management, shared framework synchronization (`shared/kit/core/`), manifests, and client repositories.
    - ✏️ 6. **Edit in Existing Project:** Safely modify, extend, refactor, or migrate legacy data without breaking production.
    - ⚡ 7. **Development for Myself:** Solo developer workflows, fast local feedback loop, communication bots, and personal automations.
    - 💡 8. **New Idea Help (Mostly Trying to Build Something New):** Concept scoping, feasibility vs quotas, schema discovery, and execution roadmaps.
    - 🔍 9. **Reverse Engineer:** Deconstruct messy sheets, formulas, legacy scripts, or third-party APIs into clean apps (Understand-Anything & REA).
  - **Three New Specialist Skills (58 total + master router = 59 skills):**
    - `skills/gas-reverse-engineering/SKILL.md`: Reverse engineer any Google Sheet, complex nested formulas (`ARRAYFORMULA`, `QUERY`, `IMPORTRANGE`, `VLOOKUP`, `LAMBDA`), monolithic `Code.gs` scripts, or third-party web apps/APIs. Incorporates Understand-Anything knowledge graph extraction (business logic flow, user lifecycles, mental models) and REA behavioral reverse engineering (tracing inputs/outputs, network API extraction).
    - `skills/gas-idea-to-architecture/SKILL.md`: Transform raw startup and business ideas into complete Apps Script architectures, data models, UI flows, and execution plans within platform quotas (6-minute limit, concurrency, email limits).
    - `skills/gas-portfolio-manager/SKILL.md`: Manage, audit, sync, and deploy a multi-app Apps Script portfolio with shared framework modules (`shared/kit/core/`), manifests (`deployment/manifests/apps.json`), client templates, and synthetic demo seeders. Modeled on AKcelerateHQ portfolio practices.
  - **Button-Wise Skills Command Center Panel (`SkillPanel.gs` & `SkillPanel.html`):**
    - Interactive in-sheet control panel (Sidebar or centered 980x680 Modal Dialog) and web app page.
    - Top horizontal scrollable pill category navigation for the 9 use-wise categories with live counter badges.
    - Fast search filter with real-time matching across 58 skills, badges, and triggers.
    - Clickable skill card buttons with title, badge, summary, and triggers count.
    - Slide-out inspector drawer detailing:
      - ⚡ Purpose & Summary
      - 🎯 When to Use This Skill (bulleted triggers)
      - 📋 Step-by-Step Procedure
      - ⚙️ Inputs & Platform Constraints
      - 🤖 1-Click AI Agent Prompt Generator (copies pre-formatted prompt tailored to active container spreadsheet and AGENTS.md rules for Claude Code, Antigravity, Cursor, etc.)
      - ⚡ Quick Action Launcher (open company setup, sync app IDs, generate /copy shareable links, run setup database).
    - 100% compliant with kit security standards: zero `innerHTML` (built with safe DOM nodes and `textContent`).
    - Interactive mockup in `mockups/navigation/skills-panel.html` registered in `shell.js` NAV and `catalog/src/components.mjs` component `skills-panel`.
    - Unit and static verification in `tests/sharable-templates.test.mjs` (15/15 passing) and `tests/static.test.mjs` (14/14 passing).

- **Company Setup Wizard with Drive CDN Photo Uploader, Social Media Links & Dual Setup Presets (`gas-company-setup-wizard`)** (user: "see add setup creation skill where user can add his company details not the actuall app frontent so app will be clean", "also allow to upload the url or pictures like favicon, logo, banner, letterhead, profile pitcure, owner details, business details, time:-like +5:30 kolkata, date format, see where we can store the uploded conent in drive or any where other, give two separate setup global and selected contry", "also alloe to add social media details of the company like Social Media & Portfolio Links Tick the links to print as clickable brand icons in the PDF footer..."). 2026-10-27.
  - Dedicated administrative configuration dialog decoupled completely from the operational web application frontend (`Index.html`), preventing UI clutter and security risks.
  - Photo Uploader & Direct URL Maker (Google Drive CDN):
    - Stores uploaded images in Google Drive inside dedicated container folder `[AppName] - Brand Assets` with public read permissions (`DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW`).
    - Generates permanent, CORS-enabled Google UserContent CDN links (`https://lh3.googleusercontent.com/d/{fileId}`) that embed reliably in web apps, email templates, and PDF engines without multi-account auth loops or login redirects.
    - Quick-apply branding actions: 👤 Set as Profile Picture, ✨ Set as Logo, 🖼️ Set as Banner, 📄 Set as Letterhead, 🌐 Set as Favicon, 🛡️ Set as Stamp, ✍️ Set as Signature, 💳 Set as Payment QR.
    - Individual asset uploader file buttons next to each brand input for instant direct uploading.
  - Social Media & Portfolio Links with Clickable Brand Icons in PDF Footers:
    - 8 profiles: 🌐 Website, 💼 Personal Portfolio, 📁 Company Portfolio, 🔗 LinkedIn, 🐦 X (Twitter), 📷 Instagram, ▶️ YouTube, and 📘 Facebook.
    - "Print in PDF footer" checkboxes to selectively print clickable brand icons in document footers.
    - `CompanySetup.getSocialLinks()` and `CompanySetup.getPdfFooterSocialHtml()` document engine helpers generating lightweight, clickable hyperlinks separated by middots.
    - Live interactive social icons preview rendered via pure DOM nodes (preventing `innerHTML` security scans).
  - Owner & Business Details:
    - Owner/Founder Profile: founder name, designation/title (CEO/Director/Proprietor), profile photo URL, direct email, direct WhatsApp/phone.
    - Business Legal Entity: legal company name, trade/app name, letterhead tagline, official website URL, registered physical address, support email, general phone.
  - Two Separate Setup Modes:
    - Selected Country Profile (Domestic Localization): instant pre-configured presets for India 🇮🇳 (INR ₹, GSTIN/PAN, IFSC, UPI QR, +5:30 Asia/Kolkata, DD/MM/YYYY), United States 🇺🇸 (USD $, EIN, Routing, MM/DD/YYYY), United Kingdom 🇬🇧 (GBP £, VAT, Sort Code, DD/MM/YYYY), UAE 🇦🇪 (AED, TRN, IBAN), Singapore 🇸🇬 (SGD, UEN, PayNow), and European Union 🇪🇺 (EUR €, EU VAT, BIC).
    - Global Profile (Multi-Currency): universal ISO currencies, global tax formatting, SWIFT/IBAN banking, UTC standard time, ISO 8601 date formatting (`YYYY-MM-DD`).
  - Regional Timezone, Date & Time Formatting:
    - Configurable timezone (e.g. `Asia/Kolkata`, `+05:30`), date format (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, `DD MMM YYYY`), and time format (`12-hour` vs `24-hour`).
    - `CompanySetup.formatDateTime(date)` helper for document merge, invoice generators, audit logs, and notification emails.
  - Real-Time Live Preview Sidebar:
    - Real-time document card rendering logo, banner, owner profile avatar & title, legal name, tagline, sequential document prefix badge (`INV-2026-001`), live formatted date/time, tax ID, currency, bank details, clickable social brand icons preview, and visual asset thumbnails.
  - Reusable core modules: `templates/sharable-app-templates/core/CompanySetup.gs`, `CompanySetup.html` (and mirrored in `sharable-app-templates/core/`).
  - Skill in `skills/gas-company-setup-wizard/SKILL.md` (Agent Skills standard format, portable kit root line, < 500 lines).
  - Test suite expansion in `tests/sharable-templates.test.mjs` (13/13 tests passing).
  - Kit discovery & counts updated: 55 specialized skills + 1 master skill = 56 total across `SKILL.md`, `README.md`, `AGENT-SETUP.md`, `CONTEXT.md`, `MEMORY.md`, and `SKILL-AND-RECIPE-GUIDE.md`. All static checks clean.

- **Additional Template-Related Specialist Skills (`gas-doc-merge-templates`, `gas-booking-calendar-templates`, `gas-sales-crm-templates`)** (2026-10-27).
  - Three new Agent Skills format skills (portable kit-root line, <500 lines, strictly validated frontmatter):
    - `skills/gas-doc-merge-templates/SKILL.md`: Document and certificate generation templates merging Sheet rows into Google Docs (contracts, NDAs, SOWs) and Google Slides (certificates, badges) with dynamic `{{Placeholders}}`, batch PDF conversion, Drive folder organization, and direct Gmail delivery.
    - `skills/gas-booking-calendar-templates/SKILL.md`: Self-service appointment scheduling and calendar sync templates: live slot calculation via `CalendarApp` without double bookings, meeting buffers, Google Meet generation, confirmation emails with calendar attachments, cancellation tokens, and automated 24h/1h reminder triggers.
    - `skills/gas-sales-crm-templates/SKILL.md`: Sales CRM and visual pipeline templates: lead intake with honeypot spam protection and deduplication, relational `Contacts` $\leftrightarrow$ `Deals` $\leftrightarrow$ `Interactions` schema, weighted revenue forecasting, deal stage progression (`Prospect` to `Won`/`Lost`), and stagnant deal follow-up alerts.
  - Reusable template core modules in `templates/sharable-app-templates/core/` and `sharable-app-templates/core/`:
    - `DocMergeEngine.gs`: Google Docs & Slides template cloner and dynamic placeholder replacer (`mergeDocument`, `mergeSlide`).
    - `CalendarBookingEngine.gs`: Real-time calendar slot availability calculator and appointment scheduler (`getAvailableSlots`, `createBooking`).
  - Test suite expansion in `tests/sharable-templates.test.mjs` (10/10 tests passing): verified DocMergeEngine placeholder substitutions, CalendarBookingEngine slot calculation and buffer clash detection, and Sales CRM weighted pipeline math.
  - Kit discovery & counts updated: 54 specialized skills + 1 master skill = 55 total across `SKILL.md`, `README.md`, `AGENT-SETUP.md`, `CONTEXT.md`, `MEMORY.md`, and `SKILL-AND-RECIPE-GUIDE.md`. All 14 static checks clean.

- **Template-Related Specialist Skills & Reference Implementations (`gas-offline-sync-templates`, `gas-approval-workflow-templates`, `gas-business-expense-templates`)** (user: "can you add more templated related skills / read md of this projectss to decide what you can add more in skill"). 2026-10-27.
  - Three new Agent Skills format skills (portable kit-root line, <500 lines, strictly validated frontmatter):
    - `skills/gas-offline-sync-templates/SKILL.md`: Dual-storage offline-first architecture, local browser storage mutation queues, connection status pills (Synced / Syncing / Not synced), 30-second background retry loops, conflict resolution via client-generated UUIDs, and safe batch flush to Google Sheets under `LockService`.
    - `skills/gas-approval-workflow-templates/SKILL.md`: Multi-step approval state machines, tamper-proof HMAC-SHA256 email action tokens for one-click approval links, audit history logging in dedicated `ApprovalsAudit` tab, balance/quota deduction, and escalation triggers.
    - `skills/gas-business-expense-templates/SKILL.md`: Financial expense tracking and tax ledger templates: GST 2.0 multi-slab calculation (0%, 5%, 18%, 40%), CGST/SGST vs IGST automatic state code deduction from GSTIN, Section 17(5) Input Tax Credit (ITC) blocked analyzer, vendor memory autofill, and monthly budget consumption pacing meters.
  - Reusable template core modules in `templates/sharable-app-templates/core/`:
    - `OfflineQueue.html`: Client-side mutation queue and sync manager (`OfflineQueue.enqueue`, `flush`, `onStatusChange`, `exportBackup`, 30s auto-retry).
    - `ApprovalEngine.gs`: Server-side state machine engine with HMAC-SHA256 action token generator (`generateActionToken`, `verifyActionToken`, `processDecision`, `logAudit_`).
  - Day 02 Reference Template in `templates/sharable-app-templates/examples/day-02-expense-tracker/`: Complete expense tracking and GST Input Tax Credit ledger with dual-storage offline queue, multi-currency support, budget meters, repeating bills, and receipt Drive attachments.
  - Test suite expansion in `tests/sharable-templates.test.mjs` (8 tests passing): verified OfflineQueue and ApprovalEngine API signatures, HMAC signature verification, GST 2.0 intra/inter-state tax splitting, and Section 17(5) ITC blocked evaluations.
  - Kit discovery & counts updated: 51 specialized skills + 1 master skill = 52 total across `SKILL.md`, `README.md`, `AGENT-SETUP.md`, `CONTEXT.md`, `MEMORY.md`, and `SKILL-AND-RECIPE-GUIDE.md`. All 14 static checks clean.

- **Skill and Recipe Selection Guide (`gas-skill-recipe-guide` + `SKILL-AND-RECIPE-GUIDE.md`)** (user: "create skill and recipe guide md to know when to use which skill or recipe while making app or template"). 2026-10-27.
  - Master guide `SKILL-AND-RECIPE-GUIDE.md`:
    - 8-stage lifecycle decision matrix (Planning, Data Modeling, UI, Workflows, Integrations, Auth, Quality, Deployment).
    - Archetype selector for 5 core app types (Sharable 1-Click Copy Templates, Enterprise Web Apps, Container-Bound Sheet Tools, Client Portals, Headless Automation Engines).
    - Feature-to-skill and recipe lookup table (AI Copilot, WhatsApp Cloud & OpenWA, Tiered Reminders, PDF Reports, Image URLs, Legacy Sheet Migration, Workspace Add-ons).
    - Runtime problem & obstacle diagnostics map (multi-account 404 clash, 6-min execution timeouts, quota limits, formula injection, concurrency race conditions).
    - Complete master cross-reference mapping all 48 specialized skills to companion recipes, templates, tools, and mockups.
    - Reverse directory mapping all 40 recipes to primary driving skills.
  - Dedicated agent skill in `skills/gas-skill-recipe-guide/SKILL.md` (Agent Skills format, portable kit-root line, < 500 lines).

- **Sharable Business App Templates with 1-click `/copy` links, self-bootstrapping schemas, and embedded visual setup guides** (user: "create skill to create google app script templates projects that can be sharable... for more better understanding read day 1 invoice tracker project"). 2026-10-27.
  - Skill `gas-sharable-app-templates` and companion reference guide `sharable-template-guide.md` in `skills/gas-sharable-app-templates/`.
  - Architecture: Container-bound Google Spreadsheet distribution model ensuring atomic cloning of both sheet data structure and underlying Apps Script backend when users click `https://docs.google.com/spreadsheets/d/<ID>/copy`.
  - Dynamic ID discovery and automated copy-detection reset: `PropertiesService` stores `SCRIPT_ID`; if `ScriptApp.getScriptId()` differs, stale IDs and properties from the author are purged automatically.
  - Core helper modules in `sharable-app-templates/core/`:
    - `AppBootstrapper.gs`: Dynamic ID resolution (`bootConfig_`), copy detection, idempotent tab provisioning with column formatting (`provisionAppSheets_`).
    - `SessionGuard.gs`: Multi-account conflict defense, URL sanitizing (`sanitizeCanonicalUrl_`), in-sheet modal dialog launcher (`launchInSheetModal_`), and canonical web app links.
  - Reusable starter boilerplate in `sharable-app-templates/boilerplate/`:
    - `Code.gs`: Self-bootstrapping backend with `doGet`, `doPost` RPC fallback, `onOpen` menu, CRUD with `LockService`.
    - `Index.html`: Responsive UI working both as a standalone web app and in-sheet modal dialog.
    - `usersetup.html`: All-in-one in-app visual deployment guide, operations manual, and pre-flight checklist.
    - `appsscript.json`, `.clasp.json.example`, `.claspignore`, `README.md`.
  - Day 1 Reference Template in `sharable-app-templates/examples/day-01-invoice-tracker/`: Complete freelance billing studio with Indian GST intra/inter-state calculations, LUT export zero-rating, TDS deductions, sequential `INV-YYYY-XXXX` numbering, client directory, and audit logging.
  - Generator & distribution CLI tools in `sharable-app-templates/tools/`:
    - `create-sharable-app.mjs`: CLI tool to scaffold new shareable business app templates in 1 command.
    - `share-link.mjs`: CLI utility to format canonical `/copy` URLs and inject template IDs into documentation.
  - Comprehensive unit test suite in `tests/sharable-templates.test.mjs` (6 tests).

- **WhatsApp through a self-hosted OpenWA gateway, with an Apps Script panel** (user: "can we build parallel system with google app script?" for OpenWA; chose "OpenWA engine + Apps Script panel"). 2026-10-26.
  - OpenWA (v0.25.0, MIT) keeps the WhatsApp Web session online on a server the person runs; Apps Script cannot (no browser, no lasting connections, 6-minute runs). Facts read from its README, `openapi.json`, API specification and source, with status labels: `research/sources.md` ("OpenWA"); doc keys `openwa`, `openwaApi`, `openwaRisk`.
  - `templates/integrations/OpenWA.gs`: session state, `sendText`/`sendMedia` with an `Idempotency-Key` (a retried send is replayed, never sent twice), `checkNumber` (a lookup WhatsApp didn't answer is an error, never "no"), OpenWA's error answers mapped to the kit's codes, https only.
  - **Incoming messages by polling** (`openwaPoll`, every 5 minutes): OpenWA's list is ordered by arrival in the gateway but its `since` filter uses the message's own time, so the poll walks the arrival order (100 per page, keyset `after`), stops 10 minutes below the last finished walk, resumes a walk cut by its 3-minute budget or by a network error (pages already read are kept), and restarts when a cursor disappears. Rows are keyed by WhatsApp message id. Webhooks stay an option: OpenWA does not follow the web app's redirect and signs in a header `doPost` can't read.
  - Table `WaMessages` (internal, personal data; `pruneWaMessages` deletes messages older than `OPENWA_KEEP_DAYS`, default 90).
  - `templates/modules/WaPanel.gs` + page **WhatsApp** (mockup `mockups/business/whatsapp-panel.html`, editor role): connection card, chats with unread counts, replies, a number check before a new chat. The server enforces OpenWA's safe-sending advice: a first message to a number that never wrote needs confirmation, at most `OPENWA_NEW_CHATS_PER_DAY` (5) such chats a day, at most `OPENWA_SENDS_PER_MINUTE` (6) sends a minute.
  - **Delivery statuses and messages typed on the phone** (2026-10-27): after a finished walk the poll re-reads the outgoing messages of the last 48 hours (5 pages; the page's button 1). A reply's status only moves forward (sent → delivered → read; failed only from sent), as OpenWA's own receipts do; messages typed on the linked phone are stored with an empty `sentBy` and shown "from the phone"; new chats started from the phone count toward the daily limit. The page shows each reply's status ("not delivered" in red).
  - Skill `gas-whatsapp-openwa`, recipe 40, catalog component `whatsapp-panel`, integration `openwa`. `tests/openwa.test.mjs` (27 tests on a fake OpenWA server; 44 mutations of the rules, all caught). page-check on a generated app: 16/16 page loads clean. **Not tried against a running OpenWA server.**
- **Pages without errors: `UI.errors`, the page checker and skill `gas-frontend-quality`** (user: "build frontend skills as I don't want errors in frontends"). 2026-10-26.
  - `UI.errors` (`ui.js` → `UiKit.html`): an error or rejected promise nobody handled shows the person one calm message per page and sends a short report to the new route `client.error`, which writes a WARN line in category `client` to `_Logs`. Failed `google.script.run` calls are reported without a message (the page shows its own). Limits: each error once, 5 per page load, 20 per person and 100 for anonymous visitors per 10 minutes. "Script error." (another origin, no details) is skipped.
  - **`tools/page-check.mjs`** (logic `tools/lib/page-check.mjs`): opens every page of an app project through the local emulator in headless Chrome, as each role asked for (`--as owner,editor,viewer,customer,anonymous`), at 1366 px light and 390 px dark.
    - Errors (exit 1): render failures, script errors, failed calls (with the server's own log line for `INTERNAL`), error boxes, sideways scroll, "undefined"/"NaN"/"[object Object]" on screen, and errors the page reported itself.
    - Warnings: missing Script Properties (`--prop NAME=value` for the run), unlabeled inputs, nameless buttons, images without alt, broken id references, untyped buttons in forms, ResizeObserver loops.
    - `tests/page-check.test.mjs`: a generated app is clean; planted bugs are reported as what they are.
  - Skill `gas-frontend-quality`: the error catalogue for HtmlService pages (cause → prevention → how it is caught), the shipping procedure, reading the report, the log, and shadcn/ui patterns mapped to the UI kit. Cross-links from `gas-ui-ux-builder`, `gas-html-service`, `gas-testing-debugging` and `gas-production-readiness`.
- **Mockups for the hand-written frontend templates** (user: "templates/frontend — build all frontend mockups in the mockups folder"). 2026-10-26.
  - The 26 `templates/frontend/pages/Page*.html` were already generated from mockups (`PAGE_SPECS`). Each of the four hand-written files now has a mockup that runs **its own code** on the mock server:
    - `Index.html` + `App.html` → `mockups/navigation/web-app.html` (dashboard, customers, background jobs; view as admin, editor, viewer or no access)
    - `RecordsPage.html` → `mockups/tables/records-page.html` (work orders linked to customers; list or cards; admin, editor or viewer)
    - `AppShell.html` → `mockups/navigation/page-shell.html` (the menu per role from a simulated `navPages_`, the bell, app-account sign-in with the account menu, "No access to this page")
    - `Sidebar.html` → `mockups/navigation/sheets-sidebar.html`. Its panel is now the real sidebar (header row, empty row, a sheet that is no table, a saved note that shows in the grid, the dialog, Close). Its payment-reminder button is gone, because the production sidebar has none.
  - **Kept the same by a test**: `TEMPLATE_MOCKUPS` and `templateMockupDrift` in `tools/lib/pages.mjs`. `tests/static.test.mjs` fails if a mockup's PAGE LOGIC differs from the template's script, or their style or markup differ (MOCKUP ONLY blocks aside). It also checks that a change on one side only is noticed.
  - `mock.js`:
    - Generic routes `records.schema` and `records.options`, with the same answers as `Db.describe` and `Db.options`.
    - Link fields must name an existing record, as on the server.
    - `MockServer.switches(...)` for demo-only choices (layout, role) as `?name=value` links under the dev bar.
  - In the single-file bundle, the link bridge passes those links to the parent, which reloads the frame with the query; it survives a theme change. `UI.signIn` keeps the choices usable above the sign-in screen, like the dev bar.
  - Catalog: components `records-page` and `role-navigation`; `app-shell` now points to the web-app mockup and names `App.html`. 96 components, 34 mockups.
  - `templates/README.md`: where each hand-written file's mockup is, and 26 production pages (it said 25).

- **Skills `gas-clasp` and `gas-security-review`** (from the two repos the user named; both read 2026-10-26). 2026-10-26.
  - `gas-clasp`: clasp 3.4.1 checked against its README, source and `clasp --help` — set-up (Node 22, Apps Script API, own OAuth client, several accounts), creating a script without overwriting a project's manifest, `.clasp.json`/`.claspignore`, `push` replaces the whole online project, versions and `update-deployment` on one `/exec` URL, Cloud logs, `run-function`, MCP mode (experimental: push, pull, create, clone, list) and the Claude Code plugin, CI limits (`--adc` not working yet), the 2.x names Google's guide still shows (aliases in 3.x), errors.
  - `gas-security-review` (+ `owasp-2025-checklist.md`): plan / build / review modes after the community OWASP AI Security Prompts, rewritten for **OWASP Top 10:2025** (the prompts use 2021; SSRF is now under A01, new A03 supply chain and A10 exceptional conditions) and for Apps Script: entry points (every public function is reachable with `google.script.run`), the kit's controls per category, findings with attack path, fix and test, and the generic advice that doesn't apply here (header signatures in `doPost`, CSRF tokens, `npm audit`). The prompts repo has no licence, so no text was copied.
  - `tests/static.test.mjs`: every kit path a skill names in backticks must exist (mutation-checked).

- **From an uploaded spreadsheet to an app, and old data in without losing context** (skills `gas-sheet-to-app` and `gas-data-migration`, recipe 39). 2026-10-26.
  - **`tools/sheet-intake.mjs`** (logic in `tools/lib/sheet-intake.mjs`; no dependencies): `profile` reads .xlsx (every sheet, with a new reader `tools/lib/xlsx-read.mjs`: shared/inline strings, dates by number format, formulas' cached values, hidden sheets), CSV, TSV or semicolon CSV, finds the header row below title rows, and writes a **column dictionary** (`gas-sheet-dictionary/1`): every source column once, with its use (`field`, `note`, `archive`), the app maker field, its meaning, personal-data category, conversion rules and a profile (fill rate, outliers by row, ranges, masked examples). Types are majority-based, so a stray value is an outlier, not a demoted column; old keys and links between sheets are found; kit table names and `ID`/`createdAt` columns are renamed with a note.
  - **Production or dummy data, decided by the owner**: `profile` prints signals (real mail domains, placeholder numbers and words, row count) and a suggestion; `decide --treat-as production|dummy --by "<who>"` records the decision. Production: tables get `legacyId` ("Old record", read-only, unique) and `oldNotes`, no sample rows, values stay masked. Dummy: sample rows (`samples: 10`) and `fake` writes dummy files of the same shape (example.com, +91 00000 numbers, made-up names).
  - `check` (the app maker's field rules and the migration plan's rules), `report` (a readable data dictionary), `answers` (`gas-app-maker/1` for `create-app --answers`), `dry-run` (the migration's dry run on local files, values masked for production data), `install --project` (adds `src/LegacyMigration.gs`, `src/LegacyPlan.gs`, `MIGRATION.md`, the dictionary and a rehearsal test on dummy rows; refuses dummy data and a project whose tables differ). It warns when the upload sits in a git work tree, and never writes into the kit.
  - **`templates/data/LegacyMigration.gs`**: `legacyDryRun`, `legacyMigrate` (time-budgeted, run again to continue), `legacyStatus`, `legacyRollback` (admin only). Every non-empty old row is kept in the internal sheet `_LegacyRows` with all its columns as displayed, its status, problems and new record id; records carry their old key; `note` columns and values that didn't convert go into the notes field with the reason. Strict old-date formats (31/02 refused), grouped numbers (`1,5` refused, Indian grouping and currency understood), value maps, steps, links looked up by old key, totals per number column (source = migrated + already there + rejected). Re-runs skip migrated rows and repair a missing archive entry; rollback deletes only its run's unchanged, unlinked records, children first. The source must still match the plan, or nothing runs.
  - Tests: `tests/legacy-migration.test.mjs` (8) and `tests/sheet-intake.test.mjs` (11), each safety rule mutation-checked (36 mutations, all caught); an end-to-end case makes a project with `create-app` from the answers, installs the migration and runs the project's own tests.

- **Multi-account Drive container ACL root cause & 4 definitive architectural fixes** (`skills/gas-web-app-access/SKILL.md`, `skills/gas-html-service/SKILL.md`, `skills/gas-deployment-maintenance/SKILL.md`, `skills/gas-testing-debugging/SKILL.md`, `recipes/05-templated-web-app.md`, `recipes/21-deploy-version-maintain.md`, `research/sources.md`). 2026-10-25.
  - Root cause documented: When multiple Google accounts are active in Chrome, requests redirected through `/macros/u/1/...` trigger a container ACL check by Google Drive against **Account 0 (the browser's primary profile)** rather than Account 1 (developer/owner). If the spreadsheet is Restricted, Drive aborts with an HTTP 404 (*"Sorry, unable to open the file at present"*) before Apps Script boots.
  - Four definitive fixes documented across skills and recipes:
    1. **Container File Unlock**: Setting spreadsheet, folder, and script to `ANYONE_WITH_LINK, VIEW` via `DriveApp.setSharing()`, allowing Account 0 to pass the container ACL check.
    2. **URL Parameter `?authuser=0`**: Appending `?authuser=0` to force Google to handle the request under session 0, preventing rewrites to `/u/1/` while maintaining `Execute as: Me` owner execution.
    3. **In-Sheet Panel Pattern**: Launching the web app via `SpreadsheetApp.getUi().showModalDialog(html, title)` inside Google Sheets, 100% immune to URL redirects and iframe cookie partitioning.
    4. **Pure, Instant `doGet(e)` (<50ms)**: Eliminating synchronous Sheet/Drive writes on GET page loads to avoid permission exceptions during identity handshake.

- **Automate Chats WhatsApp messaging, WATI migration, festival greetings, dynamic template forms, and tiered payment reminders** (`templates/integrations/AutomateChats.gs`, `skills/gas-whatsapp-automatechats/SKILL.md`, `skills/gas-festival-greetings/SKILL.md`, `skills/gas-template-forms/SKILL.md`, `skills/gas-tiered-reminders/SKILL.md`, `recipes/38-automatechats-wati-migration.md`, `catalog/src/integrations.mjs`, `catalog/src/docs.mjs`). 2026-10-25.
  - **Automate Chats Backend Client (`AutomateChats.gs`)**:
    - Full-featured integration for Automate Chats WhatsApp Cloud Platform (`https://api.automatechats.com`) with `X-API-Key` authentication.
    - Template discovery: `listApprovedTemplates()` with automatic pagination.
    - Template schema inspection: `getPayloadSkeleton()`.
    - Message sending: `sendTemplate()` supporting positional variables and `variableMapping`.
    - Customer service window: `sendText()` for 24-hr session messages.
    - Delivery tracking & settling: `getMessageDetail()` and settling stranded "Sending" rows against provider history.
    - Broadcast campaigns: `createCampaign()` auto-trigger endpoint with quick contacts.
    - Phone number normalization for Indian (`+91`) and international numbers.
  - **Four Specialist Skills Added**:
    - `gas-whatsapp-automatechats`: Automate Chats WhatsApp messaging, WATI migration guide, API client setup, approved templates, broadcast auto-triggers, and delivery settling.
    - `gas-festival-greetings`: Multi-year festival calendar tracking, audience contact group segmentation, dynamic tone/greeting variants (`%F%`, `%NAME%`), daily dispatch triggers, and anti-duplicate logs.
    - `gas-template-forms`: Template-driven dynamic Google Forms, mapping template variables to typed form questions, self-healing form repair tracking by item ID, and on-submit instant message dispatch triggers.
    - `gas-tiered-reminders`: Progressive multi-tier payment & renewal reminders (-3, 0, +3, +7 days), integer-day state machine immune to timezone drift, repeat escalations, and real-time payment webhook reconciliation.
  - **Recipe 38**: Complete guide for Automate Chats setup, WATI migration, broadcast campaigns, delivery tracking, and settling stranded messages.
  - **Documentation & Catalog**: Integrated `automate-chats` into catalog integrations, added doc URL to `docs.mjs` and `research/sources.md`, updated root `SKILL.md` routing table, and updated `README.md` skills table (now 40 specialized skills + master).
  - **Tests**: Integration tests added to `tests/integrations.test.mjs` verifying API key resolution, phone parsing, template sends, session messages, delivery tracking, and campaign creation.

- **Auto-fetch system for Sheet ID & Script ID, multi-account browser conflict resolution, Web App relay, and App Maker integration** (`templates/backend/Config.gs`, `WebApp.gs`, `Webhook.gs`, `mockups/shared/ui.js`, `previews/project.js`, `previews/brief.js`, `tools/lib/create-app.mjs`, `skills/gas-web-app-access/SKILL.md`). 2026-10-25.
  - **Auto-fetch & Pinning for Sheet ID & Script ID**: `Config.gs` `pinAppIds_()` auto-fetches and pins `SPREADSHEET_ID`, `SCRIPT_ID` and `APP_SCRIPT_ID` into Script Properties. `getSpreadsheet_()` proactively auto-pins as soon as a bound container is accessed, eliminating headless trigger, background job, and webhook crashes where `getActiveSpreadsheet()` returns null. Copy detection checks both `APP_SCRIPT_ID` and `SCRIPT_ID`.
  - **1-Click Self-Healing**: Added `syncAppIds()` and `autoSetupAllAtOnce()` functions exported to the spreadsheet custom menu (`appName() → Sync app IDs & properties`). They verify connectivity, re-pin IDs, initialize database sheets, and deduplicate installable triggers.
  - **Multi-Account Browser Conflict Resolution**:
    - `cleanAppUrl_()` normalizes URLs by stripping `/macros/u/\d+/s/` and `authuser=\d+` query parameters, ensuring account session indices never leak into bookmarks, outbound links, or `baseUrl`.
    - `webAppUrl_()` and `pageBoot_()` sanitize `baseUrl` dynamically so client-side in-page navigation never traps visitors in `/u/1/`.
    - **Web App Relay Pattern**: `Webhook.gs` `doPost` routes `{ source: 'api' }` or `{ source: 'relay' }` directly through `handleRequest_`. In `ui.js`, `gasRun()` automatically falls back to an HTTP POST to the Web App relay if `google.script.run` inside an iframe is blocked by multi-login auth cookie mismatches.
    - `withAccountHint()` expanded to match `ScriptError`, `Script function not found`, `user not signed in`, and `account conflict`.
  - **App Maker & Skills Updates**:
    - `previews/project.js` and `tools/lib/create-app.mjs` guide developers to use "Execute as: Me" with "Who has access: Anyone" to guarantee the web app opens even when users are logged into multiple Google accounts simultaneously in the same browser.
    - `previews/brief.js` generated prompts carry the multi-account compatibility checklist item.
    - `skills/gas-web-app-access/SKILL.md` expanded with the 6-point multi-account guarantee, multi-environment spreadsheet resolver architecture (from `v3`), Web App relay pattern, and updated troubleshooting matrix.
  - **Tests**: `tests/backend.test.mjs` added tests for proactive auto-pin in `getSpreadsheet_()`, `cleanAppUrl_` with `/u/N/` and `authuser`, `syncAppIds()`, `autoSetupAllAtOnce()`, and `doPost` relay route. Full suite passing cleanly.

- **One deployment for many people; "Sorry, unable to open the file"** (skill `gas-web-app-access`, `templates/backend/Config.gs`, `WebApp.gs`, `templates/data/Schemas.gs`, `tools/lib/live-check.mjs`, `tools/lib/gas-local.mjs`, `mockups/shared/ui.js`). 2026-10-25.
  - **New skill `gas-web-app-access`**: read Google's two error pages, a five-step diagnosis, settings per audience for one owner and many people (Workspace staff, personal Gmail users, public forms, per-user permissions), several Google accounts in one browser, the pinned ids, every access error with cause and fix, a message for users, a checklist. Routed from `SKILL.md`; README table; skill counts 36 + master.
  - **App ids in Script Properties** (`Config.gs`): `SPREADSHEET_ID` (from the bound spreadsheet), `APP_SCRIPT_ID` (`ScriptApp.getScriptId()`) and `WEB_APP_URL` (the `/exec` URL, never `/dev`) are pinned by `doGet` page requests and `setupDatabase()` (which reports them). `getSpreadsheet_()` reads them, uses the bound file without `openById` (keeps `spreadsheets.currentonly` working), and ignores ids a copied project inherited — a bound copy re-pins its own file, a standalone copy is told what to set. A file the running account cannot open gives a CONFIG error that says what to do (Google's text and the id stay in the execution log). `publicAppUrl_()` is the link for emails and the "Open app" dialog; `appSpreadsheetId_()` is the copy-aware check add-on code makes first (`LinkPreviews.gs` uses it). `ContextProbe.gs` reports the script id, the ids' state and whether the run came through `/exec` or `/dev`.
  - **Diagnosis**: `live-check` names Google's "does not exist" and "unable to open the file" pages with what they mean (once), accepts Workspace URLs (`/a/macros/<domain>/s/…`, previously refused as a wrong URL), and flags `/u/N/` links. `gasRun` adds Google's multi-account fix to permission/authorization failures.
  - Docs: recipe 21 (decision row for personal accounts, two failure rows), `gas-deployment-maintenance`, `gas-user-accounts`, `gas-html-service`, `gas-testing-debugging`, `gas-workspace-addons`, `gas-deployment-emulator`, the audit checklist, `templates/README.md`, USER-GUIDE troubleshooting; the generated README spells out Execute as / Who has access (with a note for personal @gmail.com owners when access is `DOMAIN`) and how to share the `/exec` URL; the project prompt names the skill; the app maker's "Who can open the web app" help line says a personal @gmail.com account has no Workspace domain. `research/sources.md` section "Added 2026-10-25" (documented, community and kit-observation rows); 4 doc keys.
  - Tests: backend (pinning, `/dev` never pinned or handed out, a newer `/exec` replaces an Apps Script URL but not one set by hand, `/u/N/` removed, a refused file, bound and standalone copies), link previews (a copy's inherited id does not switch previews on), diagnostics, live-check on Google's pages and URL forms, the emulator's unknown-deployment page, `gasRun` hints in a browser. The new safety rules were mutation-checked (8 mutations, all caught).


- **Live page preview in App Maker, auto-number and photo field types** (app maker, `create-app`, core backend `Db.gs`, `Validate.gs`, `Schemas.gs`, `SampleRows.gs`, `RecordsPage.html`; recipes 02, 32, and 36). 2026-10-24.
  - **Live Page Preview in wizard** (`tools/lib/page-preview.mjs`, `previews/page-preview.js`, `previews/preview.js`, `previews/project.js`, `previews/app-maker.html`, `previews/index.html`): "Preview page" on any own table marked as a page opens an interactive modal running the real server `.gs` files (Config, Utils, Branding, Validate, Auth, Log, Db, Api, WebApp, Schemas, SampleRows) inside an iframe on in-browser fakes using lightweight shims for `crypto`/`Buffer`. Includes "View as" role switching (Admin, Editor, Viewer, Customer), desktop (1366 px) and phone (390 px) width toggling, sample data generation, link navigation, and reset.
  - **Auto-number field type** (`type: 'autonumber'`, "auto number" in the wizard): sequential numbers with custom prefix (up to 10 chars, no `<>`) and digit padding (1–10 digits, default 4, e.g. `WO-0001`, `INV-0001`). Assigned atomically under `Db.withLock_` by `Db.createMany`, `Db.importRows` and `SampleRows.gs`. High-water mark stored in Script Properties (`AUTONUMBER_<Table>_<field>`) so deleted rows never cause reused numbers or duplicate gaps. Read-only to pages; formatted as plain text `@` in Sheets to preserve leading zeros.
  - **Photo field type** (`type: 'image'`, "photo" in the wizard): stores `app-image:<id>` or `https://...` URL. Any own table declaring an `image` field automatically brings `templates/modules/Images.gs`, the `Images` table, Drive OAuth scopes, and the `IMAGES_FOLDER_ID` required Script Property into the app plan (in both `create-app.mjs` and `planner.js`). `RecordsPage.html` renders image thumbnails via `UI.image` in list, card, and detail views, and provides an integrated photo upload control powered by `UI.prepareImage` client-side downscaling and `images.upload`.
  - **Parity & Roundtrips**: Full parity between `create-app.mjs` and `planner.js`; brief prompt generation in `previews/brief.js` and `tools/lib/brief.mjs`; answers serialization (`gas-app-maker/1`) and roundtrips verified.
  - **Tests**: 333/333 tests passing, including `tests/backend.test.mjs` (autonumber assignment, non-reusable gap preservation, search, image validation), `tests/planner.test.mjs` (field type validation, code parity), `tests/brief.test.mjs` (prompt formatting, answer roundtrips), `tests/create-app.test.mjs` (full project generation and test run with autonumber and image fields), and `tests/browser.test.mjs` (live preview in wizard at 1366 px light and 390 px dark standalone bundle).

- **Links between tables, sample rows and a card layout** (app maker, `create-app`, core backend, `RecordsPage.html`; recipes 02 and 32). 2026-10-24.
  - **Links** (field type `ref`, `ref: '<Table>'`; "link to a record" in the wizard): to another own table, the same table, or a kit table the records pages serve (not internal ones). A linked kit table joins the plan. A required link to the same table is refused. `Validate.gs` checks the key's shape (emails allowed, since `Users` is keyed by email; never a formula). `Db` checks, as the server, that the record exists and isn't archived on create, update, bulk update and per row in import. New core route **`records.options`** `{ table, search?, limit?, ids? }` → `{ title, items: [{ id, label }], more }`, read-checked like `records.list`. `Db.describe` passes `ref` and the table's `title` field.
  - **RecordsPage** shows linked records by name (one `records.options` call per linked table per page of rows; ids where the person can't read the target). The form picks a record by name from a list, with a search box once there are more than 100; a link outside the list stays selected, and Enter in the search box doesn't save. Link columns are named after the record ("Product", not "Product id").
  - **Sample rows** (`samples`, 1–20 per own table): new kit file `templates/data/SampleRows.gs`. `addSampleRows()` is admin only, fills only empty tables (so a second run adds nothing), linked tables first, with values made at run time from each field's rules, written through `Db.createMany`. It reports what it added and skipped, and why. `create-app` copies it with the counts, adds a README step, and the generated tests run it twice.
  - **Card layout** (`view: 'cards'`, "Page layout" in the wizard, only with a page): written to `KIT_PAGES`; `doGet` passes `view` in the boot data (anything else is the list); RecordsPage shows a card grid (name, badges for choice and yes/no fields, up to four label–value lines, the same menu, empty state and paging; one column on phones).
  - The wizard, the project prompt and the answers carry all three (answers stay `gas-app-maker/1`). `create-app` and the browser planner give the same messages.
  - Tests: backend (links on every write path, `records.options`, `addSampleRows`, `view` in the boot data), planner parity and refusals, prompt and answers round trips, create-app projects whose own tests pass with links and sample rows, and browser tests of the link picker, the card layout (1366 light, 390 dark) and the wizard (bundle at 390 dark). 327/327.
- **Release-notes check, 2026-10-24.** Apps Script: nothing after 2026-09-14. Workspace: Chat card messages on behalf of signed-in users are GA and `replaceCards` updates them (2026-10-23; the `spaces.messages` reference still said Developer Preview), an app-level Chat markup default with a per-message `markupSyntax` (2026-10-16), and from 2026-11-11 Google's Workspace MCP servers accept only OAuth clients marked as AI agents (announced 2026-10-12). Added to `gas-chat-apps` and recipe 25, 3 doc keys (`workspaceReleaseNotes`, `chatMessages`, `chatReplaceCards`) and a dated section in `research/sources.md`. No code change: `ChatAddOn.gs` sends plain text, and the kit's MCP bridge authenticates to the web app with an API key.

- **App maker: field options, field order, page icons, and a table from a spreadsheet** (`previews/project.js`, `previews/planner.js`, `tools/lib/create-app.mjs`, `templates/frontend/RecordsPage.html`, recipe 32 §5).
  - Per field of your own tables: a **label**, a **help line** under the input, **list columns** (at most 6; otherwise the first five as before), **hidden** (server only: written as `hidden` + `readOnly`, never sent to or set by pages), **read-only for pages**, and a **format** (whole-value regular expression) with its own **message** and an **example** (the input's placeholder and the generated test's value).
  - The engine refuses combinations that can't work: required + hidden/read-only, hidden list columns, a hidden or read-only `ownRows` field, a format on a non-text field, a default or example that doesn't match, and a required format with no example or default. `create-app` and the browser planner give the same messages (`fieldExtras` in both; `tests/planner.test.mjs` compares 18 new mistakes).
  - `Schemas.gs` gets `pattern: new RegExp('^(?:…)$')` from an escaped string, never a regex literal built from the person's text. The test checks quotes and backslashes in a format, a label and a help line. `Db.describe` passes `label`, `help`, `example` and `list`, and `RecordsPage.html` uses them.
  - The generated project's test leaves out server-only fields and uses the example for a format-checked field.
  - **↑/↓ per field** sets the order of the form, and focus follows the moved field. **Menu icon per page** (`pageSettings.icon`) comes from the UI kit's icon set, read from `ui.js` (`UI_ICONS`, `GAS_CATALOG.planner.icons`), and the answers reader accepts it.
  - **+ From a spreadsheet…**: paste a header row and a few rows (tabs as Sheets copies them, CSV or semicolon CSV, quoted and multi-line cells) and get a proposed table (`KitPlanner.tableFromSheet`). It uses camelCase names and keeps the sheet's wording as labels. Types are guessed from up to 50 rows, with hints for money and phone. Codes with leading zeros stay text, an ID column is left out with a note, and a taken name gets a number (the kit's `Members` → `Members2`).
  - The project prompt lists the new field options and offers the **Workspace Studio starter** as an extra. `StudioStarters` moved from `--add` to the extras, like the steps.
  - Tests: planner parity with every option and 18 refusals; spreadsheet inference on tricky input; create-app writes and runs a project with every option, including run-time checks of formats, server-only fields and `records.schema`. Browser tests cover the wizard (reorder with focus, options, hidden clearing "required", icon, spreadsheet dialog, saved answers, prompt) at 1366 light and in the offline bundle at 390 dark, and the records page with labels, help, placeholder, columns and a repeated validation error.
- **Workspace Studio starter: a record added in the app starts people's flows** (`templates/integrations/StudioStarters.gs`, `templates/studio/starter-manifest-fragment.json`, recipe 37).
  - Starter **Record added**: input `table` (from `STUDIO_STARTER_TABLES`); outputs `table`, `recordId`, `recordJson`, `createdAt`. Each record added after the flow is turned on starts it once, oldest first.
  - Built on Google's documented model (Build a starter, checked 2026-10-23). `onManageFunction` gets `triggerCreation`/`triggerDeletion`. The app fires `POST …/v1/triggers/{id}:fire` with `name`, `outputs`, `log` and `requestId`. 404 drops the subscription, and 429, 5xx and 403 are retried next run with the same `requestId`. A 400 skips only that record.
  - Apps Script add-ons must poll from a time-driven trigger, and an add-on's time-driven trigger runs **at most once an hour**, so records reach Studio up to about an hour late. Recipe 37 says this first and lists alternatives.
  - Everything runs as the flow's owner. Their subscriptions live in their User Properties and their own hourly trigger sends them, reading with their app role (row rules, hidden fields left out) and sending with their token.
  - Set-up refuses a different active and effective account, and only ever sends to Google's endpoint for that trigger id: the lifecycle function is public, so an event can be forged. The hourly function does nothing unless its own trigger started it.
  - `Db` stamps `createdAt` before it waits for the lock, so the cursor looks back 10 minutes and remembers the ids it has sent. It fits one 9 KB property per flow, at most 50 events per run and 20 flows per person.
  - The manifest fragment warns that `urlFetchWhitelist` then applies to every fetch in the app.
  - Tests: `tests/studio-starters.test.mjs` (10). Six mutations of the safety rules (endpoint check, look-back, trigger guard, row rules, identity match, stable requestId) each make a test fail.
  - Fakes: User Properties and `getProjectTriggers()` are now per user (as documented), with a settable effective user and 20 triggers per user. CardService gained `SelectionInput`, `SelectionInputType.DROPDOWN`, `TextParagraph` and `CardSection.setHeader` (checked on the reference pages).
  - Docs: 6 fact rows and 2 doc keys (`studioBuildStarter`, `addonTriggers`), `gas-workspace-addons`, SKILL.md routing, `templates/README.md`, ecosystem review item 2.
- **Advanced app maker and schema-driven own-table pages** (`previews/project.js`, `tools/lib/create-app.mjs`, `templates/frontend/RecordsPage.html`, recipe 32).
  - The wizard now supports multiple saved projects, duplicate/rename/delete, example starting points, simple/advanced modes, a step navigator, page search/order, per-page title/section/minimum role, deployment settings, optional extra files, and table templates.
  - User-defined table fields can declare minimum, maximum and default values, and tables can opt into own-row writes. Mark a table as a page to generate a generic records UI driven by the read-checked `records.schema` route.
  - `create-app` and the browser planner share the generated-project options and validation; answer files remain `gas-app-maker/1` compatible and retain old defaults.
  - The first focused browser run exposed two failures: a null `.click()` target in the catalog wizard test, and `projectSel` accessed before initialization when deep-link setup saved the project. Moving the selector initialization before the save closure fixed the temporal-dead-zone failure; both focused app-maker browser tests then passed (`node --test --test-name-pattern="App maker on its own page|New project tab" tests/browser.test.mjs`). The full suite subsequently passed 301/301.
  - Documentation refreshed across recipe 32, the app-maker skill, USER-GUIDE, APP-FLOWS, PROMPT-GUIDE, README, templates guide, MEMORY and VALIDATION-REPORT. Checks: `node tests/run-all.mjs` (301/301), all three generated-output checks; app maker reviewed at 1366 px light and 390 px dark.
- **Pictures: upload a photo, get a link, show it on any page** (`templates/modules/Images.gs`, recipe 36, skill `gas-image-urls`).
  - Routes `images.upload` (editor), `images.list` and `images.get` (viewer), `images.update` (editor), `images.delete` (admin), with an `Images` table and Script Property `IMAGES_FOLDER_ID`.
  - Checks: PNG, JPEG, WebP or GIF by magic bytes (SVG refused), at most 2 MB. Drive calls run outside the lock, and a failed row write trashes the file. The Drive file id is hidden; delete trashes only inside the folder.
  - Pictures are private by default: Apps Script can't serve image bytes (ContentService has no image MIME type), so `images.get` returns a data: URI to people whose role may read the table. Pages refer to such a picture as `app-image:<id>`.
  - **Make public** sets "anyone with the link" and stores `src` (`drive.google.com/thumbnail?id=…`, a community pattern, labelled unverified). When the admin blocks link sharing the route answers CONFIG, and an upload with `share: true` stays private with `shareError`.
  - UiKit: `UI.prepareImage` (canvas resize and re-encode to WebP/JPEG/PNG until it fits; small pictures kept), `UI.pickImage`, and `UI.image(src | app-image:id)` (https and data:image only, fallback tile, one `images.get` per id per page), plus `UI.imageSrcOk`, `UI.imageRef` and `UI.forgetImage`.
  - New mockup `mockups/forms/image-library.html` → production page **Images**, which the app maker can add (create-app then copies `Images.gs`, the table and the `drive` scope). New catalog component `image-library`.
  - Facts checked 2026-10-22 (6 doc keys, a sources section). Tests: 4 module tests on fakes, and a browser test (resize, safe references, the library at 390 px dark, the logo with a 4000×3000 photo). Fakes gained Drive `getBlob`, `setSharing`, `getSharingAccess`, `DriveApp.Access/Permission` and `driveLinkSharingBlocked`.
- **App maker: the New project wizard writes a project prompt** (`previews/brief.js`, `tools/lib/brief.mjs`, `create-app --brief`).
  - New step 4, **Describe it**: goal, users, data, rules, automations, integrations and "done when", all optional. Extras can be ticked: Chat app, Workspace Studio steps, link previews, Looker Studio connector, sheet formulas, agent access (MCP).
  - New step 6, **Project prompt**: one Markdown file for an AI coding agent, shown live with **Copy prompt** and **Download .md**. It holds:
    - the first line for the chosen agent: Claude Code plugin or skills, Codex, Antigravity, Gemini CLI, Cursor, Copilot, or none;
    - the eight-part brief from your answers, with _Not given_ parts marked for the agent to propose;
    - every table with its fields and rules (from `SCHEMAS`), and every page with its server actions, production rules and limits (from the mockup notes);
    - the plan (files, routes, scopes, Script Properties, triggers, web app) and the build steps with exact commands (`create-app`, tests, `gas-local`, `live-check`);
    - the skills in order, working rules, a "done when" checklist, and what to check on a real account (recipe 35).
  - `node tools/create-app.mjs … --brief <file|->` writes the same file, with `--agent`, `--extras`, `--detail short` and `--goal` … `--done`. Both run the same code: `tools/lib/brief.mjs` loads the browser's `planner.js` and `brief.js` in a VM.
  - `GAS_CATALOG.planner` gained page notes, table fields and blueprint rename hints and prompts (`tools/lib/planner-data.mjs`).
  - Tests: `tests/brief.test.mjs` (7). It covers every blueprint, the agents' first lines, answers kept, short and full detail, extras, the kit paths and skills it names, and that the CLI output equals the wizard's. The browser test checks that the wizard's prompt equals `create-app --brief` and that the download works, at 1366 px light and 390 px dark.
  - Docs: recipe 32 §5, USER-GUIDE, PROMPT-GUIDE §3.2, APP-FLOWS stage 1, README, `gas-app-blueprints`.
- **App maker on its own page, own tables, answers files, BRIEF.md**:
  - Own page and files: the wizard moved from `previews/app.js` to `previews/project.js` (`KitProject.mount`). It runs on its own page, `previews/app-maker.html` (deep link `#<Page>`), in the catalog tab (with a link to that page), and offline in one file: `dist/gas-app-maker.html` (about 250 KB, built and checked by `tools/build-standalone.mjs`).
  - **Your own tables** (step 4): a table and field editor. `normalizeTables` (`tools/lib/create-app.mjs`) and `customTables` (`previews/planner.js`) check the same rules with the same messages. `create-app` writes the tables into `src/Schemas.gs` (`id`, `createdAt`, `updatedAt`, `archivedAt` added) and records them in `app.json` as `ownTables`. The generated `tests/app.test.mjs` adds and lists a row in each. The prompt lists their fields and a page to build for each.
  - **Answers**: **Save answers (.json)** and **Load answers…** (a `.json` or a prompt `.md`); the prompt ends with an Answers block; `create-app --answers <file>` (flags win). `KitBrief.answers` and `readAnswers` are shared by the browser and Node.
  - **`BRIEF.md`** in every project `create-app` writes: the prompt in its in-project form (step 1 done, kit tools by path). It is never overwritten, and the generated `AGENTS.md` points to it.
  - Tests: planner parity with own tables and their errors (3), create-app own tables and `--answers`/`BRIEF.md` (2), brief answers round trip, refusals and the in-project form (3), and the app maker page in the browser (1366 px light, bundle at 390 px dark). 282/282.
- `tools/screenshot.mjs` keeps a `#hash` on a file path (`previews/index.html#project`).
- **Chat actions: add and change records from Google Chat** (`ChatAddOn.gs`).
  - `/add` (command 4) answers with a button that opens a dialog. Its fields come from `CHAT_ADD_FIELDS`, and Save calls `records.create`.
  - Each `/find` result has a **Change status** button: a dropdown of the schema's status values, saved with `records.update`.
  - The shapes follow Google's Apps Script contact-form sample and the dialogs guide (checked 2026-10-22): `OPEN_DIALOG`, `pushCard`, `formInputs`, and `endNavigation` `CLOSE_DIALOG` plus a notification on failure.
  - The dialog functions are public, so every save goes through `api()` as the person. A forged or repeated call gets the caller's own rights, and a unique email turns a Chat retry into a CONFLICT.
  - 3 new tests (12 in `tests/chat.test.mjs`), 3 doc keys, sources rows, and a `gas-chat-apps` section.
- **More sheet formulas and macros** (`templates/sheets/`):
  - `AGEING_BUCKET` sorts receivables into Current, 1-30, 31-60, 61-90 and 90+, or your own limits. It counts in the spreadsheet's time zone, and the test fails with a UTC count.
  - `INVOICE_NUMBER` (INV-000042), `IS_DUPLICATE` (ignores case and spaces; the first occurrence is FALSE), `CLEAN_TEXT` (trims, single spaces, removes invisible characters) and `EMAIL_OK` (a format check).
  - Macros "Fit columns to content" and "Freeze first column" (Ctrl+Alt+Shift+3 and +4).
  - `tests/sheets.test.mjs` now has 10 tests. The fakes gained `autoResizeColumns` and `setFrozenColumns`.
- **Checking the templates on a real account** (recipe 35, `templates/diagnostics/ContextProbe.gs`, `tests/diagnostics.test.mjs`).
  - Per template (Chat app, Studio steps, link previews, Looker connector, sheet formulas and macros): each "Unverified" item, the exact steps, what to record, and where.
  - `contextProbe_(where)` is one temporary line. It reports `activeUser`/`effectiveUser` (masked), the time zones, whether the execution sees the app's spreadsheet or another file, and the app role. It never throws; a refusal is reported as text.
  - Linked from `gas-production-readiness` and `gas-testing-debugging`.
- Apps Script release notes re-checked 2026-10-22: no entries after 2026-09-14 (`research/sources.md`).
- **Publishing guide for add-ons** (`skills/gas-workspace-addons/publishing.md`): private versus public (permanent; private has no app review), the standard Cloud project, consent screen and scopes, Marketplace SDK fields, store-listing assets and limits, OAuth verification (when it's needed, internal exemption, 100-user cap, brand verification, security assessment for restricted scopes), and updates (Manage deployments → Edit → New version, never "New deployment"; new scopes mean re-verification). Checklist included. Checked on Google's pages 2026-10-22: 11 doc keys, sources rows. `gas-auth-security` and the add-ons skill link to it.
- **Custom functions and macros for a bound sheet** (`templates/sheets/`, `tests/sheets.test.mjs`, 8 tests):
  - Four pure custom functions that take a whole range and return one, so a single formula fills a column: `DAYS_OVERDUE` (counted in the spreadsheet's time zone; the test fails with a naive UTC count), `TAX_SPLIT` (net and tax side by side), `PHONE_E164` and `APP_LINK` (links that `LinkPreviews.gs` previews).
  - Two macros with a `sheets.macros` fragment: header style, and trimming spaces in a selection. The trim macro refuses the app's own tables.
  - The tests check the documented rules: `@customfunction` on each, only services that need no authorization, no `set*`, no-argument macros, unique shortcuts, at most ten. Facts checked 2026-10-22; fakes gained `getActiveSheet`, `getSpreadsheetTimeZone`, multi-cell selection and `Range.trimWhitespace`.
- **Data-region note** in `gas-deployment-maintenance` (release notes 2026-09-14): what is stored and processed in region, which editions, Rhino not supported. The kit's note: calls made with `UrlFetchApp` go wherever those services run.
- **Looker Studio Community Connector (`templates/integrations/LookerConnector.gs`, `templates/looker/manifest-fragment.json`, `tests/looker.test.mjs`):** implements Google's 4 required community connector callbacks (`getAuthType`, `getConfig`, `getSchema`, `getData`) exposing the app's Sheet data models directly to Looker Studio BI dashboards. Enforces table allowlist (`LOOKER_DEFAULT_TABLES`, `LOOKER_TABLES`), excludes internal `_` tables (`_Users`, `_Logs`, `_Jobs`, `_Inbox`), auto-maps kit field types to Looker Studio dimension/metric types, queries `Db.all` with row order formatting, and supports optional API key auth via Script Property `LOOKER_API_KEY`. 7 unit tests in `tests/looker.test.mjs` (100% pass).
- **Google Docs Tabs API in `Reports.gs` (`templates/integrations/Reports.gs`, `tests/reports.test.mjs`):** `pdfFromDocTemplate` now walks `doc.getTabs()` and `tab.getChildTabs()` recursively via `collectDocSections_`, substituting placeholders across all tabs, child tabs, headers, and footers in multi-tab templates without truncation. Added `tests/reports.test.mjs` with mock-backed Docs/Drive assertions (3 tests, 100% pass).
- **Google Chat app upgrade (`templates/integrations/ChatAddOn.gs`, `tests/chat.test.mjs`):** added Card v2 interactive payloads (`cardsV2` with `header`, `sections`, `decoratedText`, `textParagraph`), App Home (`onAppHome(event)` returning navigation action), and Command 3 (`/ask <question>`) routed to `api('ai.chat')` with `AGENT_TABLES` governance. Backwards compatibility preserved with full fallback text across all commands. 3 new tests in `tests/chat.test.mjs` (9 total, 100% pass). 2 new official doc keys (`chatCards`, `chatAppHome`) added to `catalog/src/docs.mjs` and `research/sources.md`.
- **Complete Business Application Development System (2026-10-22):**
  - Upgraded the kit into a full business application development framework with end-to-end planning, schema modeling, responsive UI, workflows, deterministic reporting, governed AI tools, and production readiness gates.
  - Added the **Membership & renewals management blueprint (`membership`)** in `tools/lib/blueprints.mjs` and `APP-FLOWS.md` with member registration, renewal dates, payment dues, KPI dashboard, scheduled reports, and governed AI assistant.
  - Added `Members` schema to `templates/data/Schemas.gs` (UUID key, unique email/memberNumber, status lifecycle enums, renewal dates, and currency validation), `Members` to `AGENT_TABLES` in `AgentApi.gs`, and `Members` reporting dataset to `Analytics.gs`.
  - Authored deep reference guides for the 7 specialist skills: `orchestration-checklist.md`, `ai-guardrails-guide.md`, `reporting-cookbook.md`, `viewport-matrix-guide.md`, `readiness-checklist.md`, `data-modeling-guide.md`, and `workflow-state-patterns.md`.
  - Added end-to-end integration test suite `tests/membership-app.test.mjs` (2 tests, 100% pass) exercising full application generation, schema creation, unique constraint validation, formula injection defense, deterministic KPIs, scheduled reports with duplicate-send prevention, AI tool allowlists with permission boundaries, and multi-viewport responsive rendering across 320x700, 390x844, 430x932, 768x1024, 1366x768, and 1920x1080.
- **Link previews (smart chips)** (`templates/integrations/LinkPreviews.gs`, `templates/link-previews/manifest-fragment.json`, `tests/link-previews.test.mjs`): a link `<web app /exec URL>?page=Customers&id=<record id>` pasted in Docs, Sheets or Slides shows a card with the fields listed for that page in `LINK_PREVIEW_PAGES` (Customers and Payments to start). The lookup is `api('records.get')` as the active user, so roles and row rules hold (a customer previews only their own payments). Without a role the card says so and shows no data, and links to other pages show nothing. Values are escaped, because `DecoratedText` accepts basic HTML. It requires `SPREADSHEET_ID`: an add-on runs next to the user's own file, so it must never fall back to the active spreadsheet. Checked on Google's pages 2026-10-22, with 3 new doc keys and sources rows. The guide's and Google's `3p-resources` samples return a `Card`, while the `LinkPreview` reference says to return a `LinkPreview`; the template follows the samples. `CardService` fake added to `tests/lib/gas-mocks.mjs` (documented methods only). Not tried on a real deployment: whether an add-on may claim `script.google.com` links, and the identity it runs as.
- **Business app and quality skill set (2026-10-22):** added seven specialist skills for full business-app orchestration, permission-aware AI tools, automated reporting, responsive UI, evidence-based production readiness, business data modelling and workflow orchestration. These skills coordinate existing templates and services; they do not claim universal bug-free behavior or replace live Google/provider verification. Master routing and README index updated.
- **Google Chat app on the add-on model** (`templates/integrations/ChatAddOn.gs`, `tests/chat.test.mjs`): the default trigger functions `onMessage`, `onAddedToSpace`, `onRemovedFromSpace`, `onAppCommand`; command 1 `/find <words>` searches `CHAT_FIND_TABLE` (`records.list`), command 2 `/kpis` summarises `dashboard.kpis`. Every command goes through `api()` as the active user, so roles, row rules and validation are the same as on the app's pages; unknown or unregistered people get "no access" and no data; failures are logged and answered without internals; replies are capped at 3,000 characters (kit choice). Event and reply shapes checked on Google's pages 2026-10-22 (five new `docs.mjs` keys, facts in `research/sources.md`). `gas-chat-apps` now documents the add-on triggers, event fields, reply shape and manifest, and corrects "build every reply with `AddOnsResponseService`" — a plain object is accepted too. Not tried in a real Chat space yet: the identity handlers run as, `message.text`/`argumentText` values, the size limit.
- **Workspace Studio custom steps** (`templates/integrations/StudioSteps.gs`, `templates/studio/manifest-fragment.json`, recipe 34): "Add a record" and "Find a record" over the app's `Db` for no-code flows, on tables in `STUDIO_TABLES`. Built on Google's documented model (checked 2026-10-22): `workflowElements` with inputs/outputs, `onConfigFunction` card, `onExecuteFunction` returning every output via `AddOnsResponseService`, errors as `ReturnElementErrorAction` (actionable for bad input or no role, retryable for a busy lock). Steps act as `Session.getActiveUser()` with that person's app role (whose account a step runs as is undocumented), so they never grant extra rights. `AddOnsResponseService` fake in `tests/lib/gas-mocks.mjs` (documented methods only); `tests/studio.test.mjs` (5). Google's pages disagree on the manifest path (`addOns.studio.flows` vs `addOns.flows`) — labelled; needs a real Workspace account with Studio to confirm. Skill `gas-workspace-addons`, sources (7 doc links, 4 fact rows), templates README updated.
- **Skills tried in Codex** (CLI 0.162 from the VS Code extension, read-only `codex debug prompt-input`): Codex found the skills, but listed each `gas-*` twice — it also discovers the master skill's nested `skills/` — and shortened every description to ~300 characters. The installer now gives a skills folder used only by Codex the master skill alone (`nested` flag in `tools/lib/agent-targets.mjs`; old `gas-*` entries removed, `--check` reports them as `duplicate`); Codex then lists all 28 once with full descriptions. Shared folders keep the full layout with a note. Installer test added; AGENT-SETUP and sources updated. Not tested: a Codex conversation (the CLI was not signed in) and Antigravity (no CLI; installed into a scratch project and `--check`ed only).
- **Emulator: the bound spreadsheet and more triggers** (`tools/gas-local.mjs`; ported from a parallel emulator built in another session, which is not shipped). Dashboard → Spreadsheet: "Open spreadsheet" runs the simple `onOpen(e)`, whose `SpreadsheetApp.getUi()` menus appear and run; sidebars and dialogs open in iframes (`/__gas/container/…`) with working `google.script.run` and `google.script.host.close/setHeight/setWidth`; `alert` and `toast` are shown. Clicking a cell types as the signed-in person: simple `onEdit(e)` (30 s; MailApp, GmailApp, UrlFetchApp, CalendarApp, DriveApp, DocumentApp, FormApp, SlidesApp refused) then installable edit/change triggers. "Submit response" simulates a Google Form response for form-submit triggers. Time-driven triggers get the documented event object, and the dashboard can advance an emulated clock. `getUi()` in a web app, Execution API call or time-driven trigger throws. Files in a `<form>` reach the server as Blobs. 6 tests (one headless).
- **New project tab in the catalog** (`previews/app.js` `renderProject`, also in the standalone bundle): choose a blueprint, pages, home page, company details, sign-in mode and standalone; the review shows the deployment settings, server files, tables, OAuth scopes, required/optional Script Properties, triggers and what usually still has to be built, with warnings for invalid input, and the `create-app` commands (dry run, then write) to copy. Component pages whose mockup is a production page link to it (`#project/<Page>`). Browser test checks the numbers equal `planApp` in the catalog (1366 light) and the bundle (390 dark).
- **Project planner for the browser wizard**: `tools/lib/planner-data.mjs` adds per-page/route/file facts to `GAS_CATALOG.planner`; `previews/planner.js` (`KitPlanner.plan/command`) rebuilds `planApp()` in the browser; `tests/planner.test.mjs` proves they agree for every blueprint × sign-in mode × standalone and 60 random page sets. `tools/lib/create-app.mjs` exports `CORE`, `MOCK_ONLY`, `SIDEBAR_ACTIONS`.
- **Scheduled documentation link check**: `.github/workflows/doc-links.yml` runs `tests/external-links.mjs` weekly and on demand (read-only, no secrets).

### Fixed

- **Pages audited with the page checker (HF; user: "templates/frontend — fix all html file")**, 2026-10-26.
  - Audit: all 10 blueprints and an app with every page plus own tables, as owner, editor, viewer and customer.
  - Fixed:
    - The AI Copilot chat input had no label.
    - A customer opening the app link got "You do not have access". `doGet` now opens their first page; a page asked for by name is still refused.
    - Sample rows invented pictures, so every card failed `images.get`. Photos are now left empty, and a table with a required photo gets no sample rows, with the reason.
    - A wrong `UPLOAD_FOLDER_ID` reached pages as "Something went wrong". It is now a `CONFIG` error that names the setting.
- **"Something went wrong on this page" on every page with a chart** (found while building the mockups above). 2026-10-26.
  - Cause: the charts drew inside their `ResizeObserver` callback, so the browser fired "ResizeObserver loop completed with undelivered notifications." on `window` (MDN, ResizeObserver, Observation Errors), and `UI.errors` treated it as a page error.
  - Charts now draw in the next animation frame. `UI.errors` reports such a loop as kind `resize` without a message on screen, and `client.error` keeps that kind.
  - Chrome logs no exception or console error for it, so the earlier audit missed it. The page checker now also reads what the page reports itself, and the all-mockups browser test fails on any page report.
  - Undoing the chart fix fails both tests (checked). A newly generated audit app is clean: 152 page loads, no errors.
- **App accounts on a page above their role got a script error under "No access to this page"** (password sign-in). 2026-10-26.
  - `AppShell.html` removed the page's elements, so the page's code threw when its refused calls came back.
  - The shell now keeps them, hidden, under the message.
  - New test in `tests/pages.test.mjs`: it failed before the fix and passes after.
- **`clasp create-script` would overwrite a generated project's manifest** (2026-10-26). clasp 3 pulls the new project's `appsscript.json` and `Code.gs` into the folder it runs in (clasp 3.4.1 source), and the README that `create-app` writes said to run `clasp create-script … --rootDir src` inside the project — replacing the generated time zone, minimal OAuth scopes and web app settings. The README now creates the script in an empty folder next to the project and copies only its `scriptId` into `.clasp.json` (test in `tests/create-app.test.mjs`); recipe 32, `gas-app-blueprints`, `gas-project-scaffolding`, `gas-deployment-maintenance` and `PROJECT-STRUCTURE.md` say the same. Projects generated earlier keep the old README step — follow `gas-clasp` §2 instead. `gas-deployment-maintenance` no longer says `.clasp.json` is always committed (generated projects commit `.clasp.json.example`).

### Changed

- **Trusted creates for server code** (`Validate.record(…, { trusted: true })`, `Db.createMany(name, inputs, ctx, { trusted: true })`, 2026-10-26): read-only fields take their value from the input and an autonumber keeps a given number; `Db.assignNumbers_` refuses a given number that is taken and continues after the highest. Routes never pass the option, so pages still can't set either (tested). Used by `LegacyMigration.gs` to keep old keys and old invoice/member numbers.
- `templates/data/LegacyMigration.gs` is in the test loader's `BACKEND_FILES`, so the load-order test covers it. Skills now 39 + master, recipes 38.
- `gas-migration` uses the clasp 3 names (`clone-script`, `create-script`); recipe 21's rollback flag is confirmed (`update-deployment <id> -V <n>`).

- `Db.titleField_` (records' names in pickers and on the records page) prefers a `name` or `title` field before the first text field. RecordsPage names a record (menu labels, drawer titles, card headings) by that field instead of its first column.
- **Agent-backed Chat apps researched** (review item 12). `gas-chat-apps` compares the kit's in-app agent (`/ask`: the person's role, allowlisted tools) with Google's ADK and Agent2Agent samples:
  - a Python agent on Vertex AI Agent Engine, called from Apps Script with `UrlFetchApp`;
  - a service account with an exported key, which Google warns against in production;
  - replies posted later through the Chat API;
  - Agent2Agent in Preview.

  It says when each fits and how to keep a remote agent narrow (`AgentApi.gs` with a small `AGENT_ROLE`, keyless authentication, capped polling). No remote-agent client: the agent is Python, outside the kit's Apps Script scope. 3 doc keys, sources rows.
- **Workspace Events researched, deliberately not built** (review item 8). `gas-advanced-services` now records what Google documents:
  - what can be watched (Chat, Drive in Developer Preview, Meet);
  - delivery only to Pub/Sub, and Apps Script can't be a push endpoint;
  - setup with billing and a publisher grant;
  - lifetimes of 4 h or 7 days, deletion on expiry, and scheduled renewal;
  - scopes per event (several restricted), and quotas.

  It also explains why the kit ships no template (pulling Pub/Sub from Apps Script isn't documented) and gives alternatives. Checked 2026-10-22: 6 doc keys, sources rows.
- `AGENTS.md`: the list of allowed public functions now includes manifest-named callbacks and pure custom functions, and says why each must be harmless: every public function is reachable through `google.script.run`.
- **Scope: Google Apps Script only** (user decision 2026-10-22). The AppSheet bridge added earlier the same day (c5b91da: `AppSheetTasks.gs`, recipe 35, its tests and skill notes) is removed. AppSheet is now named only as a separate no-code alternative in comparison tables: `gas-project-scaffolding`, `APP-FLOWS.md`, `research/limitations.md` and the catalog entry no longer suggest calling Apps Script from AppSheet. The review lists item 6 as out of scope; the AppSheet facts stay in `research/sources.md` as research.
- `gas-workspace-addons`: link-preview section, the add-on surfaces table points to the three templates, and "set `SPREADSHEET_ID`" for every add-on (an add-on run has no container of the app). Its backend example no longer references an undefined `People` global; it calls `api()` and shows the error. `templates/README.md` lists `SPREADSHEET_ID` for the Studio, Chat and link-preview templates.
- `tools/screenshot.mjs` also takes `http://` URLs (e.g. the running emulator's dashboard).
- Emulator dashboard: the Executions and URL-fetch tables scroll inside their boxes, so the page no longer widens past 390 px.

### Fixed

- The emulator answered an unknown deployment with "unable to open the file"; Google says "Sorry, the file you have requested does not exist." (observed 2026-10-25). An account the deployment refuses now gets Google's "Sorry, unable to open the file at this time." wording. `live-check` refused Workspace web app URLs (`/a/macros/<domain>/s/…/exec`) as wrong.
- **Field errors replaced the help text for screen readers** (`mockups/shared/ui.js` → `UiKit.html`). `UI.showFieldErrors` overwrote `aria-describedby`, and `UI.clearFieldErrors` removed it, so after one error an input lost the link to its help line. They now add and remove only the error's own id; a mutation of the fix fails the records-page test. In the app maker, the shared `field()` helper now links each input to its help text, and switching Simple/Advanced refreshes the table editor's hint.
- **Docs drift** (2026-10-23): CONTINUATION.md's first line had been corrupted (`done |done |…`) since c9a8e0a, and the finished N1–N4 rows still said "pending". README and SKILL.md counts were behind (now 94 components, 31 mockups, 26 production pages, 35 skills, 37 recipes). The resume prompt and the README plugin example named one machine's `D:\` path. SKILL.md's integrations row now lists the add-on templates.
- **Skills: wrong code and claims in the business-app guides** (2026-10-23). Checked every path, tool flag and identifier the skills name against the code; read the seven business skills and their guides against the templates.
  - `workflow-state-patterns.md`: the renewal-notice job used an invented contract (`step(state, budget)`, `budget.nearDeadline()`) and kept its id list where the runner drops it, so it would never send anything. Rewritten on the real `Jobs.gs` contract (one bounded chunk per `step`, mark each member in the same chunk) and tested, including a crash and a retry.
  - `reporting-cookbook.md`: `Branding.formatMoney` and `PdfEngine.htmlToPdfBlob` don't exist; the "safe send" held the script lock while emailing and deduped in CacheService with a 48 h TTL (the maximum is 6 h, and entries can be evicted). Now describes `AnalyticsModule.runDue_` and a claim-then-send pattern (recipe 14). Its renewal rate was always 0 (members due in the period can't have a renewal date after it); removed, with a note on keeping renewal history.
  - `orchestration-checklist.md`: no `Jobs.nearDeadline_`, `Branding.currency`, or `gas-local serve` without `--project`; `markOverduePayments` sends no renewal reminders; example routes marked "to build".
  - `gas-business-app-architect`: Events has no QR codes (also fixed in the blueprint summary, `gas-app-blueprints` and the catalog), Approvals is one decision, roles live in `Config.gs`, "~50k rows" is a kit heuristic.
  - `viewport-matrix-guide.md`: invented CSS classes (`.grid-cards`, `.table-responsive`, a 1400 px container) replaced by the kit's real ones; the viewport tag matches `WebApp.gs`; "≥ 44 px inputs" replaced by WCAG 2.2 SC 2.5.8 (24 × 24 px, verified).
  - `gas-docs-drive-automation`: `replaceText(…, sanitize_(value))` (no such helper; `replaceText` takes a regex) → `replaceLiteral_` / `Reports.pdfFromDocTemplate`. `ai-guardrails-guide.md`: no inline `onclick`, and says that the server never proposes tool calls yet. Test commands in generated projects: `node --test "tests/*.test.mjs"`.
  - `gas-html-service` and `gas-responsive-app-builder` gained the lessons below (in-page links, reloads, clipboard, the viewport tag in tests).
- **Frontend templates** (pages are generated from the mockups; fixes made there and in `tools/lib/pages.mjs`):
  - Every page's breadcrumb was `<a href="#">`, and Settings' section menu `#sec-…` links. Under `<base target="_top">` they target the top window and would leave the app. Breadcrumbs are now text in a `nav aria-label="Breadcrumb"`, in-page links and skip links use `target="_self"`, and the generator refuses `href="#"`, untargeted in-page links and `location.reload()`.
  - No more frame reloads: Dashboard and Analytics keep their markup for an empty period (own empty box; Analytics also shows an error state with Retry on a failed first load), and Register's "Register someone else" resets the wizard.
  - `UI.copy` (new): Clipboard API, then the copy command, then a dialog with the text selected — and never a "Copied" toast when nothing was copied (Customers, App.html, Logs, Users, Form builder, Images, chart gallery, design system).
  - Charts: line, bar, donut, scatter and funnel say "No data for this period." instead of drawing NaN coordinates (the Dashboard's "7 days" threw SVG errors) or an empty frame; sparklines accept no values.
  - Events, Helpdesk and HR (from a session that could not run the browser) used CSS classes nothing defines, so their KPI tiles were unstyled text; Helpdesk's internal notes were pale yellow with light text in dark mode. All three were reworked on the kit's classes and tokens: labelled fields, busy buttons, field errors on VALIDATION, error states with Retry, sequence guards, role-gated buttons, `UI.tabs`.
  - HR sent `note` and `annualLeaveQuota`, but `HR.gs` reads `notes` and `quota`, so decision notes were never saved and custom quotas were ignored; the mock routes had copied the mistake. Events toasted "Checked in: undefined (undefined)" (the route returns `{ attendee, message }`) and showed an already-used ticket as a success. Mock routes now follow the modules.
  - Notifications: the demo "Feedback patterns" card (with fake "Delete committed to the server") stays in the mockup only (`<!-- MOCKUP ONLY -->`, new generator rule); stored `?page=` links become full `/exec` URLs; "Mark all as read", opening an item and the preferences load handle failures.
  - Automations: Cancel and the trigger list handle failures. Campaigns: a failed first load says so and offers Retry instead of a launchable empty form. Settings: a failed branding reload after saving is reported. Sidebar: sequence guard.
  - AI Copilot: avatar and message colours from `--primary` / `--primary-ink` (white on a light brand colour failed contrast); new `spark` and `image` icons for AI Copilot and Images (the `command` icon did not exist).
  - `UI.tabs` (new, WAI-ARIA tabs: one tab stop, arrow keys, Home/End) on HR, Helpdesk, Users, Approvals, Payments, Files and Form builder. `UI.download` keeps the download in the frame; `UI.changePassword` can't send twice; `UI.format.date` reads a bare `yyyy-MM-dd` as a calendar date (no day shift west of UTC).
- **Viewer routes that never worked for viewers**: `helpdesk.createTicket`, `helpdesk.reply` and `events.register` wrote with the caller's context into editor-only tables; they now write after the route's role check, as `requests.submit` does. `hr.requestLeave` got `ownRows` on LeaveRequests, and filing leave for someone else now needs editor (it was open to any viewer). `helpdesk.assign` validates the email; `events.checkIn` accepts lower-case codes.
- **Tests**: the page and template browser tests rendered pages without the viewport tag `WebApp.gs` adds, so their "390 px" checks measured a 980 px layout; fixed. New: generator rules, the UI kit (no-data charts, `UI.copy`, `UI.tabs`, calendar dates), viewer routes, and `tests/skill-snippets.test.mjs` (guide code runs on the fakes). 293/293.
- **Logo upload refused normal photos**: Settings → Branding said "must be 48 KB or smaller" for any phone photo. It now shrinks the picture in the browser (512 px, re-encoded until it fits 48 KB; GIF accepted and converted); the server still checks type, bytes and size.
- The fake `Utilities.newBlob` turned byte arrays into text; it now keeps bytes (Drive file contents in tests are real).

- The seven business-app skills (added from a session that could not run the tests) failed `tests/static.test.mjs`: each had its own "Kit root:" wording instead of the portable line, so an installed skill could not find the kit. They now open with the standard line and keep their file lists as "Files used here"; all paths they name exist. Skill counts updated to 34 + master (README, AGENT-SETUP, CONTEXT, plugin description, MEMORY). Validated locally: 228/228.
- `tests/production-edge-cases.test.mjs`: the job-checkpoint test used a 40 ms budget and failed when the machine was busy (claiming the job used the whole budget). Now a 400 ms budget ends during a 600 ms chunk; same check, no timing race.
- **Line endings:** new `.gitattributes` (`* text=auto eol=lf`). With `core.autocrlf=true` (Windows) a checkout gave files CRLF endings; the page generator then kept an extra blank line and every `--check` failed on a fresh checkout. Pages and `catalog-data.js` rebuilt from LF sources.
- Generated production pages (`templates/frontend/pages/*`, `KitPages.gs`) and the standalone bundle were stale on main (`build-catalog --check` failed: an input changed in "normalize trailing newlines" without a rebuild); rebuilt.

### Security

- `hr.requestLeave` (viewer) took any `employeeEmail`, so any viewer could file leave against a colleague's balance. A viewer now files only their own (`ownRows` on LeaveRequests, check in `HR.gs`); filing for someone else needs editor. Tested in `tests/modules.test.mjs` (2026-10-23).
- **Looker Studio connector could expose app data** (`templates/integrations/LookerConnector.gs`, added earlier the same day). `getData` read with a made-up `{ role: 'viewer' }`, and auth defaulted to NONE. Its callbacks are public functions in the web-app project, so any visitor could call `google.script.run.getData(...)` and read Customers or Payments. Rows now come from `Db.all(table, Auth.context())`: the active user's role, row rules and hidden-field stripping, the same as `records.list`. People without a role get a `newUserError` and no data. Fixed in the same pass, all checked on Google's connector pages 2026-10-22 (6 new doc keys, sources rows):
  - KEY auth could never pass: the key was stored in User Properties but read from Script Properties. It now follows Google's sample (`dscc.key` in User Properties).
  - The untested builder branch called a non-existent `newGetAuthTypeResponse`. The connector now returns the documented JSON on one tested path.
  - Semantic types were put in `dataType`. `id` was listed twice (the kit's schemas already have it). Hidden fields could be requested. Money was always `CURRENCY_INR`, and it is now `NUMBER`.
  - The manifest name was over the 28-character limit, and `logoUrl` pointed to a missing file. Placeholders now.
  - Tests rewritten (`tests/looker.test.mjs`, 8). The fakes gained separate User Properties and `DataStudioApp.newUserError`. `gas-dashboard-builder` has a connector section.
- Chat App Home showed "Role: viewer" when the role lookup failed. It now shows "none" (display only; commands always check on the server).

## [1.6.0] — 2026-10-21

Skills that work in any AI agent, a local deployment emulator, an app-and-flow guide, and a review of the skills against Google's current platform. Also releases the Phase 2–4 additions listed further down (previously "Unreleased").

### Added

- **Skills for any agent** — the 28 skills follow the [Agent Skills](https://agentskills.io/specification) standard and install where Claude Code, OpenAI Codex, Google Antigravity, Gemini CLI, Cursor and GitHub Copilot look for them:
  - `tools/install-skills.mjs` (+ `tools/lib/install-skills.mjs`, `tools/lib/agent-targets.mjs`): `--agent <ids|all>`, user or project scope, links (directory junctions on Windows) or marked copies, `--dry-run`, `--check`, `--uninstall`; never replaces or deletes a folder it did not create (an edited copy is reported, not overwritten); refuses to install inside the kit.
  - Installed layout: `<skills folder>/google-apps-script` = the kit, `<skills folder>/gas-*` = `skills/gas-*`; every skill finds the kit at `../google-apps-script/` (installed) or `../../` (in the repo).
  - [AGENT-SETUP.md](AGENT-SETUP.md): folders, invocation and instruction files per agent, with sources checked 2026-10-21; `GEMINI.md` (imports AGENTS.md); `.claude-plugin/marketplace.json` (`/plugin marketplace add …`, `/plugin install gas@gas-kit`; written to the documented format, not yet run through `claude plugin validate`).
  - Generated apps get `AGENTS.md` (rules for every agent) with a one-line `CLAUDE.md`, and `.gitignore` rules for project-scope skill links.
- **Local deployment emulator** — `tools/gas-local.mjs` (+ `tools/lib/gas-local.mjs`, `gas-html.mjs`, `gas-local-dashboard.mjs`): serves a clasp project on the kit's fakes like an Apps Script deployment — versions and deployments, `/exec` (pinned version) vs `/dev` (saved code, editors only), the documented `doGet`/`doPost` event object without headers, ContentService replies through a one-time redirect, reserved `c`/`sid` → 405, access and "execute as" rules with an emulated sign-in, `google.script.run` (private `_` functions refused; a `Date` result becomes `null`), the Execution API (`scripts.run` request/reply shapes, `devMode` owner-only), the 6-minute limit, fresh globals per execution, triggers on demand or with `--clock`, `UrlFetchApp` answered from `.gas-local/fetch-fixtures.json`, an outbox, an execution log and a dashboard. Binds to 127.0.0.1; never contacts Google or anyone else; its data folder ignores itself in git.
- **`tools/live-check.mjs`** (+ `tools/lib/live-check.mjs`): read-only check of a real deployment from outside — the kit's `?health=1` route through Google's redirect, the home page or a sign-in redirect, a named page; `--post` (runs `doPost` for real) only on request; `key` values masked.
- **Skill `gas-deployment-emulator`** and **recipe 33** (rehearse locally, then check the real deployment).
- **[APP-FLOWS.md](APP-FLOWS.md)**: the kinds of app the kit builds, a 12-stage flow for every app, frontend/code/skill flows, a card per blueprint and per non-blueprint app type, possible apps by business, runtime flows and where each app type hits Apps Script's limits.
- **[research/google-ecosystem-review.md](research/google-ecosystem-review.md)**: coverage of 41 Apps Script/Workspace areas (16 built, 6 guided, 5 advisory, 13 gaps), the release notes from 2025-01 to 2026-09-14 and what they mean for the kit, the corrections below, and a ranked list of what to build next.
- 19 documentation links in `catalog/src/docs.mjs` (agent skill folders; Chat apps as add-ons, Workspace Studio, link previews, Looker Studio connectors, AppSheet tasks, Docs tabs, Chat/Workspace Events/Drive Labels/Analytics Data services), mirrored in `research/sources.md` with the facts they support.
- Tests: `tests/install-skills.test.mjs` (5), `tests/gas-local.test.mjs` (12, one in headless Chrome); `tests/edge.test.mjs` (6) now runs in `run-all`; Agent Skills conformance in `tests/static.test.mjs` (standard frontmatter keys only, name rules, description ≤ 400 characters, ≤ 500 lines, no `${CLAUDE_…}` variables, no `/gas:` commands inside skills, portable kit-root line); marketplace manifest checks; AI route and generator tests.

### Changed

- All skills: frontmatter limited to the standard keys (`argument-hint` moved into an `Input:` line), `${CLAUDE_SKILL_DIR}` replaced by the portable kit-root line, no `/gas:` commands inside skills; nine overlong descriptions trimmed (all 27 together: 9,823 → 8,979 characters at that point) so agents that budget the skill list (Codex: 2 % of context, 8,000 characters when unknown) keep them all.
- README install section covers every agent; PROJECT-STRUCTURE §6, PROMPT-GUIDE §1 and §3, USER-GUIDE and AGENTS.md updated; master skill routing rows for the emulator, for Workspace surfaces the kit doesn't build yet, and for APP-FLOWS.md.
- Counts corrected everywhere: 93 components, 30 mockups, 25 production pages, 9 blueprints, 40 integrations, 33 recipes, 27 skills + master.

### Fixed

- **AI Copilot answered with made-up text.** `ai.chat` passed the caller's context as the options argument of `AiTools.queryByNaturalLanguage(question, opts, ctx)`, swallowed every error and replied `Processed request: "…"`; `ai.query` did the same. Both now call `AiTools` correctly (with a model-written summary), return `{ answer, table, plan, count, records }`, and report `CONFIG` when `AiTools.gs` or the `AGENT_TABLES` allowlist is missing; model errors reach the page as errors. The generator now copies `AiTools.gs` and `AiClient.gs` (and the `script.external_request` scope) with the AI Copilot page. The mockup's notes now say what the server does and what isn't built.
- Skill content corrected against Google's documentation (details in the ecosystem review): `gas-chat-apps` rewritten for Chat apps built as Workspace add-ons (`addOns.chat`, `AddOnsResponseService`); `gas-automation-engine` (`doGet`/`doPost` are not under the simple-trigger limits; `after()` is a minimum delay; no documented lock maximum; the `_Schedules` dispatcher is a pattern, not kit code); `gas-api-integrations` (no "<300 ms ACK", no invented provider limits, no "native C++" `fetchAll`, accurate spoofing wording, Graph validation unverified); `gas-migration` (Rhino dates); `gas-advanced-services` (current list, Analytics deprecation, Vertex AI naming); `gas-docs-drive-automation` (Docs tabs: `Reports.gs` fills only the first tab); `gas-forms-workflows` (`setPublished`); `gas-workspace-addons` (link previews, Workspace Studio).
- `templates/README.md`: duplicated sentence, missing Phase 2–4 files, wrong mockup names for Helpdesk/HR/Events, page count.
- This file: three spots in the Phase 3 entry where a PowerShell string had turned a backtick plus `a` or `t` into a control character (around `after(1000)`, `acquireLease_` and `tools/lib/kit-graph.mjs`).

### Removed

- `mockups/admin/x` (an unreferenced code fragment) and `temp propmpt.txt` (a 2026-10-17 hand-off prompt superseded by CONTINUATION.md; an agent reading an installed copy of the kit could have taken its "next task" as current). Both remain in git history.

### Known gaps

- The Phase 3 entry below lists a "Production CI/CD GitHub Actions Pipeline (`.github/workflows/ci-cd.yml`)". **That file is not in the repository** (the folder is empty, checked 2026-10-21): treat the item as not delivered.
- The skills were installed and resolved in folders for every agent, but not yet exercised inside Codex, Antigravity, Gemini CLI, Cursor or Copilot themselves.
- The emulator models documented behaviour; it is not a substitute for a real deployment (see recipe 33, "Limits").

### Earlier additions released with 1.6.0 (Phase 2–4, 2026-10-21)

- **Phase 4 Enterprise Frontiers**:
  - **Zero-Dependency Edge Real-Time SSE Relay** (`templates/edge/sse-relay.js`): Persistent Server-Sent Events (SSE) and pub/sub broadcast engine running on Cloudflare Workers and Node.js Edge Runtimes. Provides `/subscribe?channel=...` stream connections, authenticated `/publish` endpoint with secret key authentication, CORS preflight handling, automatic subscriber cleanup on client disconnect, and `SseClientSnippet` drop-in frontend helper for sub-50ms live synchronization without polling. Tested in `tests/edge.test.mjs`.
  - **Programmatic Google Sheets Pivot & Chart Engine** (`templates/backend/SheetsPower.gs`): High-level programmatic API over Google Apps Script `SpreadsheetApp`. Supports native pivot table generation with row groups, column groups, calculated values, and filters (`createPivotTable`), embedded charts for COLUMN, BAR, LINE, PIE, AREA, and SCATTER (`insertChart`), gradient 2-color and 3-color conditional formatting heatmaps (`addHeatmapRule`), interactive slicers (`insertSlicer`), and header styling (`formatHeaders`). Tested in `tests/backend.test.mjs`.
  - **Microsoft Excel & XLSX Converter** (`templates/integrations/ExcelBridge.gs`): Bi-directional converter between `.xlsx` and Google Sheets. Converts Google Spreadsheets into native `.xlsx` files via Drive export URL (`exportSpreadsheet`), and converts `.xlsx` files into native Google Spreadsheets via Drive REST API v3 multipart upload (`importXlsx`) or copies sheets into an existing spreadsheet (`importXlsxToSheets`) with PK\x03\x04 zip signature validation and temporary file cleanup. Tested in `tests/integrations.test.mjs`.
  - **Multi-Language & Internationalization Engine** (`templates/backend/I18n.gs`): Built-in translation engine supporting language fallbacks (e.g. `es-MX` -> `es` -> `en`), parameter token interpolation (`{{name}}` and `{name}`), pluralization (`.zero`, `.one`, `.other`), automatic locale detection from request headers and user context, RTL language support (`isRtl`, `getDir` for Arabic, Hebrew, Persian, Urdu), localized number/currency formatting (`Intl.NumberFormat`), and client boot bundle generation (`getClientBundle`). Tested in `tests/backend.test.mjs`.
  - **Automated Clasp Deployment Wizard** (`tools/deploy-app.mjs`): CLI wizard validating project structures and `appsscript.json`, verifying `@google/clasp` installation and `~/.clasprc.json` credentials, generating optimized `.claspignore` files, creating new standalone or bound Apps Script projects, and pushing code directly to Google Apps Script. Integrated as `deploy` command in `tools/gas-cli.mjs` and tested in `tests/create-app.test.mjs`.
- **Phase 3 Enterprise Extensions**:
  - **Zero-Dependency Edge Webhook Proxy** (`templates/edge/worker.js`): Cloudflare Worker / Edge Runtime proxy capturing raw HTTP headers (`Stripe-Signature`, `X-Shopify-Hmac-Sha256`, `X-Slack-Signature`, `X-Hub-Signature-256`, `X-Razorpay-Signature`), verifying cryptographic HMAC signatures at the edge using Web Crypto API (`crypto.subtle`), handling Slack `url_verification` fast-path (<10ms), and relaying verified payloads to Google Apps Script `doPost` with relay tokens. Unit tests in `tests/edge.test.mjs`.
  - **Native OAuth 2.0 Client with PKCE** (`templates/integrations/OAuth2Client.gs`): Full RFC 6749 and RFC 7636 (PKCE) implementation with zero external dependencies. Features `generatePkce` (S256 code verifier/challenge), `getAuthorizationUrl`, `exchangeCodeForToken`, `refreshToken`, automatic expiration checks with 60s safety buffer in `getValidAccessToken`, and provider presets for Google, GitHub, Slack, Salesforce, HubSpot, and Microsoft Graph.
  - **Interactive In-App AI Copilot** (`mockups/business/ai-copilot.html` → `PageAiCopilot.html`): Conversational chat interface for Google Sheets records, natural language query translation, suggestion chips, and interactive tool call confirmation cards before modifying data. Powered by `AiTools.gs` and `AppRoutes.gs` (`ai.chat`, `ai.query`, `ai.executeTool`).
  - **Production CI/CD GitHub Actions Pipeline** (`.github/workflows/ci-cd.yml`): Automated workflow executing static security audits (`security-scan.mjs`), catalog build checks, full test runner suite on Ubuntu with headless Chrome CDP, and automated clasp push deployment to Google Apps Script environments on `main` merge.
  - **Unified Developer CLI** (`tools/gas-cli.mjs`): Interactive terminal tool with `init`, `pages`, `blueprints`, `audit`, `build`, and `test` subcommands for rapid scaffolding and developer productivity.
- **Phase 2 Enterprise Extensions**:
  - **Outbound Webhooks & In-App Event Bus** (`templates/backend/EventBus.gs`, `WebhooksOut.gs`): In-app event pub/sub with exact and wildcard listener dispatching (`EventBus.emit`, `EventBus.on`), subscription management (`WebhookSubscriptions` schema), HMAC-SHA256 signature generation (`X-App-Signature-256`), automatic retry tracking, and circuit breaker protection after 10 consecutive delivery failures.
  - **High-Speed HTML-to-PDF Engine** (`templates/integrations/PdfEngine.gs`): Direct PDF blob creation via `HtmlService.createHtmlOutput(html).getAs('application/pdf')` bypassing Google Drive file creation overhead. Includes pre-styled, branded Tax Invoice templates (GST/VAT compliant, itemized lines) and Event Attendee Pass tickets.
  - **Multi-Spreadsheet Sharding & Partitioning** (`templates/backend/DbSharding.gs`): Multi-tenant and date-partitioned spreadsheet scaling via `Shards` catalog, scoped `withSpreadsheet_` swapping with automated cache preservation and invalidation, isolated shard CRUD, and `queryAll` cross-shard aggregation.
  - **Google Workspace Smart Automation Hub** (`templates/integrations/`):
    - `GmailSync.gs`: Two-way Gmail thread synchronization, automatic thread-to-ticket ingestion with SLA calculations, label tracking, and support agent thread replies.
    - `CalendarSync.gs`: Google Calendar event scheduler with attendee invites, conflict detection (`checkConflicts`), and event cancellation.
    - `FormsBridge.gs`: Programmatic Google Form generator derived from `SCHEMAS` field definitions (`createFormFromSchema`), and `onFormSubmit` trigger response ingestion (`ingestResponse`).
  - **Interactive Business Mockups & Production Pages**:
    - `mockups/business/helpdesk-tickets.html` → `PageHelpdesk.html`: Split-view ticket queue with urgency badges, SLA timer status, conversation thread, and staff reply/assignment dialogs.
    - `mockups/business/hr-portal.html` → `PageHr.html`: Employee directory roster with leave quota fill bars, leave request creation, and manager approval/rejection workflows.
    - `mockups/business/event-checkin.html` → `PageEvents.html`: Live attendee check-in console with ticket code scanning, capacity utilization gauge, and attendee verification.
    - Registered 3 new catalog components (`helpdesk-ticketing`, `hr-portal`, `event-checkin`) and updated blueprints (`helpdesk`, `hr`, `events`) to load their dedicated pages.
- **Third-Party Enterprise Adapters** (`templates/integrations/`):
  - `Stripe.gs`: PaymentIntents with subunit/cent conversion, `Idempotency-Key` HTTP headers, Checkout Sessions, refunds, and API re-verified webhook settlement before updating payment records to `Paid`.
  - `Shopify.gs`: Admin REST API client using `X-Shopify-Access-Token`, order querying, product catalog fetch, stock adjustments, and webhook handlers for `orders/create`, `orders/paid`, and inventory sync.
  - `Slack.gs`: Web API client with `chat.postMessage`, interactive Block Kit cards with Approve/Reject buttons, and fast-path `url_verification` handshake in `doPost`.
  - `Twilio.gs`: Outbound SMS via `messages.json` with automatic E.164 phone normalization (`normalizePhone_`), Basic Auth via `UrlFetchApp`, message status queries, and delivery status callback webhook handlers (`delivered`, `failed`, `undelivered`).
  - `Webhook.gs` updated with `typeof` guards for Stripe, Shopify, Slack, and Twilio in `getWebhookSources_` and `getInboxHandlers_`.
- **Next-Gen AI Capabilities & Multimodal OCR** (`templates/integrations/AiTools.gs`):
  - Dynamic tool schema generation for Claude (`input_schema`) and Gemini (`parameters`) automatically derived from `SCHEMAS` and allowlisted tables.
  - Safe tool execution dispatcher (`dispatch`) enforcing table permissions, field validation, and caller roles.
  - Natural-language sheet querying (`queryByNaturalLanguage`) translating plain English requests into structured query plans and executing them via `Db.query`.
  - Multimodal invoice and receipt OCR (`extractInvoice`) extracting vendor, invoice number, date, currency, line items, and taxes from PDF/image files using Gemini (Vertex AI) or Claude.
- **Database Migrations & Security Tooling**:
  - `templates/backend/Migrations.gs`: Declarative schema migration runner maintaining a hidden `_Migrations` audit sheet under `Db.withLock_`, providing safe transactional primitives (`renameColumn`, `addColumn`, `backfillColumn`, `transformRows`).
  - `tools/security-scan.mjs`: Static security and quality scanner checking for hard-coded API keys/tokens (SEC-001), dynamic innerHTML injection (SEC-002), unescaped scriptlets (SEC-003), and cross-file class inheritance (SEC-005).
- **Domain Blueprints & Modules** (`templates/modules/` & `tools/lib/blueprints.mjs`):
  - `Helpdesk.gs` (`helpdesk` blueprint): Support ticket management, automatic ticket numbers, priority SLA countdown timers, reply threads, and periodic SLA breach audits.
  - `HR.gs` (`hr` blueprint): Employee onboarding, annual leave quotas, balance tracking, and manager approval/rejection workflows.
  - `Events.gs` (`events` blueprint): Event capacity limits, attendee registration issuing unique ticket codes, and duplicate-proof check-in scanner.
  - Six new table schemas added to `templates/data/Schemas.gs` (`Tickets`, `TicketComments`, `Employees`, `LeaveRequests`, `Events`, `EventAttendees`).

- **Advance level APIs, Webhooks, and Triggers**:
  - Updated skills/gas-api-integrations/SKILL.md: REST/JSON API architecture, parameter and path routing, standard RFC 7807 error envelopes, constant-time API key verification (safeEqual_), sliding-window rate limiting in CacheService, CORS simple request bypass and edge proxy relay patterns (Cloudflare Worker/Cloud Run), two-tier asynchronous webhook ingestion (<300ms ACK + _Inbox buffer + processInbox lease runner), HMAC signature verification via edge proxy or API re-verification, dead-letter queue (DLQ) with poison message isolation, and outbound signed webhook dispatching.
  - Updated skills/gas-automation-engine/SKILL.md: Simple vs installable trigger comparisons and platform quota management, Unified Dispatcher Pattern over _Schedules overcoming the 20-trigger cap, Cascading Continuation Triggers (`after(1000)`) breaking the 6-minute execution limit without cron delays, high-performance onEdit optimization (line-1 guards, multi-cell paste handling, cache debouncing), onChange structural event handling, onFormSubmit concurrency mitigation, distributed mutex locks vs atomic property leases (`acquireLease_`), and self-healing trigger observability.
  - Fixed Windows CRLF newline splitting in `tools/lib/kit-graph.mjs` (splitObject and splitFunctions using /\r?\n/).
- **Per-page standalone build** (`tools/build-standalone-mockups.mjs` → `dist/standalone/`): one self-contained HTML file per mockup — the shared assets (`ui.css` + `ui/charts/mock/shell.js`) are inlined so each opens from `file://` with mock data, no server and no `../shared/` dependencies. Files keep their `mockups/<area>/` path under `dist/standalone/` so the pages' own cross-links and `shell.js` nav links resolve between the generated files. Also an `index.html` gallery. (Companion to `build-standalone.mjs`, which bundles the whole catalog into one explorer.)
- **Mock-backed previews of the real frontend templates**: `templates/frontend/Index.html` (web-app SPA) and `Sidebar.html` (Sheets sidebar) are emitted to `dist/standalone/templates/` with their Apps Script scriptlets resolved — `include('UiKit')`/`include('App')` inlined, `bootJson` replaced with a mock boot, and a mock backend injected (`mock.js` plus a `google.script` stub whose `api()` forwards to `MockServer`, so `ui.js`'s production `google.script.run` path runs; `google.script.host`/`showDialog` are no-ops; no `google.script.history`, so the router uses `location.hash`). The harness registers the routes the templates call (`session.get`, `dashboard.kpis`, `jobs.*`, `sheet.selection`, `auth.*`) and a seeded `Customers` table. Verified by headless render: dashboard KPIs + chart, Customers list (25 of 40, pagination), Background jobs, and the sidebar selected-row form all populate with zero page errors.
- `tests/static.test.mjs`: `build-standalone-mockups --check` is now part of the suite, with a self-containment spot-check (no `../shared/`, no scriptlets, mock backend present).

### Notes

- These are developer/preview artifacts (like `dist/gas-kit-standalone.html`); no skill content changed, so `plugin.json` is unchanged. The kit still recommends iterating UI via the mockups — the template previews exist to see the production pages run without a deploy.

## [1.5.0] — 2026-10-19

General-app structure (branding, sign-in accounts, blueprints) and twelve new skills, so a new user can stand up a branded app, add their own users, and reach the Workspace/platform features Apps Script offers.

### Added

- **New-app generator and blueprints** (`tools/create-app.mjs`, `tools/lib/blueprints.mjs`, `kit-graph.mjs`, `create-app.mjs`): `starter`, `crm`, `services`, `inventory`, `approvals`, `portal` → a clasp-ready project folder containing only the modules, tables, pages and OAuth scopes the chosen pages need, with `APP.NAME`/`APP.BRAND`/`APP.AUTH_MODE`/`APP.HOME_PAGE` filled in. Tests in `tests/create-app.test.mjs` load each generated project in the VM.
- **Company branding** (`templates/backend/Branding.gs`): `getBranding_()`/`appName_()` resolve app name, company, address, tax id, logo, brand colour, locale and currency from Script Properties over `APP.BRAND` defaults (cached). Logo upload (`settings.uploadLogo`, admin-only, magic-byte checked, stored in an `_Assets` sheet). Client `UI.brand` (accessible colour shades for light/dark, live preview) and `UI.format` (locale/currency) in the UI kit; AppShell and the mockup shell show the logo and name. Settings → Branding section.
- **User accounts and sign-in** (`templates/modules/Accounts.gs`): optional app accounts (login ID + password) alongside Google sign-in. `AUTH_MODE` = `google` (default) / `password` / `both`; `api(action, payload, token)` + `Auth.context(token)`; PBKDF2-HMAC-SHA256 (per-hash salt + iterations, pepper), lockout, emailed reset codes, admin temporary passwords, session revoke; error code `UNAUTHENTICATED`. Client sign-in gate (`UI.signIn`, `UI.session`, `UI.changePassword`) and `admin/sign-in.html` mockup. Tests in `tests/accounts.test.mjs`.
- **Twelve new skills:**
  - App-shape: `gas-app-blueprints`, `gas-app-branding`, `gas-user-accounts`.
  - Workspace: `gas-workspace-addons` (Card Service add-ons), `gas-docs-drive-automation`, `gas-gmail-automation`, `gas-chat-apps`, `gas-workspace-admin` (Admin SDK).
  - Platform: `gas-advanced-services`, `gas-data-scale` (BigQuery/JDBC/when to leave Sheets), `gas-sheets-power` (pivots, developer metadata, onEdit), `gas-migration` (Rhino→V8, clasp, deprecations, rebuild onto the kit).
  - Provider-adapter section added to `gas-api-integrations` (how to add Stripe/Twilio/etc. as thin `Http.gs`-based modules with the inbox webhook pattern).
- **Recipes 30–32:** company branding, password sign-in, a new app from a blueprint.
- **Catalog:** components `company-branding` (white-label) and `custom-auth-login` (app-account sign-in); the Workspace/platform facts added as documentation links in `catalog/src/docs.mjs` and mirrored in `research/sources.md` (Workspace add-ons overview, Gmail add-on manifest, Chat-with-Apps-Script, advanced Gmail/Docs/Slides services, Admin SDK Directory/Reports, advanced-services guide, V8 migration, developer metadata). Every new fact was verified against its official Google page before use.

### Changed

- UI kit gained `UI.brand`, `UI.format`, `UI.session`; `gasRun` sends the session token and waits for sign-in; AppShell renders the sign-in gate and an account menu and reads boot data (brand, pages, user) in `<head>`.
- Root `SKILL.md` routing table and `README.md` skills table cover all 26 skills; `tests/static.test.mjs` skill-count floor raised to 26; `plugin.json` → 1.5.0 and 26 skills.

### Verification

- Catalog and standalone bundle rebuilt; both `--check` clean. `node tests/run-all.mjs` → **154/154 passing**; `--external` → **97/97 documentation URLs reachable**. (The 12 new skills added no new test file — they are covered by the existing skill-structure static test, which loops every skill directory.)

### Known gaps

- The Workspace and platform skills (`gas-workspace-addons`, `gas-chat-apps`, `gas-workspace-admin`, `gas-docs-drive-automation`, `gas-gmail-automation`, `gas-data-scale`, `gas-advanced-services`, `gas-sheets-power`) are advisory: anything quota- or privilege-specific that needs a live Google account or host app is labelled "Unverified" inside each skill, per the kit's no-invented-facts rule.
- Still not verified against a live Google account (carried over): deployments and `/exec`, trigger execution and quotas, Drive/Calendar/Docs-to-PDF, provider webhooks, the external CORS pattern, add-on/Chat/Admin-SDK behaviour.

## [1.4.1] — 2026-10-19

### Fixed

- **Production pages showed broken values with real data**, while the end-to-end page test still passed:
  - Analytics "1 · Infinity%" and Pipeline "0 · NaN%": the funnel chart (`mockups/shared/charts.js` → `UiKit.html`) divided by a stage with 0. Conversion now shows "—" in that case, and bars scale to the largest stage, because a later stage can exceed the first with real data.
  - Payments "1/undefined": the page read `installments`, which the kit's `Payments` schema doesn't have. It now shows "#2" (or "2/3" when your sheet adds an `installments` column). The receipt no longer prints "via undefined ()" for a payment recorded without a method or reference.
  - Dashboard goal: `dashboard.kpis` returns `goal: null` until the Script Property `SETTING_MONTHLY_GOAL` is set. The page showed a meaningless percentage; it now says "No goal set" and names the property.
- **Browser tests could hang instead of failing:** a CDP command that Chrome never answered left a run stuck for over 30 minutes (seen once, under a full parallel run; not reproduced). `tests/lib/cdp.mjs` now gives every command 60 s, and closing the browser rejects anything still pending. A stuck browser now fails with the name of the command.

### Changed

- `tests/pages.test.mjs` also fails when a page's text contains `undefined`, `NaN`, `Infinity`, `Invalid Date` or `[object Object]`. Each of these means the page read a field the route doesn't send.

## [1.4.0] — 2026-10-19

### Added

- **In-memory Staging & Sandbox Harness (`tests/lib/sandbox.mjs`):** Isolated staging environment simulating the full Google Apps Script stack (`SpreadsheetApp`, `LockService`, `PropertiesService`, `CacheService`, `ScriptApp`, `MailApp`, `UrlFetchApp`, `Utilities`, `Session`) with in-memory snapshots and rollbacks (`snapshot`, `restore`, `withRollback`), dynamic identity and role switching (`as`), and protocol dispatchers for `api`, `doGet`, `doPost`, `trigger`, `job`, and `mcp`.
- **Production Fault Injection Controls:**
  - `injectLockContention(true)`: triggers `BUSY` exceptions without corrupting sheets.
  - `injectExecutionBudget(ms)`: simulates 6-minute hard execution limit cutoffs to verify background job checkpointing and continuation.
  - `injectQuota({ mail, whatsapp })`: simulates quota depletion to test graceful degradation and channel failovers.
  - `injectHttp(responder)`: simulates upstream 503 outages, `Retry-After` back-off handling, and 4xx fast failure without making real network calls.
- **Production Edge Cases & Chaos Test Suite (`tests/production-edge-cases.test.mjs`):** 13 deterministic chaos tests covering:
  1. Concurrency lock contention and retry refusal.
  2. Nested lock re-entrancy, depth maintenance, and `finally` release on exception.
  3. 6-minute background job deadline cutoff and resumption without duplicate work.
  4. Inbound webhook malformed JSON parsing resilience without uncaught exceptions.
  5. Inbound webhook event replay attack deduplication.
  6. Razorpay payment settlement with HMAC signature and API status checks.
  7. HTTP 503 retry and `Retry-After` honoring with fast failure on client errors.
  8. Email quota exhaustion and messaging fallback handling.
  9. Database migration preserving user-added custom columns, formatting, and formulas.
  10. Formula injection mitigation (`=`, `+`, `-`, `@`) on untrusted text fields.
  11. System table access shielding (`_Users`, `_Logs`, `_Jobs`, `_Inbox`).
  12. Secret credential redaction preventing tokens and API keys from leaking into logs.
  13. MCP bridge table allowlist enforcement, viewer role write protection, and 429 rate limiting.
- **Interactive Staging CLI (`tools/sandbox.mjs`):** CLI runner supporting `api`, `webhook`, `job`, `mcp`, `migrate-check`, and `run-suite`.
- **Recipe 29 (`recipes/29-safe-testing-sandbox-edge-cases.md`):** Guide and recipes for safe staging, chaos testing, and production deployment checklists.
- **Skill update (`skills/gas-testing-debugging/SKILL.md`):** Documented sandbox workflows, fault injection, and CLI commands.
- **Test suite integration (`tests/run-all.mjs`):** Included edge cases in default test runner.

## [1.3.0] — 2026-10-19

### Added

- **Pre-generated production pages:** 21 production HTML templates in `templates/frontend/pages/Page<Name>.html` automatically compiled from `mockups/` by `tools/build-catalog.mjs` (logic in `tools/lib/pages.mjs`). Pages drop mock data bars and `MockServer` fixtures, convert local mockup links to `<?= baseUrl ?>?page=Name`, and wire internal navigation to `KitShell.go(...)`.
- **Production page registry (`KitPages.gs`):** `KIT_PAGES` dictionary mapping page names to file, title, category section, and minimum access role (`viewer`, `editor`, `admin`, `customer`).
- **Production app shell (`AppShell.html`):** Production `KitShell` mirroring the mockup shell API (`mount({ active, title })`), generating responsive top navigation from boot data based on the caller's role, with `KitShell.go(name)` and `KitShell.url(name)`.
- **Page routing in `WebApp.gs`:** `doGet` routes `?page=<Name>` using `pageSpec_` (checking `PAGES`, then `KIT_PAGES`), passing `baseUrl` and HTML-safe `bootJson` (`page`, `appName`, `baseUrl`, `pages`, `user`), with a user-friendly "not installed" fallback page if a template file is omitted.
- **End-to-end page testing suite (`tests/pages.test.mjs`):**
  - Headless Chrome/Edge testing via Chrome DevTools Protocol (`Runtime.addBinding` and `Page.addScriptToEvaluateOnNewDocument`).
  - Injected Proxy for `google.script.run` forwarding browser calls to real in-memory Apps Script VM (`loadGs`).
  - All 21 production pages rendered with realistic seeded database rows and validated on desktop (1366 px) and mobile (390 px).
  - Asserts zero uncaught JavaScript errors, zero failed API envelopes (`ok: false`), zero `.error-state` DOM nodes remaining, and zero horizontal scroll overflow at 390 px width.
  - Added to `tests/run-all.mjs`, bringing the test suite to 116 passing tests.
- **`Orders` table in `Schemas.gs`:** Added schema definition for `Orders` to support `PageSearch.html` (`advanced-search-filter.html`) and recipe 03 (`03-server-side-pagination-filtering.md`).

### Fixed

- **Template scriptlet replacement:** Prevented `String.prototype.replace` from collapsing `$$` into `$` when substituting `UiKit.html` (which defines `UI.$$`), using a replacer function `html.replace(pattern, () => UI_KIT)`.

## [1.2.0] — 2026-10-19

### Added

- **Feature modules** in `templates/modules/` — the server side of every mockup. 37 routes in ten files, each one object `{ name, tables, routes, jobs?, triggers? }` found at call time through `kitModules_()` (Config.gs), so projects copy only what they use, in any file order:
  - `Ops.gs` — `ops.quota` (exact email quota; trigger minutes measured for the kit's own triggers; URL Fetch usage `null` because Apps Script has no API for it), `ops.jobTypes`.
  - `Payments.gs` — `payments.summary`, `payments.record` (audited `recordedBy`, no partial payments), `payments.remind` (WhatsApp only with opt-in, once per invoice per day, rolled back if no channel accepts), `payments.link` (Razorpay, customer's own invoices, link reused 25 min); job `sendOverdueReminders` (the payment tracker already called it — it did not exist); daily trigger `markOverduePayments`.
  - `People.gs` — `users.list`, `users.save` (never removes the last active admin), `permissions.matrix` (built from `SCHEMAS`), `attendance.today`, `attendance.checkIn` (server time, once a day).
  - `Settings.gs` — allowlisted settings in Script Properties, write-only secrets with timestamps, `settings.testIntegration` for WhatsApp and Razorpay (connection checks that never echo secrets).
  - `Notifications.gs` — inbox per user, preferences in a sheet (not UserProperties, which belong to the owner in "Execute as me" apps), `NotificationsModule.notify()`, links limited to `#…`/`?…`/`https://`, daily pruning.
  - `Portal.gs` — overview, sessions, payments, profile (contact details and consent only), `appointments.cancel` (24-hour rule for customers, Calendar event removed).
  - `Inventory.gs` — `inventory.adjust` (server computes stock under the lock, no negatives, append-only `StockMovements`), `inventory.movements`, low-stock notifications.
  - `Analytics.gs` — `reports.run` with a dataset allowlist and customer joins, `reports.schedule` + hourly `runScheduledReports` (runs with the owner's current role), `analytics.summary` / `analytics.drill` with the definitions written in the module header.
  - `Campaigns.gs` — audience with consent and phone checks, launch validation and daily WhatsApp limit, paced `sendCampaign` job with one row per recipient (never twice), email fallback, delivered/read only from status webhooks.
  - `Forms.gs` — validated, versioned form definitions; `FormsModule.schemaFor()` for checking submissions with `Validate.record`.
- Tables in `Schemas.gs`: `Attendance`, `StockMovements`, `Notifications`, `NotificationPrefs`, `ReportSchedules`, `Campaigns`, `CampaignSends`, `FormDefinitions`; fields `Customers.plan/source/whatsappOptIn/emailOptIn`, `Payments.recordedBy/lastRemindedAt`, `Appointments.coach`.
- `tests/modules.test.mjs` (38 tests): every module, plus checks that **every mockup action has a server route**, every table a module declares exists, route keys are unique and modules load in any order. Total: 113 tests.
- `usageAdd_`/`usageGet_`/`usagePrune_` (Utils.gs): best-effort daily counters; the kit's trigger handlers record their runtime.
- `Jobs.types()`, job `label`s, `Jobs.enqueue(…, { notBefore })` for scheduled jobs.
- [CONTINUATION.md](CONTINUATION.md) and AGENTS.md section 8: a hand-off file rewritten at every checkpoint, because a session can end without warning.

### Changed

- `getRoute_`, `Jobs.handler_` and `Triggers` also look in feature modules; `Triggers.installAll` skips specs whose handler function is not in the project (no more failing `runJobs` trigger without Jobs.gs).
- `Messaging.sendEmail` takes its default sender name and reply-to from the settings screen.
- Mockups aligned with the real contracts: control center shows "Not measured" instead of an invented URL Fetch number; portal no longer promises a 30-minute link expiry; report builder offers Payments (there is no Orders table); campaign stats show "—" until webhooks report; form builder keeps its id so saves become versions; notification preferences gain "Low stock"; implementation notes point at the module files.
- Catalog: components point at their module files; per-user preferences no longer recommend UserProperties for web apps.

### Fixed

- `runJobs` re-kicked itself about once a minute while a job only waited (retry back-off); it now kicks only when a job can start.
- Portal page: Overdue invoices were shown as "Paid undefined" instead of payable; progress bar divided by zero for new clients.
- Analytics page: KPI change showed Infinity % when the previous period was empty.
- Users page said "Never" for a last sign-in the kit does not track (now "—").

## [1.1.0] — 2026-10-17

### Added

- [PROMPT-GUIDE.md](PROMPT-GUIDE.md): the eight-part app brief, working instructions, prompts for each stage (architecture, new app, screen, feature, rebuild, bug, integration, performance, release, security review), briefs for 14 kinds of app with catalog component ids, follow-up prompts, anti-patterns, and how to use the kit from Claude Code versus other assistants.
- [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md): kit and app projects as separate folders, the project layout (`src/` as clasp `rootDir`, `tests/lib`), module choice per app type, setup steps, sample project tests, a project `CLAUDE.md` / rules-file template, sharing code across apps, rebuilding an existing project in deployable steps, the app README template, naming conventions.
- README "What it can build" section; links to both guides from README, USER-GUIDE, CONTEXT, the master skill and the scaffolding skill; both guides embedded in the standalone bundle.
- Test: the core templates work with any combination of the optional modules left out.

### Fixed

- `Jobs.gs`, `Triggers.gs`, `Webhook.gs` and `Http.gs` are now genuinely optional. Before, an app without `Jobs.gs` crashed in `setupDatabase()` (`JOBS_HEADERS is not defined`); an app without `Webhook.gs` failed on the web app health check and Meta verification; `jobs.*`/`triggers.*` routes failed with `INTERNAL` instead of a clear `CONFIG` error. Found by running the new guide's sample project test. The `files.*` routes in `AppRoutes.gs` now do the same when `DriveFiles.gs` is not in the project.

## [1.0.0] — 2026-10-17

First release: the single-file playbook became a modular, tested, visually browsable Claude Code skill kit. The original is preserved unchanged in `backup/App Script Skills.original.md` (the parent folder's copy was not modified).

### Added

- **Skills.** Master skill [SKILL.md](SKILL.md) (`google-apps-script`) with a routing table and 11 platform rules; 14 specialized skills in [skills/](skills/); `audit-checklist.md` with search commands; `feature-prompt-template.md` used by the visual browser; plugin manifest `.claude-plugin/plugin.json` (name `gas`).
- **Catalog.** 88 components, 51 UI → Apps Script mappings, 31 capabilities, 38 integrations and alternatives, 79 verified documentation links, authored in `catalog/src/*.mjs` and compiled by `tools/build-catalog.mjs` (with validation and a deterministic `--check` mode) into `catalog/*.json`, `reference/*.md` and `previews/catalog-data.js`.
- **Visual browser** [previews/index.html](previews/index.html): weighted search, filters (category, complexity, implementation, context and support level, demo only), thumbnail cards, quick look, tabs for mappings/capabilities/integrations/skills; detail page with a live demo at four widths, ten Q&A sections, project-structure and starter-code copy buttons, implementation notes export, and the "Use in my project" prompt generator; light/dark/system theme; mock-only labelling throughout.
- **Single-file bundle** `dist/gas-kit-standalone.html` built by `tools/build-standalone.mjs`: catalog, all mockups and the Markdown docs in one offline HTML file.
- **25 mockups** in [mockups/](mockups/) on a shared design system (`ui.css`, `ui.js`, `charts.js`, `mock.js`, `shell.js`) with a developer bar (latency, fail next call, empty data, theme, implementation notes).
- **Templates.** `templates/backend` (Config, Utils, Validate, Auth, Log, Db, Http, Api, Jobs, Triggers, Webhook, WebApp, appsscript.json), `templates/data` (Schemas with `setupDatabase`, AppRoutes), `templates/integrations` (WhatsApp, Razorpay, Messaging, Reports, DriveFiles, AiClient, AgentApi, `mcp-bridge/server.mjs`), `templates/frontend` (Index, App, Sidebar, generated UiKit).
- **28 recipes** in [recipes/](recipes/README.md).
- **Research** in [research/](research/sources.md): sources with status labels, compatibility, limitations and when to leave Apps Script, audit of the original, market patterns.
- **Tests.** Node test runner on in-memory Apps Script fakes (`tests/lib/gas-mocks.mjs`, `load-gs.mjs`), backend and integration suites including a file load-order test and an MCP stdio test; static checks (generated files fresh, JSON and skill structure, relative links, unsafe HTML patterns, secrets, top-level cross-file references); headless Chrome/Edge driver (`tests/lib/cdp.mjs`) and `tools/screenshot.mjs`.
- **Docs.** [README.md](README.md), [USER-GUIDE.md](USER-GUIDE.md), [CONTEXT.md](CONTEXT.md), [AGENTS.md](AGENTS.md), [MEMORY.md](MEMORY.md), this changelog, and the corrected playbook [App Script Skills.md](App%20Script%20Skills.md).

### Changed (relative to the original playbook)

- Module 1 continuation worker → durable job queue (`Jobs.gs`): `_Jobs` sheet, short claim lock plus lease, recurring worker trigger with an optional kick, checkpoints, retries with back-off, cancel, progress for the UI. Project job types go in `APP_JOB_HANDLERS`, resolved at call time.
- Module 2 SheetsDB → schema-driven `Db.gs`: validation, access rules and row-level security, writes only changed cells and preserves formulas, optimistic concurrency, soft delete, bulk operations, CSV import/export.
- Module 3 webhook gateway → inbox pattern: URL key per source, de-duplication, always buffer, timer processing with statuses, provider API re-checks for money events.
- Module 4 HTTP client → `Http.gs`: retries only retryable statuses, honours `Retry-After`, never blindly retries POSTs, pagination helper.
- Module 5 HTML Service → single `api(action, payload)` dispatcher with roles and an error envelope; `gasRun` promise wrapper; generated UI kit.
- Module 6 messaging → `Messaging.gs` + `WhatsApp.gs`: corrected phone normalization, escaped templates, MailApp with recipient-quota guard, configurable Graph API version, "accepted" vs "delivered".
- Module 7 triggers → `Triggers.gs`: declarative `TRIGGER_SPECS`, idempotent install from an owner account, interval validation.
- Module 8 logger → `Log.gs`: buffered writes, redaction of secrets, user email off by default, capped and pruned.
- Module 9 agent bridge → `AgentApi.gs` with table and job allowlists, API key, role and rate limit, plus a real stdio MCP server.
- Matrices, utilities and checklist corrected and expanded — see [research/audit-original.md](research/audit-original.md) for each item.

### Fixed (issues found in the original)

- Data loss: whole-range `setValues` overwriting formulas and concurrent edits; non-idempotent retries of POST requests; webhook events dropped when the lock was busy.
- Wrong messages: phone numbers with a trunk zero lost their country code.
- Incorrect platform statements: `Date` serialization through `google.script.run`, trigger time zone, sidebar `setWidth`, header-based webhook auth, `Logger.log` retention, 20-trigger limit wording, `fetchAll` batch size.
- Broken table-of-contents anchors.

### Security

- Removed the ability for agents to call arbitrary global functions (original Module 9).
- Webhook keys fail closed and are compared in constant time.
- Formula and CSV injection guards; HTML escaping in emails and pages; no `innerHTML` with data in kit code.
- Least-privilege scopes in `appsscript.json`; secrets only in Script Properties; log redaction.
- Upload allowlist with magic-byte checks and a size cap; uploads stay in one Drive folder.

### Later on 2026-10-17

- `Jobs.gs`: job types resolved at call time from `JOB_HANDLERS` or a project's `APP_JOB_HANDLERS`, so job declarations can live in any file; test added.
- `AppRoutes.gs`: `sheet.selection` route for the Sheets sidebar (selected row → client-safe record, respecting access); test added; fake `getActiveRange` in the test environment.
- `ui.js`: `?kit-theme=light|dark|system` (or `window.KIT_THEME` in frames without a URL) applies a theme without saving it; `UI.icon` only reads its own icon keys.
- `mock.js`: `MockServer.navigate(href)` for links between mockups (works in the standalone bundle too).
- `build-catalog.mjs`: `UiKit.html` counts as a kit file even on a clean build (fixes a non-deterministic `--check`); emits a `kitFiles` map used by the browser's project-structure view; the generated UiKit header no longer contains scriptlet syntax.
- `templates/frontend/Index.html`: header comment no longer contains scriptlet examples — HtmlService evaluates scriptlets even inside HTML comments, so the old comment would have included the UI kit twice.
- `templates/frontend` Index, App and Sidebar pages and [templates/README.md](templates/README.md).
- Visual browser and its standalone mode; `tools/build-standalone.mjs`.
- `tests/run-all.mjs` (unit, integration, static and headless-browser suites; `--external` checks the documentation URLs) and `tests/browser.test.mjs`.
- [App Script Skills.md](App%20Script%20Skills.md) v2: every JavaScript block was executed against the fakes in reverse load order.

### Known gaps

- Not verified against a live Google account: deployments, trigger execution and quotas, Drive/Calendar/Docs-to-PDF behaviour, provider webhooks and redirect handling, the external CORS pattern, camera/geolocation in HTML Service.
- Mock-only routes awaiting server implementations per project: `portal.*`, `appointments.cancel`, `payments.summary/record/remind/link`, `inventory.*`, `settings.*`, `users.save`, `permissions.matrix`, `attendance.*`, `notifications.*`, `campaigns.*`, `analytics.*`, `reports.*`, `forms.saveDefinition`, `ops.*`. *(Resolved in 1.2.0.)*
