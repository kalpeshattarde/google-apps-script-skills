# AKcelerateHQ Apps — Project Overview

**For:** anyone new to this workspace (owner, collaborator, or a prospective customer's technical contact). **Date:** 2026-10-20.

AKcelerateHQ builds a small **portfolio of affordable business apps** for freelancers, coaching centres, service businesses, retailers and small manufacturers. Each app runs on **Google Apps Script** on the **customer's own Google account and spreadsheet** — so the customer owns their data, and there's little or no per-seat software cost. The apps are generated from a shared reusable kit and then extended with the logic each business needs.

## Repository structure

- **The apps (`apps/<app-id>/`)** — the 32 business applications and shared framework (`shared/`, `docs/`, `deployment/`).
- **The kit (`skills/`, `templates/`, `mockups/`, `tools/create-app.mjs`)** — the reusable skill library + app generator in the same repository.

## The products

| # | App & Full Descriptive Name | For | Business Meaning & Core Capabilities | Testing & Demo Data |
|---|---|---|---|---|
| 1 | **AKcelerateHQ Sales CRM** — Sales CRM & Pipeline Tracker | consultants, agencies, coaches, B2B sales teams | Leads, deal stages, daily follow-up reminders, win/loss cycle metrics, LTV, CSV deal export | **29/29 tests green** (2026-11-07, security-reviewed) · Demo seed (admins) |
| 2 | **AKcelerateHQ Invoice Manager** — Invoicing & Accounts Receivable | freelancers, professional services, consultancies | Itemized GST tax invoices, quote-to-invoice conversion, recurring billing, A/R aging buckets, customer statement ledger | **46/46 tests green** (2026-11-07) · Demo seed (admins) |
| 3 | **AKcelerateHQ Coaching Academy Manager** — Coaching Academy & Student Manager | coaching centres, tuition classes, sports academies | Batch rosters, admissions pipeline, student attendance tracking, fee installment plans, exam marks/grades | **29/29 tests green** (2026-11-07) · Demo seed (admins) |
| 4 | **AKcelerateHQ Appointment Booking** — Appointment Booking & Calendar Sync | salons, clinics, consulting coaches, tutors | Online booking, live slot availability, Google Calendar sync, iCal (.ics) export, automated email reminders | **29/29 tests green** (2026-11-07) · Demo seed (admins) |
| 5 | **AKcelerateHQ Inventory Manager** — Warehouse Inventory & Purchase Orders | shops, wholesalers, distributors, workshops | Stock levels, low-stock reorder alerts, supplier POs, goods receiving, physical count stocktaking, asset valuation | **19/19 tests green** (2026-11-07) · Demo seed (admins) |
| 6 | **AKcelerateHQ Marketing Planner** — Marketing Campaigns & Content Planner | agencies, creators, marketing teams | Marketing campaign ROI & budget tracking, CPL lead attribution, monthly editorial calendar, multichannel planning | **17/17 tests green** (2026-11-07) · Demo seed (admins) |

Full requirements for each are in [specs/](specs/); each app's own `docs/` (CONTINUATION/CONTEXT/CHANGES, and for some a PRD) tracks its state and what's left to perfect.

## How an app is built (architecture at a glance)

Every app is one Apps Script **web app** with the same shape (from the kit):

- **One entry point.** `doGet` serves `Page*.html`; the browser calls a single server function `api(action, payload)` against an explicit route table. One public surface = one place to secure.
- **Google Sheets as the database.** Each table is a sheet; `Db` does schema-driven CRUD with a script lock, formula-injection-safe writes, stable UUID ids, and optimistic concurrency. Business rules and permission checks are **server-side**.
- **Roles & sign-in.** Google sign-in by default; roles none → customer → viewer → editor → admin. Row-level access where data is per-customer.
- **Feature modules.** Each app's product-specific logic is a small module (e.g. `Billing.gs`, `Fees.gs`, `Followups.gs`) registered in `kitModules_()` — it adds routes, tables and scheduled jobs without touching the kit framework.
- **Branding at runtime.** App/company name, logo, colour, locale and currency are set in-app (Settings → Branding), not in code.

## Repo layout

```
google-apps-script-skills/
  README.md, AGENTS.md         repository entry points
  docs/                        shared docs (this file, PORTFOLIO, RULES, CODE, SETUP-GUIDE,
                               USER-MANUAL, PRD, CONTEXT, MEMORY, CHANGES, CONTINUATION, specs/)
  apps/                        one product each: src/ (code), tests/ (node --test), docs/, README
```

## Honest status

Everything is **tested locally** (business logic on in-memory fakes of the Google services; AKcelerateHQ Sales CRM and AKcelerateHQ Invoice Manager also have headless-browser tests). **Nothing has been deployed to a real Google account yet** — so real sign-in, triggers firing, email delivery, Google Calendar, and PDF export are **not verified**, and no product has been through a customer pilot. "Tests pass" means the logic is right under the fakes' assumptions, not that a deployment works. See [PORTFOLIO.md](PORTFOLIO.md) for commercial status and the recommended next steps.

## Where to go next

- **Deploy one:** [SETUP-GUIDE.md](SETUP-GUIDE.md).
- **Use one:** [USER-MANUAL.md](USER-MANUAL.md).
- **Build/extend:** [AGENTS.md](../AGENTS.md), [RULES.md](RULES.md), [CODE.md](CODE.md), and the product's `docs/CONTINUATION.md`.
