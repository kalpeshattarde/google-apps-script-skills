# Project Details — AKcelerateHQ Apps (technical inventory)

**For:** engineers/contributors who need the specifics. A high-level intro is in [PROJECT-OVERVIEW.md](PROJECT-OVERVIEW.md); how to deploy is [SETUP-GUIDE.md](SETUP-GUIDE.md). **Date:** 2026-10-20. Status everywhere: **local-tested only, not live.**

## Shared architecture (every app)

- **Entry:** `doGet` (WebApp.gs) serves `Page*.html`; the client calls one server function `api(action, payload[, token])` (Api.gs) against a route table. Routes come from `APP_ROUTES` (AppRoutes.gs) and each feature module's `routes`.
- **Pages:** registered in `PAGES` (WebApp.gs, app-specific) then `KIT_PAGES` (KitPages.gs, generated). Each entry: `{ file, title, section, icon, minRole }`. `minRole` only hides nav; **every route re-checks the role**.
- **Data:** `Db` (Db.gs) over Google Sheets — schema-driven CRUD, script lock + flush, UUID ids, optimistic concurrency, formula-injection-safe writes, `nextNumber_` for sequences. Tables declared in `SCHEMAS` (Schemas.gs); `internal: true` keeps a table off the generic `records.*` routes.
- **Modules:** a feature module `{ name, routes?, tables?, triggers?, jobs? }` listed in `kitModules_()` (Config.gs) is auto-wired into Api + Triggers at call time.
- **Auth/roles:** none → customer → viewer → editor → admin (Auth.gs); row-level via `access.ownRows`.
- **Automations:** `TRIGGER_SPECS` + module `triggers`, installed by `installTriggers()`; only the installing account's triggers fire.
- **Branding:** runtime (Settings → Branding), never in code.

## Verification matrix

| App | Static/Local | Browser | Live |
|---|---|---|---|
| AKcelerateHQ Sales CRM | 14 (incl. 2 browser) | follow-up UI (Pipeline + health indicators) + standalone SPA | ✗ |
| AKcelerateHQ Invoice Manager | 22 (incl. 3 browser) | Invoices page + Quotes page + standalone SPA | ✗ |
| AKcelerateHQ Coaching Academy Manager | 21 (incl. 3 browser) | Batches & attendance workspace + Admissions pipeline + standalone SPA | ✗ |
| AKcelerateHQ Appointment Booking | 19 (incl. 2 browser) | Calendar & booking + agenda rescheduling & cancellation + standalone SPA | ✗ |
| AKcelerateHQ Inventory Manager | 10 (incl. 2 browser) | Purchasing & receiving + reorder alerts + standalone SPA | ✗ |
| AKcelerateHQ Marketing Planner | 7 | Internal prototype | ✗ |

"Browser" = a headless-Chrome test via `tests/lib/cdp.mjs` that drives the real DOM against the server modules on in-memory fakes. No app has run on a real Google deployment.

---

## 1 · AKcelerateHQ Sales CRM — `apps/sales-crm/` (base: `crm`)
- **Pages:** Pipeline (home), Customers, Tasks, Notifications, Users, Settings, Logs.
- **Custom:** `Followups.gs` — route `followups.due`; trigger `leadFollowupReminders` (daily digest, idempotent via `Deals.lastReminderOn`). Schema adds `Deals.nextFollowUp`, `lostReason`, `lastReminderOn`. Pipeline UI edited (owner defaults to signed-in user; follow-up date in form + drawer).
- **Scopes:** sheets.currentonly, container.ui, scriptapp, send_mail, userinfo.email.
- **Tests:** 10/10 (incl. a browser test of the follow-up flow). **Remaining:** public lead web-form (v1.1); live.

## 2 · AKcelerateHQ Invoice Manager — `apps/invoice-manager/` (base: `starter`)
- **Pages:** Payments (home, kit), Customers, **Invoices** (`PageInvoices.html`, custom via `PAGES`), Notifications, Users, Settings, Logs.
- **Custom:** `Billing.gs` — routes `invoices.issue` (sequential `INV-######` under lock; itemised line items + GST, penny-exact), `invoices.list/markPaid/recordPayment/statement`, `quotes.create/list/setStatus/convert/statement`; trigger `invoiceOverdueReminders`. Tables (all **internal**): `Invoices`, `InvoicePayments`, `InvoiceLines`, `Quotes`, `QuoteLines`. Recorded payments are immutable history; **balance is computed**.
- **Surgical kit-file edit:** one `PAGES` entry added in WebApp.gs for the Invoices page (recorded in its CHANGES).
- **Tests:** 20/20 (19 local + 1 browser of the Invoices page). **Remaining:** branded PDF (**live-only**); live.

## 3 · AKcelerateHQ Coaching Academy Manager — `apps/coaching-academy-manager/` (base: `starter`)
- **Pages:** Customers (= students, home), Payments (= fees), Notifications, Users, Settings, Logs. *(No bespoke pages yet — admissions/batches/attendance are backend + tests only.)*
- **Custom:** `Classes.gs` (`batches.enroll`, `class.mark` upsert, `class.roster`); `Fees.gs` (`fees.generate` penny-exact instalments as kit `Payments` rows, `fees.forStudent` computed outstanding); `Admissions.gs` (`admissions.submit` **public/role-none**, `admissions.list/setStatus/admit`→enrol). Tables: `Batches`, `Enrollments`, `ClassAttendance`, `Admissions`.
- **Tests:** 16/16. **Remaining:** frontends for the above; collections/attendance dashboard; harden the public submit (captcha/rate-limit); live.

## 4 · AKcelerateHQ Appointment Booking — `apps/appointment-booking/` (base: `starter` + booking pages)
- **Pages:** Calendar (home, kit booking UI), Customers, Notifications, Users, Settings, Logs.
- **Reused:** kit booking engine (`appointments.availability/book/range` in AppRoutes; atomic booking under lock + Google Calendar invite). **Custom:** `Reminders.gs` — trigger `appointmentReminders` (daily pre-appointment email, idempotent via `Appointments.reminderSentAt`).
- **Scopes:** + `calendar`. **Tests:** 8/8. **Remaining:** customer self-book portal; live (Calendar + email).

## 5 · AKcelerateHQ Inventory Manager — `apps/inventory-manager/` (base: `inventory`)
- **Pages:** Inventory (home, kit), Search, Customers, Notifications, Users, Settings, Logs.
- **Reused:** kit `Inventory` module (`inventory.adjust` — stock under lock, no negatives, low-stock alerts). **Custom:** `Purchasing.gs` — `po.create` (sequential `PO-#####`), `po.receive` (partial/full; increments stock via `InventoryModule.adjust_`), `po.list`, `po.reorder`. Tables: `Suppliers`, `PurchaseOrders` (internal).
- **Tests:** 8/8. **Remaining:** frontends; returns, partial-receipt reversal, costing/valuation; live.

## 6 · AKcelerateHQ Marketing Planner — `apps/marketing-planner/` (base: `crm`) · **PROTOTYPE — not for sale**
- **Pages:** Tasks (home, kit kanban), Customers, Notifications, Users, Settings, Logs.
- **Custom:** `Content.gs` — `content.list`, `content.setStatus` (Idea→Published), `leads.bySource` (tally over `Customers.source`). Table: `ContentItems`.
- **Tests:** 7/7. **Remaining:** kept a prototype by design (publishing/attribution are out of honest scope).

## Running everything

```powershell
# one app
cd <app> ; node --test "tests/*.test.mjs"
# all apps
for d in sales-crm appointment-booking invoice-manager coaching-academy-manager inventory-manager marketing-planner; do (cd $d && node --test "tests/*.test.mjs"); done
```
Node 22+ (this machine: 24.20.0). Browser tests need Chrome/Edge; they **skip** (not fail) without one. Review against [CODE.md](CODE.md) before any pilot.
