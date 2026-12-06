# AKcelerateHQ Coaching Academy Manager — Continuation / Hand-off

**Status: CORE + COMPLETE WORKSPACES + KPI DASHBOARD BUILT.** Kit base (students in Customers) + `src/Code.gs` (section `Classes.gs`) (batches, enrollment, per-class attendance, summary metrics) + `src/Code.gs` (section `Fees.gs`) (a batch fee → penny-exact instalments on the kit Payments table; outstanding computed) + `src/Code.gs` (section `Admissions.gs`) (public enquiry → trial → admit/enrol) + `src/Index.html` (formerly `PageBatches.html`) (batch workspace, roster, fee plans, class attendance, top KPI metrics) + `src/Index.html` (formerly `PageAdmissions.html`) (enquiry pipeline, admit into batch) — with **29/29 tests pass** (2026-11-07; local + headless-browser). Spec/PRD: [../../../docs/specs/03-coaching-classes.md](../../../docs/specs/03-coaching-classes.md). Governance: factory [RULES](../../../docs/RULES.md) / [AGENTS](../../../AGENTS.md) / [CODE](../../../docs/CODE.md).

## Resume prompt

```text
Perfect AKcelerateHQ Coaching Academy Manager (Coaching & Classes Manager) in apps/coaching-academy-manager.
Read docs/CONTINUATION.md + the spec docs/specs/03-coaching-classes.md. Kit read-only.
Verify: node --test "tests/*.test.mjs" (expect 29/29, including browser tests).
```

## Current state (2026-11-15; domain elevate & tests updated)

| | |
|---|---|
| Built | Strict 2-file architecture: `Code.gs` (`batches.enroll`, `class.mark` upsert, `class.roster`, `class.attendance`, `class.summary`, `fees.generate` penny-exact instalments, `fees.forStudent`, `fees.whatsapp` parent fee reminder, `class.absentAlert` parent absence notification, `admissions.submit` public, `admissions.list/setStatus/admit`) and 100% standalone single-file `Index.html` SPA (live KPI strip, batch roster, fee plans with 1-click WhatsApp reminders & payments, enquiry capture & admit). |
| Reused | kit `Payments` module (instalments, `payments.record`, daily `markOverduePayments`, reminders), `Customers` (= students) |
| Local tests | **31/31 pass** (2026-11-15; logic on fakes + headless-browser tests) |
| Security | 2026-11-07: set-up functions refuse web-app visitors ([Sales CRM review](../../sales-crm/docs/SECURITY-REVIEW.md), item C; see CHANGES.md) |
| Live | not run |

## To perfect (remaining — from the spec)

- ✅ Admission enquiry → trial → admitted — **built in v0.4.0** (`Admissions.gs`).
- ✅ Fee plans per batch → kit Payments instalments + reminders — **built in v0.3.0** (`fees.generate`).
- ✅ Bespoke frontends for Batches, Roster, Attendance & Admissions — **built in v0.5.0** (`PageBatches.html`, `PageAdmissions.html`).
- ✅ Rename Customers → Students in the UI copy — **done in v0.5.0**.
- ✅ Collections + attendance KPI dashboard — **built in v0.6.0** (`class.summary`, `PageBatches.html` KPI metrics strip).
- Harden public enquiry submission (captcha / rate-limit) before open internet exposure.

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs coaching-academy-manager` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
