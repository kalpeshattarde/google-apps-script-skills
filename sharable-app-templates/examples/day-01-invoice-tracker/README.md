# Invoice Studio & Freelancer Toolkit — Free Template
**AKcelerateHQ — free business tools**

> Category: Finance, Billing & Freelancer Operations  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Invoice Studio & Freelancer Toolkit](https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🚀 Invoice Studio & Freelancer Toolkit** menu (wait 5 seconds or reload if not visible yet) → **⚡ 1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the studio directly inside your sheet via **🚀 Menu → Open Invoice Studio (panel)**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-01-invoice-tracker/
├── Code.gs             # Full backend: auto-setup, GST intra/inter-state, LUT exports, TDS deductions
├── Index.html          # Invoicing studio UI (line items, live tax calculation, Sheet sync)
├── usersetup.html      # Comprehensive in-app setup guide, tax walkthrough & pre-flight checklist
├── appsscript.json     # Apps Script manifest with explicit least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
└── README.md           # Documentation, schema reference & setup instructions
```

---

## 2. Google Sheets Schema

When **⚡ 1-Click Master Auto-Setup** executes, it creates and formats these tabs:

### `Invoices`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `Invoice #` | Unique sequential identifier | `INV-2026-001` |
| B | `Date` | Issue date (YYYY-MM-DD) | `2026-10-25` |
| C | `Due Date` | Payment due date (YYYY-MM-DD) | `2026-11-05` |
| D | `Client Name` | Client entity or individual name | `Acme Global Corp` |
| E | `Client Email` | Destination billing email | `billing@acme.example.com` |
| F | `Currency` | ISO Currency code (USD, INR, EUR, etc.) | `USD` |
| G | `Subtotal` | Base deliverable amount | `2500` |
| H | `Tax (GST)` | Total calculated GST | `0` |
| I | `TDS Deducted`| Withheld tax deduction (e.g. 10% 194J) | `0` |
| J | `Total Amount`| Final payable invoice balance | `2500` |
| K | `Status` | `Draft`, `Sent`, `Paid`, or `Overdue` | `Sent` |
| L | `Notes` | Statutory declarations, LUT, UPI details | `Export under LUT` |

### `Clients`
Directory of client contacts, billing addresses, tax IDs/GSTINs, and default currencies.

### `Settings`
Profile settings including company name, GSTIN, UPI ID, and bank details.

### `ActivityLog`
Audit log of invoice creations, updates, and setup actions.

---

## 3. Automated Tests

Run the test suite verifying tax calculations, LUT export handling, TDS deductions, and invoice numbering:

```bash
node sharable-app-templates/examples/day-01-invoice-tracker/tests/test-invoice-math.mjs
```

