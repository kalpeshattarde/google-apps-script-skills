# Agent: app-pass

**Job:** the pass every app gets before it is sold. Check that it follows the rule its trade lives by, that its money records are right, and that every word it sends a customer is true. Fix what is wrong, with tests. One app per session.

**Use it when:** an app is next in the Gumroad queue (docs/CONTINUATION.md, "The 30 products for sale"), or the owner asks to "fix", "check" or "harden" one app.

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md).

## Read first

- The app's `docs/CONTINUATION.md` (its "Known issues"), `docs/CHANGES.md` (latest entries), `README.md`, `app.config.json`.
- Its code: `src/Code.gs` (sections `Config.gs` with `APP` and `kitModules_()`, `Schemas.gs`, `AppRoutes.gs`, `AppAutomations.gs`, its own modules) and `src/Index.html`.
- [docs/CODE.md](../CODE.md) (the review checklist) and the "Lessons" in [docs/MEMORY.md](../MEMORY.md): each lesson is a fault already found in another app.

## Steps

1. **Run the app's tests first** (`cd apps/<id>` then `node --test "tests/*.test.mjs"`) and write the result in WORKING-NOW.md.
2. **The core rule, with a real day's sequence.** Find the rule the trade lives by (a free slot, a valid pass, a token number, a due date, a gold rate, a balance) and walk it through a real day on the fakes: book, cancel, book again; pay part, pay the rest, pay twice; expire, renew. Write each fault as a failing test on a fixed clock **before** fixing it, and confirm it fails on the old code.
3. **Money.** Amounts are worked out on the server, never taken from the page. Blank, negative or future amounts are refused, never defaulted. Each payment is recorded once (idempotent). Receipt and record numbers never repeat, even after a removal or after sample data (number above every id on file). A receipt is not a "tax invoice" unless the app works out GST.
4. **Every word sent to a customer** (WhatsApp texts, e-mails, receipts, reminders):
   - no made-up UPI IDs, bank accounts, addresses, phone numbers, offers or discounts (fixed in Gym, Travel, Interior, Salon on 2026-11-19);
   - the business's own name from `businessName_()`, never "AKcelerateHQ";
   - payment details only from the owner's Script Properties (`UPI_PAYMENT_VPA`, `BANK_PAYMENT_DETAILS`), listed in the app's README; without them the message leaves the detail out.
5. **Dates.** A date read from the sheet can be a Date cell: read it through one function that returns the business's day (`Utilities.formatDate(d, tz_(), 'yyyy-MM-dd')`), never `toISOString().slice(0, 10)` or `String(x.date).slice(0, 10)`. Test with Date cells in the fake sheet. A month written as "2026-09" into a `string` column is a date cell too (CA v0.4.0: its Filings page, filtered by month, was empty live). Still open from the fleet scan: `String(x.date).slice(0, 10)` in car-service, marketing-planner, recruitment (7 uses), security-staffing; prefilled form values that may save nothing in equipment-rental and photo-studio.
6. **Access.** Every protected route checks the role on the server. Product tables stay closed to the generic `records.*` routes (`internal`, or `write: 'admin'` when the page only reads them); `tools/tests/kit-apps.test.mjs` guards it.
7. **The page.** Every button reaches a route (`tools/tests/page-wiring.test.mjs`); typed text is escaped (`escHtml_`, `jsArg_` in handlers); it fits a 390 px phone with no sideways scroll (screenshot it).
8. **Version.** Bump it in `apps/<id>/app.config.json`, [deployment/manifests/apps.json](../../deployment/manifests/apps.json) and, if the app is for sale, [deployment/gumroad/products.json](../../deployment/gumroad/products.json) (validate checks they match). Note why at the change in `Code.gs` if it helps the next reader.
9. **Rebuild the preview:** `node tools/build-localindex.mjs <id>` (the app's `tests/localindex.test.mjs` fails while it is stale).
10. **Checks:** the app's tests, then `npm run validate` and `npm test`.

## Never

- Edit an app's copy of a framework section (Db, Api, Auth, WebApp, Triggers and the rest): that is [shared-framework.md](shared-framework.md).
- Modify kit templates without following the unified kit workflow (for app-wide framework fixes, edit `shared/`, then run `npm run shared:sync`).
- Rename stored keys (Script Property names, sheet columns in use), or remove a column an existing copy has.
- Send a real message, push to Google, or commit.

## Done means

- Each fault found has a test that fails on the old code and passes now.
- App tests, `npm run validate` and `npm test` green; counts written down.
- The app's `docs/CHANGES.md` (new version: what was wrong, in plain words, and what changed), its `docs/CONTINUATION.md`; factory CHANGES and the checkpoint.
- WORKING-NOW.md: next step is that app's listing ([listing-writer.md](listing-writer.md)).
