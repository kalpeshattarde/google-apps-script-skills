# Product Requirements Document (PRD) — AKcelerateHQ Security Guard & Facility Staffing Manager

**App ID:** `security-staffing-manager`  
**Product Name:** AKcelerateHQ Security Guard & Facility Staffing Manager  
**DM Keyword:** `GUARD`  
**Category:** `07 Facilities, Operations & Security Services` (Security & Guard Force Operations Division)  
**Target Users:** Private security agencies (PSARA certified), bouncer and event protection companies, corporate facility security directors, and gated residential society security providers.

---

## 1. Executive Summary & Market Problem

Security guard staffing agencies and facility operations teams face acute operational and compliance vulnerabilities:
1. **Unannounced Guard Absenteeism & Post Gaps:** Guards failing to report to 12-hour night shifts at 20:00 without reliever replacement, leaving perimeter gates and boom barriers unattended and angering facility directors.
2. **Statutory PSARA & Weapon Licensing Compliance:** Agencies risk legal license cancellation if armed guards or unarmed personnel are deployed without verified PSARA training certificates, Aadhaar backgrounds, or firearm renewal records.
3. **Billing Reconciliation & Disputed Shift Muster Rolls:** Clients dispute monthly staffing invoices by claiming guards were absent on specific dates, leading to delayed payment settlements and cash flow distress.
4. **Unreported Security & Safety Incidents:** Trespassing attempts, visitor altercations, and offline CCTV cameras recorded on dog-eared paper logbooks that never reach the client property manager in time.

---

## 2. Core Schemas & Data Model

1. **`GuardProfiles`**:
   - `id`: `GRD-NNN` (Key)
   - `fullName`: String
   - `phone`: String
   - `aadhaarNo`: String
   - `psaraLicenseNumber`: String
   - `guardRole`: `Unarmed Guard`, `Armed Security Guard`, `Head Guard`, `Field Patrol Supervisor`, `Lady Guard`, `Bouncer`
   - `exServiceman`: String (`Yes`, `No`)
   - `uniformIssued`: String (`Full Kit Issued`, `Pending Boots`, `None`)
   - `dailyShiftRate`: Number (₹)
   - `status`: `Active On-Duty`, `On Leave`, `Relieved`, `Suspended`
   - `joinedDate`: YYYY-MM-DD

2. **`ClientSites`**:
   - `id`: `STE-NNN` (Key)
   - `clientName`: String
   - `siteName`: String
   - `siteAddress`: String
   - `contactPerson`: String
   - `contactPhone`: String
   - `contactEmail`: String
   - `requiredGuardsDay`: Number
   - `requiredGuardsNight`: Number
   - `shiftDurationHours`: Number (8 or 12 hours)
   - `billingRatePerGuardMonth`: Number (₹)
   - `contractStartDate`: YYYY-MM-DD
   - `contractEndDate`: YYYY-MM-DD
   - `status`: `Active Retainer`, `Under Renewal`, `Terminated`

3. **`DutyDeployments`**:
   - `id`: `DEP-YYYY-MM-NNN` (Key)
   - `deploymentDate`: YYYY-MM-DD
   - `siteId`: References `ClientSites.id`
   - `guardId`: References `GuardProfiles.id`
   - `shiftType`: `Day Shift (08:00 - 20:00)`, `Night Shift (20:00 - 08:00)`, `General 8h (09:00 - 17:00)`
   - `postLocation`: String (e.g. `Main Gate Boom Barrier`, `Visitor Reception`, `Basement Parking`, `Perimeter Patrol`)
   - `attendanceStatus`: `Present`, `Late`, `Absent / No-Show`, `Reliever Deployed`
   - `supervisorRemarks`: String

4. **`IncidentReports`**:
   - `id`: `INC-NNN` (Key)
   - `siteId`: References `ClientSites.id`
   - `reportedDate`: YYYY-MM-DD
   - `incidentType`: `Unauthorized Trespassing`, `Visitor Argument / Disturbance`, `CCTV System Offline`, `Fire Alarm Trigger`, `Gate Barrier Damage`, `Material Theft Attempt`
   - `severity`: `Low`, `Medium`, `High`, `Critical Emergency`
   - `incidentDetails`: String
   - `actionTaken`: String
   - `reportedByGuard`: String
   - `status`: `Reported`, `Investigated`, `Action Resolved`, `Escalated to Client`

5. **`MonthlyInvoices`**:
   - `id`: `INV-YYYY-MM-NNN` (Key)
   - `siteId`: References `ClientSites.id`
   - `billingMonth`: String (e.g. `2026-03`)
   - `totalShiftsBilled`: Number
   - `baseStaffingAmount`: Number (₹)
   - `overtimeAmount`: Number (₹)
   - `gstAmount`: Number (18% GST)
   - `grossInvoiceAmount`: Number (₹)
   - `paymentStatus`: `Generated`, `Submitted to Client`, `Paid in Full`, `Overdue`
   - `paymentDate`: YYYY-MM-DD

6. **`Users`**: System access roles.

---

## 3. Operational Workflows & Business Rules

1. **Guard Enrolment & Compliance Verification:**
   - Enforce Aadhaar and PSARA verification status before guards can be assigned to active client site posts.
2. **Shift Roster & Deployment Scheduling:**
   - Allocate guards across Day (12h), Night (12h), and General (8h) posts.
   - Attendance tracking flags `Absent / No-Show` and requires a `Reliever Deployed` to maintain contract post headcount.
3. **Real-time Incident Logging & Client Escalation:**
   - Logs security incidents by severity (`Low`, `Medium`, `High`, `Critical Emergency`). Critical incidents trigger immediate WhatsApp notice to the client facility manager.
4. **Monthly Staffing Invoice Math:**
   - Shifts Billed × Per-Shift Rate + Overtime + 18% statutory GST = Gross Invoice Amount.
5. **1-Click WhatsApp Client Communications:**
   - Daily Duty Muster Roll to Client Property Manager
   - Critical Incident Alert Notice
   - Shift Deployment Schedule to Guard
   - Monthly Staffing Billing Statement
6. **Executive Daily Security Briefing (`guardDailyDigest_`):**
   - Scheduled 8 AM morning briefing logging active guard deployments, open post vacancies, and unresolved incidents.
