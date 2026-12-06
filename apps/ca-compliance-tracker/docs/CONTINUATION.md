# CONTINUATION — CA Practice & Compliance Tracker

## Active State
- **Product:** AKcelerateHQ CA Practice & Compliance Tracker (`apps/ca-compliance-tracker/`).
- **Status:** v0.4.0 (2026-11-20), the pass before sale: "+ Manual Filing" works (it always failed), months stored as date cells read right, a filed return stays filed (staff can still bill its fee), fees and dates checked, WhatsApp says only what is on file, the dashboard's "Update" no longer wipes the fee, challan and notes ([CHANGES.md](CHANGES.md)). 27/27 on fakes and headless Chrome (390 px phone); not live-verified. Gumroad listing: `deployment/gumroad/listings/ca-compliance-tracker.md`.
- **Before (v0.3.0, 2026-11-15):** due dates fixed (Q4 TDS was "31 April"; QRMP clients got monthly returns), returns by each client's GST frequency, **Documents to chase** with one WhatsApp per client ([CHANGES.md](CHANGES.md)). 20/20 tests on fakes and headless Chrome; not live-verified. The published Preview template is older until the owner approves a re-push.
- **Before (v0.2.0):** Domain-specific WhatsApp workflows implemented: 1-click document checklist chase, tax challan payment alert, and ARN filing confirmation in both Statutory Due Date Radar and Filings workflow tables.
- **Tests:** 16/16 tests passing across backend logic, security roles, local preview, and headless Chrome browser integration.
- **Architecture:** Consolidated 2-file architecture (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`) with minimal OAuth scopes.
- **Local Preview:** `apps/ca-compliance-tracker/localindex.html` built and tested offline.
- **Content Pack:** 11 screenshots (desktop and mobile), 3 promotional reel scripts, social media kit, and 5-minute setup checklist in `AKcelerateHQ-Template-Apps/Apps/05 CA Practice & Compliance Tracker/`.

## What Was Done
1. Implemented `compliance.whatsapp` route in `ComplianceModule` with auto-detection and multi-mode support (`docs`, `challan`, `arn`).
2. Updated Statutory Due Date Radar with 1-click `💬 WhatsApp` button for overdue filings.
3. Upgraded modal in `Index.html` to offer multi-mode message switcher with direct `https://wa.me/...` action.
4. Added test in `tests/compliance.test.mjs` verifying docs chase, challan alerts, and ARN acknowledgement. Rebuilt `localindex.html`. All 16 tests pass.

## Next Steps
- Operator runs the real-copy checklist on a clean Google Sheet copy before promoting beyond Preview.
- Check real-copy statutory workflow, ARN recording, and daily 8 AM digest execution.
