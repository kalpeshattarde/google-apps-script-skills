# AKcelerateHQ Password Locker — Continuation / Hand-off

Where AKcelerateHQ Password Locker stands and what's next. Rewrite the state and next sections at each checkpoint. Factory-level hand-off: [../../../docs/CONTINUATION.md](../../../docs/CONTINUATION.md).

## Resume prompt

```text
Continue work on AKcelerateHQ Password Locker (a generic Google Apps Script company password vault) in
apps/password-locker. You have no memory of earlier sessions. Read:
docs/CONTINUATION.md, AGENTS.md, README.md, docs/MEMORY.md, ../docs/RULES.md, ../docs/CODE.md.
Never put a company name, person, or spreadsheet/script ID in code, seeds or tests (deployment IDs
live in git-ignored deployments/*.json; only AKcelerateHQ's own live and template links are in docs).
Verify: `node --test "tests/*.test.*"` (expect 132/132; three headless-Chrome tests), both
scripts/*.ps1 checks, and `node tools/build-localindex.mjs --check`. "tests pass" = local on fakes.
Then continue from "Next step".
```

## Current state (2026-11-07)

| | |
|---|---|
| Code | v1.3.2: the v1.3.0 enterprise capabilities ported from the production password-manager deployment (Office Apps & Tools, CSV Mass Upload, 7-Day Log Clean/Archive, Reveal Justifications, Batch Passwords, Profile/Avatar, Dual-Trail Audit, Emergency Recovery Toolkit), plus the fixes and the owner's decisions listed in [CHANGES.md](CHANGES.md) (2026-11-07). |
| Local tests | **132/132**: `node --test "tests/*.test.*"`, including a live-like suite on `tests/lib/gas-fakes.js`, `tests/v13-features.test.js` for the v1.3 features, a static missing-function check, and three headless-Chrome tests (branded UI; `localindex.html` from disk; the password dialogs). |
| Static | `test_syntax.ps1` passes (15 files); `test_rpc_contracts.ps1` 53/53 actions. |
| Local preview | `localindex.html` is built and current. |
| v1.3.0 problems | **Fixed in v1.3.1 (2026-11-07), with tests:** tool sharing always failed; "Launch" handed out tool secrets without the reveal reason or an Access Trail entry; "standard passwords" were first name + `@12`; batch passwords had no minimum length; deleting a person crashed; bulk import crashed for auditors, let members add CRITICAL items and let rows mark themselves as demo data. Details in [CHANGES.md](CHANGES.md). This was a code read plus tests, **not a full security review**. |
| Owner's decisions (2026-11-07) | Done in v1.3.2: only a Super Admin changes a sign-in e-mail; CRITICAL tools follow the vault rule (Super Admins and the owning department admin only); new installs keep 30 days of audit log in the sheet. |
| Still open | (1) **Vault credentials still let their creator raise them to CRITICAL** (an older v1.2 rule in `CredentialService.updateCredential`), while tools now don't. Decide whether the vault should match. (2) The v1.3 features have not run on a real Google account. |
| Live system | Target `dev` (`owner@example.com`: a standalone script and a private database sheet, both titled "Password-locker"). Released as web-app deployment **v2**: execute as owner, anyone even anonymous (ANYONE_ANONYMOUS). The link format is in [README.md](../README.md#two-ways-to-run-it). Checked: the API lists the deployment, and an anonymous request is redirected to Google sign-in. **Waiting for the owner's one-time consent**: nothing has executed there yet. The project's code is v1.3.2 (pushed 2026-11-16, read back identical); the released web app is still v1.2.1 until `node tools/deploy.mjs dev --release`. |
| Shareable system | Target `template`: a bound sheet "AKcelerateHQ Password Locker — company password vault (template)", code pushed (v1.3.2 since 2026-11-16, read back identical), setup **not** run (no data). Shared as *anyone with the link: viewer*; the copy link is in the README. A "Start here" tab could not be added because the Sheets API is not enabled on clasp's built-in project; the README has the steps. |
| Live | **Not verified.** Nothing has executed in Google yet. |

## Next step: the owner's one-time consent, then live verification

1. **Owner (`owner@example.com`) opens the live link** in a browser and approves the permission screen (if "Google hasn't verified this app" appears: *Advanced → Go to Password-locker*). That first visit runs setup. Check:
   - the sign-in page shows "AKcelerateHQ Password Locker" with **no console errors**, which confirms HtmlService accepts the injected branding and colour scripts;
   - the sheet "Password-locker" has the 8 tables, a 📌 Launchpad tab and no "Sheet1";
   - you are in `_Users` as SUPER_ADMIN (this confirms `Session.getEffectiveUser()`);
   - reopen the sheet: the **🔒 AKcelerateHQ Password Locker** menu appears (installable open trigger, never verified live before).
2. Continue with Google → "Finish setup" banner → Company profile:
   - name, colour, support email and domain, a ~20 KB PNG logo → save → reload: logo, name and colour on the sign-in page; tab title "App · Company";
   - also try a 40 KB file and an SVG (both must be refused).
3. **Rebuild Launchpad tab** from the menu: its button must open the `/exec` link (else set Script Property `PASSLOCKER_WEB_APP_URL`).
4. Add a credential with username `000123` → check the `_Credentials` cell shows `000123` (exact text).
5. Spreadsheet menu: **Add a super admin** (a second account), **Set a person's password**, then sign in with that password.
6. Backups: one recipient → **Back up now**. Check:
   - the branded email arrives and its ZIP contains `Assets.csv`;
   - the Drive folder is named "*Company* *App* Backups";
   - the trigger is listed in the editor's Triggers page.
7. **Settings → Run self-test** (expect 9/9).
8. Template: open the copy link with a second Google account → Make a copy → 🔒 AKcelerateHQ Password Locker → Run setup → deploy as web app → sign in. This confirms the shareable path end to end.
9. `/security-review` + the [CODE.md](../../../docs/CODE.md) checklist.

## After live-tested

- An optional favicon from the uploaded logo (HtmlService `setFaviconUrl` needs a URL, not a data URI).
- One deployment per company, customer-owned; multi-company hosting is out of scope.

## Decisions waiting on the owner

- Whether to keep the template link-shared (anyone with the link can view and copy the code) or share it only with buyers.
- Product name: keep "AKcelerateHQ Password Locker" or rename to match the *Flow family (the app name is already editable per customer).
- Default time zone (`Asia/Kolkata`; the test project was `Asia/Colombo`, the same offset, and the push set it to `Asia/Kolkata`).
- Whether the work email domain should also **restrict** who can be enrolled (today it is only a hint).
