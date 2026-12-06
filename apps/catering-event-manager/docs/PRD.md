# Product Requirements Document (PRD) — AKcelerateHQ Banquet & Catering Event Manager

**Product:** AKcelerateHQ Banquet & Catering Event Manager  
**Slug:** `catering-event-manager`  
**Category:** 10 Travel, Events & Hospitality  
**Keyword:** `CATERING`  
**Status:** MVP Built & Verified Locally

---

## 1. Problem Statement & Market Opportunity

Banquet halls, outdoor wedding caterers, and corporate dining operators deal with razor-thin margins, extreme time pressure, and complex operational moving parts:
1. **Last-Minute Headcount Variations:** Clients guarantee 300 pax, but 380 turn up on event night. Caterers without live plate counters absorb the food cost or face heated disputes when billing extra plates without contemporaneous proof.
2. **Kitchen Ingredient Waste & Raw Material Over-Ordering:** Kitchen chefs estimate raw ingredients (chicken, paneer, basmati rice, cooking oil, ghee) on scrap paper. Over-buying spoils perishable ingredients; under-buying creates midnight kitchen panic.
3. **Forgotten Food Tasting Decisions:** Client food tasting requests (e.g. "less spicy Paneer Tikka, extra saffron in Biryani") get lost between sales managers and executive kitchen chefs.
4. **Service Staff Shortages:** Front-of-house banquet staff (waiters, live counter chefs, bar tenders) fail to show up or lack shift briefing, degrading guest experience at high-stakes weddings.
5. **Chaotic Night-of Settlement:** When the event concludes at midnight, host families are exhausted, alcohol is involved, and bill disputes derail final balance collection.

---

## 2. Core Functional Requirements

### 2.1 Banquet Events & Catering Pipeline
- Manage complete booking cycle: `Enquiry` → `Tasting Scheduled` → `Tasting Done` → `Confirmed` → `In Prep` → `Executing` → `Settled`.
- Track host details, event type, date, venue location, guaranteed pax, actual pax, rate per plate, total contract value, advance paid, and balance due.
- Hard server-side validation: cannot advance status to `Settled` unless `balanceDue <= 0`.

### 2.2 Menu Catalog & Event Tastings
- Categorized master dish catalog across Starters, Mains, Breads, Rice & Biryani, Live Counters, Desserts, and Beverages.
- Curated event tasting records capturing dish status (`Approved`, `Modify Recipe`, `Rejected`), client spicy/sweet notes, and chef instructions.
- Auto-progression from `Tasting Scheduled` to `Tasting Done` upon tasting review.

### 2.3 Kitchen Prep BOM (Bill of Materials)
- 1-click batch explosion converting guest headcount into bulk ingredient procurement orders (kg, litres, packets).
- Track ingredient procurement status: `Draft`, `Ordered`, `Procured`, `Kitchen Prep Done`.

### 2.4 Service Staff Rostering
- Role-based roster for banquet captains, waiters, kitchen brigade, runners, and live counter chefs.
- Staff contact info, shift timing, wage per shift, assignment status, and WhatsApp briefing dispatch.

### 2.5 Night-of Event Settlement
- Controllable reconciliation tool capturing actual pax vs guaranteed pax, extra plates served, additional live counters, and late-night surcharge.
- Automatic adjustment of total event value and balance due with real-time payment recording.

### 2.6 Daily 8 AM Kitchen & Operations Digest
- Scheduled morning briefing trigger (`cateringDailyDigest_`) sending upcoming banquets, kitchen prep orders, pending tastings, and outstanding payments to the general manager.
