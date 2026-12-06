# PRD — the AKcelerateHQ Product Factory

This is the PRD for the **factory itself** (the repeatable engine), not for any single app. Each product has its own PRD (e.g. [apps/sales-crm/docs/PRD.md](../apps/sales-crm/docs/PRD.md)); the portfolio of products is in [PORTFOLIO.md](PORTFOLIO.md).

**Owner:** AKcelerateHQ · **Status:** operating — all six products have a built, locally-tested core (AKcelerateHQ Sales CRM, AKcelerateHQ Appointment Booking at MVP; AKcelerateHQ Invoice Manager, AKcelerateHQ Coaching Academy Manager, AKcelerateHQ Inventory Manager core-built; AKcelerateHQ Marketing Planner prototype); none live-tested/validated · **Date:** 2026-10-20

## Problem the factory solves

A solo operator (full-time job alongside) wants to sell software to small businesses but can't hand-build and support bespoke apps one by one. One-off builds don't scale; generic SaaS is overpriced/underfit for the buyer. The factory must turn **reusable capabilities** into **validated, supportable products** with minimal per-product effort.

## Primary outcome

A short pipeline that reliably takes an idea to a **pilot-ready** app: generate → extend → verify → pilot, reusing shared capabilities so each new product is mostly one or two new entities, not a rebuild.

## Requirements

- **R1 — Generate fast.** A scoped, clasp-ready app from a blueprint in minutes (`create-app.mjs`, `--dry-run`, `--pages`), with only the modules/tables/scopes its pages need.
- **R2 — Extend minimally.** Product-specific logic as a feature module + schema + routes; the kit framework untouched (see [RULES.md](RULES.md)).
- **R3 — Verify honestly.** Static ▸ local ▸ browser ▸ live, reported separately; a security + time-complexity pass ([CODE.md](CODE.md)) before pilot.
- **R4 — Reuse.** Shared capabilities (branding, auth, Db, payments, reminders, PDF, forms, messaging) used across products, not duplicated.
- **R5 — Customer-owned & isolated.** Each deployment on the customer's own Google account/spreadsheet; explicit ownership, export and handover.
- **R6 — Commercial gate.** A product advances only on evidence (the 8-stage ladder), with release-blockers (unauthorised access, data loss/leak, money errors) stopping a pilot.
- **R7 — Supportable.** Standard onboarding/config; no unlimited-support commitments for a one-time fee.

## Success metrics

- Time-to-MVP per product (target: days, not weeks).
- Reuse ratio (product-specific LOC ÷ total) — lower is better.
- Products at each ladder stage; **pilot conversion** (specced → piloted → paid).
- Support hours per customer after onboarding.

## Non-goals

- Maximising the number of apps in GitHub.
- Features without an identified buyer.
- Building anything the platform can't do honestly (real-time push, offline, ad attribution, signed-header webhook verification, very large/busy sheets).

## Current status vs requirements

R1 ✅ (generator proven). R2 ✅ (AKcelerateHQ Sales CRM's `Followups.gs` pattern). R3 ⚠️ local only so far; browser/live pending. R4 ✅ (shared-capabilities map in PORTFOLIO). R5 ⛔ not yet exercised live. R6/R7 ⛔ no pilot yet.
