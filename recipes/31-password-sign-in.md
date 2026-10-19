# 31 · Sign-in with app accounts (login ID + password)

**Problem.** Some of the people who use the app have no Google account the app can see: customers on a portal, field staff with personal email, a shared kiosk. With "Execute as: Me", `Session.getActiveUser().getEmail()` is usually blank for them, so roles cannot work.

**Recommended solution.** Keep Google sign-in for everyone who has it (`AUTH_MODE = 'google'`, the default). When you need app accounts, add `templates/modules/Accounts.gs` and set `AUTH_MODE` to `both` (Google or app account) or `password` (only app accounts). Roles still come from `_Users`; only identity changes.

**Prerequisites.** Backend templates, `People.gs` (Users page), `AppShell.html` + generated pages, optionally `Messaging.gs` (reset emails). Mockups: `mockups/admin/sign-in.html`, `mockups/admin/user-management.html`.

## 1. Decide first

| Situation | Use |
|---|---|
| Everyone has a Google Workspace account in your domain | Google sign-in (deploy as Me, access `DOMAIN`) |
| Users have personal Google accounts | Google sign-in with "Execute as: User accessing" (they must be able to open the spreadsheet), or app accounts |
| Customers or staff without Google accounts | App accounts: `AUTH_MODE = both` or `password`, deploy as Me with access `ANYONE_ANONYMOUS` |
| Sensitive data, regulated industry, thousands of users | An identity provider and a separate backend — app accounts here have no second factor |

Manifest values (`DOC.manifestWebApp`): `access` `MYSELF` / `DOMAIN` / `ANYONE` (any logged-in user) / `ANYONE_ANONYMOUS` (any user, even if not logged in).

## 2. How it works

```
page loads ─► AppShell: boot.auth.mode ≠ 'google' and the page is not public
            ─► UI.session.ensure(): token in sessionStorage? → api('auth.me', {}, token)
            ─► no session → UI.signIn() covers the page (page calls wait)
            ─► api('auth.login', { login, password, remember }) → { token, mustChange, user, pages }
            ─► temporary password → "Choose a new password" → api('auth.changePassword')
            ─► page calls continue: gasRun(action, payload) sends api(action, payload, token)
```

- **No cookies.** HtmlService pages cannot set cookies the server reads, and `doGet` cannot see the session. So the server renders the page for anyone (the HTML holds no data). Every route checks the role from the token, and the sign-in screen sits on the page, so no top-level navigation is needed.
- **Server side.** `Auth.context(token)` → `{ email, role, via: 'password', sessionId, mustChange }`. With `AUTH_MODE = password` the Google account is ignored. Not signed in, or session ended → `UNAUTHENTICATED`; signed in but the role is too low → `FORBIDDEN`. A temporary password blocks every route except `auth.*`.
- **Client side.** `gasRun` waits for `UI.session.ensure()`, sends the token, and retries a call once after `UI.session.onExpired` (sign in again). `auth.*` calls never wait.

## 3. Storage and hashing (read before going live)

| Item | How | Note |
|---|---|---|
| Password hash | PBKDF2-HMAC-SHA256 (RFC 8018) built on `Utilities.computeHmacSha256Signature(Byte[], Byte[])`, 16-byte salt, iteration count stored per hash | Apps Script has no bcrypt, scrypt or Argon2. OWASP recommends 600,000 iterations for PBKDF2-HMAC-SHA256 (`DOC.owaspPasswords`). The kit default is 20,000 (kit convention). Run `measurePasswordHashing()` in the editor and raise `AUTH_PBKDF2_ITERATIONS` as far as sign-in time allows; old hashes upgrade at the next sign-in. |
| Pepper | Password HMAC'd with `AUTH_PEPPER` (Script Property, generated on first use) | Spreadsheet editors who are not script editors cannot crack `_Credentials` offline. Changing it invalidates every password. |
| Session token | 2 × `Utilities.getUuid()` (64 hex); only its SHA-256 is stored in `_Sessions` | The docs describe `getUuid` as `java.util.UUID.randomUUID()` and promise nothing about cryptographic strength (unverified). |
| Token in the browser | `sessionStorage` ("Keep me signed in": `localStorage`) | How HtmlService isolates storage between scripts is not documented (unverified). Sessions: 12 hours, or 14 days when remembered. |
| Password rules | ≥ 15 characters, blocklist, not containing the email name, no composition rules | NIST SP 800-63-4 §3.1.1.2 (`DOC.nistPasswords`) |
| Wrong passwords | 5 → locked 15 minutes; same answer for unknown accounts | Anyone who knows a login ID can lock that account for 15 minutes (usual trade-off) |
| Reset | 8-digit code by email, single use, 30 minutes, 5 attempts, one email per login per 2 minutes | MailApp daily quota; turn off with `AUTH_ALLOW_RESET = false` |

## 4. Turning it on safely

1. Keep `AUTH_MODE = google`. On **Users**, open your own row's menu → **Give an app password**. Note the temporary password.
2. Set `AUTH_MODE = both`, deploy a new version with access `ANYONE_ANONYMOUS`, sign in with your app account and choose your own password.
3. Only then, if you want, set `AUTH_MODE = password`. Removing the last admin's password in this mode is refused.
4. Run `measurePasswordHashing()`, set `AUTH_PBKDF2_ITERATIONS`, run `installTriggers()` (daily `pruneSessions`).

## 5. Admin actions (`accounts.*`, admin only)

| Action | What it does |
|---|---|
| `accounts.setPassword { email, password? }` | Sets a password, or generates a 16-character temporary one (shown once). Always forces a change at next sign-in and ends the user's sessions. |
| `accounts.unlock { email }` | Clears the 15-minute lock |
| `accounts.revokeSessions { email }` | Signs the person out everywhere (also happens when you set Active off) |
| `accounts.removePassword { email }` | Back to Google-only sign-in |

## 6. Checklist

- [ ] An admin can sign in with a password before `AUTH_MODE = password`.
- [ ] Web app access `ANYONE_ANONYMOUS` (people without Google accounts cannot reach other deployments).
- [ ] `AUTH_PBKDF2_ITERATIONS` measured and set; `installTriggers()` run.
- [ ] Spreadsheet shared with as few people as possible (`_Credentials`, `_Sessions` are sheets).
- [ ] Tests: `tests/accounts.test.mjs`, the password page test in `tests/pages.test.mjs`, sign-in and users mockup tests in `tests/browser.test.mjs`.
- [ ] Not verified on a real Google account (VALIDATION-REPORT.md): hashing speed, storage isolation, anonymous `google.script.run` access.
