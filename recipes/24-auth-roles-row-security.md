# 24 · Identity, roles, row-level security and secrets

**Problem.** Buttons hidden in the UI but the server still accepts the call; a public web app that runs as you exposes every public function; customers who could read other customers' invoices; API keys pasted into code.

**Recommended solution.** Decide the identity model per deployment, map email → role on the server (`Auth.gs`), enforce table and row rules in `Db` (`access` + `ownRows`), keep one public entry point (`api`), and store secrets write-only in Script Properties.

**Prerequisites.** Backend templates. `_Users` sheet (created by `setupDatabase()`; the first runner becomes admin).

## 1. Choose the identity model

| Deployment | `Session.getActiveUser().getEmail()` | Use for |
|---|---|---|
| Bound sidebar/dialog | The user | Internal tools |
| Web app, Execute as **User accessing** | The user (they authorize the app) | Portals for Google-account users |
| Web app, Execute as **Me**, same Workspace domain | The user | Internal web apps |
| Web app, Execute as **Me**, outside users / anonymous | **Blank** (usually) | Public forms, webhooks — no identity |
| Simple triggers, custom functions | Blank | — |

No Google account for your users? You need your own sign-in. A magic-link/OTP flow is possible but you own token expiry, rate limits and replay protection; an identity provider + backend is safer (see the `custom-auth-login` limitation in the catalog).

## 2. Roles — `Config.gs` + `_Users`

```javascript
ROLES: ['none', 'customer', 'viewer', 'editor', 'admin'],   // lowest → highest
```
`_Users`: `email | role | active | name …`. `Auth.context()` → `{ email, role }` (cached 5 min; `Auth.invalidate()` after changes — the Users schema does this via `afterWrite`).

```javascript
Auth.require(ctx, 'editor');               // throws FORBIDDEN
Auth.atLeast(ctx.role, 'viewer');          // boolean; unknown REQUIRED role → CONFIG error (fails closed)
```

## 3. Table and row rules — `Schemas.gs`

```javascript
Payments: {
  access: {
    read: 'viewer', write: 'editor', delete: 'admin',
    ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] }   // customers see only their rows
  },
  fields: { … customerEmail: { type: 'email' }, internalNote: { type: 'text', hidden: true } … }
}
```
Every `records.*` route passes the caller's `ctx`; `Db.access_` returns `'all'`, `'own'` or throws. `hidden` fields are never sent to the client. In own mode, creates force the owner field to the caller's email.

## 4. Attack surface
- Every top-level function without a trailing `_` can be called from any page: `google.script.run.anyFunction()`. Keep helpers `private_`; route through `api()` with explicit roles.
- Menu/trigger handlers must be public: make them harmless (idempotent, no secrets returned).
- Library functions are not exposed to the client.

## 5. Secrets
```javascript
const token = getSecret_('WABA_TOKEN');                  // throws CONFIG with a helpful message if missing
// Admin settings page: write-only route; never return values
'settings.setSecret': { role: 'admin', handler: (p) => {
  const ALLOWED = ['WABA_TOKEN', 'RAZORPAY_KEY_SECRET', 'ANTHROPIC_API_KEY'];
  if (ALLOWED.indexOf(p.name) === -1) throw new AppError('FORBIDDEN', 'Unknown secret.');
  if (typeof p.value !== 'string' || p.value.length < 8) throw new AppError('VALIDATION', 'Invalid value.');
  PropertiesService.getScriptProperties().setProperty(p.name, p.value);
  PropertiesService.getScriptProperties().setProperty(p.name + '_SET_AT', new Date().toISOString());
  return { set: true };
} },
```
Script Properties are visible to project editors — they hide secrets from app users, not from people who can edit the script.

## 6. Scopes
Declare `oauthScopes` explicitly in `appsscript.json` (narrowest: `spreadsheets.currentonly`, `drive.file`, `script.send_mail`). With granular consent users may grant only some scopes; check `ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL, [scope])` before scope-specific flows or call `ScriptApp.requireScopes(...)`.

## Example
Customer `cust1@example.com` calls `records.list` on Payments → only their rows; on Customers → `FORBIDDEN`; a blank-email visitor → `FORBIDDEN`.

## Test
`tests/backend.test.mjs` → "row-level access…", approvals (self-approval), registration (anonymous cannot read). The tests caught a real bug during development: unknown role names used to rank as `none`, silently granting row access — `Auth.atLeast` now fails closed.

## Security checklist
- [ ] Identity model chosen and documented per deployment
- [ ] Every route has a role; tables have `access` blocks
- [ ] No secrets in code or logs; write-only settings
- [ ] Spreadsheet shared narrowly (sheet editors bypass the app)
- [ ] Public endpoints: validation, throttling, honeypot

Docs: [Session](https://developers.google.com/apps-script/reference/base/session) · [Scopes & granular consent](https://developers.google.com/apps-script/concepts/scopes) · [Web apps](https://developers.google.com/apps-script/guides/web) · [Communication (private functions)](https://developers.google.com/apps-script/guides/html/communication)
