# Sharable Google Apps Script Business App Templates

A production-grade architecture and development toolkit for building, testing, and distributing self-contained Google Apps Script business applications shared via 1-click **"Make a copy"** links.

---

## 1. Why Sharable Templates?

Traditional Google Apps Script deployment often frustrates end users and developers alike:
- Standalone scripts require tedious manual sheet linking, manual permissions setups, and script ID copying.
- Web app URLs suffer from Google's multi-account 404 session conflict (*"Sorry, unable to open the file at present"*).
- Updating code frequently breaks existing deployment URLs or leaks shared data across different organizations.

**The Sharable Template Architecture solves all of this:**
1. **1-Click Copying**: A single link (`https://docs.google.com/spreadsheets/d/<ID>/copy`) copies the Google Sheet and its bound Apps Script backend together into the user's private Google Drive.
2. **⚡ 1-Click Master Auto-Setup**: Creates all required tabs, formats headers, sets column widths, configures properties, and provisions Drive folders in one click.
3. **Multi-Account Session Defense**: Runs natively inside Google Sheets via an in-sheet modal dialog (zero cookie clash) or as a canonical Web App.
4. **Embedded In-App Guide (`usersetup.html`)**: Interactive visual guide, operations manual, and pre-flight health checklist embedded right inside the app.
5. **Zero Data Leakage**: Users get their own private spreadsheet and run under their own Google execution quotas.

---

## 2. Directory Layout

```text
sharable-app-templates/
├── README.md                                # This architecture and operations guide
├── core/                                    # Reusable backend core modules
│   ├── AppBootstrapper.gs                   # Dynamic ID discovery, copy detection & tab provisioning
│   ├── SessionGuard.gs                      # Multi-account link generator & modal UI launcher
│   ├── SkillPanel.gs                        # In-sheet Skills Command Center
│   └── SkillPanel.html                      # Skills Command Center UI dialog
├── boilerplate/                             # Starter template for any new shareable app
│   ├── Code.gs                              # Main backend (doGet, doPost, onOpen menu, auto-setup, CRUD)
│   ├── Index.html                           # Dual-mode responsive UI (runs as in-sheet modal or Web App)
│   ├── usersetup.html                       # In-app visual operations manual & setup walkthrough
│   ├── appsscript.json                      # Least-privilege manifest
│   ├── .clasp.json.example                  # Clasp configuration template
│   ├── .claspignore                         # Clasp ignore filter
│   └── README.md                            # Template documentation & user setup guide
├── examples/                                # The 10-Day Sharable Business App Suite
│   ├── day-01-invoice-tracker/              # Day 1: Freelance Invoice Studio & GST Billing
│   ├── day-02-expense-tracker/              # Day 2: Business Expense & Reimbursement Tracker
│   ├── day-03-client-vault-locker/          # Day 3: Client Vault & Encrypted Document Locker
│   ├── day-04-qr-attendance-kiosk/          # Day 4: QR Attendance Kiosk & Event Check-in
│   ├── day-05-coaching-academy-hub/         # Day 5: Coaching Academy & Student Hub
│   ├── day-06-gst-invoicing-quote-to-cash/  # Day 6: GST Invoicing & Quote-to-Cash Engine
│   ├── day-07-appointment-booking/          # Day 7: Appointment Booking & Slot Scheduling
│   ├── day-08-clinic-patient-manager/       # Day 8: Clinic Patient & Digital Prescription Manager
│   ├── day-09-property-lead-tracker/        # Day 9: Real Estate CRM & Inventory Site-Visit Tracker
│   └── day-10-helpdesk-sla-portal/          # Day 10: Customer Support SLA Helpdesk & Ticket Portal
└── tools/
    ├── create-sharable-app.mjs              # CLI tool to scaffold new templates in 1 command
    └── share-link.mjs                       # CLI tool to format /copy links and update documentation
```

---

## 3. Quick Start: Scaffolding a New Business App Template

List all 10 verified business app templates:

```bash
node sharable-app-templates/tools/create-sharable-app.mjs --list-days
```

Instantiate directly from any verified Day template (e.g., Day 10 SLA Helpdesk):

```bash
node sharable-app-templates/tools/create-sharable-app.mjs --from-day 10 --name "Acme IT Support" --out ./acme-support
```

Or scaffold a blank starter from core boilerplate:

```bash
node sharable-app-templates/tools/create-sharable-app.mjs --name "Vendor Portal" --category "Operations"
```

This creates an isolated project directory equipped with `Code.gs`, `Index.html`, `usersetup.html`, `appsscript.json`, `.clasp.json.example`, `.claspignore`, and `README.md` (plus domain math services and tests when scaffolding `--from-day`).

---

## 4. The 3-Step Lifecycle of a Sharable Template

### Step 1: Create the Master Template Sheet
From inside your new template project directory, use Google Clasp to create the container-bound spreadsheet:

```bash
cd sharable-app-templates/templates/expense-tracker
clasp create --type sheets --title "Expense Tracker — Template" --rootDir .
clasp push
```

### Step 2: Share as View-Only
In Google Drive:
1. Open the created Google Sheet.
2. Click **Share** → General Access: **Anyone with the link** → **Viewer**.
3. *Important:* Do not populate your own sensitive data in this master template.

### Step 3: Generate the Public Copy Link
Format the URL as:
```text
https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/copy
```
Or use the helper tool:
```bash
node sharable-app-templates/tools/share-link.mjs set-id --dir . --id <SPREADSHEET_ID>
```

---

## 5. The 10-Day Sharable Business App Suite Matrix

Every example is a complete, self-bootstrapping, production-ready application with pure mathematical engines, atomic locking, container-bound menu controllers, and responsive UIs:

| Day | App Template | Domain & Problem Solved | Mathematical Engine | Concurrency & Security | Primary Tables | Documentation & Mockup |
|---|---|---|---|---|---|---|
| **01** | [Invoice Tracker](examples/day-01-invoice-tracker/README.md) | Freelance billing, Indian GST & TDS | Intra/Inter-state CGST/SGST/IGST, LUT zero-rating, TDS 194J/194C | Dynamic ID discovery, Script Properties isolation | `Invoices`, `Clients`, `Settings` | [README](examples/day-01-invoice-tracker/README.md) · [Mockup](../mockups/business/payment-tracker.html) |
| **02** | [Expense Tracker](examples/day-02-expense-tracker/README.md) | Business expense reimbursement & GST ITC | GST 2.0 multi-slab math, Sec 17(5) ITC blocked evaluation, pacing meters | Script lock on batch claim submission, employee isolation | `Expenses`, `Categories`, `Budgets` | [README](examples/day-02-expense-tracker/README.md) · [Mockup](../mockups/business/inventory-management.html) |
| **03** | [Client Vault Locker](examples/day-03-client-vault-locker/README.md) | Secure credential & document storage | AES-256 PBKDF2 vault encryption, ephemeral zero-knowledge session keys | Tamper-proof HMAC audit trails, auto-lock timeouts | `VaultItems`, `AccessAudit`, `Tags` | [README](examples/day-03-client-vault-locker/README.md) · [Mockup](../mockups/business/encrypted-vault.html) |
| **04** | [QR Attendance Kiosk](examples/day-04-qr-attendance-kiosk/README.md) | Contactless check-in & event scanning | Tokenized dynamic QR generation, timestamp rounding & late thresholds | In-sheet kiosk modal, camera stream auto-stop | `Attendees`, `CheckIns`, `Sessions` | [README](examples/day-04-qr-attendance-kiosk/README.md) · [Mockup](../mockups/business/qr-attendance.html) |
| **05** | [Coaching Academy Hub](examples/day-05-coaching-academy-hub/README.md) | Student admissions, batches & fee plans | Instalment distribution, GST fee calculators, payment reconciliation | Concurrency lock on seat assignment, student roll numbers | `Students`, `Batches`, `Instalments` | [README](examples/day-05-coaching-academy-hub/README.md) · [Mockup](../mockups/business/coaching-management.html) |
| **06** | [GST Quote-to-Cash](examples/day-06-gst-invoicing-quote-to-cash/README.md) | B2B quote generation & receivables aging | Full quote-to-cash pipeline math, aging bucket analysis (0-30, 31-60, 60+) | Active-user authorization, transactional status lock | `Quotes`, `Invoices`, `Receipts` | [README](examples/day-06-gst-invoicing-quote-to-cash/README.md) · [Mockup](../mockups/business/invoice-quote-to-cash.html) |
| **07** | [Appointment Booking](examples/day-07-appointment-booking/README.md) | Self-service scheduling & calendar sync | Pure slot generator: break buffers, operating windows, interval overlaps | `LockService.getScriptLock(10000)` anti-double-booking guard | `Appointments`, `Slots`, `Services` | [README](examples/day-07-appointment-booking/README.md) · [Mockup](../mockups/business/appointment-booking.html) |
| **08** | [Clinic Patient Manager](examples/day-08-clinic-patient-manager/README.md) | Clinical consultation & EMR prescriptions | BMI calculation (WHO adult criteria), BP staging (AHA/ACC 2017), dosage parser | Script lock on visit/prescription append, doctor authentication | `Patients`, `Visits`, `Prescriptions`, `Medicines` | [README](examples/day-08-clinic-patient-manager/README.md) · [Mockup](../mockups/business/clinic-patient-manager.html) |
| **09** | [Property Lead Tracker](examples/day-09-property-lead-tracker/README.md) | Real estate CRM & inventory reservation | Commission calculation splits, integer subunit currency math | Anti-double-tokening unit reservation lock (`Available` -> `Under Token`) | `Leads`, `Properties`, `Visits`, `Tokens` | [README](examples/day-09-property-lead-tracker/README.md) · [Mockup](../mockups/business/property-lead-tracker.html) |
| **10** | [Support SLA Helpdesk](examples/day-10-helpdesk-sla-portal/README.md) | Multi-tier ticketing & SLA breach tracking | Pure business-hours SLA engine (09:00-18:00, Mon-Fri) with overnight/weekend rollover | Script lock on ticket numbering (`TKT-YYYY-XXXX`), internal note toggle | `Tickets`, `Messages`, `Agents`, `Categories` | [README](examples/day-10-helpdesk-sla-portal/README.md) · [Mockup](../mockups/business/helpdesk-sla-portal.html) |

---

## 6. Testing & Quality Verification

Run unit tests verifying pure math engines, copy URL formatting, and template integrity:

```bash
node --test "sharable-app-templates/examples/*/tests/*.mjs"
node --test "tests/sharable-templates.test.mjs"
```

