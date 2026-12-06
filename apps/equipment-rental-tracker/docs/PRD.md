# Product Requirements Document (PRD) — AKcelerateHQ Equipment & Tool Rental Tracker

**Product ID:** `equipment-rental-tracker`  
**Product Name:** AKcelerateHQ Equipment & Tool Rental Tracker  
**Target Niche:** Heavy Machinery Rental, Construction Equipment Hire, Power Tools & Scaffolding Rental, AV & Event Equipment Hire (`b2b`)  
**Keyword:** `RENTAL`  
**Brand Accent:** `#0284c7` (Industrial Teal & Safety Amber / Slate: `linear-gradient(135deg, #0284c7 0%, #0369a1 50%, #0f172a 100%)`)

---

## 1. Executive Summary & Problem Statement

Equipment and tool hire businesses, construction plant rental yards, and event staging operators face critical daily operational bottlenecks:
1. **Double Booking & Lost Equipment Visibility**: Without a real-time fleet availability board, high-value assets (excavators, generators, scaffolding, boom lifts) are double-booked or sit untracked on distant contractor sites.
2. **Deposit Leakage & Late Return Penalties**: Equipment returned late or with unreported damages frequently bypasses inspection checklists, leading to uncollected overtime penalties and costly repair expenses absorbed by the yard.
3. **Complex Billing Adjustments**: Manual invoicing struggling with security deposit offsets, hourly/daily tier rates, GST taxation, and fuel/damage surcharges leads to invoice disputes with contractors.
4. **Disorganized Maintenance Tracking**: Servicing schedules and preventative maintenance logs slip through the cracks, causing unexpected on-site equipment breakdowns and liability issues.

**AKcelerateHQ Equipment & Tool Rental Tracker** provides a Google Workspace-native command center:
- Interactive Fleet Availability Board tracking unit status (`Available`, `On Rent`, `Under Maintenance`, `Retired`).
- Rental contract lifecycle management (`RC-2026-001`) with automatic equipment locking and return due reminders.
- Digital return inspections assessing machine condition, computing late fees, and routing damaged units straight to maintenance.
- Tax invoicing (`INV-2026-001`) with security deposit deduction, 18% GST calculation, and 1-click WhatsApp customer dispatch/settlement alerts.

---

## 2. Key Personas & Roles

1. **Yard Operations Director / Owner (Admin)**: Full control over fleet asset registration, pricing tiers, billing ledger, team permissions, and operational digests.
2. **Rental Yard Manager / Dispatch Supervisor (Editor)**: Customer onboarding, contract dispatching, equipment status updates, return inspections, and invoice generation.
3. **Site Technician / Driver (Viewer)**: Read-only access to equipment availability and assigned contract dispatches.

---

## 3. Data Architecture (Spreadsheet Tables)

1. **`Equipment`**: Machinery and power tools registry.
   - Keys: `id` (`EQ-001`), `name`, `category`, `serialNumber`, `dailyRate`, `weeklyRate`, `securityDeposit`, `status` (`Available`, `On Rent`, `Under Maintenance`, `Retired`), `location`, `currentRentalId`, `totalRentals`, `notes`, `createdAt`, `updatedAt`.
2. **`Customers`**: Contractors, builders, and corporate clients.
   - Keys: `id` (`CUST-001`), `name`, `company`, `phone`, `email`, `gstin`, `address`, `idProof`, `notes`, `totalRentals`, `createdAt`, `updatedAt`.
3. **`Rentals`**: Rental agreements and contract records.
   - Keys: `id` (`RC-2026-001`), `contractNumber`, `equipmentId`, `equipmentName`, `customerId`, `customerName`, `customerPhone`, `startDate`, `expectedReturnDate`, `actualReturnDate`, `dailyRate`, `depositAmount`, `status` (`Active`, `Returned`, `Overdue`, `Cancelled`), `siteLocation`, `notes`, `createdAt`, `updatedAt`.
4. **`Invoices`**: Tax billing and deposit settlement records.
   - Keys: `id` (`INV-2026-001`), `rentalId`, `customerId`, `customerName`, `customerPhone`, `subtotal`, `taxAmount`, `damageFee`, `lateFee`, `depositDeduction`, `totalAmount`, `status` (`Draft`, `Paid`, `Partially Paid`, `Cancelled`), `paymentMode`, `issuedDate`, `notes`, `createdAt`, `updatedAt`.
5. **`MaintenanceLogs`**: Yard repair and maintenance log.
   - Keys: `id` (`MNT-001`), `equipmentId`, `equipmentName`, `type` (`Routine Service`, `Repair`, `Safety Inspection`, `Damage Restoration`), `status` (`Scheduled`, `In Progress`, `Completed`), `cost`, `performedBy`, `date`, `notes`, `createdAt`, `updatedAt`.
