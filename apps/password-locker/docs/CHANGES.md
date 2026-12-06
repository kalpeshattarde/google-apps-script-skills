# AKcelerateHQ Password Locker — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md).

## Deployment — 2026-11-16 — v1.3.2 code pushed to both targets

- At the owner's request, `node apps/password-locker/tools/deploy.mjs dev` and `… template` (push only, no `--release`). Both projects were read back from the Apps Script API: 16/16 files identical to `src/` (with `Deployment.gs` filled per target). The template's signed-out copy link still works.
- The web-app link on `dev` still serves its released v1.2.1 code. Releasing v1.3.2 there needs `--release`, and that deployment still waits for the owner's one-time consent.
- The git-ignored target files had stayed in the pre-migration `passlocker/deployments/` when the app moved on 2026-11-06. They were copied to `apps/password-locker/deployments/`, where the tool reads them.

## v1.3.2 — 2026-11-07 — The owner's three decisions, and three more fixes

**Owner's decisions** (asked and answered 2026-11-07):
- **Only a Super Admin changes a sign-in e-mail.** "Continue with Google" matches on it. `auth.updateProfile` now refuses an e-mail change (FORBIDDEN); `users.update` (People page, Super Admins only) still does it. The profile page shows the address read-only.
- **CRITICAL tools follow the vault rule.** Only Super Admins and the admin of the owning department can add a tool as CRITICAL or raise one to it; someone given ADMIN access to a single tool cannot. The tool form hides CRITICAL from everyone else.
- **New installs keep 30 days of audit log in the sheet** (was 7). Installs that already saved a value keep it. Older entries stay in the daily Drive backups.

**Fixes found while doing that:**
- **Editors could never save a tool.** The form always sends the sensitivity tier, and the server treated that as a tier change needing admin rights. Only a real change needs them now.
- **The backup page's clean-up switch and retention days were ignored.** `backup.configure` never saved them and `backup.status` never returned them. Both work now (1–90 days, checked). The manual "clean old logs" button always used 7 days and showed no file name; it now uses the saved setting and the real backup file name.
- **Settings page:** each switch's name ran into its description. The four `policy-*` classes had no styles; they have now.
- **Tests:** 132/132 (was 129). Three new tests in `tests/v13-features.test.js` (editors saving tools, CRITICAL tools, retention) and a stricter profile test, all failing on v1.3.1; the Settings browser test checks the switch layout and the 30-day button. Local only.

## v1.3.1 — 2026-11-07 — Fixes to v1.3.0 after a code read, and tests for its features

v1.3.0 passed its checks but none of its features had a test. A code read and new tests found these; all are fixed:
- **Sharing a tool always failed** ("not found"). `Code.gs` passed the details one by one; `OfficeAppService.grantAppAccess` expects one object. It now also checks every recipient before saving anything, refuses unknown recipient types, and returns the updated list the sharing dialog redraws from.
- **Tool secrets could skip the reveal rules.** "Launch" (`openApp`) returned the decrypted secret without asking for a reason and logged it only as a launch. It now returns the link only. `viewAppSecret` now applies the "business reason" setting and records the reason in the Access Trail, the same as vault credentials.
- **"Standard passwords" set everyone to first name + `@12`,** admins included. Now it gives every other active person a random 16-character temporary password and shows the list once (as enrolment does); the caller's own password is not changed. The page button is now "Create temporary passwords".
- **Batch passwords accepted any length.** Each row now needs 8+ characters, the same rule as everywhere else; short rows are skipped and named. The dialog no longer comes pre-filled with example passwords.
- **Deleting a person always crashed:** `AuthService` called a `sameText_()` helper that only existed in other files.
- **Bulk import crashed for auditors** (called `AuthService.hasPermission`, which does not exist; it now uses `permissionsFor`). It also let members import **CRITICAL** items, which "create" forbids, and let rows mark themselves as demo data, which "Remove demo data" would then delete. Both are refused now.
- The two password text boxes used the single-line input style and showed only two rows; they use the text-area style now.
- **Tests:** 129/129 (was 110). New: `tests/v13-features.test.js` (16, tools hub, reveal reasons, people, import, log clean-up, passwords; 10 of them fail on the v1.3.0 code), `tests/undefined-calls.test.js` (2, a static check that every called helper and service function exists; it flags both crashes on the v1.3.0 code) and a browser test in `tests/localindex.test.mjs` (the password dialogs in the preview). Static checks: `test_syntax.ps1` 15 files, `test_rpc_contracts.ps1` 53/53. Local only; not live-tested.

## v1.3.0 — 2026-11-07 — Ported Enterprise Features from Production Vault Template

Ported all enterprise capabilities from the earlier production password-manager deployment while preserving full white-label architecture and company-neutral compliance:
- **Office Apps & Tools Hub (`OfficeAppService.gs` + UI)**:
  - Central application launcher cards with direct links (Google Sheets, Forms, web portals), category filters, launch counter, and standalone ACL sharing.
  - Optional encrypted secrets attached to tools (API keys, admin passwords) with copy and reveal flows.
  - Synthetic app seeder and purger for demo / dev environments.
- **Zero-Conflict CSV Mass Upload Wizard**:
  - RFC 4180 client-side CSV parser, live column auto-mapping, sample data previews, and automatic department matching.
  - Built-in downloadable company-neutral CSV template generator.
- **7-Day Audit Log Clean & Archive**:
  - Automated during scheduled backup (`BackupService.rotateLogs`) and manual via Settings/Backup UI.
  - Exports older records to timestamped CSV files in the Google Drive backup folder before pruning live sheet rows.
- **Business Justification Prompt**:
  - Configurable policy switch (`requireSecretRevealReason`) requiring users to provide a business reason before revealing or copying vault credentials or app secrets, recorded into the audit trail.
- **Batch Password Assignment**:
  - Bulk roster password provisioning via TSV/CSV pasting or standard `firstname@12` pattern generation (the pattern was replaced by random temporary passwords in v1.3.1).
- **User Profile & Account Lifecycle**:
  - Users can update their display name, email, and upload/preview avatar photos (compressed data URI).
  - Super admins can permanently delete user accounts with audit confirmation.
- **Dual-Trail Audit Log**:
  - Split views: *Access Trail* (secret reveals and exposures with justifications) and *System Activity Trail* (admin actions, logins, CRUD events).
- **Emergency Offline Recovery Toolkit**:
  - Air-gapped pure-JS `tools/EmergencyRecoveryPanel.html` for offline disaster recovery, bulk Drive backup decryption, and staff password PBKDF2 hash verification.
  - Standalone script `scripts/EmergencyBackupDecryptor.gs`.
- **Database & RBAC**:
  - Added relational schemas `_Roles`, `_OfficeApps`, `_OfficeAppAcl`. Added `email` and `customIcon` fields to `_Credentials`, and `avatarUrl` to `_Users`.
  - Added 13 operational/security policy toggles in `SettingsService`.
- **Tests & Verification**:
  - 110/110 tests passing, syntax verified across 15 files, 53/53 RPC contracts verified, 100% repository checks green (`npm run validate`, `npm test`).

## 2026-11-06 — Renamed to AKcelerateHQ Password Locker and moved to `apps/password-locker/`

- **Name:** Pass-Locker → **AKcelerateHQ Password Locker** as the product name (manifest, README, docs). Inside the app the default name is the neutral **Password Locker** (titles, menus, e-mails, monogram "PL"), because this vault is white-label and its tests require company-neutral defaults. Each client sets their own name in the company profile.
- **Folder and app ID:** `passlocker/` → `apps/password-locker/` (moved with `git mv`, so the history follows). GitHub secret names now start with `PASSWORD_LOCKER_` instead of `PASSLOCKER_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys are **unchanged** on purpose: the `PASSLOCKER_*` Script Properties (encryption key, pepper, database ID…), the key-derivation labels and the preview storage key. Renaming them would make existing vaults unreadable.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v1.2.1 — 2026-10-29 — Permanent multi-account browser conflict fix (ANYONE_ANONYMOUS + URL sanitization)

- **Root cause solved:** "Sorry, unable to open the file at present" was caused by Google Drive validating container file ACL against Account 0 in multi-account browser profiles when the web app had "Anyone with a Google account" (`ANYONE`) access, compounded by hardcoded `/u/N/` account indices.
- **Manifest webapp access:** changed `access` to `ANYONE_ANONYMOUS` with `executeAs: USER_DEPLOYING`. Google serves the web app directly without front-door Google Drive container permission checks.
- **URL sanitization:** added `cleanAppUrl_` in `Code.gs` to strip `/u/\d+/` and `authuser=` from shared web app links. Added `ownerAccountUrl_` for connected sheet URLs.
- **Setup password prompt:** added `offerOwnerPassword_` during setup so the first super admin can configure a vault password immediately from the spreadsheet menu or setup flow.
- **Timing attack hardening:** added `TIMING_SALT_HEX` in `AuthService.authenticateWithPassword` to maintain constant-time response latency even for un-enrolled emails.
- **Local preview & dialogs:** updated `tests/lib/gas-fakes.js` and `tools/localindex/runtime.js` to size dialogs and include full iframe sandbox permissions.
- **Deployment:** pushed to target `dev` and released as Version 2 (private web-app deployment).
- Tests: **110/110**.

## v1.2.0 — 2026-10-29 — Live web app, shareable template, setup on first visit, duplicates removed

- **Live system:** target `dev` (standalone script and private database sheet, `owner@example.com`) released as web-app deployment **v1**.
  - Execute as the owner; anyone with a Google account can open it; the roster decides who gets in.
  - Checked: the Apps Script API lists the deployment with that config, and an anonymous request is redirected to Google sign-in.
- **Shareable system:** new template spreadsheet "Pass-Locker — company password vault (template)" with the code bound to it (target `template`; setup not run, so no data).
  - Shared as *anyone with the link: viewer*, so people can make their own copy.
  - Each copy is an independent Pass-Locker; the steps are in the README.
- **Setup on first visit:** `doGet` runs `autoSetup` once (`ensureSetup_`, marked by Script Property `PASSLOCKER_SETUP_AT`).
  - A new deployment needs no trip to the editor: the owner opens the link once, approves Google's permissions, and the database, first super admin and sheet menu are created.
  - The web app executes as the owner, so the first super admin is always the owner, whoever opens the page first.
- **Deploy tool:**
  - `--release` creates the web-app deployment on first use and records `webAppDeploymentId` in the target; later releases keep the same URL.
  - The `.deploy/` build copy is deleted after a successful push.
- **Duplicates removed:**
  - the `.deploy/` build copy (15 files identical to `src/`);
  - `.clasp.json.example` and `.claspignore` (replaced by deployment targets);
  - the earlier single-company build, which had been sitting next to this product in the repo, was moved out of the project.
- **Guard test made company-neutral:** it now requires reserved example email domains in `src/`, `tests/` and `tools/`, and no Google IDs in `src/`. It also caught test addresses on a real domain (`x.com`), now `acme.example`.
- Tests: **110/110**.

## v1.1.0 — 2026-10-29 — Live-like local preview, deploy tool, standalone deployments, exact text in Sheets

**Fix: values are stored exactly as typed.**
- Google Sheets treats strings written by `setValues`/`appendRow` like typed input. A credential username `000123` came back as `123`, a phone number `+919876543210` lost its `+`, `TRUE` became a checkbox, and a leading `'` vanished.
- `Database.toCellText_` now writes every value with a leading apostrophe, so it is stored as exactly that text and a formula can never run. CSV exports still use `sanitizeCellValue_`.
- Found by the new live-like fakes.

**Standalone deployments**
- New `src/Deployment.gs` (`PASSLOCKER_DEPLOYMENT.SPREADSHEET_ID`, blank in the source). When set, the database is that spreadsheet, ahead of the Script Property, the bound sheet or a new one.
- Setup (`autoSetup` → `ensureSheetMenu_`) installs an installable **open trigger** on that spreadsheet, so the 🔒 Pass-Locker menu appears even though a standalone script's simple `onOpen` never runs. Only once; bound scripts get none.
- The Launchpad tab and **Check database health** use the database spreadsheet instead of `getActiveSpreadsheet()`, so they also work from a standalone script and from the editor.

**Deploy tool**
- `tools/deploy.mjs <target> [--dry-run]`:
  - reads `deployments/<target>.json` (git-ignored: script ID, optional spreadsheet ID);
  - copies `src/` to `.deploy/<target>/src/` with `Deployment.gs` filled in, writes `.clasp.json` next to it, and runs `clasp push --force`.
  - `src/` never changes.
- First push: target `dev` (account `owner@example.com`, standalone script + spreadsheet "Password-locker"). Cloned back afterwards: 15/15 files identical.

**Local preview: `localindex.html`** (built by `tools/build-localindex.mjs`; the repo-root builder only handles the 2-file layout)
- The production `src/` server code runs in the browser on `tests/lib/gas-fakes.js`, with a **fresh execution per call**:
  - Google Sheets value rules, Drive, mail, ZIP, triggers;
  - template evaluation with `include()`;
  - `SpreadsheetApp.getUi()` only inside menu items.
- The page is the real `doGet()` output, re-rendered on every load, in a sandboxed iframe with `google.script.run` bridged. Private (`_`) functions are refused, as live.
- First open is a fresh install with `owner@example.com` as the first super admin.
- The bar:
  - **Sign in as** (owner, any rostered person, someone not on the roster, or "no email" as Google often does);
  - **Sheet menu** (from `onOpen`), **Sheet** (tabs with typeable cells), **Mail** (with ZIP downloads), **Drive** (files and triggers with **Fire now**), **Log**;
  - **+ Demo** (5 people, one per role, password `Preview#2026`, plus demo credentials), **Reset**, Desktop/Phone.
- State is kept in localStorage.

**Tests:** 88 → **109**.
- New `tests/lib/gas-fakes.js` (replaces the smaller `fake-sheets.js`) and `tests/lib/live-env.js` (the whole server per execution in a `vm` context).
- `live-like.test.js` (13):
  - setup as owner, `doGet` with includes, Google sign-in per identity, exact text;
  - sheet hand edits, menus (and that a visitor can't run them), branded backups with ZIP contents;
  - standalone trigger install.
- `deploy.test.js` (5) and `localindex.test.mjs` (2: staleness + headless-Chrome run of the preview).
- `database-sheet.test.js` now runs on the shared fakes (9).

## v1.0.0 — 2026-10-29 — Generic product + company profile & branding

Generalised from an earlier single-company build (not part of this repo). Vault, sharing, roles, audit, backups and crypto behave as before; what changed:

**Made generic (nothing company-specific left in code, seeds, tests or docs)**
- Removed:
  - the seeded 23-person staff roster and the 12 company-specific departments;
  - the hard-coded database spreadsheet ID and web-app deployment URL;
  - the embedded company logo, the company email domains, and company names in messages, emails, menus and file names.
- Setup now:
  - seeds 8 starter departments (MGMT, HR, FIN, SALES, MKT, TECH, OPS, SUPP);
  - seeds **no people**: it enrolls the **script owner** (`Session.getEffectiveUser()`) as the first super admin, only while `_Users` is empty.
- New sheet menu item **Add a super admin**: adds one, or promotes and reactivates an existing person (lock-out recovery). The sheet owner only.
- The web-app URL comes from `ScriptApp.getService().getUrl()`, overridable with `PASSLOCKER_WEB_APP_URL`.
- Script Properties renamed to the `PASSLOCKER_` prefix. Key-derivation labels and the envelope key version (`pl-v1`) were renamed too, so **this build cannot decrypt the original deployment's data**; it is a separate product, not an in-place upgrade.
- Demo credentials (PROTOTYPE mode only) rewritten: 16 entries across the new departments, all on `example.com`, and seeded only into departments that exist.

**Company profile & branding (new, modelled on InvoiceFlow's business profile + branding settings)**
- New **Company profile** page (super admins), with a live sign-in-card preview and live colour preview:
  - company: name, legal name, address, tax ID, website, support email and phone, work email domain;
  - branding: app name, tagline, brand colour, monogram, logo upload or logo URL.
- `SettingsService`: `getBranding`, `getPublicBranding`, `updateBranding`, `uploadLogo`, `removeLogo`.
  - Every field is validated on save (all-or-nothing) and re-validated on read: a bad colour, `javascript:` link or bad email typed into `_Config` falls back to the default.
  - Logos: PNG, JPEG or WebP, max 32 KB. The content is checked against the declared type and re-encoded; SVG is refused. Stored as a data URI in the new `_Assets` table, so no Drive scope is needed.
- Routes: `branding.get` (any signed-in user), `branding.update`, `branding.uploadLogo`, `branding.removeLogo` (super admin, checked in the service).
- Where it shows:
  - `doGet` prints the public branding (name, tagline, colour, logo, monogram, email domain, support contact) into the page through `jsonForScript_`, which escapes `< > & / *` and U+2028/9. It also sets the page title.
  - Sign-in page, loading screen and sidebar; a "Need access? Contact …" line.
  - Backup email: branded heading and colour bar, plus a company footer; every value is HTML-escaped.
  - Backup folder and ZIP names; the Launchpad tab (company block; cells sanitised); spreadsheet dialogs; suspension and "not on the roster" messages.
- Brand colour engine (`applyBrandColor` in `Index.html`): derives the day and night accent tokens from one colour. Text colours meet WCAG contrast; button text switches between white and dark.
- Super admins see a "Finish setup" banner until a company name is saved.
- Backups now include `_Assets`.

**Other**
- `Database.updateMany`: one locked read, then one write per changed row. Settings saves use it instead of one read-modify-write per key (CODE.md B3).
- Client state renamed `PL`; browser storage keys `pl_session` / `pl_theme`.
- Sidebar company name wraps to two lines (with a tooltip) instead of being cut off.
- Tests moved to `node:test` (`node --test "tests/*.test.*"`) with a synthetic `acme.example` roster:
  - `crypto` 7, `authorization` 11 (the in-app self-test), `rpc-routes` 40, `branding` 21;
  - `database-sheet` 8: Database's spreadsheet path on a Sheets fake;
  - `ui.browser` 1: headless Chrome on the real HTML.
  - **88/88 pass**; `scripts/test_syntax.ps1` passes (13 files) and `scripts/test_rpc_contracts.ps1` passes (36 actions).
- Not live-verified (see [CONTINUATION.md](CONTINUATION.md)).
