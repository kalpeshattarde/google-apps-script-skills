---
name: gas-auth-security
description: Secure Apps Script apps - identity per deployment type, server-side roles and row-level access, private functions, minimal OAuth scopes and granular consent, secrets in Script Properties, XSS/formula/CSV injection, webhook keys, log hygiene and a security review checklist. Use for auth, permissions, secrets or security reviews.
---

# Identity, permissions, secrets, injection

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Auth.gs`, `Api.gs`, `Db.gs` (`access_`), `Config.gs` (`getSecret_`), `Utils.gs` (`escapeHtml_`, `sanitizeCellValue_`, `safeEqual_`), `Log.gs` (redaction). Recipes 07, 24. Mockups: `mockups/admin/user-management.html`.

## 1. Identity: know what `Session` gives you
| Context | `Session.getActiveUser().getEmail()` |
|---|---|
| Web app, Execute as **user accessing** | Reliable (user signed in and authorized) |
| Web app, Execute as **me**, users in the same Workspace domain | Usually available |
| Execute as me, consumer accounts / other domains / anonymous | Often **blank** — don't build per-user access on it |
| Simple triggers (`onOpen`, `onEdit`), custom functions | Often blank |
| Installable triggers | The trigger creator's context |

`Session.getEffectiveUser()` = whose authority the script runs with (the owner for "execute as me"). Never accept an email/role from the client payload. No usable identity → use a different model (Google sign-in via user-accessing deployment, magic-link tokens you issue, or an external auth provider).

## 2. Authorization on the server
- One entry point `api(action, payload)`; every route declares `role`; `Auth.require(ctx, role)` runs before the handler. Roles in `APP.ROLES` order (`none < customer < viewer < editor < admin`); `Auth.atLeast` fails closed for unknown roles.
- Table rules in `SCHEMAS[*].access` and row rules in `access.ownRows` — enforced in `Db`, so every query path inherits them.
- Every top-level function without `_` is callable from any HTML page via `google.script.run` (and appears in the editor's Run menu) — private helpers must end with `_`. Trigger handlers and `doGet/doPost` are public by necessity: make them harmless to call.
- Business rules on the server too: no self-approval, state transitions checked, optimistic concurrency (`expectedUpdatedAt`).

## 3. Scopes and consent
- Declare `oauthScopes` explicitly in `appsscript.json`; prefer narrow scopes (`spreadsheets.currentonly`, `drive.file`, `script.send_mail`, `script.external_request`) over `drive`/`mail.google.com`.
- Granular consent: users may grant only some scopes. Check with `ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL, scopes)` or require them with `ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, scopes)` / `requireAllScopes` before a feature that needs them.
- Broad or sensitive scopes trigger "unverified app" warnings and Google verification for public add-ons and web apps. Apps used only inside your Workspace domain are exempt, while unverified external apps are capped at 100 users. Restricted scopes also need an annual security assessment. Steps: `skills/gas-workspace-addons/publishing.md`.

## 4. Secrets
Script Properties (Project Settings → Script properties) read via `getSecret_('NAME')` (throws CONFIG if missing). Never in code, HTML, client payloads, Sheets cells or logs. A settings UI may **write** secrets (admin only) but must never read them back — show "set ✓ / not set". Rotate on staff changes. User Properties for per-user tokens.

## 5. Injection
| Risk | Rule |
|---|---|
| XSS in HTML Service | `textContent`/`UI.h()`; no `innerHTML` with data; `<?= ?>` not `<?!= ?>` for values; escape email HTML (`Messaging.render` `{{x}}`) |
| Formula injection in Sheets | Strings starting `= + - @` (and tab/CR) stored as text with a leading apostrophe (`sanitizeCellValue_`) |
| CSV injection on export | Prefix risky strings (`toCsv_`) |
| Query/URL injection | `encodeURIComponent` for params; allowlist table/field names (`requireTableName_`) |
| Open redirects | Only allowlisted pages in `doGet` (`PAGES`) |
| Clickjacking | Keep `XFrameOptionsMode.DEFAULT` unless embedding is required |

## 6. Public endpoints
`doPost`/`doGet` with Access "Anyone": URL key per source (`WEBHOOK_KEY_*`, constant-time `safeEqual_`), payload size and schema checks, throttle (CacheService counters), honeypot for forms, never echo internals. Remember URLs with keys can leak via logs/referrers — rotate keys.

## 7. Data protection
Minimize personal data; share the spreadsheet only with people who need raw access (the app's "Execute as me" doesn't require sharing); log events, not payloads (`Log` redacts token/secret/password/authorization/api key/signature/cookie); `APP.LOG_USER_EMAIL` off by default; retention via `dailyMaintenance` pruning.

## Security review checklist
A full review (OWASP Top 10:2025 category by category, findings with attack path, fix and test): `gas-security-review`. The short list:
- [ ] No secrets in code/HTML/logs (`grep -nEi "(api[_-]?key|token|secret|password|Bearer )\s*[:=]"`)
- [ ] Every route has a role; row rules in schemas; nothing trusts client identity
- [ ] Only intended functions public (no `_` missing)
- [ ] No `innerHTML`/`<?!=` with data; formula/CSV injection guarded
- [ ] Scopes minimal; consent checks for optional features
- [ ] Public endpoints keyed, validated, throttled
- [ ] Sheet sharing least-privilege; logs redacted and capped
