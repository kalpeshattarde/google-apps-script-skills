# MEMORY — AKcelerateHQ Rental Property & Tenant Lease Manager

## Domain rules (v0.2.0, enforced in `TenantLeaseModule`)
1. **One tenancy per unit.** A lease in force (Active In-Force, Expiring Soon, Notice Period) holds its unit; a new lease there is refused until the move-out is recorded. A unit is Occupied by its lease, never by typing a status.
2. **The term:** blank end date = 11 months to the day before (1 Dec → 31 Oct). Escalation, lock-in and late fee are fields of each lease; blank means none.
3. **Rent demand per month:** exactly one per lease per month the tenancy covers, inside the lock. Pro rata for a part month (`rent × days ÷ days in month`), at the rent in force: the agreed rent raised by the escalation % on every 12-month anniversary of the term (split inside the month when an anniversary falls in it). Due on the lease's day (1–28), or on the start day if a first part month starts after it. Notice Period: billed to the move-out day. Holding over (in force after the end date): billed month by month once the month has begun. A late renewal does not bill months the old lease already billed while holding over.
4. **Status** is worked out, not typed: Overdue (balance after the due date, with days late), Part Paid, Pending, Paid On-Time, Paid Late, Paid from Deposit.
5. **Payments:** more than ₹0, never more than the balance, never after today; one `RentPayments` row each (`RCPT-YYYY-NNNN`). "Received this month" = receipts dated this month, not deposit adjustments.
6. **Deposit settlement:** only after the move-out (Terminated), only once. The deposit pays the rent still due (oldest month first: a "Deposit adjustment" receipt each), then the damages; the rest is the refund; what it cannot cover is `tenantStillOwes`. The tenant's repair tickets (borne by Tenant) are offered as the damages.
7. **Renewal:** the next term starts the day after the old end, the same length, at the rent in force at the end plus one escalation; the same deposit moves to the new lease (`previousLeaseId` / `renewedToId`).

## Implementation facts
- **Dates from the sheet:** Google Sheets stores a typed "2026-11-05" (and "2026-11") as a date, so every date is read through `day_()` / `month_()` before it is compared or returned to the page. The fakes do not coerce; `rentrules.test.mjs` writes Date cells to prove the reads.
- **Ids:** `series_()` numbers above every id on file and above the v0.1.0 counter (`SEQ_<key>` Script Property), so sample or imported rows never share an id.
- **Internal tables:** `records.*` serves none of the product tables; the page uses only the module's routes.
- **No `toISOString().slice(0, 10)`** anywhere: the page takes "today" in the business zone from the boot data (`timeZone`), and date arithmetic is on yyyy-MM-dd text with UTC components.
- **Live Environment Config:** `config/live.json` must specify `"data": "production"` to satisfy monorepo validation.
