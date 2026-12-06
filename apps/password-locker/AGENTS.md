# Working on AKcelerateHQ Password Locker — rules for agents and contributors

> **Starting a session?** Read [docs/CONTINUATION.md](docs/CONTINUATION.md) first, then the workspace rules: [../../AGENTS.md](../../AGENTS.md), [../../docs/RULES.md](../../docs/RULES.md), [../../docs/CODE.md](../../docs/CODE.md). Keep CONTINUATION current while you work.

AKcelerateHQ Password Locker is a **generic, white-label** company password vault (Google Apps Script + Google Sheets). It is one product that any company deploys in its own Google account.

## 1. Ground rules

1. **No company is built in.**
   - Never hard-code a company name, logo, colour, email domain, person, spreadsheet ID, script ID or deployment URL in code, seeds, tests or docs.
   - Everything company-specific comes from **Company profile** (`SettingsService.getBranding()`) at run time. Pages read `BRAND` / `PL.branding`, emails and menus call `SettingsService`.
   - Test fixtures use the reserved `acme.example` / `example.com` domains. `tests/branding.test.js` fails if a customer name, ID or URL appears anywhere in this folder.
2. **No people or passwords are seeded.** Setup enrolls the script owner (`Session.getEffectiveUser()`) as the first super admin, and only while `_Users` is empty. Demo credentials exist only in PROTOTYPE mode, carry `isSynthetic: true` and use `example.com`.
3. **Fail-closed security.**
   - Every route except sign-in verifies the session and re-checks that the account is active.
   - Permission checks live in the services (e.g. `SettingsService.updateBranding` calls `AuthService.requireRole_`), not only in the dispatcher or the UI.
   - AES-256-CBC + PKCS#7 + HMAC-SHA256 Encrypt-then-MAC; the AAD binds the credential ID.
4. **No secrets in logs or source.** Passwords, keys and tokens never reach `_AuditLogs` or the console; audit details pass through the redaction filter. Never hard-code a password, master key or "bootstrap" login; recovery is the sheet menu (**Set a person's password**, **Add a super admin**), which only the sheet owner can use.
5. **Everything shown is escaped.**
   - In `App.html` use `esc()` for interpolated values, `textContent` for brand text, and `paintMark()` for logos (checked against `SAFE_IMAGE_RE`).
   - Backup emails and spreadsheet dialogs use `escapeHtml_`.
   - Branding JSON printed into the page goes through `jsonForScript_`.
   - Sheet cells go through `Database.sanitizeCellValue_`.
6. **HtmlService rules.** Balanced `{}`, `()` and `[]` in every file. In `<script>` blocks use whole-line `//` comments only, and never put `//` or `/*` inside a code line: build URLs as `'https:' + '/' + '/'` (see `HTTPS_PREFIX`). Inside `.gs` files, never put an unescaped `}` or `{` inside a regex character class.
7. **Verification is honest.** Never report a test as passed unless you ran it. Local tests on fakes are not live verification (see [../../AGENTS.md](../../AGENTS.md)).

## 2. Essential commands

| Command | Purpose |
|---|---|
| `node --test "tests/*.test.*"` | All test suites (Node 22+). The two browser tests need Chrome or Edge and are skipped without one. |
| `node tools/build-localindex.mjs` | Rebuild `localindex.html` after any change to `src/`, `tests/lib/gas-fakes.js` or `tools/localindex/`. `--check` reports staleness; `tests/localindex.test.mjs` fails while it is stale. |
| `node tools/deploy.mjs <target> [--release \| --dry-run]` | Push to one deployment (`deployments/<target>.json`, git-ignored) with clasp; `--release` also publishes the web app on its existing deployment (same URL). Targets today: `akceleratehq-test` (live) and `template` (shareable; never release it). Never push `src/` directly. |
| `powershell -ExecutionPolicy Bypass -File scripts\test_syntax.ps1` | Delimiter balance and HtmlService comment hazards across `src/`. |
| `powershell -ExecutionPolicy Bypass -File scripts\test_rpc_contracts.ps1` | Every `api('…')` call in `src/*.html` has a handler in `src/Code.gs`. |

## 3. Architecture & sources of truth

| Component | Source | Purpose |
|---|---|---|
| Web app entry, menu, router | `src/Code.gs` | `doGet` prints the public branding into `Index.html`; sheet menu; `autoSetup`; `apiDispatch(action, payload, token)`. |
| Company profile & settings | `src/SettingsService.gs` | `_Config` key/values, branding validation (on save and on read), logo upload to `_Assets`. |
| Auth & RBAC | `src/AuthService.gs` | Roster-only sign-in (Google or password), lockout, sessions, admin hierarchy, first super admin. |
| Vault & sharing | `src/CredentialService.gs` | Encrypted CRUD, `evaluateAccess_`, department/person grants, demo data. |
| Departments | `src/DepartmentService.gs` | Starter departments and the drill-down. |
| Database | `src/Database.gs` | Sheets engine: per-request read cache, re-entrant lock, whole-row and batched (`updateMany`) writes, formula-injection shield. |
| Crypto | `src/CryptoService.gs` | AES-256-CBC, HMAC-SHA256, PBKDF2, constant-time compare, base64 helpers. |
| Backups | `src/BackupService.gs` | ZIP of CSVs to Drive + branded, escaped email; daily trigger. |
| Audit | `src/AuditService.gs` | Append-only, redacted audit log. |
| Frontend | `src/Index.html`, `src/Styles.html`, `src/App.html` | Shell + brand-colour engine, Pearl Light/Night tokens, client app. |
| Deployment settings | `src/Deployment.gs` | Blank in the source; `tools/deploy.mjs` fills in a standalone deployment's spreadsheet ID. |
| Google fakes | `tests/lib/gas-fakes.js` | Live-like fakes (Sheets value rules, Drive, mail, triggers, templates, menu-only `getUi`), shared by `tests/live-like.test.js` and `localindex.html`. |
| Sheet schema | [docs/CONNECTED_SHEETS.md](docs/CONNECTED_SHEETS.md) | 8 tables and the `_Config` keys. |

## 4. Conventions

1. **Private server functions end in `_`.** Anything without an underscore can be called by any visitor through `google.script.run`, so it must be harmless, idempotent, rate-limited, or guarded by `SpreadsheetApp.getUi()`. Menu items and triggers cannot call underscore functions.
2. **Exact text in Sheets.** Everything written to a sheet goes through `Database.toCellText_()`, which adds a leading apostrophe. Formulas never run, and Sheets never turns `0042`, `+91…` or `TRUE` into numbers or booleans. CSV exports use `sanitizeCellValue_()`.
3. **Roles.** `SUPER_ADMIN` (everything), `DEPT_ADMIN` (own department, not other admins), `DEPT_MEMBER`, `AUDITOR` (metadata and audit, never secrets), `VIEWER` (direct shares only). Access precedence: department ownership → department grant → person grant, all through `CredentialService.evaluateAccess_`.
4. **Themes.** Only Pearl Executive Light and Pearl Night exist. The brand colour recolours the accent tokens (`applyBrandColor` in `Index.html`); do not add themes.
5. **New settings** go in `DEFAULT_SETTINGS` (+ a description), are validated in the service, and are listed in `docs/CONNECTED_SHEETS.md`. New Script Properties use the `PASSLOCKER_` prefix and are listed in `README.md`.
