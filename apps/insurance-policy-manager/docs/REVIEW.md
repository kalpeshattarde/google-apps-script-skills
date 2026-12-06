# CODE.md Review — AKcelerateHQ Insurance Policy & Renewal Manager

Targeted review against the repository standard (`docs/CODE.md`) for Product #28.

## Structural Rules
- [x] **2-file layout:** `src/Code.gs` and `src/Index.html` (multi-file during development compiled via `tools/build-code.mjs`).
- [x] **Zero external build tools for runtime:** Pure vanilla Apps Script V8, no npm/webpack runtime dependencies, plain ESM tests.
- [x] **Kolkata timezone & minimal scopes:** Asia/Kolkata timezone in `appsscript.json`, minimal scopes (`spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`).
- [x] **Aurora design system:** Adheres to `--primary: #1d4ed8` (Trust Navy), layered cards, 6 color-coded KPI accent cards, responsive sidebar, modal backdrop dialogs, and dark/light mode toggle.
- [x] **Security & Roles:** Role-based access control (`none`, `viewer`, `editor`, `admin`) enforced on all API actions. Public visitors without access get no data.
- [x] **WhatsApp Drafts:** Pre-formatted URL generators using standard `https://api.whatsapp.com/send?phone=...&text=...` with URL-encoded parameters.
- [x] **Daily Briefing Digest:** Autonomous scheduled job (`insuranceDailyDigest_`) protected by Script Lock with timeout.
