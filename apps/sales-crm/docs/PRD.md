# AKcelerateHQ Sales CRM — Product Requirements Document (MVP)

**Product:** AKcelerateHQ Sales CRM — Lead & Follow-up Manager
**Owner:** AKcelerateHQ
**Status:** MVP implemented · tested 10/10 (9 local + 1 headless-browser) · **not yet live-tested on a real Google account** · core follow-up UI browser-verified, broader UI + live pending
**Commercial stage:** 3–4 of 8 (MVP implemented → locally tested). **Not pilot-ready** until the live-account checklist in [CONTINUATION.md](CONTINUATION.md) passes.
**Date:** 2026-10-20

---

## 1. Problem

Consultants, small agencies, coaching centres and home-service owners lose revenue not because they lack leads but because **follow-ups slip**. Enquiries arrive across WhatsApp, calls, forms and referrals, get written on paper or a messy sheet, and then nobody remembers who was supposed to call whom back, or when. The lead goes cold and the sale goes to whoever replied second.

## 2. Target user & buyer

| | |
|---|---|
| **Buyer** | Owner/principal of a 1–15 person service business (consultant, agency, coaching centre, home-service) |
| **Primary user** | The owner and 1–5 staff who chase leads |
| **Not for (v1)** | Large sales teams, businesses needing telephony/ad-attribution, anyone needing offline or real-time multi-user push |

## 3. Primary outcome (what success looks like)

**No open lead is left without a scheduled next step.** Every lead has an owner, a stage, and a *next follow-up date*; when that date arrives the owner is reminded automatically. Leading indicator the product can show: count of open leads with no `nextFollowUp` set, and count overdue.

## 4. Core workflow (end to end)

1. Capture a lead → a `Deals` row linked to a `Customers` contact (manual entry in v1).
2. Validate & save (server-side validation, stable UUID id).
3. Assign an owner (defaults to the signed-in user) and a stage.
4. Set a **next follow-up date**.
5. Log a follow-up activity (call/email/meeting/note) against the lead.
6. **Get reminded** — a daily job notifies each owner of their leads due today or overdue (in-app + email).
7. Re-schedule the next follow-up or advance the stage; the record updates and the loop repeats.

## 5. Scope

**In (v1):** lead/deal records; pipeline by stage; owner assignment; next-follow-up date; activity log per lead; daily per-owner reminder digest (in-app + email); "my follow-ups due" query; roles; branding; notifications centre; logs.

**Out (v1, deliberately):** public web-form lead capture; WhatsApp sending; payments/invoicing; booking calendar; dashboards/reports; multi-tenant hosting; import wizard UI (CSV import route exists server-side).

## 6. Users & roles

Roles low→high: `none`, `customer`, `viewer`, `editor`, `admin` (Config.gs `APP.ROLES`). Leads (`Deals`) are readable by `viewer`, writable by `editor`, deletable by `admin` (Schemas.gs `access`). Roles are enforced **server-side in Db/Api**, never only in the UI.

## 7. Data model (changes from the crm blueprint in **bold**)

- **`Deals`** (the lead): `id`, `title`, `customerId`, `customerName`, `stage` (New/Qualified/Proposal/Negotiation/Won/Lost), `value`, `probability`, `owner` (email), `expectedClose`, **`nextFollowUp` (date)**, **`lostReason` (string ≤200)**, **`lastReminderOn` (date, readOnly — reminder idempotency)**, `createdAt`, `updatedAt`, `archivedAt`.
- `Customers` (contact): name, email (unique), phone, city, status, tags, notes, source, consent flags, timestamps.
- `Activities`: `dealId`, `type`, `note`, `by`, `at` — the follow-up log.
- `Tasks`: kanban follow-up tasks.
- `Notifications` / `NotificationPrefs`: in-app inbox + per-user channel prefs.
- Present-but-unused in v1 (carried by the Users page / blueprint): `Attendance`, `Credentials`, `Sessions`.

Identifiers are stable UUIDs; row numbers are never used as IDs.

## 8. Business rules

- A lead is **due** when: `stage` ∈ {New, Qualified, Proposal, Negotiation} **and** not archived **and** `nextFollowUp` ≤ today (project time zone, `Asia/Kolkata`).
- Won/Lost leads are never reminded.
- Reminder cadence: once daily, ~08:00 project time (trigger `leadFollowupReminders`). One digest per owner, not one message per lead.
- A due lead **with no owner** is reminded to nobody but is **counted** in the run summary (so it is not silently lost). Fixing it = assign an owner.
- New-deal owner defaults to the signed-in user (not demo data).
- **One reminder per owner per day.** A reminded lead is stamped (`lastReminderOn`); the daily run skips leads already reminded today, so a manual re-run or a double trigger-fire never double-notifies. A still-overdue lead is reminded again the next day.

## 9. Permissions, integrations, errors

- **Email** via `MailApp` (`script.send_mail`); quota-guarded in Messaging.gs (100/day consumer, 1,500/day Workspace). Respects each owner's notification preferences.
- **Triggers** run as the installing account; install once from the automation-owner account.
- **No secrets in code**; optional provider keys live in Script Properties.
- Failure handling: a failed reminder for one owner is logged and does not stop the others; email quota exhaustion surfaces as `RATE_LIMIT`.

## 10. Acceptance criteria (mapped to automated tests)

| Criterion | Test (`tests/followups.test.mjs`) | Status |
|---|---|---|
| Each owner with due leads is reminded exactly once | "reminders reach each owner…" | ✅ pass |
| Won/Lost/future/date-less leads are excluded | same | ✅ pass |
| `followups.due` returns only the caller's due leads, role-checked, most overdue first | "followups.due returns only the caller's…" | ✅ pass |
| Unassigned due leads are counted, not silently dropped | "an unassigned due lead is counted…" | ✅ pass |
| The daily trigger installs | "installTriggers() installs…" | ✅ pass |
| A second same-day run re-notifies nobody (idempotent) | "a second run the same day…" | ✅ pass |
| Pipeline UI: new lead with a follow-up date; drawer saves a new date; the date keeps its day | `tests/localindex.test.mjs` (headless Chrome, real server code) | ✅ pass (2026-11-07) |
| App still generates, loads, serves every page with branding | `tests/app.test.mjs` (4) | ✅ pass |

**Not covered by any automated test (must be checked live):** real email delivery; the daily trigger firing on Google's schedule; the deployment access model. (The Pipeline follow-up UI — create with owner + date, drawer update — is now covered by a headless-browser test.) See [CONTINUATION.md](CONTINUATION.md).

## 11. Riskiest assumption to validate

That a **daily email/in-app reminder of due follow-ups** is the one thing this buyer will pay to keep — enough to adopt a new tool over their current sheet/paper. This is a buyer/behaviour assumption, testable only in a paid pilot, not by more code.
