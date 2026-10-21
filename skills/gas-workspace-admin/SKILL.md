---
name: gas-workspace-admin
description: Automate Google Workspace administration with the Admin SDK advanced services - users, groups, members, org units and aliases (Directory) and login, usage and audit reports (Reports), run from an admin account. Use for provisioning, offboarding, group management and domain-wide usage or audit reporting.
---

# Google Workspace admin automation

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. These are **advanced services** that wrap the Admin SDK REST APIs: enable them in the project first, and run as a **Google Workspace administrator** (they fail for ordinary users). Docs: `adminDirectory`, `adminReports`, `scopes`, `quotas`. For sign-in *inside* an app (not domain admin), use `gas-user-accounts`.

## 1. Two services
| Service | Symbol | For |
|---|---|---|
| Admin SDK Directory | `AdminDirectory` | Users, groups, group members, org units, aliases, devices (`adminDirectory`) |
| Admin SDK Reports | `AdminReports` | Login activity, usage reports, audit of app activities (`adminReports`) |

Both: **enable the advanced service** (Services → Admin SDK API), run from an admin account, and they add admin scopes to `appsscript.json` (`scopes`). Treat them as high-privilege — small blast radius, careful review.

## 2. Directory — common operations
```js
// List users (page through; sort/scope with parameters)
const res = AdminDirectory.Users.list({ customer: 'my_customer', maxResults: 100, orderBy: 'email', pageToken: token });
// Create a user
AdminDirectory.Users.insert({ primaryEmail: 'new@your-domain.com', name: { givenName: 'A', familyName: 'B' }, password: strongTemp_() });
// Groups and membership
AdminDirectory.Groups.list({ customer: 'my_customer' });
AdminDirectory.Members.insert({ email: 'user@your-domain.com', role: 'MEMBER' }, groupKey);
```
- `customer: 'my_customer'` means the caller's own domain. Page with `pageToken` — never assume one page holds everyone.
- **Provisioning/offboarding:** create user, add to groups, set org unit; on exit, suspend (`Users.update` with `suspended: true`) before any delete, and do it as a **checkpointed job** across many users (`gas-automation-engine`).
- Passwords you set are secrets — generate strong, never log them (`gas-auth-security`); require change on first sign-in where the flow supports it.

## 3. Reports — usage and audit
```js
AdminReports.Activities.list('all', 'login', { maxResults: 100 });        // e.g. login events
AdminReports.UserUsageReport.get('all', '2026-10-01');                      // per-user usage for a date
```
Use for last-login audits, license/usage dashboards, and security reviews. Reports data has a processing delay — don't expect same-minute events. Write results to a sheet (`gas-sheets-database`) and chart them (`gas-dashboard-builder`).

## 4. Safety
- **Least privilege:** only enable the service in admin tooling; keep it out of apps ordinary users run. A domain-wide write from a loop bug is costly — validate inputs, dry-run (log intended changes) before executing, and lock/paginate.
- Never expose Admin SDK calls through a public route or an agent allowlist. Keep them in admin-only functions behind `Auth` role `admin` if called from a UI.
- Deletions are destructive and often irreversible — suspend first, confirm, and keep an audit row (`Log.gs`).

## 5. Limits (verify live — `gas-performance-quotas`)
- Admin SDK APIs have their own per-day and per-100-seconds quotas on top of Apps Script's (`quotas`); large directory syncs must page and run as bounded jobs.
- **Unverified here (needs a real Workspace admin account):** exact Admin SDK quota numbers, required admin roles/privileges per operation, Reports processing lag, device-management surface. Confirm against the Admin SDK API docs and a test domain before a bulk run.

## 6. Checklist
- [ ] Admin SDK advanced service enabled; code runs as a Workspace admin.
- [ ] Every list pages with `pageToken`; bulk changes are checkpointed jobs.
- [ ] Destructive ops suspend-then-confirm; audit rows written; passwords never logged.
- [ ] No Admin SDK call on a public/agent route; admin role enforced for any UI entry.
- [ ] Quotas and required privileges confirmed on a test domain.
