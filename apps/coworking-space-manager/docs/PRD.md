# Product Requirements Document (PRD) — AKcelerateHQ Coworking Space & Flexible Desk Booking Manager

**App ID:** `coworking-space-manager`  
**Product Name:** AKcelerateHQ Coworking Space & Flexible Desk Booking Manager  
**DM Keyword:** `COWORK`  
**Category:** `05 Real Estate & Property Consultants` (Flexible Workspaces & Business Centers)  
**Target Users:** Coworking space operators, shared office managers, startup incubators, flex desk hubs, and executive business centers.

---

## 1. Executive Summary & Market Problem

Coworking space operators and flexible workspace managers struggle with daily operational leaks:
1. **Meeting Room Double-Bookings:** Conference halls and 4-person podcast/meeting booths double-booked during investor pitches and team standups because bookings are taken over chat without live slot conflict detection.
2. **Uncollected Member Dues & Overage Disputes:** Companies use extra meeting room credits, printing sheets, and cafeteria items that never make it onto the monthly invoice, causing revenue leakage.
3. **Day Pass Walk-in Chaos:** Freelancers and remote workers walk in for day passes, pay via UPI, but receive no WiFi credentials voucher or formal GST tax invoice, leading to poor member onboarding.
4. **Unmonitored Desk Inventory & Vacancy:** Lack of real-time visibility into hot desk availability, dedicated desks, and private cabins leading to sub-optimal occupancy utilization.

---

## 2. Core Schemas & Data Model

1. **`DeskInventory`**:
   - `id`: `DSK-NNN` (Key)
   - `deskNumber`: String (e.g. `Hot Desk H-12`, `Dedicated Desk D-04`, `Private Cabin C-02 (4-Seater)`, `Boardroom B-1 (10-Seater)`)
   - `deskType`: `Hot Desk`, `Dedicated Desk`, `Private Cabin`, `Meeting Room`
   - `floorZone`: String (e.g. `Ground Floor Open Bay`, `1st Floor Quiet Zone`, `2nd Floor Executive Cabins`)
   - `dailyPassRate`: Number (₹)
   - `monthlyRetainerRate`: Number (₹)
   - `hourlyMeetingRate`: Number (₹)
   - `amenities`: String (e.g. `Ergonomic Chair, Dual Monitors, High-speed LAN, Whiteboard`)
   - `status`: `Available`, `Occupied / Reserved`, `Under Maintenance`

2. **`MemberCompanies`**:
   - `id`: `MBR-NNN` (Key)
   - `companyName`: String
   - `brandName`: String
   - `primaryContact`: String
   - `contactPhone`: String
   - `contactEmail`: String
   - `gstin`: String
   - `planType`: `Monthly Hot Desk`, `Dedicated Team Desk`, `Private Cabin Lease`, `Virtual Office`
   - `activeDesksCount`: Number
   - `securityDepositAmount`: Number (₹)
   - `joinDate`: YYYY-MM-DD
   - `status`: `Active Member`, `Under Notice`, `Alumni / Terminated`

3. **`DeskBookings`**:
   - `id`: `BKG-YYYY-MM-NNN` (Key)
   - `bookingDate`: YYYY-MM-DD
   - `memberId`: References `MemberCompanies.id`
   - `deskId`: References `DeskInventory.id`
   - `bookingType`: `Day Pass`, `Monthly Lease`, `Flex Desk`
   - `startTime`: String (e.g. `09:00`)
   - `endTime`: String (e.g. `18:00`)
   - `visitorName`: String
   - `paymentStatus`: `Paid via UPI`, `Billed to Monthly Ledger`, `Pending Payment`
   - `bookingStatus`: `Confirmed`, `Checked In`, `Completed`, `Cancelled`

4. **`MeetingRoomReservations`**:
   - `id`: `MTG-YYYY-MM-NNN` (Key)
   - `reservationDate`: YYYY-MM-DD
   - `deskId`: References `DeskInventory.id` (Meeting Room / Boardroom)
   - `memberId`: References `MemberCompanies.id`
   - `meetingTitle`: String
   - `timeSlot`: String (e.g. `10:00 - 11:30`)
   - `durationHours`: Number
   - `creditsUsed`: Number
   - `amountCharged`: Number (₹)
   - `status`: `Booked`, `In Progress`, `Completed`, `No-Show`

5. **`CoworkInvoices`**:
   - `id`: `INV-YYYY-MM-NNN` (Key)
   - `memberId`: References `MemberCompanies.id`
   - `billingMonth`: String (YYYY-MM)
   - `deskRentalAmount`: Number (₹)
   - `meetingRoomAddonAmount`: Number (₹)
   - `printingCafeteriaAmount`: Number (₹)
   - `subtotalAmount`: Number (₹)
   - `gstAmount`: Number (18% GST)
   - `grossTotalAmount`: Number (₹)
   - `paymentStatus`: `Generated`, `Dispatched`, `Paid in Full`, `Overdue`
   - `paymentDate`: YYYY-MM-DD

6. **`Users`**: System access roles.

---

## 3. Operational Workflows & Business Rules

1. **Live Conflict Checking:** Enforce non-overlapping reservation slots for meeting rooms and boardrooms on the same date.
2. **Member Monthly Billing Math:** Desk Rentals + Meeting Room Overages + Printing/Cafeteria + 18% statutory GST = Gross Total Invoice.
3. **Day Pass & Visitor Onboarding:** Issue WiFi guest credentials and track check-in time for casual drop-in members.
4. **1-Click WhatsApp Dispatches:**
   - Meeting Room Confirmation & WiFi Passcode
   - Monthly Member Dues Demand & UPI Payment Link
   - Visitor Check-in Welcome Note
5. **Automated 8 AM Coworking Desk Morning Digest (`coworkDailyDigest_`):**
   - Scheduled morning briefing tracking today's scheduled meeting room sessions, hot desk capacity %, and outstanding member invoice balances.
