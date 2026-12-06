# AKcelerateHQ Password Locker — Memory

Durable product facts and verification state. Factory memory: [../../../docs/MEMORY.md](../../../docs/MEMORY.md).

## Facts

- Generic, white-label company password vault, generalised 2026-10-29 from an earlier single-company build (not part of this repo). Not kit-generated: multi-file `src/` (Code.gs router + services + Index/Styles/App.html).
- Company-specific data lives only in `_Config` (company profile and branding keys) and `_Assets` (uploaded logo). `SettingsService.getBranding()` is the single source; `getPublicBranding()` is the sign-in subset printed into `Index.html` by `doGet` through `jsonForScript_`.
- Branding is validated on save (all-or-nothing) and again on read; invalid stored values fall back to defaults (`#0a6fa8`, `AKcelerateHQ Password Locker`, blank).
- Logo: PNG, JPEG or WebP, max 32 KB. Magic bytes are checked and the image is re-encoded; stored as a `data:` URI in one cell; refused as SVG. The client draws it only if it matches `SAFE_IMAGE_RE`.
- Brand colour: `applyBrandColor(hex)` (Index.html head) writes day and night accent tokens into `<style id="brand-style">`. The Company profile page previews the colour live; `go()` restores the saved colour on navigation.
- Setup (`autoSetup`) seeds 8 departments and no people across 11 normalized tables (`_Config`, `_Assets`, `_Departments`, `_Users`, `_Credentials`, `_CredentialAcl`, `_Sessions`, `_AuditLogs`, `_Roles`, `_OfficeApps`, `_OfficeAppAcl`). It enrolls the script owner (`Session.getEffectiveUser()`) as super admin only while `_Users` is empty. Sheet menu **Add a super admin** = recovery path.
- **Office Apps & Tools Hub (`OfficeAppService.gs`)**: Centralized internal tool launcher cards, category filters, standalone ACL sharing, and optional encrypted secret revelation.
- **Zero-Conflict CSV Mass Upload**: RFC 4180 parsing, live column auto-mapping, sample data previews, and generic template download.
- **Audit Log Clean & Archive**: daily (and manual) clean-up that backs everything up to Drive, then removes audit entries older than the retention setting from the sheet. New installs keep 30 days (owner's decision, 2026-11-07; was 7). Set on the backup page (1–90 days).
- **Dual-Trail Audit Log**: Split into Access Trail (secret exposures with justifications) and System Activity Trail (administrative and system events).
- **Emergency Offline Recovery Toolkit**: Air-gapped `tools/EmergencyRecoveryPanel.html` and `scripts/EmergencyBackupDecryptor.gs` for offline disaster recovery.
- Script Properties all use the `PASSLOCKER_` prefix (a test enforces it). Key-derivation labels `PASSLOCKER_AES256_ENC_KEY_V1` / `PASSLOCKER_HMAC_MAC_KEY_V1` and envelope `kv: pl-v1`.
- `Database.updateMany` batches multi-row updates (one read under the lock); `SettingsService.setValues_` uses it and skips unchanged keys.
- **Sheets coerce written strings like typed input** (`0042` → 42, `+91…` → number, `TRUE` → boolean, a leading `'` is swallowed). Since v1.1.0, `Database.toCellText_` prefixes every written value with `'` so cells hold exact text; reads stringify anyway. CSV exports keep `sanitizeCellValue_`.
- **Standalone deployments:** `src/Deployment.gs` holds `PASSLOCKER_DEPLOYMENT.SPREADSHEET_ID` (blank in the source). `tools/deploy.mjs <target>` fills it from git-ignored `deployments/<target>.json` into `.deploy/<target>/src/` and runs `clasp push --force` there. With an ID set, setup installs an installable `onOpen` trigger on that spreadsheet for the menu.
- **Live system:** target `dev` (`owner@example.com`, standalone script and private sheet both titled "Password-locker").
  - Released 2026-10-29 as web-app deployment v2 (ANYONE_ANONYMOUS, cleanAppUrl_ account index stripping, timing-safe authentication) (`webAppDeploymentId` in the target file; the URL is in the README).
  - Nothing has executed yet: the owner must open it once and approve permissions. `doGet` → `ensureSetup_` then runs `autoSetup` once (`PASSLOCKER_SETUP_AT`).
- **Shareable system:** target `template`, a bound sheet "AKcelerateHQ Password Locker — company password vault (template)" (code only, setup not run), shared *anyone with the link: viewer* through the Drive API with clasp's token.
  - Copy link in the README.
  - The Sheets API is **not** enabled on clasp's built-in OAuth project (403), so cells can't be written that way.
- clasp's template account has no access to the earlier single-company build's project.
- **Local preview:** `localindex.html` is built by `tools/build-localindex.mjs` from `src/` + `tests/lib/gas-fakes.js` + `tools/localindex/{runtime.js,panel.css}` + the root `tools/localindex/shims.js`.
  - It re-runs the whole server per call.
  - The page is in an iframe; `window.__localindex` is the test hook (`answers` and `autoConfirm` stand in for prompts).
- Tests (`node --test "tests/*.test.*"`, 2026-11-07, v1.3.2): **132/132**:
  - crypto 7, authorization 11, rpc-routes 40, branding 21;
  - database-sheet 9 and live-like 14 (both on the shared fakes);
  - deploy 5;
  - v13-features 19 (tools hub, reveal reasons, people, import, log clean-up, passwords) and undefined-calls 2 (static);
  - ui.browser 1 and localindex 3 (1 freshness check + 2 in headless Chrome).
  - Static: `test_syntax.ps1` passes (15 files), `test_rpc_contracts.ps1` 53/53 actions. That script only matches action **names**; it did not notice that `apps.share` sent its details in the wrong shape.
- **Lessons from the v1.3.0 port (2026-11-07):**
  - Code copied from another project can call helpers that only exist there. `tests/undefined-calls.test.js` checks every `foo_()` and `XService.method()` call exists.
  - Passing checks are not proof a feature works: v1.3.0 was 110/110 with no test for any new feature, and sharing never worked.
  - Only `viewSecret` / `viewAppSecret` may return a decrypted secret: they apply the reveal-reason policy and write the `CREDENTIAL_VIEW` entry that the Access Trail lists. Never return a secret from list, get or launch.
  - Owner's decisions (2026-11-07): only a Super Admin changes a sign-in e-mail (Google sign-in matches on it); CRITICAL tools only from Super Admins or the owning department admin; 30 days of audit log in the sheet.
  - The tool edit form always sends `sensitivityTier`: server checks must compare with the stored value, not just "was it sent".
  - In the Node tests, `Utilities` is undefined unless a test defines it; `OfficeAppService` needs `Utilities.getUuid` (`v13-features.test.js` adds a stand-in).
- `tests/branding.test.js` keeps the product generic: email addresses in `src/` and `tests/` must use reserved example domains, and `src/` may contain no Google file, script or deployment IDs.

## Constraints

- In `<script>` blocks there must be no `//` or `/*` inside code lines (HtmlService comment stripping); use `HTTPS_PREFIX`. JS regex literals cannot contain a raw U+2028/U+2029 (they are line terminators); use `\u2028`.
- Buttons animate `background-color` (0.15 s): browser tests must wait (`expectBg`) before reading computed colours.
- `node:test` runs test bodies after a file's top-level code; seeding that must happen "between" tests goes inside a test step.
- The repo-root `tools/build-localindex.mjs` only understands the 2-file kit layout, so AKcelerateHQ Password Locker has its own builder (left the root tool untouched: changing it would restamp every other product's preview).
- Headless tests cannot answer `window.prompt`; the preview's `__localindex.answers` / `autoConfirm` exist for that.
- Not live-tested in this generic form.
