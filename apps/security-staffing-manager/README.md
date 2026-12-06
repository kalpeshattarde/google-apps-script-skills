# AKcelerateHQ Security Guard & Facility Staffing Manager

Executive guard operations and facility security staffing cockpit for private security agencies, event bouncer teams, corporate facility security directors, and gated residential communities.

---

## Key Features

1. **Guard Registry & Compliance:** Guard profiles with PSARA license verification, Aadhaar records, uniform issuance status, and ex-serviceman status.
2. **Client Sites & Post Deployments:** Master site registry tracking required day/night shift posts, 8h/12h shift schedules, and monthly retainer billing rates.
3. **Daily Shift Muster & Reliever Allocation:** Real-time post attendance (Present, Late, Absent / No-Show, Reliever Deployed) with supervisor check-in logs.
4. **Security & Incident Desk:** Detailed incident reports categorized by severity (Low to Critical Emergency) with instant client notifications.
5. **Monthly Staffing Invoicing:** Automated calculation of shift counts, overtime, and statutory 18% GST with invoice status tracking.
6. **1-Click WhatsApp Communications:** Instant muster roll summaries, critical incident alerts, and guard shift dispatch notices.
7. **Executive Morning Briefing:** Automated 8 AM digest (`guardDailyDigest`, installed by the menu's **Install triggers**) delivering today's deployment headcount and open incidents once a day to every active editor and admin (inbox notification + e-mail).

---

## Architecture & Verification

- **Backend:** `src/Code.gs` (Apps Script V8). `tools/build-code.mjs` is **stale, do not run**: it writes `src/Code.gs` with product code from before the 2026-11-15 fixes (`'domain'` sign-in, the `SETTING_` settings prefix, the old digest); `tools/tests/kit-apps.test.mjs` fails if a regenerated file brings them back.
- **Frontend:** `src/Index.html` (Responsive SPA)
- **Offline Preview:** `localindex.html` (run `node tools/build-localindex.mjs security-staffing-manager`)
- **Tests:** Run `node --test apps/security-staffing-manager/tests/*.test.mjs`
