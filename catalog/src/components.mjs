// UI component & pattern catalog. Source for catalog/components.json.
// implementation: native | custom | library | backend | unsupported
// contexts: sidebar | dialog | webapp | external → 'yes' | 'limited' | 'no'
import { DOC } from './docs.mjs';

const ALL = { sidebar: 'yes', dialog: 'yes', webapp: 'yes', external: 'yes' };
const WIDE = { sidebar: 'limited', dialog: 'yes', webapp: 'yes', external: 'yes' };
const WEB = { sidebar: 'no', dialog: 'limited', webapp: 'yes', external: 'yes' };
const SHEETS_ONLY = { sidebar: 'yes', dialog: 'yes', webapp: 'no', external: 'no' };

const DATA = ['HtmlService', 'SpreadsheetApp (via Db.gs)', 'LockService (writes)'];
const DATA_FILES = ['Api.gs', 'Db.gs', 'Validate.gs', 'Schemas.gs', 'Index.html', 'UiKit.html'];
const CONNECT_TABLE = [
  'Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.',
  'Run setupDatabase() once to create the sheet and headers.',
  "Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).",
  'Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).'
];
const SEC_RENDER = 'Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).';
const SEC_SERVER = 'Enforce permissions on the server (Db.access_), not by hiding buttons.';
const SEC_FORMULA = 'Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).';

const C = [];
const add = (o) => C.push(o);

// ============================================================ A. Layout & navigation
add({
  id: 'app-shell', name: 'Responsive application shell', category: 'layout', thumb: 'shell', complexity: 'intermediate', implementation: 'custom', contexts: WEB,
  summary: 'Sidebar navigation, sticky header and content area that collapses to a drawer on phones.',
  problem: 'Multi-screen internal tools need consistent navigation instead of a tangle of separate dialogs.',
  ux: 'Left nav with sections, collapse to icons on desktop, hamburger drawer on mobile, skip link, current page highlighted.',
  whenToUse: ['Web apps with 3+ screens', 'Admin panels and portals'], whenNotToUse: ['Sidebars (300 px) — use a single column', 'One-screen tools'],
  services: ['HtmlService', 'google.script.history (web apps)'], functions: ['doGet(e)', 'include(filename)', 'renderPage_(file, title, boot)'],
  client: ['CSS grid layout', 'Collapsible nav persisted in localStorage', 'Focus management on route change', 'Skip link'],
  files: ['WebApp.gs', 'Index.html', 'App.html', 'UiKit.html'], connect: ['Use templates/frontend/Index.html as the shell; its views live in App.html (VIEWS: one render function per view).', 'Add a view to VIEWS and a link to the navigation; views switch client-side.'],
  production: ['Keep data loading per view (async after render)', 'Read deep links from e.parameter in doGet'],
  limitations: ['Sidebars and dialogs have no address bar; history APIs are for web apps only.'], security: [SEC_SERVER], performance: ['Template scriptlets run before HTML is sent — keep them light.'],
  mockup: 'mockups/navigation/web-app.html', mappings: ['web-app-page', 'spa-navigation'], recipes: ['recipes/05-templated-web-app.md'],
  docs: [DOC.webApps, DOC.historyApi, DOC.htmlBest], keywords: ['layout', 'navigation', 'sidebar nav', 'header', 'drawer', 'responsive']
});
add({
  id: 'collapsible-side-nav', name: 'Collapsible side navigation', category: 'layout', thumb: 'shell', complexity: 'basic', implementation: 'custom', contexts: WEB,
  summary: 'Grouped navigation links that collapse to icons and become an off-canvas drawer on small screens.',
  problem: 'Keeps many destinations reachable without crowding the content.',
  ux: 'Section headings, icons, active state with aria-current, tooltips when collapsed.',
  whenToUse: ['5–25 destinations'], whenNotToUse: ['2–4 destinations (use tabs)'],
  services: ['HtmlService'], functions: ['—'], client: ['aria-current="page"', 'localStorage (try/catch) for collapsed state', 'Off-canvas drawer below 860 px'],
  files: ['Index.html', 'UiKit.html'], connect: ['Copy the .app / .app-sidebar markup from the mockup shell.'], production: ['Hide links the role cannot use, but still enforce on the server'],
  limitations: ['localStorage may be unavailable in the sandboxed iframe; UI.storage fails silently.'], security: [SEC_SERVER], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: ['spa-navigation'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.htmlRestrictions], keywords: ['menu', 'nav', 'drawer', 'hamburger']
});
add({
  id: 'tabs-subnav', name: 'Tabs & sub-navigation', category: 'layout', thumb: 'tabs', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'ARIA tabs that switch panels; in web apps the tab can be part of the route.',
  problem: 'Splits a dense screen into focused sections without new pages.',
  ux: 'role=tablist/tab/tabpanel, arrow-key navigation, selected underline.',
  whenToUse: ['2–6 peer sections'], whenNotToUse: ['Sequential steps (use a wizard)'],
  services: ['HtmlService'], functions: ['google.script.history.push (optional)'], client: ['aria-selected', 'Roving tabindex', 'Arrow keys'],
  files: ['UiKit.html'], connect: ['Load each tab’s data on first activation.'], production: ['Remember the last tab per user if useful (UserProperties or localStorage)'],
  limitations: [], security: [], performance: ['Lazy-load tab data'],
  mockup: 'mockups/portals/customer-portal.html', mappings: ['spa-navigation'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.apgTabs], keywords: ['tabs', 'tablist', 'subnav']
});
add({
  id: 'breadcrumbs', name: 'Breadcrumbs', category: 'layout', thumb: 'shell', complexity: 'basic', implementation: 'custom', contexts: WEB,
  summary: 'Shows where a view sits in the hierarchy with links to parents.', problem: 'Users get lost in nested records (Projects › Project › Task).',
  ux: 'Ordered list with separators; last item aria-current="page".', whenToUse: ['Nested routes'], whenNotToUse: ['Flat apps'],
  services: ['HtmlService'], functions: ['—'], client: ['<ol class="breadcrumbs">', 'Router-driven'], files: ['Index.html'],
  connect: ['Build crumbs from the current route.'], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: ['spa-navigation'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.historyApi], keywords: ['breadcrumb', 'hierarchy']
});
add({
  id: 'spa-hash-router', name: 'Single-page routing with history', category: 'layout', thumb: 'shell', complexity: 'intermediate', implementation: 'custom', contexts: { sidebar: 'limited', dialog: 'limited', webapp: 'yes', external: 'yes' },
  summary: 'Views switch without reloading; Back/Forward and deep links work in web apps.', problem: 'Multi-page feel inside one HtmlService page.',
  ux: 'URL fragment changes per view; focus moves to the new view.', whenToUse: ['Web apps with several views'], whenNotToUse: ['Sidebars/dialogs (keep state in memory)'],
  services: ['google.script.history', 'google.script.url'], functions: ['google.script.history.push(state, params, hash)', 'google.script.history.setChangeHandler(fn)', 'google.script.url.getLocation(cb)'],
  client: ['Router abstraction with location.hash fallback'], files: ['Index.html', 'Router.html'],
  connect: ['Use the Router object from the app-shell mockup; it switches to google.script.history automatically inside Apps Script.'],
  production: ['Pass the initial route from doGet via the boot JSON'], limitations: ['Your page runs inside an iframe; window.location is not the address bar.', 'Not recommended for apps embedded in Google Sites.'],
  security: [], performance: [], mockup: 'mockups/navigation/app-shell.html', mappings: ['spa-navigation'], recipes: ['recipes/05-templated-web-app.md'],
  docs: [DOC.historyApi, DOC.urlApi], keywords: ['router', 'routing', 'history', 'deep link', 'hash']
});
add({
  id: 'mobile-navigation', name: 'Mobile navigation drawer', category: 'layout', thumb: 'shell', complexity: 'basic', implementation: 'custom', contexts: WEB,
  summary: 'Hamburger button opens the nav as an overlay drawer on phones.', problem: 'Desktop sidebars waste phone screen width.',
  ux: 'Overlay with backdrop, closes on outside tap.', whenToUse: ['Web apps used on phones'], whenNotToUse: ['Sheets sidebars (desktop only)'],
  services: ['HtmlService'], functions: ["HtmlOutput.addMetaTag('viewport', 'width=device-width, initial-scale=1')"], client: ['CSS transform drawer', 'Backdrop click to close'],
  files: ['WebApp.gs', 'UiKit.html'], connect: ['Set the viewport meta tag via addMetaTag — meta tags inside HTML files are ignored.'], production: [],
  limitations: ['Editor sidebars/dialogs are not available in the Sheets mobile apps.'], security: [], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: ['web-app-page'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.webApps], keywords: ['mobile', 'hamburger', 'responsive', 'viewport']
});
add({
  id: 'role-navigation', name: 'Navigation by role (page shell)', category: 'layout', thumb: 'shell', complexity: 'intermediate', implementation: 'custom', contexts: WEB,
  summary: 'The shell around every generated page: a menu of the pages this person may open, a header with the bell and the account menu, and the sign-in screen for app accounts.',
  problem: 'A menu written by hand shows pages people can\'t open or misses new ones, and every page needs the same header and sign-in behaviour.',
  ux: 'Sections with icons and the current page marked; collapsible on desktop, a drawer on phones; an account menu (change password, sign out) for app accounts; "No access to this page" when an account\'s role is too low.',
  whenToUse: ['Apps made of separate pages (KIT_PAGES)', 'Apps with several roles or with app accounts'], whenNotToUse: ['A single-page app (Index.html switches its own views)', 'Sidebars and dialogs'],
  services: ['HtmlService'], functions: ['doGet(e) → pageBoot_({ page, minRole }, ctx)', 'navPages_(ctx)', "api('auth.me' | 'auth.login' | 'auth.logout')"],
  client: ['KitShell.mount({ active, title })', 'KitShell.url(name) / KitShell.go(name)', 'KitShell.user()', 'UI.signIn holds page calls until signed in'],
  files: ['AppShell.html', 'WebApp.gs', 'KitPages.gs', 'modules/Accounts.gs', 'UiKit.html'],
  connect: ["Include it after UiKit (<?!= include('AppShell'); ?>) and call KitShell.mount({ active: boot.page, title })", 'Give every KIT_PAGES entry a minRole, section and icon'],
  production: ['doGet refuses a page above the role (Google sign-in); with app accounts the shell shows "No access" after sign-in'],
  limitations: ['The menu only hides pages; every route checks the role on the server', 'Links open in the whole tab (target _top)'],
  security: [SEC_SERVER], performance: ['The menu comes with the page (boot data): no extra call'],
  mockup: 'mockups/navigation/page-shell.html', mappings: ['web-app-page', 'user-identity-roles'], recipes: ['recipes/24-auth-roles-row-security.md', 'recipes/31-password-sign-in.md'],
  docs: [DOC.webApps, DOC.htmlTemplates], keywords: ['navigation', 'menu', 'roles', 'shell', 'sidebar nav', 'sign in', 'permissions']
});
add({
  id: 'cards-grid-layout', name: 'Cards, panels & split layouts', category: 'layout', thumb: 'kpi', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Card containers in responsive grids (2/3/4 columns, 2:1 split) that stack on small screens.', problem: 'Organizes dashboards and detail pages into scannable blocks.',
  ux: 'Header with title and actions, body, optional footer.', whenToUse: ['Dashboards, detail pages'], whenNotToUse: ['Dense tabular data (use tables)'],
  services: ['HtmlService'], functions: ['—'], client: ['.grid-2/3/4, .split', 'Container stacking at 640/860/1100 px'], files: ['UiKit.html'],
  connect: ['Use .card/.card-header/.card-body from UiKit.'], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/dashboards/dashboard-kpi.html', mappings: ['kpi-cards'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.htmlBest], keywords: ['card', 'panel', 'grid', 'split']
});
add({
  id: 'ui-states', name: 'Loading, empty & error states', category: 'layout', thumb: 'states', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Skeletons on first load, frame-preserving refresh, empty states with a next action, error states with retry.', problem: 'Async google.script.run calls take 0.3–3 s; blank screens feel broken.',
  ux: 'Skeleton → content; refresh dims instead of flashing; errors show a reference id and Retry.', whenToUse: ['Every data view'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['handleRequest_() returns { ok:false, error:{ code, message } }'], client: ['UI.skeletonRows', 'UI.emptyState', 'UI.errorState', '.is-refreshing', 'aria-live'],
  files: ['UiKit.html'], connect: ['Wrap every gasRun call: skeleton before, render on success, errorState on failure.'], production: ['Show the requestId so users can report errors'],
  limitations: [], security: ['Do not show raw server exceptions to users (Api.gs hides unknown errors).'], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: ['optimistic-update'], recipes: ['recipes/06-client-server-calls.md', 'recipes/19-errors-logging.md'], docs: [DOC.htmlBest, DOC.scriptRun], keywords: ['loading', 'skeleton', 'empty state', 'error state', 'spinner']
});
add({
  id: 'sheets-sidebar', name: 'Sheets/Docs sidebar tool', category: 'layout', thumb: 'sidebar', complexity: 'intermediate', implementation: 'native', contexts: SHEETS_ONLY,
  summary: 'An HTML panel inside the editor that works on the active sheet or selection.', problem: 'Users who live in Sheets want tools next to their data.',
  ux: '~300 px single column, compact controls, Close button, refresh-selection action.', whenToUse: ['Actions on selected rows', 'Quick data entry'], whenNotToUse: ['Wide tables, dashboards', 'Mobile users'],
  services: ['HtmlService', 'SpreadsheetApp.getUi()'], functions: ['Ui.showSidebar(html)', 'SpreadsheetApp.getActiveRange()', 'google.script.host.close()'],
  client: ['Single-column layout', 'Refresh selection on demand'], files: ['WebApp.gs (showSidebar)', 'Sidebar.html'],
  connect: ['Bind the script to the spreadsheet (Extensions → Apps Script).', 'Add a menu item that calls showSidebar().'],
  production: ['Use spreadsheets.currentonly scope', 'Keep onOpen fast'], limitations: ['Sidebar width is fixed by Google (≈300 px).', 'No selection-change events reach the sidebar.', 'Desktop editors only.'],
  security: [SEC_RENDER], performance: ['Each action is an async execution'], mockup: 'mockups/navigation/sheets-sidebar.html', mappings: ['sidebar-in-sheets', 'custom-menu'],
  recipes: ['recipes/04-menus-sidebars-dialogs.md'], docs: [DOC.dialogs, DOC.host], keywords: ['sidebar', 'add-on', 'panel', 'selection', 'editor']
});
add({
  id: 'skills-panel', name: 'Skills command center & button panel', category: 'layout', thumb: 'shell', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Interactive button-wise control panel and agent prompt launcher segregating every kit skill across 9 use-wise categories; its data is generated from catalog/src/skills.mjs.',
  problem: 'Developers and non-technical spreadsheet owners struggle to know which skill to load or how to prompt AI agents.',
  ux: 'Tabbed 9 use-wise categories, search filter, clickable skill buttons, slide-out inspector with 1-click agent prompt copy.',
  whenToUse: ['Fast skill discovery across 9 categories', '1-click AI agent prompt generation in Sheets or web apps', 'Quick-action shortcuts (setup, sync, copy links)'],
  whenNotToUse: ['Simple single-function scripts'],
  services: ['HtmlService', 'SpreadsheetApp', 'PropertiesService'], functions: ['SkillPanel.open()', 'openSkillsCommandCenter()', 'apiSkillsGetCatalog()'],
  client: ['Search filter', 'Tab navigation', '1-click prompt generator', 'UI.copy'], files: ['SkillPanel.gs', 'SkillPanel.html', 'SKILL-CATEGORIES.md'],
  connect: ['Include SkillPanel.gs and SkillPanel.html in the project; call openSkillsCommandCenter() from onOpen() menu.'],
  production: ['Open as modal dialog (980x680) or sidebar (300px) with full multi-account cookie immunity.'],
  limitations: ['In-sheet sidebar is restricted to 300px; modal dialog provides full 980px canvas.'],
  security: [SEC_RENDER], performance: ['Catalog loads once in memory; prompts generated locally.'],
  mockup: 'mockups/navigation/skills-panel.html', mappings: ['dialog-in-sheets', 'sidebar-in-sheets'],
  recipes: ['recipes/04-menus-sidebars-dialogs.md'], docs: [DOC.dialogs, DOC.htmlBest], keywords: ['skills', 'command center', 'button panel', 'prompt generator', 'ai prompt', 'categories', 'launcher']
});
add({
  id: 'sheets-modal-dialog', name: 'Modal & modeless dialogs', category: 'layout', thumb: 'modal', complexity: 'basic', implementation: 'native', contexts: SHEETS_ONLY,
  summary: 'Larger HTML UIs opened from the editor with a chosen width and height.', problem: 'Forms and previews that do not fit a sidebar.',
  ux: 'Centered dialog with title; closes itself when done.', whenToUse: ['Wizards, previews, bigger forms inside Sheets'], whenNotToUse: ['Persistent tools (sidebar)'],
  services: ['HtmlService'], functions: ['Ui.showModalDialog(html.setWidth(w).setHeight(h), title)', 'Ui.showModelessDialog()', 'google.script.host.setHeight()'],
  client: ['google.script.host.close()'], files: ['WebApp.gs (showDialog)', 'Dialog.html'], connect: ['Call showDialog() from a menu item.'], production: [],
  limitations: ['Only the user or the dialog can close it.', 'Custom dialogs do not pause the server script.'], security: [], performance: [],
  mockup: 'mockups/navigation/sheets-sidebar.html', mappings: ['dialog-in-sheets'], recipes: ['recipes/04-menus-sidebars-dialogs.md'], docs: [DOC.dialogs], keywords: ['dialog', 'modal', 'popup', 'showModalDialog']
});
add({
  id: 'custom-menu', name: 'Custom spreadsheet menu', category: 'layout', thumb: 'menu', complexity: 'basic', implementation: 'native', contexts: SHEETS_ONLY,
  summary: 'A menu in the Sheets menu bar that runs your functions.', problem: 'Gives non-technical users one obvious place to start automations.',
  ux: 'Native Google menu with items, separators and submenus.', whenToUse: ['Any bound script'], whenNotToUse: ['Web apps'],
  services: ['SpreadsheetApp.getUi()'], functions: ['onOpen(e)', 'Ui.createMenu(name).addItem(label, fn).addToUi()'], client: [], files: ['WebApp.gs (onOpen)'],
  connect: ['Put onOpen in the bound project; reload the spreadsheet.'], production: ['Make every menu function idempotent'],
  limitations: ['onOpen is a simple trigger: 30 s, no services needing authorization.', 'Does not run for view-only users.'], security: ['Menu functions are public and also callable via google.script.run from your pages — keep them harmless.'], performance: [],
  mockup: 'mockups/navigation/sheets-sidebar.html', mappings: ['custom-menu'], recipes: ['recipes/04-menus-sidebars-dialogs.md'], docs: [DOC.menus, DOC.triggers], keywords: ['menu', 'onOpen', 'toolbar']
});
add({
  id: 'native-alert-prompt-toast', name: 'Native alert, prompt & toast', category: 'layout', thumb: 'toast', complexity: 'basic', implementation: 'native', contexts: SHEETS_ONLY,
  summary: 'Built-in Sheets dialogs and the bottom-right toast — no HTML.', problem: 'Quick confirmations and one-line inputs without building UI.',
  ux: 'Ui.alert (buttons), Ui.prompt (text input), Spreadsheet.toast (non-blocking).', whenToUse: ['Yes/No confirmations from menu functions'], whenNotToUse: ['Anything needing validation or layout'],
  services: ['SpreadsheetApp'], functions: ['Ui.alert(title, prompt, Ui.ButtonSet.YES_NO)', 'Ui.prompt(title)', 'Spreadsheet.toast(msg, title, seconds)'], client: [], files: ['Any .gs'],
  connect: ['Call from menu functions (not from triggers without a UI).'], production: [], limitations: ['alert/prompt pause the server script until answered.', 'Toasts are Sheets-only.'], security: [], performance: [],
  mockup: 'mockups/navigation/sheets-sidebar.html', mappings: ['dialog-in-sheets'], recipes: ['recipes/04-menus-sidebars-dialogs.md'], docs: [DOC.dialogs], keywords: ['alert', 'prompt', 'toast', 'confirm']
});

// ============================================================ B. Tables & records
add({
  id: 'crud-data-table', name: 'CRUD data table', category: 'tables', thumb: 'table', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Server-paginated table with search, filters, sorting, inline edits, bulk actions, export and a validated create/edit drawer.', problem: 'Teams manage customers/orders in a sheet but need a safer, friendlier editor.',
  ux: 'Toolbar (search, filter, columns, export), sortable headers, row selection with bulk bar, expandable rows, drawer form, stacked cards on phones.',
  whenToUse: ['Managing records in a Google Sheet', 'Replacing direct sheet editing for non-technical staff'], whenNotToUse: ['Spreadsheet power users who need formulas', 'Datasets beyond tens of thousands of rows (move to a database)'],
  services: DATA, functions: ["api('records.list' | 'records.create' | 'records.update' | 'records.delete' | 'records.bulkUpdate' | 'records.bulkDelete' | 'records.export')", 'Db.query()', 'Db.update(…, { expectedUpdatedAt })'],
  client: ['gasRun() promise wrapper', 'Debounced search + request sequence guard', 'Optimistic inline edit with rollback', 'UI.showFieldErrors', '.table-stack for mobile'],
  files: DATA_FILES.concat(['Customers.html']), connect: CONNECT_TABLE,
  production: ['Declare access rules per table', 'Use soft delete (archivedAt)', 'Keep page size ≤ 100'], limitations: ['Full table read per call', 'Human edits in the sheet are not locked'],
  security: [SEC_RENDER, SEC_SERVER, SEC_FORMULA], performance: ['One read + small writes per action', 'Writes only changed cells (formulas preserved)'],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['server-filter-pagination', 'save-record', 'inline-edit', 'delete-record', 'bulk-actions', 'csv-export'],
  recipes: ['recipes/02-schema-driven-crud.md', 'recipes/03-server-side-pagination-filtering.md', 'recipes/09-locks-concurrency.md'], docs: [DOC.range, DOC.lock, DOC.scriptRun], keywords: ['table', 'crud', 'records', 'grid', 'admin', 'edit', 'list']
});
add({
  id: 'searchable-sortable-table', name: 'Searchable & sortable table', category: 'tables', thumb: 'table', complexity: 'basic', implementation: 'custom', contexts: WIDE,
  summary: 'Search box and clickable column headers with aria-sort.', problem: 'Find records quickly without scrolling.',
  ux: 'Search filters rows; header click toggles asc/desc with an arrow.', whenToUse: ['Any list over ~20 rows'], whenNotToUse: [],
  services: DATA, functions: ["api('records.list', { table, query: { search, sort } })"], client: ['<button class="th-sort" aria-sort>', 'UI.debounce'], files: DATA_FILES,
  connect: CONNECT_TABLE, production: ['Server-side search for private or large data'], limitations: ['Substring search only'], security: [SEC_RENDER], performance: ['Debounce 200–300 ms'],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['searchable-table', 'server-filter-pagination'], recipes: ['recipes/03-server-side-pagination-filtering.md'], docs: [DOC.apgGrid], keywords: ['search', 'sort', 'table']
});
add({
  id: 'pagination-row-selection', name: 'Pagination & row selection', category: 'tables', thumb: 'table', complexity: 'basic', implementation: 'custom', contexts: WIDE,
  summary: 'Page size control, previous/next, “x–y of z”, row checkboxes with select-all-on-page.', problem: 'Large lists stay fast and actionable.',
  ux: 'Footer pager; selected rows highlighted; selection survives page changes.', whenToUse: ['More than one page of rows'], whenNotToUse: [],
  services: DATA, functions: ["api('records.list', { query: { page, pageSize } }) → { total, page, pages }"], client: ['Set of selected ids', 'aria-label per checkbox'], files: DATA_FILES,
  connect: CONNECT_TABLE, production: ['Clamp pageSize server-side (Db caps at 500)'], limitations: [], security: [], performance: ['Only one page crosses the wire'],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['server-filter-pagination', 'bulk-actions'], recipes: ['recipes/03-server-side-pagination-filtering.md'], docs: [DOC.range], keywords: ['pagination', 'pager', 'select', 'checkbox']
});
add({
  id: 'column-visibility-saved-views', name: 'Column visibility & saved views', category: 'tables', thumb: 'filter', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Users hide columns and save filter combinations as named views.', problem: 'Different people need different slices of the same table.',
  ux: 'Columns menu with checkmarks; views dropdown; “Save view” dialog.', whenToUse: ['Wide tables, recurring filters'], whenNotToUse: [],
  services: ['PropertiesService.getUserProperties() (cross-device)'], functions: ['getUserProperties().setProperty("views", json)'], client: ['localStorage (per browser)', 'UI.menu'], files: ['Search.html'],
  connect: ['Start with localStorage; move to UserProperties when users switch devices.'], production: [], limitations: ['UserProperties 9 KB per value', '"Execute as me" web apps store user properties for the owner, not the visitor'],
  security: [], performance: [], mockup: 'mockups/tables/advanced-search-filter.html', mappings: ['user-preferences'], recipes: ['recipes/03-server-side-pagination-filtering.md'], docs: [DOC.properties], keywords: ['columns', 'saved views', 'preferences']
});
add({
  id: 'advanced-filter-builder', name: 'Advanced filter builder', category: 'tables', thumb: 'filter', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Field/operator/value rows (text, enum, number, date) compiled into the Db.query filter grammar.', problem: 'Power users need precise queries without formulas.',
  ux: 'Filter rows with AND chips, live “query sent to server” preview, removable chips above results.', whenToUse: ['Large datasets with many attributes'], whenNotToUse: ['Simple lists (one search box is enough)'],
  services: DATA, functions: ["filters: { status: ['Overdue'], amount: { gte: 7999 }, orderDate: { gte: '2026-09-01' } }"], client: ['Typed operators', 'Compile UI rows → query object'], files: ['Db.gs (matches_)', 'Search.html'],
  connect: CONNECT_TABLE, production: ['Validate fields server-side (Db rejects unknown/hidden fields)'], limitations: ['AND only (no OR groups) in Db.matches_'], security: [SEC_SERVER], performance: ['Full scan per query'],
  mockup: 'mockups/tables/advanced-search-filter.html', mappings: ['server-filter-pagination'], recipes: ['recipes/03-server-side-pagination-filtering.md'], docs: [DOC.range], keywords: ['filter', 'query builder', 'advanced search']
});
add({
  id: 'inline-editing', name: 'Inline editing', category: 'tables', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Edit a cell in place; saves on blur/Enter; Escape cancels; rollback on failure.', problem: 'Fast corrections without opening forms.',
  ux: 'Inputs look like text until hover/focus; success toast; conflict reload.', whenToUse: ['Single-field quick edits'], whenNotToUse: ['Multi-field changes (drawer form)'],
  services: DATA, functions: ["api('records.update', { id, patch, expectedUpdatedAt })"], client: ['Optimistic update', 'Rollback on reject'], files: DATA_FILES,
  connect: CONNECT_TABLE, production: [], limitations: ['One execution per edit'], security: [SEC_SERVER, SEC_FORMULA], performance: [],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['inline-edit', 'optimistic-update'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.range], keywords: ['inline', 'edit', 'cell']
});
add({
  id: 'bulk-actions', name: 'Bulk actions bar', category: 'tables', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'When rows are selected, a bar offers Set status / Delete / Clear.', problem: 'Avoids repeating the same edit dozens of times.',
  ux: 'Bar appears with count; destructive actions confirm.', whenToUse: ['Status changes, archiving'], whenNotToUse: ['Thousands of rows (use a job)'],
  services: DATA, functions: ["api('records.bulkUpdate', { ids, patch })", "api('records.bulkDelete', { ids })"], client: ['UI.confirm before delete'], files: DATA_FILES,
  connect: CONNECT_TABLE, production: ['Cap ids per call (500)'], limitations: [], security: [SEC_SERVER], performance: ['One lock + one batched write'],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['bulk-actions'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.lock], keywords: ['bulk', 'batch', 'multi-select']
});
add({
  id: 'record-detail-drawer', name: 'Expandable rows & detail drawer', category: 'tables', thumb: 'drawer', complexity: 'basic', implementation: 'custom', contexts: WIDE,
  summary: 'Expand a row inline or open a side drawer with details and actions.', problem: 'Shows secondary info without leaving the list.',
  ux: 'Chevron expands; drawer with focus trap, Esc to close.', whenToUse: ['Records with notes/history'], whenNotToUse: [],
  services: ['HtmlService'], functions: ["api('records.get', { table, id })"], client: ['UI.drawer (focus trap)', 'aria-expanded'], files: ['UiKit.html'],
  connect: ['Load details on open if the list payload is slim.'], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['searchable-table'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.apgDialog], keywords: ['drawer', 'detail', 'expand', 'side panel']
});
add({
  id: 'csv-import-export', name: 'CSV import & export', category: 'tables', thumb: 'upload', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Import with column mapping, validation preview and per-row errors; export the current query as CSV.', problem: 'Moving data in and out of the app without manual copy-paste.',
  ux: 'Map columns → preview (bad cells highlighted) → import → error report; Export button downloads a file.', whenToUse: ['Onboarding data, bulk updates'], whenNotToUse: ['Recurring syncs (schedule an API pull)'],
  services: ['SpreadsheetApp', 'Utilities'], functions: ["api('records.import', { table, rows, offset })", "api('records.export', { table, query })", 'Utilities.parseCsv()'],
  client: ['RFC 4180 parser in the browser', 'UI.download (BOM for Excel)'], files: ['Db.gs (importRows, toCsv_)', 'Uploads.html'],
  connect: ['Send ≤500 rows per call; loop chunks client-side.'], production: ['Re-validate everything server-side'], limitations: ['Export capped at 500 rows per call in this kit'],
  security: ['CSV injection: prefix cells starting with = + - @', SEC_FORMULA], performance: ['One write per 500-row chunk'],
  mockup: 'mockups/forms/file-upload-manager.html', mappings: ['csv-import', 'csv-export'], recipes: ['recipes/22-file-uploads-csv-import.md'], docs: [DOC.utilities, DOC.csvInjection], keywords: ['csv', 'import', 'export', 'download', 'spreadsheet upload']
});
add({
  id: 'print-layout', name: 'Print layout', category: 'tables', thumb: 'file', complexity: 'basic', implementation: 'custom', contexts: { sidebar: 'no', dialog: 'yes', webapp: 'yes', external: 'yes' },
  summary: 'Print CSS that hides chrome and keeps cards together.', problem: 'People still print invoices and reports.',
  ux: 'Print button → clean document.', whenToUse: ['Receipts, reports'], whenNotToUse: ['Official documents (generate PDFs)'],
  services: ['HtmlService'], functions: ['window.print()'], client: ['@media print'], files: ['UiKit.html'], connect: ['Add .no-print to controls.'], production: [], limitations: ['Awkward from a sidebar'], security: [], performance: [],
  mockup: 'mockups/business/payment-tracker.html', mappings: ['print-layout'], recipes: ['recipes/15-pdf-reports.md'], docs: [DOC.html], keywords: ['print', 'receipt', 'invoice']
});
add({
  id: 'server-side-pagination', name: 'Server-side pagination for large data', category: 'tables', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Only one page of results crosses the wire; totals and pages come from the server.', problem: 'Keeps the UI fast and data private on big sheets.',
  ux: 'Pager shows “1–20 of 2,400”.', whenToUse: ['1,000+ rows or row-level privacy'], whenNotToUse: [],
  services: DATA, functions: ['Db.query(table, { page, pageSize })'], client: ['Request counter to drop stale responses'], files: ['Db.gs'], connect: CONNECT_TABLE,
  production: ['Pre-aggregate for dashboards'], limitations: ['Full scan per call'], security: [SEC_SERVER], performance: ['Fine to tens of thousands of rows'],
  mockup: 'mockups/tables/advanced-search-filter.html', mappings: ['server-filter-pagination', 'large-data'], recipes: ['recipes/03-server-side-pagination-filtering.md'], docs: [DOC.sheetsGuide], keywords: ['pagination', 'large', 'performance']
});
add({
  id: 'records-page', name: 'Records page from the schema', category: 'tables', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WEB,
  summary: 'One page for any table in Schemas.gs: search, a filter, pages of 25 records as a list or as cards, a form built from the field rules, links to other tables by name, CSV export.',
  problem: 'Every new table needs a list and a form; one hand-made page per table repeats the same code and falls behind the schema.',
  ux: 'Toolbar (search, a filter on the first choice field, count), list or cards, a ⋯ menu per record (edit and archive, or view for read-only people), a drawer form with errors next to the fields, pager.',
  whenToUse: ['Own tables of a generated app (create-app adds the page)', 'Admin screens for simple tables'], whenNotToUse: ['Screens with their own workflow (approvals, a board) — build a page from a mockup', 'Sheets sidebars (300 px)'],
  services: DATA, functions: ["api('records.schema', { table }) → Db.describe", "api('records.list' | 'records.options' | 'records.create' | 'records.update' | 'records.delete' | 'records.export')"],
  client: ['Columns from list: true fields, else the first five', 'Form controls by field type', 'Link picker that searches on the server', 'Sequence guard on every list call'],
  files: ['RecordsPage.html', 'AppShell.html', 'UiKit.html', 'Api.gs', 'Db.gs', 'Schemas.gs', 'KitPages.gs (KIT_PAGES entry)'],
  connect: ["Add a KIT_PAGES entry { file: 'RecordsPage', table: 'WorkOrders', title, section, icon, minRole } — create-app writes it for own tables", "view: 'cards' in that entry shows the records as cards"],
  production: ['Give the table an access block', 'Mark list columns (list: true) and the naming field (title)', 'Add an archivedAt field to archive instead of deleting'],
  limitations: ['Export: the first 500 matching rows', 'Reads the whole table per call, like records.list'],
  security: [SEC_RENDER, SEC_SERVER, SEC_FORMULA], performance: ['One records.list call per page of rows; one records.options call per linked table'],
  mockup: 'mockups/tables/records-page.html', mappings: ['server-filter-pagination', 'save-record', 'delete-record', 'csv-export'],
  recipes: ['recipes/02-schema-driven-crud.md', 'recipes/32-new-app-from-blueprint.md'], docs: [DOC.htmlTemplates, DOC.lock, DOC.scriptRun], keywords: ['records page', 'schema', 'generic page', 'own table', 'cards', 'list', 'form', 'link field']
});

// ============================================================ C. Forms & data entry
add({
  id: 'simple-validated-form', name: 'Validated form', category: 'forms', thumb: 'form', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'A form with labels, help text, required markers, client checks and server field errors.', problem: 'Bad data in the sheet breaks automations later.',
  ux: 'Inline errors under fields, focus moves to the first error, busy submit button.', whenToUse: ['Any data entry'], whenNotToUse: [],
  services: ['HtmlService', 'Validate.gs'], functions: ["api('records.create', { table, record })", 'Validate.record(schema, input, { mode })'], client: ['UI.formData', 'UI.showFieldErrors', 'UI.busy'],
  files: ['Validate.gs', 'Api.gs', 'Form.html'], connect: CONNECT_TABLE, production: ['Server validation is the authority'], limitations: [], security: [SEC_FORMULA, 'Unknown fields are dropped (no mass assignment).'], performance: [],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['submit-form'], recipes: ['recipes/07-validate-sanitize-inputs.md'], docs: [DOC.communication], keywords: ['form', 'validation', 'input', 'data entry']
});
add({
  id: 'multi-step-wizard', name: 'Multi-step wizard', category: 'forms', thumb: 'wizard', complexity: 'advanced', implementation: 'custom', contexts: { sidebar: 'limited', dialog: 'yes', webapp: 'yes', external: 'yes' },
  summary: 'Steps with progress, per-step validation, review screen and server errors that jump to the right step.', problem: 'Long forms overwhelm users and get abandoned.',
  ux: 'Progress bar of steps, Back/Continue, review with Edit links, success screen with reference.', whenToUse: ['Registrations, onboarding, applications'], whenNotToUse: ['Short forms (one page is faster)'],
  services: ['HtmlService', 'CacheService', 'MailApp'], functions: ["api('registrations.submit', { data }) → { reference }", 'submitRegistration_()'],
  client: ['Steps rendered from functions', 'FIELD_STEP map for server errors', 'aria-current="step"'], files: ['AppRoutes.gs', 'Schemas.gs (Registrations)', 'Register.html'],
  connect: ['Public form: deploy a web app (Execute as: Me, Access: Anyone).'], production: ['Honeypot + throttle', 'Confirmation email with escaped values'],
  limitations: ['Anonymous visitors have no identity'], security: ['Public endpoint: validate every field; keep helpers private_'], performance: ['One write on submit'],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['submit-form', 'public-form-spam'], recipes: ['recipes/07-validate-sanitize-inputs.md', 'recipes/27-forms-workflows.md'], docs: [DOC.webApps, DOC.communication], keywords: ['wizard', 'stepper', 'multi-step', 'registration', 'onboarding']
});
add({
  id: 'conditional-fields', name: 'Conditional fields & sections', category: 'forms', thumb: 'form', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Sections appear based on answers (minor → guardian; corporate → company).', problem: 'Ask only what is relevant.',
  ux: 'Re-render the step when a controlling field changes; required-ness follows visibility.', whenToUse: ['Branching forms'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['Server re-checks the same conditions'], client: ['State object + re-render'], files: ['Register.html'], connect: ['Mirror conditions in server validation.'],
  production: [], limitations: [], security: ['Never trust hidden fields; validate conditions server-side'], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['submit-form'], recipes: ['recipes/07-validate-sanitize-inputs.md'], docs: [DOC.communication], keywords: ['conditional', 'dynamic', 'branching']
});
add({
  id: 'searchable-select', name: 'Searchable select (combobox)', category: 'forms', thumb: 'combo', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Type to filter a list, arrow keys to move, Enter to pick.', problem: 'Native selects with 50+ options are slow to use.',
  ux: 'Listbox under the input; aria-activedescendant; free text allowed if configured.', whenToUse: ['Cities, customers, products'], whenNotToUse: ['< 7 options (radio/select)'],
  services: ['HtmlService'], functions: ["api('records.list', { query: { search, pageSize: 6 } }) (remote options)"], client: ['role=combobox/listbox/option', 'Debounce'], files: ['UiKit.html'],
  connect: ['Preload small lists; query the server for large ones.'], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['search-autocomplete'], recipes: ['recipes/17-search-autocomplete.md'], docs: [DOC.apgCombobox], keywords: ['combobox', 'autocomplete', 'select', 'typeahead']
});
add({
  id: 'date-time-inputs', name: 'Date, time & range inputs', category: 'forms', thumb: 'calendar', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Native date/time/datetime-local inputs parsed in the project time zone.', problem: 'Dates shift by a day when parsed as UTC.',
  ux: 'Native pickers; min/max; range pairs validated (from ≤ to).', whenToUse: ['Bookings, due dates, reports'], whenNotToUse: [],
  services: ['Utilities', 'Session'], functions: ['Utilities.parseDate(text, Session.getScriptTimeZone(), pattern)', 'parseDateInput_()'], client: ['<input type="date">', 'Send yyyy-MM-dd strings'], files: ['Utils.gs'],
  connect: ['Set timeZone in appsscript.json.'], production: [], limitations: ['Date objects cannot cross google.script.run'], security: [], performance: [],
  mockup: 'mockups/reports/report-builder.html', mappings: ['time-zone-display'], recipes: ['recipes/08-dates-time-zones.md'], docs: [DOC.utilities, DOC.session], keywords: ['date', 'time', 'range', 'timezone']
});
add({
  id: 'file-upload-dropzone', name: 'File upload dropzone', category: 'forms', thumb: 'upload', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Drag-and-drop or click to upload to a Drive folder with progress, validation and retry.', problem: 'Collect documents/photos from staff or clients.',
  ux: 'Dropzone, queue with progress, rejected files explained, uploaded list with links.', whenToUse: ['Small documents and images'], whenNotToUse: ['Large media (tens of MB+)'],
  services: ['DriveApp', 'Utilities'], functions: ["api('files.upload', { name, mimeType, base64 })", 'DriveFiles.upload()'], client: ['FileReader.readAsDataURL + onprogress', 'Keyboard-accessible dropzone'], files: ['DriveFiles.gs', 'Uploads.html'],
  connect: ['Set UPLOAD_FOLDER_ID in Script Properties.'], production: ['Allowlist types; sniff magic bytes; cap size'], limitations: ['google.script.run max payload undocumented — test'], security: ['Do not expose ScriptApp.getOAuthToken() to the page'], performance: ['Base64 +33%'],
  mockup: 'mockups/forms/file-upload-manager.html', mappings: ['file-upload'], recipes: ['recipes/22-file-uploads-csv-import.md'], docs: [DOC.driveApp, DOC.mdnFileReader], keywords: ['upload', 'file', 'drive', 'dropzone', 'attachment']
});
add({
  id: 'image-library', name: 'Image library & picture links', category: 'forms', thumb: 'upload', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Upload a photo (shrunk in the browser first) and get a link: private inside the app, or public with "anyone with the link"; show any picture by URL.', problem: 'Pages need product photos, profile pictures and logos, but Apps Script cannot serve image files and photos are too big to send as they are.',
  ux: 'Pick → preview with new size → name and description → private or public link; picture cards with Copy link, Make public/private, Delete; tiles for missing pictures.', whenToUse: ['Product, profile and document pictures', 'Logos and pictures that emails or Docs show (public link)'], whenNotToUse: ['Video or large media', 'Pictures that must never be reachable by link (keep them private)'],
  services: ['DriveApp (one folder, File.setSharing)', 'Utilities.base64Decode/base64Encode', 'Db (Images table)'], functions: ["api('images.upload', { name, mimeType, base64, alt, share })", "api('images.get', { id }) → data: URI", "api('images.update', { id, share })", 'UI.image(src|app-image:id)', 'UI.prepareImage(file, { maxSide, maxBytes })'], client: ['Canvas resize and re-encode before upload (UI.prepareImage)', 'URL allowlist: https and data:image only; app-image:<id> resolved once per page'], files: ['modules/Images.gs', 'Schemas.gs (Images)', 'UiKit.html', 'PageImages.html'],
  connect: ['Set IMAGES_FOLDER_ID to a Drive folder the app account can write.', 'Show pictures with UI.image(record.photo) where photo holds an https URL or app-image:<id>.'], production: ['Private by default; turn on the public link per picture', 'Check type by magic bytes; refuse SVG', 'Describe every picture (alt text)'], limitations: ['No image MIME type in ContentService: private pictures travel as data: URIs', 'The public link form (drive.google.com/thumbnail) is a community pattern, unverified', 'Admins can turn off link sharing'], security: ['Anyone with a public link can see the picture', 'Never put a picture URL into the page without UI.image (javascript: and SVG are refused)'], performance: ['Shrink before upload; serve at most 2 MB per picture', 'Base64 +33%'],
  mockup: 'mockups/forms/image-library.html', mappings: ['file-upload'], recipes: ['recipes/36-images-and-photo-urls.md', 'recipes/22-file-uploads-csv-import.md'], docs: [DOC.driveFile, DOC.driveAccess, DOC.contentMimeType, DOC.driveApiFiles, DOC.mdnCanvasToBlob], keywords: ['image', 'photo', 'picture', 'url', 'link', 'logo', 'gallery', 'avatar', 'thumbnail']
});
add({
  id: 'repeatable-field-groups', name: 'Repeatable field groups', category: 'forms', thumb: 'form', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Add/remove repeated sets of fields (family members, line items).', problem: 'Variable-length data in one submission.',
  ux: '“+ Add” button, remove per group, cap with explanation.', whenToUse: ['Line items, dependents'], whenNotToUse: [],
  services: ['Validate.gs (json field)'], functions: ["Store as a json field or child rows (e.g. OrderLines table)"], client: ['Array in state, re-render'], files: ['Register.html'],
  connect: ['Small lists: one json column. Large/queryable lists: a child table keyed by parent id.'], production: ['Cap the count server-side'], limitations: ['A cell holds at most 50,000 characters'], security: [], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['submit-form'], recipes: ['recipes/07-validate-sanitize-inputs.md'], docs: [DOC.sheetsLimits], keywords: ['repeatable', 'line items', 'dynamic rows']
});
add({
  id: 'review-confirmation', name: 'Review & confirmation screen', category: 'forms', thumb: 'wizard', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Summary of answers with Edit links, consent checkbox, success screen with reference.', problem: 'Prevents mistakes before an irreversible submit.',
  ux: 'Definition list; success state with next steps.', whenToUse: ['Wizards, payments, bookings'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['Db.nextNumber_() for references'], client: ['role=status on success'], files: ['Register.html'], connect: [], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['submit-form'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.communication], keywords: ['review', 'confirm', 'summary', 'success']
});
add({
  id: 'draft-autosave', name: 'Draft autosave & resume', category: 'forms', thumb: 'form', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Answers saved locally while typing; a banner offers to resume.', problem: 'Long forms lose work on refresh or connection drops.',
  ux: '“Draft saved” hint; Resume/Discard banner.', whenToUse: ['Long forms'], whenNotToUse: ['Shared computers with sensitive data (or clear on submit)'],
  services: ['PropertiesService.getUserProperties() (optional server drafts)'], functions: ['Optional: api("drafts.save", { formId, data })'], client: ['UI.storage (localStorage with try/catch)', 'Debounced save'], files: ['Register.html'],
  connect: ['Start with localStorage; add server drafts if users switch devices.'], production: ['Do not store sensitive data in drafts'], limitations: ['localStorage can be unavailable in the sandbox'], security: ['Drafts on shared devices are readable by the next user'], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['user-preferences'], recipes: ['recipes/07-validate-sanitize-inputs.md'], docs: [DOC.properties], keywords: ['draft', 'autosave', 'resume']
});
add({
  id: 'dynamic-form-builder', name: 'Schema-driven form builder', category: 'forms', thumb: 'builder', complexity: 'advanced', implementation: 'custom', contexts: WEB,
  summary: 'Admins build forms from a palette; generates preview, a Db schema and FormApp code.', problem: 'New forms without code changes.',
  ux: 'Palette, sortable canvas (DnD + buttons), properties panel, preview/schema/code tabs.', whenToUse: ['Many similar forms owned by admins'], whenNotToUse: ['One fixed form'],
  services: ['PropertiesService or a _Forms sheet', 'FormApp (optional)'], functions: ["api('forms.saveDefinition', { title, fields })", 'FormApp.create(title).addTextItem()…'], client: ['HTML5 DnD + keyboard', 'Code generated as text'], files: ['Forms.gs', 'FormsAdmin.html'],
  connect: ['Store definitions as JSON; render them with the same component code.'], production: ['Version definitions', 'Never eval definitions'], limitations: ['FormApp branching is limited compared with the Forms UI'], security: ['Treat definitions as data'], performance: [],
  mockup: 'mockups/forms/dynamic-form-builder.html', mappings: ['submit-form', 'google-form-processing'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.formApp], keywords: ['form builder', 'schema', 'dynamic form']
});
add({
  id: 'google-forms-integration', name: 'Google Forms + onFormSubmit', category: 'forms', thumb: 'form', complexity: 'basic', implementation: 'native', contexts: { sidebar: 'no', dialog: 'no', webapp: 'no', external: 'no' },
  summary: 'Native Google Form with a script that reacts to each submission.', problem: 'Surveys and intake without building UI.',
  ux: 'Google’s form UI; your script sends emails, updates rows, creates tasks.', whenToUse: ['Simple intake, surveys'], whenNotToUse: ['Custom logic during the form (live pricing, lookups)'],
  services: ['FormApp', 'ScriptApp', 'MailApp'], functions: ["ScriptApp.newTrigger('onFormSubmitInstalled').forSpreadsheet(ss).onFormSubmit().create()", 'e.namedValues'], client: [], files: ['Triggers.gs', 'FormWorkflows.gs'],
  connect: ['Link the form to the spreadsheet; install the trigger from one service account.'], production: ['Validate e.namedValues; forms accept anything typed'], limitations: ['Script-created responses do not fire triggers'], security: ['Escape values in emails'], performance: [],
  mockup: null, limitationNote: 'No HTML mockup: the UI is the native Google Forms editor/viewer. See recipes/27-forms-workflows.md for the trigger code.',
  mappings: ['google-form-processing'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.formApp, DOC.events], keywords: ['google forms', 'onFormSubmit', 'survey']
});

// ============================================================ D. Dashboards & analytics
add({
  id: 'kpi-cards', name: 'KPI stat tiles', category: 'dashboards', thumb: 'kpi', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Headline numbers with delta vs a named period and a sparkline.', problem: 'Owners want the state of the business in five seconds.',
  ux: 'One hero number, 3–4 supporting tiles, goal meter, “Updated” time.', whenToUse: ['Dashboards, sidebars (1–2 tiles)'], whenNotToUse: ['Many numbers (use a table)'],
  services: ['SpreadsheetApp', 'CacheService'], functions: ["api('dashboard.kpis', { from, to })", 'dashboardKpis_()'], client: ['Charts.sparkline', 'Intl.NumberFormat (₹, compact)'], files: ['AppRoutes.gs', 'Dashboard.html'],
  connect: ['Aggregate with Db.all() on the server; return numbers only.'], production: ['Cache per range'], limitations: [], security: [], performance: ['One call for all tiles'],
  mockup: 'mockups/dashboards/dashboard-kpi.html', mappings: ['kpi-cards'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.cache], keywords: ['kpi', 'metric', 'stat', 'tile', 'dashboard']
});
add({
  id: 'trend-comparison', name: 'Trend indicators & period comparison', category: 'dashboards', thumb: 'kpi', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Up/down deltas colored by meaning plus the comparison period named in text.', problem: 'A number alone does not say if things improved.',
  ux: '▲ 13.9% vs previous 30 days (icon + text, not color alone).', whenToUse: ['Every KPI'], whenNotToUse: [],
  services: ['SpreadsheetApp'], functions: ['Return current and previous values from one route'], client: ['.delta.up/.down/.flat'], files: ['Dashboard.html'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/dashboards/dashboard-kpi.html', mappings: ['kpi-cards'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.wcagContrast], keywords: ['delta', 'trend', 'comparison', 'growth']
});
add({
  id: 'line-area-charts', name: 'Line & area charts', category: 'dashboards', thumb: 'line', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Change over time with crosshair tooltip, legend, end label and table view.', problem: 'Spot trends and seasonality.',
  ux: '2px lines, hairline grid, crosshair snaps to dates, keyboard arrows move the readout.', whenToUse: ['Time series, up to ~4 series'], whenNotToUse: ['Unordered categories'],
  services: ['HtmlService'], functions: ['Return { x: [ISO dates], series: [{ name, values }] }'], client: ['Charts.line(el, opts)', 'Table view toggle'], files: ['UiKit.html (charts.js)'],
  connect: ['Aggregate per day/week server-side.'], production: ['One y-axis per chart'], limitations: ['No zoom/pan in charts.js'], security: ['Labels inserted with textContent'], performance: ['Dozens to hundreds of points'],
  mockup: 'mockups/charts/chart-gallery.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.charts], keywords: ['line chart', 'area chart', 'trend', 'time series']
});
add({
  id: 'bar-column-charts', name: 'Bar & column charts (grouped, stacked, horizontal)', category: 'dashboards', thumb: 'bar', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Compare categories; stacked for composition; horizontal for rankings.', problem: 'Which plan/city/channel performs best?',
  ux: '≤24px bars with rounded data-ends, 2px gaps, per-bar tooltip, value labels when they fit.', whenToUse: ['Category comparisons, rankings'], whenNotToUse: ['Long time series (line)'],
  services: ['HtmlService'], functions: ['Return { categories, series }'], client: ['Charts.bar(el, { stacked, horizontal, onSelect })'], files: ['UiKit.html (charts.js)'],
  connect: [], production: ['≤ 8 series; fold the rest into Other'], limitations: [], security: [], performance: [],
  mockup: 'mockups/charts/chart-gallery.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.charts], keywords: ['bar chart', 'column chart', 'stacked', 'ranking']
});
add({
  id: 'donut-pie-charts', name: 'Donut chart', category: 'dashboards', thumb: 'donut', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Share of a total for 2–5 parts with center total and percentage legend.', problem: 'How is revenue split by payment method?',
  ux: 'Segments separated by surface gaps; tooltip and table view.', whenToUse: ['Few parts, clearly different sizes'], whenNotToUse: ['Many slices or close values'],
  services: ['HtmlService'], functions: ['Return [{ label, value }]'], client: ['Charts.donut'], files: ['UiKit.html (charts.js)'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/charts/chart-gallery.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.charts], keywords: ['pie', 'donut', 'share', 'composition']
});
add({
  id: 'scatter-charts', name: 'Scatter plot', category: 'dashboards', thumb: 'scatter', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Relationship between two measures per item, up to 3 groups.', problem: 'Do long-tenure customers spend more?',
  ux: '8px dots with surface ring, 24px hit targets, tooltip with both values.', whenToUse: ['Correlation, outliers'], whenNotToUse: ['Time series'],
  services: ['HtmlService'], functions: ['Return { series: [{ name, points: [{ x, y, label }] }] }'], client: ['Charts.scatter'], files: ['UiKit.html (charts.js)'], connect: [], production: ['Sample large populations'], limitations: ['Max 3 colored groups'], security: [], performance: ['A few hundred points'],
  mockup: 'mockups/dashboards/dashboard-analytics.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.charts], keywords: ['scatter', 'correlation', 'bubble']
});
add({
  id: 'funnel-chart', name: 'Funnel / conversion chart', category: 'dashboards', thumb: 'funnel', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Stages with counts and step conversion percentages.', problem: 'Where do leads drop off?',
  ux: 'Horizontal bars per stage with “n · %” labels.', whenToUse: ['Ordered stages'], whenNotToUse: ['Unordered categories'],
  services: ['HtmlService'], functions: ['Return [{ label, value }] in stage order'], client: ['Charts.funnel'], files: ['UiKit.html (charts.js)'], connect: [], production: [], limitations: ['No native funnel in Google Charts or Sheets'], security: [], performance: [],
  mockup: 'mockups/crm/crm-pipeline.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.charts], keywords: ['funnel', 'conversion', 'pipeline']
});
add({
  id: 'goal-progress', name: 'Goal & progress meters', category: 'dashboards', thumb: 'kpi', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Progress bar toward a target with numbers in text.', problem: 'Are we on track for the month?',
  ux: 'role=progressbar with aria-valuenow; color shifts near limits.', whenToUse: ['Targets, quotas, job progress'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['Return { done, target }'], client: ['.progress'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/dashboards/dashboard-kpi.html', mappings: ['kpi-cards', 'job-status'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.html], keywords: ['progress', 'goal', 'target', 'meter']
});
add({
  id: 'date-range-filter-dashboard', name: 'Dashboard filter row', category: 'dashboards', thumb: 'filter', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'One row of filters (date presets, dimensions) that scopes every number and chart below it.', problem: 'Numbers must agree across charts.',
  ux: 'Presets first; refetch keeps the frame (dimmed) instead of flashing.', whenToUse: ['Analytics pages'], whenNotToUse: [],
  services: ['SpreadsheetApp', 'CacheService'], functions: ["api('analytics.summary', { days, plan, channel })"], client: ['Charts.setLoading(true)', 'Stale-response guard'], files: ['Analytics.gs', 'Analytics.html'],
  connect: ['Return all aggregates for the slice in one response.'], production: ['Cache per filter combination'], limitations: [], security: [], performance: ['One call per filter change'],
  mockup: 'mockups/dashboards/dashboard-analytics.html', mappings: ['kpi-cards', 'charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.cache], keywords: ['filters', 'date range', 'analytics', 'slice']
});
add({
  id: 'drill-down-detail', name: 'Drill-down from charts', category: 'dashboards', thumb: 'drawer', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Click (or Enter on) a bar to see the underlying records in a drawer.', problem: 'From “this week is high” to “which orders”.',
  ux: 'Focusable marks with role=button; drawer with a table.', whenToUse: ['Analytics with explainable totals'], whenNotToUse: [],
  services: ['SpreadsheetApp'], functions: ["api('analytics.drill', { weekStart, … })"], client: ['Charts.bar({ onSelect })', 'UI.drawer'], files: ['Analytics.gs'], connect: [], production: ['Paginate drill results'], limitations: [], security: ['Apply the same access rules as the list views'], performance: [],
  mockup: 'mockups/dashboards/dashboard-analytics.html', mappings: ['charts', 'server-filter-pagination'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.apgDialog], keywords: ['drill down', 'details', 'click chart']
});
add({
  id: 'activity-feed', name: 'Activity feed & timeline', category: 'dashboards', thumb: 'list', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Recent events with avatars and relative times; timelines for record history.', problem: 'What just happened?',
  ux: 'List with “5 minutes ago”; timeline dots colored by status.', whenToUse: ['Dashboards, record details'], whenNotToUse: [],
  services: ['SpreadsheetApp'], functions: ['Db.query(table, { sort: createdAt desc, pageSize: 10 })'], client: ['UI.format.relative', '.timeline'], files: ['Dashboard.html'], connect: [], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/dashboards/dashboard-kpi.html', mappings: ['audit-log'], recipes: ['recipes/19-errors-logging.md'], docs: [DOC.html], keywords: ['activity', 'feed', 'timeline', 'history']
});
add({
  id: 'dashboard-export-refresh', name: 'Dashboard refresh & export', category: 'dashboards', thumb: 'kpi', complexity: 'basic', implementation: 'custom', contexts: WIDE,
  summary: 'Manual refresh with busy state, “Updated hh:mm”, CSV of the aggregates.', problem: 'Trust in the numbers and reuse elsewhere.',
  ux: 'Refresh button spinner; export downloads the table behind the chart.', whenToUse: ['All dashboards'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['UI.download(filename, csv)'], client: ['UI.busy'], files: ['UiKit.html'], connect: [], production: ['Prefer refresh over constant polling'], limitations: [], security: [], performance: [],
  mockup: 'mockups/dashboards/dashboard-analytics.html', mappings: ['csv-export', 'live-refresh'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.htmlRestrictions], keywords: ['refresh', 'export', 'download']
});
add({
  id: 'native-sheets-charts', name: 'Native Sheets charts (EmbeddedChart)', category: 'dashboards', thumb: 'bar', complexity: 'basic', implementation: 'native', contexts: { sidebar: 'no', dialog: 'no', webapp: 'no', external: 'no' },
  summary: 'Charts created by script inside the spreadsheet that update with the data.', problem: 'Users who stay in Sheets want charts there.',
  ux: 'Standard Sheets chart objects.', whenToUse: ['Reports living in the spreadsheet'], whenNotToUse: ['App UIs (use HTML charts)'],
  services: ['SpreadsheetApp'], functions: ['sheet.newChart().setChartType(Charts.ChartType.COLUMN).addRange(range).setPosition(r, c, 0, 0).build()', 'sheet.insertChart(chart)'], client: [], files: ['Reports.gs'],
  connect: ['Point the chart at a summary range your job maintains.'], production: [], limitations: ['Less styling control than HTML'], security: [], performance: [],
  mockup: 'mockups/charts/chart-gallery.html', mappings: ['charts'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.embeddedChart], keywords: ['sheets chart', 'embedded chart', 'native chart']
});
add({
  id: 'looker-studio-embed', name: 'Looker Studio dashboards', category: 'dashboards', thumb: 'kpi', complexity: 'basic', implementation: 'native', contexts: { sidebar: 'no', dialog: 'no', webapp: 'limited', external: 'yes' },
  summary: 'Google’s BI tool connected to the sheet; embed or share the report.', problem: 'Read-only dashboards without code.',
  ux: 'Drag-and-drop BI reports.', whenToUse: ['Self-serve analytics, scheduled PDF emails'], whenNotToUse: ['Interactive editing, custom workflows'],
  services: ['(Looker Studio, not Apps Script)'], functions: ['—'], client: [], files: [],
  connect: ['Connect Looker Studio to the spreadsheet; share or embed.'], production: [], limitations: ['Separate product; data freshness depends on connector caching'], security: ['Sharing permissions are managed in Looker Studio'], performance: [],
  mockup: null, limitationNote: 'Not an Apps Script UI: build the dashboard in Looker Studio and link to it from your app.',
  mappings: ['charts', 'large-data'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.lookerStudio], keywords: ['looker studio', 'bi', 'report']
});

// ============================================================ E. Business applications
add({
  id: 'mini-crm', name: 'Mini CRM (contacts, deals, activities)', category: 'business', thumb: 'crm', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Customers, deals by stage, activity log and a weighted forecast on Google Sheets.', problem: 'Small teams outgrow a single contact sheet but not into Salesforce.',
  ux: 'Pipeline board/list, deal drawer with timeline, KPI strip.', whenToUse: ['Teams under ~10 sellers, thousands of deals'], whenNotToUse: ['Email sync, sequences, large teams'],
  services: DATA, functions: ["api('records.list', { table: 'Deals' })", "api('deals.activities' | 'deals.logActivity')"], client: ['Board/list toggle', 'Charts.funnel'], files: ['Schemas.gs (Customers, Deals, Activities)', 'AppRoutes.gs', 'Pipeline.html'],
  connect: CONNECT_TABLE, production: ['Owner-based ownRows if reps should only see theirs'], limitations: ['No email sync'], security: [SEC_SERVER], performance: [],
  mockup: 'mockups/crm/crm-pipeline.html', mappings: ['server-filter-pagination', 'save-record', 'charts'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.spreadsheetApp], keywords: ['crm', 'contacts', 'deals', 'sales']
});
add({
  id: 'sales-pipeline', name: 'Sales pipeline board', category: 'business', thumb: 'kanban', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Deals grouped by stage with totals and probabilities.', problem: 'See the whole pipeline and its value at a glance.',
  ux: 'Stage columns with sum and count, value bars, deal cards.', whenToUse: ['Stage-based sales'], whenNotToUse: [],
  services: DATA, functions: ["api('records.update', { table: 'Deals', patch: { stage } })"], client: ['Optimistic stage change'], files: ['Pipeline.html'],
  connect: CONNECT_TABLE, production: ['Probabilities in a settings table'], limitations: [], security: [SEC_SERVER], performance: [],
  mockup: 'mockups/crm/crm-pipeline.html', mappings: ['drag-drop-reorder', 'kpi-cards'], recipes: ['recipes/23-charts-dashboards.md'], docs: [DOC.spreadsheetApp], keywords: ['pipeline', 'deals', 'forecast', 'stages']
});
add({
  id: 'kanban-board', name: 'Kanban board', category: 'business', thumb: 'kanban', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Status columns with drag-and-drop, keyboard moves, WIP limits and optimistic saves.', problem: 'Visual task flow for small teams.',
  ux: 'Cards with priority, assignee, due date; rollback with announcement on failure.', whenToUse: ['Tasks, content calendars, hiring'], whenNotToUse: ['Real-time collaboration by many users'],
  services: DATA, functions: ["api('tasks.move', { id, status, position, expectedUpdatedAt })"], client: ['HTML5 DnD', 'Alt+Arrow keys', 'Fractional positions', 'aria-live'], files: ['AppRoutes.gs', 'Schemas.gs (Tasks)', 'Board.html'],
  connect: CONNECT_TABLE, production: ['Renumber positions occasionally'], limitations: ['No live sync; refresh on tab focus'], security: [SEC_SERVER], performance: ['One row write per move'],
  mockup: 'mockups/kanban/kanban-board.html', mappings: ['drag-drop-reorder', 'optimistic-update'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.mdnDnd], keywords: ['kanban', 'board', 'tasks', 'drag and drop', 'trello']
});
add({
  id: 'task-project-management', name: 'Task & project management', category: 'business', thumb: 'kanban', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Tasks with assignees, due dates, labels and projects; board and list views.', problem: 'Lightweight project tracking next to the team’s data.',
  ux: 'Filters by assignee, overdue highlighting, project progress bars.', whenToUse: ['Small internal projects'], whenNotToUse: ['Complex dependencies (use a PM tool)'],
  services: DATA, functions: ["api('records.list', { table: 'Tasks', query })"], client: ['Board + list'], files: ['Schemas.gs (Tasks)'],
  connect: CONNECT_TABLE, production: ['Daily digest email per assignee via a trigger'], limitations: [], security: [], performance: [],
  mockup: 'mockups/kanban/kanban-board.html', mappings: ['server-filter-pagination', 'scheduled-automation'], recipes: ['recipes/11-trigger-management.md'], docs: [DOC.installable], keywords: ['tasks', 'projects', 'todo']
});
add({
  id: 'appointment-scheduler', name: 'Calendar & appointment booking', category: 'business', thumb: 'calendar', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Month grid, day agenda, slot picker and double-booking-safe booking with Google Calendar invites.', problem: 'Clients book sessions without back-and-forth.',
  ux: 'Keyboard-navigable grid, available/taken slots, conflict message, time zone stated.', whenToUse: ['Coaching, clinics, consultations'], whenNotToUse: ['High-volume public booking with payments first'],
  services: ['CalendarApp', 'LockService', 'Utilities'], functions: ["api('appointments.range' | 'appointments.availability' | 'appointments.book')"], client: ['Roving tabindex grid', 'Slot toggle buttons'], files: ['AppRoutes.gs', 'Schemas.gs (Appointments)', 'Calendar.html'],
  connect: ['Set BOOKING.CALENDAR_ID and hours in AppRoutes.gs; add the calendar scope.'], production: ['Re-check clashes inside the lock', 'Event first, row second, delete event on failure'], limitations: ['Calendar event creation quotas'], security: ['Calendar titles are never sent to the client'], performance: [],
  mockup: 'mockups/calendars/calendar-scheduler.html', mappings: ['calendar-booking', 'time-zone-display'], recipes: ['recipes/26-calendar-booking.md'], docs: [DOC.calendarApp], keywords: ['calendar', 'booking', 'appointments', 'scheduler', 'availability']
});
add({
  id: 'inventory-orders', name: 'Inventory & stock movements', category: 'business', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Products with stock bars, reorder alerts and an append-only movement log.', problem: 'Know what to reorder; audit every change.',
  ux: 'Low/out filters, adjust dialog previewing new stock, history drawer.', whenToUse: ['Small shops, studios, clinics'], whenNotToUse: ['High-frequency e-commerce'],
  services: DATA, functions: ["api('inventory.adjust', { productId, type, quantity, reason })", 'Computed column formula via Db (stockValue)'], client: ['Preview before save'], files: ['Inventory.gs (modules: inventory.*)', 'Schemas.gs (Products, StockMovements)', 'Inventory.html'],
  connect: CONNECT_TABLE, production: ['Send deltas, compute stock on the server under the lock'], limitations: ['LockService serializes writes'], security: [SEC_SERVER], performance: [],
  mockup: 'mockups/business/inventory-management.html', mappings: ['save-record', 'audit-log'], recipes: ['recipes/09-locks-concurrency.md'], docs: [DOC.lock], keywords: ['inventory', 'stock', 'products', 'orders', 'warehouse']
});
add({
  id: 'customer-portal', name: 'Customer portal', category: 'business', thumb: 'portal', complexity: 'advanced', implementation: 'custom', contexts: { sidebar: 'no', dialog: 'no', webapp: 'yes', external: 'limited' },
  summary: 'Customers see their sessions, invoices and profile; cancel within policy; pay via link.', problem: 'Fewer “when is my session / what do I owe” messages.',
  ux: 'Mobile-first tabs: Overview, Sessions, Payments, Profile.', whenToUse: ['Clients with Google accounts'], whenNotToUse: ['Clients without Google accounts (needs your own auth)'],
  services: ['Session', 'SpreadsheetApp', 'UrlFetchApp'], functions: ["api('portal.overview' | 'portal.sessions' | 'portal.payments' | 'portal.saveProfile')", "api('appointments.cancel')", "api('payments.link')"], client: ['ARIA tabs', 'target=_blank for payment pages'], files: ['Portal.gs (modules: portal.*, appointments.cancel)', 'Payments.gs (modules: payments.link)', 'WebApp.gs', 'Schemas.gs (ownRows)', 'Portal.html'],
  connect: ['Choose the identity model first (User accessing vs own sign-in).', 'Add customers to _Users with role customer.'], production: ['Rate-limit actions', 'Server-side prices only'], limitations: ['Each customer authorizes the app once (User accessing)'], security: ['Identity from Session, never from the client', SEC_SERVER], performance: [],
  mockup: 'mockups/portals/customer-portal.html', mappings: ['row-level-security', 'user-identity-roles', 'payment-collection'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.session, DOC.webApps], keywords: ['portal', 'client portal', 'self service', 'members']
});
add({
  id: 'payment-installment-tracker', name: 'Payment & installment tracker', category: 'business', thumb: 'table', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Installment ledger with overdue detection, payment recording, reminders and receipts.', problem: 'Chasing payments by hand loses money.',
  ux: 'Status tabs, overdue rows marked, row actions, bulk reminders job.', whenToUse: ['Programs paid in installments, memberships'], whenNotToUse: ['Full accounting (use accounting software)'],
  services: ['SpreadsheetApp', 'UrlFetchApp', 'MailApp', 'ScriptApp'], functions: ["api('payments.summary' | 'payments.record' | 'payments.remind')", "api('jobs.start', { type: 'sendOverdueReminders' })", 'Daily trigger markOverduePayments: Due → Overdue'], client: ['Job progress polling', 'Print CSS receipt'], files: ['Payments.gs (modules: payments.*, sendOverdueReminders, markOverduePayments)', 'Schemas.gs (Payments)', 'Jobs.gs', 'Messaging.gs', 'Razorpay.gs'],
  connect: CONNECT_TABLE, production: ['Mark Paid only from verified sources', 'Idempotent reminders'], limitations: ['Email/URL Fetch quotas'], security: [SEC_SERVER], performance: ['Reminders in job batches'],
  mockup: 'mockups/business/payment-tracker.html', mappings: ['payment-collection', 'send-whatsapp', 'long-running-task'], recipes: ['recipes/16-email-whatsapp-messaging.md', 'recipes/10-checkpointed-batch-jobs.md'], docs: [DOC.mailApp, DOC.quotas], keywords: ['payments', 'installments', 'emi', 'overdue', 'collections', 'reminders']
});
add({
  id: 'invoice-receipt', name: 'Invoice & receipt', category: 'business', thumb: 'file', complexity: 'basic', implementation: 'custom', contexts: WIDE,
  summary: 'Printable invoice/receipt preview; PDF generated from a Docs template.', problem: 'Professional documents without manual formatting.',
  ux: 'Preview modal with Print; PAID stamp on receipts.', whenToUse: ['Billing'], whenNotToUse: ['Tax-compliant e-invoicing (use dedicated software)'],
  services: ['DocumentApp', 'DriveApp'], functions: ['Reports.pdfFromDocTemplate(templateId, folderId, name, values)'], client: ['@media print'], files: ['Reports.gs'],
  connect: ['Create a Docs template with {{placeholders}}.'], production: ['Sequential numbers via Db.nextNumber_ inside the lock'], limitations: ['Docs created per day quota'], security: ['Values inserted literally (no HTML/regex)'], performance: [],
  mockup: 'mockups/business/payment-tracker.html', mappings: ['pdf-generation', 'print-layout'], recipes: ['recipes/15-pdf-reports.md'], docs: [DOC.documentApp], keywords: ['invoice', 'receipt', 'pdf', 'billing']
});
add({
  id: 'employee-attendance', name: 'Employee attendance', category: 'business', thumb: 'table', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Check-in/out with server timestamps and a daily status list.', problem: 'Simple attendance without a separate HR system.',
  ux: 'Big “Check in” button; today’s list with On time / Late / Not checked in.', whenToUse: ['Small teams on Google Workspace'], whenNotToUse: ['Payroll-grade time tracking'],
  services: ['Session', 'SpreadsheetApp'], functions: ["api('attendance.checkIn' | 'attendance.today')"], client: [], files: ['People.gs (modules: attendance.*)', 'Schemas.gs (Attendance)'],
  connect: ['Identity from Session; time from new Date() on the server.'], production: ['One check-in per user per day (unique key email+date)'], limitations: ['Location verification is not available reliably in the sandbox'], security: ['Never accept client timestamps'], performance: [],
  mockup: 'mockups/admin/user-management.html', mappings: ['user-identity-roles'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.session], keywords: ['attendance', 'check in', 'hr', 'employees']
});
add({
  id: 'approval-workflow', name: 'Approval workflow', category: 'business', thumb: 'workflow', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Submit → approve/reject with notes, no self-approval, email notifications, timeline.', problem: 'Purchases, leave and refunds need accountable decisions.',
  ux: 'Inbox tabs, detail drawer with timeline, decision buttons.', whenToUse: ['Single-level approvals'], whenNotToUse: ['Complex multi-level routing (workflow engine)'],
  services: ['LockService', 'MailApp', 'Session'], functions: ["api('requests.submit' | 'requests.decide' | 'requests.list')", 'decideRequest_()'], client: ['Note required when rejecting'], files: ['AppRoutes.gs', 'Schemas.gs (Requests)', 'Approvals.html'],
  connect: CONNECT_TABLE, production: ['Escalation trigger for stale requests', 'Amount thresholds per role'], limitations: [], security: ['readOnly status fields', 'Server identity'], performance: [],
  mockup: 'mockups/business/approval-workflow.html', mappings: ['approval-workflow', 'user-identity-roles'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.lock, DOC.mailApp], keywords: ['approval', 'workflow', 'request', 'leave', 'purchase']
});
add({
  id: 'helpdesk-ticketing', name: 'Helpdesk & support ticketing', category: 'business', thumb: 'list', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Ticket queues with SLA countdowns, customer thread replies, internal notes, and staff assignment.', problem: 'Customer support inquiries get lost in raw inboxes without accountable SLAs.',
  ux: 'Inbox split view, status/priority badges, SLA countdown pills, thread messages with internal notes.', whenToUse: ['Customer support', 'Internal IT helpdesk'], whenNotToUse: ['Enterprise call center with multi-tier telephony'],
  services: ['SpreadsheetApp', 'Session', 'LockService'], functions: ["api('helpdesk.createTicket' | 'helpdesk.reply' | 'helpdesk.assign' | 'helpdesk.close' | 'helpdesk.slaAudit')"], client: ['Split list/detail layout', 'Internal note checkbox'], files: ['Helpdesk.gs', 'Schemas.gs (Tickets, TicketComments)'],
  connect: ['Pair with GmailSync for automated inbound email ingestion.'], production: ['Hourly SLA audit job with breach notifications', 'Lock-protected comment thread writes'], limitations: [], security: ['Field validation on customer input', 'Admin-only SLA audit'], performance: ['Paginated ticket lists'],
  mockup: 'mockups/business/helpdesk-tickets.html', mappings: ['searchable-table', 'approval-workflow'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.session, DOC.lock], keywords: ['helpdesk', 'tickets', 'support', 'sla', 'comments', 'inbox']
});
add({
  id: 'hr-portal', name: 'HR directory & leave portal', category: 'business', thumb: 'users', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Employee directory with annual leave quota tracking, request submission, and manager approval workflows.', problem: 'Leave balances and employee records scattered across spreadsheets without quota enforcement.',
  ux: 'Directory roster, leave quota progress bars, approval/rejection modals with note prompts.', whenToUse: ['Small-to-medium team HR', 'Employee leave management'], whenNotToUse: ['Complex payroll-grade tax deductions'],
  services: ['SpreadsheetApp', 'Session', 'LockService'], functions: ["api('hr.requestLeave' | 'hr.decideLeave' | 'hr.onboardEmployee' | 'hr.getQuota')"], client: ['Leave quota fill bars', 'Approval decision modals'], files: ['HR.gs', 'Schemas.gs (Employees, LeaveRequests)'],
  connect: ['Sync approved leaves to team Google Calendar with CalendarSync.'], production: ['Deduct days under lock upon approval', 'Annual quota reset background job'], limitations: [], security: ['Server identity validation', 'No self-approval of leave'], performance: [],
  mockup: 'mockups/business/hr-portal.html', mappings: ['approval-workflow', 'user-identity-roles'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.session, DOC.lock], keywords: ['hr', 'employees', 'leave', 'vacation', 'directory', 'quota']
});
add({
  id: 'ai-copilot', name: 'AI Sheet Copilot & Assistant', category: 'business', thumb: 'command', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Conversational assistant with natural language sheet querying, schema tool calling, and action confirmation.', problem: 'Users struggle with manual table filters and complex multi-step spreadsheet workflows.',
  ux: 'Chat stream with suggestion chips, markdown replies, and interactive tool execution cards.', whenToUse: ['Natural language data queries', 'Automated task execution with human confirmation'], whenNotToUse: ['Offline environments without AI API keys'],
  services: ['Session', 'UrlFetchApp'], functions: ["api('ai.chat' | 'ai.query' | 'ai.executeTool')", 'AiTools.queryByNaturalLanguage()', 'AiTools.dispatch()'], client: ['Markdown stream', 'Action confirmation buttons'], files: ['AiTools.gs', 'AiClient.gs', 'AppRoutes.gs'],
  connect: ['Configure GEMINI_API_KEY or ANTHROPIC_API_KEY in Script Properties.'], production: ['Enforce caller role access before tool dispatch', 'Human-in-the-loop confirmation before destructive actions'], limitations: [], security: ['Safe dispatcher allowlist', 'Redacted secret keys in chat'], performance: ['Fast-path local caching'],
  mockup: 'mockups/business/ai-copilot.html', mappings: ['ai-text', 'ai-agent-access'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.session], keywords: ['ai', 'copilot', 'assistant', 'chat', 'llm', 'gemini', 'claude', 'tools']
});
add({
  id: 'whatsapp-panel', name: 'WhatsApp panel (self-hosted OpenWA gateway)', category: 'business', thumb: 'list', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Read and answer WhatsApp chats in the app: an OpenWA server you host keeps the session online; Apps Script stores the messages in a sheet, sends replies and enforces safe-sending rules.',
  problem: 'Apps Script cannot hold a WhatsApp Web session (no browser, no lasting connections, 6-minute runs), and the official Cloud API needs approved templates for messages you start.',
  ux: 'Connection card, chat list with unread counts, message bubbles, a composer that confirms before a first message to a new chat.', whenToUse: ['Small teams replying to customers who wrote first', 'Internal tools and prototypes'], whenNotToUse: ['Regulated or large-scale messaging (health, finance, EU/EEA end users): use the WhatsApp Cloud API', 'Bulk or cold messaging'],
  services: ['UrlFetchApp', 'SpreadsheetApp', 'LockService', 'CacheService', 'ScriptApp'], functions: ["api('wa.status' | 'wa.chats' | 'wa.messages' | 'wa.seen' | 'wa.send' | 'wa.check' | 'wa.refresh')", 'OpenWA.sendText(to, text, { idempotencyKey })', 'OpenWA.poll()', 'openwaPoll() (trigger, every 5 minutes)'], client: ['Chat list / thread split view', 'Sent, delivered, read or not delivered on each reply; messages typed on the phone', 'One send key per message, so a retry is never sent twice', 'Confirmation dialog for new chats'], files: ['OpenWA.gs', 'WaPanel.gs', 'Schemas.gs (WaMessages)'],
  connect: ['Script Properties OPENWA_BASE_URL, OPENWA_API_KEY and OPENWA_SESSION_ID, then install the triggers.'], production: ['A dedicated number and an operator key scoped to its session', 'Incoming messages polled in arrival order and de-duplicated by WhatsApp message id', 'Delivery statuses followed for 48 hours, only forward', 'An Idempotency-Key on every send; caps on new chats a day and sends a minute'], limitations: ['Unofficial gateway: the number can be restricted or banned', 'Photos and files are not downloaded', 'New messages arrive within about 5 minutes'], security: ['https only; the key lives in Script Properties', 'Every route needs the editor role', 'Messages are personal data in an internal sheet, pruned after 90 days'], performance: ['100 messages per list page; a 3-minute budget per poll'],
  mockup: 'mockups/business/whatsapp-panel.html', mappings: ['send-whatsapp'], recipes: ['recipes/16-email-whatsapp-messaging.md'], docs: [DOC.openwa, DOC.openwaApi, DOC.openwaRisk, DOC.whatsappCloud, DOC.urlFetch], keywords: ['whatsapp', 'openwa', 'chat', 'inbox', 'messages', 'gateway', 'self-hosted']
});
add({
  id: 'event-checkin', name: 'Event registration & check-in', category: 'business', thumb: 'workflow', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Live attendee check-in console, unique ticket code validation and venue capacity tracking.', problem: 'Long registration queues and duplicate event check-ins without live synchronization.',
  ux: 'Rapid ticket code scan input, live capacity utilization gauge, attendee roster with verified status.', whenToUse: ['Conferences, workshops, meetups'], whenNotToUse: ['Reserved seating stadium ticketing'],
  services: ['SpreadsheetApp', 'HtmlService', 'LockService'], functions: ["api('events.create' | 'events.register' | 'events.checkIn' | 'events.stats')"], client: ['Rapid barcode/ticket scan input', 'Real-time capacity gauge'], files: ['Events.gs', 'Schemas.gs (Events, EventAttendees)', 'PdfEngine.gs'],
  connect: ['Issue PDF ticket passes with PdfEngine.ticketPdf (ticket code as text; not wired to the page, no QR code).'], production: ['Enforce venue capacity under lock during registration', 'One-time check-in validation'], limitations: [], security: ['Ticket code uniqueness enforcement', 'Honeypot protection on public registration'], performance: [],
  mockup: 'mockups/business/event-checkin.html', mappings: ['submit-form', 'pdf-generation'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.lock], keywords: ['events', 'check-in', 'attendees', 'tickets', 'capacity', 'qr code']
});
add({
  id: 'booking-registration', name: 'Booking & registration', category: 'business', thumb: 'wizard', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Public sign-up or event registration with confirmation email and reference number.', problem: 'Collect structured registrations without spam.',
  ux: 'Wizard or single form; success screen; email confirmation.', whenToUse: ['Programs, workshops, events'], whenNotToUse: ['Ticketing with seat maps/payments-first'],
  services: ['HtmlService', 'MailApp', 'CacheService'], functions: ["api('registrations.submit', { data })"], client: ['Honeypot field'], files: ['AppRoutes.gs (submitRegistration_)'],
  connect: ['Deploy as a public web app.'], production: ['Throttle and validate'], limitations: ['No CAPTCHA built in'], security: ['Public endpoint hardening'], performance: [],
  mockup: 'mockups/forms/multi-step-form.html', mappings: ['public-form-spam', 'submit-form'], recipes: ['recipes/27-forms-workflows.md'], docs: [DOC.webApps], keywords: ['registration', 'signup', 'event', 'booking']
});
add({
  id: 'campaign-messaging', name: 'Campaign & messaging manager', category: 'business', thumb: 'campaign', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Audience filters, WhatsApp template variable mapping, preview, quota-aware launch and delivery stats.', problem: 'Reminders and announcements to hundreds of clients without spam or double sends.',
  ux: 'Live audience count (opt-outs excluded), phone preview, schedule/throttle, progress with accepted/delivered/read/failed.', whenToUse: ['Opted-in client messaging'], whenNotToUse: ['Tens of thousands of recipients (dedicated platform)'],
  services: ['UrlFetchApp', 'MailApp', 'ScriptApp', 'SpreadsheetApp'], functions: ["api('campaigns.audienceCount' | 'campaigns.launch' | 'campaigns.stats')", 'WhatsApp.sendTemplate()', 'Jobs (sendCampaign handler)'], client: ['Debounced count', 'textContent preview'], files: ['Campaigns.gs', 'WhatsApp.gs', 'Messaging.gs', 'Jobs.gs'],
  connect: ['Approve templates in WhatsApp Manager first.', 'Store consent per contact.'], production: ['Consent and opt-out handling', 'Idempotent sends per (campaign, contact)'], limitations: ['Accepted ≠ delivered', 'Quotas'], security: ['Never send to non-consenting contacts'], performance: ['Throttled batches in a job'],
  mockup: 'mockups/automation/campaign-manager.html', mappings: ['send-whatsapp', 'send-email', 'long-running-task', 'job-status'], recipes: ['recipes/16-email-whatsapp-messaging.md', 'recipes/10-checkpointed-batch-jobs.md'], docs: [DOC.whatsappCloud, DOC.mailApp], keywords: ['campaign', 'whatsapp', 'broadcast', 'bulk message', 'email blast', 'marketing']
});
add({
  id: 'admin-control-panel', name: 'Settings & admin control panel', category: 'business', thumb: 'settings', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Validated settings with unsaved-changes guard and write-only secret fields.', problem: 'Change behaviour without editing code; rotate keys safely.',
  ux: 'Section nav, sticky save bar, Replace/Test for secrets, danger zone.', whenToUse: ['Any app with integrations'], whenNotToUse: [],
  services: ['PropertiesService'], functions: ["api('settings.get' | 'settings.save' | 'settings.setSecret' | 'settings.testIntegration')"], client: ['beforeunload guard', 'Dirty tracking'], files: ['Settings.gs', 'Config.gs'],
  connect: ['Allowlist keys server-side.'], production: ['Never return secrets'], limitations: ['Script Properties are visible to script editors'], security: ['Admin-only routes', 'Redacted logs'], performance: [],
  mockup: 'mockups/admin/settings-configuration.html', mappings: ['app-settings'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.properties], keywords: ['settings', 'configuration', 'admin', 'api keys', 'secrets']
});
add({
  id: 'report-builder', name: 'Report builder', category: 'business', thumb: 'bar', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Pick dataset, filters, group-by, metric and chart; export, print or schedule by email.', problem: 'Ad-hoc reporting without spreadsheet gymnastics.',
  ux: 'Config panel + preview (chart + table); schedule dialog.', whenToUse: ['Recurring management reports'], whenNotToUse: ['Complex BI (Looker Studio/BigQuery)'],
  services: ['SpreadsheetApp', 'MailApp', 'ScriptApp'], functions: ["api('reports.run' | 'reports.schedule')", 'Hourly trigger runScheduledReports reading _ReportSchedules'], client: ['Charts.*', 'UI.download'], files: ['Analytics.gs (modules: reports.*, DATASETS allowlist)', 'Schemas.gs (ReportSchedules)'],
  connect: ['Allowlist datasets/fields/metrics on the server.'], production: ['One dispatcher trigger, not one per schedule'], limitations: ['20 triggers per user per script'], security: ['Never build formulas from raw client strings'], performance: ['Aggregate server-side'],
  mockup: 'mockups/reports/report-builder.html', mappings: ['charts', 'scheduled-automation', 'csv-export'], recipes: ['recipes/23-charts-dashboards.md', 'recipes/11-trigger-management.md'], docs: [DOC.installable], keywords: ['report', 'builder', 'pivot', 'group by', 'schedule']
});

// ============================================================ F. Advanced interactions
add({
  id: 'modal-drawer-popover', name: 'Modals, drawers & menus', category: 'interactions', thumb: 'modal', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Accessible overlays: focus trap, Escape to close, focus returns to the trigger.', problem: 'Focused tasks without losing context.',
  ux: 'Modal for decisions, drawer for details, menu for actions.', whenToUse: ['Forms, details, row actions'], whenNotToUse: ['Nested modals'],
  services: ['HtmlService'], functions: ['—'], client: ['UI.modal', 'UI.drawer', 'UI.menu (arrow keys)'], files: ['UiKit.html'], connect: [], production: [], limitations: ['Inside a sidebar, overlays are limited to the 300 px panel'], security: [], performance: [],
  mockup: 'mockups/tables/crud-data-table.html', mappings: [], recipes: ['recipes/06-client-server-calls.md'], docs: [DOC.apgDialog], keywords: ['modal', 'drawer', 'popover', 'menu', 'overlay']
});
add({
  id: 'command-palette', name: 'Command palette & shortcuts', category: 'interactions', thumb: 'command', complexity: 'intermediate', implementation: 'custom', contexts: WEB,
  summary: 'Ctrl/Cmd+K opens a searchable list of pages and actions; “?” lists shortcuts.', problem: 'Power users move faster with the keyboard.',
  ux: 'Filter as you type, arrow keys, Enter runs, Esc closes.', whenToUse: ['Apps with many destinations/actions'], whenNotToUse: ['Sidebars'],
  services: ['HtmlService'], functions: ['—'], client: ['UI.shortcut', 'aria-activedescendant'], files: ['UiKit.html'], connect: [], production: ['Shortcuts ignore typing in inputs'], limitations: ['Browser/OS may reserve some key combos'], security: [], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: ['spa-navigation'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.apgCombobox], keywords: ['command palette', 'keyboard', 'shortcuts', 'ctrl k']
});
add({
  id: 'drag-and-drop', name: 'Drag and drop', category: 'interactions', thumb: 'kanban', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'HTML5 DnD for reordering and moving, always with a keyboard/menu alternative.', problem: 'Direct manipulation of order and status.',
  ux: 'Drop indicators; dragging card dims.', whenToUse: ['Boards, ordering, builders'], whenNotToUse: ['Touch-first apps without alternatives'],
  services: ['HtmlService'], functions: ["api('tasks.move', …)"], client: ['dragstart/dragover/drop', 'Alt+Arrow keys'], files: ['Board.html'], connect: [], production: [], limitations: ['HTML5 DnD is unreliable on touch devices'], security: [], performance: [],
  mockup: 'mockups/kanban/kanban-board.html', mappings: ['drag-drop-reorder'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.mdnDnd], keywords: ['drag', 'drop', 'reorder', 'sortable']
});
add({
  id: 'toasts-banners-alerts', name: 'Toasts, banners & alerts', category: 'interactions', thumb: 'toast', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Non-blocking toasts (with Undo/Retry), inline alerts and dismissible banners.', problem: 'Users need to know what happened.',
  ux: 'Success 4 s, errors 7 s with role=alert, actions inside toasts.', whenToUse: ['After every action'], whenNotToUse: ['Critical decisions (use a modal)'],
  services: ['HtmlService', 'Spreadsheet.toast (Sheets native)'], functions: ['—'], client: ['UI.toast(msg, { type, action })', '.alert'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/navigation/notification-center.html', mappings: ['in-app-notifications'], recipes: ['recipes/06-client-server-calls.md'], docs: [DOC.dialogs], keywords: ['toast', 'snackbar', 'alert', 'banner', 'undo']
});
add({
  id: 'confirm-dialog', name: 'Confirmation dialogs for destructive actions', category: 'interactions', thumb: 'modal', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Names what will happen and to what; danger-styled confirm.', problem: 'Prevents accidental deletes and sends.',
  ux: 'Title states the action and object count; Cancel is default focus-safe.', whenToUse: ['Delete, send, archive'], whenNotToUse: ['Reversible actions (prefer Undo)'],
  services: ['HtmlService'], functions: ['—'], client: ['UI.confirm → Promise<boolean>'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/tables/crud-data-table.html', mappings: ['delete-record'], recipes: ['recipes/02-schema-driven-crud.md'], docs: [DOC.apgDialog], keywords: ['confirm', 'delete', 'are you sure']
});
add({
  id: 'autocomplete-search', name: 'Search with suggestions', category: 'interactions', thumb: 'combo', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Typeahead suggestions from the server with keyboard selection.', problem: 'Find a record without knowing its exact name.',
  ux: 'Suggestions after 2 characters, debounced; Enter searches.', whenToUse: ['Customer/order lookup'], whenNotToUse: [],
  services: DATA, functions: ["api('records.list', { query: { search, pageSize: 6 } })"], client: ['Combobox pattern', 'Stale-response guard'], files: ['Search.html'], connect: CONNECT_TABLE, production: [], limitations: ['Substring only'], security: [SEC_RENDER], performance: ['Debounce 200 ms'],
  mockup: 'mockups/tables/advanced-search-filter.html', mappings: ['search-autocomplete'], recipes: ['recipes/17-search-autocomplete.md'], docs: [DOC.apgCombobox], keywords: ['autocomplete', 'typeahead', 'suggestions', 'lookup']
});
add({
  id: 'optimistic-ui', name: 'Optimistic updates with rollback', category: 'interactions', thumb: 'kanban', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Apply changes instantly, revert on server failure with a clear message.', problem: 'Hides 0.3–1.5 s server latency.',
  ux: 'Instant change; on failure revert + toast + aria-live.', whenToUse: ['Status changes, moves, toggles'], whenNotToUse: ['Payments and irreversible actions'],
  services: ['HtmlService'], functions: ['expectedUpdatedAt → CONFLICT'], client: ['Snapshot + restore'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/kanban/kanban-board.html', mappings: ['optimistic-update'], recipes: ['recipes/06-client-server-calls.md'], docs: [DOC.communication], keywords: ['optimistic', 'rollback', 'instant']
});
add({
  id: 'background-job-progress', name: 'Background job progress & control', category: 'interactions', thumb: 'job', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Start jobs, watch progress, cancel, retry failures, see history and quota headroom.', problem: 'Long tasks must not freeze the UI or die at 6 minutes.',
  ux: 'Run buttons, indeterminate bar while queued, percent while running, history table.', whenToUse: ['Bulk sends, syncs, imports'], whenNotToUse: ['Sub-second actions'],
  services: ['ScriptApp', 'LockService', 'MailApp.getRemainingDailyQuota()'], functions: ["api('jobs.start' | 'jobs.get' | 'jobs.list' | 'jobs.cancel')", "api('triggers.list' | 'triggers.install')", "api('ops.quota' | 'ops.jobTypes')"], client: ['Polling with back-off; pause when hidden'], files: ['Jobs.gs', 'Triggers.gs', 'Ops.gs (modules: ops.*)', 'Ops.html'],
  connect: ['Run installTriggers() once from the service account.'], production: ['Idempotent steps', 'maxAttempts'], limitations: ['Trigger start latency', 'Trigger runtime quotas'], security: ["Admin routes only for triggers"], performance: ['Each poll is an execution'],
  mockup: 'mockups/automation/automation-control-center.html', mappings: ['long-running-task', 'job-status', 'scheduled-automation'], recipes: ['recipes/10-checkpointed-batch-jobs.md', 'recipes/18-job-status-tracking.md'], docs: [DOC.installable, DOC.quotas], keywords: ['job', 'queue', 'progress', 'background', 'automation', 'trigger']
});
add({
  id: 'execution-logs-viewer', name: 'Execution log viewer', category: 'interactions', thumb: 'list', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Filterable app logs with details, error-rate chart and auto-refresh.', problem: 'Diagnose problems without opening the script editor.',
  ux: 'Level filter, search, new rows highlighted, details drawer with JSON.', whenToUse: ['Admin/ops'], whenNotToUse: ['End users'],
  services: ['SpreadsheetApp', 'console'], functions: ["api('logs.recent', { limit, level })", 'Log.recent()'], client: ['Visibility-aware polling with back-off'], files: ['Log.gs', 'Logs.html'], connect: [], production: ['Redact secrets'], limitations: ['Capped sheet; full history in Cloud Logging'], security: ['Admin only'], performance: [],
  mockup: 'mockups/automation/execution-logs-monitor.html', mappings: ['audit-log', 'live-refresh'], recipes: ['recipes/19-errors-logging.md'], docs: [DOC.logging], keywords: ['logs', 'monitoring', 'errors', 'audit']
});
add({
  id: 'polling-live-refresh', name: 'Polling & live refresh', category: 'interactions', thumb: 'list', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Near-real-time updates by polling only while visible, with back-off on errors.', problem: 'Fresh data without a push channel.',
  ux: 'Auto-refresh toggle, “Updated hh:mm”, paused state when hidden.', whenToUse: ['Monitors, job progress'], whenNotToUse: ['Chat or live collaboration'],
  services: ['HtmlService'], functions: ['Any read route'], client: ['visibilitychange', 'setTimeout with back-off'], files: ['Logs.html'], connect: [], production: ['15–60 s intervals'], limitations: ['No push in Apps Script'], security: [], performance: ['Each poll = execution'],
  mockup: 'mockups/automation/execution-logs-monitor.html', mappings: ['live-refresh'], recipes: ['recipes/18-job-status-tracking.md'], docs: [DOC.mdnVisibility], keywords: ['polling', 'refresh', 'live', 'realtime']
});
add({
  id: 'notification-center', name: 'Notification center', category: 'interactions', thumb: 'bell', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'In-app inbox grouped by day plus per-user delivery preferences.', problem: 'Important events get lost in email.',
  ux: 'Unread/All, mark read, links to the related screen; preference matrix.', whenToUse: ['Multi-user apps'], whenNotToUse: [],
  services: ['SpreadsheetApp (Db: _Notifications, _NotificationPrefs)', 'MailApp (email channel)'], functions: ["api('notifications.list' | 'notifications.markRead' | 'notifications.prefs.get' | 'notifications.prefs.save')", 'NotificationsModule.notify(recipient, event, { title, body, link, kind })'], client: ['aria-live'], files: ['Notifications.gs', 'Schemas.gs'], connect: ['Copy templates/modules/Notifications.gs; call NotificationsModule.notify() from your own routes.'], production: ['Prune old notifications (pruneNotifications trigger)'], limitations: ['No push', 'WhatsApp channel needs an approved template per event'], security: ['Filter by server identity', 'Links limited to #…, ?… and https://'], performance: [],
  mockup: 'mockups/navigation/notification-center.html', mappings: ['in-app-notifications', 'user-preferences'], recipes: ['recipes/18-job-status-tracking.md'], docs: [DOC.properties], keywords: ['notifications', 'inbox', 'bell', 'alerts']
});
add({
  id: 'user-roles-permissions', name: 'Users, roles & permissions', category: 'interactions', thumb: 'users', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Manage the _Users table; see a permission matrix generated from schemas.', problem: 'Who can see and change what must be explicit.',
  ux: 'Inline role select, active switch, last-admin guard, matrix with “all/own/—”.', whenToUse: ['Any multi-user app'], whenNotToUse: [],
  services: ['Session', 'CacheService', 'SpreadsheetApp'], functions: ["api('users.list' | 'users.save' | 'permissions.matrix')", 'Auth.context()', 'Auth.require()', 'Auth.invalidate()'], client: ['Optimistic toggle with rollback'], files: ['People.gs (modules: users.*, permissions.matrix)', 'Auth.gs', 'Schemas.gs (Users)'], connect: ['Run setupDatabase(); the first runner becomes admin.'], production: ['Log role changes', 'Protect the _Users range'], limitations: ['Sheet editors can bypass the app'], security: ['Roles only as reliable as identity'], performance: ['Role cache 5 min'],
  mockup: 'mockups/admin/user-management.html', mappings: ['user-identity-roles', 'row-level-security'], recipes: ['recipes/24-auth-roles-row-security.md'], docs: [DOC.session], keywords: ['users', 'roles', 'permissions', 'rbac', 'access control']
});
add({
  id: 'accessibility-keyboard', name: 'Accessibility & keyboard navigation', category: 'interactions', thumb: 'command', complexity: 'intermediate', implementation: 'custom', contexts: ALL,
  summary: 'Visible focus, skip link, ARIA patterns, keyboard alternatives for pointer interactions.', problem: 'Everyone must be able to use the app.',
  ux: 'Tab order follows layout; Escape closes; arrow keys in composite widgets.', whenToUse: ['Always'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['—'], client: [':focus-visible rings', 'aria-live regions', 'reduced-motion + forced-colors support'], files: ['UiKit.html'], connect: [], production: ['Test with keyboard only'], limitations: [], security: [], performance: [],
  mockup: 'mockups/navigation/app-shell.html', mappings: [], recipes: ['recipes/20-testing.md'], docs: [DOC.apgDialog, DOC.wcagContrast], keywords: ['accessibility', 'a11y', 'keyboard', 'aria', 'screen reader']
});

// ============================================================ G. Design system
add({
  id: 'company-branding', name: 'Company branding (white-label)', category: 'design', thumb: 'tokens', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'App and company name, logo, brand colour, address, tax id, locale and currency set by admins and applied to every page, invoice and email.', problem: 'One app for different companies, or a company that rebrands, without code changes.',
  ux: 'Settings → Branding with live preview; logo upload or URL; any colour adjusted for readable contrast in light and dark themes.', whenToUse: ['Any app you hand to a client or reuse for another business'], whenNotToUse: [],
  services: ['PropertiesService', 'CacheService', 'SpreadsheetApp (_Assets sheet holds an uploaded logo)', 'HtmlOutput.setTitle / setFaviconUrl'],
  functions: ['getBranding_()', 'appName_()', "api('settings.uploadLogo' | 'settings.removeLogo')"], client: ['UI.brand.apply / current / set / palette / logo', 'UI.format.locale() / currency()'],
  files: ['Branding.gs', 'Config.gs (APP.BRAND)', 'modules/Settings.gs', 'AppShell.html', 'UiKit.html'],
  connect: ['Fill Settings → Branding, or set APP.NAME / APP.BRAND in Config.gs (tools/create-app.mjs writes them).'],
  production: ['Check one page at 390 px dark after changing the logo or colour'], limitations: ['An uploaded logo cannot be the favicon (setFaviconUrl needs an image URL)', 'Uploaded logo at most 48 KB'],
  security: ['Admin-only upload, checked by magic bytes; SVG refused', 'Stored values re-validated before they reach CSS, Intl or <img>'], performance: ['Branding cached 10 minutes; cleared on save'],
  mockup: 'mockups/admin/settings-configuration.html', mappings: ['app-settings'], recipes: ['recipes/30-company-branding.md'], docs: [DOC.htmlOutput, DOC.properties, DOC.wcagContrast], keywords: ['branding', 'white label', 'logo', 'company name', 'brand colour', 'currency', 'locale']
});
add({
  id: 'design-tokens-themes', name: 'Design tokens & light/dark themes', category: 'design', thumb: 'tokens', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'CSS custom properties for color, type, spacing, radius, elevation; system/light/dark themes.', problem: 'Consistent look and painless rebranding.',
  ux: 'Theme follows the OS or a stored choice; contrast checked live.', whenToUse: ['Every app'], whenNotToUse: [],
  services: ['HtmlService include()'], functions: ["<?!= include('UiKit') ?>"], client: ['[data-theme] + prefers-color-scheme', 'UI.theme.set()'], files: ['UiKit.html (generated from mockups/shared/ui.css)'], connect: ['Include UiKit once per page.'], production: ['Re-check contrast after changing --primary'], limitations: ['localStorage may be blocked'], security: [], performance: ['No external fonts'],
  mockup: 'mockups/design-system/design-system.html', mappings: [], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.htmlTemplates, DOC.wcagContrast], keywords: ['design system', 'tokens', 'theme', 'dark mode', 'css variables']
});
add({
  id: 'status-badges-avatars', name: 'Badges, tags & avatars', category: 'design', thumb: 'tokens', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Status badges (color + text), removable tags, initials avatars with stable colors.', problem: 'Scannable status and identity in dense lists.',
  ux: 'Never color alone; tags removable with labelled buttons.', whenToUse: ['Tables, cards'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['—'], client: ['UI.badge', 'UI.avatar'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [SEC_RENDER], performance: [],
  mockup: 'mockups/design-system/design-system.html', mappings: [], recipes: [], docs: [DOC.wcagContrast], keywords: ['badge', 'tag', 'avatar', 'status', 'chip']
});
add({
  id: 'responsive-breakpoints', name: 'Responsive breakpoints', category: 'design', thumb: 'tokens', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Layouts adapt at 1100/860/640 px; tables stack into cards on phones.', problem: 'Same app on desktop, tablet and phone.',
  ux: 'No horizontal page scroll; 16 px gutters.', whenToUse: ['Web apps'], whenNotToUse: ['Sidebars are always narrow'],
  services: ['HtmlService'], functions: ["addMetaTag('viewport', …)"], client: ['CSS grid + media queries', '.table-stack'], files: ['UiKit.html'], connect: ['Set the viewport via addMetaTag.'], production: ['Test at 390 px'], limitations: [], security: [], performance: [],
  mockup: 'mockups/design-system/design-system.html', mappings: ['web-app-page'], recipes: ['recipes/05-templated-web-app.md'], docs: [DOC.webApps], keywords: ['responsive', 'mobile', 'breakpoints']
});
add({
  id: 'focus-contrast-states', name: 'Focus, contrast & interaction states', category: 'design', thumb: 'tokens', complexity: 'basic', implementation: 'custom', contexts: ALL,
  summary: 'Hover, focus, disabled, busy, error and selected states defined once.', problem: 'Predictable, accessible interactions.',
  ux: '2px focus ring; aria-busy on loading buttons; aria-invalid on errors.', whenToUse: ['Always'], whenNotToUse: [],
  services: ['HtmlService'], functions: ['—'], client: ['UI.busy', 'UI.showFieldErrors'], files: ['UiKit.html'], connect: [], production: [], limitations: [], security: [], performance: [],
  mockup: 'mockups/design-system/design-system.html', mappings: [], recipes: ['recipes/20-testing.md'], docs: [DOC.wcagContrast], keywords: ['focus', 'contrast', 'states', 'disabled', 'hover']
});

// ============================================================ Limits: patterns that need another architecture
add({
  id: 'realtime-websocket-push', name: 'Real-time push / live collaboration', category: 'limits', thumb: 'limit', complexity: 'advanced', implementation: 'backend', contexts: { sidebar: 'no', dialog: 'no', webapp: 'no', external: 'yes' },
  summary: 'Instant updates pushed to all users (chat, live cursors, live boards).', problem: 'Collaboration without refresh.',
  ux: 'Changes appear for everyone within a second.', whenToUse: ['Chat, live dashboards for many viewers'], whenNotToUse: ['Most internal tools (polling is enough)'],
  services: ['None in Apps Script'], functions: ['—'], client: ['WebSocket/SSE to an external service'], files: [],
  connect: ['Use Firebase/Supabase Realtime (or similar) for live channels; Apps Script can still write data via UrlFetchApp.'], production: [], limitations: ['Apps Script has no websockets/SSE and cannot push to the browser.'], security: [], performance: [],
  mockup: null, limitationNote: 'Not possible in HTML Service. The closest supported pattern is visibility-aware polling — see execution-logs-monitor.html.',
  mappings: ['realtime-push', 'live-refresh'], recipes: ['recipes/18-job-status-tracking.md'], docs: [DOC.quotas], keywords: ['realtime', 'websocket', 'push', 'live', 'collaboration']
});
add({
  id: 'offline-pwa', name: 'Offline mode / installable PWA', category: 'limits', thumb: 'limit', complexity: 'advanced', implementation: 'unsupported', contexts: { sidebar: 'no', dialog: 'no', webapp: 'no', external: 'yes' },
  summary: 'App works without network and installs like a native app.', problem: 'Field staff with poor connectivity.',
  ux: 'Offline banner, queued changes sync later.', whenToUse: ['Field work'], whenNotToUse: [],
  services: ['None'], functions: ['—'], client: ['Service worker (not available for HtmlService apps)'], files: [],
  connect: ['AppSheet (offline-capable) or a self-hosted PWA that syncs to Apps Script when online.'], production: [], limitations: ['HTML Service pages run in a sandboxed iframe on a Google domain; you cannot install your own service worker for them.'], security: [], performance: [],
  mockup: null, limitationNote: 'Unsupported in Apps Script HTML Service. Choose AppSheet or a self-hosted PWA.',
  mappings: ['offline-mode'], recipes: [], docs: [DOC.htmlRestrictions, DOC.appsheet], keywords: ['offline', 'pwa', 'service worker', 'install']
});
add({
  id: 'camera-qr-scanner', name: 'Camera, QR scanning & geolocation', category: 'limits', thumb: 'limit', complexity: 'advanced', implementation: 'unsupported', contexts: { sidebar: 'no', dialog: 'no', webapp: 'limited', external: 'yes' },
  summary: 'Scan QR codes or capture photos/location in the browser.', problem: 'Check-ins and inventory scanning on phones.',
  ux: 'Camera preview with scan result.', whenToUse: ['Check-in desks, stock counts'], whenNotToUse: [],
  services: ['None'], functions: ['—'], client: ['getUserMedia / Geolocation (permission-policy dependent)'], files: [],
  connect: ['Test in your deployment; if blocked, use a standard file input with capture (opens the camera app) or an external page that posts to Apps Script.'], production: [], limitations: ['Unverified: camera/geolocation inside the HtmlService iframe depend on browser permission policy and are commonly blocked — test before committing.'], security: [], performance: [],
  mockup: null, limitationNote: 'Not demonstrated: support inside the HtmlService iframe is not documented. Use <input type="file" accept="image/*" capture> as the reliable fallback.',
  mappings: ['file-upload'], recipes: ['recipes/22-file-uploads-csv-import.md'], docs: [DOC.htmlRestrictions], keywords: ['camera', 'qr', 'barcode', 'scanner', 'geolocation']
});
add({
  id: 'native-mobile-push', name: 'Native mobile push notifications', category: 'limits', thumb: 'limit', complexity: 'advanced', implementation: 'backend', contexts: { sidebar: 'no', dialog: 'no', webapp: 'no', external: 'yes' },
  summary: 'Phone notifications when the app is closed.', problem: 'Time-sensitive alerts.',
  ux: 'OS notification.', whenToUse: ['Urgent alerts'], whenNotToUse: [],
  services: ['UrlFetchApp (to a push provider)'], functions: ['—'], client: [], files: [],
  connect: ['Use WhatsApp/SMS/email from Apps Script, or a push provider (e.g. Firebase Cloud Messaging) through a backend.'], production: [], limitations: ['Apps Script web apps cannot register for web push.'], security: [], performance: [],
  mockup: null, limitationNote: 'Requires a separate service. WhatsApp templates (send-whatsapp) are the practical substitute.',
  mappings: ['send-whatsapp'], recipes: ['recipes/16-email-whatsapp-messaging.md'], docs: [DOC.whatsappCloud], keywords: ['push', 'mobile notification', 'fcm']
});
add({
  id: 'large-file-upload', name: 'Large file uploads (tens of MB+)', category: 'limits', thumb: 'limit', complexity: 'advanced', implementation: 'backend', contexts: { sidebar: 'no', dialog: 'limited', webapp: 'limited', external: 'yes' },
  summary: 'Video, large PDFs, bulk image uploads.', problem: 'Media-heavy workflows.',
  ux: 'Resumable uploads with pause/resume.', whenToUse: ['Media libraries'], whenNotToUse: [],
  services: ['Google Picker (DocsUploadView)', 'Drive API resumable upload'], functions: ['—'], client: ['Picker in a dialog', 'Resumable upload from a backend-issued narrow token'], files: [],
  connect: ['Use Google Picker’s upload view in a dialog, or upload from an external page with a drive.file-scoped token issued by a backend.'], production: [], limitations: ['google.script.run payload limits are undocumented; base64 inflates size by a third.'], security: ['Never hand the browser ScriptApp.getOAuthToken() with broad scopes'], performance: [],
  mockup: null, limitationNote: 'Beyond small files, use Google Picker or a backend-assisted resumable upload. The upload mockup shows the small-file path.',
  mappings: ['file-upload'], recipes: ['recipes/22-file-uploads-csv-import.md'], docs: [DOC.dialogs, DOC.driveAdvanced], keywords: ['large upload', 'video', 'resumable', 'picker']
});
add({
  id: 'custom-auth-login', name: 'Sign-in with app accounts (login ID + password)', category: 'interactions', thumb: 'users', complexity: 'advanced', implementation: 'custom', contexts: { sidebar: 'no', dialog: 'no', webapp: 'yes', external: 'limited' },
  summary: 'Optional email/username + password sign-in for people without a Google account the app can see: sessions, lockout, reset codes by email, temporary passwords from admins.', problem: 'Customers or staff without Google accounts; "Execute as me" web apps get a blank email for them.',
  ux: 'Sign-in screen over the page (page calls wait); forgot password with an 8-digit code; forced change of a temporary password; account menu with change password and sign out.', whenToUse: ['Client portals', 'Staff with personal email addresses', 'Shared kiosks'], whenNotToUse: ['Staff in one Google Workspace domain (Google sign-in is safer)', 'Sensitive data that needs 2-step verification or SSO (use an identity provider)'],
  services: ['Utilities (HMAC-SHA256, SHA-256, UUID)', 'LockService', 'CacheService', 'MailApp (reset codes)', 'SpreadsheetApp (_Credentials, _Sessions)'],
  functions: ["api('auth.login' | 'auth.me' | 'auth.logout' | 'auth.changePassword' | 'auth.requestReset' | 'auth.resetPassword')", "api('accounts.setPassword' | 'accounts.unlock' | 'accounts.revokeSessions' | 'accounts.removePassword')", 'Auth.context(token)', 'measurePasswordHashing()'],
  client: ['UI.signIn()', 'UI.session (token in sessionStorage, sent as api()\'s 3rd argument)', 'gasRun waits for sign-in and retries once after a session ends', 'UI.changePassword()'],
  files: ['modules/Accounts.gs', 'Auth.gs', 'Api.gs', 'Schemas.gs (Credentials, Sessions)', 'AppShell.html', 'UiKit.html'],
  connect: ['Keep AUTH_MODE google, give yourself an app password on Users, then set AUTH_MODE both (or password) and deploy as Me with access "Anyone, even anonymous".'],
  production: ['Run measurePasswordHashing() and raise AUTH_PBKDF2_ITERATIONS', 'Install the daily pruneSessions trigger', 'Share the spreadsheet with as few people as possible'],
  limitations: ['No second factor or SSO', 'PBKDF2 iterations stay below OWASP guidance unless measured and raised (no bcrypt/Argon2 in Apps Script)', 'How HtmlService isolates browser storage between scripts is not documented'],
  security: ['Salted and peppered PBKDF2-HMAC-SHA256; only token hashes stored', '5 wrong passwords lock the account 15 minutes; the same reply for unknown accounts', 'Passwords of 15+ characters with a blocklist (NIST SP 800-63-4)'],
  performance: ['One hash per sign-in (cost = iterations)', 'Sessions cached 5 minutes'],
  mockup: 'mockups/admin/sign-in.html',
  mappings: ['user-identity-roles', 'external-frontend'], recipes: ['recipes/31-password-sign-in.md', 'recipes/24-auth-roles-row-security.md'], docs: [DOC.manifestWebApp, DOC.utilities, DOC.owaspPasswords, DOC.nistPasswords, DOC.session], keywords: ['login', 'password', 'sign in', 'authentication', 'reset password', 'otp', 'portal accounts']
});
add({
  id: 'rich-text-editor', name: 'Rich text editor', category: 'limits', thumb: 'form', complexity: 'intermediate', implementation: 'library', contexts: WIDE,
  summary: 'Formatted text editing (bold, lists, links).', problem: 'Email templates, notes with formatting.',
  ux: 'Toolbar editor.', whenToUse: ['Template editing'], whenNotToUse: ['Plain notes'],
  services: ['HtmlService'], functions: ['Store sanitized HTML'], client: ['An editor library loaded over HTTPS (e.g. Quill) + sanitizer (e.g. DOMPurify)'], files: [],
  connect: ['Load the library from a CDN over HTTPS (IFRAME sandbox requirement) or inline it; sanitize HTML before saving and before rendering.'], production: ['Pin exact versions'], limitations: ['Adds dependency weight'], security: ['Stored HTML is an XSS vector — sanitize on save and on render'], performance: [],
  mockup: null, limitationNote: 'Needs an external library; not included in the dependency-free kit. See research/compatibility.md for vetted options.',
  mappings: ['submit-form'], recipes: ['recipes/07-validate-sanitize-inputs.md'], docs: [DOC.htmlRestrictions], keywords: ['rich text', 'wysiwyg', 'editor', 'html editor']
});
add({
  id: 'maps-location', name: 'Maps & location pickers', category: 'limits', thumb: 'limit', complexity: 'intermediate', implementation: 'library', contexts: WIDE,
  summary: 'Interactive maps for addresses and service areas.', problem: 'Field visits, delivery zones.',
  ux: 'Map with markers.', whenToUse: ['Location-heavy workflows'], whenNotToUse: [],
  services: ['Maps service (geocoding, static maps) in Apps Script'], functions: ['Maps.newGeocoder().geocode(address)', 'Maps.newStaticMap()'], client: ['Leaflet or Google Maps JavaScript API (API key)'], files: [],
  connect: ['Geocode server-side with the Maps service (quotas apply); render interactive maps with a library.'], production: [], limitations: ['Maps service quotas (geocode 1,000/day consumer)'], security: ['Restrict API keys by referrer where possible'], performance: [],
  mockup: null, limitationNote: 'Needs a map library or API key; not part of the dependency-free kit.',
  mappings: ['external-api-data'], recipes: ['recipes/12-http-retries-pagination.md'], docs: [DOC.quotas], keywords: ['map', 'location', 'geocode', 'address']
});

add({
  id: 'encrypted-vault', name: 'Secret vault & password locker', category: 'business', thumb: 'settings', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Zero-trust AES-256 encrypted secret storage in Google Sheets with 15s auto-hide and 30s clipboard auto-clear.', problem: 'Storing shared passwords and API keys in plain spreadsheet cells exposes credentials to viewers and version history.',
  ux: 'Category & department filters, masked credentials, 15-second ephemeral reveal countdown, and password strength meter.', whenToUse: ['Shared team credentials, database passwords, SaaS API keys, SSH credentials'], whenNotToUse: ['Public passwords without encryption'],
  services: ['Utilities', 'LockService', 'SpreadsheetApp'], functions: ["api('vault.list')", "api('vault.reveal', { id })", "api('vault.save', { title, secret })", "api('vault.delete', { id })"], client: ['15s countdown timer', '30s clipboard wiping', 'Password generator'], files: ['CryptoService.gs', 'CredentialService.gs', 'AuditService.gs', 'Schemas.gs'],
  connect: ['Set VAULT_MASTER_KEY in Script Properties.'], production: ['Encrypt-then-MAC authentication tag', 'Redact secrets from audit logs'], limitations: ['Requires master key in Script Properties'], security: ['In-memory decryption only', 'Department boundaries'], performance: ['PBKDF2 10,000 iterations (~25ms)'],
  mockup: 'mockups/business/encrypted-vault.html', mappings: ['app-settings', 'row-level-security'], recipes: ['recipes/42-encrypted-in-sheet-secret-vault.md'], docs: [DOC.utilities, DOC.properties], keywords: ['vault', 'password', 'encryption', 'aes-256', 'secrets', 'locker', 'credentials']
});
add({
  id: 'cold-email-engine', name: 'Cold outreach engine & threading', category: 'automation', thumb: 'campaign', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'High-volume outbound campaign engine with RFC 2822 email threading and quote-stripping reply triage.', problem: 'Daily email quotas block growth, and disconnected follow-up emails look automated and land in spam.',
  ux: 'Sequence queue, warmup progress bar, RFC 2822 threading badges, and quote-stripping reply triage inbox.', whenToUse: ['Cold B2B email outreach, multi-step drip sequences, high-volume lead nurturing'], whenNotToUse: ['Consent-based opt-in marketing blasts (use campaign-messaging)'],
  services: ['UrlFetchApp', 'LockService', 'Utilities', 'SpreadsheetApp'], functions: ["api('outreach.list')", "api('outreach.replies')", "api('outreach.sendBatch')", "api('outreach.suppress')"], client: ['Reply triage cards', 'Quote toggle preview', 'Jitter pacing'], files: ['HostingerMail.gs', 'CampaignEngine.gs', 'ReplyScanner.gs', 'Schemas.gs'],
  connect: ['Configure HOSTINGER_MAIL_API_KEY in Script Properties.', 'Verify SPF and DKIM on sender domain.'], production: ['4.5-minute safety execution budget', 'Business hours timezone gating (10 AM - 3 PM)'], limitations: ['Provider daily send caps'], security: ['Never email suppressed addresses', 'Store API keys in Script Properties'], performance: ['15-45s anti-burst jitter between sends'],
  mockup: 'mockups/automation/cold-email-portal.html', mappings: ['send-email', 'long-running-task', 'job-status'], recipes: ['recipes/41-high-volume-outreach-and-email-threading.md'], docs: [DOC.urlFetch, DOC.quotas], keywords: ['cold email', 'outreach', 'threading', 'hostinger', 'smtp', 'campaign', 'reply scanner']
});
add({
  id: 'qr-attendance-kiosk', name: 'QR attendance & mobile check-in kiosk', category: 'business', thumb: 'workflow', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Mobile camera QR scanner, HMAC-signed personal badges, instant punch-in confirmation and offline sync buffer.', problem: 'Manual roll calls and biometric fingerprint hardware are slow, expensive, and fail in field/mobile locations.',
  ux: 'Camera viewfinder overlay, live scan feedback, student/employee badge generator with countdown expiry, and attendance punch ledger.', whenToUse: ['Campus lectures, coaching institutes, field events, employee site check-in'], whenNotToUse: ['Fingerprint biometric hardware requirements'],
  services: ['SpreadsheetApp', 'LockService', 'Utilities', 'Session'], functions: ["api('attendance.scanPunch')", "api('attendance.getBadge')", "api('attendance.todayLog')", "api('attendance.syncOffline')"], client: ['HTML5 BarcodeDetector / video stream scanner', '15s badge countdown', 'Audio chime indicator', 'localStorage offline buffer'], files: ['QrAttendance.gs', 'BarcodeEngine.gs', 'Schemas.gs (Attendance, Attendees, _ScanLogs)'],
  connect: ['Deploy as a mobile-responsive Web App or run inside Google Sheets modal.'], production: ['HMAC-SHA256 signature verification with timestamp anti-replay', 'LockService concurrency protection on punch logging'], limitations: ['Requires camera permission in browser'], security: ['Tamper-evident badge signatures', 'Haversine GPS geofencing'], performance: ['Local queue flushes in batches of 25 under single lock'],
  mockup: 'mockups/business/qr-attendance.html', mappings: ['submit-form', 'offline-mode'], recipes: ['recipes/43-mobile-qr-attendance-check-in.md'], docs: [DOC.utilities, DOC.lock], keywords: ['attendance', 'qr code', 'barcode', 'check in', 'kiosk', 'mobile scanner', 'student badge', 'geofence']
});
add({
  id: 'coaching-academy-portal', name: 'Coaching academy & batch management portal', category: 'business', thumb: 'wizard', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Admissions pipeline, batch scheduling, penny-exact fee instalment plans, and session-by-session student attendance tracking.', problem: 'Coaching institutes lose revenue from untracked fee instalments, messy student batches, and manual enquiry registers.',
  ux: 'Enquiry pipeline board, batch roster cards with seat occupancy gauges, instalment due table with 1-click reminders, and per-class attendance roll.', whenToUse: ['Coaching centers, training academies, private tutoring, skill bootcamps, dance/fitness classes'], whenNotToUse: ['Higher-ed multi-semester university degree programs'],
  services: ['SpreadsheetApp', 'LockService', 'Utilities', 'MailApp'], functions: ["api('coaching.batches')", "api('coaching.admissions')", "api('coaching.calculateFees')", "api('coaching.saveAttendance')", "api('coaching.sendReminder')"], client: ['Instalment calculator', 'Batch capacity meters', 'One-click WhatsApp reminder formatting', 'Roll call toggle grid'], files: ['CoachingService.gs', 'Batches.gs', 'Admissions.gs', 'Schemas.gs (Batches, Admissions, Students, FeePlans, Attendance)'],
  connect: ['Deploy as a standalone Web App or access via Google Sheets modal dialog.'], production: ['Calculate instalment due dates and split payments without penny rounding errors', 'Atomic student batch enrollment under LockService'], limitations: ['Batch attendance records capped at 50,000 rows per spreadsheet'], security: ['Strict student row-level isolation', 'Prevent duplicate student admission'], performance: ['Batch attendance reads cached per class date'],
  mockup: 'mockups/business/coaching-management.html', mappings: ['save-record', 'submit-form'], recipes: ['recipes/44-coaching-admissions-batch-management.md'], docs: [DOC.spreadsheetApp, DOC.lock], keywords: ['coaching', 'academy', 'admissions', 'batches', 'students', 'fee instalments', 'attendance', 'education', 'classes']
});

add({
  id: 'invoice-quote-to-cash', name: 'Quote to cash & invoice aging', category: 'business', thumb: 'file', complexity: 'intermediate', implementation: 'custom', contexts: { sidebar: 'limited', dialog: 'yes', webapp: 'yes', external: 'no' },
  summary: 'Approve quotes, issue invoice snapshots, record partial payments and review outstanding balances by age.', problem: 'Manual quote conversion and disconnected receipts cause duplicate invoices and incorrect outstanding balances.',
  ux: 'Quote composer, approval queue, invoice list, payment form and aging table.', whenToUse: ['A small domestic INR ledger with manually reviewed GST treatment'], whenNotToUse: ['Automated tax classification, statutory filing or e-invoice registration', 'Exports, TDS, reverse charge or multi-currency accounting'],
  services: ['SpreadsheetApp', 'PropertiesService', 'LockService', 'HtmlService'], functions: ["api('qtc.list')", "api('qtc.preview')", "api('qtc.create')", "api('qtc.approve')", "api('qtc.issue')", "api('qtc.receipt')", "api('qtc.company')", "api('qtc.pdf')"], client: ['gasRun', 'UI.h', 'UI.busy', 'Request tokens retained for retries'], files: ['Code.gs', 'Math.gs', 'Index.html', 'UiKit.html', 'usersetup.html'],
  connect: ['Install the Day 6 bound-sheet template and run owner-only setup.'], production: ['Day 6 template implements the same action contracts', 'Immutable invoice snapshots and locked number allocation', 'PDF download; no external sharing or messages'], limitations: ['Not a tax compliance guarantee', 'Starter caps: 20 items per quote, 5,000 rows per ledger', 'Shared-drive ownerless files are not supported', 'Static mock PDF action shows a notice'], security: ['Active-user identity with owner/editor/viewer roles', 'Copy binding checked before pinned IDs are read', 'Untrusted PDF strings escaped'], performance: ['Bounded ledger scans; PDF conversion outside locks'],
  mockup: 'mockups/business/invoice-quote-to-cash.html', mappings: ['save-record', 'submit-form', 'pdf-generation'], recipes: ['recipes/45-gst-invoicing-quote-to-cash.md'], docs: [DOC.spreadsheetOwner, DOC.session, DOC.lock, DOC.htmlOutput, DOC.gstInvoiceRules, DOC.igstAct], keywords: ['invoice', 'quote', 'cash', 'gst', 'aging', 'receivables', 'payment', 'pdf']
});

add({
  id: 'appointment-booking', name: 'Appointment booking & slot scheduling', category: 'business', thumb: 'calendar', complexity: 'advanced', implementation: 'custom', contexts: WIDE,
  summary: 'Multi-step booking wizard, automated slot availability, turnaround buffer protection, CalendarApp sync, and LockService double-booking guards.', problem: 'Manual appointment scheduling causes race-condition double bookings, calendar clashes, and back-to-back consultant burnout without turnaround buffers.',
  ux: '5-step wizard (Service → Specialist → Date & Slot → Client Info → Confirmation), interactive slot chip matrix, and schedule ledger with cancellation modal.', whenToUse: ['Consulting agencies, legal/medical clinics, private tutors, wellness studios, scheduling portals'], whenNotToUse: ['Unscheduled walk-in customer queues'],
  services: ['SpreadsheetApp', 'CalendarApp', 'LockService', 'Utilities', 'MailApp'], functions: ["api('booking.services')", "api('booking.staff')", "api('booking.slots')", "api('booking.create')", "api('booking.cancel')", "api('booking.adminList')"], client: ['Roving slot chip selector', 'Step progress wizard', 'Real-time validation', 'Instant confirmation banner'], files: ['Code.gs', 'BookingService.gs', 'Index.html', 'usersetup.html'],
  connect: ['Install Day 7 template, run 1-Click Master Auto-Setup, and deploy as Web App.'], production: ['Wrap slot booking in LockService(10000) to eliminate race conditions', 'In-lock slot re-verification immediately before write', '2-way Google Calendar event synchronization'], limitations: ['CalendarApp event creation daily quotas (250-1000/day)'], security: ['Unique 24-character hex cancellation tokens', 'Strict email and phone validation'], performance: ['Slot calculation runs in <50ms; lock held for <200ms'],
  mockup: 'mockups/business/appointment-booking.html', mappings: ['calendar-booking', 'submit-form', 'time-zone-display'], recipes: ['recipes/46-appointment-booking-slot-scheduling.md'], docs: [DOC.calendarApp, DOC.lock, DOC.spreadsheetApp, DOC.session], keywords: ['appointment', 'booking', 'slots', 'calendar', 'scheduling', 'scheduler', 'buffer', 'lock', 'consultation']
});

add({
  id: 'clinic-patient-manager', name: 'Clinic patient & prescription manager', category: 'business', thumb: 'users', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Patient registry, longitudinal consultation notes, vital signs assessment (BMI, blood pressure classification), and structured digital prescriptions.', problem: 'Paper clinical files lead to lost medical histories, untracked vital sign progressions, and adverse drug reactions from missed allergy checks.',
  ux: 'Patient directory with phone search, interactive vital signs bar with auto-BMI, multi-line Rx table, and drug formulary stock ledger.', whenToUse: ['Outpatient medical clinics, general practitioners, pediatricians, dental practices, specialist consultants'], whenNotToUse: ['Inpatient hospital ICU bed management with telemetry'],
  services: ['SpreadsheetApp', 'LockService', 'Utilities', 'Session'], functions: ["api('clinic.patients')", "api('clinic.savePatient')", "api('clinic.medicines')", "api('clinic.saveVisitAndRx')", "api('clinic.patientHistory')", "api('clinic.kpis')"], client: ['Vital signs BMI/BP calculator', 'Contraindication allergy warnings', 'Rx pill count calculator', 'Printable consultation sheet'], files: ['Code.gs', 'ClinicService.gs', 'Index.html', 'usersetup.html'],
  connect: ['Install Day 8 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.'], production: ['Atomic visit and prescription persistence under LockService(10000)', 'Red contraindication alerts on known drug allergies', 'Immutable prescription snapshots'], limitations: ['Google Sheets 10M cell limit supports 100,000+ patient records'], security: ['Medical data confidentiality with strict role-based access', 'Sanitized patient cell inputs'], performance: ['Patient search indexed by phone and MRN in <30ms'],
  mockup: 'mockups/business/clinic-patient-manager.html', mappings: ['save-record', 'submit-form', 'searchable-table'], recipes: ['recipes/47-clinic-patient-prescription-manager.md'], docs: [DOC.spreadsheetApp, DOC.lock, DOC.session], keywords: ['clinic', 'patient', 'prescription', 'doctor', 'emr', 'ehr', 'vitals', 'bmi', 'medicine', 'formulary']
});

add({
  id: 'property-lead-tracker', name: 'Property site-visit & lead tracker', category: 'business', thumb: 'crm', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Real estate buyer pipeline, site visit scheduling, unit inventory availability, and concurrency-locked token reservations.', problem: 'Uncoordinated buyer site visits and lost lead histories cause missed sales and race-condition double-tokening of property units.',
  ux: 'Buyer pipeline board, site visit tour booking wizard, tower/unit inventory cards, and earnest token deposit manager.', whenToUse: ['Real estate agencies, property builders, independent brokers, commercial leasing consultants'], whenNotToUse: ['Short-term hotel room hourly booking systems'],
  services: ['SpreadsheetApp', 'LockService', 'Utilities', 'Session'], functions: ["api('property.properties')", "api('property.leads')", "api('property.saveLead')", "api('property.scheduleVisit')", "api('property.recordToken')", "api('property.kpis')"], client: ['Buyer pipeline filter chips', 'Unit availability cards', 'Broker commission calculator', 'Site visit scheduling calendar'], files: ['Code.gs', 'PropertyService.gs', 'Index.html', 'usersetup.html'],
  connect: ['Install Day 9 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.'], production: ['Lock unit reservation under LockService(10000) to prevent double tokening', 'In-lock status check immediately before updating to Tokened', 'Integer subunit rupee calculations for earnest money'], limitations: ['Google Sheets 10M cell limit supports 50,000+ visit records'], security: ['Strict data validation on buyer phone and budget', 'Sanitized property details'], performance: ['Pipeline filtering runs in <25ms; unit locking in <100ms'],
  mockup: 'mockups/business/property-lead-tracker.html', mappings: ['save-record', 'submit-form', 'searchable-table'], recipes: ['recipes/48-property-lead-site-visit-tracker.md'], docs: [DOC.spreadsheetApp, DOC.lock, DOC.session], keywords: ['property', 'real estate', 'broker', 'leads', 'site visit', 'crm', 'tokens', 'commission', 'units', 'apartments']
});

add({
  id: 'helpdesk-sla-portal', name: 'Support SLA helpdesk & ticket portal', category: 'business', thumb: 'chat', complexity: 'intermediate', implementation: 'custom', contexts: WIDE,
  summary: 'Customer support queue with business-hours SLA deadline calculations, agent assignments, public replies, and private internal notes under LockService concurrency.', problem: 'Support teams miss client SLAs because clock calculations fail to account for business hours and weekends, while lost context and ticket collision cause double-replies.',
  ux: 'Support queue with status & priority filters, dynamic SLA countdown badge (green on track, red breached), customer thread with private internal notes, and 1-click resolve with CSAT.', whenToUse: ['Customer support teams, internal IT helpdesks, SaaS support queues, agency client ticketing'], whenNotToUse: ['Real-time streaming chat rooms or phone call centers'],
  services: ['SpreadsheetApp', 'LockService', 'Utilities', 'Session'], functions: ["api('helpdesk.list')", "api('helpdesk.get')", "api('helpdesk.create')", "api('helpdesk.reply')", "api('helpdesk.assign')", "api('helpdesk.resolve')", "api('helpdesk.agents')", "api('helpdesk.categories')"], client: ['Queue status filter', 'Dynamic SLA countdown timers', 'Internal team note toggle', '1-click agent assignment'], files: ['Code.gs', 'HelpdeskService.gs', 'Index.html', 'usersetup.html'],
  connect: ['Install Day 10 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.'], production: ['Atomic ticket generation under LockService(10000)', 'Pure business-hours SLA math skipping weekends', 'Distinct public and private message separation'], limitations: ['Standard consumer Gmail quota allows 100 emails/day; Workspace accounts allow 1,500/day'], security: ['Formula and CSV injection sanitization on all message bodies', 'Private internal notes strictly segregated from customer outputs'], performance: ['Queue list queries resolve in <40ms; ticket creation in <120ms'],
  mockup: 'mockups/business/helpdesk-sla-portal.html', mappings: ['save-record', 'submit-form', 'searchable-table'], recipes: ['recipes/49-helpdesk-sla-ticket-portal.md'], docs: [DOC.spreadsheetApp, DOC.lock, DOC.session], keywords: ['helpdesk', 'support', 'sla', 'tickets', 'customer service', 'it desk', 'queue', 'priority', 'internal notes']
});

export default C;
