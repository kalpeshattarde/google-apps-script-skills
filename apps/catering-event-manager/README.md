# AKcelerateHQ Banquet & Catering Event Manager

**Category:** 10 Travel, Events & Hospitality  
**App ID:** `catering-event-manager`  
**Keyword:** `CATERING`  
**Theme:** Royal Saffron Amber (`#ea580c`) & Emerald Parsley (`#10b981`)  
**Storage Prefix:** `CAT_`

Commercial banquet hall, outdoor catering, and wedding food production operations system built on Google Sheets and Apps Script. Solves last-minute headcount changes, kitchen ingredient waste, missed food tasting notes, missing front-of-house service staff, and chaotic night-of banquet settlements.

---

## Capabilities

1. **Executive Banquet Radar:**
   - Real-time dashboard tracking Active Banquets, Upcoming (Next 30 Days), Monthly Headcount (Pax), Pending Tastings, Pending BOM Procurement, and Outstanding Balance Due (₹).
   - Live banquet operational overview with venue location, event date, host contact, and guest count.

**New in v0.2.0: Final Count & Countdown.** Every event in the next 14 days marked On track, Needs attention or At risk: the host's final guest count (due 3 days before, then locked: the kitchen cooks for it and the bill is never below it), the menu, the kitchen list and the service staff. One WhatsApp asks the host for the count or confirms it.

2. **Banquet Events & Catering Pipeline:**
   - Complete contract lifecycle (`Enquiry` → `Tasting Scheduled` → `Tasting Done` → `Confirmed` → `In Prep` → `Executing` → `Settled`).
   - Strict server-side balance-due gate preventing advancement to `Settled` stage unless `balanceDue <= 0`.

3. **Master Recipe & Menu Engineering:**
   - Central dish catalog across Starters, Main Course, Breads, Rice & Biryani, Live Counters, Desserts, and Beverages.
   - Standard batch yields, ingredient consumption coefficients, and per-head cost calculations.

4. **Event Menus & Tasting Notes:**
   - Curated event tasting menus with dish-level client feedback, spicy/sweet preference ratings, and chef modification notes.
   - Auto-stage advancement from `Tasting Scheduled` to `Tasting Done` upon tasting review completion.

5. **Kitchen Prep BOM (Bill of Materials):**
   - 1-click batch explosion calculating exact raw ingredient procurement in kilograms and litres based on guest headcount.
   - Status tracking from `Draft` to `Ordered` to `Procured` to `Kitchen Prep Done`.

6. **Front-of-House & Brigade Rostering:**
   - Headcount-ratio staffing manager (e.g. 1 waiter per 25 pax, 1 live chef per 50 pax, captain, bar tender).
   - Staff shifts, daily wage accounting, WhatsApp duty briefing dispatch, and check-in confirmation.

7. **Night-of Banquet Settlement:**
   - Fast reconciliation of actual guest headcount vs expected guarantee, extra plates served, additional live counters, and late-night hour surcharges.
   - Instant balance calculation and digital settlement receipts.

8. **1-Click WhatsApp Client & Team Communication:**
   - Banquet contract booking confirmation & deposit receipt.
   - Curated tasting invitation & chef notes.
   - Final BEO (Banquet Event Order) breakdown.
   - Kitchen brigade & service crew duty call sheet.
   - Night-of settlement summary & payment receipt.

9. **Automated 8 AM Kitchen & Banquet Daily Digest:**
   - Time-driven scheduled trigger (`cateringDailyDigest_`) sending morning briefing of today's events, kitchen BOM procurement deadlines, pending tastings, and overdue balances.

---

## Verification

- **Local Tests:** `21/21` automated tests passing via `node --test tests/*.test.mjs` (includes headless Chrome via CDP).
- **Workspace Validation:** `npm run validate` clean with 0 errors and 0 warnings.
