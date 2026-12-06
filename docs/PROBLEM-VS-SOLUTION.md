# PROBLEM vs SOLUTION — AKcelerateHQ

The factory-level thesis. Each product also has its own problem/solution (e.g. [apps/sales-crm/docs/PROBLEM-VS-SOLUTION.md](../apps/sales-crm/docs/PROBLEM-VS-SOLUTION.md)). **Status of claims:** these are hypotheses from the discovery pass, not yet validated with paying customers.

## The problem (two layers)

**For small businesses:** the software that would fix their everyday operational leaks (lost leads, slipped follow-ups, uncollected fees, stockouts) is either a messy spreadsheet (no discipline) or an overpriced, over-featured SaaS they won't adopt. They want something affordable, simple, and on data they own.

**For AKcelerateHQ:** selling custom builds one at a time doesn't scale for a solo operator with a full-time job. Every bespoke app is new code, new bugs, new support. Without reuse and a repeatable process, the business caps out at one project at a time.

## The solution

A **skill kit + a factory process**: reusable Google Apps Script capabilities (auth, data, payments, reminders, PDF, forms, branding) that a generator assembles into a scoped app, which is then extended with just the niche-specific workflow and deployed on the **customer's own Google account**. Same foundation, many products; low marginal software cost; the customer owns their data.

The wedge for each product is deliberately narrow (one painful job done well), with honest limits stated up front.

## Why Google Apps Script + Sheets

- Customer-owned data and accounts → trust + clean exit.
- Near-zero marginal software cost (no per-seat SaaS fees to carry).
- Fast per-customer deployment from the kit.
- Honest boundaries (no real-time/offline/attribution/large-data) that *define the fit* rather than overpromise.

## What this is NOT

Not a horizontal SaaS, not a custom-dev shop doing unbounded bespoke work, not a tool that claims capabilities the platform lacks. The portfolio stays focused on a few validated products (see [PORTFOLIO.md](PORTFOLIO.md)).

## Evidence vs assumption

| Claim | Status |
|---|---|
| The kit can generate + extend a working product at the code level | **Verified** at the code level (Local + Browser, not Live). AKcelerateHQ Sales CRM: 29/29 tests (2026-11-07), including browser tests of the follow-up UI |
| Small businesses in these niches have the stated pains | **Assumption** — no customer interviews logged yet |
| The customer-owned Apps Script model deploys and runs as designed | **Not verified** — no live deployment yet |
| Buyers will pay the hypothesised prices | **Assumption** — needs a paid pilot |

## The next test that matters

One product (AKcelerateHQ Sales CRM) → live on a real account → one target customer → a two-week paid pilot. That single signal governs whether the factory thesis holds, long before more products or any ad spend.
