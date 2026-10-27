# Business Operations Hub — Sharable Template
**Modular Business Application for Google Workspace**

> Category: Business Operations & Team Collaboration  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Business Operations Hub](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the application's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive, giving you an isolated, private setup running on your own quota:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🚀 Business Operations Hub** menu (wait 5 seconds or reload if it's not visible yet) → **⚡ 1-Click Master Auto-Setup**. Allow access when Google prompts. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to App (unsafe)**.
3. Open the app immediately inside your sheet via **🚀 Menu → Open App (panel)**, or deploy as a standalone Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or anyone else.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
boilerplate/
├── Code.gs             # Server backend: doGet, doPost, onOpen menu, auto-setup & CRUD API
├── Index.html          # Dual-mode responsive UI (runs as in-sheet modal or standalone Web App)
├── usersetup.html      # In-app visual operations manual, pre-flight checklist & setup guide
├── appsscript.json     # Manifest with least-privilege OAuth scopes
├── .clasp.json.example # Template clasp configuration
├── .claspignore        # Clasp upload filters
└── README.md           # Template documentation & user setup guide
```

---

## 2. Google Sheets Schema

When **⚡ 1-Click Master Auto-Setup** executes, it idempotently creates and formats the following tabs:

### `Records`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `Record ID` | Unique sequential identifier | `REC-1001` |
| B | `Created Date` | ISO date string | `2026-10-25` |
| C | `Title` | Primary record description | `Quarterly Financial Review` |
| D | `Category` | Department or entity category | `Finance` |
| E | `Assigned To` | Assignee email | `alex@example.com` |
| F | `Priority` | `High`, `Medium`, or `Low` | `High` |
| G | `Status` | `Active`, `Pending`, or `Completed` | `Active` |
| H | `Notes` | Additional context | `Review Q3 revenue targets` |

### `Settings`
Key-value configuration store for application settings, flags, and branding.

### `AuditLog`
Automated event tracking logging timestamps, actors, actions, and details.

---

## 3. Setup & Deployment Instructions

### Method A: Browser Setup (No CLI)
1. Open the `/copy` link to duplicate the Sheet and script into your Google Drive.
2. Open the Sheet, click **🚀 Business Operations Hub → ⚡ 1-Click Master Auto-Setup**, and grant authorization.
3. Run the app directly inside the sheet: **🚀 Menu → Open App (panel)**.

### Method B: Clasp CLI Setup (Developers)
```bash
# 1. Clone or copy files
cd sharable-app-templates/boilerplate

# 2. Create container-bound script
clasp create --type sheets --title "Business Operations Hub" --rootDir .

# 3. Push code
clasp push

# 4. Deploy web app
clasp deploy --description "Release v1.0.0"
```

