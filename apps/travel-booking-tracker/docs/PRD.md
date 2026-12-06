# Product Requirements Document (PRD)
## AKcelerateHQ Travel Enquiry & Booking Tracker

### 1. Executive Summary & Problem Statement
Boutique travel agencies, luxury tour operators, and destination management companies (DMCs) manage high-touch, customized holiday itineraries where every trip involves multiple moving parts:
1. Enquiries come in via WhatsApp, Instagram, or referrals and are tracked across notebooks, WhatsApp chats, and fragmented spreadsheets.
2. Building day-wise itinerary proposals with net vendor costs, agency margins, and tax (GST/TCS) is tedious and prone to manual pricing calculation errors.
3. Once a proposal is accepted, creating bookings and tracking staggered part-payment milestones (Advance token, mid-installment for voucher holds, final settlement before travel handover) causes frequent cash collection delays.
4. Collecting passenger identification documents (passports, Aadhaar, photographs, PAN cards for TCS) and tracking visa approvals is currently chased manually one by one.
5. Imminent departures risk missing supplier vouchers, unpaid hotel holds, or unverified passenger travel documents.

**AKcelerateHQ Travel Enquiry & Booking Tracker** solves this with a unified, lightweight, Google Sheets-native workspace that runs directly inside Google Workspace without external subscriptions or databases.

---

### 2. Personas & Roles
- **App Owner / Agency Principal**: Monitors top-level Gross Merchandise Value (GMV), collected revenue, balance receivables, overall gross profit margin, and upcoming departure counts.
- **Lead Travel Consultant / Tour Designer**: Creates holiday leads, builds detailed quotations with itemized net costs and margins, converts accepted quotes to bookings with 1 click, records payment receipts, and audits passenger document checklists.
- **Operations / Ticketing Specialist**: Coordinates hotel rooming vouchers, flight PNRs, private cab driver details, and visa application statuses.
- **Client / Traveller**: Receives polished, professional WhatsApp itinerary proposals, milestone payment reminders with agency bank/UPI details, and passenger document submission checklists.

---

### 3. Core Modules & Data Architecture
The system is built across 6 core domain entities in Google Sheets:

1. **`Enquiries` (`TRP-ENQ-XXX`)**:
   - Client name, phone, email, target destination/circuit.
   - Preferred travel date, duration (days), adult and child counts.
   - Estimated budget, trip style (`Honeymoon`, `Family Vacation`, `Group Tour`, `Corporate/MICE`), source, and special requests.
   - Status: `New`, `Quoted`, `Follow-up`, `Won`, `Lost`.

2. **`Quotations` (`QT-2026-XXX`)**:
   - Linked to `enquiryId`, itinerary title, destination circuit, travel dates.
   - Day-wise itinerary overview, hotel/resort names with meal plan (CP/MAP/AP), dedicated vehicle/cab details, inclusions, exclusions.
   - Financial breakdown: Net vendor cost, agency margin, selling price, GST/TCS tax (5%), total quoted price, per-adult price.
   - Status: `Draft`, `Sent`, `Accepted`, `Revised`, `Expired`.

3. **`Bookings` (`BKG-2026-XXX`)**:
   - Generated automatically upon quotation acceptance.
   - Total package price, advance required (30%), total collected, and balance due.
   - Booking status: `Confirmed`, `In Travel`, `Completed`, `Cancelled`.
   - Emergency contact numbers, lead consultant, and special travel notes.

4. **`Payments`**:
   - Milestone payment schedule (Stage 1: 30% advance deposit; Stage 2: 40% mid-payment for vouchers/visas; Stage 3: 30% final balance).
   - Milestone title, due date, amount due, amount paid, payment date, payment mode (UPI, NEFT/IMPS, Credit Card), transaction reference, and receipt notes.
   - Status: `Pending`, `Overdue`, `Paid`.
   - Recalculates booking `totalCollected` and `balanceDue` atomically inside `Db.withLock_`.

5. **`Travellers`**:
   - Individual passenger manifests linked to `bookingId`.
   - Full legal name, age, gender, ID type (Passport, Aadhaar), ID number, passport expiry date.
   - Visa status: `Not Required`, `Required - Pending`, `Applied`, `Approved`, `Rejected`.
   - Document verification status: `Pending`, `Submitted`, `Verified`.
   - Dietary preferences (Jain, Pure Veg, Non-Veg, Vegan) and notes.

6. **`Suppliers`**:
   - Vendor purchase commitments linked to `bookingId`.
   - Supplier type (`Hotel`, `Transport / Cab`, `Flight`, `Activity / Sightseeing`, `Visa Agent`, `Insurance`).
   - Supplier name, confirmation PNR / voucher reference, service date, cost amount, paid amount, and voucher status (`Requested`, `Confirmed`, `Issued`, `Cancelled`).

---

### 4. Automated Workflows & WhatsApp Integrations
1. **1-Click Proposal Generator**: High-converting WhatsApp holiday proposal draft highlighting day-wise plans, hotel categories, inclusions/exclusions, pricing, and booking validity deadline.
2. **1-Click Quote Acceptance**: Automatically transitions Quote to `Accepted`, Enquiry to `Won`, generates `BKG-2026-XXX` booking, provisions 3 milestone payment stages, and allocates passenger manifest slots.
3. **1-Click Payment Reminder**: Formatted WhatsApp message with booking code, milestone title, amount due, and travel agency bank/UPI transfer details.
4. **1-Click Document Reminder**: Formatted WhatsApp reminder itemizing passport validity requirements, photographs, Aadhaar, and PAN cards for each passenger on the booking.
5. **Daily 8 AM Operational Briefing**: Automated daily background briefing (`travelDailyDigest_`) briefing travel agents on departures in the next 7 days, urgent pending documents for imminent trips, and overdue milestone payments.
