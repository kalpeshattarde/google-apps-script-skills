# Engineering Review — AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker

**App ID:** `solar-installation-tracker`  
**Architecture:** 2-file Google Apps Script Web App (`src/Code.gs` + `src/Index.html`)  
**Design Theme:** Solar Gold / CleanTech Navy (`--primary: #f59e0b`, `--accent: #0f172a`, `--surface: #ffffff`)

---

## Technical Highlights

1. **Two-File Architecture:**
   - `src/Code.gs`: Consolidated backend with database schemas (`Projects`, `NetMetering`, `EquipmentBOM`, `AMCContracts`, `MaintenanceVisits`, `Users`), CRUD endpoints, stage gate validations, and daily digest trigger.
   - `src/Index.html`: Responsive SPA frontend using Aurora CSS variables, 7 distinct operational views, 6 interactive modals, real-time KPI aggregations, and WhatsApp notice draft builders.
2. **Robust Validation:**
   - 19 automated tests (5 standard app tests, 10 domain business logic tests, 3 localindex preview tests, and 1 headless Chrome UI navigation test).
   - Strict stage transitions preventing commissioning without net meter synchronization details.
3. **Offline Standalone Preview:**
   - Standalone `localindex.html` bundled with in-memory server fakes for instant testing and sales presentations without Google account login.
