# Apps Script audit checklist

Use with `SKILL.md`. Each item: what to look for → how to find it → fix. Searches assume the project files are local (clasp). Run from the project root.

## 1. Manifest & runtime
- [ ] `runtimeVersion` is `"V8"` (Rhino stopped running after 2026-01-31) → `grep -n runtimeVersion appsscript.json`
- [ ] `timeZone` set to the business zone; spreadsheet time zone matches (File → Settings).
- [ ] `oauthScopes` explicit and narrow (`spreadsheets.currentonly`, `drive.file`, `script.send_mail` instead of `https://mail.google.com/`). Missing list = Apps Script infers broad scopes.
- [ ] Web app `executeAs`/`access` match the identity model (see auth skill); a personal @gmail.com owner does not rely on `DOMAIN`; the shared link is `/exec`, not `/dev` (`gas-web-app-access`).
- [ ] No spreadsheet ids or `/exec` URLs written in code (a copy in another account would use them): ids from `getSpreadsheet_()` / `publicAppUrl_()` (pinned Script Properties) → `grep -nE "openById\('|macros/s/" *.gs`
- [ ] Advanced services/libraries pinned to versions, still needed.

## 2. Global scope & load order
- [ ] No top-level code depending on other files: `grep -nE "^(const|let|var) [A-Z_a-z0-9]+ = [A-Z][A-Za-z0-9_]*\." *.gs`, `grep -n "extends " *.gs`
- [ ] No duplicate global names across files (later file wins silently): list `function name(` and top-level `const` names, look for duplicates.
- [ ] No heavy work at top level (runs on every execution, including every google.script.run call).

## 3. Sheets I/O & data integrity
- [ ] No `getValue(`/`setValue(` inside loops: `grep -nE "(get|set)Value\(" *.gs` then inspect loops.
- [ ] No full-range `setValues` that rewrites formulas or other people's columns (`getDataRange().setValues`, `range.setValues(data)` after editing a full read).
- [ ] Header-based column lookup (not hard-coded indexes) where sheets evolve.
- [ ] `appendRow`/`setValues` with untrusted strings → formula injection (`=`, `+`, `-`, `@`).
- [ ] IDs/phones stored as text (`setNumberFormat('@')`) to avoid scientific notation/leading-zero loss.
- [ ] `getActiveSpreadsheet()` used in standalone scripts/web apps (returns null) → `openById`.
- [ ] Row numbers cached across operations that delete/sort rows.

## 4. Concurrency
- [ ] Read-modify-write sections wrapped in `LockService` with `tryLock`/`waitLock`, `SpreadsheetApp.flush()` before `releaseLock()`, release in `finally`.
- [ ] Locks held for long work (loops, API calls, sleeps) → leases (Utils.gs `acquireLease_`).
- [ ] Nested functions both acquiring/releasing the same lock (`tryLock` no-op + early release).
- [ ] Counters/sequence numbers generated without a lock.

## 5. Client ↔ server
- [ ] Every `google.script.run` has `withFailureHandler`: `grep -n "google.script.run" *.html` and check the chain.
- [ ] Server functions returning `Date` (directly or nested) → null on the client.
- [ ] Public functions that should be private: list top-level functions without `_`; anything not meant for pages/menus/triggers → rename with `_`.
- [ ] Out-of-order responses handled for search/autocomplete (sequence guard).
- [ ] Buttons disabled while calls run (double submit).

## 6. HTML Service & XSS
- [ ] `<?!= ... ?>` printing anything but your own partials: `grep -n "<?!=" *.html`
- [ ] `innerHTML`/`insertAdjacentHTML`/`outerHTML` with data: `grep -nE "innerHTML|insertAdjacentHTML|outerHTML" *.html`
- [ ] External scripts/styles over HTTPS only; versions pinned; minimal set.
- [ ] Links with `target="_top"`/`_blank` (IFRAME sandbox); viewport via `addMetaTag` (meta tags in files are ignored).
- [ ] Loading/empty/error states exist; keyboard focus visible.

## 7. Triggers & long work
- [ ] Trigger creation without deleting existing ones → duplicates; 20 per user per script.
- [ ] `everyMinutes` values only 1, 5, 10, 15, 30.
- [ ] Triggers owned by people who left (Triggers page "Owner") → reinstall from a service account.
- [ ] Jobs that can exceed 6 minutes without checkpoints; continuation triggers that are never deleted.
- [ ] Simple triggers (`onEdit`, `onOpen`) calling MailApp/UrlFetchApp/other authorized services → must be installable triggers.
- [ ] Logic relying on `onEdit` firing after script writes (it doesn't).

## 8. Integrations & webhooks
- [ ] UrlFetch without `muteHttpExceptions` and status checks; retries on 4xx; retries of non-idempotent POSTs.
- [ ] Webhooks: secret check (URL key), de-duplication, fast acknowledgement, no event dropped when busy, money events verified via provider API (headers are unreadable).
- [ ] WhatsApp: template name + language exact; phone normalization order (strip trunk 0 BEFORE adding country code); Graph API version not expired.
- [ ] Payment amounts in subunits (paise); "paid" only after verification.
- [ ] MailApp vs GmailApp scope; quota checks; HTML escaping in email bodies.

## 9. Secrets, identity, access
- [ ] Secrets in code/HTML/logs: `grep -nEi "(api[_-]?key|token|secret|password|Bearer )\s*[:=]" *.gs *.html`
- [ ] Authorization decided from `Session` on the server, not from client-sent emails/roles.
- [ ] Identity assumptions valid for the deployment (blank emails for "Execute as me" outsiders).
- [ ] Spreadsheet sharing narrower than app access requirements.

## 10. Errors, logging, monitoring
- [ ] try/catch that swallows errors in triggers (no failure email) → log + rethrow.
- [ ] Error messages to users without internals (stack, sheet ids).
- [ ] Log sheet capped; no personal data or secrets in logs.

## 11. Deployment & maintenance
- [ ] Web app deployment updated to a new version after changes (users on old code?).
- [ ] Webhook providers pointing at the current `/exec` URL.
- [ ] Ownership/domain: scripts moved across domains stop working until redeployed.
- [ ] README/notes: Script Properties list, triggers, deployment ids, rollback steps.

## 12. Quotas (verify against current usage)
Script runtime 6 min · simple triggers/custom functions 30 s · triggers 20/user/script · trigger runtime 90 min (consumer) / 6 h (Workspace) per day · MailApp recipients 100 / 1,500 per day · UrlFetch 20k / 100k per day · Properties 9 KB/value, 500 KB/store · simultaneous executions 30/user.
