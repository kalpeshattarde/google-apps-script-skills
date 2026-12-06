# Product Requirements Document (PRD) — AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker

**App ID:** `solar-installation-tracker`  
**Product Name:** AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker  
**DM Keyword:** `SOLAR`  
**Category:** `02 Manufacturers, Traders & B2B Suppliers` (Energy, CleanTech & Engineering Services)  
**Target Users:** Solar EPC contractors, rooftop solar installers (PM Surya Ghar: Muft Bijli Yojana & commercial rooftop projects), solar operations & maintenance (O&M) teams, and renewable energy consultancies.

---

## 1. Executive Summary & Market Problem

Solar EPC contractors and rooftop installers across India, UAE, and the USA face operational friction across multi-stage project delivery and recurring AMC maintenance:
1. **DISCOM Net Metering Bottlenecks:** Tracking paper applications, sanction approvals, CEIG/DISCOM joint site inspection dates, and bi-directional net meter synchronization across dozens of customers without missed deadlines.
2. **Equipment Serial Traceability & Warranty Gaps:** Matching individual Tier-1 PV module barcodes and on-grid inverter serial numbers for 25-year performance warranties and 10-year inverter replacement claims.
3. **Government Subsidy Claim Delays:** Managing customer rooftop surveys, sanction load documents, and national portal installation certifications needed for fast subsidy disbursement (e.g. PM Surya Ghar).
4. **AMC Maintenance Churn & Performance Loss:** Solar plants lose up to 30% generation efficiency from dust and soiling if quarterly cleaning cycles and earthing pit resistance tests (< 5 Ohms) are neglected.

---

## 2. Core Schemas & Data Model

1. **`Projects`**:
   - `id`: `SLR-YYYY-NNN`
   - `customerName`: String
   - `phone`: String
   - `email`: String
   - `siteAddress`: String
   - `plantCapacityKw`: Number (e.g. 5, 10, 50 kW)
   - `plantType`: `Residential Rooftop`, `Commercial Rooftop`, `Industrial Ground Mount`, `Agricultural Solar Pump`
   - `roofAreaSqft`: Number
   - `sanctionLoadKw`: Number
   - `phase`: `Single Phase (230V)`, `Three Phase (415V)`
   - `totalCost`: Number (₹)
   - `subsidyAmount`: Number (₹)
   - `netCustomerCost`: Number (₹)
   - `stage`: `Survey & Design` → `Net Metering Application` → `Structure & Module Installation` → `Inverter & Electrical Wiring` → `DISCOM Inspection & Meter Sync` → `Commissioned & Handed Over`
   - `createdDate`: YYYY-MM-DD

2. **`NetMetering`**:
   - `id`: `NM-NNN`
   - `projectId`: References `Projects.id`
   - `discomName`: String (e.g. Tata Power, Adani Electricity, MSEDCL, BESCOM, UHBVN)
   - `consumerNumber`: String (Consumer CA / Account ID)
   - `applicationNumber`: String
   - `feasibilityStatus`: `Applied`, `Sanction Approved`, `Work Completion Submitted`, `Joint Inspection Scheduled`, `Net Meter Installed & Synchronized`
   - `netMeterSerialNo`: String
   - `syncDate`: YYYY-MM-DD

3. **`EquipmentBOM`**:
   - `id`: `EQP-NNN`
   - `projectId`: References `Projects.id`
   - `category`: `Solar PV Modules`, `Solar On-Grid Inverter`, `Mounting Structure`, `ACDB / DCDB Box`, `Lightning Arrestor & Earthing`
   - `makeBrand`: String (e.g. Waaree, Vikram Solar, Tata Solar, Sungrow, Growatt, Havells)
   - `modelRating`: String (e.g. 550W Bifacial Mono PERC, 10kW 3-Phase Inverter)
   - `serialNumber`: String (Barcode / Serial ID)
   - `quantity`: Number
   - `warrantyYears`: Number

4. **`AMCContracts`**:
   - `id`: `AMC-YYYY-NNN`
   - `projectId`: References `Projects.id`
   - `contractYears`: Number (1, 3, 5 years)
   - `annualFee`: Number (₹)
   - `cleaningFrequency`: `Monthly`, `Quarterly`, `Bi-Monthly`
   - `nextScheduledDate`: YYYY-MM-DD
   - `contractStatus`: `Active`, `Expired`, `Pending Renewal`

5. **`MaintenanceVisits`**:
   - `id`: `VST-NNN`
   - `amcId`: References `AMCContracts.id`
   - `projectId`: References `Projects.id`
   - `visitDate`: YYYY-MM-DD
   - `technicianName`: String
   - `taskType`: `Quarterly Panel Cleaning & Washing`, `Inverter Diagnostic & Heatsink Check`, `DC String Voltage & Current Test`, `Earthing Pit Resistance Test`
   - `earthingResistanceOhms`: Number (acceptable < 5.0 Ohms)
   - `unitsGeneratedMtdKwh`: Number
   - `observations`: String
   - `status`: `Scheduled`, `Completed`, `Issues Flagged`

6. **`Users`**: Standard admin/viewer access role management.

---

## 3. Operational Workflows & Business Rules

1. **Solar Project Intake & Sizing Math:**
   - 1 kW solar plant requires approx 100 sq ft shadow-free rooftop area and generates approx 4 to 4.5 units (kWh) per day.
   - Net customer investment = Total Project Cost - Approved Government Subsidy.
2. **DISCOM Net Metering Milestone Gates:**
   - Plant commissioning cannot be finalized until DISCOM bi-directional net meter synchronization is recorded with meter serial number and synchronization date.
3. **Equipment Serial Traceability:**
   - Every primary inverter and major PV module batch is logged with serial number for manufacturer warranty verification.
4. **Preventive AMC Maintenance Lifecycles:**
   - Automatically schedules next quarterly service upon recording completed maintenance visit.
   - Earthing resistance test alerts technician if value exceeds 5.0 Ohms (safety hazard for lightning protection).
5. **1-Click WhatsApp Client Communications:**
   - Site Feasibility & Capacity Proposal
   - DISCOM Net Metering Application Update
   - Plant Commissioned & Grid Synchronization Notice
   - AMC Preventive Maintenance & Generation Report
6. **Executive Daily Digest (`solarDailyDigest_`):**
   - Scheduled 8 AM morning briefing logging active installations, pending DISCOM inspections, and upcoming AMC maintenance visits.
