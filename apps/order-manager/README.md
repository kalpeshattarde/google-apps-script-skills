# AKcelerateHQ Order Manager

Orders for online stores (D2C), in the store's own Google Sheet: every channel's orders in one list, COD confirmation before packing, courier and tracking number, RTO and returns that put stock back, COD remittance from couriers, and a daily e-mail of what needs action.

Built for the biggest group in our leads (5,545 of the 6,348 in the cold-email list are online stores; see the lead counts in `../AKcelerateHQ-Template-Apps/00 Niche Research/LEAD-NICHES.md`, outside this repository). Product requirements: [docs/PRD.md](docs/PRD.md). State and next steps: [docs/CONTINUATION.md](docs/CONTINUATION.md).

## Get your own copy

This app is published as a free template on the TEMPLATE account (category *01 Online Stores & D2C Brands*). The copy link is in `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md`, not here: this repository is public, and IDs stay out of it.

1. Open the copy link while signed in to the Google account that should own the app → **Make a copy**.
2. Reload the copy. Menu **AKcelerateHQ Order Manager — Orders → ⚡ Set up the app** → allow access (*Advanced → Go to … (unsafe)*: normal for your own copy). It sets up the sheets, makes you the first admin, schedules the daily e-mail and opens the app.
3. Menu → **Open app in dialog**. In **Store settings**, enter your store name (WhatsApp messages say "our store" until you do). To try it first, choose **Load sample data** (6 products, 10 orders).
4. The daily 09:00 "orders needing action" e-mail is scheduled by step 2 (menu → **Install triggers** does it again on its own).

To use it from a browser tab or a phone instead of the Sheet dialog: **Extensions → Apps Script → Deploy → New deployment → Web app**. Execute as *Me*; who has access: *Only myself*, or *Anyone with a Google account* for a team. Then add the team in the `_Users` sheet: `email | role (viewer/editor/admin) | active`. Team sign-in on plain Gmail accounts has not been tested yet (see Known limits in [docs/CONTINUATION.md](docs/CONTINUATION.md)).

## What it does

| Screen | What you do there |
|---|---|
| Orders | Every order, with the one next step: Confirm COD → Pack → Ship → Delivered. Tabs: needs action, COD to confirm, to pack, to ship, in transit, delivered, RTO & returns, cancelled. Search by name, phone, order number, AWB or PIN code. |
| Order detail | Items and totals, address, payment, shipment, status history (who/when), WhatsApp button, cancel / RTO / return. |
| COD remittance | Delivered COD the courier still owes, by courier; tick the orders a remittance covers and add the UTR. |
| Insights | Orders, delivered and revenue this month, RTO rate, RTO and returns by channel, PIN codes with the most RTO. |
| Products & stock | Stock, committed (in orders not packed yet), available; add products; adjust stock with a reason. |
| Customers | Saved automatically from orders (matched by phone, then e-mail). |
| Store settings | Store name, support e-mail, sample data (admins). |

Rules the server enforces:
- COD orders cannot be packed before the customer confirms.
- Packing checks every item's stock first, then takes it, and every change is a logged movement.
- Shipping needs the courier and the AWB.
- Cancel-after-packing, RTO and returns put the stock back (untick for damaged goods).
- COD remittance is all-or-nothing and cannot be counted twice.
- Orders and their history can only change through these steps (internal tables).

**WhatsApp** is click-to-chat: the button opens WhatsApp on your phone or computer with the message written; you press send. No WhatsApp API account or Meta template is needed, and the app sends nothing by itself.

## Permissions (scopes)

From `src/appsscript.json`:
- `spreadsheets.currentonly` (only this Sheet);
- `script.container.ui` (menu and dialog);
- `script.scriptapp` (the daily trigger);
- `script.send_mail` (the digest e-mail, to the store's own team only);
- `userinfo.email` (who is signed in).

## Script Properties

All optional; names only:
- `SETTING_BUSINESS_NAME`, `SETTING_SUPPORT_EMAIL` and the other `SETTING_*` keys: Store settings writes them;
- `SEQ_ORD`: the order number counter;
- `ORDERS_DIGEST_ON`: the last digest day;
- `AUTH_MODE` (password sign-in, see the kit).

Full list in `config/defaults.json`.

## Local preview (localindex.html)

Double-click [localindex.html](localindex.html): the production `src/Code.gs` and `src/Index.html` run in your browser on in-memory Google fakes, with the sample store, signed in as admin (switch to editor/viewer in the panel). Nothing is sent anywhere. Rebuild after changing `src/`: `node tools/build-localindex.mjs order-manager` from the repository root. It's generated, so never edit it by hand.

## Tests

`node --test "tests/*.test.mjs"` (in this folder) runs 20 tests:
- kit smoke and security tests;
- 11 order-workflow tests on in-memory fakes;
- a headless-Chrome walk-through of the real page;
- local-preview checks.

What they cover: local and browser behaviour on fakes. Not covered live: a real copy, real e-mail, real WhatsApp. See [docs/CONTINUATION.md](docs/CONTINUATION.md).
