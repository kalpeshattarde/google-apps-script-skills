# Product Requirements Document (PRD) — AKcelerateHQ Clinic & Patient Appointment Manager

**Product ID:** `clinic-patient-manager`  
**Product Name:** AKcelerateHQ Clinic & Patient Appointment Manager  
**Target Niche:** Outpatient Clinics, Polyclinics, Doctors' Chambers & Wellness Centers (`wellness`)  
**Keyword:** `PATIENT`  
**Brand Accent:** `#0891b2` (Clinical Teal / Cyan 600 with Deep Navy / Cyan Gradient)

---

## 1. Executive Summary & Problem Statement

Small-to-medium outpatient clinics, polyclinics, and doctors' chambers face severe daily operational bottlenecks:
1. **Chaotic Waiting Rooms & Clashing Schedules**: Walk-in patients clash with scheduled appointments without clear token queue numbering, leading to impatient patients and overcrowded waiting halls.
2. **Scattered Patient History**: Medical background, known drug allergies, chronic ailments (diabetes, hypertension), and past visit histories are buried across paper files or lost entirely.
3. **Unrecorded Clinical Vitals & Prescriptions**: Doctors scribble paper prescriptions that get misplaced, making longitudinal care tracking and chronic disease management nearly impossible.
4. **Billing & Fee Leakage**: Consultation fee collections, walk-in receipts, and digital payment reconciliations are handled manually on paper pads without audit trails.
5. **Missed Lab & Review Follow-Ups**: Patients advised to return after 7 days for test report analysis fall through the cracks, resulting in poor health outcomes and lost clinic revenue.

AKcelerateHQ Clinic & Patient Appointment Manager solves these problems by providing an elegant, spreadsheet-backed clinical operating system built directly on Google Workspace.

---

## 2. User Personas & Roles

- **Clinic Medical Director / Practice Owner (`admin`)**:
  - Full operational and financial visibility: today's collections, patient footfall, and doctor utilization.
  - Manages doctor rosters, department specializations, and standard consultation fees.
  - Configures clinic branding, operating hours, and user permissions.
- **Clinic Receptionist / OPD Desk Coordinator (`editor`)**:
  - Manages the live OPD waiting queue and advances appointment statuses (`Scheduled` → `Checked In` → `In Consultation` → `Completed`).
  - Registers new patients, updating medical alerts, chronic conditions, and emergency contacts.
  - Books outpatient visits and issues automated daily doctor token numbers.
  - Collects consultation fees, logs payment methods (UPI, Cash, Card, Net Banking), and shares WhatsApp receipts.
- **Consulting Doctor / Medical Specialist (`editor` or `viewer`)**:
  - Views the active patient queue for their assigned chamber.
  - Records clinical consultation notes: vitals (BP, Pulse, Temp, SpO2, Weight), diagnosis summary, Rx medications, and ordered lab tests.
  - Generates 1-click WhatsApp digital prescription summaries and sets 7-day review dates.

---

## 3. Core Functional Requirements

### 3.1 Clinic & OPD Dashboard Radar
- **6 Real-Time KPIs**:
  1. Today's Appointments count
  2. Waiting Room Queue count
  3. In Consultation count
  4. Completed Today count
  5. Today's Collections (₹)
  6. 7-Day Follow-ups Due count
- **Live OPD Queue Feed**: Shows real-time token numbers, patient names, assigned doctors, chamber numbers, scheduled times, and instant status advance buttons.
- **Follow-up Alert Radar**: Surfaces patients due for clinical review within the next 7 days with 1-click WhatsApp reminder actions.

### 3.2 Patient Directory & Medical History
- Unique patient identifiers (`PAT-001`, `PAT-002`, etc.).
- Comprehensive health profile: date of birth, gender, blood group (A+, B+, AB+, O+, etc.), known drug/food allergies, chronic health conditions, and emergency contact details.
- Full visit and consultation timeline view for continuity of care.

### 3.3 Doctor Roster & Schedules
- Profiles: Doctor name, department/specialization (General Medicine, Cardiology, Pediatrics, Orthopedics, Dermatology, Gynecology, Dental, ENT), standard consultation fee, room/chamber number, active status, and weekly OPD schedule days.

### 3.4 Appointment Booking & Daily Token Allocation
- Outpatient appointment bookings (`APT-2026-XXX`) mapped to patient and doctor.
- Automated daily token generation (`Token #1`, `Token #2`) per doctor and date.
- Real-time status lifecycle: `Scheduled` → `Checked In` → `In Consultation` → `Completed` (or `Cancelled`).
- **1-Click WhatsApp Appointment Confirmation**: Drafts polite appointment details with token number, scheduled time, chamber number, and clinic address.

### 3.5 Clinical Consultations, Vitals & Prescriptions
- Record vital statistics:
  - Blood Pressure (systolic/diastolic mmHg)
  - Pulse Rate (bpm)
  - Temperature (°F)
  - Oxygen SpO2 (%)
  - Body Weight (kg)
- Clinical documentation: Chief complaints, clinical diagnosis summary, prescribed medications (Rx) with dosage, frequency, and duration, ordered lab investigations, and follow-up review date.
- **1-Click WhatsApp Digital Prescription**: Prepares a formatted prescription summary ready to share directly with the patient.

### 3.6 OPD Billing & Receipt Ledger
- Outpatient billing records (`BILL-2026-XXX`) linked to appointment and patient.
- Line items: Doctor consultation fees, procedure/dressing fees, and medication charges.
- Payment mode capture: UPI, Cash, Credit/Debit Card, Net Banking with transaction reference.
- **1-Click WhatsApp Payment Receipt**: Itemized receipt text draft ready to send to patient with 1 click.

### 3.7 7-Day Follow-Up Radar & Reminders
- Dynamic query of patients with recommended review dates within the next 7 days.
- **1-Click WhatsApp Follow-Up Reminder**: Caring reminder message prompting the patient to book their doctor review or share their diagnostic lab results.

### 3.8 Automated Daily Operations Digest (`clinicDailyDigest_`)
- 8 AM scheduled morning briefing trigger.
- Protected by Apps Script lock and `LEASE_CLINIC_DIGEST` lease to prevent duplicate sends.
- Summarizes scheduled appointments, doctor availability, pending follow-ups, and projected revenue.

---

## 4. Non-Functional & Security Requirements

- **Strict Google Apps Script V8 Compatibility**: Runs within spreadsheet container boundaries.
- **Zero External Runtime Dependencies**: Standalone HTML5/CSS3/Vanilla JS frontend with in-memory offline mock preview.
- **Role-Based Access Control**: `_Users` sheet validation with `admin`, `editor`, and `viewer` tiers.
- **Data Integrity & Concurrency**: Script lock protected sequence generation (`SEQ_PATIENT`, `SEQ_APPOINTMENT`, `SEQ_CONSULTATION`, `SEQ_BILLING`).
- **XSS & Injection Protection**: Strict HTML escaping on all patient-submitted and doctor-submitted inputs.
- **Design System & Styling**: Multi-stop clinical cyan/teal gradients (`#0891b2`), glassmorphic navigation header, color-coded KPI indicator strips, card elevation lifts, and high-contrast accessible typography.
