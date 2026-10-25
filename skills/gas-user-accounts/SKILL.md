---
name: gas-user-accounts
description: Add people to an Apps Script app and choose how they sign in - Google accounts, or app accounts with login ID and password (salted, peppered PBKDF2, sessions, lockout, reset codes, temporary passwords), roles in _Users and the matching web app access setting. Use for user management, login and portals for people without Google accounts.
---

# People, roles and sign-in

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Auth.gs` (`context(token)`, `require`), `Api.gs` (`api(action, payload, token)`), `modules/People.gs` (users), `modules/Accounts.gs` (app accounts), `AppShell.html` (sign-in gate), `UiKit.html` (`UI.signIn`, `UI.session`, `UI.changePassword`). Mockups: `mockups/admin/user-management.html`, `mockups/admin/sign-in.html`. Recipes 24, 31. Security background: `gas-auth-security`.

## 1. Choose how people sign in
| Who uses the app | `AUTH_MODE` | Deploy (manifest `webapp`) | Notes |
|---|---|---|---|
| Staff in one Google Workspace domain | `google` (default) | executeAs `USER_DEPLOYING`, access `DOMAIN` | Identity from Google; nothing to store |
| People with personal Google accounts | `google` | `USER_ACCESSING`, `ANYONE` | Each user authorizes (people outside your domain see the unverified-app screen); they need access to the spreadsheet |
| Customers / staff without Google accounts | `both` or `password` | `USER_DEPLOYING`, `ANYONE_ANONYMOUS` | App accounts (`Accounts.gs`) |
| Many users, sensitive data, need 2FA/SSO | — | — | Use an identity provider and a separate backend; app accounts have no second factor |

Access values (documented): `MYSELF`, `DOMAIN`, `ANYONE` (any logged-in user), `ANYONE_ANONYMOUS` (even if not logged in). With "Execute as me", outside users' Google email is usually blank, so roles cannot use it.

## 2. Roles (any mode)
`_Users`: `email | role | active | name`. Roles `none < customer < viewer < editor < admin` (`APP.ROLES`); `customer` sees only rows it owns (`access.ownRows`). Users page: add a person, change the role, switch Active off (also ends their app sessions). Never accept a role or email from the client.

## 3. App accounts (`Accounts.gs`)
| Topic | Kit behaviour |
|---|---|
| Login ID | The `_Users` email, or an optional username |
| Passwords | ≥ 15 chars, blocklist, not the email name, no composition rules (NIST SP 800-63-4) |
| Hash | PBKDF2-HMAC-SHA256 on `Utilities.computeHmacSha256Signature`, per-hash salt and iteration count, pepper `AUTH_PEPPER` (Script Property, auto). Default 20,000 iterations is a kit convention, below OWASP's 600,000 — run `measurePasswordHashing()` and set `AUTH_PBKDF2_ITERATIONS` |
| Sessions | Token = 2 UUIDs; only SHA-256 stored (`_Sessions`); 12 h, 14 days with "Keep me signed in"; sessionStorage/localStorage in the page |
| Abuse | 5 wrong passwords → 15-minute lock; same reply for unknown accounts; reset 8-digit code, 30 min, 5 tries, 1 email / 2 min |
| New users | Admin → Users → Add user → "App password" → 16-char temporary password shown once → user must change it |
| Errors | `UNAUTHENTICATED` = sign in (again); `FORBIDDEN` = signed in, role too low |

Unverified (needs a real account; say so to users): hashing speed on Google's servers, whether HtmlService storage is isolated per script, cryptographic strength of `getUuid`.

## 4. Turn on app accounts (in this order)
1. Copy `modules/Accounts.gs` (and `People.gs`); `setupDatabase` adds `_Credentials`, `_Sessions`.
2. Still in `google` mode: Users → your row → **Give an app password**; keep the temporary password.
3. `AUTH_MODE = both`, deploy a new version with access `ANYONE_ANONYMOUS`; sign in with the app account; choose your password.
4. Optional: `AUTH_MODE = password` (Google identity ignored; removing the last admin password is refused).
5. `measurePasswordHashing()` → `AUTH_PBKDF2_ITERATIONS`; `installTriggers()` (daily `pruneSessions`); `AUTH_ALLOW_RESET=false` if email reset is unwanted.

## 5. Pages and calls
- Generated pages: `AppShell.html` shows the sign-in screen and holds every `gasRun` until signed in; then redraws the nav for the role; account menu has Change password / Sign out (sign out clears the page).
- Custom pages: include UiKit + AppShell, or call `UI.signIn()` yourself; always go through `gasRun` (it sends the token). Public pages (`minRole: 'none'`) never ask.
- Server routes stay unchanged: they receive `ctx` with `email`, `role`, `via`.

## 6. Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Sign-in screen loops | Deployment access not `ANYONE_ANONYMOUS`, or the user is inactive / has role `none` |
| Google's "Sorry, unable to open the file" before any sign-in screen | Google refused the visitor before the app ran: several Google accounts in the browser, a `/dev` link, or "Who has access" excludes them — `gas-web-app-access` |
| "Password sign-in is off" | `AUTH_MODE` is `google`, or `Accounts.gs` missing |
| Everyone locked out after switching to `password` | Switch the Script Property back to `both` in the editor; give an admin a password first |
| All passwords stopped working | `AUTH_PEPPER` changed or deleted — restore it, or reset everyone's password |
| Reset emails not arriving | MailApp quota (`gas-performance-quotas`), spam folder, `AUTH_ALLOW_RESET` |

## 7. Checklist
- [ ] Sign-in mode, executeAs and access match the audience (table 1).
- [ ] An admin can sign in before `password` mode; iterations measured; triggers installed.
- [ ] Spreadsheet shared minimally (`_Credentials`, `_Sessions` are sheets).
- [ ] Tests: `tests/accounts.test.mjs`; for UI changes the sign-in browser tests.
