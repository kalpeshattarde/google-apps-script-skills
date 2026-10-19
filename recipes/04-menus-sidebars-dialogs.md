# 04 · Menus, sidebars and dialogs in Sheets/Docs

**Problem.** Users want tools inside the spreadsheet, but sidebars are narrow, dialogs don't pause the script, and `onOpen` fails when it tries to do real work.

**Recommended solution.** `onOpen` only builds the menu. Menu items open a sidebar (single column, ~300 px) or a modal dialog (sized). The HTML pages call the same `api()` routes as the web app.

**Prerequisites.** A container-bound project (Extensions → Apps Script from the spreadsheet). Files `WebApp.gs`, `Sidebar.html`, `UiKit.html` from `templates/`.

## Code — `WebApp.gs` (already in templates; essentials)

```javascript
function onOpen() { // simple trigger: ≤30 s, no services that need authorization
  SpreadsheetApp.getUi().createMenu('Kit Studio')
    .addItem('Open app sidebar', 'showSidebar')
    .addItem('Open app in dialog', 'showDialog')
    .addSeparator()
    .addItem('Set up database sheets', 'setupDatabase')
    .addToUi();
}
function showSidebar() {
  const t = HtmlService.createTemplateFromFile('Sidebar');
  t.bootJson = JSON.stringify({ page: 'Sidebar' });
  SpreadsheetApp.getUi().showSidebar(t.evaluate().setTitle('Kit Studio')); // width fixed by Google
}
function showDialog() {
  const t = HtmlService.createTemplateFromFile('Index');
  t.bootJson = JSON.stringify({ page: 'Dialog' });
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1000).setHeight(680), 'Kit Studio');
}
```

## Selected-row helper — add to `APP_ROUTES` in `AppRoutes.gs`

```javascript
'sheet.selection': {
  role: 'viewer',
  handler: () => {
    const range = SpreadsheetApp.getActiveRange(); // the user's current selection
    const sheet = range.getSheet();
    const row = range.getRow();
    if (row < 2) return { sheet: sheet.getName(), row: row, record: null };
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const values = sheet.getRange(row, 1, 1, headers.length).getValues()[0];
    const record = {};
    headers.forEach((h, i) => { record[h] = values[i]; });
    return { sheet: sheet.getName(), row: row, record: record }; // Api.gs converts Dates to ISO strings
  }
},
```

## Sidebar client — `Sidebar.html` (see templates/frontend/Sidebar.html)

```javascript
document.getElementById('use-selection').addEventListener('click', async () => {
  const sel = await gasRun('sheet.selection');
  render(sel.record);           // sidebars get no selection events: refresh on demand
});
document.getElementById('close').addEventListener('click', () => google.script.host.close());
```

## Scopes
`https://www.googleapis.com/auth/script.container.ui` plus whatever the routes use. Consider `@OnlyCurrentDoc` / `spreadsheets.currentonly` for bound scripts.

## Example
Select row 7 → click "Use selected row" → `{ sheet: 'Customers', row: 7, record: { id: 'c0006', name: 'Sana Chopra', … } }`.

## Test
1. Reload the spreadsheet; the menu appears within a few seconds.
2. Open the sidebar, select a row, click the button; open a dialog and close it with its own button.
3. Check that view-only users don't get the menu (simple triggers don't run in read-only mode).

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Menu missing | `onOpen` threw (e.g. used MailApp) | Keep onOpen to menu building only |
| "Authorization is required" when clicking a menu | First use | The user approves scopes once (granular consent may grant only some — check with `ScriptApp.getAuthorizationInfo`) |
| Sidebar looks broken | Layout designed for wide screens | Single column, no tables |
| `google.script.url` / `history` do nothing | They are for web apps only | Keep view state in memory |

## Performance & security
- Custom dialogs/sidebars do **not** pause the server script; `Ui.alert`/`Ui.prompt` do.
- Menu functions are public, so any page of this project can call them via `google.script.run` — make them safe to call twice.

Docs: [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [Custom menus](https://developers.google.com/apps-script/guides/menus) · [google.script.host](https://developers.google.com/apps-script/guides/html/reference/host)
