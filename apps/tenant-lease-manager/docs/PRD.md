# PRD — AKcelerateHQ Rental Property & Tenant Lease Manager

**Product ID:** `tenant-lease-manager`  
**Category:** `05 Real Estate & Property Consultants`  
**Keyword:** `LEASE`  
**Target Buyer:** Residential landlords, commercial leasing agencies, property asset managers, co-living/PG operators, and real estate consultants.  
**Platform:** Google Apps Script V8 (2-file architecture: `src/Code.gs` + `src/Index.html`) reusing `shared/kit/core/`.

---

## 1. Problem Statement & Market Wedge

Property managers and multi-property landlords oversee books of 10 to 500+ rental units across residential, commercial, and co-living assets.

1. **Uncollected & Overdue Rent Bleed:** Landlords lose 5% to 15% of annual rental yields to delayed tenant rent transfers, forgotten late fees, and lack of systematic monthly rent demands.
2. **Security Deposit Disputes:** When tenants vacate, disputes erupt over paint deductions, structural damages, and unpaid utility bills because there is no transparent move-in/move-out escrow ledger.
3. **Lease Expiration Blackouts:** Missed 11-month lease expirations or commercial lock-in renewals leave properties vacant for months before tenant re-listing begins.
4. **Chaotic Maintenance Calls:** Plumbing leaks, electrical faults, and AC repairs arrive via frantic WhatsApp messages with zero accountability for repair costs or landlord vs tenant liability.

**The Wedge:** An executive Property Rental Cockpit with an automated monthly Rent Roll generator, 60d/30d lease expiration radar, 1-click WhatsApp payment receipts & overdue reminders, security deposit escrow tracking, and maintenance repair tickets.

---

## 2. Core Schemas

### 1. `Properties`
- `id`: Property Identifier (`PROP-NNN`)
- `propertyName`: Property / Building Name
- `unitNumber`: Unit / Flat / Shop No
- `propertyType`: `Residential Apartment`, `Commercial Office`, `Retail Shop`, `Warehouse / Industrial`, `Co-living / PG`
- `address`: Full Address / Location
- `ownerLandlord`: Owner / Landlord Name
- `ownerPhone`: Contact Phone
- `monthlyRent`: Expected Monthly Rent (₹)
- `maintenanceCharge`: Monthly Society Maintenance (₹)
- `securityDeposit`: Expected Security Deposit (₹)
- `furnishingStatus`: `Fully Furnished`, `Semi-Furnished`, `Bare Shell`
- `status`: `Vacant`, `Occupied`, `Under Maintenance`, `Notice Period`

### 2. `Leases`
- `id`: Lease Agreement Code (`LSE-YYYY-NNN`)
- `propertyId`: Foreign key to `Properties`
- `propertyName`: Property / Unit Name
- `tenantName`: Tenant Full Name / Corporate Entity
- `tenantPhone`: Tenant Phone (E.164 formatted for WhatsApp)
- `tenantEmail`: Tenant Email
- `tenantPanAadhaar`: PAN / ID Number
- `leaseStartDate`: Agreement Start Date (`YYYY-MM-DD`)
- `leaseEndDate`: Agreement Expiry Date (`YYYY-MM-DD`)
- `lockInMonths`: Minimum lock-in period
- `monthlyRent`: Agreed Base Rent (₹)
- `maintenanceDue`: Agreed Maintenance Amount (₹)
- `securityDepositHeld`: Deposit Collected (₹)
- `escalationPercent`: Annual Rent Escalation (% default 5%)
- `rentDueDay`: Monthly Due Day (e.g. 5th of every month)
- `leaseDocUrl`: Signed Agreement PDF Link
- `stage`: `Active In-Force`, `Expiring Soon`, `Notice Period`, `Renewed`, `Terminated`
- `notes`: Special covenants, parking spots, or pet rules
- v0.2.0: `lateFeePerDay` (₹, blank: none), `noticeDate`, `moveOutDate` (the day the keys come back), `previousLeaseId` / `renewedToId` (a renewal chain is one tenancy). Escalation, lock-in and late fee are blank (none) unless typed; the default term is 11 months to the day before (1 Dec → 31 Oct).

### 3. `RentRoll`
- `id`: Rent Invoice / Demand ID (`RNT-YYYY-MM-NNN`)
- `leaseId`: Foreign key to `Leases`
- `propertyId`: Property Code
- `tenantName`: Tenant Name
- `billingMonth`: Billing Cycle (`YYYY-MM`)
- `rentAmount`: Monthly Rent Due (₹)
- `maintenanceAmount`: Maintenance Amount Due (₹)
- `utilityAmount`: Electricity / Water / Utility Charges (₹)
- `lateFee`: Late payment penalty (₹)
- `totalDue`: Total Payable (`rent + maintenance + utility + lateFee`)
- `paidAmount`: Collected Amount (₹)
- `balanceDue`: Outstanding Amount (₹)
- `dueDate`: Due Date (`YYYY-MM-DD`)
- `paymentDate`: Date of Payment
- `paymentRef`: Transaction / UPI / Cheque Reference (of the last payment)
- `status`: `Pending`, `Part Paid`, `Overdue` (worked out from the due date), `Paid On-Time`, `Paid Late`, `Paid from Deposit`
- v0.2.0: `note` (pro rata days, escalated rent). One demand per lease per month the tenancy covers, pro rata for a part month, at the rent in force (escalation on every 12-month anniversary), due on the lease's day.

### 3b. `RentPayments` (v0.2.0)
- `id`: Receipt (`RCPT-YYYY-NNNN`)
- `rentId`, `leaseId`, `tenantName`, `billingMonth`
- `amount` (never more than the demand's balance), `paidOn` (today or earlier), `mode` (`UPI`, `Bank transfer`, `Cheque`, `Cash`, or `Deposit adjustment` at a settlement), `reference`, `recordedBy`

### 4. `Deposits`
- `id`: Deposit Ledger ID (`DEP-NNN`)
- `leaseId`: Foreign key to `Leases`
- `propertyId`: Property Code
- `tenantName`: Tenant Name
- `totalDepositReceived`: Initial Deposit Amount Held (₹)
- `deductionDamages`: Deductions for structural/painting repairs (₹)
- `deductionUnpaidRent`: Deductions for pending rent or utility bills (₹)
- `netRefundable`: Net Amount Refundable (₹)
- `refundDate`: Settlement Date
- `refundRef`: Payment Reference
- `status`: `Held in Escrow`, `Settlement In-Progress` (after the move-out), `Refunded & Closed`, `Adjusted & Closed` (nothing to refund)
- v0.2.0: `tenantStillOwes` (what the deposit did not cover), `settledOn`. Settled only after the move-out, once: the deposit pays the rent still due (from the rent roll, oldest month first), then the damages.

### 5. `MaintenanceRequests`
- `id`: Maintenance Ticket ID (`TKT-NNN`)
- `propertyId`: Property Code
- `tenantName`: Tenant Name
- `category`: `Plumbing`, `Electrical`, `HVAC / AC`, `Carpentry / Lock`, `Water Seepage`, `Pest Control`
- `description`: Issue Details
- `reportedDate`: Date Logged (`YYYY-MM-DD`)
- `vendorName`: Assigned Vendor / Technician
- `repairCost`: Total Repair Cost (₹)
- `borneBy`: `Landlord` or `Tenant`
- `status`: `Reported`, `Technician Assigned`, `In Progress`, `Resolved`

---

## 3. Key Automations & Workflows

0. **Lease Ends desk (v0.2.0, route `leaseends.board`):** every lease ending within 60 days (renew at the lease's own escalation, or take notice), every tenant past the end date with no renewal (holding over, billed month by month), every tenant moving out, and every deposit still held after a move-out; each with the rent still due, the tenant's repairs, the deposit and the expected refund or shortfall, and the next step. Renew starts the next term the day after the old one ends with the same deposit.

1. **Executive 8 AM Rental Briefing (`leaseDailyDigest_`):**
   - Morning script lock (`LEASE_RENTAL_DIGEST`) compiling:
     - Occupancy rate across portfolio
     - Total rent roll collected vs pending this month
     - Overdue rent demands requiring urgent follow-up
     - Impending lease expirations within 60 days
     - Open maintenance repair tickets
2. **1-Click WhatsApp Client Communications:**
   - Monthly Rent Demand Invoice Notice with due date and payment QR details
   - Overdue Rent Reminder with late fee breakdown
   - 60-Day Lease Expiration & Renewal Notice
   - Rent Payment Receipt Confirmation
   - Security Deposit Settlement & Refund Voucher
3. **Automated Rent Roll & Late Fee Math:**
   - $\text{Total Due} = \text{Rent} + \text{Maintenance} + \text{Utility} + \text{Late Fee}$
   - $\text{Balance Due} = \text{Total Due} - \text{Paid Amount}$
   - $\text{Net Refundable Deposit} = \text{Deposit Held} - (\text{Damages} + \text{Unpaid Dues})$
