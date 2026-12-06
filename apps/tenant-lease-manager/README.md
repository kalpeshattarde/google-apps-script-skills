# AKcelerateHQ Rental Property & Tenant Lease Manager

A landlord's and property manager's desk: units, leases, a monthly rent roll that bills every tenancy once at the right rent, receipts for every payment, deposits settled honestly at move-out, repairs, and a **Lease Ends** page for renewals, notices and move-outs.

## Features
- **Properties:** residential flats, offices, shops, warehouses and co-living units. A unit is let by its lease; one tenancy per unit.
- **Leases:** 11-month leave-and-licence or multi-year commercial terms, each with its own annual escalation, lock-in, rent due day and late fee (none unless typed), and the deposit received.
- **Rent roll:** one demand per lease per month: pro rata for a part month, at the rent in force (escalated on every anniversary), due on the lease's day. Overdue and part-paid are worked out from the due date. Every payment is a receipt (`RentPayments`); more than the balance is refused.
- **Lease Ends:** leases ending within 60 days (renew at the lease's escalation, or take notice), tenants past their end date, tenants moving out, and deposits to settle, each with the rent still due, the tenant's repairs and the expected refund.
- **Deposits:** settled after the move-out: the deposit pays the rent still due, then the damages; what it cannot cover is shown as still owed.
- **Repairs:** tickets by category, vendor, cost and who pays (a tenant's repairs are offered at the deposit settlement).
- **WhatsApp messages:** this month's rent, overdue months, the renewal offer, the last receipt and the deposit statement, from what is on file (a message with nothing true to say is not offered).
- **8 AM briefing** (`leaseDailyDigest`, installed by the menu's **Install triggers**): occupancy, rent received, overdue rent, leases to decide on, tenants moving out, deposits to settle; once a day to every active editor and admin (inbox + e-mail).

## Setting up, and updating a copy from v0.1.0
- **A new copy:** spreadsheet menu → **⚡ Set up the app** (sheets, you as admin, the 8 AM briefing), or just open the app: it sets itself up the first time its owner opens it.
- **After updating from v0.1.0:** nothing to do. The first time the app is opened (or any request reads a table), it adds the `RentPayments` sheet and the new columns (listed in [docs/CHANGES.md](docs/CHANGES.md)) at the end of each sheet. Nothing else changes in your data. **Set up database sheets** still does the same by hand; the Script Property `AUTO_SETUP` = `off` turns the automatic part off.

## Script Properties (Project Settings → Script properties)

| Property | Used for | If not set |
|---|---|---|
| `UPI_PAYMENT_VPA` | the UPI ID in the rent and overdue WhatsApp messages | the messages ask for payment without naming a UPI ID |
| `AUTH_MODE` | `password` or `both` turns on password sign-in | Google sign-in only |

The business name in messages and e-mails is set with the business settings button at the top of the page.

**Stale, do not run:** `tools/build-code.mjs` writes `src/Code.gs` with product code from before the 2026-11-15 fixes (it would bring back `'domain'` sign-in, the `SETTING_` settings prefix and the old digest). `src/Code.gs` is the source of truth; `tools/tests/kit-apps.test.mjs` fails if a regenerated file brings the faults back.

## Testing & Verification
```powershell
node tools/validate/run-app-tests.mjs --app tenant-lease-manager
npm run validate
```
Expect 0 errors, 29/29 tests passing (local fakes and headless Chrome; nothing live).
