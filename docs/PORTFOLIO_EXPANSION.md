# AKcelerateHQ Portfolio Expansion — Next-Generation Product Specifications

**Date:** 2026-11-13  
**Status:** Architecture & Specifications Approved (#23 Legal, #24 Photography, #25 Catering, #26 Jewellery & #27 Construction Built & Verified)  
**Lead Source Evidence:** `../AKcelerateHQ-Template-Apps/00 Niche Research/LEAD-NICHES.md` (LinkedIn USA/UAE/Australia, Instagram, and HubSpot verticals)

This document specifies the next wave of high-leverage business applications (#23 through #27) designed to address the largest untapped lead clusters identified in our market research. Each application follows the canonical AKcelerateHQ 2-file architecture (`src/Code.gs` + `src/Index.html`), reuses shared core framework modules from `shared/kit/core/`, and is pre-configured for copyable template distribution.

---

## 1. Product #23: AKcelerateHQ Legal Practice & Case Hearing Manager

- **App ID:** `legal-case-manager`
- **Slug / Directory:** `apps/legal-case-manager/`
- **Business Category:** 11 Legal, Law Firms & Corporate Compliance
- **DM Keyword:** `LEGAL`
- **Kit Blueprint:** `services` (scoped)
- **Target Buyer:** Independent advocates, litigation law firms, dispute resolution attorneys, and corporate legal retainers.
- **Lead Evidence:** 144 law firms in US LinkedIn leads, corporate legal counsels in UAE, and litigation practitioners across High Courts/District Courts in India.

### Core Problem & Market Wedge
Law firms lose high-paying retainers and face malpractice liability when junior associates miss court hearing cause-list dates, overlook limitation period deadlines for appeals, or fail to bill client disbursements and hearing attendance fees promptly.

### Database Schema
1. `Matters`: Case ID (`MAT-YYYY-NNN`), Client Name, Case Title, Court / Forum (Supreme Court, High Court, NCLT, District Court), Case Type (Civil, Criminal, Corporate, Arbitration), Bench / Judge, Opposing Party & Counsel, Stage, Assigned Associate, Status (`Active`, `Reserved for Order`, `Disposed`).
2. `Hearings`: Hearing ID (`HRG-NNN`), Matter ID, Hearing Date, Purpose (Arguments, Evidence, Framing of Issues, Interim Relief), Cause List Serial No., Courtroom Number, Attendance Counsel, Outcome Notes, Next Hearing Date.
3. `LimitationTracker`: Deadline ID (`LIM-NNN`), Matter ID, Statutory Filing (Appeal, Revision, Written Statement, Replication), Limitation Expiry Date, Urgent Alert (30d, 15d, 7d, 2d), Filing Status (`Drafting`, `Vetted`, `Filed`, `Disposed`).
4. `Disbursements`: Expense ID (`DSP-NNN`), Matter ID, Category (Court Fees, Process Fees, Senior Counsel Briefing, Stenography, Travel), Amount (₹), Receipt Proof URL, Billed Status (`Unbilled`, `Billed`, `Reimbursed`).
5. `FeeNotes`: Fee Note ID (`FEE-YYYY-NNN`), Client ID, Matter ID, Retainer / Per-Appearance Charges, Total Amount, 18% GST (where applicable), Payment Mode, Balance Due.

### Operational Workflow
1. **Intake & Vakalatnama:** Client matter registered with court case numbers, opposing counsels, and limitation deadlines.
2. **Daily Court Diary & Cause List Radar:** Live daily radar displaying today's and tomorrow's courtroom hearings sorted by courtroom and serial number.
3. **Hearing Outcome & Rescheduling:** Immediately upon courtroom hearing conclusion, counsel logs outcome and sets next hearing date; automated 1-click WhatsApp update generated for the client.
4. **Limitation Period Radar:** High-priority visual countdown tracking statutory limitation expirations for filing appeals or replies.
5. **Disbursements & Fee Note Settlement:** Case expenditures aggregated into fee notes with automated payment receipts.
6. **Automated 8 AM Legal Briefing (`legalDailyDigest_`):** Scheduled morning trigger sending daily hearing cause list and impending limitation alerts to assigned associates.

---

## 2. Product #24: AKcelerateHQ Photography & Studio Shoot Manager

- **App ID:** `photo-studio-manager`
- **Slug / Directory:** `apps/photo-studio-manager/`
- **Business Category:** 12 Creative Studios, Photography & Media Production
- **DM Keyword:** `SHOOT`
- **Kit Blueprint:** `services` / `approvals`
- **Target Buyer:** Wedding photographers, commercial product studios, fashion photographers, and media production agencies.
- **Lead Evidence:** 73 photographers and 126 product/service creators in Australia Instagram leads, plus high-ticket wedding media studios across India and UAE.

### Core Problem & Market Wedge
Photographers suffer client payment delays, lost memory cards/equipment on location, and chaotic proofing revision cycles when raw photo selection is conducted over messy WhatsApp chats and unorganized Google Drive folders.

### Database Schema
1. `Shoots`: Booking ID (`SHT-YYYY-NNN`), Client Name, Shoot Type (Wedding, Pre-Wedding, Product Commercial, Fashion, Corporate Event), Shoot Date, Location / Venue, Total Package Fee (₹), Assigned Lead Photographer, Stage (`Booked`, `Shot`, `Culling`, `Client Proofing`, `Retouching`, `Delivered`).
2. `GearChecklists`: Gear ID (`GEAR-NNN`), Shoot ID, Item (Camera Bodies, Prime Lenses, Lights, Batteries, Memory Cards, Drone, Audio Mics), Pre-Departure Check (`Checked`), Post-Shoot Packup Check (`Secured`).
3. `ShotLists`: Shot ID (`SHOT-NNN`), Shoot ID, Scene Description, Mandatory Key Moments, Props / Styling Requirements, Completion Status (`Pending`, `Captured`).
4. `ProofingGalleries`: Gallery ID (`GAL-NNN`), Shoot ID, Cloud Gallery Link, Passcode, Total Raw Images Uploaded, Target Client Picks Count, Client Selections Done Count, Selection Lock Status (`Open`, `Locked for Edit`).
5. `MilestonePayments`: Payment ID (`PMT-NNN`), Shoot ID, Stage (30% Booking Advance, 40% Shoot Day Payment, 30% Final Album/Delivery Release), Amount, Receipt No., Balance Due.

### Operational Workflow
1. **Booking & Installment Agreement:** Client shoot locked with automated 3-tier payment milestones.
2. **Digital Gear Check-in/out:** Photographers verify camera bodies, lenses, and drone batteries before leaving studio and upon return.
3. **Location Shot List:** Real-time mobile checklist ensuring no mandatory client shot is missed during the event.
4. **Proofing Gallery Review Lock:** Client selects raw images via cloud link; selection is locked upon reaching the agreed quota to prevent scope creep.
5. **Final Album Delivery & WhatsApp Dispatch:** 1-click WhatsApp download link and final payment receipt sent to client.
6. **Automated 8 AM Shoot Operations Digest (`photoDailyDigest_`):** Briefs studio team on upcoming shoots, gear readiness, and pending proofing approvals.

---

## 3. Product #25: AKcelerateHQ Banquet & Catering Event Manager

- **App ID:** `catering-event-manager`
- **Slug / Directory:** `apps/catering-event-manager/`
- **Business Category:** 10 Travel, Events & Hospitality (Banquet & Catering Division)
- **DM Keyword:** `CATERING`
- **Kit Blueprint:** `services` / `inventory`
- **Target Buyer:** Event caterers, banquet hall owners, cloud kitchen bulk order managers, and wedding hospitality coordinators.
- **Lead Evidence:** 2,754 food & drink companies in HubSpot verticals; catering businesses in India and UAE.

### Core Problem & Market Wedge
Caterers bleed food cost margins through inaccurate per-plate ingredient estimations, chaotic menu tasting revisions, last-minute guest headcount fluctuations, and uncollected balance payments at event conclusion.

### Database Schema
1. `Events`: Event ID (`EVT-YYYY-NNN`), Host / Client Name, Event Type (Wedding Reception, Sangeet, Corporate Gala, Birthday), Event Date, Banquet Venue, Expected Pax (Headcount), Agreed Per-Plate Rate (₹), Total Contract Value, Stage (`Enquiry`, `Tasting Done`, `Confirmed`, `In Prep`, `Serving`, `Settled`).
2. `MenuItems`: Item ID (`MENU-NNN`), Cuisine (North Indian, South Indian, Continental, Live Counters, Desserts), Course (Welcome Drinks, Starters, Mains, Desserts), Dietary Type (Veg, Non-Veg, Jain), Raw Cost per Pax.
3. `EventMenu`: Mapping ID (`EVM-NNN`), Event ID, Menu Item ID, Customization / Spice Level Remarks, Client Tasting Approval (`Approved`, `Modify`).
4. `KitchenPrepBOM`: BOM ID (`BOM-NNN`), Event ID, Raw Ingredient (Basmati Rice, Paneer, Chicken, Ghee, Spices, Dairy), Total Quantity Required (kg/L), Procurement Status (`To Order`, `Received`, `Kitchen Floor`).
5. `ServiceStaffRoster`: Roster ID (`STF-NNN`), Event ID, Staff Role (Head Chef, Sous Chef, Live Counter Specialist, Service Captain, Waiters), Headcount Assigned, Shift Timings, Payout.
6. `EventBilling`: Bill ID (`BIL-YYYY-NNN`), Event ID, Advance Deposit (50%), Halftime Payment (30%), Final Balance at Midnight, Security Deposit Refund / Deductions for Breakage.

### Operational Workflow
1. **Pax & Per-Plate Proposal:** Calculate automated contract values from agreed guest count and selected menu items.
2. **Menu Tasting & Sign-off:** Record client tasting preferences (e.g. Jain options, low spice) with client signature lock.
3. **Automated Kitchen Prep Sheet (BOM):** Converts menu selections and headcount into raw bulk purchase orders for wholesalers.
4. **Live Event Headcount & Extra Plate Logging:** On-site manager logs extra guest plates beyond guarantee with instant rate calculations.
5. **Night-of-Event Settlement:** Deduct advance deposits, calculate extra plates, assess cutlery breakages, and issue digital receipt on WhatsApp.
6. **Automated 8 AM Kitchen Digest (`cateringDailyDigest_`):** Briefs executive chef on tomorrow's events, ingredient arrivals, and staff rosters.

---

## 4. Product #26: AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

- **App ID:** `jewellery-order-tracker`
- **Slug / Directory:** `apps/jewellery-order-tracker/`
- **Business Category:** 02 Manufacturers, Traders & B2B Suppliers (Luxury Craft Division)
- **DM Keyword:** `JEWELLERY`
- **Kit Blueprint:** `inventory` / `approvals`
- **Target Buyer:** Custom jewellery designers, boutique goldsmith studios, diamond merchant ateliers, and bridal jewellery retailers.
- **Lead Evidence:** Boutique retail and jewellery leads in India (Zaveri Bazaar, Surat, Bangalore) and Dubai Gold Souk.

### Core Problem & Market Wedge
Jewellery studios lose lakhs to gold price volatility during production, customer disputes over making charges, discrepancies between estimated vs actual finished precious metal weights, and gemstone certification mix-ups.

### Database Schema
1. `CustomOrders`: Order ID (`JWL-YYYY-NNN`), Customer Name, Item Type (Bridal Necklace, Engagement Ring, Bangle Set, Earring Pair), Target Delivery Date, Locked Gold Rate per Gram (₹), Advance Paid, Order Stage (`CAD Design`, `Wax Model`, `Casting`, `Stone Setting`, `Polishing & Hallmarking`, `Ready for Delivery`).
2. `DesignApprovals`: Design ID (`DSN-NNN`), Order ID, 2D Render URL, 3D CAD File Link, Client WhatsApp Feedback, Approval Status (`Approved by Client`, `Revision Requested`).
3. `PreciousMetalsLedger`: Metal ID (`MTL-NNN`), Order ID, Metal Type (Yellow Gold, Rose Gold, Platinum, Silver), Karat Purity (14K, 18K, 22K), Estimated Weight (g), Actual Finished Gross Weight (g), Net Metal Weight (g), Melting Loss (g).
4. `Gemstones`: Stone ID (`STN-NNN`), Order ID, Stone Type (Natural Diamond, Lab Grown, Emerald, Ruby, Polki), Total Carats, Cut / Clarity / Color, Certificate Number (GIA, IGI, SGL), Verification Link.
5. `SettlementBilling`: Invoice ID (`INV-YYYY-NNN`), Order ID, Net Metal Cost (at locked rate), Stone Costs, Making Charges per Gram, 3% GST (Indian jewellery standard), Advance Deduction, Balance Due upon Delivery.

### Operational Workflow
1. **Design & Rate Lock:** Lock daily bullion rate upon order booking with minimum 50% advance deposit.
2. **3D CAD Client Review:** Share photorealistic 3D renders with client via 1-click WhatsApp approval link.
3. **Precision Workshop Weight Tracking:** Karigar (craftsman) logs gross, net, and stone weights with automated melting loss verification.
4. **Hallmark & Certification Radar:** Track BIS Hallmark laser engraving and third-party diamond lab certificates.
5. **Final Weigh-in & Digital Tax Invoice:** Transparently adjust bill based on exact gram weight delta and collect balance at counter.
6. **Automated 8 AM Karigar Digest (`jewelleryDailyDigest_`):** Briefs workshop head on promised delivery dates and impending hallmarking runs.

---

## 5. Product #27: AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker

- **App ID:** `construction-billing-tracker`
- **Slug / Directory:** `apps/construction-billing-tracker/`
- **Business Category:** 09 Interior Design, Construction & Architecture (Civil Engineering Division)
- **DM Keyword:** `MEASURE`
- **Kit Blueprint:** `services` / `approvals`
- **Target Buyer:** Civil contractors, infrastructure subcontractors, MEP (Mechanical/Electrical/Plumbing) vendors, and project management consultancies.
- **Lead Evidence:** 366 civil engineering companies in UAE LinkedIn leads, 230 construction companies in USA leads, and infrastructure contractors across India.

### Core Problem & Market Wedge
Contractors face cash flow starvation and dispute arbitrations because subcontractor site measurements are entered on scribbled paper notebooks, running account (RA) bills are delayed by weeks, and retention money deductions are incorrectly calculated.

### Database Schema
1. `SiteContracts`: Contract ID (`CNT-YYYY-NNN`), Project / Site Name, Principal Employer / Developer, Work Package (Excavation, RCC Structure, Brickwork, Plastering, Flooring, Waterproofing), Work Order Value (₹), Retention Rate (5%), Mobilization Advance Deducted (%).
2. `MeasurementBook`: MB Entry ID (`MB-NNN`), Contract ID, Item Description, Measurement Units (cum, sqm, rmt, mt), Dimensions (Number × Length × Breadth × Depth), Calculated Quantity, Site Engineer Name, Verification Status (`Draft`, `Checked by Consultant`, `Approved for Billing`).
3. `RunningAccountBills`: RA Bill ID (`RA-NNN`), Contract ID, Bill Period, Previous Cumulative Quantity, Current Period Quantity, Total Cumulative Quantity, Item Rate, Gross Bill Amount, Less: 5% Retention Money, Less: Mobilization Advance Recovery, Net Payable Amount, Bill Status (`Submitted`, `Certified`, `Paid`).
4. `SubcontractorLedger`: Subcontractor ID (`SUB-NNN`), Agency Name, Trade Specialization, Total Work Certified, Advance Paid, Retention Held, Net Balance Payable.
5. `SafetyQualityLogs`: Log ID (`SFT-NNN`), Contract ID, Log Date, Concrete Pour Cube Test Results (7d / 28d MPa), Safety Hazard Incident (`None`, `Minor`), Consultant Sign-off (`Certified`).

### Operational Workflow
1. **Work Order & Item Rate Master:** Record approved BOQ schedule of rates and retention deduction percentages.
2. **Digital Measurement Book (MB) Entry:** Site engineer records physical site measurements with automated volumetric formulas ($L \times B \times D$).
3. **RA Bill Generator:** Automatically pulls approved MB entries, computes cumulative progress, deducts 5% retention, and generates Interim Payment Certificates (IPC).
4. **Retention Money Settlement Radar:** Tracks defects liability period (DLP, typically 12 months) and triggers retention release alerts upon DLP completion.
5. **1-Click WhatsApp RA Bill Dispatch:** Sends certified payment statement to developer/client accounting in one tap.
6. **Automated 8 AM Site Briefing (`civilDailyDigest_`):** Briefs project director on overdue RA certifications and retention money aging.

---

## Summary Matrix of Products #23–#27

| Product # | Slug | Category | Keyword | Core Operational Wedge |
|---|---|---|---|---|
| **#23** | `legal-case-manager` | 11 Legal & Compliance | `LEGAL` | Court cause list diary, limitation period radar & legal fee notes |
| **#24** | `photo-studio-manager` | 12 Creative & Photography | `SHOOT` | Gear check-in/out, shot list, proofing lock & installment billing |
| **#25** | `catering-event-manager` | 10 Events & Catering | `CATERING` | Per-plate costing, menu tastings, kitchen prep BOM & Pax settlement |
| **#26** | `jewellery-order-tracker` | 02 Luxury Craft & Jewellery | `JEWELLERY` | Gold rate lock, CAD approvals, karat weights & hallmark certs |
| **#27** | `construction-billing-tracker` | 09 Civil Engineering | `MEASURE` | Digital Measurement Book (MB), RA bills & retention release radar |
