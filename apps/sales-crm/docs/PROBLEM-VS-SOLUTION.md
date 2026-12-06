# AKcelerateHQ Sales CRM — Problem vs Solution

**Date:** 2026-10-20 · **Owner:** AKcelerateHQ · **Status of claims:** the problem framing below is a **hypothesis from the discovery pass**, not validated with paying customers. Pricing is a hypothesis to test, not a market rate.

---

## The problem

Small service businesses win work by replying first and following up persistently. In practice:

- Enquiries scatter across WhatsApp, calls, Instagram DMs, referrals and the odd form.
- They land in memory, a notebook, or a shared sheet nobody maintains.
- **Follow-ups have no owner and no due date**, so they slip. A lead that needed a nudge on day 3 gets contacted on day 12 — or never.
- The owner "feels busy" but can't see which leads are going cold *today*.

The cost is invisible (lost deals look like "the lead wasn't serious"), which is exactly why it goes unfixed.

## Who has it worst (and is reachable)

Consultants, small agencies, coaching centres and home-service owners (1–15 people). They have enough lead flow to feel the leak, no sales ops person, and no budget or patience for a heavy CRM.

## Current alternatives and why they fall short for this buyer

| Alternative | Why they use it | Why it fails here |
|---|---|---|
| Memory / paper / WhatsApp stars | Zero setup | No due dates, no reminders, no shared view; falls apart past ~20 leads |
| A shared Google Sheet | Free, familiar, they own the data | No validation, no reminder, no roles; becomes a graveyard |
| Full CRMs (HubSpot/Zoho/etc.) | Powerful | Per-seat pricing, onboarding overhead, 90% unused features; data lives on the vendor |
| Generic to-do / calendar apps | Simple reminders | Not lead-shaped: no pipeline, no per-lead history, reminders are manual |

## The solution (and its single wedge)

AKcelerateHQ Sales CRM is a lightweight lead + follow-up manager on the business's **own Google account and spreadsheet**. The wedge is deliberately narrow:

> **A next-follow-up date on every open lead, and a daily reminder to the owner of what's due.**

Around that wedge it provides just enough: a stage pipeline, per-lead activity log, owner assignment, roles, branding, and a notifications inbox. Nothing more in v1.

## What AKcelerateHQ Sales CRM is *not* (v1)

Not a marketing-attribution tool, not a WhatsApp auto-sender, not an invoicing system, not a booking marketplace, not a multi-tenant SaaS. Those are later products or upsells, not this cut.

## Why Google Apps Script + Sheets

- **The customer owns their data** — it's their spreadsheet, their Google account. Easy trust story, clean exit.
- **Low/zero marginal software cost** — no per-seat SaaS fees to carry.
- **Fast to deploy per customer** from the AKcelerateHQ kit.
- Honest limits (documented): no real-time push, no offline, email quotas, no signed-webhook verification, Sheets isn't for very large/busy data. These bound who AKcelerateHQ Sales CRM is right for — and that's fine for the target buyer.

## Evidence vs assumption (honest ledger)

| Statement | Status |
|---|---|
| The follow-up-slip problem exists for this buyer | **Assumption** (discovery reasoning; no customer interviews logged yet) |
| AKcelerateHQ Sales CRM's core loop works at the code level | **Verified** at the code level: 29/29 tests (2026-11-07; logic on in-memory Google-service fakes + headless-browser tests). Not live-tested |
| It works on a real deployment (triggers fire, email sends, UI sets dates) | **Not verified** — needs a live Google account |
| Buyers will pay the hypothesised price | **Assumption** — to be tested in a paid pilot |

## The one test that matters next

Put the deployed app in front of **one** real target business, let them run their live leads through it for two weeks, and see whether the daily reminder changes their behaviour enough that they'd pay to keep it. Everything else (more features, ads, landing page polish) waits on that signal.
