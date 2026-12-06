# MEMORY — AKcelerateHQ Legal Practice & Case Hearing Manager

Durable facts, architectural decisions, and operational lessons for `legal-case-manager`.

---

## Facts & Decisions

- **Built 2026-11-14**: Product #23 in the AKcelerateHQ portfolio, designed to address the high-reputation legal niche identified in LinkedIn USA (144 law firms), UAE corporate counsels, and Indian litigation practitioners.
- **Template Category**: Category 11 (`11 Legal, Law Firms & Corporate Compliance`), keyword `LEGAL`.
- **Database Engine**: Uses shared `Db` CRUD operations (`Db.all`, `Db.get`, `Db.create`, `Db.update`) over 5 core application tables (`Matters`, `Hearings`, `LimitationTracker`, `Disbursements`, `FeeNotes`) and 1 internal table (`_Users`).
- **Limitation Period Radar**: Days remaining are calculated relative to local script date (`Asia/Kolkata`) and mapped to urgency tiers: `<=2d` Immediate (red), `<=7d` Critical (red), `<=15d` Urgent (amber), `>15d` Normal (slate).
- **Disbursement Auto-Aggregation**: When generating a fee note, unbilled disbursements for the matter are automatically totaled and added to the bill, and the individual disbursement records are atomically marked as `Billed` with the fee note ID.
- **Tax Rules**: Indian legal services typically attract 18% GST (or reverse charge exemption for individual advocates). The fee note generator provides a 1-click toggle for optional 18% GST calculation.
- **Lease Protection**: The daily 8 AM digest trigger uses `LEASE_LEGAL_DIGEST_YYYY-MM-DD` and a 30-second script lock to guarantee idempotency across multiple trigger executions.
- **Verification Status**: 16/16 tests passing locally (5 smoke, 7 domain logic, 3 local preview, 1 browser integration).
