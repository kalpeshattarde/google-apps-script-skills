---
name: gas-sharable-app-templates
description: Design, build, and publish copyable Google Apps Script business application templates distributed via 1-click "Make a copy" links. Covers self-bootstrapping setup, dynamic ID discovery, anti-conflict session handling, embedded setup guides, and clasp distribution.
---

# Sharable Apps Script Business App Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `sharable-app-templates/README.md`, `sharable-app-templates/core/AppBootstrapper.gs`, `sharable-app-templates/core/SessionGuard.gs`, `sharable-app-templates/boilerplate/`, `sharable-app-templates/tools/create-sharable-app.mjs`, `templates/sharable-app-templates/ui-options/` (16 UI themes and starter layouts), and [sharable-template-guide.md](sharable-template-guide.md).

## What makes an Apps Script app shareable?

A shareable business app template allows anyone with a Google account to get their own fully functional, isolated copy of your system in one click. They run it on their own Google quota, store their data in their own private Google Sheet, and never touch your original template or other users' data.

```text
Publisher Template Sheet (Bound Script)
   │
   ├── Published as View-only template: https://docs.google.com/spreadsheets/d/<ID>/copy
   │
   ▼ User clicks "Make a copy"
User's Private Google Drive Copy
   │
   ├── Private Google Sheet (isolated data store)
   └── Bound Google Apps Script project (runs under user's authorization)
         │
         ├── 1. onOpen: Adds custom Sheet menu ("⚡ 1-Click Master Auto-Setup")
         ├── 2. Auto-Setup: Self-discovers Sheet ID, detects copy, provisions tabs
         ├── 3. Dual UI: Runs as in-sheet modal panel OR standalone Web App
         └── 4. In-App Guide: usersetup.html walks through deployment & troubleshooting
```

## Architectural principles

| Principle | Why it matters | How to implement |
|---|---|---|
| **Container-Bound Script** | Enables atomic copying: Google copies the Sheet *and* its script together | Bind script to master spreadsheet; use `SpreadsheetApp.getActiveSpreadsheet()` |
| **Dynamic ID Discovery** | Hardcoded Sheet or Script IDs break copies and leak data across accounts | Auto-detect `ScriptApp.getScriptId()` and `ss.getId()`; store in `ScriptProperties` |
| **Copy Detection & Reset** | Stored properties from the original template must not persist into copies | If `stored.SCRIPT_ID !== ScriptApp.getScriptId()`, purge stale properties |
| **⚡ 1-Click Master Auto-Setup** | Users should not manually create tabs, type headers, or configure folders | `autoSetupAllAtOnce()` in Sheet menu creates tabs, formats headers, and sets properties |
| **Dual-Mode UI Launcher** | Solves Google's multi-account 404 ("Sorry, unable to open the file at present") | Run UI inside Sheet via `showModalDialog` (zero cookie clash) + standalone Web App |
| **Embedded User Guide** | Users need instant setup instructions without leaving the application | Embed searchable, tabbed `usersetup.html` with visual steps and health check |
| **Clasp Link Preservation** | Updating app code must never change the public `/copy` link | Use `clasp push` into the template project to update script without altering Sheet ID |

## Standard template file layout

Every shareable business app template uses this battle-tested, clean structure:

```text
sharable-app-templates/
├── README.md                      # System architecture and publishing manual
├── core/
│   ├── AppBootstrapper.gs         # Reusable dynamic ID and sheet auto-provisioning engine
│   └── SessionGuard.gs            # Multi-account link generator and dual-mode UI launcher
├── boilerplate/                   # Starter template for any new shareable app
│   ├── Code.gs                    # Main backend: doGet, doPost, onOpen menu, auto-setup, CRUD
│   ├── Index.html                 # Responsive UI (Web App + in-sheet modal dialog)
│   ├── usersetup.html             # In-app interactive guide, deployment manual & checklist
│   ├── appsscript.json            # Manifest with explicit least-privilege OAuth scopes
│   ├── .clasp.json.example        # Clasp deployment configuration template
│   ├── .claspignore               # Clasp ignore rules
│   └── README.md                  # Template documentation with "Get your own copy" section
├── examples/
│   └── day-01-invoice-tracker/    # Day 1–10 complete working references (Invoicing, Expenses, Vault, QR Kiosk, Academy, Quote-Cash, Booking, Clinic, Property, Helpdesk)
└── tools/
    ├── create-sharable-app.mjs    # CLI tool to scaffold new templates or instantiate from Days 1-10
    └── share-link.mjs             # CLI tool to generate and manage /copy distribution links
```

## Step-by-step workflow: Creating a shareable app

### Step 1: Scaffold the template

Run the scaffold tool to instantiate from any of the 10 verified Day templates or create a blank starter:

```bash
# List all 10 verified business templates
node sharable-app-templates/tools/create-sharable-app.mjs --list-days

# Instantiate from Day 10 (SLA Helpdesk) or Day 07 (Appointment Booking)
node sharable-app-templates/tools/create-sharable-app.mjs --from-day 10 --name "Acme IT Support" --out ./acme-support

# Or scaffold a blank template from boilerplate
node sharable-app-templates/tools/create-sharable-app.mjs --name "Expense Tracker" --category "Finance"
```

This creates an isolated project directory with `Code.gs`, `Index.html`, `usersetup.html`, `appsscript.json`, and `README.md`.

### Step 2: Define sheets & schema in auto-setup

Inside `Code.gs`, define the required tabs and columns in `getAppSchema_()`:

```javascript
function getAppSchema_() {
  return {
    Expenses: {
      headers: ['Expense ID', 'Date', 'Category', 'Description', 'Amount', 'Currency', 'Receipt URL', 'Status', 'Logged By'],
      widths: [120, 100, 140, 240, 110, 80, 200, 100, 160],
      formats: { 'Amount': '#,##0.00' }
    },
    Categories: {
      headers: ['Category Name', 'Budget Limit', 'Color Code', 'Active'],
      widths: [160, 120, 100, 80],
      defaults: [
        ['Travel', 15000, '#3b82f6', true],
        ['Software', 25000, '#10b981', true],
        ['Office Supplies', 5000, '#f59e0b', true]
      ]
    },
    Settings: {
      headers: ['Key', 'Value', 'Description'],
      widths: [160, 260, 300]
    }
  };
}
```

The auto-setup function creates missing sheets, writes header rows with styling (bold text, background color, frozen top row), applies column widths, and sets default records idempotently without overwriting user data.

### Step 3: Implement dynamic ID resolution & copy detection

Include `AppBootstrapper.gs` logic in `Code.gs`:

```javascript
function bootConfig_() {
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties() || {};
  var currentScriptId = ScriptApp.getScriptId();

  // If script ID changed, this project is a fresh copy: clear stale IDs
  if (all.SCRIPT_ID && all.SCRIPT_ID !== currentScriptId) {
    props.deleteAllProperties();
    all = {};
  }

  // Auto-bind to container spreadsheet
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetId = ss ? ss.getId() : (all.SHEET_ID || '');

  props.setProperty('SCRIPT_ID', currentScriptId);
  if (sheetId) props.setProperty('SHEET_ID', sheetId);

  var effectiveUser = '';
  try { effectiveUser = Session.getEffectiveUser().getEmail(); } catch (e) {}
  if (effectiveUser && !all.OWNER_EMAIL) props.setProperty('OWNER_EMAIL', effectiveUser);

  return { scriptId: currentScriptId, sheetId: sheetId, ownerEmail: effectiveUser, props: props };
}
```

### Step 4: Implement Sheet menu & dual UI modes

In `onOpen()`, register the menu with both modal dialog and new tab options:

```javascript
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 ' + APP_NAME)
    .addItem('Open App (panel)', 'openAppPanel')
    .addItem('Open App (new tab)', 'openAppTab')
    .addSeparator()
    .addItem('⚡ 1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addItem('📖 User Guide & Operations Manual', 'openUserGuideModal')
    .addItem('🔍 Check System Health', 'verifySetup')
    .addToUi();
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(3000)
    .setHeight(2000);
  SpreadsheetApp.getUi().showModalDialog(html, APP_NAME);
}

function openAppTab() {
  var url = getCanonicalWebAppUrl_();
  if (!url) {
    SpreadsheetApp.getUi().alert('Web App Not Deployed',
      'Please deploy the Web App first via Extensions → Apps Script → Deploy → New deployment.',
      SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  var html = HtmlService.createHtmlOutput('<script>window.open("' + url + '", "_blank");google.script.host.close();</script>')
    .setWidth(250)
    .setHeight(80);
  SpreadsheetApp.getUi().showModalDialog(html, 'Opening...');
}
```

### Step 5: Embed `usersetup.html`

`usersetup.html` is an interactive, searchable visual operations manual included inside the project. It provides:
1. **Architecture overview**: what files are included and how data flows.
2. **Method A (Browser Setup)**: 3-step copy and deploy guide.
3. **Method B (Clasp CLI Setup)**: command-line setup for engineers.
4. **OAuth permissions walkthrough**: explanation of Google's verification screen.
5. **Interactive pre-flight health checklist**: verifies sheets, properties, triggers, and deployment.
6. **Multi-account troubleshooting**: explains how to avoid session 404s.

### Step 6: Publish as a 1-click "Make a copy" template

1. **Create the master Sheet template**:
   ```bash
   clasp create --type sheets --title "My Business App — Template" --rootDir .
   clasp push
   ```
2. **Share the master Sheet**:
   In Google Drive, set the spreadsheet's General Access to **"Anyone with the link can view"**.
3. **Generate the copy link**:
   Construct the URL: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/copy`.
4. **Update `README.md`**:
   Insert the standardized "Get your own copy" section into your template's `README.md`.

## Promote the template with a 60-second product tour

A short narrated tour of the real app sells a copy link better than screenshots. Make it from the app's local preview
(the app's own code on fake Google services and sample data: `tools/gas-local.mjs` or a generated `localindex.html`),
never from a live sheet with real data.

| Part | What works |
|---|---|
| Length | 50 to 60 s; 9:16 for Reels and Shorts, 16:9 for YouTube, LinkedIn and X; one script for both |
| Structure | Hook on the pain (one sentence) · "free, runs in your own Google Sheet" · 4 to 6 features, one page each · keyword or copy-link call to action |
| Visuals | The real pages, a cursor that clicks real buttons, a camera that zooms to what the voice names; in 9:16 zoom in close enough to read on a phone |
| Sound | A voice-over with no gaps between scenes, plus burned-in word-by-word captions (most viewers watch muted) |
| Honesty | Every claim visible on screen or checked in the code; label the video "Sample data"; no invented results |

Steps are best scripted by the words on screen (page ids, button labels), so the tour can be re-rendered after the app
changes; check a still per step before rendering. Tools: a headless-browser frame renderer with ffmpeg, or video as
code with Remotion. An empty table, a past time slot or an error message in a dialog looks broken: pick other sample
records.

## Troubleshooting & common issues

| Issue | Root Cause | Solution |
|---|---|---|
| *"Sorry, unable to open the file at present"* | Multiple Google accounts signed into browser session | Use `Open App (panel)` inside Sheet (zero session clash), or open via canonical URL in a dedicated Chrome profile |
| Fresh copy writes to original spreadsheet | Hardcoded Sheet ID in code or properties | Use `SpreadsheetApp.getActiveSpreadsheet()` and reset properties when `SCRIPT_ID` changes |
| Missing tabs or columns on copy | User did not run auto-setup | Add prominent warning banner in UI if `verifySetup()` finds missing tabs; prompt user to run setup |
| *"Google hasn't verified this app"* | Expected on personal copies running under user's script | Document click path in `README.md` and `usersetup.html`: Click **Advanced → Go to App (unsafe)** |
| Formulas deleted on row writes | Overwriting entire range without preserving formulas | Batch read existing formulas via `getFormulas()`, update only value columns, re-write formulas |

## Detailed technical reference

For complete source code examples, concurrency patterns, and automated testing strategies, read [sharable-template-guide.md](sharable-template-guide.md) and task-focused [Recipe 50 · Viral Sharable App Distribution](../../recipes/50-viral-sharable-app-distribution.md).

