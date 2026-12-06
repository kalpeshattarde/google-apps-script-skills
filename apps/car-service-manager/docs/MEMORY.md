# Memory Bank — AKcelerateHQ Auto Garage & Service Workshop Manager

**Product ID:** `car-service-manager`  
**Keyword:** `GARAGE`  
**Brand Color:** `#2563eb` (Cobalt Blue: `linear-gradient(135deg, #2563eb 0%, #1d4ed8 50%, #0f172a 100%)`)

---

## Key Architectural Decisions

1. **Custom Business Identifiers & Schema Types**:
   - `Vehicles` key is `regNumber` (`MH-12-AB-1234`).
   - `Mechanics` key is `id` (`MEC-001`).
   - `Parts` key is `id` (`PRT-001`).
   - `JobCards` key is `id` (`JC-2026-001`).
   - `Invoices` key is `id` (`INV-2026-001`).
   - All these use `{ type: 'string', required: true }` in `SCHEMAS` so that `Db.createMany` does not overwrite the sequential codes with generated UUIDs.
2. **Technician Bay Floor Status**:
   - Assigning a job card to a bay sets the technician's status to `Working on Job`.
   - Advancing the job card to `Ready for Delivery`, `Delivered & Invoiced`, or `Cancelled` frees the technician back to `Available`.
3. **Inventory Auto-Deduction**:
   - `jobcards.addItem` with `itemType === 'Part'` validates available stock and decrements `stockInHand` by quantity.
   - `jobcards.removeItem` restores the stock quantity.
4. **Checkout Billing & Vehicle Stats**:
   - `invoices.create` calculates parts subtotal, labour subtotal, applies discounts, computes 18% GST tax, updates the vehicle's `totalVisits` and `lifetimeSpend`, and marks the job card as `Delivered & Invoiced`.
