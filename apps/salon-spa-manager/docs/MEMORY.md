# MEMORY — AKcelerateHQ Salon & Spa Appointment Manager

## Durable Engineering Lessons

1. **`SCHEMAS.access` Definition and Viewer Table Reads**:
   - `shared/kit/core/Db.gs` enforces permissions per table: `Db.access_(t, op, ctx)` reads `t.schema.access[op] || 'admin'`.
   - If an entity table schema does not declare `access`, `access.read` defaults to `'admin'`.
   - Consequently, when `records.list` or `Db.all` is called by a user with role `'viewer'` (or during local preview role switching), `Db.access_` throws `FORBIDDEN`.
   - **Rule**: Every entity schema (`Clients`, `Stylists`, `Services`, `Appointments`, `Packages`, `Bills`) must declare explicit access permissions:
     ```javascript
     access: { read: 'viewer', write: 'editor', delete: 'admin' }
     ```

2. **`APP.BOOTSTRAP_ADMINS` Array Requirement**:
   - `shared/kit/core/Auth.gs` calls `(APP.BOOTSTRAP_ADMINS || []).map(...)` in `Auth.roleFor()`. If `BOOTSTRAP_ADMINS` is omitted in `Config.gs`'s `APP` object, `Auth.roleFor` crashes with `TypeError: Cannot read properties of undefined (reading 'map')`.
   - **Rule**: Always include `BOOTSTRAP_ADMINS: []` in `APP`.

3. **`PAGES` Format in Single-File Web Apps**:
   - `shared/kit/core/WebApp.gs` expects `PAGES` to be an object keyed by page template filename, e.g. `{ Index: { title: '', minRole: 'none' } }`.
   - If `PAGES` is defined as an array of page objects, `WebApp.doGet` crashes on `PAGES[page].minRole` with `TypeError: Cannot read properties of undefined (reading 'minRole')`.
   - **Rule**: Always declare `const PAGES = { Index: { title: '', minRole: 'none' } };` for consolidated 2-file SPAs.

4. **HTML Body Tag Attributes in GAS Template Injection**:
   - In `src/Index.html`, when injecting the boot payload `<body data-boot="<?= bootJson ?>">`, ensure the tag is properly closed with `">`.
   - Missing the closing quotes/bracket causes the browser parser to treat subsequent `<script>` elements as tag attributes, silently dropping `<script id="localindex-config">` and causing local preview hydration timeouts.

5. **Localindex `callApi` Bridge Execution**:
   - In `src/Index.html`, when executing in either Google Apps Script or `localindex.html` (which shims `window.google.script.run`), `callApi` should execute `window.google.script.run.withSuccessHandler(...).withFailureHandler(...).api(endpoint, params)`.
   - This ensures simulated network latency, error handling, and stats tracking operate identically in both environments.

6. **Stylist & Appointment State Synchronization**:
   - Moving an appointment to `In Service` must atomically update the assigned stylist's floor status to `In Service`.
   - Completing or cancelling an appointment must free the stylist back to `Available`, preventing ghost floor locks.

7. **Atomic Package Redemption**:
   - Package session redemption must decrement `sessionsRemaining`, increment `sessionsUsed`, decrement the client's `packageBalance`, and transition status to `Exhausted` if `sessionsRemaining === 0`.
