# 50 · Building and distributing viral 1-click container-bound business apps

**Problem.** Distributing Google Apps Script applications traditionally faces major user friction: standalone scripts require manual spreadsheet linking, complex permissions, and manual configuration. Furthermore, standard web app links suffer from Google's documented multi-account cookie conflict (*"Sorry, unable to open the file at present"*), and centralized multi-tenant databases leak data or exceed platform quotas.

**Recommended solution.** Implement the Container-Bound Sharable Template Architecture (`gas-sharable-app-templates`):

- **1-Click Copy Links**: Distribute via `https://docs.google.com/spreadsheets/d/<ID>/copy`, forcing Google to clone both the spreadsheet and its bound Apps Script project atomically into the user's private Google Drive.
- **Dynamic ID Discovery & Copy Detection**: Never hardcode spreadsheet or script IDs. Detect copies at startup by comparing stored properties against `ScriptApp.getScriptId()`, auto-purging stale inherited properties.
- **1-Click Master Auto-Setup (`autoSetupAllAtOnce`)**: Idempotently creates missing sheets, formats freeze rows, styles headers, applies column widths, and provisions folders in a single click.
- **Multi-Account Session Defense**: Launch the UI as an in-sheet modal dialog (`SpreadsheetApp.getUi().showModalDialog`), running natively inside the authenticated Sheet session with zero cookie clash.
- **Embedded In-App Guide (`usersetup.html`)**: Embed a self-contained visual operations manual and pre-flight health checklist.

**Prerequisites.** A container-bound Apps Script project attached to a Google Sheet (using `clasp create --type sheets` or `sharable-app-templates/tools/create-sharable-app.mjs`).

---

## 1. Dynamic ID Discovery & Copy Detection

Place this in `AppBootstrapper.gs` to prevent a copied sheet from polluting the author's database:

```javascript
var AppBootstrapper = {
  getSpreadsheetId: function () {
    var props = PropertiesService.getScriptProperties();
    var stored = props.getProperty('SPREADSHEET_ID');
    if (stored) return stored;
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      var id = active.getId();
      props.setProperty('SPREADSHEET_ID', id);
      return id;
    }
    throw new Error('Spreadsheet ID cannot be discovered.');
  },

  checkAndHandleCopy: function () {
    var props = PropertiesService.getScriptProperties();
    var storedScriptId = props.getProperty('SCRIPT_ID');
    var currentScriptId = ScriptApp.getScriptId();
    if (storedScriptId && storedScriptId !== currentScriptId) {
      // Detected a new copy cloned by a different user
      props.deleteAllProperties();
      props.setProperty('SCRIPT_ID', currentScriptId);
      props.setProperty('COPIED_AT', new Date().toISOString());
      return true;
    }
    if (!storedScriptId) {
      props.setProperty('SCRIPT_ID', currentScriptId);
    }
    return false;
  }
};
```

---

## 2. Multi-Account Session Defense

Place this in `SessionGuard.gs` to provide safe modal dialog launchers and clean URL parameterization:

```javascript
var SessionGuard = {
  showModalPortal: function (htmlFile, title, width, height) {
    var template = HtmlService.createTemplateFromFile(htmlFile);
    template.isModal = true;
    var html = template.evaluate()
      .setWidth(width || 1050)
      .setHeight(height || 750)
      .setTitle(title || 'App Portal');
    SpreadsheetApp.getUi().showModalDialog(html, title || 'App Portal');
  },

  getCleanWebAppUrl: function () {
    var props = PropertiesService.getScriptProperties();
    var storedUrl = props.getProperty('WEB_APP_URL') || ScriptApp.getService().getUrl();
    if (!storedUrl) return '';
    // Strip user session path fragments (/u/1/) and append ?authuser=0
    var clean = storedUrl.replace(/\/u\/\d+/, '').replace(/[?&]authuser=\d+/, '');
    return clean + (clean.indexOf('?') === -1 ? '?authuser=0' : '&authuser=0');
  }
};
```

---

## 3. Container-Bound Main Controller (`Code.gs`)

Wire standard menu actions, transactional setup, and safe `doGet` handlers:

```javascript
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 App Studio')
    .addItem('📱 Open In-Sheet Portal', 'openModalPortal')
    .addItem('🌐 Open Web App', 'openWebAppPrompt')
    .addSeparator()
    .addItem('⚡ 1-Click Master Setup', 'autoSetupAllAtOnce')
    .addItem('📖 User Guide & Manual', 'openUserGuide')
    .addToUi();
}

function openModalPortal() {
  SessionGuard.showModalPortal('Index', 'Business Portal', 1100, 750);
}

function openUserGuide() {
  SessionGuard.showModalPortal('usersetup', 'Visual Operations Manual', 950, 700);
}

function autoSetupAllAtOnce() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    AppBootstrapper.checkAndHandleCopy();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var requiredTabs = ['Dashboard', 'Records', 'Settings', 'AuditLog'];
    requiredTabs.forEach(function (name) {
      if (!ss.getSheetByName(name)) {
        var sh = ss.insertSheet(name);
        sh.setFrozenRows(1);
      }
    });
    // Set view-only sharing for container to eliminate 404s
    DriveApp.getFileById(ss.getId()).setSharing(
      DriveApp.Access.ANYONE_WITH_LINK,
      DriveApp.Permission.VIEW
    );
    SpreadsheetApp.getActiveSpreadsheet().toast('Master Auto-Setup complete!', 'Success', 5);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  // Lightweight instant response without blocking sheet writes
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Business App')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
```

---

## 4. Scaffolding & Viral Distribution

Scaffold a template from core boilerplate or instantiate directly from any of the 10 verified Day templates:

```bash
# List all 10 verified business templates
node sharable-app-templates/tools/create-sharable-app.mjs --list-days

# Instantiate from Day 10 (SLA Helpdesk) or Day 07 (Appointment Booking)
node sharable-app-templates/tools/create-sharable-app.mjs --from-day 10 --name "Company Helpdesk" --out ./company-helpdesk
```

Format the distribution link using the CLI helper tool:

```bash
node sharable-app-templates/tools/share-link.mjs set-id --dir . --id <SPREADSHEET_ID>
```

The resulting link:
```text
https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/copy
```

When a user visits this link, Google displays a clean **"Copy document — Would you like to make a copy of [App Name]?"** page. Clicking **"Make a copy"** clones the spreadsheet and script into their personal Drive with zero technical friction.

---

## 5. Testing & Verification

Verify copy URL transformations, script property purges, and template scaffolding integrity:

```bash
node --test tests/sharable-templates.test.mjs
```
