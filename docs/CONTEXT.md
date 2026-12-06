# CONTEXT — AKcelerateHQ apps workspace

Background for anyone picking up the workspace cold. Product-level reasoning lives in each product's own `docs/CONTEXT.md` (e.g. [apps/sales-crm/docs/CONTEXT.md](../apps/sales-crm/docs/CONTEXT.md)); this is the factory level.

## What this is

AKcelerateHQ builds a portfolio of affordable, reusable Google Apps Script apps for small businesses (freelancers, coaching centres, service firms, distributors, retailers, small manufacturers). This unified repository holds both the **products** (`apps/`) and the **kit** (`skills/`, `templates/`, `tools/`) — reusable skills, blueprints, templates and the app generator. The goal is not "many apps" — it's a few **validated, profitable** products built on a repeatable process.

## The factory model

1. **Discover** — rank opportunities by problem severity, buyer reachability, willingness-to-pay.
2. **Generate** — pick the closest kit blueprint, scope it, generate a clasp-ready app into its own folder.
3. **Extend** — build only the product-specific `toBuild` layer; reuse shared capabilities.
4. **Verify** — static ▸ local ▸ browser ▸ live, never conflated.
5. **Pilot** — one real customer, measure whether the wedge changes behaviour and earns payment.
6. **Validate / productize** — package, price, repeat.

## Environment

- **Kit:** included at the repository root (`skills/`, `templates/`, `tools/create-app.mjs`) alongside `shared/kit/`.
- **Apps:** located in `apps/<app-id>/` in this repository (`kalpeshattarde/google-apps-script-skills`).
- **Node:** 24.20.0 on PATH. clasp v3 for deploy: used once for Password Locker's DEV and template (2026-10-29); not yet run for products #1–#6.

## Current state (2026-10-20)

- **AKcelerateHQ Sales CRM (#1):** MVP built from blueprint `crm` + a follow-up-reminder layer. Tests 10/10 (9 local + 1 headless-browser test of the follow-up UI). Not live-tested.
- **AKcelerateHQ Appointment Booking (#4):** MVP built from the kit booking engine + `Reminders.gs` (daily pre-appointment reminder). Tests 8/8. Not browser/live-tested. Built ahead of AKcelerateHQ Sales CRM's pilot at the owner's direction.
- **#2 AKcelerateHQ Invoice Manager:** core built incl. quotes→invoice, line items/GST tax + payment reconciliation (19/19 local; PDF live-only); **#3 AKcelerateHQ Coaching Academy Manager:** core built incl. admissions→enrol + fee-instalment plans (16/16 local); **#5 AKcelerateHQ Inventory Manager:** core built (8/8 local); **#6 AKcelerateHQ Marketing Planner:** prototype core (7/7). Built breadth-first at the owner's direction; full requirements remain in [specs/](specs/). None live-tested. Rationale/order in [PORTFOLIO.md](PORTFOLIO.md).
- Factory docs (this set) added. First commit to `main`.

## Key decisions

- **Apps are separate from the kit**, one folder per product; the kit is never edited while building a product.
- **One product to a real pilot before the next build** — specs may run ahead in parallel, builds may not.
- **Four honest verification kinds**; "tests pass" always means *local on fakes* unless stated. Nothing is live-verified yet.
- **Customer-owned deployment** by default (their Google account + spreadsheet) — trust and a clean exit for the buyer.
