# Spec — Marketing & Campaign Tracker (#6)

**Status:** Idea/Spec — **deprioritised: prototype only, do not commit to selling yet.** · **Closest blueprint:** `services` (Campaigns + Analytics). · **Build-order:** last. · **Date:** 2026-10-20

## Why this is deprioritised (read first)

The commercially valuable parts of a "marketing tracker" — **cross-platform publishing** and **ad attribution** — are exactly what Apps Script + Sheets **cannot do honestly** (no reliable ad-platform APIs here, no real attribution). What's left (a content calendar + approvals + a lead-source tally) is a thin wedge against a crowded free/cheap tool space (Notion, Trello, Buffer, native ad dashboards), with a fuzzy buyer. The factory rule: **don't promise what the platform can't deliver.** Keep this as an internal prototype for comparison, not a supported product, until a sharper wedge is found.

## If built anyway — honest scope

**Buyer:** a small agency/creator/D2C owner who wants one place to plan content and see which channel brings leads.

**Primary outcome:** a shared content calendar with an approval step, plus a lead-source tally that ties new leads back to a channel — *tracking*, not publishing or attribution.

## Core workflow (smallest complete)

Plan a content item (channel, date, owner) → route it for approval → mark published (manually) → tag incoming leads with their source → see a simple leads-by-source + content-status dashboard.

## Blueprint mapping

Start from `services` or `approvals`; pages `Campaigns, Analytics, Approvals, Customers` + admin. Realistically this is **Approvals (content) + Analytics (source tally) + a calendar view**, not the messaging-blast `Campaigns` module.

## Reuse from the kit

- **Campaigns** module (`campaigns.*`) — but note it's for **consent-based email/WhatsApp blasts with pacing**, not social publishing; only reuse if the product includes outbound messaging to an owned list.
- **Approvals** (`requests.submit/list/decide`) for the content approval step.
- **Analytics** (`analytics.summary/drill`) + `Customers.source` for leads-by-source.
- **Forms/registration** for lead capture feeding source tracking.

## Product-specific build

- A content-calendar entity + statuses (idea → draft → approved → published).
- Lead-source tagging on `Customers`/`Deals` (source exists on `Customers`) + a source rollup.
- A results view (content published vs leads by source) — **correlation, clearly labelled, not attribution.**

## Schema deltas

New: `ContentItems` (+ reuse `Approvals`/requests). Reuse: `Customers.source`, `Deals`.

## Riskiest assumption

That anyone pays for **tracking** without **publishing/attribution** — the features they'll actually ask for and that this stack can't provide. High risk the buyer churns to a tool that does both.

## Effort & hardening risk

**Effort: Medium.** **Hardening risk: Low** technically — but **commercial risk: High** (weak differentiation, scope-creep pressure toward publishing/attribution the platform can't honestly support).

## Commercial (hypothesis)

At most Level 1 (₹1,499–₹4,999), and only as an add-on to a product the customer already uses (e.g. bundled with #1 AKcelerateHQ Sales CRM for source tracking). **Not** a standalone first sale.

## Out of scope (hard limits, not just v1)

Posting to Instagram/Facebook/LinkedIn/X, paid-ad management, pixel/UTM attribution, analytics that claim causation. If the buyer needs these, AKcelerateHQ Sales CRM's source field + a spreadsheet export to their real ad tools is the honest answer.
