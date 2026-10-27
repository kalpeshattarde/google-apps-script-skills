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
├── README.md                      # This architecture and operations guide
├── core/                          # Reusable backend core modules
│   ├── AppBootstrapper.gs         # Dynamic ID discovery, copy detection & tab provisioning
│   └── SessionGuard.gs            # Multi-account link generator & modal UI launcher
├── boilerplate/                   # Starter template for any new shareable app
│   ├── Code.gs                    # Main backend (doGet, doPost, onOpen menu, auto-setup, CRUD)
│   ├── Index.html                 # Dual-mode responsive UI (runs as in-sheet modal or Web App)
│   ├── usersetup.html             # In-app visual operations manual & setup walkthrough
│   ├── appsscript.json            # Least-privilege manifest
│   ├── .clasp.json.example        # Clasp configuration template
│   ├── .claspignore               # Clasp ignore filter
│   └── README.md                  # Template documentation & user setup guide
├── examples/
│   └── day-01-invoice-tracker/    # Complete reference project: Freelance Invoice Studio
└── tools/
    ├── create-sharable-app.mjs    # CLI tool to scaffold new templates in 1 command
    └── share-link.mjs             # CLI tool to format /copy links and update documentation
```

---

## 3. Quick Start: Scaffolding a New Business App Template

Generate a new shareable business application template with one command:

```bash
node sharable-app-templates/tools/create-sharable-app.mjs --name "Expense Tracker" --category "Finance"
```

This creates an isolated project directory in `sharable-app-templates/templates/expense-tracker/` equipped with `Code.gs`, `Index.html`, `usersetup.html`, `appsscript.json`, and `README.md`.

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

## 5. Reference Implementation: Day 1 Invoice Tracker

Explore `sharable-app-templates/examples/day-01-invoice-tracker/` to see a full implementation featuring:
- Full Indian GST compliance (Intra-State CGST+SGST, Inter-State IGST).
- Export mode under Letter of Undertaking (LUT) with zero GST.
- TDS withholding deductions (Section 194J / 194C).
- Sequential invoice numbering (`INV-YYYY-XXXX`).
- Client directory management.
- Live invoice preview and Google Sheet synchronization.
- Interactive user setup and tax operations manual (`usersetup.html`).

---

## 6. Testing & Quality Verification

Run unit tests verifying invoice math, copy URL formatting, and template integrity:

```bash
node --test "sharable-app-templates/examples/day-01-invoice-tracker/tests/*.mjs"
node --test "tests/sharable-templates.test.mjs"
```

