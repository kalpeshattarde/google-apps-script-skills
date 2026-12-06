# AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker

Executive solar rooftop and ground-mount project cockpit for Solar EPC contractors, rooftop installers, and solar O&M maintenance teams.

---

## Key Features

1. **Solar Project Intake & Sizing:** Site survey parameters (shadow analysis, roof area, sanction load), plant capacity kW, and automated net customer cost calculation after government subsidies (PM Surya Ghar).
2. **DISCOM Net Metering Tracker:** Tracks application milestones, feasibility approval, joint site inspections, and bi-directional meter synchronization.
3. **Equipment Serial Traceability:** Logs PV module wattage and on-grid inverter serial barcodes for 25-year and 10-year warranty coverage.
4. **Preventive AMC Maintenance Desk:** Manages annual maintenance contracts, quarterly panel washing schedules, and earthing pit resistance tests (< 5.0 Ohms).
5. **1-Click WhatsApp Client Communications:** Pre-formatted templates for Feasibility Reports, Net Metering Updates, Plant Commissioning, and AMC Service Hand-offs.
6. **Executive Morning Briefing:** Automated 8 AM digest (`solarDailyDigest`, installed by the menu's **Install triggers**) delivering installation and AMC status updates once a day to every active editor and admin (inbox notification + e-mail).

---

## Architecture & Verification

- **Backend:** `src/Code.gs` (Apps Script V8). `tools/build-code.mjs` is **stale, do not run**: it writes `src/Code.gs` with product code from before the 2026-11-15 fixes (`'domain'` sign-in, the `SETTING_` settings prefix, the old digest); `tools/tests/kit-apps.test.mjs` fails if a regenerated file brings them back.
- **Frontend:** `src/Index.html` (Responsive SPA)
- **Offline Preview:** `localindex.html` (run `node tools/build-localindex.mjs solar-installation-tracker`)
- **Tests:** Run `node --test apps/solar-installation-tracker/tests/*.test.mjs`
