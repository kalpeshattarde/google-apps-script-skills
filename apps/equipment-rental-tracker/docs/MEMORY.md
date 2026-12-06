# Memory Bank — AKcelerateHQ Equipment & Tool Rental Tracker

**Product ID:** `equipment-rental-tracker`  
**Keyword:** `RENTAL`  
**Brand Color:** `#0284c7` (Industrial Teal: `linear-gradient(135deg, #0284c7 0%, #0369a1 50%, #0f172a 100%)`)

---

## Key Architectural Decisions

1. **Custom Business Identifiers & Schema Types**:
   - `Equipment` key is `id` (`EQ-001`).
   - `Customers` key is `id` (`CUST-001`).
   - `Rentals` key is `id` (`RC-2026-001`).
   - `Invoices` key is `id` (`INV-2026-001`).
   - `MaintenanceLogs` key is `id` (`MNT-001`).
   - All these use `{ type: 'string', required: true }` in `SCHEMAS` so that `Db.createMany` does not overwrite the sequential codes with generated UUIDs.
2. **Equipment Status Locking**:
   - Creating an active rental locks the equipment status to `On Rent` and tracks `currentRentalId`.
   - Returning the equipment inspects condition: if `Damaged`, equipment transitions to `Under Maintenance`; otherwise, it returns to `Available`.
3. **Date Calculations & Day Counts**:
   - Day-count calculations for rentals use UTC timestamps (`Date.UTC(y, m, d)`) and local date conversions (`Utilities.formatDate(d, tz_(), 'yyyy-MM-dd')`) to avoid UTC vs IST 5.5h date boundary drift.
4. **Deposit Settlement & Billing**:
   - Invoices calculate subtotal based on billed days and daily rates, add damage fees and late return fees, add 18% GST, and subtract the customer's initial security deposit to determine net refundable deposit or balance payable.
