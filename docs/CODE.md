# CODE.md — Google Apps Script review: security & time complexity

A practical checklist for reviewing any product in this workspace **before a pilot**. It's organised as: how to run the automated checks, a **security** checklist, a **time-complexity / quota** checklist, and a per-product pass/fail sheet. Each item names the kit mechanism that satisfies it, so review = "confirm this is still true", not "invent a rule".

Run this alongside the Claude Code skills `/security-review` and `/code-review` — this file is the GAS-specific lens they don't encode.

## Run the automated checks first

```powershell
# Per product (local logic on in-memory Google fakes):
cd <product> ; node --test "tests/*.test.mjs"

# In the kit (static + full battery) — never edit the kit, just run it:
cd ..\google-apps-script-skills
node tests/run-all.mjs            # static, backend, modules, accounts, pages, edge cases
node tools/sandbox.mjs run-suite  # production edge-case battery (locks, cut-offs, replays, injection)
```

A green local run proves **logic**, not deployment. Browser and live behaviour are separate (see [AGENTS.md](../AGENTS.md)).

> **Test tip:** values returned from `run(api(...))` are created in the test VM realm, so `assert.deepStrictEqual` on an array from there fails on prototype even when the contents match. Compare a scalar, a joined string (`arr.join(',')`), or money as integer cents instead.

---

## Part A — Security checklist

| # | Check | Kit mechanism / what to confirm |
|---|---|---|
| A1 | **One public entry point.** Only `api()` (and `doGet`/`doPost`) are callable from the client. | Every other top-level fn ends with `_` (private). New callable fns must be a route in a table, not a bare global. **Editor/menu functions are globals too** (`setupDatabase`, `seedSampleData`, `installTriggers`): any page visitor can call them with `google.script.run`, as the owner in an "execute as me" web app. Guard them (owner or admin, see Sales CRM `requireOwnerOrAdmin_`) and never let them take a `ctx` argument. |
| A2 | **Every protected action checks permission server-side.** | `Auth.require(ctx, route.role)` in Api.gs + each schema's `access` block in Db. The UI never decides access. No route should do its own ad-hoc check and skip `Auth`. |
| A3 | **Row-level access where data is per-owner/customer.** | `access.ownRows` in the schema; enforced in `Db.visible_`, not the UI. |
| A4 | **No formula/CSV injection.** | Strings stored via `sanitizeCellValue_` (leading `= + - @` neutralised); CSV export prefixes risky cells. Confirm no raw `setValue(userString)` bypassing Db. |
| A5 | **No HTML/JS injection (XSS).** | No `innerHTML`/`insertAdjacentHTML`/`document.write` with data; use the `h()` builder / `escapeHtml_`. Email templates use `Messaging.render` (escapes `{{x}}`; `{{{raw}}}` only for self-generated HTML). A value inside an inline handler (`onclick="f(…)"`) needs JS escaping, not HTML escaping: pass it as `jsArg_(x)` (HTML-escaping is undone by the browser before the handler runs). Checked for every kit app by `tools/tests/injection.browser.test.mjs` (2026-11-15: 16 of 30 pages failed it before the fix). |
| A6 | **Secrets in Script Properties, never in code.** | `getSecret_`/`getSetting_`. Grep the diff for keys/tokens. Settings routes are **write-only** for secrets (never returned or logged). |
| A7 | **Logs don't leak secrets or PII.** | `Log` redaction; `APP.LOG_USER_EMAIL` defaults off. Confirm new logs don't dump payloads/tokens. |
| A8 | **Webhooks are verified or re-fetched.** | Don't trust a webhook body for money/state. Razorpay signature check; re-fetch from the provider for high-impact events (recipe 13/14). Note: Apps Script **can't verify arbitrary signed headers** reliably — documented limit. |
| A9 | **Passwords (if app-accounts on).** | PBKDF2-HMAC-SHA256 + per-hash salt + iterations + pepper (Script Property); lockout; reset-code expiry. Never store/return the raw token (only its SHA-256). |
| A10 | **Least privilege scopes.** | `appsscript.json` lists only scopes the pages need (generator derives them). No Calendar/Drive/URL-Fetch unless a feature uses it. Adding a scope → justify + list in the product README. |
| A11 | **Execute-as & access model reviewed.** | "Execute as me" means routes run with the owner's permissions — so A2/A3 must hold. Web-app access (DOMAIN vs Anyone-with-Google) matches the buyer (Gmail owners have no domain). |
| A12 | **No `eval`, no dynamic Function, no untrusted `JSON.parse` that can throw the request.** | Kit uses `safeJsonParse_(…, fallback)` for cache/stored values. Confirm new parses of stored/cache data are guarded. |
| A13 | **Idempotency on money/state events.** | Dedup by event id (recipe 14) so a replayed webhook or double-submit can't double-charge/double-write. |
| A14 | **Page → server arguments are plain data.** | `google.script.run` fails the whole call if any argument holds a Date, function or DOM node, even nested (official docs). Send dates as `YYYY-MM-DD` text; the server parses them in the business zone. The local preview refuses such calls too, but only on paths a test or a person actually exercises. |
| A15 | **Copy buttons never claim a copy that did not happen.** | Say "copied" only in `navigator.clipboard.writeText(…).then(…)`. When the browser refuses (it can inside Google's app frame), try `document.execCommand('copy')` on the selected text; if that fails too, leave the text selected and say "press Ctrl+C" (Password Locker's `copyText`). A false "copied" leaves the previous clipboard, perhaps another client's message, to be pasted into a client's chat. Checked by `tools/tests/clipboard.test.mjs`. |

| A16 | **The generic `records.*` routes serve only what the page needs.** | `records.create/update/delete/import` write any table that is not `internal`, to anyone its `access` allows, past every rule of the app's own routes (2026-11-19: any editor could mark rent paid, change a policy's commission or an RA bill in 18 of 30 kit apps). A table the page does not write through `records.*` is `internal`; one it only reads through `records.list` has `write: 'admin'` (the app's routes write it without a caller). Checked by `tools/tests/kit-apps.test.mjs` (the older CRUD apps are a known list that only shrinks). |

**Security red lines (block a pilot):** unauthorised data access, data loss or leakage across customers/users, money movement on an unverified event, or duplicate financial operations.

---

## Part B — Time complexity, performance & quotas

Apps Script has hard limits: **6-minute** execution (simple triggers), **~90 min/day** trigger runtime (consumer) / 6 h (Workspace), **20 triggers** per user per script, **100/1,500 emails/day**. Sheets reads/writes are the usual bottleneck.

| # | Check | What good looks like (kit mechanism) |
|---|---|---|
| B1 | **One read per table per execution.** | `Db.rows_` memoises `getValues()` until a write. No re-reading the same sheet in a loop. |
| B2 | **No `getValue()`/`getRange()` inside a loop.** | Read once into an array, work in memory, write once. O(rows) not O(rows × calls). |
| B3 | **Batched writes.** | `Db.createMany`/`updateWhere`/`bulkUpdate` write contiguous column runs with one `setValues`. Avoid per-row `setValue`. |
| B4 | **Lock + flush around read-modify-write.** | `Db.withLock_` (re-entrant) + `SpreadsheetApp.flush()` before release. Never call `LockService` directly inside `withLock_`. |
| B5 | **Pagination, not full dumps, to the client.** | `Db.query` caps `pageSize` at 500. A view that could exceed that must paginate or filter (e.g. `followups.due`). |
| B6 | **Filter/sort server-side with operators, not client scans.** | `Db.query` filters support `eq/ne/gt/gte/lt/lte/contains` + arrays, with date normalisation. Use them instead of pulling all rows. |
| B7 | **Joins via `indexBy`, not nested scans.** | `Db.indexBy(table, field)` → O(n) map; avoid O(n×m) lookups across tables. |
| B8 | **Long/bulk work is checkpointed.** | Jobs with a time budget that pause/resume (recipe 10) so nothing hits the 6-minute wall. Reminder/campaign sends are paced. |
| B9 | **Trigger budget respected.** | ≤20 triggers; `everyMinutes` ∈ {1,5,10,15,30}; daily digests over per-row triggers. Count `usageAdd_('TRIGGER_MS', …)`. **Scheduled work is an automation, not a trigger** (2026-11-19): a kit app's daily, weekly or monthly job goes in its `APP_AUTOMATIONS` and runs inside the one hourly `runAutomations` (time budget, daily allowance, retries, admin on/off in ⚡). A new `ScriptApp.newTrigger` in product code needs a reason. Checked by `tools/tests/automations.test.mjs`. |
| B10 | **Email/WhatsApp within quota.** | `Messaging.sendEmail` checks `getRemainingDailyQuota` and reserves a buffer; batch recipients (≤50/msg); fail with `RATE_LIMIT`, don't silently drop. |
| B11 | **Caching for hot, rarely-changing reads.** | `CacheService` where appropriate (branding, KPI rollups), with a self-healing parse (A12). |
| B12 | **Right datastore.** | Sheets only while size/concurrency/relational needs are modest. Very large/busy/relational → BigQuery/Cloud SQL (skill `gas-data-scale`). Flag any table expected to grow past tens of thousands of busy rows. |

**Performance red flags:** a loop of `getValue`/`setValue`; an unbounded `Db.all` feeding the client on a table that grows; a per-record trigger; a job with no time budget; an email loop with no quota check.

---

## Part C — Per-product sign-off (fill before a pilot)

| Area | Result | Evidence / notes |
|---|---|---|
| Local tests green | ☐ | `node --test` output, count |
| Security A1–A13 | ☐ | exceptions + why |
| Performance B1–B12 | ☐ | exceptions + why |
| `/security-review` run | ☐ | findings + resolution |
| Live verification done | ☐ | link to product CONTINUATION.md checklist |
| No open red lines | ☐ | — |

Reviewed by: __________  Date: __________  Product/commit: __________

---

## Status for this workspace (2026-10-20)

- **AKcelerateHQ Sales CRM (#1), full review 2026-11-07:** [apps/sales-crm/docs/SECURITY-REVIEW.md](../apps/sales-crm/docs/SECURITY-REVIEW.md). Tests **29/29** (Local + Browser; not Live).
  - **Correction:** the 2026-10-20 entry here said A1–A13 PASS, but it covered only the follow-up engine. The full review found:
    - A1 failing: set-up functions callable from the page;
    - A4 failing: the page's own CSV export;
    - two bugs that would have broken the app live.
    10 fixes are in.
  - **Open:** A11 (sign-in for Gmail-owned deployments: an owner decision), trigger handlers still callable from the page (limited effect), the 500-deal page limit (B5).
  - **Pilot gate:** no open red line in the code. The sign-in decision and live verification are still required.

- **Note on #2–#6 (2026-11-07):**
  - The entries below are from 2026-10-20/21 and reviewed only the feature code built then.
  - Their "A1 PASS" was wrong: `setupDatabase`, `seedSampleData` and `installTriggers` could be run from the page by any visitor, making them the first admin on a fresh install. Fixed in all six kit apps on 2026-11-07.
  - None of #2–#6 has had a full review like Sales CRM's yet; do one before it pilots.
  - Test counts as of 2026-11-07: Invoice Manager 46, Coaching Academy Manager 29, Appointment Booking 29, Inventory Manager 19, Marketing Planner 17.

- **AKcelerateHQ Invoice Manager (#2):** tests **45/45** (local + headless-browser: Index SPA, builder + layout designer, localindex preview). v0.8.0 invoice builder reviewed 2026-10-21 against A1/A2/A5/A12/A13 and B1/B5. New routes are role-checked; rendered documents are fully escaped and previewed in a script-less sandboxed iframe; layout configs are whitelisted server-side; emails have a double-send guard. Exception noted: the builder customer picker loads the first 500 customers (B5).
  - **Security (A1–A13):** PASS. Single entry point (`api`), sequential `INV-######` and `QUO-######` numbering inside `Db.withLock_`, internal table protections on `Invoices`, `Quotes`, `InvoiceLines`, `QuoteLines`, `InvoicePayments` (cannot forge numbers via generic `records.*`), line items priced to the penny with GST tax, immutable payment history with computed balance, idempotent daily overdue nag via `reminderSentOn`, and conversion guards preventing duplicate/declined conversions.
  - **Performance & Quotas (B1–B12):** PASS. Pagination capped at 500, lines indexed by foreign key, no spreadsheet calls in loops, daily trigger with quota checks.
  - **UI / Browser:** Issue itemised invoice → statement → payment recorded verified in `invoices.browser.test.mjs`; proposal quote creation → slide drawer → accept → convert to invoice verified in `quotes.browser.test.mjs`.
  - **Pilot Gate:** No open red lines. Branded PDF export is live-only.

- **AKcelerateHQ Coaching Academy Manager (#3):** tests **20/20** (18 local + 2 headless-browser tests for Batches and Admissions).
  - **Security (A1–A13):** PASS. Single entry point (`api`), public enquiry submission (`admissions.submit`) strictly validated (minimal return receipt), role guards on admission/enrollment/marking, duplicate active enrollment prevented, double admission prevented, class attendance marking is an idempotent upsert per student+batch+date, fee instalments penny-exact on `Payments` table with double-generation guards.
  - **Performance & Quotas (B1–B12):** PASS. 500-item pagination caps, attendance upserts under lock, memoized roster lookups, no sheet calls in loops.
  - **UI / Browser:** Batches workspace (batch selection, roster, student enrollment, fee plan generation, attendance marking, KPI strip) verified in `batches.browser.test.mjs`; Admissions enquiry pipeline verified in `admissions.browser.test.mjs`.
  - **Pilot Gate:** No open red lines. Public enquiry form requires captcha/rate-limiting if exposed to open internet.

- **AKcelerateHQ Appointment Booking (#4):** tests **18/18** (17 local + 1 headless-browser test for Calendar).
  - **Security (A1–A13):** PASS. Single entry point (`api`), `appointments.availability` and `appointments.book` atomic under lock, double-booking prevented (`CONFLICT`), Google Calendar event creation, shifting, and deletion synced, appointment cancellation (`appointments.cancel`) releases busy blocks, rescheduling (`appointments.reschedule`) enforces atomic clash checking, resets `reminderSentAt` and resyncs calendar event, dynamic service/duration overrides via `appointments.services` (`BOOKING_SERVICES`), row-level access enforced via `ownRows` on `Appointments` (`NOT_FOUND` on cross-customer access), reminders idempotent via `reminderSentAt`.
  - **Performance & Quotas (B1–B12):** PASS. Range queries capped at 62 days, busy intervals memoized and filtered in memory, single daily reminder trigger with quota reservation.
  - **UI / Browser:** Day selection, slot availability loading, customer booking form, agenda render, interactive appointment rescheduling, and interactive appointment cancellation verified in `calendar.browser.test.mjs`.
  - **Pilot Gate:** No open red lines.

- **AKcelerateHQ Inventory Manager (#5):** tests **9/9** (8 local + 1 headless-browser test for Purchasing).
  - **Security (A1–A13):** PASS. Single entry point (`api`), sequential `PO-#####` numbers under lock, `PurchaseOrders` internal table protection, goods receiving (`po.receive`) enforces positive quantities and ordered caps, all stock adjustments delegated to kit `InventoryModule.adjust_` under lock with `StockMovements` audit rows.
  - **Performance & Quotas (B1–B12):** PASS. Reorder calculations performed in memory from memoized products, no sheet operations in loops.
  - **UI / Browser:** Supplier creation modal, PO raising, goods receipt under inventory lock, and reorder alert strip verified in `purchasing.browser.test.mjs`.
  - **Pilot Gate:** No open red lines.

- **AKcelerateHQ Marketing Planner (#6):** tests **7/7** local. Prototype marketing content pipeline and attribution tally. Internal tool only; not for sale.

- **AKcelerateHQ Password Locker (#7, 2026-10-29):** tests **109/109** local, including:
  - a live-like suite on fakes that apply Google Sheets' value rules;
  - 2 headless-Chrome flows.
  - v1.1.0 fixed a data-integrity issue (Sheets coercing written text) by writing every value with a leading apostrophe. Not kit-generated, so the kit mechanisms named above map to its own equivalents (`apiDispatch` router, `AuthService.requireRole_`, `Database.sanitizeCellValue_`). Self-review covered **only the new company profile & branding code**:
  - A2: writes are checked in `SettingsService`; tested for dept admin, member, auditor and no session.
  - A4: `_Config`, `_Assets` and Launchpad cells are sanitised; the HYPERLINK formula doubles quotes.
  - A5: brand text uses `textContent`; form values use `esc()`; logos must pass `SAFE_IMAGE_RE`; email and dialog values are escaped; page JSON goes through `jsonForScript_`.
  - A6: no secrets. A10: no new scopes.
  - B1/B3: one `_Config` read; batched `updateMany`.
  - Logo uploads are size-capped on the server before decoding.
  - **Not done:** the full A1–A13 / B1–B12 pass over the whole product, `/security-review`, and live verification.
