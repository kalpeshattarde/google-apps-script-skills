# Property Site-Visit & Lead Tracker — Day 9 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Real Estate, Property Management, Broker CRM, Sales Pipelines  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Property Site-Visit & Lead Tracker](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🏢 Property Tracker** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the CRM portal directly inside your sheet via **🏢 Menu → Open Property CRM**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself* or *Anyone within your organization*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-09-property-lead-tracker/
├── Code.gs             # Backend: auto-setup, lead tracking, visit scheduling, token locks
├── PropertyService.gs  # Real estate logic: commission math, balance calculation, pipeline stages
├── Index.html          # Responsive broker CRM: buyer pipeline, unit inventory, visit scheduler
├── usersetup.html      # Operations manual & setup guide (concurrency architecture & data dictionary)
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for commission calculations and lifecycle states
│   └── test-property-math.mjs
└── README.md           # Documentation, schema reference & sales cycle guide
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these 4 tabs:

### `Properties`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique property unit identifier | `PROP-01` |
| B | `title` | Development / project title | `Skyline Residency 3BHK` |
| C | `type` | Configuration (`1BHK`, `2BHK`, `3BHK`, `Villa`) | `3BHK` |
| D | `pricePaise` | Total price in integer paise | `1200000000` |
| E | `carpetAreaSqFt` | Net usable floor area | `1450` |
| F | `towerUnit` | Building tower and unit number | `Tower A - 1204` |
| G | `status` | State (`Available`, `Tokened`, `Sold`) | `Available` |
| H | `createdAt` | Inventory addition timestamp | `2026-11-13T18:30:00.000Z` |

### `Leads`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique buyer lead ID | `LEAD-0001` |
| B | `name` | Prospective buyer name | `Vikram Malhotra` |
| C | `phone` | Contact phone number | `+91 98765 43210` |
| D | `email` | Contact email address | `vikram@example.com` |
| E | `budgetPaise` | Upper budget in integer paise | `1300000000` |
| F | `preferredType` | Desired property type | `3BHK` |
| G | `stage` | Pipeline stage | `Site Visit Scheduled` |
| H | `assignedAgent` | Responsible broker / agent | `Rohit Sharma` |
| I | `createdAt` | Lead creation timestamp | `2026-11-13T18:35:00.000Z` |

### `SiteVisits`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique visit booking ID | `VIS-0001` |
| B | `leadId` | Reference to `Leads.id` | `LEAD-0001` |
| C | `propertyId` | Reference to `Properties.id` | `PROP-01` |
| D | `scheduledDate` | Tour appointment date | `2026-11-15` |
| E | `timeSlot` | Tour appointment time | `11:00 AM` |
| F | `agentName` | Escorting agent | `Rohit Sharma` |
| G | `status` | Tour outcome (`Scheduled`, `Completed`, `No-Show`) | `Scheduled` |
| H | `feedback` | Buyer comments and objections | `High-floor east facing unit` |
| I | `createdAt` | Schedule timestamp | `2026-11-13T18:40:00.000Z` |

### `Tokens`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique token deposit ID | `TOK-0001` |
| B | `leadId` | Reference to `Leads.id` | `LEAD-0001` |
| C | `propertyId` | Reference to `Properties.id` | `PROP-03` |
| D | `tokenAmountPaise` | Earnest deposit in integer paise | `10000000` |
| E | `paymentMode` | Payment method (Cheque, Transfer, UPI) | `Bank Transfer` |
| F | `tokenDate` | Date deposit received | `2026-11-14` |
| G | `brokerCommissionPaise` | Computed agent commission | `56000000` |
| H | `createdAt` | Deposit timestamp | `2026-11-13T18:45:00.000Z` |
