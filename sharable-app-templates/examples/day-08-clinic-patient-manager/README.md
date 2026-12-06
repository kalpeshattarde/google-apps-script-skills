# Clinic Patient & Prescription Manager — Day 8 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Healthcare, Clinics, Medical Records, Prescriptions  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Clinic Patient & Prescription Manager](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🩺 Clinic Manager** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the clinic portal directly inside your sheet via **🩺 Menu → Open Clinic Portal**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself* or *Anyone within your organization*).

> **Health data: who can see it.** The server refuses every call unless the person runs the script as themselves (you, or an editor of the sheet using the in-sheet portal) or their Google account is listed in the Script Property `CLINIC_STAFF` (comma-separated emails). With *Anyone within your organization*, only the listed staff get in — everyone else in your domain sees a refusal. Keep the spreadsheet itself shared only with the clinic team. This template is a record-keeping aid: check your local health-data rules before storing real patient records in Google Sheets.

> **What the record holds.** Only what the clinician enters: an empty vital stays empty. BMI and blood-pressure categories are adult screening aids (WHO BMI cut-offs; ACC/AHA categories as tabulated by CDC — sources in `research/sources.md`) and are not shown for patients under 18 or without a recorded age. Quantities to dispense are calculated for OD/QD, BD/BID, TDS/TID, QDS/QID, HS and patterns like `1-0-1` or `1/2-0-1/2`; for anything else (SOS, every 8 hours, weekly…) the clinician enters the quantity. Nothing is sent to the patient.

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-08-clinic-patient-manager/
├── Code.gs             # Backend: auto-setup, EMR records, Rx issuance, vitals logging
├── ClinicService.gs    # Clinical logic: BMI, BP classification, dosage unit calculation
├── Index.html          # Responsive clinic portal: patient registry, consultation Rx pad, formulary
├── usersetup.html      # Operations manual & setup guide (clinical safety & data dictionary)
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for clinical math and dosing algorithms
│   └── test-clinic-math.mjs
└── README.md           # Documentation, schema reference & clinical guidelines
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these 4 tabs:

### `Patients`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Patient id from a counter under the script lock | `PT-0001` |
| B | `name` | Patient full name | `Arthur Dent` |
| C | `age` | Age in years | `38` |
| D | `gender` | Gender | `Male` |
| E | `phone` | Contact phone number | `+1 555-123-4567` |
| F | `email` | Contact email | `arthur@example.com` |
| G | `bloodGroup` | ABO & Rh blood type | `O+` |
| H | `allergies` | Known drug contraindications | `Penicillin` |
| I | `medicalHistory` | Chronic conditions | `Mild Asthma` |
| J | `createdAt` | Record creation timestamp | `2026-11-13T18:00:00.000Z` |

### `Visits`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Visit id from a counter under the script lock | `VST-0001` |
| B | `patientId` | Reference to `Patients.id` | `PT-0001` |
| C | `visitDate` | Date of examination | `2026-11-14` |
| D | `doctorName` | Attending physician | `Dr. Gregory House` |
| E | `chiefComplaint` | Primary presenting symptom | `Persistent cough and fever` |
| F | `bp` | Blood pressure reading (mmHg) | `125/82` |
| G | `pulse` | Heart rate (bpm) | `76` |
| H | `tempF` | Body temperature (°F) | `100.4` |
| I | `weightKg` | Body weight (kg) | `78` |
| J | `heightCm` | Body height (cm) | `178` |
| K | `bmi` | Calculated BMI | `24.6` |
| L | `diagnosis` | Clinical assessment | `Acute Bronchitis` |
| M | `prescriptionId` | Reference to `Prescriptions.id` (empty when no medicine was prescribed) | `RX-0001` |
| N | `followUpDate` | Scheduled review date | `2026-11-21` |
| O | `createdAt` | Encounter timestamp | `2026-11-13T18:05:00.000Z` |

### `Prescriptions`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Prescription id from a counter under the script lock | `RX-0001` |
| B | `patientId` | Reference to `Patients.id` | `PT-0001` |
| C | `visitId` | Reference to `Visits.id` | `VST-0001` |
| D | `date` | Date of issuance | `2026-11-14` |
| E | `doctorName` | Prescribing physician | `Dr. Gregory House` |
| F | `itemsJson` | Prescribed lines; `quantitySource` says whether the quantity was calculated or entered by the clinician | `[{"medicine":"Amoxicillin 500mg","dosage":"1-0-1","days":5,"totalQty":10,"quantitySource":"calculated"}]` |
| G | `advice` | Lifestyle & dietary advice | `Drink warm fluids` |
| H | `followUpDate` | Review date | `2026-11-21` |
| I | `createdAt` | Order timestamp | `2026-11-13T18:10:00.000Z` |

### `Medicines`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Formulary code | `MED-01` |
| B | `brandName` | Commercial trade name | `Amoxil` |
| C | `genericName` | Active pharmaceutical ingredient | `Amoxicillin` |
| D | `form` | Dosage form (Tablet, Capsule, Syrup) | `Capsule` |
| E | `strength` | Active strength | `500mg` |
| F | `defaultDosage` | Standard signature | `1-0-1` |
| G | `stock` | Current inventory count | `120` |
| H | `instructions` | Standard intake advice | `Take after food` |
