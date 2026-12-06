# AKcelerateHQ Password Locker — Context & Decisions

Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md). This is the AKcelerateHQ Password Locker-specific reasoning.

## Origin

A company password vault first built for one company. On 2026-10-29 the owner asked for a generic version: no company names, plus company profile and branding settings like AKcelerateHQ Invoice Manager's. AKcelerateHQ Password Locker is that generic product. The earlier build is not part of this repo.

It is **not** generated from the kit: it keeps the earlier build's multi-file architecture (`Code.gs` router + services + `Index/Styles/App.html`). Kit conventions that apply are followed: server-side permission checks, writes through the database layer, formula-injection safety, no secrets in code, and runtime branding.

## Key decisions (and why)

1. **A separate product.** The earlier build is in production elsewhere; generalising it in place would have changed a live deployment's code and keys.
2. **Product-neutral crypto labels and property names** (`PASSLOCKER_…`, key version `pl-v1`). Encrypted data from the earlier build's deployment cannot be read by this one; they are separate products.
3. **No seeded people; the script owner becomes the first super admin.** A generic product has no roster. `Session.getEffectiveUser()` under "Execute as me" is always the owner, never a visitor, so the public `autoSetup` cannot be used to make a visitor an admin. It only acts while `_Users` is empty. The sheet menu (**Add a super admin**) covers the case where the owner's email is unavailable, and lock-outs.
4. **Branding in `_Config`, logo in `_Assets`.** This codebase keeps settings in the sheet (not Script Properties like the kit's `Branding.gs`). The logo is limited to 32 KB so its data URI fits one cell (50,000-character limit) with no chunking and no Drive scope.
5. **Validate on save and on read.** Admins can type into `_Config` directly. Values end up in CSS, `<img src>`, `mailto:` links, emails and a sheet formula, so they are re-checked every time they are read.
6. **Public vs full branding.** The sign-in page (no session) gets only what it shows: names, colour, logo, email domain and support contact. Address, tax ID and legal name go to signed-in users and emails only.
7. **One brand colour, derived shades.** Admins pick one colour; `applyBrandColor` derives the day and night tokens and checks contrast. That keeps the two existing themes (Pearl Light and Night) intact instead of adding a theme system.
8. **Starter departments are generic and editable** (MGMT, HR, FIN, SALES, MKT, TECH, OPS, SUPP). The in-app self-test already used MGMT/FIN/SUPP/TECH, so they line up.

## Deployment note

Execute as *Me*, access *Anyone with a Google account* (`appsscript.json`). "Continue with Google" only identifies people Google shares the email for (same Workspace domain, or the owner); others sign in with a vault password set by an admin. Default to a **customer-owned** spreadsheet and script (workspace rule). Time zone is `Asia/Kolkata`; change it in `appsscript.json` for other regions.

## Environment

Node 24 on Windows; tests use `node:test`. The UI test drives a locally installed Chrome/Edge over CDP (`tests/lib/cdp.mjs`, copied from AKcelerateHQ Invoice Manager). clasp not run for this product.
