# AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

**Category:** 11 Manufacturing, Craft & Retail Bespoke  
**App ID:** `jewellery-order-tracker`  
**Keyword:** `JEWELLERY`  
**Theme:** Imperial Gold (`#b45309`) & Deep Velvet Onyx (`#1e293b`)  
**Storage Prefix:** `JWL_`

Bespoke jewellery atelier, custom bridal ornament studio, and made-to-order goldsmith workshop management system built on Google Sheets and Apps Script. Solves daily bullion price fluctuations with locked booking rates, eliminates costly casting errors via 3D CAD approval signoffs, prevents precious metal shrinkage across karigar (artisan) workstations, tracks certified diamond/gemstone packets, and manages BIS hallmarking HUID verification.

---

## Capabilities

**New in v0.2.0:** every bill carries 3% GST (or none for an unregistered shop); a gold piece leaves only weighed, hallmarked (6-character HUID) and paid for; refunds due are kept; **Gold with Karigars** shows the fine gold each karigar holds, pieces due soon still at the bench, and losses beyond the allowed wastage to recover.

1. **Executive Atelier Radar:**
   - Real-time dashboard tracking Active Bespoke Orders, Workshop In-Production, CAD Signoffs Pending, Ready for Delivery, Total Net Gold in Craft (grams), and Outstanding Balance Due (₹).
   - Instant visual cues for orders approaching delivery deadlines.

2. **Bespoke Order Lifecycle & Gold Rate Lock:**
   - Contract lifecycle (`Order Booked` → `CAD Design Pending` → `CAD Review Requested` → `CAD Approved` → `Wax Casting` → `Stone Setting` → `Polishing & Hallmarking` → `Ready for Delivery` → `Delivered`).
   - Fixes live gold bullion rate (per gram) at the moment of order booking, preventing margin erosion.
   - Enforces strict server-side zero-balance gate before an order can be marked as `Delivered`.

3. **3D CAD Render Review & Client Signoff Workflow:**
   - Upload and track versioned 3D CAD renders, photorealistic visual mockups, and designer stone layout notes.
   - Client approval status (`Pending Review`, `Approved for Casting`, `Revision Requested`).
   - Auto-advances order stage to `CAD Approved` immediately upon client signoff.

4. **Certified Diamond & Precious Gemstone Registry:**
   - Lot-level tracking of solitaire diamonds, polki, emeralds, rubies, and sapphires.
   - Records carat weight, piece count, cut/shape, lab certification (GIA, IGI, SGL), certificate numbers, and mount status.

5. **Karigar Metal Ledger & Precious Metal Loss Accounting:**
   - Dual-entry metal issuance and return tracking for goldsmiths and setting artisans.
   - Computes allowed melting/polishing wastage vs actual metal loss, preventing workshop leakage.

6. **Final Finished Weight Reconciliation & BIS Hallmarking:**
   - Reconciles initial estimated weights against actual finished gross and net gold weights.
   - Automatically recalibrates final invoice balance according to the locked gold rate and actual net weight.
   - Records BIS 6-digit alphanumeric Hallmark Unique Identification (HUID).

7. **Multi-Mode Payments & Old Gold Trade-in:**
   - Logs booking advances, milestone payments, and counter settlements.
   - Seamlessly accommodates customer old gold melt exchange (gross weight, purity melt test %, and net valuation offset).

8. **1-Click WhatsApp Client & Karigar Communication:**
   - Order booking confirmation with locked gold rate and advance payment receipt.
   - 3D CAD design review link and approval request.
   - Workshop progress updates (wax casting and gemstone setting).
   - Ready for pickup alert with HUID hallmark certificate and invoice balance.

9. **Automated 8 AM Atelier Daily Digest:**
   - Time-driven scheduled trigger (`jewelleryDailyDigest_`) delivering an executive morning briefing of delivery commitments due this week, pending CAD approvals, karigar workshop bottlenecks, and outstanding collections.

---

## Verification

- **Local Tests:** `16/16` automated tests passing via `node --test tests/*.test.mjs` (including unit logic, state progression guards, and headless Chrome browser automation via CDP).
- **Workspace Validation:** `npm run validate` clean with 0 errors and 0 warnings.
