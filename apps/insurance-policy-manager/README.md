# AKcelerateHQ Insurance Policy & Renewal Manager

> Product #28 in the AKcelerateHQ business apps collection.  
> Category: `03 Banking, Financial Services & Insurance (BFSI)` · Keyword: `INSURE`

---

## What It Is

An all-in-one policy portfolio manager, renewal expiration countdown radar, claims processing desk, and carrier commission ledger for general insurance brokers, financial advisors, and composite insurance agencies.

## Features

**New in v0.2.0:** renewals record the premium charged and earn their own commission; Renewal Countdown says what is at stake for each kind of cover (no grace for motor, 30 days for health and life); a WhatsApp reminder per renewal; GST by the cover (none on individual health and life).

- **Executive Insurance Radar:** 6 real-time KPI tiles tracking Active Policies, Gross Written Premium (GWP), Impending 30-day Expirations, Projected Renewal Commission, Pending Claims, and Renewal Retention Rate.
- **Master Policy Registry:** Multi-carrier policy ledger (Motor, Health, Life, Fire, Marine, Liability) with automated 18% GST calculation, sum insured, and broker commission receivable.
- **Automated Renewal Expiration Radar:** 60d/30d/15d/7d countdown buckets with NCB bonus protection and payment link generator.
- **Claims Desk:** End-to-end tracking of cashless hospital authorizations, motor surveyor appointments, settlement amounts, and repudiation audits.
- **Client Portfolios:** Individual and corporate policy holdings aggregation.
- **Commissions:** the commission on each new policy and on every renewal, at the rate you enter on the policy (v0.3.0: no rate is assumed, and no sub-agent split is made up).
- **1-Click WhatsApp Drafts:** Pre-formatted templates for 30-day Renewal Notice, 7-day Urgent Expiry Alert, Claim Intimation Acknowledgment, and Payment Receipts.
- **Daily 8 AM Digest:** Automated morning executive briefing (`insuranceDailyDigest`, installed by the menu's **Install triggers**), sent once a day to every active editor and admin (inbox notification + e-mail).

`tools/build-code.mjs` is **stale, do not run**: it writes `src/Code.gs` with product code from before the 2026-11-15 fixes (it would bring back `'domain'` sign-in, the `SETTING_` settings prefix and the old digest). `src/Code.gs` is the source of truth; `tools/tests/kit-apps.test.mjs` fails if a regenerated file brings the faults back.

## Development & Testing

```bash
# Run unit tests
node --test apps/insurance-policy-manager/tests/*.test.mjs

# Rebuild local preview
node tools/build-localindex.mjs insurance-policy-manager
```
