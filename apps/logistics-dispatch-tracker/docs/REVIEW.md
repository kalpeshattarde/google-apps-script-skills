# REVIEW — AKcelerateHQ Packers & Movers Dispatch Tracker v0.2.0

**Reviewed against:** [docs/CODE.md](../../../docs/CODE.md) (A1–A14 security, B1–B12 performance). **Date:** 2026-11-14. **Scope:** the whole product layer (`Config`, `Dispatch`, `Schemas`, `AppRoutes` sections and `Index.html`). The framework sections are `shared/kit/core/` copies and were not re-reviewed here.

**Verification kinds:** Local (server rules on in-memory fakes) and Browser (headless Chrome, the real page on the real server code on fakes). **Not Live:** nothing has run on a real Google account.

## Why v0.1 was rebuilt

A read of v0.1 (2026-11-13) found:

| Finding | Effect | v0.2 |
|---|---|---|
| No table was `internal` | an editor could rewrite LR numbers, balances, receipts and vehicle status through the generic `records.*` routes | every table internal; test checks all nine tables for admin and editor |
| `_Users` readable by viewers; `Notifications` table open, with a schema the Notifications module cannot write | any viewer could list every user and role and read everyone's notifications | the framework's standard internal tables; user list admin-only (tested) |
| The "8 AM digest" was not registered as a trigger and only wrote a log line | the advertised daily briefing never reached anyone | `dispatchDailyDigest` in `DispatchModule.triggers`, notifies editors and admins (tested) |
| Customer WhatsApp texts said "AKcelerateHQ Packers & Movers" | every copy of the template would message customers in our name | office name from Office settings, "our office" until set (tested) |
| Sample phones in real Indian mobile format (`+91 98200…`) | a WhatsApp button on sample data could open a chat with a real person | `+91 55…` (no Indian mobile starts with 5), RTO code `00`, `SAMPLE-` licences (tested) |
| Status could be set to any text; any status jump allowed; delivery without receiver | no reliable workflow or proof of delivery | transitions table, receiver required (tested) |
| Payment could exceed the balance; no double-click protection; no driver-cash tracking | wrong balances, duplicate receipts, cash leakage (the problem the PRD names) | balance cap, `requestKey`, Cash with drivers (tested) |
| `seedSampleData(ctx)` took a context argument | against the 2026-11-07 rule | no arguments (tested) |

## Part A — security

| # | Result | Evidence |
|---|---|---|
| A1 | Pass | Public functions are exactly `api`, `doGet`, `onOpen`, `showDialog`, `showSidebar`, `include`, `setupDatabase`, `seedSampleData`, `installTriggers`, `measurePasswordHashing` and the trigger handlers (`app.test.mjs` lists them). Set-up functions refuse visitors and take no arguments. |
| A2 | Pass | Every route has a role (`DispatchModule.routes`); viewer/editor/admin refusals tested per route family. |
| A3 | n/a | No per-customer rows: one office, staff only. |
| A4 | Pass | All writes through `Db` (`sanitizeCellValue_`); text columns formatted as text in `setupDatabase_`. |
| A5 | Pass | Every server value goes through `esc()`; hostile names shown as text in the browser test; the printed LR is escaped too. |
| A6 | Pass | No secrets. |
| A7 | Pass | Logs carry no phone numbers or message bodies (digest failures log the error only). |
| A8 | n/a | No webhooks. |
| A9 | n/a | Google sign-in (password mode not used). |
| A10 | Pass | Scopes unchanged: the trigger needs `script.scriptapp`, the digest e-mail `script.send_mail`. |
| A11 | Open | Same as every kit app: a Gmail-owned "execute as me" web app does not see staff e-mails (factory decision, Sales CRM review item A). Use the spreadsheet dialog or a Workspace domain. |
| A12 | Pass | No `eval`; JSON from the page is not parsed on the server. |
| A13 | Pass | Booking and receipts idempotent by `requestKey`; hand-over all-or-nothing and refused twice; LR/receipt numbers inside the lock. |
| A14 | Pass | The page sends dates as `YYYY-MM-DD` text only. |

## Part B — performance and quotas

| # | Result | Evidence |
|---|---|---|
| B1–B3 | Pass | `Db.all` memoised per table per execution; writes via `Db.create/setFields`; no per-cell loops. |
| B4 | Pass | Every write path in `Db.withLock_`. |
| B5 | Pass, capped | Board and receipts: latest 500 (`Db.query`), with a note when capped. Dashboard and insights read whole tables: fine for a few thousand consignments, revisit beyond ~10,000. |
| B7 | Partial | Fleet "trips" built with one pass over consignments; `syncFleet_` re-reads open consignments per change (small). |
| B9 | Pass | One daily trigger (plus the framework's maintenance triggers). |
| B10 | Pass | Digest through `NotificationsModule` (quota-checked `Messaging`), one notice per active editor/admin per day. |
| B12 | Watch | Sheets is fine for a small office; a large transporter needs a database. |

## Tests

`node --test "tests/*.test.mjs"`: **26/26** (2026-11-14): 7 smoke/security, 15 dispatch rules, 1 browser workflow (fleet → book → assign → load → transit → deliver with driver cash → hand over; insights, settings, escaping, dark, phone width, viewer), 3 local preview.

## Not verified

A real copy (setup, sign-in, menu), the 08:00 trigger firing, the e-mail, `window.print()` inside Apps Script's sandboxed frame, WhatsApp on a phone, concurrent dispatchers on real Sheets.
