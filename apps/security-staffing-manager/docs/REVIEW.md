# Engineering Review — AKcelerateHQ Security Guard & Facility Staffing Manager

**App ID:** `security-staffing-manager`  
**Architecture:** 2-file Google Apps Script Web App (`src/Code.gs` + `src/Index.html`)  
**Design Theme:** Midnight Navy & Tactical Gold (`--primary: #1e3a8a`, `--primary-hover: #172554`, `--accent: #0f172a`, `--warning: #eab308`)

---

## Technical Highlights

1. **Two-File Architecture:**
   - `src/Code.gs`: Consolidated backend with database schemas (`GuardProfiles`, `ClientSites`, `DutyDeployments`, `IncidentReports`, `MonthlyInvoices`, `Users`), CRUD endpoints, deployment muster logic, and daily digest trigger.
   - `src/Index.html`: Responsive SPA frontend using Aurora CSS variables, 7 distinct operational views, 6 interactive modals, real-time KPI aggregations, and WhatsApp notice draft builders.
2. **Robust Validation:**
   - 19 automated tests (5 standard app tests, 10 domain business logic tests, 3 localindex preview tests, and 1 headless Chrome UI navigation test).
   - Strict attendance tracking, reliever replacements for absenteeism, and statutory 18% GST staffing invoicing.
3. **Offline Standalone Preview:**
   - Standalone `localindex.html` bundled with in-memory server fakes for instant testing and sales presentations without Google account login.
