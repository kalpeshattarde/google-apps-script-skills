# AKcelerateHQ Order Manager — continuation / hand-off

**Status (2026-11-15):** Domain elevate complete with interactive multi-mode WhatsApp customer communications (confirm, tracking dispatch, delivered & review, delay alert) and 1-click order row action buttons. 20/20 tests passing (local on fakes + headless Chrome). Synced `shared/kit/core/WebApp.gs` dialog fix (passes full boot context: user, role, timeZone, baseUrl). Published as a **Preview** template on the template account. **Not live-verified:** no copy has been set up by a real Google account yet. Requirements: [PRD.md](PRD.md). Rules: [../AGENTS.md](../AGENTS.md).

## Resume prompt

```text
Continue AKcelerateHQ Order Manager in apps/order-manager. Read ../../AGENTS.md, AGENTS.md,
docs/PRD.md and this file. Kit read-only; framework sections of src/Code.gs come from ../../shared/kit/ (never edit them here).
Verify: node --test "tests/*.test.mjs" (expect 20/20). After changing src/: node tools/build-localindex.mjs order-manager
(repo root), tests, then publish with node deployment/scripts/publish-template.mjs push order-manager --preview.
```

## Current state

| | |
|---|---|
| Built | `Orders.gs` (create, confirm COD, advance, mark paid, remit COD, COD pending, dashboard, stock, WhatsApp link, daily digest) + Index.html SPA |
| Reused | kit Inventory (audited stock), Customers, Notifications + Messaging (digest), Settings (store name), Auth/roles, Db locks |
| Local tests | 20/20 (2026-11-12) |
| Browser | headless-Chrome walk-through of one COD order end to end + every view + escaping; 16 screenshots from localindex.html (desktop + mobile) in `../AKcelerateHQ-Template-Apps/Apps/01 Order Manager/screenshots/` |
| Template | Preview, pushed + shared 2026-11-12 (registry: `deployment/templates/deployments/registry.json`) |
| Live | **not run** |

## Live checklist (the owner, about 10 minutes)

1. Second Google account (or the store's): copy link → Make a copy → reload → menu **AKcelerateHQ Order Manager — Orders** appears.
2. **Set up database sheets** → consent screen → the sheets are created and you are admin in `_Users`.
3. **Open app in dialog** → Store settings → store name → Load sample data → the Orders screen fills.
4. Click a COD order → Confirm COD → the WhatsApp button opens WhatsApp with the message (do **not** send it: sample phones are not real).
5. Pack → Ship (Delhivery, any AWB) → Delivered → COD remittance → mark remitted.
6. **Install triggers** → the next morning at about 09:00 the digest e-mail arrives (only if something needs action).
7. If all of that works: remove the app's blocker in `deployment/manifests/apps.json`, set `environments.template.status` to `verified`, and push without `--preview` (docs/templates/README.md).

## Next (v0.2 and later)

1. **CSV import of orders** (Shopify/WooCommerce/marketplace exports), mapping columns to orders. It is the most-asked-for gap for stores already on a platform.
2. Packing slip / shipping label print (DocEngine from Invoice Manager or kit Reports).
3. Customer history: orders per customer, repeat-buyer flag, lifetime value.
4. "Delete sample data" in Store settings (now: delete rows in the sheet tabs by hand).
5. Invoice link (Invoice Manager) and GST on items.
6. Paid setups: Shopify adapter (kit), courier API, WhatsApp API (Meta templates).

## Known limits

- **Fixed the same day:** `tests/lib/cdp.mjs` in every app now lets Chrome choose a free port (`--remote-debugging-port=0` + `DevToolsActivePort`), and the full app suite passes 426/426. Original note: **one intermittent test failure (2026-11-12):** one full `npm test` run reported 19/20 for this app. Five later runs (four isolated, one full) passed 20/20, and the failing test's name was not kept.
  - Likely cause: `tests/lib/cdp.mjs` starts Chrome on a random port (9300 + 0–499), and this app's two browser test files run in parallel, so they can rarely pick the same port.
  - The same helper is copied into every kit app. A fix (a port that is checked free, or the browser tests in one file) belongs to all of them at once.
- WhatsApp is click-to-chat only, so nothing is sent automatically.
- Courier AWB and tracking links are typed in by hand.
- One currency.
- Lock-serialised writes are fine for a small team; for hundreds of orders a minute, use a database.
- **Teams on plain Gmail are untested.** One owner using the Sheet dialog is the expected case. For a team, "Execute as me" web apps hide visitors' e-mails outside Workspace, and Google may also withhold a Sheet editor's e-mail from a script they don't own. Options: Workspace, or password sign-in (`AUTH_MODE`, untested live). It's the same open decision as Sales CRM's SECURITY-REVIEW item A; test it during the first team pilot.
