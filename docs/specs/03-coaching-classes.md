# Spec — Coaching & Classes Manager (#3)

**Status:** Idea/Spec — not built, not validated. · **Closest blueprint:** `services`. · **Build-order:** 3rd (highest-value niche). · **Date:** 2026-10-20

## Problem & buyer

Tuition classes, coaching centres and independent trainers juggle admissions, batches, fee instalments and attendance across registers and sheets. Fees go uncollected and parents aren't reminded. **Buyer:** owner of a coaching centre / a trainer with recurring batches (a strong, reachable niche in India).

## Primary outcome

One connected flow from **enquiry → admission → batch → fees → attendance**, with automatic fee-instalment reminders, so fees are collected on time and attendance is on record — not a pile of disconnected sheets.

## Core workflow (smallest complete)

Capture an enquiry → admit a student → assign to a batch → set a fee plan (instalments) → mark attendance per class → **remind on due/overdue instalments** → see collections and attendance per batch.

## Blueprint mapping

Start from `services`, scope with `--pages Dashboard,Customers,Payments,Register,Analytics,Notifications,Users,Settings,Logs --home Dashboard` (rename `Customers`→Students; keep `Register` for public admission enquiry; drop Calendar/Campaigns/Reports/Portal for v1, or keep Portal if parents should log in).

## Reuse from the kit

- **Payments** module for fee instalments + reminders (`payments.summary/record/remind`), Razorpay links.
- **Forms/registration** (`registrations.submit`, recipe **27**) for the public admission-enquiry form.
- **People/attendance** primitives (`attendance.*`, `Attendance` table) — note: kit attendance is *staff* check-in; student attendance is adapted from it.
- **Analytics/dashboard** (`dashboard.kpis`, `analytics.summary`) for collections + attendance numbers.
- **Reminder pattern** (AKcelerateHQ Sales CRM) + Messaging for fee reminders.

## Product-specific build (the `toBuild`)

- **Batches** entity + **student↔batch enrollment**.
- **Fee plans** per batch/student (instalment schedule) feeding Payments.
- **Student attendance per class session** (date × batch × student present/absent) — distinct from staff attendance.
- Admission lifecycle: enquiry → trial → admitted → active → dropped.

## Schema deltas

New: `Batches`, `Enrollments`, `ClassSessions`, `StudentAttendance`, `FeePlans`. Reuse: `Customers`(=Students), `Payments`.

## Shared with other products

Payments/reminders → #2/#4. Public capture/forms → #1(v1.1)/#4. Dashboard pattern → #2.

## Riskiest assumption

That coaching owners will switch from WhatsApp-groups + a fees register to an app — the wedge is **automatic fee reminders + a clean attendance record**, and they must value it enough to maintain data entry. Admissions capacity and sibling/family fee handling are where scope balloons.

## Effort & hardening risk

**Effort: Medium–High** (several new entities; attendance UI). **Hardening risk: Medium** — fee-instalment maths and reminder dedup matter (money-adjacent), but no invoice-numbering/tax burden like #2. Attendance volume stays small per centre.

## Commercial (hypothesis)

Level 2 (₹10,000–₹25,000) configured per centre, with ongoing value (fees collected). Good upsell path (parent portal, WhatsApp reminders) and strong word-of-mouth within a local coaching community.

## Out of scope (v1)

Exams/marks/report cards, timetable generation, LMS/content delivery, multi-branch consolidation, payroll.
