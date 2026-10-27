# Sharable Google Apps Script Business App Templates — Architecture Guide

This guide details the complete design, engineering, and distribution patterns for building production-grade, shareable Google Apps Script business applications distributed as 1-click "Make a copy" links.

---

## 1. The Container-Bound Distribution Pattern

Google Apps Script offers two project architectures:
1. **Standalone Scripts**: Live independently in Google Drive. Requires manual spreadsheet linking, separate sharing, and multi-step user authorization.
2. **Container-Bound Scripts**: Tightly coupled to an underlying Google Workspace document (Spreadsheet).

### Why Container-Bound is Mandatory for Sharable Apps

When a user visits a Google Sheets `/copy` link:
```text
https://docs.google.com/spreadsheets/d/<TEMPLATE_SHEET_ID>/copy
```
Google clones the entire Spreadsheet **and** copies the attached Apps Script project in a single atomic transaction into the user's Google Drive.

```text
Publisher Sheet Template (ID: SHEET_TEMPLATE_01)
  ├── Tab: Settings
  ├── Tab: Invoices
  └── Bound Script (ID: SCRIPT_TEMPLATE_01)
        │
        ▼ User visits /copy and clicks "Make a copy"
User's Google Drive Copy
  ├── New Spreadsheet (ID: NEW_SHEET_USER_ABC)
  └── New Bound Script (ID: NEW_SCRIPT_USER_XYZ)
```

**Key Advantages:**
- **Zero Configuration**: The script instantly references `SpreadsheetApp.getActiveSpreadsheet()` without entering IDs.
- **Privacy & Isolation**: The user's instance runs in their own Google account. Their data never touches the author's sheet.
- **Quota Independence**: Daily execution quotas (URL Fetch, MailApp, Triggers) are deducted from the user's account, not the template author's.

---

## 2. Dynamic ID Discovery & Copy Detection

When a user copies a spreadsheet, any values previously stored in `PropertiesService.getScriptProperties()` are duplicated into the new project. If an author's template had hardcoded or stored the original `SHEET_ID`, the copy will attempt to write back to the author's file (or fail with permission errors).

### The Dynamic Bootstrapping Algorithm

The core bootstrapper detects whether the running code is inside a new copy:

```javascript
/**
 * Resolves current application configuration and detects copy state.
 * @returns {Object} { scriptId, sheetId, isCopy, props }
 */
function resolveAppConfig_() {
  var props = PropertiesService.getScriptProperties();
  var stored = props.getProperties() || {};
  var currentScriptId = ScriptApp.getScriptId();

  // 1. Detect if this is a fresh copy
  var isCopy = false;
  if (stored.SCRIPT_ID && stored.SCRIPT_ID !== currentScriptId) {
    // Current Script ID does not match stored ID: we are in a new copy!
    Logger.log('Detected fresh copy. Purging original template properties...');
    props.deleteAllProperties();
    stored = {};
    isCopy = true;
  }

  // 2. Discover container spreadsheet
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (err) {
    Logger.log('getActiveSpreadsheet failed: ' + err.message);
  }

  var sheetId = ss ? ss.getId() : (stored.SHEET_ID || '');

  // 3. Persist valid current IDs
  props.setProperty('SCRIPT_ID', currentScriptId);
  if (sheetId) {
    props.setProperty('SHEET_ID', sheetId);
    props.setProperty('SPREADSHEET_ID', sheetId);
  }

  var effectiveEmail = '';
  try { effectiveEmail = Session.getEffectiveUser().getEmail(); } catch (e) {}
  if (effectiveEmail && !stored.OWNER_EMAIL) {
    props.setProperty('OWNER_EMAIL', effectiveEmail);
  }

  return {
    scriptId: currentScriptId,
    sheetId: sheetId,
    isCopy: isCopy,
    ownerEmail: stored.OWNER_EMAIL || effectiveEmail,
    props: props
  };
}
```

---

## 3. The ⚡ 1-Click Master Auto-Setup Engine

Users must never be instructed to manually create tabs, rename columns, set cell formatting, or construct Drive folders. The auto-setup engine executes all provisioning steps in one idempotent call.

### Tab & Schema Auto-Provisioning

```javascript
/**
 * Idempotently creates and formats all required sheets.
 * @param {Spreadsheet} ss - The target spreadsheet.
 * @param {Object} schemas - Map of sheet names to configuration.
 */
function provisionSheets_(ss, schemas) {
  var existingSheets = {};
  ss.getSheets().forEach(function (sheet) {
    existingSheets[sheet.getName()] = sheet;
  });

  Object.keys(schemas).forEach(function (sheetName) {
    var def = schemas[sheetName];
    var sheet = existingSheets[sheetName];

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    // Provision Header row if empty
    var lastRow = sheet.getLastRow();
    if (lastRow === 0) {
      var headers = def.headers;
      sheet.getRange(1, 1, 1, headers.length)
        .setValues([headers])
        .setFontWeight('bold')
        .setBackground(def.headerBg || '#1e293b')
        .setFontColor('#ffffff')
        .setHorizontalAlignment('center');

      sheet.setFrozenRows(1);

      // Apply column widths
      if (def.widths && def.widths.length) {
        def.widths.forEach(function (w, idx) {
          sheet.setColumnWidth(idx + 1, w);
        });
      }

      // Populate default rows if provided
      if (def.defaults && def.defaults.length) {
        sheet.getRange(2, 1, def.defaults.length, def.defaults[0].length)
          .setValues(def.defaults);
      }
    }
  });

  // Remove default 'Sheet1' if application has its own tabs
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1) {
    try { ss.deleteSheet(sheet1); } catch (e) {}
  }
}
```

---

## 4. Multi-Account Cookie & Session Defense

The most frequent bug report in Google Apps Script is:
> *"Sorry, unable to open the file at present. Please check the address and try again."*

This is **not an application bug**. It is Google Drive's authorization proxy failing when a user has multiple Google accounts logged into the same browser session (e.g. personal account in `/u/0/` and work account in `/u/1/`).

### Defensive Architecture

1. **Dual UI Modes**:
   - **In-Sheet Modal Panel (`openAppPanel`)**: Calls `SpreadsheetApp.getUi().showModalDialog(html, title)`. Because this executes inside the already-authenticated spreadsheet frame, it suffers **zero multi-account cookie clash**. It runs out-of-the-box before the user even deploys a web app!
   - **Standalone Web App (`openAppTab`)**: Serves `Index.html` via `doGet(e)` for users who prefer full-screen browser tabs.

2. **Strip `/u/X/` from Web App URLs**:
   Never store or distribute links containing `/u/0/` or `/u/1/`. Always sanitize URLs to the canonical form:
   ```text
   https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
   ```

3. **HTTP Fetch RPC Fallback (`doPost`)**:
   In strict browser privacy modes (Safari ITP, Brave, Chrome 3rd-party cookie blocking), `google.script.run` can be blocked inside iframes. A dual-mode client attempts `google.script.run`, and if it times out or throws, falls back to an HTTP POST request to the web app `/exec` endpoint.

---

## 5. In-App User Guide Pattern (`usersetup.html`)

Instead of sending users to an external website or static PDF manual, provide `usersetup.html` directly in the project.

### Core Sections of `usersetup.html`:
1. **Header & Quick Navigation**: Sticky topbar with search box, theme toggle, and section links.
2. **Method A: Browser Setup (Non-Technical Users)**:
   - Step 1: Click "Make a copy".
   - Step 2: Open Sheet menu → **⚡ 1-Click Master Auto-Setup**.
   - Step 3: Authorize permissions (*"Google hasn't verified this app"* walkthrough).
   - Step 4: Deploy Web App via **Extensions → Apps Script → Deploy → New deployment**.
3. **Method B: Clasp CLI Setup (Developers)**:
   - `clasp login`, `clasp create --type sheets`, `clasp push`, `clasp deploy`.
4. **Interactive Pre-Flight Health Check**:
   - Verifies Sheet IDs, configured triggers, required columns, and Drive folder access.
5. **Multi-Account Troubleshooting**:
   - Visual explanation of creating a separate Chrome profile to eliminate session conflicts.

---

## 6. Template Publishing & Distribution via Clasp

To publish an application as a template:

### 1. Create the Template Sheet
Using Clasp:
```bash
clasp create --type sheets --title "Business App Template — AKcelerateHQ"
clasp push
```

### 2. Set Public Viewer Permissions
In Google Drive, share the master spreadsheet:
- **General access**: *Anyone with the link* → **Viewer**.
- Do not run setup or populate live user data in this template spreadsheet.

### 3. Generate the 1-Click Copy URL
Take the Spreadsheet ID from the URL and append `/copy`:
```text
https://docs.google.com/spreadsheets/d/1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY/copy
```

### 4. Code Updates Without Broken Links
When you improve the codebase:
```bash
clasp push
```
Because the script is bound to the same master Spreadsheet, the published `/copy` link **never changes**. Any future user who clicks "Make a copy" automatically gets the latest code!

